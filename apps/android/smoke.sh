#!/usr/bin/env bash
# Expects one booted Android emulator with WebView, never a physical device.
set -euo pipefail
[[ "${GITHUB_ACTIONS:-}" = true && "${RUNNER_ENVIRONMENT:-}" = github-hosted ]]
apk="${1:?Path to the ephemeral test APK}"
package=io.github.luckadev.blackwire.test
tool="${ANDROID_HOME:?}/build-tools/36.0.0"
"$tool/apksigner" verify "$apk"
badging="$("$tool/aapt" dump badging "$apk")"
[[ "$badging" == "package: name='$package' "* ]]
timeout 90s adb -e wait-for-device
[[ "$(adb -e shell getprop ro.kernel.qemu | tr -d '\r')" = 1 ]]
adb -e install "$apk"
trap 'adb -e uninstall "$package" >/dev/null' EXIT
adb -e shell am start -W -n "$package/io.github.luckadev.blackwire.MainActivity"
for _ in {1..30}; do
  pid="$(adb -e shell pidof "$package" | tr -d '\r' || true)"
  if [[ "$pid" =~ ^[0-9]+$ ]]; then
    log="$(adb -e logcat -d --pid="$pid" -s BlackwireSmoke:I)"
    if [[ "$log" == *secure-login-webrtc-ready* ]]; then
      grants="$(adb -e shell dumpsys package "$package")"
      if grep -Eq 'android.permission.(CAMERA|RECORD_AUDIO): granted=true' <<< "$grants"; then
        echo 'Unexpected media access at launch.' >&2
        exit 1
      fi
      echo 'Secure login rendered and WebRTC available. No media permission granted on launch.'
      exit 0
    fi
  fi
  sleep 1
done
echo 'The WebView did not confirm a secure login screen with WebRTC.' >&2
exit 1
