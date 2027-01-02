#!/usr/bin/env bash
# Build only the binder, linker and workspace packer before handing off to Lyren.
set -euo pipefail
units=
if [[ $# == 0 ]]; then
    jobs=$(nproc 2>/dev/null || getconf _NPROCESSORS_ONLN)
elif [[ $# == 2 && $1 == --jobs && $2 =~ ^[1-9][0-9]?$ && $2 -le 64 ]]; then
    jobs=$2
elif [[ $# == 2 && $1 == --mac-units && -d $2 ]]; then
    units=$2
elif [[ $# == 4 && $1 == --mac-units && -d $2 && $3 == --tools && -d $4 ]]; then
    units=$2
    export LYREN_NEXT_TOOLS=$4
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

source .x/first_stage.sh
api=(lyren/build/native/records.lyr .x/native_host.lyr)

# The program that shows the tasks of ./x. Its files are in one scope.
display() {
    join "$n"/{process,{host,report,file,signal}_process}.lyr \
        .x/display/{state,strings,system,log,lyre,main}.lyr
}

# Join the units that this script compiles on a Mac into the directory $1. Few pull
# requests run on a Mac, so lyren/build/tests/darwin_units.lyr asks for them with
# --mac-units and compiles them on Linux.
darwin_units() {
    local linker joins=()
    linker=("$1/arm64.lyr" "$n"/{process_table,darwin_threads,darwin_files,darwin_sockets,darwin_process}.lyr)
    # Apply dense once per complete linker. Both the shared prefix and
    # the process modules count against the plain C0 source limit.
    {
        cat "$n"/darwin_{macho,helpers,segment,leaves,arm64,host}.lyr
    } > "$1/arm64.lyr"
    binder layout | dense > "$1/plain_bind.lyr" & joins+=($!)
    join "${linker[@]}" | dense > "$1/plain_link.lyr" & joins+=($!)
    # The packer binds every unit with the wide limits of C0 and links the
    # longest images.
    binder layout_wide "$n/process.lyr" | dense > "$1/bind.lyr" & joins+=($!)
    join "$n/memory.lyr" "${linker[@]}" "$n/process.lyr" | dense > "$1/link.lyr" & joins+=($!)
    # The first line of the packer asks for memory, as in the driver. One worker
    # can build every tool.
    join lyren/cli/memory.lyr "${api[@]}" \
        .x/{build_steps,workspace,darwin_sources,darwin_units}.lyr \
        .x/{coda_tools,darwin_pack,workers}.lyr \
        .x/{coda_queue,early_tools,reuse}.lyr \
        > "$1/pack.lyr" & joins+=($!)
    join "${api[@]}" .x/old_installs.lyr > "$1/old_installs.lyr" & joins+=($!)
    display > "$1/task_display.lyr" & joins+=($!)
    await_joins "${joins[@]}"
}

# A join waits for the disk and for awk, so those of the first units run side by side. The
# boot stops if one of them has failed.
await_joins() {
    local one
    for one in "$@"; do wait "$one"; done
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

# The first programs on a Mac make one system call for each byte. cat reads their
# files, and collect writes them in one go.
collect() {
    local whole
    whole=$(mktemp) && cat > "$whole" && cat "$whole" > "$1" && rm "$whole"
}

# Compile the unit $1 with $2 and write what $3 makes of the image to $4.
translate() {
    cat "$w/$1.lyr" | "$2" | "$3" | collect "$4" || refused "$w/$1.lyr" "$2"
}

# The install that .work/boot-path names, or nothing.
current_install() {
    local driver
    driver=$(cat .work/boot-path 2>/dev/null || true)
    echo "${driver%/lyr}"
}

# Make an install the current one. The one before it stays beside it.
name_install() {
    local before
    before=$(current_install)
    printf '%s/lyr\n' "$1" > "$w/current"
    mv -f "$w/current" .work/boot-path
    printf '%s\n' "${1##*/}" "${before##*/}" > "$1/history"
}

# Remove the installs that nobody uses. This cannot make a boot fail.
finish() {
    "$1/old_installs" .work || true
    if [[ -t 1 ]]; then echo 'Ready. Run ./x to list tasks.'
    else printf 'Built %s/lyr\n' "$1"; fi
}

mach() {
    "$linker" -arch arm64 -platform_version macos 13.0 13.0 \
        -syslibroot "$sdk" -lSystem -o "$w/$1" "$w/$1.o"
}

# Only take something from a complete install for the same system. Its digests are in
# `outputs`. The one before the current one is there for somebody who goes back one step.
#
# What makes an install has three parts: `host` is the system, `toolchain` has the texts
# of the first programs, C0 up to the linker, and `others` those of the packer and of
# the programs beside it. If `toolchain` differs, that part is built again. The packer
# then finds out what else of the install is still right, see .x/reuse.lyr.
previous=
same=0
find_previous() {
    local current name prior level exact LC_ALL=C
    {
        # The texts of this directory have all of C0 but its entry.
        "${sum[@]}" "$seed" "$c"/{compiler.b0,b0_entry.lyr} .x/{boot,first_stage,join}.sh
        (cd "$w" && "${sum[@]}" *.lyr | awk '
            / (pack|c0_wide|old_installs|task_display|tool_sizes)[.]lyr$/ {
                print > "others"; other = 1; next
            }
            { print; first = 1 }
            END { if (!other || !first) exit 1 }
        ')
    } > "$w/toolchain"
    wait "$sources_job"
    pins_are_fresh
    [[ ${LYREN_BOOT_REBUILD:-0} != 1 ]] || return 0
    current=$(current_install)
    name=${current##*/}
    for name in "$name" "$(sed -n 2p ".work/$name/history" 2>/dev/null)"; do
        prior=$PWD/.work/$name
        [[ $name == boot.???????? && -x $prior/lyr ]] || continue
        cmp -s "$w/host" "$prior/host" || continue
        level=1 exact=0
        if cmp -s "$w/toolchain" "$prior/toolchain"; then level=2; fi
        if ((level == 2)) && cmp -s "$w/sources" "$prior/sources" &&
            cmp -s "$w/others" "$prior/others"; then exact=1; fi
        ((exact || same < level)) || continue
        if [[ $prior == "$checked" ]]; then wait "$check_job" || continue
        else has_outputs "$prior" || continue; fi
        if ((same < level)); then previous=$prior same=$level; fi
        ((exact)) || continue
        echo 'Reusing workspace tools' >&2
        "$prior/lyr" tasks >/dev/null
        [[ $current -ef $prior ]] || name_install "$prior"
        finish "$prior"
        exit 0
    done
}

# The filters that lower the modules of the full dialect are made of pinned S0 where they
# have such modules themselves. This boot cannot lower them anew, so it stops if somebody
# has edited one without its S0. Each line of sources.sha256 has to be among the sources.
pins_are_fresh() {
    local stale
    stale=$(LC_ALL=C comm -23 lyren/bootstrap/pinned/sources.sha256 "$w/sources")
    [[ -n $stale ]] || return 0
    echo 'These modules differ from the S0 in lyren/bootstrap/pinned:' >&2
    cut -c 67- <<< "$stale" | sed 's/^/  /' >&2
    echo 'Write it with the tools of the boot before, and then boot again:' >&2
    # shellcheck disable=SC2016
    echo '  "$(cat .work/boot-path)" exec --native .x/ci/pins.lyr -- write' >&2
    exit 1
}

# Read what takes a while from the disk while the first units come together: the sources,
# and the current install, which nearly every boot goes on from. `host` comes first,
# because the end of this script looks for sources that are newer.
read_ahead() {
    {
        printf '%s\n' "$way"
        if [[ $host == Darwin-arm64 ]]; then
            printf '%s\n' "$sdk" "$linker"
            /usr/bin/xcrun --sdk macosx --show-sdk-version
            "${sum[@]}" "$linker"
        fi
    } > "$w/host"
    (source_files -exec "${sum[@]}" {} + | LC_ALL=C sort > "$w/sources") &
    sources_job=$!
    checked=$(current_install)
    has_outputs "$checked" &
    check_job=$!
}

# Whether an install is complete and still has the files that it was made with.
has_outputs() {
    [[ -f $1/outputs ]] && (cd "$1" && "${sum[@]}" -c outputs >/dev/null 2>&1)
}

# Find in each tree that a tool is built from. Imports lead out of lyren/, to tono/ too.
source_files() {
    # Bash 3.2 makes one string of an array after `local` if it has braces.
    local trees=(.config.lyr .x/called.awk .x/used.awk lyren coda tono)
    # A boot that reuses all tools stops before it links the lyre of a Mac.
    if [[ $host == Darwin-arm64 ]]; then trees+=(.x/lyre)
    else trees+=(.x/ci/.config.lyr); fi
    find "${trees[@]}" -name .x -prune -o \( -name '*.lyr' -o -name '*.files' \
        -o -name '*.s0' \
        -o -path '.x/*.awk' -o -path 'lyren/build/web/*.js' \
        -o -path 'lyren/build/web/*.d.ts' \) "$@"
}

# Take over the texts of the units that no edit since the install before has touched. The
# packer finds them in `units` and joins only the others. `unit_files` says which files a
# text comes from, see .x/join.sh. Another packer can want other files.
#
# A text with a module of the full dialect also comes from the programs that turn it into
# S0. The packer makes these without Coda. `lowered` has their results. After an edit of
# one of them such a text has to wait in `slow`, see keeps_text in .x/build_steps.lyr.
keep_texts() {
    local rows LC_ALL=C
    cmp -s "$w/pack.lyr" "$previous/pack.lyr" || return 0
    [[ -d $previous/unit_files && -d $previous/lowered ]] && same_names || return 0
    rows=$(comm -12 "$previous/sources" "$w/sources" | cut -c 67- |
        (cd "$previous/unit_files" && awk '
            BEGIN { while ((getline path < "-") > 0) stands[path] = 1 }
            FNR == 1 { unit[++units] = FILENAME }
            $0 == "full" { full[FILENAME] = 1; next }
            $1 == "full" { module[$2] = 1; next }
            $1 == "needs" { if (!($3 in stands)) changed[$2] = 1; next }
            !($0 in stands) { edited[FILENAME] = 1 }
            END {
                n = split("lsp_parse next_groups lsp_check lsp_settle next_module", writer)
                for (i = 1; i <= n; i++) if (writer[i] in edited) other = 1
                for (i = 1; i <= units; i++) if (!(unit[i] in edited)) {
                    waits = other && (unit[i] in full)
                    print (waits ? "late" : "kept") " " unit[i]
                }
                for (name in module) {
                    path = name
                    gsub("[+]", "/", path)
                    if (path in stands && !(name in changed))
                        print (other ? "old" : "same") " " name
                }
            }' *))
    mkdir "$w"/{units,unit_files,lowered,slow} "$w"/slow/{lists,texts,lowered}
    link_rows kept units units
    link_rows kept unit_files unit_files
    link_rows late units slow/texts
    link_rows late unit_files slow/lists
    link_rows same lowered lowered
    link_rows old lowered slow/lowered
}

# Link the files that have a row of the kind $1 from the directory $2 of the install before
# into $3.
link_rows() {
    local names
    names=$(sed -n "s/^$1 //p" <<< "$rows")
    # shellcheck disable=SC2086 # These names have no spaces.
    [[ -z $names ]] || (cd "$previous/$2" && ln $names "$w/$3/")
}

# Whether both installs have sources of the same names and the same configurations. An
# import can mean another file as soon as one comes or goes, and a list of sources does not
# show it. An edited file has a line on both sides here.
same_names() {
    comm -3 "$previous/sources" "$w/sources" | tr -d '\t' | cut -c 67- | awk '
        /[.]config[.]lyr$/ { other = 1 }
        { sides[$0]++ }
        END { for (path in sides) if (sides[path] == 1) other = 1; exit other }'
}

# Take the first programs from the install that has them already. On Linux it has them
# in `first`, because Coda makes its other bind and link. The packer needs `filter`,
# too.
reuse_toolchain() {
    step 'Reusing native toolchain'
    if [[ $host == Darwin-arm64 ]]; then
        cp "$previous"/{bind,link} "$w/"
    else
        mkdir "$w/first" && ln "$previous"/first/* "$w/first/"
        cp "$w"/first/* "$w/"
    fi
    keep_texts
    own_programs
}

# The packer and the helpers. Each stays if its text and the first programs do.
own_programs() {
    local name
    for name in "${own[@]}"; do
        if ((1 < same)) && cmp -s "$w/$name.lyr" "$previous/$name.lyr"; then
            cp "$previous/$name" "$w/"
        else
            step "Building $name"
            "$make" "$name" bind link
        fi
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
    own_programs
}

# Write a digest for each file that the next boot can take over into `outputs`. One
# program for each job takes its share of them.
write_digests() {
    local made part parts=() all=()
    cd "$w"
    made=("${own[@]}" bind link lyr units/* unit_files/* lowered/*)
    made+=($(find workspace-tools start modules -type f) *.lyr)
    if [[ $host == Darwin-arm64 ]]; then made+=(links/*)
    else made+=(c0 lower first/* .config.lyr tool_sizes workspace-tools.sizes.tsv); fi
    if [[ $way == coda ]]; then made+=(coda/*); fi
    mkdir shares
    printf '%s\n' "${made[@]}" | awk -v parts="$jobs" '{ print > ("shares/" NR % parts) }'
    for part in shares/*; do
        # shellcheck disable=SC2046 # These names have no spaces.
        "${sum[@]}" $(cat "$part") > "$part.sums" & all+=($!) parts+=("$part.sums")
    done
    await_joins "${all[@]}"
    cat "${parts[@]}" > outputs
    rm -r shares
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
    local joins=()
    first_units "$w" & joins+=($!)
    binder layout | dense > "$w/bind.lyr" & joins+=($!)
    first_linker > "$w/link.lyr" & joins+=($!)
    join "${api[@]}" .x/{build_steps,workspace,coda_tools}.lyr \
        .x/{pack,workers,coda_queue,early_tools,reuse}.lyr > "$w/pack.lyr" & joins+=($!)
    # Keep the size checker in the CI package when staging its source.
    # Its text participates in find_previous, but it needs the finished driver.
    cp .x/ci/.config.lyr .x/tool_sizes.lyr "$w/"
    join "${api[@]}" .x/old_installs.lyr > "$w/old_installs.lyr" & joins+=($!)
    display > "$w/task_display.lyr" & joins+=($!)
    compiler layout_wide "$c/b0_entry.lyr" > "$w/c0_wide.lyr" & joins+=($!)
    await_joins "${joins[@]}"
}

linux_make() {
    translate "$1" "$w/$2" "$w/$3" "$w/$1.new"
    chmod 700 "$w/$1.new"
    mv -f "$w/$1.new" "$w/$1"
}

linux_tools() {
    step 'Compiling c0'
    first_tools "$w"
    step 'Compiling bind and link'
    linux_make bind c0 filter &
    linux_make link c0 filter
    wait "$!"
    mkdir "$w/first" && cp "$w"/{c0,lower,filter,bind,link} "$w/first/"
    own_programs
}

# With LYREN_BOOT_DIRECT=1 no tool goes through Coda.
way=coda
if [[ ${LYREN_BOOT_DIRECT:-0} == 1 ]]; then way=direct; fi
own=(pack old_installs task_display)
if [[ $host == Darwin-arm64 ]]; then
    step 'Locating macOS SDK'
    sdk=$(/usr/bin/xcrun --sdk macosx --show-sdk-path)
    seed=lyren/bootstrap/b0/native/darwin-arm64.o
    sum=(/usr/bin/shasum -a 256)
    # LYREN_LD names another linker by absolute path.
    linker=${LYREN_LD:-$(/usr/bin/xcrun --find ld)}
    make=darwin_make
    step='Joining the first units'
    read_ahead
    darwin_units "$w"
    find_previous
    if ((1 < same)); then reuse_toolchain; else darwin_tools; fi
    if [[ -n ${LYREN_LYRE:-} ]]; then darwin_lyre & fi
else
    seed=$linux_seed
    sum=(sha256sum)
    make=linux_make
    step='Joining the first units'
    read_ahead
    linux_units
    find_previous
    if ((1 < same)); then reuse_toolchain; else linux_tools; fi
fi

step 'Building workspace tools'
if [[ $host == Darwin-arm64 ]]; then
    "$w/pack" "$w" "$sdk" "$linker" "$jobs" "$way" ${previous:+"$previous"}
    rm -r "$w/objects"
else
    "$w/pack" "$w" "$jobs" "$way" ${previous:+"$previous"}
    rm "$w/filter"
fi
# A driver locks this file while it runs, and so its install stays.
: > "$w/workspace-tools/lock"
if [[ $host != Darwin-arm64 ]]; then
    step 'Building tool_sizes'
    # Require direct compilation, even on a boot that used the fallback linker.
    # The driver caches in the current directory. Discard that cache with
    # the other temporary tools instead of filling the caller's workspace.
    (
        cd "$w/slow"
        "$w/lyr" build --frame-room 256 "$w/tool_sizes.lyr" --out "$w/tool_sizes"
    )
    "$w/tool_sizes" "$w/workspace-tools"
fi
rm -r "$w/slow"
write_digests & digests_job=$!
step 'Checking lyr tasks'
"$w/lyr" tasks >/dev/null
wait "$digests_job"
# If somebody has edited a source while the boot ran, nothing says which text a tool has.
# So the next boot must not take this install for one of its sources.
late=$(source_files -newer "$w/host" -exec "${sum[@]}" {} + | grep -vxFf "$w/sources" || true)
if [[ -n $late ]]; then : > "$w/sources"; fi
trap - EXIT
name_install "$w"
finish "$w"
