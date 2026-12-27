#!/usr/bin/env bash
# GitHub-hosted ubuntu-24.04, Android SDK 36 and JDK 17. No Gradle plugins.
set -euo pipefail
umask 077
[[ "${GITHUB_ACTIONS:-}" = true && "${RUNNER_ENVIRONMENT:-}" = github-hosted ]] || {
  echo 'Build on an ephemeral GitHub-hosted runner.' >&2
  exit 1
}
mode=${1:?Use test or release}
version=${2:?Example 0.1.0-alpha}
code=${3:?Use a monotonically increasing Android version code}
[[ $mode = test || $mode = release ]]
# Only an explicit test build can include the optional projection service.
variant=standard
if (( $# != 3 )); then
  [[ $# = 4 && $mode = test && ${4:-} = projection && ${BW_FIXTURES:-0} = 0 ]] || {
    echo 'Expected test|release VERSION CODE. Only test accepts a fourth argument, projection.' >&2
    exit 1
  }
  variant=projection
fi
[[ $version =~ ^[0-9]+\.[0-9]+\.[0-9]+(-[a-z0-9.-]+)?$ ]]
[[ $code =~ ^[1-9][0-9]{0,9}$ && $code -le 2100000000 ]]

# Do not pass long-lived signing material to build tools.
export -n ANDROID_KEYSTORE_BASE64 ANDROID_KEYSTORE_PASSWORD ANDROID_KEY_ALIAS ANDROID_KEY_PASSWORD
dir="$(cd "$(dirname "$0")" && pwd)"
root="$(cd "$dir/../.." && pwd)"
sdk="${ANDROID_HOME:?}/build-tools/36.0.0"
android="$ANDROID_HOME/platforms/android-36/android.jar"
export JAVA_HOME="${JAVA_HOME_17_X64:-$JAVA_HOME}"
export PATH="$JAVA_HOME/bin:$PATH"
[[ -f "$root/dist/index.html" && -f "$android" && -x "$sdk/d8" ]]
work="$(mktemp -d "${RUNNER_TEMP:?}/blackwire-android.XXXXXXXX")"
trap 'rm -rf -- "$work"' EXIT
mkdir -p "$work/classes" "$work/dex" "$root/artifacts"

manifest="$dir/AndroidManifest.xml"
package=io.github.luckadev.blackwire
name=Blackwire-Android-universal
if [[ $variant = projection ]]; then
  package+=.screen1.test
  name=Blackwire-Android-screen1-test
  manifest="$work/AndroidManifest.xml"
  python3 -I "$dir/check-projection.py" prepare "$manifest"
elif [[ $mode = test ]]; then
  package+=.alpha6.test
  manifest="$work/AndroidManifest.xml"
  sed 's/android:label="BLACKWIRE Rooms"/android:label="BLACKWIRE A6"/' "$dir/AndroidManifest.xml" > "$manifest"
  name+=-test
fi
out="$root/artifacts/$name.apk"

"$sdk/aapt2" compile --dir "$dir/res" -o "$work/res.zip"
"$sdk/aapt2" link -I "$android" --manifest "$manifest" \
  --rename-manifest-package "$package" --version-code "$code" --version-name "$version" \
  -A "$root/dist" -o "$work/raw.apk" "$work/res.zip"
# Keep javac's Java 8 lambda bootstrap classes while resolving platform APIs from Android.
javac -encoding UTF-8 --release 8 -classpath "$android" \
  -d "$work/classes" "$dir/MainActivity.java" "$dir/ScreenBridge.java" \
      "$dir/FramePump.java" "$dir/ProjectionService.java"
jar --create --file "$work/classes.jar" -C "$work/classes" .
"$sdk/d8" --release --min-api 30 --lib "$android" --output "$work/dex" "$work/classes.jar"
zip -q -j "$work/raw.apk" "$work/dex/classes.dex"
"$sdk/zipalign" -f 4 "$work/raw.apk" "$work/aligned.apk"

keystore="$work/key.store"
if [[ $mode = test ]]; then
  export ANDROID_KEYSTORE_PASSWORD="$(openssl rand -hex 32)"
  export ANDROID_KEY_PASSWORD="$ANDROID_KEYSTORE_PASSWORD"
  ANDROID_KEY_ALIAS=ci
  keytool -genkeypair -alias ci -keyalg RSA -keysize 3072 -validity 2 \
    -storetype PKCS12 -keystore "$keystore" -storepass:env ANDROID_KEYSTORE_PASSWORD \
    -dname 'CN=Blackwire ephemeral CI' -noprompt
else
  : "${ANDROID_KEYSTORE_BASE64:?Missing keystore}" "${ANDROID_KEYSTORE_PASSWORD:?Missing password}"
  : "${ANDROID_KEY_ALIAS:?Missing alias}" "${ANDROID_KEY_PASSWORD:?Missing key password}"
  : "${ANDROID_CERT_SHA256:?Missing expected signing certificate fingerprint}"
  printf '%s' "$ANDROID_KEYSTORE_BASE64" | base64 -d > "$keystore"
  unset ANDROID_KEYSTORE_BASE64
  export ANDROID_KEYSTORE_PASSWORD ANDROID_KEY_PASSWORD
fi

"$sdk/apksigner" sign --ks "$keystore" --ks-key-alias "$ANDROID_KEY_ALIAS" \
  --ks-pass env:ANDROID_KEYSTORE_PASSWORD --key-pass env:ANDROID_KEY_PASSWORD \
  --v4-signing-enabled false --out "$work/signed.apk" "$work/aligned.apk"
unset ANDROID_KEY_PASSWORD ANDROID_KEYSTORE_PASSWORD
"$sdk/apksigner" verify --verbose --print-certs "$work/signed.apk" > "$work/verification"
cert="$(awk '/^Signer #1 certificate SHA-256 digest: / { print $NF }' "$work/verification")"
[[ $cert =~ ^[a-fA-F0-9]{64}$ ]]
if [[ $mode = release ]]; then
  expected="${ANDROID_CERT_SHA256//:/}"
  [[ "${cert,,}" = "${expected,,}" ]] || { echo 'Certificate mismatch.' >&2; exit 1; }
fi

"$sdk/zipalign" -c 4 "$work/signed.apk"
"$sdk/aapt" dump badging "$work/signed.apk" > "$work/badging"
grep -Fq "package: name='$package' versionCode='$code' versionName='$version'" "$work/badging"
if [[ $mode = test ]]; then
  if [[ $variant = projection ]]; then
    grep -Fq "application-label:'BLACKWIRE Tela 1'" "$work/badging"
    python3 -I "$dir/check-projection.py" verify "$work/signed.apk"
  else
    grep -Fq "application-label:'BLACKWIRE A6'" "$work/badging"
  fi
  printf 'Verified Android test certificate SHA256 %s versionCode %s\n' "$cert" "$code"
fi
grep -Fq "launchable-activity: name='io.github.luckadev.blackwire.MainActivity'" "$work/badging"
unzip -tq "$work/signed.apk"
unzip -p "$work/signed.apk" assets/index.html | cmp - "$root/dist/index.html"
unzip -p "$work/signed.apk" assets/app.js | cmp - "$root/dist/app.js"
unzip -Z1 "$work/signed.apk" > "$work/entries"
grep -qx classes.dex "$work/entries"
unzip -p "$work/signed.apk" assets/NOTICES.txt | cmp - "$root/dist/NOTICES.txt"
if grep -Eq '^lib/|^assets/.*\.(jks|p12|pem|keystore)$' "$work/entries"; then
  echo 'Unexpected native payload or signing material in package.' >&2
  exit 1
fi
cp "$work/signed.apk" "$out"
echo "APK verified for $package (universal DEX)."
sha256sum "$out"
