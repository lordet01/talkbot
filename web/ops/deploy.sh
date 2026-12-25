#!/bin/sh
set -eu
# Run from the project root. The allow-list intentionally excludes dotfiles and databases.
export COPYFILE_DISABLE=1
tar --no-xattrs -czf - web/Dockerfile web/package.json web/package-lock.json \
 web/*.mjs web/public web/ops/services.yml sites/talkbot-mini/dist | \
 ssh -o BatchMode=yes -o ConnectTimeout=10 node1.gpu '
 set -eu
 cd "$HOME/works/dorani"
 exec 9>release.lock
 flock -n 9
 target=$(mktemp -d "$PWD/releases/vXXXXXXXX")
 release=${target##*/}
 tar xzf - -C "$target"
 cd "$target"
 docker build -f web/Dockerfile -t "dorani-web:$release" . > ../../"$release".log 2>&1 || { tail -12 ../../"$release".log; exit 1; }
 cd ../..
 current=$(docker compose -p dorani-edge -f web/ops/edge.yml logs --no-color 2>&1 | grep -Eo "https://[-a-z0-9]+[.]trycloudflare[.]com" | grep -v "//api[.]" | tail -1)
 test -n "$current"
 cp "$target/web/ops/services.yml" compose.yml
 export PUBLIC_ORIGIN="$current" RELEASE="$release"
 docker compose -p dorani up -d --no-deps app
 for n in $(seq 1 25); do
   if curl -fsS --max-time 2 http://127.0.0.1:13500/healthz 2>/dev/null; then
     printf "\n%s %s\n" "$release" "$current"
     echo "$current" > public-origin
     printf "RELEASE=%s\nPUBLIC_ORIGIN=%s\n" "$release" "$current" > .env
     exit 0
   fi
   sleep 1
 done
 docker compose -p dorani logs --tail=5 app
 exit 1
'
