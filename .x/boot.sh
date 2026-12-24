#!/usr/bin/env bash
# Build only the binder, linker and workspace packer before handing off to Lyren.
set -euo pipefail
if [[ $# == 0 ]]; then
    jobs=$(getconf _NPROCESSORS_ONLN)
elif [[ $# == 2 && $1 == --jobs && $2 =~ ^[1-9][0-9]?$ && $2 -le 64 ]]; then
    jobs=$2
else
    echo 'Usage: ./x boot [--jobs N], with N from 1 to 64' >&2
    exit 2
fi
# On a terminal, show the plain output of a second run of this script.
if [[ $(uname -sm) == "Darwin arm64" ]] && source .x/boot-ui.sh; then
    set +e
    boot_console "$jobs"
    exit
fi

umask 077
mkdir -p .work
w=$(mktemp -d "$PWD/.work/boot.XXXXXXXX")
trap 'rm -rf "$w"' EXIT
# .x/old_installs.lyr says what the two lines of this file mean.
echo "${w##*/}" > "$w/history"
c=lyren/bootstrap/c0/core
n=lyren/compiler/backends/native
m=lyren/bootstrap/b0/mlir
# C0 reads at most 122,879 source bytes. Comment lines do not count.
code() { sed '/^[[:space:]]*\/\//d' "$@"; }
join() { bash .x/join.sh "$@"; }
join "$c"/{layout,lexer,modules,image,signatures,expressions,variants,emit,clauses}.lyr \
    "$n/process_entry.lyr" | code > "$w/bind.lyr"
join "$c"/{layout_wide,lexer,modules,image,signatures,expressions,variants,emit,clauses}.lyr \
    "$n/process_entry.lyr" | code > "$w/bind_wide.lyr"
api=("$n"/{process,host_process,report_process}.lyr lyren/build/native/records.lyr
    .x/native_host.lyr)

# The install that .work/boot-path names, or nothing.
current_install() {
    local driver
    driver=$(cat .work/boot-path 2>/dev/null || true)
    echo "${driver%/lyren}"
}

# Make an install the current one. The one before it stays beside it.
name_install() {
    local before
    before=$(current_install)
    printf '%s/lyren\n' "$1" > "$w/current"
    mv -f "$w/current" .work/boot-path
    printf '%s\n' "${1##*/}" "${before##*/}" > "$1/history"
}

# Remove the installs that nobody uses. This cannot make a boot fail.
finish() {
    "$1/old_installs" .work || true
    if [[ -t 1 ]]; then echo 'Ready. Run ./x to list tasks.'
    else printf 'Built %s/lyren\n' "$1"; fi
}

mach() {
    "$linker" -arch arm64 -platform_version macos 13.0 13.0 \
        -syslibroot "$sdk" -lSystem -o "$w/$1" "$w/$1.o"
}

# Only reuse a complete, local installation built with these exact tools. The
# one before the current one is there for somebody who goes back one step.
previous=
darwin_cache() {
    local current name prior LC_ALL=C
    {
        printf '%s\n' "$sdk" "$linker"
        /usr/bin/xcrun --sdk macosx --show-sdk-version
        /usr/bin/shasum -a 256 "$linker" .x/{boot.sh,join.sh,native_host.lyr,old_installs.lyr,build_steps.lyr,workspace.lyr,darwin_sources.lyr,darwin_units.lyr,darwin_pack.lyr} \
            "$seed" "$c/compiler.b0" "$c"/*.lyr "$n"/*.lyr \
            lyren/build/native/records.lyr lyren/cli/memory.lyr
    } > "$w/toolchain"
    find .config.lyr lyren -name .x -prune -o -name '*.lyr' -exec /usr/bin/shasum -a 256 {} + |
        LC_ALL=C sort > "$w/sources"
    [[ ${LYREN_BOOT_REBUILD:-0} != 1 ]] || return 0
    current=$(current_install)
    name=${current##*/}
    for name in "$name" "$(sed -n 2p ".work/$name/history" 2>/dev/null)"; do
        prior=$PWD/.work/$name
        [[ $name == boot.???????? && -x $prior/lyren ]] || continue
        cmp -s "$w/toolchain" "$prior/toolchain" || continue
        (cd "$prior" && /usr/bin/shasum -a 256 -c outputs >/dev/null 2>&1) || continue
        previous=${previous:-$prior}
        cmp -s "$w/sources" "$prior/sources" || continue
        echo 'Reusing workspace tools' >&2
        "$prior/lyren" tasks >/dev/null
        [[ $current -ef $prior ]] || name_install "$prior"
        finish "$prior"
        exit 0
    done
}

# The first programs have no buffers and make one system call for each byte.
# That costs little on a pipe and much on a file, so cat writes their files.
darwin_plain() {
    "$w/c0" < "$w/$1.lyr" | "$w/seed" | cat > "$w/plain_$1.o"
    mach "plain_$1"
}

# A process has buffers. The plain pair is there only to build this one.
darwin_buffered() {
    cat "$w/$1.lyr" "$n/process.lyr" | code |
        "$w/plain_bind" | "$w/plain_link" | cat > "$w/$1.o"
    mach "$1"
}

# Build the binder and the linker at the same time.
darwin_pair() {
    "$1" bind &
    "$1" link
    wait "$!"
}

# The first file says how long an image the linker takes.
darwin_linker() {
    cat "$n/$1.lyr" "$w/arm64.lyr" \
        "$n"/{process_table,darwin_threads,darwin_process}.lyr | code > "$w/link.lyr"
}

# Bind the joined files and link them as a program of this script.
darwin_process() {
    local name=$1
    shift
    join "$@" | "$w/bind" > "$w/$name.lrp" || { cat "$w/$name.lrp" >&2; exit 1; }
    "$w/link" < "$w/$name.lrp" > "$w/$name.o"
    mach "$name"
}

darwin_tools() {
    echo 'Compiling c0' >&2
    cp "$seed" "$w/seed.o"
    mach seed
    "$w/seed" < "$c/compiler.b0" | cat > "$w/c0.o"
    mach c0
    cat "$n"/{darwin_macho,darwin_word,darwin_segment}.lyr > "$w/arm64.lyr"
    sed '/^let main :/,$d' "$n/darwin_arm64.lyr" >> "$w/arm64.lyr"
    cat "$n/darwin_host.lyr" >> "$w/arm64.lyr"
    darwin_linker seed_memory
    echo 'Compiling bind and link' >&2
    darwin_pair darwin_plain
    # The packer binds every unit with the wide limits of C0 and links the
    # longest images. The headers of layout_wide.lyr and memory.lyr must stay at
    # the top.
    mv "$w/bind_wide.lyr" "$w/bind.lyr"
    darwin_linker memory
    echo 'Building bind and link' >&2
    darwin_pair darwin_buffered
    # The first line of the packer asks for memory, as in the driver. One worker
    # can build every tool.
    echo 'Building workspace packer' >&2
    darwin_process pack lyren/cli/memory.lyr "${api[@]}" \
        .x/{build_steps,workspace,darwin_sources,darwin_units,darwin_pack}.lyr
    darwin_process old_installs "${api[@]}" .x/old_installs.lyr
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
            cp "$previous"/{bind,link,pack,old_installs,arm64.lyr} "$w/"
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
        # The seed refuses programs that ask for memory, such as the linker.
        join "$n"/{linux_x64,lower_entry}.lyr | "$w/c0" | "$seed" > "$w/lower"
        chmod 700 "$w/lower"
        join "$n"/{process_table,linux_{x64,code,records,segments,threads,process}}.lyr |
            "$w/c0" | "$w/lower" > "$w/link"
        chmod 700 "$w/bind" "$w/link"
        join "${api[@]}" .x/{build_steps,workspace,pack}.lyr | "$w/bind" | "$w/link" > "$w/pack"
        join "${api[@]}" .x/old_installs.lyr | "$w/bind" | "$w/link" > "$w/old_installs"
        chmod 700 "$w/pack" "$w/old_installs"
        ;;
    *) echo 'Expected Apple silicon or Linux x86-64.' >&2; exit 1 ;;
esac

echo 'Building workspace tools' >&2
if [[ -f $w/toolchain ]]; then
    "$w/pack" "$w" "$sdk" "$linker" "$jobs" ${previous:+"$previous"}
    rm -r "$w/objects"
else
    "$w/pack" "$w"
fi
# A driver locks this file while it runs, and so its install stays.
: > "$w/workspace-tools/lock"
echo 'Checking lyren tasks' >&2
"$w/lyren" tasks >/dev/null
if [[ -f $w/toolchain ]]; then
    (cd "$w" && /usr/bin/shasum -a 256 bind link pack old_installs arm64.lyr lyren \
        units/* workspace-tools/* > outputs)
fi
trap - EXIT
name_install "$w"
finish "$w"
