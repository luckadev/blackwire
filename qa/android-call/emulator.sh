#!/usr/bin/env bash
set -euo pipefail
[[ "$GITHUB_ACTIONS" = true && "$RUNNER_ENVIRONMENT" = github-hosted && -s "$BW_LAB/lab.apk" ]]
export PATH="$ANDROID_HOME/cmdline-tools/latest/bin:$ANDROID_HOME/platform-tools:$ANDROID_HOME/emulator:$PATH"
export ANDROID_USER_HOME="$BW_LAB/android-user" ANDROID_AVD_HOME="$BW_LAB/android-user/avd" ANDROID_EMULATOR_HOME="$BW_LAB/android-user"
mkdir -p "$ANDROID_AVD_HOME"
if [[ ! -r /dev/kvm || ! -w /dev/kvm ]]; then
  sudo setfacl -m "u:$(id -un):rw" /dev/kvm
fi
image='system-images;android-35;google_apis;x86_64'
sdkmanager --install 'emulator' "$image" > "$BW_LAB/sdk.log" 2>&1
avdmanager create avd -n bwr -k "$image" -d pixel_6 --force -p "$ANDROID_AVD_HOME/bwr.avd"
emulator -version | sed -n '1,4p'
sed -i '/^hw.audioInput[ =]/d' "$ANDROID_AVD_HOME/bwr.avd/config.ini"
echo 'hw.audioInput=yes' >> "$ANDROID_AVD_HOME/bwr.avd/config.ini"
# Keep the same logical phone viewport with fewer software-rendered pixels.
# This changes the emulator panel only, never the camera, encoder or test criteria.
ini="$ANDROID_AVD_HOME/bwr.avd/config.ini"
sed -i -E '/^hw\.lcd\.(density|width|height)[ =]/d' "$ini"
printf '%s\n' hw.lcd.width=720 hw.lcd.height=1600 hw.lcd.density=280 >> "$ini"
# No hardware devices, no loop from the output back to the microphone.
pulseaudio --start --exit-idle-time=-1
pactl load-module module-null-sink sink_name=bw_in rate=48000
pactl load-module module-null-sink sink_name=bw_out rate=48000
pactl set-default-sink bw_out
pactl set-default-source bw_in.monitor
export PULSE_SINK=bw_out PULSE_SOURCE=bw_in.monitor
[[ "$(pactl get-default-source)" = bw_in.monitor ]]
python3 qa/android-call/signal.py | pacat --playback --raw --format=s16le --channels=1 --rate=48000 --device=bw_in &
signal_pid=$!
pactl set-source-mute bw_in.monitor 0
pactl set-source-volume bw_in.monitor 100%
python3 - <<'PY'
from array import array
import subprocess
p=subprocess.Popen(['parec','--device=bw_in.monitor','--raw','--channels=1','--rate=48000','--format=s16le'],stdout=subprocess.PIPE)
try:
    samples=array('h',p.stdout.read(192000))
    rms=(sum(x*x for x in samples)/len(samples))**0.5/32768
    print("Synthetic PulseAudio input RMS",rms)
    assert rms>0.01
finally:
    p.terminate()
    p.wait()
PY
adb start-server
# The Linux headless binary may stub audio input. Use a private X display.
export QT_QPA_PLATFORM=xcb
camera=(-camera-front emulated -camera-back emulated)
if [[ "${BW_MARKERS:-0}" = 1 ]]; then
  python3 -I qa/android-call/targets.py
  camera=(-camera-front "imagefile:$BW_LAB/a.png" -camera-back "imagefile:$BW_LAB/b.png")
fi
xvfb-run -a -s '-screen 0 1600x1200x24' emulator -avd bwr -no-snapshot -no-boot-anim -allow-host-audio -feature -VirtioSndCard \
  "${camera[@]}" -gpu swiftshader -accel on \
  > "$BW_LAB/emulator.log" 2>&1 &
emulator_pid=$!
cleanup() {
  status=$?
  trap - EXIT
  if [[ "$status" != 0 ]]; then
    grep -E 'qt.qpa|cannot open shared object|error while loading|Could not load the Qt|Unknown option|PANIC:' "$BW_LAB/emulator.log" | head -8 || true
  fi
  timeout 10s adb -e emu avd hostmicoff >/dev/null 2>&1 || true
  timeout 10s adb -e emu kill >/dev/null 2>&1 || true
  kill "$signal_pid" 2>/dev/null || true
  exit "$status"
}
trap cleanup EXIT
sleep 4
kill -0 "$emulator_pid"
timeout 120s adb -e wait-for-device
for attempt in {1..90}; do
  kill -0 "$emulator_pid" "$signal_pid"
  boot="$(adb -e shell getprop sys.boot_completed | tr -d '\r')"
  if [[ "$boot" == 1 ]]; then break; fi
  sleep 2
done
[[ "$boot" = 1 && "$(adb -e shell getprop ro.kernel.qemu | tr -d '\r')" = 1 ]]
adb -e shell input keyevent KEYCODE_WAKEUP
adb -e shell wm dismiss-keyguard
adb -e shell wm size
adb -e shell wm density
adb -e shell settings put secure show_ime_with_hard_keyboard 0
adb -e emu avd hostmicon
adb -e reverse tcp:4443 tcp:4443
adb -e reverse tcp:3478 tcp:3478
adb -e install "$BW_LAB/lab.apk"
adb -e shell dumpsys webviewupdate | grep 'Current WebView package' || true
kill -0 "$signal_pid"
pactl list short source-outputs | while read -r id source rest; do
  pactl move-source-output "$id" bw_in.monitor || true
  pactl set-source-output-mute "$id" 0 || true
  pactl set-source-output-volume "$id" 100% || true
done
timeout 330s node qa/android-call/run.mjs
