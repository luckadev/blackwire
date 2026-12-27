#!/usr/bin/env bash
set -euo pipefail
umask 077
[[ "$GITHUB_ACTIONS" = true && "$RUNNER_ENVIRONMENT" = github-hosted && "$GITHUB_REPOSITORY" = luckadev/blackwire ]]
source "$RUNNER_TEMP/stack.env"
[[ -n "$ANON_KEY" && "$API_URL" = http://127.0.0.1:54321 ]]
export ANON_KEY
lab="$(mktemp -d "$RUNNER_TEMP/bw-guests.XXXXXXXX")"
echo "BW_GUEST_LAB=$lab" >> "$GITHUB_ENV"
cd "$lab"
# One-day CA trusted only for localhost in the disposable app. No TLS bypasses.
mkdir -p apps/android/res/{raw,xml}
openssl req -x509 -newkey rsa:2048 -nodes -days 1 -keyout ca.key -out apps/android/res/raw/lab_ca.pem \
  -subj '/CN=Local lab CA' -addext 'basicConstraints=critical,CA:TRUE' -addext 'keyUsage=critical,keyCertSign' 2>/dev/null
openssl req -newkey rsa:2048 -nodes -keyout server.key -out server.csr -subj '/CN=localhost' 2>/dev/null
printf '%s\n' 'subjectAltName=DNS:localhost' 'basicConstraints=critical,CA:FALSE' 'extendedKeyUsage=serverAuth' > host.ext
openssl x509 -req -in server.csr -CA apps/android/res/raw/lab_ca.pem -CAkey ca.key -set_serial 1 \
  -out server.crt -days 1 -extfile host.ext
openssl verify -CAfile apps/android/res/raw/lab_ca.pem -verify_hostname localhost server.crt
rm -f ca.key
cat > apps/android/res/xml/lab.xml <<'END'
<network-security-config>
  <domain-config cleartextTrafficPermitted="false">
    <domain includeSubdomains="false">localhost</domain>
    <trust-anchors><certificates src="@raw/lab_ca"/></trust-anchors>
  </domain-config>
</network-security-config>
END

for slot in a b; do
  cd "$GITHUB_WORKSPACE/snapshots/$slot"
  # Only these two throwaway packages may attach to the disposable WebView.
  cp -r "$lab/apps/android/res/raw" "$lab/apps/android/res/xml" apps/android/res/
  sed -i 's/<application /<application android:networkSecurityConfig="@xml\/lab" /' apps/android/AndroidManifest.xml
  sed -Ei "s/package[+]=[.]alpha[0-9]+[.]test/package+=.isolation.$slot.test/" apps/android/build.sh
  sed -i '/web = new WebView(this);/a\        if (getPackageName().contains(".isolation.")) WebView.setWebContentsDebuggingEnabled(true);' apps/android/MainActivity.java
  sed -i "s|\[{ urls: 'stun:stun.cloudflare.com:3478' }\]|[]|" apps/web/media.js
  grep -Fq 'iceServers: []' apps/web/media.js
  # Remove even the fallback production client configuration from the staging script.
  sed -i -e "s|^const url = .*|const url = 'https://localhost:4443'|" \
    -e "s|^const key = .*|const key = process.env.ANON_KEY|" scripts/build.mjs
  BW_FIXTURES=1 node scripts/build.mjs
  grep -Fq 'connect-src https://localhost:4443 wss://localhost:4443;' dist/index.html
  grep -Fq 'https://localhost:4443' dist/app.js
  if grep -Eq 'riokzsjctoefsgtrorer|stun.cloudflare.com|[a-z0-9]{20}[.]supabase[.]co' dist/app.js dist/index.html; then
    echo 'Refused unexpected hosted configuration' >&2
    exit 1
  fi
  bash apps/android/build.sh test 0.0.0-lab 1
  mv artifacts/Blackwire-Android-universal-test.apk "$lab/$slot.apk"
  "$ANDROID_HOME/build-tools/36.0.0/aapt" dump badging "$lab/$slot.apk" > "$lab/$slot.identity"
  grep -Fq "package: name='io.github.luckadev.blackwire.isolation.$slot.test'" "$lab/$slot.identity"
done
