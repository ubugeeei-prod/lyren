#!/usr/bin/env bash
set -euo pipefail
mkdir -p .work
work=$(mktemp -d "$PWD/.work/site-build.XXXXXXXX")
trap 'rm -rf "$work"' EXIT
bash site/build_wasm.sh "$work"
bash site/pages.sh "$work"
# The conformance tests compile independent positive and negative fixtures.
mkdir -p site/.work/host
install -m 700 "$work"/{c0,filter} site/.work/host/
