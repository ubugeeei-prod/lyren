#!/usr/bin/env bash
# Render either language from the same templates. Only trusted, locally built
# programs supply HTML or metadata. Nothing in the editor uses this pipeline.
set -euo pipefail
host=$1
out=site/public
work=$(mktemp -d)
trap 'rm -rf "$work"' EXIT
mkdir -p "$out"/{ja/playground,playground/examples}
program() {
    {
        cat "$1.in"
        if [[ $2 = article ]]; then cat site/ui/article.lyr.in; fi
    } | "$work/encode" | "$host/c0" > "$work/unit" || { cat "$work/unit" >&2; exit 1; }
    "$host/filter" < "$work/unit" > "$work/$2"
    chmod 700 "$work/$2"
}
"$host/c0" < site/ui/encode.lyr | "$host/filter" > "$work/encode"
chmod 700 "$work/encode"
for page in home shell play contents; do program "site/ui/$page.lyr" "$page"; done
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
    for i in "${!slugs[@]}"; do
        name=${slugs[i]}
        program "site/guide/$name.$locale.lyr" article
        { byte "$lang"; byte "$lang"; } > "$work/locale"
        "$work/article" < "$work/locale" > "$work/body"
        title=$(sed -n 's/^<h1>\(.*\)<\/h1>$/\1/p' "$work/body")
        test -n "$title"
        mkdir -p "$dir/learn/$name"
        { byte $((i + lang * 32)); cat "$work/body"; } |
            "$work/contents" | page 1 "$title" "learn/$name/"
    done
done
cp site/guide/examples/*.{lyr,in} "$out/playground/examples/"
cp site/guide/index.json "$out/playground/examples/"
