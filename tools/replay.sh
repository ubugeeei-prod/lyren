#!/bin/sh
set -eu
cd "$(dirname "$0")/.."
tmp=$(mktemp -d)
trap 'rm -rf "$tmp"' EXIT
PYTHONHASHSEED=0 TZ=UTC sh tools/check.sh > "$tmp/a" || { cat "$tmp/a"; exit 1; }
cat "$tmp/a"
mkdir "$tmp/work tree"
cp -R .config.lr tools tests spec src "$tmp/work tree/"
(cd "$tmp/work tree" && PYTHONHASHSEED=714 TZ=Asia/Tokyo sh tools/check.sh) > "$tmp/b" || { cat "$tmp/b"; exit 1; }
diff -u "$tmp/a" "$tmp/b"
