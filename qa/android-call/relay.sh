#!/usr/bin/env bash
# Private two-party relay. No published Docker ports, external routes or permanent users.
set -euo pipefail
umask 077
[[ "$RUNNER_ENVIRONMENT" = github-hosted && "$GITHUB_ACTIONS" = true ]]
secret_dir="$RUNNER_TEMP/voice-relay"
mkdir -m 700 "$secret_dir"
openssl rand -hex 24 > "$secret_dir/pass"
cat > "$secret_dir/turn.conf" <<EOF
realm=local.test
lt-cred-mech
user=client:$(cat "$secret_dir/pass")
fingerprint
no-cli
no-tls
no-dtls
no-tcp-relay
no-multicast-peers
min-port=49000
max-port=49032
total-quota=12
log-file=stdout
pidfile=/tmp/turn.pid
userdb=/tmp/turn.db
EOF
# An empty Docker build context keeps the credentials out of every image layer.
docker build --quiet -t bw-local-turn - <<'EOF'
FROM ubuntu:24.04
RUN apt-get update -qq && DEBIAN_FRONTEND=noninteractive apt-get install --no-install-recommends -y coturn && apt-get clean
EOF
docker network create --internal bw-private >/dev/null
[[ "$(docker network inspect bw-private --format '{{.Internal}}')" = true ]]
docker run -d --name bw-relay --network bw-private --cap-drop ALL --security-opt no-new-privileges \
  --mount "type=bind,src=$secret_dir/turn.conf,dst=/lab.conf,readonly" --user "$(id -u):$(id -g)" \
  bw-local-turn sh -ec '
    ip=$(hostname -i)
    exec turnserver -c /lab.conf --listening-ip="$ip" --relay-ip="$ip" --allowed-peer-ip="$ip" \
      --denied-peer-ip=0.0.0.0-255.255.255.255 --denied-peer-ip=::-ffff:ffff:ffff:ffff:ffff:ffff:ffff:ffff
  ' >/dev/null
ip="$(docker inspect bw-relay -f '{{(index .NetworkSettings.Networks "bw-private").IPAddress}}')"
[[ -n "$ip" && -z "$(docker port bw-relay)" ]]
for i in {1..15}; do
  if (echo > "/dev/tcp/$ip/3478") 2>/dev/null; then
    echo "BW_TURN_IP=$ip" >> "$GITHUB_ENV"
    echo 'Isolated TURN listener ready. No published ports.'
    exit 0
  fi
  sleep 1
done
echo 'Private TURN server did not start' >&2
exit 1
