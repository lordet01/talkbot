#!/bin/sh
set -eu
cd "$(dirname "$0")/.."
for source in public/*.js ./*.mjs; do node --check "$source"; done
node ops/record-talky.mjs --check
node --test --test-concurrency=2 --test-reporter=dot test/*.test.mjs ops/english-eval.mjs
node ops/conversation-stress.mjs >/dev/null
