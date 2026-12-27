#!/usr/bin/env bash
# One-time provisioning. Never invoke from CI or a Codespaces lifecycle hook.
set +x
set +v
set -euo pipefail
umask 077
ulimit -c 0
repo=luckadev/blackwire
target=android-release
api="repos/$repo/environments/$target"
fail() { printf '%s\n' "$1" >&2; exit 1; }

[[ ${1:-} == --provision && $# == 1 && -t 0 && -t 1 ]] || fail 'Interactive provisioning only.'
[[ ${CODESPACES:-} == true && -n ${CODESPACE_NAME:-} && -z ${GITHUB_ACTIONS:-} &&
   ${GITHUB_SERVER_URL:-} == https://github.com && ${GITHUB_API_URL:-} == https://api.github.com &&
   ${GITHUB_REPOSITORY:-} == "$repo" && ${GITHUB_USER:-} == luckadev &&
   $PWD == /workspaces/* ]] || fail 'Use an owner-controlled Codespace for luckadev/blackwire.'
[[ ${BW_ANDROID_PROVISIONER:-} == github_pat_* && -n ${BW_ANDROID_RECOVERY:-} ]] ||
  fail 'Isolated provisioning credentials unavailable.'
export -n BW_ANDROID_PROVISIONER BW_ANDROID_RECOVERY
[[ ${#BW_ANDROID_RECOVERY} -ge 32 && "$BW_ANDROID_RECOVERY" != *$'\n'* &&
   "$BW_ANDROID_RECOVERY" != *$'\r'* ]] || fail 'Invalid recovery passphrase.'
unset GH_DEBUG GH_TOKEN GH_REPO GH_FORCE_TTY JAVA_TOOL_OPTIONS JDK_JAVA_OPTIONS _JAVA_OPTIONS
export GH_HOST=github.com GH_PROMPT_DISABLED=1 GH_NO_UPDATE_NOTIFIER=1
for bin in gh git jq openssl gpg keytool sha256sum flock base64 cmp findmnt; do
  command -v "$bin" >/dev/null || fail "Missing $bin in the remote image."
done
[[ "$(git rev-parse --show-toplevel)" == "$PWD" && "$(git branch --show-current)" == main ]] ||
  fail 'Use the reviewed main checkout from the repository root.'
[[ "$(git rev-parse HEAD)" == "$(gh api "repos/$repo/commits/main" --jq .sha)" &&
   -z "$(git status --porcelain)" ]] || fail 'Checkout differs from current main.'
[[ "$(findmnt -n -o FSTYPE /dev/shm)" == tmpfs ]] || fail 'No volatile workspace.'

# Only gh receives the dedicated credential. Keep it out of command arguments.
unset GITHUB_TOKEN
admin() { GH_TOKEN="$BW_ANDROID_PROVISIONER" gh "$@"; }
[[ "$(admin api user --jq .login)" == luckadev ]] || fail 'Owner account required.'
admin api "repos/$repo" | jq -e '.id == 1513342061 and .full_name == "luckadev/blackwire"
  and .fork == false and .archived == false and .visibility == "public"' >/dev/null ||
  fail 'Unexpected repository identity.'

check_environment() {
  admin api "$api" | jq -e '
    .name == "android-release" and .deployment_branch_policy.custom_branch_policies == true and
    any(.protection_rules[]; .type == "required_reviewers" and (.reviewers | length) > 0)
  ' >/dev/null || fail 'A protected environment with reviewers is required.'
  admin api "$api/deployment-branch-policies" | jq -e '
    .total_count == 1 and .branch_policies[0].name == "main" and .branch_policies[0].type == "branch"
  ' >/dev/null || fail 'The environment must allow only the main branch.'
  admin api "$api/secrets" | jq -e '.total_count == 0' >/dev/null ||
    fail 'Environment already has secrets. Never overwrite a signing identity.'
}
check_environment
exec 9>"/dev/shm/blackwire-provision-$UID.lock"
flock -n 9 || fail 'Another provisioning process is active.'
work="$(mktemp -d /dev/shm/blackwire.XXXXXXXX)"
trap 'rm -f -- "$work/release.p12" "$work/password" "$work/cert.sha256" "$work/alias"; rmdir -- "$work"' EXIT
trap 'exit 1' HUP INT TERM
alias_name=blackwire-release
printf %s "$alias_name" > "$work/alias"
openssl rand -hex 32 > "$work/password"
keytool -genkeypair -keyalg RSA -keysize 3072 -sigalg SHA256withRSA \
  -keystore "$work/release.p12" -storetype PKCS12 -storepass:file "$work/password" \
  -validity 12000 -alias "$alias_name" -dname 'CN=Blackwire Android Release' -noprompt
keytool -exportcert -alias "$alias_name" -keystore "$work/release.p12" \
  -storepass:file "$work/password" | sha256sum | cut -d' ' -f1 > "$work/cert.sha256"
[[ "$(cat "$work/cert.sha256")" =~ ^[a-f0-9]{64}$ ]] || fail 'Invalid certificate fingerprint.'
[[ "$(base64 -w0 "$work/release.p12" | wc -c)" -lt 49152 ]] || fail 'Keystore exceeds secret limit.'

# Protect a recovery copy outside the checkout before the first write. No uploads.
backup="$(mktemp -d /tmp/blackwire-recovery.XXXXXXXX)/android.tar.gpg"
archive() { tar -C "$work" -cf - release.p12 password alias cert.sha256; }
gpg_private() {
  gpg --no-options --batch --no-symkey-cache --pinentry-mode loopback \
    --passphrase-fd 3 "$@" 3<<<"$BW_ANDROID_RECOVERY"
}
archive | gpg_private --symmetric --cipher-algo AES256 --output "$backup"
gpg_private --decrypt "$backup" | cmp - <(archive)
unset BW_ANDROID_RECOVERY
printf 'Verified encrypted recovery copy in the Codespace: %s\n' "$backup"
printf 'Public certificate SHA-256: %s\n' "$(cat "$work/cert.sha256")"

check_environment
store_secret() {
  admin secret set "$1" --repo "$repo" --env "$target" >/dev/null 2>&1 ||
    fail "Write failed for $1. Inspect environment metadata and preserve the encrypted backup."
}
# The keystore is last so a partial run cannot sign an APK.
store_secret ANDROID_CERT_SHA256 < "$work/cert.sha256"
store_secret ANDROID_KEY_ALIAS < "$work/alias"
store_secret ANDROID_KEYSTORE_PASSWORD < "$work/password"
store_secret ANDROID_KEY_PASSWORD < "$work/password"
base64 -w0 "$work/release.p12" | store_secret ANDROID_KEYSTORE_BASE64
admin api "$api/secrets" | jq -e '
  .total_count == 5 and ([.secrets[].name] | sort) ==
  (["ANDROID_CERT_SHA256","ANDROID_KEY_ALIAS","ANDROID_KEYSTORE_PASSWORD","ANDROID_KEY_PASSWORD","ANDROID_KEYSTORE_BASE64"] | sort)
' >/dev/null || fail 'Unexpected metadata. Do not repeat provisioning.'
unset BW_ANDROID_PROVISIONER
echo 'Five secret names confirmed. Verify the backup in independent private storage before release.'
