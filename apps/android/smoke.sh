#!/usr/bin/env bash
# Expects one booted Android emulator with WebView, never a physical device.
set -euo pipefail
[[ "${GITHUB_ACTIONS:-}" = true && "${RUNNER_ENVIRONMENT:-}" = github-hosted ]]
apk="${1:?Path to the ephemeral test APK}"
[[ $# = 1 || $# = 2 ]]
screen=io.github.luckadev.blackwire.screen1.test
package=io.github.luckadev.blackwire.alpha6.test
tool="${ANDROID_HOME:?}/build-tools/36.0.0"
"$tool/apksigner" verify "$apk"
badging="$("$tool/aapt" dump badging "$apk")"
[[ "$badging" == "package: name='$package' "* ]]
if grep -q 'android.permission.FOREGROUND_SERVICE' <<< "$badging"; then
  echo 'Unvalidated screen service in evaluation client.' >&2
  exit 1
fi
# Reject any trace of the separate media lab in the ordinary evaluation build.
python3 - "$apk" <<'PY'
from sys import argv
from zipfile import ZipFile
with ZipFile(argv[1]) as apk:
    if any(path.endswith(('.pem', '.crt', '.key', '/lab.xml')) for path in apk.namelist()):
        raise SystemExit('Unexpected certificate, key or lab resources')
    if any(api in apk.read('classes.dex') for api in (b'setWebContentsDebuggingEnabled', b'Testar cores')):
        raise SystemExit('Lab-only API or controls in evaluation client')
    bundle = apk.read('assets/app.js')
    if any(item in bundle for item in (b'turn:127.0.0.1', b'https://localhost:4443', b'http://127.0.0.1:54321')):
        raise SystemExit('Private test infrastructure in evaluation client')
    print('No media lab resources, debugging API or private endpoints in evaluation APK.')
PY
if [[ $# = 2 ]]; then
  "$tool/apksigner" verify "$2"
  "$tool/zipalign" -c 4 "$2"
  dir="$(cd "$(dirname "$0")" && pwd)"
  python3 -I "$dir/check-projection.py" verify "$2"
fi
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
if [[ "$GITHUB_REPOSITORY" = luckadev/blackwire ]]; then
  install_preview 1 cc16cffac11e18e9bacbd09f7ea50dabe3e57cd21693b56b2901c7a0d12000c3 "$one"
  install_preview 2 09501561df3260858c335a54123973c18b1f697b66a593a8cc85b5d32910b6c0 "$two"
  install_preview 3 61a2639121143ae23a083996924911f9f3c13a02f47126d735684a240f09600f "$three"
  install_preview 4 420c33ae362b017212c91828845749a25a7e3bb80bb17d92ecef62a1b9065650 "$four"
  install_preview 5 67eea81d7d94d251875c960199bd03ad936e0abba3806c22420ca98da9f58759 "$five"
  old_uid="$(sandbox_uid "$five")"
  [[ -n "$old_uid" ]]
  check_login "$five"
  adb -e shell am force-stop "$five"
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
  new_uid="$(sandbox_uid "$package")"
  [[ -n "$new_uid" && "$new_uid" != "$old_uid" && "$(sandbox_uid "$five")" = "$old_uid" ]]
  check_login "$five"
  adb -e shell am force-stop "$five"
  echo 'All six preview packages installed. A5 reopened in the same sandbox, distinct from A6.'
fi
check_login "$package"

if [[ $# = 2 ]]; then
  # Keep the ordinary package installed while checking the experimental app.
  common_uid="$(sandbox_uid "$package")"
  [[ -n "$common_uid" ]]
  adb -e shell am force-stop "$package"
  adb -e install "$2"
  trap 'adb -e uninstall "$screen" >/dev/null; adb -e uninstall "$package" >/dev/null' EXIT
  installed "$screen"
  screen_uid="$(sandbox_uid "$screen")"
  [[ -n "$screen_uid" && "$screen_uid" != "$common_uid" ]]
  check_login "$screen"
  projection="$(adb -e shell dumpsys media_projection | tr -d '\r')"
  [[ "$projection" =~ Media[[:space:]]*Projection:[[:space:]]*null([[:space:]]|$) ]]
  services="$(adb -e shell dumpsys activity services "$screen")"
  if grep -Eq 'ServiceRecord\{.*ProjectionService' <<< "$services"; then
    echo 'The projection service started without consent.' >&2
    exit 1
  fi
  adb -e shell am force-stop "$screen"
  [[ "$(sandbox_uid "$package")" = "$common_uid" ]]
  check_login "$package"
  echo 'Screen 1 and A6 have separate profiles. No active projection or screen service on launch.'
fi
