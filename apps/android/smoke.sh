#!/usr/bin/env bash
# Expects one booted Android emulator with WebView, never a physical device.
set -euo pipefail
[[ "${GITHUB_ACTIONS:-}" = true && "${RUNNER_ENVIRONMENT:-}" = github-hosted ]]
apk="${1:?Path to the ephemeral test APK}"
package=io.github.luckadev.blackwire.alpha5.test
tool="${ANDROID_HOME:?}/build-tools/36.0.0"
"$tool/apksigner" verify "$apk"
badging="$("$tool/aapt" dump badging "$apk")"
[[ "$badging" == "package: name='$package' "* ]]
# Reject any trace of the separate media lab in the ordinary evaluation build.
python3 - "$apk" <<'PY'
from sys import argv
from zipfile import ZipFile
with ZipFile(argv[1]) as apk:
    if any(path.endswith(('.pem', '.crt', '.key', '/lab.xml')) for path in apk.namelist()):
        raise SystemExit('Unexpected certificate, key or lab resources')
    if b'setWebContentsDebuggingEnabled' in apk.read('classes.dex'):
        raise SystemExit('WebView debugging API in evaluation client')
    bundle = apk.read('assets/app.js')
    if any(item in bundle for item in (b'turn:127.0.0.1', b'https://localhost:4443', b'http://127.0.0.1:54321')):
        raise SystemExit('Private test infrastructure in evaluation client')
    print('No media lab resources, debugging API or private endpoints in evaluation APK.')
PY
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
one=io.github.luckadev.blackwire.test
two=io.github.luckadev.blackwire.alpha2.test
three=io.github.luckadev.blackwire.alpha3.test
four=io.github.luckadev.blackwire.alpha4.test
if [[ "$GITHUB_REPOSITORY" = luckadev/blackwire ]]; then
  install_preview 1 cc16cffac11e18e9bacbd09f7ea50dabe3e57cd21693b56b2901c7a0d12000c3 "$one"
  install_preview 2 09501561df3260858c335a54123973c18b1f697b66a593a8cc85b5d32910b6c0 "$two"
  install_preview 3 61a2639121143ae23a083996924911f9f3c13a02f47126d735684a240f09600f "$three"
  install_preview 4 420c33ae362b017212c91828845749a25a7e3bb80bb17d92ecef62a1b9065650 "$four"
fi
adb -e install "$apk"
trap 'adb -e uninstall "$package" >/dev/null' EXIT
installed "$package"
if [[ "$GITHUB_REPOSITORY" = luckadev/blackwire ]]; then
  installed "$one"
  installed "$two"
  installed "$three"
  installed "$four"
  echo 'All five preview packages installed together on Android.'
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
