#!/usr/bin/env bash
set -euo pipefail
[[ "$GITHUB_ACTIONS" = true && "$RUNNER_ENVIRONMENT" = github-hosted && -s "$BW_GUEST_LAB/a.apk" && -s "$BW_GUEST_LAB/b.apk" ]]
export PATH="$ANDROID_HOME/cmdline-tools/latest/bin:$ANDROID_HOME/platform-tools:$ANDROID_HOME/emulator:$PATH"
export ANDROID_USER_HOME="$BW_GUEST_LAB/android-user" ANDROID_AVD_HOME="$BW_GUEST_LAB/android-user/avd" ANDROID_EMULATOR_HOME="$BW_GUEST_LAB/android-user"
mkdir -p "$ANDROID_AVD_HOME"
if [[ ! -r /dev/kvm || ! -w /dev/kvm ]]; then
  sudo setfacl -m "u:$(id -un):rw" /dev/kvm
fi
image='system-images;android-35;google_apis;x86_64'
sdkmanager --install 'emulator' "$image" > "$BW_GUEST_LAB/sdk.log" 2>&1
avdmanager create avd -n bwr -k "$image" -d pixel_6 --force -p "$ANDROID_AVD_HOME/bwr.avd"
emulator -version | sed -n '1,4p'
adb start-server
emulator -avd bwr -no-window -no-snapshot -no-boot-anim -no-audio \
  -camera-front none -camera-back none -gpu swiftshader -accel on \
  > "$BW_GUEST_LAB/emulator.log" 2>&1 &
emulator_pid=$!
trap 'timeout 10s adb -e emu kill >/dev/null 2>&1 || true' EXIT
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
adb -e reverse tcp:4443 tcp:4443
adb -e shell dumpsys webviewupdate | grep 'Current WebView package' || true
timeout 250s node qa/android-guest-isolation/probe.mjs
