#!/usr/bin/env bash
# A CI-only build in an isolated directory. The release build does not read it.
set -euo pipefail
umask 077
[[ "$GITHUB_ACTIONS" = true && "$RUNNER_ENVIRONMENT" = github-hosted && "$GITHUB_REPOSITORY" = luckadev/blackwire ]]
[[ -n "$RUNNER_TEMP" && -n "$ANON_KEY" && "$API_URL" = http://127.0.0.1:54321 ]]
lab="$(mktemp -d "$RUNNER_TEMP/bw-lab.XXXXXXXX")"
echo "BW_LAB=$lab" >> "$GITHUB_ENV"
mkdir -p "$lab"/{apps,scripts}
cp -a apps/{android,web} "$lab/apps/"
cp LICENSE package-lock.json package.json "$lab/"
cp scripts/build.mjs "$lab/scripts/"
ln -s "$GITHUB_WORKSPACE/node_modules" "$lab/node_modules"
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
sed -i 's/<application /<application android:networkSecurityConfig="@xml\/lab" /' apps/android/AndroidManifest.xml
sed -Ei 's/package\+=\.alpha[0-9]+\.test/package+=.medialab.test/' apps/android/build.sh
sed -i '/web = new WebView(this);/a\        if (getPackageName().endsWith(".medialab.test")) WebView.setWebContentsDebuggingEnabled(true);' apps/android/MainActivity.java
sed -i "s|\[{ urls: 'stun:stun.cloudflare.com:3478' }\]|[]|" apps/web/media.js
grep -Fq 'iceServers: []' apps/web/media.js
node --input-type=module <<'NODE'
import {readFileSync,writeFileSync} from 'node:fs'
const pass=readFileSync(process.env.RUNNER_TEMP+'/voice-relay/pass','utf8').trim()
const config={iceTransportPolicy:'relay',iceServers:[{urls:'turn:127.0.0.1:3478?transport=tcp',username:'client',credential:pass}]}
const file='apps/web/media.js'
writeFileSync(file,readFileSync(file,'utf8').replace('iceServers: []','...'+JSON.stringify(config)))
NODE

# Enable projection only for the isolated lab until system approval and
# revocation are tested. Standard installers omit this manifest fragment.
python3 -I <<'PY'
from xml.etree import ElementTree as ET
ET.register_namespace("android", "http://schemas.android.com/apk/res/android")
path = "apps/android/AndroidManifest.xml"
tree = ET.parse(path)
extra = ET.parse("apps/android/projection.xml")
tree.find("application").extend(extra.find("application"))
for permission in extra.findall("uses-permission"):
    tree.getroot().insert(1, permission)
tree.write(path, encoding="utf-8", xml_declaration=True)
PY
if [[ "${BW_PATTERNS:-0}" = 1 ]]; then
  node "$GITHUB_WORKSPACE/qa/projection/patterns.mjs"
fi

# Desktop uses loopback. Android uses TLS over adb reverse to the very same stack.
BW_FIXTURES=1 node scripts/build.mjs
mv dist desktop
sed -i 's|http://127.0.0.1:54321|https://localhost:4443|g' scripts/build.mjs
BW_FIXTURES=1 node scripts/build.mjs
grep -Fq 'https://localhost:4443 wss://localhost:4443' dist/index.html
grep -Fq 'https://localhost:4443' dist/app.js
if grep -Eq 'riokzsjctoefsgtrorer|stun.cloudflare.com' desktop/app.js dist/app.js; then
  echo "Unexpected hosted configuration" >&2
  exit 1
fi
bash apps/android/build.sh test 0.0.0-lab 1
mv artifacts/Blackwire-Android-universal-test.apk lab.apk
"$ANDROID_HOME/build-tools/36.0.0/aapt" dump badging lab.apk > identity
grep -Fq "package: name='io.github.luckadev.blackwire.medialab.test'" identity
