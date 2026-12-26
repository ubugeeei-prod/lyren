#!/usr/bin/env bash
set -euo pipefail
mkdir -p .work
work=$(mktemp -d "$PWD/.work/site-build.XXXXXXXX")
trap 'rm -rf "$work"' EXIT
bash site/build_wasm.sh "$work"
bash site/pages.sh "$work"
