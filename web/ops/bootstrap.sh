#!/bin/sh
# Initial build for a new node1.gpu service directory. Does not replace live containers.
set -eu
export COPYFILE_DISABLE=1
tar --no-xattrs -czf - web/ops/edge.yml web/ops/services.yml | ssh -o BatchMode=yes node1.gpu '
 set -eu
 umask 077
 dest="$HOME/works/dorani"
 mkdir -p "$dest"
 cd "$dest"
 test ! -f compose.yml || { echo "Already initialized. Use deploy.sh."; exit 1; }
 mkdir -p model data releases
 touch auth.env
 tar xzf -
 cd model
 curl -fsSL --retry 3 "https://huggingface.co/unsloth/Qwen3.5-4B-GGUF/resolve/e87f176479d0855a907a41277aca2f8ee7a09523/Qwen3.5-4B-Q4_K_M.gguf" -o Qwen3.5-4B-Q4_K_M.gguf
 echo "00fe7986ff5f6b463e62455821146049db6f9313603938a70800d1fb69ef11a4  Qwen3.5-4B-Q4_K_M.gguf" | sha256sum -c -
 cd ..
 docker compose -p dorani-edge -f web/ops/edge.yml up -d
 cp web/ops/services.yml compose.yml
 RELEASE=initial PUBLIC_ORIGIN=https://localhost docker compose -p dorani up -d tutor
'
sh web/ops/deploy.sh
