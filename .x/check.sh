#!/bin/sh
set -eu
cd "$(dirname "$0")/.."
python3 -B .x/audit.py
python3 -B tests/run.py --verify
node tests/literals.mjs --check
node lyren/tooling/test.mjs
tmp=$(mktemp -d)
trap 'rm -rf "$tmp"' EXIT
cp -R plectra "$tmp/plectra"
(cd "$tmp/plectra" && node test.mjs && node cli.mjs examples/poly.json test.wasm && cmp test.wasm examples/poly.wasm)
