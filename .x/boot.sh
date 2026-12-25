#!/usr/bin/env bash
# Build only the binder, linker and workspace packer before handing off to Lyren.
set -euo pipefail
units=
if [[ $# == 0 ]]; then
    jobs=$(getconf _NPROCESSORS_ONLN)
elif [[ $# == 2 && $1 == --jobs && $2 =~ ^[1-9][0-9]?$ && $2 -le 64 ]]; then
    jobs=$2
elif [[ $# == 2 && $1 == --mac-units && -d $2 ]]; then
    units=$2
else
    echo 'Usage: ./x boot [--jobs N], with N from 1 to 64' >&2
    exit 2
fi
host=$(uname -s)-$(uname -m)
if [[ $host != Darwin-arm64 && $host != Linux-x86_64 ]]; then
    echo 'Expected Apple silicon or Linux x86-64.' >&2
    exit 1
fi
if [[ $(uname -r) == *-Microsoft ]]; then
    echo 'WSL 1 lacks memfd_create. Use WSL 2: wsl --set-version NAME 2' >&2
    exit 1
fi
# On a terminal, show the plain output of a second run of this script.
if [[ $host == Darwin-arm64 && -z $units ]] && source .x/boot-ui.sh; then
    set +e
    boot_console "$jobs"
    exit
fi

c=lyren/bootstrap/c0/core
n=lyren/compiler/backends/native
api=(lyren/build/native/records.lyr .x/native_host.lyr)
join() { bash .x/join.sh "$@"; }
binder() {
    join "$c"/{"$1",lexer,modules,image,signatures,expressions,variants,emit,clauses}.lyr \
        "$n/process_entry.lyr" "${@:2}"
}

# C0 has just enough room for the source of the binder, so half of the space in front of
# each line goes, and so do lines that hold nothing. A block of steps ends by its column.
# Half of the space keeps the order of all columns, none would not. No string of the
# source goes over a line.
dense() {
    sed 's/^\( *\)\1/\1/; /^[[:space:]]*$/d'
}

# The program that shows the tasks of ./x. Its files are in one scope.
display() {
    join "$n"/{process,{host,report,file,signal}_process}.lyr \
        .x/display/{state,strings,system,log,lyre,main}.lyr
}

# Join the units that this script compiles on a Mac into the directory $1. Few pull
# requests run on a Mac, so lyren/build/tests/darwin_units.lyr asks for them with
# --mac-units and compiles them on Linux.
darwin_units() {
    local linker
    linker=("$1/arm64.lyr" "$n"/{process_table,darwin_threads,darwin_files,darwin_process}.lyr)
    {
        cat "$n"/{darwin_macho,darwin_helpers,darwin_segment}.lyr
        sed '/^let main :/,$d' "$n/darwin_arm64.lyr"
        cat "$n/darwin_host.lyr"
    } > "$1/arm64.lyr"
    binder layout | dense > "$1/plain_bind.lyr"
    join "${linker[@]}" > "$1/plain_link.lyr"
    # The packer binds every unit with the wide limits of C0 and links the
    # longest images.
    binder layout_wide "$n/process.lyr" | dense > "$1/bind.lyr"
    join "$n/memory.lyr" "${linker[@]}" "$n/process.lyr" > "$1/link.lyr"
    # The first line of the packer asks for memory, as in the driver. One worker
    # can build every tool.
    join lyren/cli/memory.lyr "${api[@]}" \
        .x/{build_steps,workspace,darwin_sources,darwin_units}.lyr \
        .x/{coda_tools,darwin_coda,darwin_pack,workers}.lyr \
        > "$1/pack.lyr"
    # The packer makes its filters with these three.
    join "$n/process.lyr" coda/lift/lift_main.lyr > "$1/lift.lyr"
    join "$n/process.lyr" coda/graph/optimize_main.lyr > "$1/optimize.lyr"
    join "$n/process.lyr" coda/targets/aarch64_macos.files > "$1/aarch64_macos.lyr"
    join "${api[@]}" .x/old_installs.lyr > "$1/old_installs.lyr"
    display > "$1/task_display.lyr"
}

if [[ -n $units ]]; then
    darwin_units "$units"
    source .x/lyre.sh
    lyre_unit > "$units/lyre.lyr"
    exit
fi

umask 077
mkdir -p .work
w=$(mktemp -d "$PWD/.work/boot.XXXXXXXX")
step=start
trap stopped EXIT
# .x/old_installs.lyr says what the two lines of this file mean.
echo "${w##*/}" > "$w/history"

# Say what comes next. .x/boot-ui.sh knows these lines.
step() {
    step=$1
    echo "$1" >&2
}

# A boot that stops says where, because not every program says why. Background
# jobs still write to the directory.
stopped() {
    local status=$?
    wait
    rm -rf "$w"
    if ((status)); then
        echo "The boot stopped with status $status in the step \"$step\"." >&2
    fi
}

# The first programs have no buffers and make one system call for each byte. That
# costs little on a pipe and much on a file, most of all on a Windows drive in
# WSL. So cat reads their files, and collect writes them in one go. A cat alone
# is not enough there: the one of Ubuntu 26.04 hands on each byte as it comes.
compile() { cat "$w/$1.lyr" | "$2"; }
collect() {
    local whole
    whole=$(mktemp) && cat > "$whole" && cat "$whole" > "$1" && rm "$whole"
}

# Compile the unit $1 with $2 and write what $3 makes of the image to $4.
translate() {
    compile "$1" "$2" | "$3" | collect "$4" || refused "$1" "$2"
}

# A compiler answers a wrong unit with a code and an offset, such as E19@512, and
# $3 expected an image. Ask it once more and show the line.
refused() {
    local answer line
    answer=$(compile "$1" "$2" | LC_ALL=C grep -am 1 '^E[0-9]*@[0-9]*$' || true)
    if [[ -n $answer ]]; then
        line=$(head -c "${answer#*@}" "$w/$1.lyr" | wc -l)
        echo "The unit $1 does not compile: $answer" >&2
        head -n "$((line + 1))" "$w/$1.lyr" | tail -n 1 >&2
    else
        echo "The unit $1 compiles, but no program came out of it." >&2
    fi
    exit 1
}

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
        printf '%s\n' "$sdk" "$linker" "$way"
        /usr/bin/xcrun --sdk macosx --show-sdk-version
        # The texts below have all of C0 but its entry.
        /usr/bin/shasum -a 256 "$linker" "$seed" "$c"/{compiler.b0,b0_entry.lyr} .x/boot.sh
        (cd "$w" && /usr/bin/shasum -a 256 *.lyr)
    } > "$w/toolchain"
    find .config.lyr lyren -name .x -prune -o \( -name '*.lyr' -o -name '*.files' \) \
        -exec /usr/bin/shasum -a 256 {} + | LC_ALL=C sort > "$w/sources"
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

darwin_make() {
    translate "$1" "$w/$2" "$w/$3" "$w/$1.o"
    mach "$1"
}

darwin_tools() {
    step 'Compiling c0'
    (cd "${seed%/*}" && /usr/bin/shasum -a 256 -c darwin.sha256 >/dev/null)
    cp "$seed" "$w/seed.o"
    mach seed
    cat "$c/compiler.b0" | "$w/seed" | collect "$w/c0.o"
    mach c0
    step 'Compiling bind and link'
    darwin_make plain_bind c0 seed &
    darwin_make plain_link c0 seed
    wait "$!"
    # These two have buffers. The plain pair is there only to build them.
    step 'Building bind and link'
    darwin_make bind plain_bind plain_link &
    darwin_make link plain_bind plain_link
    wait "$!"
    step 'Building workspace packer'
    darwin_make pack bind link
    darwin_make old_installs bind link
    darwin_make task_display bind link
}

# The display plays a lyre that these tools have just built. A trial run at
# the end of its input shows that it works.
darwin_lyre() {
    source .x/lyre.sh
    lyre_unit > "$w/lyre.lyr"
    if cmp -s "$w/lyre.lyr" .work/lyre.lyr; then return; fi
    translate lyre "$w/bind" "$w/link" "$w/lyre.o"
    mach lyre
    "$w/lyre" 3</dev/null 4>/dev/null 5>/dev/null
    rm -f .work/lyre.lyr
    mv -f "$w/lyre" .work/lyre
    mv "$w/lyre.lyr" .work/lyre.lyr
    echo 'Linked lyre' >&2
}

linux_units() {
    binder layout | dense > "$w/bind.lyr"
    join "$n"/{linux_x64,lower_entry}.lyr > "$w/lower.lyr"
    join "$n"/{process_table,linux_{x64,code,records,segments,threads,files,process}}.lyr \
        > "$w/link.lyr"
    join "${api[@]}" .x/{build_steps,workspace,coda_tools,tool_sizes,pack,workers}.lyr \
        > "$w/pack.lyr"
    join "${api[@]}" .x/old_installs.lyr > "$w/old_installs.lyr"
    display > "$w/task_display.lyr"
}

# A program can make a new one of its own name.
linux_make() {
    translate "$@" "$w/$1.new"
    linux_ready "$1"
}

# Make the program $1 of the image $3 with $2.
linux_program() {
    cat "$3" | "$2" | collect "$w/$1.new"
    linux_ready "$1"
}

linux_ready() {
    chmod 700 "$w/$1.new"
    mv -f "$w/$1.new" "$w/$1"
}

linux_tools() {
    step 'Compiling c0'
    linux_program c0 "$seed" "$c/compiler.b0"
    # The seed does not know the routines of this C0, so its programs take about
    # eight times the instructions. The lowerer makes itself and C0 again. The
    # seed also refuses programs that ask for memory, such as the linker.
    linux_make lower "$w/c0" "$seed"
    linux_make lower "$w/c0" "$w/lower"
    linux_program c0 "$w/lower" "$c/compiler.b0"
    step 'Compiling bind and link'
    linux_make bind "$w/c0" "$w/lower" &
    linux_make link "$w/c0" "$w/lower"
    wait "$!"
    step 'Building workspace packer'
    linux_make pack "$w/bind" "$w/link"
    linux_make old_installs "$w/bind" "$w/link"
    linux_make task_display "$w/bind" "$w/link"
}

# With LYREN_BOOT_DIRECT=1 no tool goes through Coda.
way=coda
if [[ ${LYREN_BOOT_DIRECT:-0} == 1 ]]; then way=direct; fi
if [[ $host == Darwin-arm64 ]]; then
    step 'Locating macOS SDK'
    sdk=$(/usr/bin/xcrun --sdk macosx --show-sdk-path)
    seed=lyren/bootstrap/b0/native/darwin-arm64.o
    # LYREN_LD names another linker by absolute path.
    linker=${LYREN_LD:-$(/usr/bin/xcrun --find ld)}
    step='Joining the first units'
    darwin_units "$w"
    darwin_cache
    if [[ -n $previous ]]; then
        step 'Reusing native toolchain'
        cp "$previous"/{bind,link,pack,old_installs,task_display} "$w/"
        if [[ -d $previous/coda ]]; then
            mkdir "$w/coda" && ln "$previous"/coda/* "$w/coda/"
        fi
    else
        darwin_tools
    fi
    if [[ -n ${LYREN_LYRE:-} ]]; then darwin_lyre & fi
else
    seed=lyren/bootstrap/b0/native/linux0.static
    step='Joining the first units'
    linux_units
    linux_tools
fi

step 'Building workspace tools'
if [[ -f $w/toolchain ]]; then
    "$w/pack" "$w" "$sdk" "$linker" "$jobs" "$way" ${previous:+"$previous"}
    rm -r "$w/objects"
else
    "$w/pack" "$w" "$jobs" "$way"
    rm -r "$w/start"
fi
# A driver locks this file while it runs, and so its install stays.
: > "$w/workspace-tools/lock"
step 'Checking lyren tasks'
"$w/lyren" tasks >/dev/null
if [[ -f $w/toolchain ]]; then
    (
        cd "$w"
        made=(bind link pack old_installs task_display arm64.lyr lyren units/* workspace-tools/*)
        if [[ $way == coda ]]; then made+=(coda/*); fi
        /usr/bin/shasum -a 256 "${made[@]}" > outputs
    )
fi
trap - EXIT
name_install "$w"
finish "$w"
