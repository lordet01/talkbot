#!/bin/sh
set -eu
cd "$(dirname "$0")/../.."
sh web/ops/check.sh
# Run from the project root. The allow-list intentionally excludes dotfiles and databases.
export COPYFILE_DISABLE=1
result=$(tar --no-xattrs --exclude='*/.*' -czf - web/Dockerfile web/package.json web/package-lock.json \
 web/*.mjs web/public web/ops/services.yml web/ops/activate.sh sites/talkbot-mini/dist | \
 ssh -o BatchMode=yes -o ConnectTimeout=10 node1.gpu '
 set -eu
 cd "$HOME/works/dorani"
 exec 9>release.lock
 flock -n 9
 target=$(mktemp -d "$PWD/releases/vXXXXXXXX")
 tar xzf - -C "$target"
 mv "$target/web/ops/activate.sh" "$target/activate.sh"
 sh "$target/activate.sh" "$target"
')
printf '%s\n' "$result"
case "$result" in
  *" https://talkyday.xyz")
    release=$(printf '%s\n' "$result" | tail -1 | cut -d" " -f1)
    test -n "$release"
    node web/ops/verify-release.mjs "$release" ;;
esac
