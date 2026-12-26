#!/usr/bin/env bash
# From a trusted Linux x86-64 checkout, run bash site/build_wasm.sh.
# Pass an optional directory to retain the host tools for the site builder.
set -euo pipefail

if [[ $(uname -sm) != 'Linux x86_64' || ! -f .config.lyr || ! -f site/build_wasm.sh ]]
then
    echo 'Run bash site/build_wasm.sh [tools] at the Lyren root on Linux x86-64.' >&2
    exit 1
fi

# The checked-in seed accepts only small images. Build the modern lowerer
# before making the wider C0 needed by the module writer and formatter.
source .x/first_stage.sh
(cd lyren/bootstrap/b0/native && sha256sum -c linux.sha256)
mkdir -p .work
work=$(mktemp -d "$PWD/.work/site.XXXXXXXX")
trap 'rm -rf "$work"' EXIT
first_units "$work"
first_tools "$work"
compiler layout_wide "$c/b0_entry.lyr" > "$work/c0_wide.lyr"
first_image "$work/c0_wide" "$work/c0"
first_program "$work/c0_wide" "$work/filter" "$work/c0_wide.b0"

# The locator and formatter import standard modules written in the full
# dialect. Follow .x/join.sh's bootstrap order, leaving root binaries alone.
site_tool() {
    local name=$1 files=$2
    bash .x/join.sh --raw "$files" > "$work/$name.lyr"
    first_image "$work/$name" "$work/c0_wide"
    first_program "$work/$name" "$work/filter" "$work/$name.b0"
}

site_tool lsp_parse lyren/elaborate/parse.files
site_tool next_groups lyren/elaborate/groups.files
site_tool lsp_check lyren/elaborate/check.files
site_tool lsp_settle lyren/elaborate/settle.files
site_tool next_module lyren/modules/module.files

# Keep generated assets out of the deploy directory until every tool builds.
mkdir "$work/wasm" "$work/examples"

site_image() {
    local name=$1
    shift
    bash .x/join.sh --tools "$work" "$@" > "$work/$name.lyr"
    first_image "$work/$name" "$work/c0_wide"
}

site_wasm() {
    "$work/wasm1" < "$work/$1.b0" > "$work/wasm/$1.wasm"
    test -s "$work/wasm/$1.wasm"
}

site_image backend lyren/compiler/backends/wasm/wasm1.lyr
first_program "$work/wasm1" "$work/filter" "$work/backend.b0"
cp "$c/compiler.b0" "$work/compiler.b0"
site_wasm compiler
site_wasm backend
site_image locate lyren/playground/locate.lyr
site_image lint lyren/lint/lint.lyr
site_image format lyren/fmt/{table,align,fmt}.lyr
cat "$n"/{linux_x64,lower_entry}.lyr > "$work/native.lyr"
first_image "$work/native" "$work/c0"
for name in locate lint format native; do
    site_wasm "$name"
done
for file in site/tools/*.lyr lyren/std/web/tokens.lyr; do
    name=$(basename "$file" .lyr)
    cp "$file" "$work/$name.lyr"
    first_image "$work/$name" "$work/c0"
    site_wasm "$name"
done

site_image codes lyren/playground/codes.lyr
first_program "$work/codes" "$work/filter" "$work/codes.b0"
"$work/codes" > "$work/wasm/codes.txt"
cp lyren/playground/examples/{uppercase,count,frames,clauses,identifiers}.lyr \
    lyren/playground/examples/{postfix,unknown}.lyr \
    lyren/compiler/examples/{tree,example}.lyr "$work/examples/"

if [[ -n ${1:-} ]]; then
    mkdir -p "$1"
    install -m 700 "$work"/{c0,c0_wide,filter,wasm1,lsp_parse,lsp_check,lsp_settle,next_groups,next_module} "$1/"
    install -m 700 "$linux_seed" "$1/seed"
fi
dest=site/public/playground
mkdir -p "$dest"/{examples,wasm}
cp "$work/wasm"/* "$dest/wasm/"
cp "$work/examples"/* "$dest/examples/"
