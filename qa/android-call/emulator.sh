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
# Feed a diagnostic sweep to the emulator input and discard output.
sed -i '/^hw.audioInput[ =]/d' "$ANDROID_AVD_HOME/bwr.avd/config.ini"
echo 'hw.audioInput=yes' >> "$ANDROID_AVD_HOME/bwr.avd/config.ini"
export QEMU_AUDIO_DRV=wav QEMU_WAV_IN_PATH="$BW_LAB/in.wav" QEMU_WAV_PATH=/dev/null
python3 qa/android-call/signal.py "$QEMU_WAV_IN_PATH"
adb start-server
# The Linux headless binary may stub audio input. Use a private X display.
export QT_QPA_PLATFORM=xcb
xvfb-run -a -s '-screen 0 1600x1200x24' emulator -avd bwr -no-snapshot -no-boot-anim -allow-host-audio \
  -camera-front emulated -camera-back emulated -gpu swiftshader -accel on \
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
  exit "$status"
}
trap cleanup EXIT
sleep 4
kill -0 "$emulator_pid"
timeout 120s adb -e wait-for-device
for attempt in {1..90}; do
  kill -0 "$emulator_pid"
  boot="$(adb -e shell getprop sys.boot_completed | tr -d '\r')"
  if [[ "$boot" == 1 ]]; then break; fi
  sleep 2
done
[[ "$boot" = 1 && "$(adb -e shell getprop ro.kernel.qemu | tr -d '\r')" = 1 ]]
adb -e shell input keyevent KEYCODE_WAKEUP
adb -e shell wm dismiss-keyguard
adb -e shell settings put secure show_ime_with_hard_keyboard 0
adb -e emu avd hostmicon
adb -e reverse tcp:4443 tcp:4443
adb -e reverse tcp:3478 tcp:3478
adb -e install "$BW_LAB/lab.apk"
adb -e shell dumpsys webviewupdate | grep 'Current WebView package' || true
if grep -Eqi "unknown audio driver|invalid audio driver|failed to open wave file|could not init.*audio|failed to initialize.*audio" "$BW_LAB/emulator.log"; then
  echo 'Emulator reported an audio driver issue'
fi
if find "/proc" -maxdepth 3 -path '*/fd/*' -lname "$BW_LAB/in.wav" -print -quit 2>/dev/null | grep -q .; then
  echo 'The emulator opened the diagnostic input'
fi
timeout 330s node qa/android-call/run.mjs
