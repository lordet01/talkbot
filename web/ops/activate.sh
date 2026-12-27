#!/bin/sh
# Run under release.lock in ~/works/dorani. Only a trusted copy runs on the host.
set -eu
target=$1
release=${target##*/}
test "$target" = "$PWD/releases/$release"
test -d "$target/web"
previous=$(sed -n "s/^RELEASE=//p" .env 2>/dev/null || true)
origin=$(sed -n "s/^PUBLIC_ORIGIN=//p" .env 2>/dev/null || true)
# Re-running the delivery step must not disconnect a call on an identical build.
if test -n "$previous" && test "$origin" = https://talkyday.xyz &&
   diff -qr "releases/$previous/web" "$target/web" >/dev/null &&
   diff -qr "releases/$previous/sites" "$target/sites" >/dev/null &&
   curl -fsS --max-time 3 -H "Host: talkyday.xyz" http://127.0.0.1:13500/ | grep -F "name=\"talkyday-release\" content=\"$previous\"" >/dev/null; then
  unchanged=1
  image=$previous
else
  unchanged=0
  image=$release
  (cd "$target" && docker build -f web/Dockerfile -t "dorani-web:$release" .) > "$release.log" 2>&1 || { tail -12 "$release.log" >&2; exit 1; }
fi
# Test the exact candidate image before it can access live credentials or data.
if test -n "${2:-}"; then
  docker run --rm --network none --read-only --cap-drop ALL --security-opt no-new-privileges \
    --tmpfs /tmp:size=96m,mode=1777 --pids-limit 256 --memory 768m --cpus 2 \
    -v "$2/web/test:/srv/web/test:ro" -v "$2/web/ops:/srv/web/ops:ro" -v "$2/docs:/srv/docs:ro" \
    "dorani-web:$image" sh ops/check.sh >&2
fi
if test "$unchanged" = 1; then
  test "$release" != "$previous"
  find "$target" -depth -delete
  echo "Unchanged release $previous. Skipping restart." >&2
  printf "%s %s\n" "$previous" "$origin"
  exit 0
fi
# The fixed domain is committed only after the named tunnel passes its HTTPS check.
current=$(sed -n "s/^PUBLIC_ORIGIN=//p" .env 2>/dev/null || true)
case "$current" in
  https://talkyday.xyz) ;;
  ""|https://*.trycloudflare.com)
    if grep -qxF https://talkyday.xyz public-origin 2>/dev/null; then
      echo "Inconsistent domain configuration. Check .env and public-origin." >&2
      exit 1
    fi
    current=$(docker compose -p dorani-edge -f web/ops/edge.yml logs --no-color 2>&1 | grep -Eo "https://[-a-z0-9]+[.]trycloudflare[.]com" | grep -v "//api[.]" | tail -1) ;;
  *) echo "Unexpected PUBLIC_ORIGIN. Check .env." >&2; exit 1 ;;
esac
test -n "$current"
legacy=$(sed -n "s/^LEGACY_PUBLIC_ORIGIN=//p" .env 2>/dev/null || true)
cp compose.yml "$target/compose.previous.yml"
cp "$target/web/ops/services.yml" compose.yml
export PUBLIC_ORIGIN="$current" LEGACY_PUBLIC_ORIGIN="$legacy" RELEASE="$release"
rollback(){
  if test -n "$previous"; then
    echo "Application did not become ready. Restoring $previous" >&2
    cp "$target/compose.previous.yml" compose.yml
    RELEASE="$previous" docker compose -p dorani up -d --no-deps app >&2
  fi
  exit 1
}
docker compose -p dorani up -d --no-deps app >&2 || rollback
for n in $(seq 1 25); do
  if curl -fsS --max-time 2 -H "Host: ${current#https://}" http://127.0.0.1:13500/ 2>/dev/null | grep -F "name=\"talkyday-release\" content=\"$release\"" >/dev/null; then
    printf "\n%s %s\n" "$release" "$current"
    printf "RELEASE=%s\nPUBLIC_ORIGIN=%s\nLEGACY_PUBLIC_ORIGIN=%s\n" "$release" "$current" "$legacy" > .env.next
    mv .env.next .env
    echo "$current" > public-origin.next
    mv public-origin.next public-origin
    exit 0
  fi
  sleep 1
done
rollback
