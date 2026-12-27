#!/usr/bin/env bash
# Expects one booted Android emulator with WebView, never a physical device.
set -euo pipefail
[[ "${GITHUB_ACTIONS:-}" = true && "${RUNNER_ENVIRONMENT:-}" = github-hosted ]]
apk="${1:?Path to the ephemeral test APK}"
package=io.github.luckadev.blackwire.alpha2.test
tool="${ANDROID_HOME:?}/build-tools/36.0.0"
"$tool/apksigner" verify "$apk"
badging="$("$tool/aapt" dump badging "$apk")"
[[ "$badging" == "package: name='$package' "* ]]
timeout 90s adb -e wait-for-device
[[ "$(adb -e shell getprop ro.kernel.qemu | tr -d '\r')" = 1 ]]
# Install the original public preview on this fresh emulator first. Never touch a real phone.
older=io.github.luckadev.blackwire.test
installed() {
  adb -e shell pm list packages "$1" | tr -d '\r' | grep -Fx "package:$1"
}
if [[ "$GITHUB_REPOSITORY" = luckadev/blackwire ]]; then
  prior="$RUNNER_TEMP/alpha1.apk"
  curl --proto '=https' --proto-redir '=https' --fail --silent --show-error --location --retry 2 --max-filesize 500000 --max-time 45 \
    https://github.com/luckadev/blackwire/releases/download/v0.1.0-alpha.1/Blackwire-Android-universal-test.apk -o "$prior"
  printf '%s  %s\n' cc16cffac11e18e9bacbd09f7ea50dabe3e57cd21693b56b2901c7a0d12000c3 "$prior" | sha256sum --check --strict
  "$tool/apksigner" verify "$prior"
  adb -e install "$prior"
  installed "$older"
fi
adb -e install "$apk"
trap 'adb -e uninstall "$package" >/dev/null' EXIT
installed "$package"
if [[ "$GITHUB_REPOSITORY" = luckadev/blackwire ]]; then
  installed "$older"
  echo 'Android package manager lists both test IDs on this emulator.'
fi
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
