#!/bin/sh
# Install only reviewed operations files. Supply the first accepted Git commit.
set -eu
cd "$(dirname "$0")"
anchor=${1:?Supply the full Git commit ID from origin/main}
printf '%s\n' "$anchor" | grep -Eq '^[0-9a-f]{40}$'
test "${#anchor}" = 40
export COPYFILE_DISABLE=1
tar --no-xattrs -czf - main-sync.sh activate.sh check.sh verify-release.mjs talkyday-main.service talkyday-main.timer |
 ssh -o BatchMode=yes -o ConnectTimeout=10 node1.gpu "bash -eu -c '
  umask 077
  cd \"\$HOME/works/dorani\"
  exec 9>release.lock
  flock -w 60 9
  mkdir -p main-sync \"\$HOME/.config/systemd/user\"
  cd main-sync
  tar xzf -
  chmod 644 verify-release.mjs
  if test ! -d upstream.git; then git init -q --bare upstream.git; fi
  if test ! -s anchor; then echo $anchor > anchor; fi
  install -m 600 talkyday-main.service talkyday-main.timer \"\$HOME/.config/systemd/user/\"
  systemctl --user daemon-reload
  systemctl --user enable --now talkyday-main.timer
 '"
