#!/usr/bin/env bash
# Expects one booted Android emulator with WebView, never a physical device.
set -euo pipefail
[[ "${GITHUB_ACTIONS:-}" = true && "${RUNNER_ENVIRONMENT:-}" = github-hosted ]]
apk="${1:?Path to the ephemeral test APK}"
[[ $# = 1 ]]
package=io.github.luckadev.blackwire.alpha8.test
tool="${ANDROID_HOME:?}/build-tools/36.0.0"
"$tool/apksigner" verify "$apk"
badging="$("$tool/aapt" dump badging "$apk")"
[[ "$badging" == "package: name='$package' "* ]]
"$tool/zipalign" -c 4 "$apk"
dir="$(cd "$(dirname "$0")" && pwd)"
python3 -I "$dir/check-projection.py" verify "$apk"
timeout 90s adb -e wait-for-device
[[ "$(adb -e shell getprop ro.kernel.qemu | tr -d '\r')" = 1 ]]
# Keep the public previews side by side on a disposable emulator only.
installed() {
  adb -e shell pm list packages "$1" | tr -d '\r' | grep -Fx "package:$1"
}
install_preview() {
  local version="$1" digest="$2" id="$3" prior="$RUNNER_TEMP/alpha$1.apk"
  curl --proto '=https' --proto-redir '=https' --fail --silent --show-error --location --retry 2 --max-filesize 500000 --max-time 45 \
    "https://github.com/luckadev/blackwire/releases/download/v0.1.0-alpha.$version/Blackwire-Android-universal-test.apk" -o "$prior"
  printf '%s  %s\n' "$digest" "$prior" | sha256sum --check --strict
  "$tool/apksigner" verify "$prior"
  adb -e install "$prior"
  installed "$id"
}
# Only query the disposable emulator. Keep the app sandbox identifiers private.
sandbox_uid() {
  adb -e shell pm list packages -U "$1" | tr -d '\r' | awk -v p="package:$1" '$1==p && $2 ~ /^uid:[0-9]+$/ {print $2}'
}
check_login() {
  local target="$1" pid log grants
  adb -e shell am start -W -n "$target/io.github.luckadev.blackwire.MainActivity"
  for _ in {1..30}; do
    pid="$(adb -e shell pidof "$target" | tr -d '\r' || true)"
    if [[ "$pid" =~ ^[0-9]+$ ]]; then
      log="$(adb -e logcat -d --pid="$pid" -s BlackwireSmoke:I)"
      if [[ "$log" == *secure-login-webrtc-ready* ]]; then
        grants="$(adb -e shell dumpsys package "$target")"
        if grep -Eq 'android.permission.(CAMERA|RECORD_AUDIO): granted=true' <<< "$grants"; then
          echo 'Unexpected media access at launch.' >&2
          exit 1
        fi
        echo 'Secure login rendered and WebRTC available. No media permission granted on launch.'
        return 0
      fi
    fi
    sleep 1
  done
  echo 'The WebView did not confirm a secure login screen with WebRTC.' >&2
  return 1
}
one=io.github.luckadev.blackwire.test
two=io.github.luckadev.blackwire.alpha2.test
three=io.github.luckadev.blackwire.alpha3.test
four=io.github.luckadev.blackwire.alpha4.test
five=io.github.luckadev.blackwire.alpha5.test
six=io.github.luckadev.blackwire.alpha6.test
seven=io.github.luckadev.blackwire.alpha7.test
if [[ "$GITHUB_REPOSITORY" = luckadev/blackwire ]]; then
  install_preview 1 cc16cffac11e18e9bacbd09f7ea50dabe3e57cd21693b56b2901c7a0d12000c3 "$one"
  install_preview 2 09501561df3260858c335a54123973c18b1f697b66a593a8cc85b5d32910b6c0 "$two"
  install_preview 3 61a2639121143ae23a083996924911f9f3c13a02f47126d735684a240f09600f "$three"
  install_preview 4 420c33ae362b017212c91828845749a25a7e3bb80bb17d92ecef62a1b9065650 "$four"
  install_preview 5 67eea81d7d94d251875c960199bd03ad936e0abba3806c22420ca98da9f58759 "$five"
  install_preview 6 26b49775c5b18c578a0c408868fbaaddd848372fb4686794078df23d96ac904f "$six"
  install_preview 7 7456dcce5d7f1bdbf5a174592fdc036d18fffd9a5596cba33929b187bd3eb50b "$seven"
  old_uid="$(sandbox_uid "$seven")"
  [[ -n "$old_uid" ]]
  check_login "$seven"
  adb -e shell am force-stop "$seven"
fi
adb -e install "$apk"
trap 'adb -e uninstall "$package" >/dev/null' EXIT
installed "$package"
if [[ "$GITHUB_REPOSITORY" = luckadev/blackwire ]]; then
  installed "$one"
  installed "$two"
  installed "$three"
  installed "$four"
  installed "$five"
  installed "$six"
  installed "$seven"
  new_uid="$(sandbox_uid "$package")"
  [[ -n "$new_uid" && "$new_uid" != "$old_uid" && "$(sandbox_uid "$seven")" = "$old_uid" ]]
  check_login "$seven"
  adb -e shell am force-stop "$seven"
  echo 'All eight preview packages installed. A7 reopened in the same sandbox, distinct from A8.'
fi
check_login "$package"
projection="$(adb -e shell dumpsys media_projection | tr -d '\r')"
[[ "$projection" =~ Media[[:space:]]*Projection:[[:space:]]*null([[:space:]]|$) ]]
services="$(adb -e shell dumpsys activity services "$package")"
if grep -Eq 'ServiceRecord\{.*ProjectionService' <<< "$services"; then
  echo 'The projection service started without consent.' >&2
  exit 1
fi
echo 'A8 opened without a projection, a screen service or access to the sensors.'
