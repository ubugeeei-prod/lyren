#!/bin/sh
set -eu
cd "$(dirname "$0")/.."
python3 -B tools/audit.py
python3 -B tests/run.py --verify
node tests/literals.mjs --check
node src/tooling/test.mjs
tmp=$(mktemp -d)
trap 'rm -rf "$tmp"' EXIT
cp -R src/ir "$tmp/plectra"
(cd "$tmp/plectra" && node test.mjs && node cli.mjs examples/poly.json test.wasm && cmp test.wasm examples/poly.wasm)
