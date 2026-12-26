#!/usr/bin/env bash
# Render the same server components to native programs and wasm1.
set -euo pipefail
host=$1
out=site/public
edge=site/.generated
work=$(mktemp -d)
trap 'rm -rf "$work"' EXIT
web=lyren/std/web
mkdir -p "$out"/{ja/playground,playground/examples,ja/ui,ui,content} "$edge" site/.work

unit() {
    "$host/c0_wide" > "$work/$1.b0" || { cat "$work/$1.b0" >&2; exit 1; }
    "$host/filter" < "$work/$1.b0" > "$work/$1"
    chmod 700 "$work/$1"
}

wasm() {
    "$host/wasm1" < "$work/$1.b0" > "$2.wasm"
    test -s "$2.wasm"
}

unit web < lyren/compiler/macros/web.lyr
bash .x/join.sh --raw lyren/std/doc/source.lyr | unit source
bash .x/join.sh --raw lyren/std/doc/markdown_main.lyr | unit markdown
bash .x/join.sh --raw "$web/decision.lyr" | unit decision
bash .x/join.sh --tools "$host" "$web/runtime.lyr" | unit client
wasm client "$out/client"
cp "$web/client.js" "$out/"
cp "$web/highlight.js" "$out/playground/"
bash .x/join.sh --raw "$web/native/desktop.lyr" | "$work/source" | unit desktop
install -m 700 "$work/desktop" site/.work/desktop
for page in home shell play contents; do
    bash .x/join.sh --raw "site/ui/$page.lyr" |
        "$work/web" | "$work/source" | unit "$page"
done
for page in showcase styles; do
    bash .x/join.sh --raw -- "site/ui/$page.lyr" "$web"/ui/*.lyr |
        "$work/web" | "$work/source" | unit "$page"
done
"$work/styles" > "$out/ui.css"
cp "$web"/ui/*.lyr "$out/ui/"
for page in shell contents markdown decision; do wasm "$page" "$edge/$page"; done

slugs=(hello functions guards wrappers streams packets reading native effects ownership types boot)
byte() { printf '%b' "\\$(printf '%03o' "$1")"; }
page() {
    { byte "$1"; byte "$lang"; printf '%s\n%s\n' "$2" "$other/$3"; cat; } |
        "$work/shell" > "$dir/$3"index.html
}
for lang in 0 1; do
    locale=en dir=$out other=/ja
    if ((lang)); then locale=ja dir=$out/ja other=; fi
    byte "$lang" | "$work/home" | page 0 'The fabric of computation' ''
    byte "$lang" | "$work/play" | page 2 Playground 'playground/'
    byte "$lang" | "$work/showcase" | page 3 'UI' 'ui/'
    for i in "${!slugs[@]}"; do
        name=${slugs[i]}
        file="$name.$locale.md"
        "$work/markdown" < "site/guide/$file" > "$work/body"
        title=$(sed -n '1s|^<h1>\([^<]*\)</h1>$|\1|p' "$work/body")
        test -n "$title"
        cp "site/guide/$file" "$out/content/$file"
        mkdir -p "$dir/learn/$name"
        { byte $((i + lang * 32)); cat "$work/body"; } |
            "$work/contents" | page 1 "$title" "learn/$name/"
    done
done
cp site/guide/examples/*.{lyr,in} "$out/playground/examples/"
cp site/guide/index.json "$out/playground/examples/"

# Generate the WebGL stages once. No shader compiler ships to the client.
bash .x/join.sh --raw lyren/std/shader/field.lyr | unit field
byte 0 | "$work/field" > "$out/field.vert"
byte 1 | "$work/field" > "$out/field.frag"
cp lyren/std/shader/webgl.js "$out/shader.js"
cp "$web/canvas.js" "$out/"

# These fixtures live outside public. Check native and wasm1 on identical data.
for file in lyren/std/ml/{demo,data_probe,ml_spec} "$web"/probe/{scenario,pixel_probe} \
            lyren/std/{sql,infra}/demo; do
    name=${file##*/}
    case "$file" in
        lyren/std/sql/demo) name=sql_demo ;;
        lyren/std/infra/demo) name=infra_demo ;;
    esac
    bash .x/join.sh --raw "$file.lyr" | unit "$name"
    install -m 700 "$work/$name" "site/.work/$name"
    wasm "$name" "$edge/$name"
done
