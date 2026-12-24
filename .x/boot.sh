#!/usr/bin/env bash
# Build only the binder, linker and workspace packer before handing off to Lyren.
set -euo pipefail
# On a terminal, show the plain output of a second run of this script.
if [[ $(uname -sm) == "Darwin arm64" ]] && source .x/boot-ui.sh; then
    set +e
    boot_console
    exit
fi

umask 077
mkdir -p .work
w=$(mktemp -d "$PWD/.work/boot.XXXXXXXX")
trap 'rm -rf "$w"' EXIT
c=lyren/bootstrap/c0/core
n=lyren/compiler/backends/native
m=lyren/bootstrap/b0/mlir
# C0 reads at most 122,879 source bytes. Comment lines do not count.
code() { sed '/^[[:space:]]*\/\//d' "$@"; }
code "$c"/{layout,lexer,modules,image,signatures,expressions,variants,emit,clauses}.lyr \
    "$n/process_entry.lyr" > "$w/bind.lyr"
code "$c"/{layout_wide,lexer,modules,image,signatures,expressions,variants,emit,clauses}.lyr \
    "$n/process_entry.lyr" > "$w/bind_wide.lyr"
cat "$n"/{process,host_process,report_process}.lyr lyren/build/native/records.lyr \
    .x/native_host.lyr > "$w/api.lyr"

mach() {
    "$linker" -arch arm64 -platform_version macos 13.0 13.0 \
        -syslibroot "$sdk" -lSystem -o "$w/$1" "$w/$1.o"
}

