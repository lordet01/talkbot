#!/bin/sh
# Run in ~/works/dorani on node1.gpu after DNS, TLS and Firebase setup.
set -eu
umask 077
exec 9>release.lock
flock -n 9
domain=https://talkyday.xyz
old=$(sed -n 's/^PUBLIC_ORIGIN=//p' .env)
case "$old" in
  "$domain") echo "Already configured: $domain"; exit 0 ;;
  https://*.trycloudflare.com) test "$old" = "$(cat public-origin)" ;;
  *) echo "Unexpected PUBLIC_ORIGIN. Check .env." >&2; exit 1 ;;
esac
test -s tunnel.token && test "$(stat -c %a tunnel.token)" = 600 || {
  echo "Expected a non-empty tunnel.token with mode 0600." >&2; exit 1
}
export TUNNEL_USER="$(id -u):$(id -g)"
docker compose -p dorani-fixed -f web/ops/talkyday.yml up -d

# /healthz is available before the app accepts the new Host header.
for n in $(seq 1 20); do
  if [ "$(curl -fsS --max-time 4 "$domain/healthz" 2>/dev/null)" = '{"ok":true}' ]; then break; fi
  if [ "$n" = 20 ]; then echo "New HTTPS tunnel unavailable. Current app unchanged." >&2; exit 1; fi
  sleep 2
done

switch_app() {
  PUBLIC_ORIGIN="$1" LEGACY_PUBLIC_ORIGIN="$2" docker compose -p dorani up -d --no-deps app
}
rollback() {
  trap - EXIT HUP INT TERM
  echo "Domain switch failed. Restoring the previous origin." >&2
  mv .env.before-domain .env
  printf '%s\n' "$old" > public-origin
  switch_app "$old" ""
  exit 1
}
cp .env .env.before-domain
trap rollback EXIT
trap 'exit 1' HUP INT TERM
switch_app "$domain" "$old"
for n in $(seq 1 15); do
  if curl -fsS --max-time 4 "$domain/" 2>/dev/null | grep -q '토키데이' &&
     curl -fsS --max-time 4 -H "Origin: $domain" -H 'X-Dorani: web' \
       -H 'Content-Type: application/json' --data '{}' "$domain/api/session" 2>/dev/null |
       grep -q '"loggedIn":false' &&
     [ "$(curl -fsS --max-time 4 -o /dev/null -w '%{redirect_url}' "$old/" 2>/dev/null)" = "$domain/" ]; then
    sed -e "s|^PUBLIC_ORIGIN=.*|PUBLIC_ORIGIN=$domain|" -e '/^LEGACY_PUBLIC_ORIGIN=/d' .env > .env.next
    printf 'LEGACY_PUBLIC_ORIGIN=%s\n' "$old" >> .env.next
    mv .env.next .env
    printf '%s\n' "$domain" > public-origin.next
    mv public-origin.next public-origin
    trap - EXIT HUP INT TERM
    echo "Verified: $domain"
    exit 0
  fi
  sleep 2
done
exit 1
