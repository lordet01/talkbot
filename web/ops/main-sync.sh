#!/bin/bash
# Trusted server-side copy, installed separately from the public application tree.
set -euo pipefail
umask 077
cd "$HOME/works/dorani"
sync=$PWD/main-sync
url=https://github.com/lordet01/talkbot.git
export GIT_TERMINAL_PROMPT=0 GIT_CONFIG_GLOBAL=/dev/null
repo() { git --git-dir="$sync/upstream.git" -c credential.helper= -c core.hooksPath=/dev/null "$@"; }
head_sha() { repo ls-remote --exit-code "$url" refs/heads/main | cut -f1; }
exec 9>release.lock
flock -n 9 || exit 0
test "$(sed -n 's/^PUBLIC_ORIGIN=//p' .env)" = https://talkyday.xyz
previous=$(sed -n 's/^RELEASE=//p' .env)
[[ $previous =~ ^v[A-Za-z0-9]+$ ]]
base=$(cat "$sync/anchor")
if [[ -s $sync/verified ]]; then
  read -r base deployed < "$sync/verified"
fi
sha=$(head_sha)
[[ $sha =~ ^[0-9a-f]{40}$ && $base =~ ^[0-9a-f]{40}$ ]]
if [[ $sha == "$base" && -s $sync/verified ]]; then exit 0; fi
# A broken candidate must not be rebuilt on every tick. A new push retries immediately.
if [[ -s $sync/failed && $(cat "$sync/failed") == "$sha" ]]; then exit 0; fi
repo fetch --quiet --no-tags --no-recurse-submodules "$url" refs/heads/main:refs/remotes/origin/main
[[ $(repo rev-parse FETCH_HEAD) == "$sha" ]] || exit 0
repo merge-base --is-ancestor "$base" "$sha" || { echo 'Refusing non-forward main update.' >&2; exit 1; }

paths=(web sites/talkbot-mini/dist docs/talkyday/reading-provenance.json)
if repo ls-tree -r "$sha" -- "${paths[@]}" | grep -Ev '^100(644|755) blob ' >/dev/null; then
  echo 'Only regular files can enter the build.' >&2
  exit 1
fi
stage=$(mktemp -d "$sync/work.XXXXXXXX")
trap 'find "$stage" -depth -delete' EXIT
repo archive --format=tar "$sha" -- "${paths[@]}" | (umask 022; tar -xf - -C "$stage")
# A main update can deploy the app, never replace the host scripts, mounts or build recipe.
cmp compose.yml "$stage/web/ops/services.yml"
cmp "releases/$previous/web/Dockerfile" "$stage/web/Dockerfile"
cp "$sync/check.sh" "$stage/web/ops/check.sh"
chmod 644 "$stage/web/ops/check.sh"
target=$(mktemp -d "$PWD/releases/vXXXXXXXX")
(cd "$stage"; tar --exclude='*/.*' -cf - web/Dockerfile web/package.json web/package-lock.json \
  web/*.mjs web/public web/ops/services.yml sites/talkbot-mini/dist) | (umask 022; tar xf - -C "$target")
echo "Checking main $sha"
if ! result=$(sh "$sync/activate.sh" "$target" "$stage"); then
  echo "$sha" > "$sync/failed"
  echo "Failed to release $sha. Check the journal before retrying." >&2
  exit 1
fi
release=$(sed -n 's/^RELEASE=//p' .env)
[[ $result == *"$release https://talkyday.xyz" ]]
docker run --rm --read-only --cap-drop ALL --security-opt no-new-privileges \
  --memory 256m --cpus 1 --pids-limit 64 --user 1000:1000 --entrypoint node \
  -v "$sync/verify-release.mjs:/check/ops/verify-release.mjs:ro" \
  -v "$stage/web/public:/check/public:ro" "dorani-web:$release" /check/ops/verify-release.mjs "$release"
printf '%s %s\n' "$sha" "$release" > "$sync/verified.next"
mv "$sync/verified.next" "$sync/verified"
: > "$sync/failed"
echo "Verified main $sha on $release"
