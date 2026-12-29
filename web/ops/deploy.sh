#!/bin/sh
set -eu
cd "$(dirname "$0")/../.."
case "${1:-}" in
 --publish-main)
   repo=$PWD
   test "$(git branch --show-current)" = main
   commit=$(git rev-parse --verify HEAD)
   git diff --quiet "$commit" -- web sites/talkbot-mini/dist docs/talkyday
   test -z "$(git ls-files --others --exclude-standard -- web sites/talkbot-mini/dist)"
   # Build exactly what will be pushed. Local credentials, drafts and other
   # projects in this checkout cannot become part of the production image.
   scratch=$(mktemp -d "${TMPDIR:-/tmp}/talkyday-publish.XXXXXXXX")
   trap 'find "$scratch" -depth -delete' EXIT
   git archive "$commit" -- web sites/talkbot-mini/dist docs/talkyday/reading-provenance.json > "$scratch/source.tar"
   cd "$scratch"
   tar -xf source.tar
   (cd web && npm ci --prefer-offline --no-audit --no-fund --ignore-scripts)
   ;;
 "") ;;
 *) echo "Use sh web/ops/deploy.sh [--publish-main]" >&2; exit 2 ;;
esac
sh web/ops/check.sh
if test "${1:-}" = --publish-main; then
  test "$(git -C "$repo" rev-parse refs/heads/main)" = "$commit"
  # A verified commit may already be on main (for example on a redeploy).
  # Avoid requesting write credentials for a no-op. Still check the live
  # remote before activation and again after public verification.
  tip=$(git -C "$repo" ls-remote origin refs/heads/main)
  if test "${tip%%[[:space:]]*}" != "$commit"; then
    git -C "$repo" push origin "$commit:refs/heads/main"
  fi
  check_remote() {
    tip=$(git -C "$repo" ls-remote --exit-code origin refs/heads/main)
    test "${tip%%[[:space:]]*}" = "$commit" || { echo 'Remote main moved. Check its new tip before deployment.' >&2; exit 1; }
  }
  check_remote
fi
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
    node web/ops/verify-release.mjs "$release"
    if test "${1:-}" = --publish-main; then
      check_remote
      printf '%s\n' "$release" | grep -Eq '^v[A-Za-z0-9]+$'
      ssh -o BatchMode=yes -o ConnectTimeout=10 node1.gpu "cd ~/works/dorani && grep -qxF 'RELEASE=$release' .env && echo '$commit' > 'releases/$release/verified-commit'"
      printf 'Verified origin/main %s on %s\n' "$commit" "$release"
    fi ;;
  *) if test "${1:-}" = --publish-main; then echo 'Public domain verification missing.' >&2; exit 1; fi ;;
esac