# Only reuse a complete, local installation built with these exact tools.
previous=
darwin_cache() {
    local driver prior LC_ALL=C
    {
        printf '%s\n' "$sdk" "$linker"
        /usr/bin/xcrun --sdk macosx --show-sdk-version
        /usr/bin/shasum -a 256 "$linker" .x/{boot.sh,native_host.lyr,build_steps.lyr,workspace.lyr,darwin_sources.lyr,darwin_pack.lyr} \
            "$seed" "$c/compiler.b0" "$c"/*.lyr "$n"/*.lyr \
            lyren/build/native/records.lyr
    } > "$w/toolchain"
    find lyren -name .x -prune -o -name '*.lyr' -exec /usr/bin/shasum -a 256 {} + |
        LC_ALL=C sort > "$w/sources"
    [[ ${LYREN_BOOT_REBUILD:-0} != 1 && -f .work/boot-path ]] || return 0
    IFS= read -r driver < .work/boot-path || return 0
    prior=${driver%/lyren}
    [[ $prior == "$PWD"/.work/boot.???????? && -x $driver ]] || return 0
    cmp -s "$w/toolchain" "$prior/toolchain" || return 0
    (cd "$prior" && /usr/bin/shasum -a 256 -c outputs >/dev/null 2>&1) || return 0
    previous=$prior
    if cmp -s "$w/sources" "$prior/sources"; then
        echo 'Reusing workspace tools' >&2
        "$driver" tasks >/dev/null
        if [[ -t 1 ]]; then echo 'Ready. Run ./x to list tasks.'
        else printf 'Built %s\n' "$driver"; fi
        exit 0
    fi
}

# The first programs have no buffers and make one system call for each byte.
# That costs little on a pipe and much on a file, so cat writes their files.
darwin_tools() {
    echo 'Compiling c0' >&2
    cp "$seed" "$w/seed.o"
    mach seed
    "$w/seed" < "$c/compiler.b0" | cat > "$w/c0.o"
    mach c0
    echo 'Compiling lower' >&2
    cat "$n"/{darwin_macho,darwin_word,darwin_segment,darwin_arm64}.lyr \
        > "$w/lower.lyr"
    "$w/c0" < "$w/lower.lyr" | "$w/seed" | cat > "$w/lower.o"
    mach lower
    cat "$n"/{darwin_macho,darwin_word,darwin_segment}.lyr > "$w/arm64.lyr"
    sed '/^let main :/,$d' "$n/darwin_arm64.lyr" >> "$w/arm64.lyr"
    cat "$n/darwin_host.lyr" >> "$w/arm64.lyr"
    cat "$w/arm64.lyr" "$n"/{darwin_threads,darwin_process}.lyr | code \
        > "$w/link.lyr"
    for tool in bind link; do
        "$w/c0" < "$w/$tool.lyr" | "$w/lower" | cat > "$w/plain_$tool.o"
        mach "plain_$tool"
    done
    # A process has buffers. The packer runs these three for every tool. The
    # header of layout_wide.lyr must stay at the top of its unit.
    for tool in bind bind_wide link; do
        printf 'Building %s\n' "$tool" >&2
        cat "$w/$tool.lyr" "$n/process.lyr" | code |
            "$w/plain_bind" | "$w/plain_link" | cat > "$w/$tool.o"
        mach "$tool"
    done
    echo 'Building workspace packer' >&2
    cat "$w/api.lyr" .x/{build_steps,workspace,darwin_sources,darwin_pack}.lyr |
        "$w/bind" | "$w/link" > "$w/pack.o"
    mach pack
}

# The display plays a lyre that these tools have just built. A trial run at
# the end of its input shows that it works.
darwin_lyre() {
    source .x/lyre.sh
    lyre_unit > "$w/lyre.lyr"
    if cmp -s "$w/lyre.lyr" .work/lyre.lyr; then return; fi
    "$w/bind" < "$w/lyre.lyr" | "$w/link" > "$w/lyre.o"
    mach lyre
    "$w/lyre" 3</dev/null 4>/dev/null 5>/dev/null
    rm -f .work/lyre.lyr
    mv -f "$w/lyre" .work/lyre
    mv "$w/lyre.lyr" .work/lyre.lyr
    echo 'Linked lyre' >&2
}

case $(uname -s)-$(uname -m) in
    Darwin-arm64)
        echo 'Locating macOS SDK' >&2
        sdk=$(/usr/bin/xcrun --sdk macosx --show-sdk-path)
        seed=lyren/bootstrap/b0/native/darwin-arm64.o
        (cd "${seed%/*}" && /usr/bin/shasum -a 256 -c darwin.sha256 >/dev/null)
        # LYREN_LD names another linker by absolute path.
        linker=${LYREN_LD:-$(/usr/bin/xcrun --find ld)}
        darwin_cache
        if [[ -n $previous ]]; then
            echo 'Reusing native toolchain' >&2
            cp "$previous"/{bind,bind_wide,link,pack,arm64.lyr} "$w/"
        else
            darwin_tools
        fi
        if [[ -n ${LYREN_LYRE:-} ]]; then darwin_lyre & fi
        ;;
    Linux-x86_64)
        seed="$m/linux0.static"
        "$seed" < "$c/compiler.b0" > "$w/c0"
        chmod 700 "$w/c0"
        "$w/c0" < "$w/bind.lyr" | "$seed" > "$w/bind"
        cat "$n"/{linux_x64,linux_process}.lyr | "$w/c0" | "$seed" > "$w/link"
        chmod 700 "$w/bind" "$w/link"
        cat "$w/api.lyr" .x/{build_steps,workspace,pack}.lyr | "$w/bind" | "$w/link" > "$w/pack"
        chmod 700 "$w/pack"
        ;;
    *) echo 'Expected Apple silicon or Linux x86-64.' >&2; exit 1 ;;
esac

echo 'Building workspace tools' >&2
if [[ -n $previous ]]; then
    "$w/pack" "$w" "$previous"
else
    "$w/pack" "$w"
fi
echo 'Checking lyren tasks' >&2
"$w/lyren" tasks >/dev/null
if [[ -f $w/toolchain ]]; then
    (cd "$w" && /usr/bin/shasum -a 256 bind bind_wide link pack arm64.lyr lyren \
        units/* workspace-tools/* > outputs)
fi
printf '%s\n' "$w/lyren" > "$w/current"
trap - EXIT
mv -f "$w/current" .work/boot-path
if [[ -t 1 ]]; then
    echo 'Ready. Run ./x to list tasks.'
else
    printf 'Built %s/lyren\n' "$w"
fi
