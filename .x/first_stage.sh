#!/usr/bin/env bash
# The first programs of a boot on Linux x86-64: C0, the lowerers, the binder and the
# linker of this tree, from the checked-in seed and compiler image. Run this from the
# root of the repository. DIR receives c0, lower, filter, bind and link.
#
#     bash .x/first_stage.sh DIR
#
# C0 is the plain one and the binder has the wide limits, so it binds longer units.
#
# .x/boot.sh takes the functions and makes its own binder and linker.
#
# The seed does not recognize the helper functions that C0 writes today. What it
# lowers is right, but takes about 14 times the instructions. Its programs and those
# of lower_entry.lyr also make a system call for each byte. So these make only
# `filter`, the lowerer whose programs have buffers and short code. That one makes
# itself, C0 and everything else in a few milliseconds.
#
# The first C0 is also slow to compile lower_entry.lyr. tests/bootstrap/lower.b0 is
# the image that it has to write, so the next steps start with this one, and the
# seed and C0 check it meanwhile. If the tree has another lowerer, they start again
# from the image that C0 has written.
#
# A new seed, made from filter_entry.lyr, would do all of this at once. The suites
# could take it too, see first_lowerer in tests/compiler/schedule.lyr. It could also
# lower programs that ask for `env.memory`, such as the linker, which this seed
# refuses.
c=lyren/bootstrap/c0
n=lyren/compiler/backends/native
linux_seed=lyren/bootstrap/b0/native/linux0.static
join() { bash .x/join.sh "$@"; }

# Write to $3 what the program $1 makes of the file $2. A program that writes byte
# for byte wakes its reader for each of them on a pipe. A file costs less, but not on
# a Windows drive in WSL. So both files are temporary ones on a drive of Linux.
first_run() {
    local t status=0
    t=$(mktemp -d) && cat "$2" > "$t/in" || return
    "$1" < "$t/in" > "$t/out" && cat "$t/out" > "$3" || status=$?
    rm -r "$t"
    return "$status"
}

# Make the program $1 of the image $3 with $2. It can make a new one of its own name.
first_program() {
    first_run "$2" "$3" "$1.new" && chmod 700 "$1.new" && mv -f "$1.new" "$1"
}

# Compile the unit $1.lyr with $2 to $1.b0.
first_image() {
    first_run "$2" "$1.lyr" "$1.b0" || refused "$1.lyr" "$2"
}

# A compiler answers a wrong unit with a code and an offset, such as E19@512, where
# somebody expected an image. Ask $2 once more and show the line of the file $1, with
# the spaces that `dense` takes out of a line without a string.
refused() {
    local answer line name=${1##*/}
    name=${name%.lyr}
    answer=$(cat "$1" | "$2" | LC_ALL=C grep -am 1 '^E[0-9]*@[0-9]*$' || true)
    if [[ -n $answer ]]; then
        line=$(head -c "${answer#*@}" "$1" | wc -l)
        echo "The unit $name does not compile: $answer" >&2
        head -n "$((line + 1))" "$1" | tail -n 1 |
            sed '/"/!{s/ *:= */ := /g; s/ *-> */ -> /g; s/ $//;}' >&2
    else
        echo "The unit $name compiles, but no program came out of it." >&2
    fi
    exit 1
}

# Make DIR/lower of its image $3 and DIR/c0 with that.
first_pair() {
    first_program "$1/lower" "$2" "$3" &&
        first_program "$1/lower" "$1/lower" "$3" &&
        first_program "$1/c0" "$1/lower" "$c/core/compiler.b0"
}

first_lower_image() {
    first_program "$1/seeded" "$2" "$c/core/compiler.b0"
    first_image "$1/lower" "$1/seeded"
}

# The texts of the two lowerers.
first_units() {
    join "$n"/{linux_x64,lower_entry}.lyr > "$1/lower.lyr"
    join "$n"/{linux_{x64,code,records,segments},filter_entry}.lyr > "$1/filter.lyr"
}

# Make c0, lower and filter in DIR, which has the texts.
first_tools() {
    local w=$1 seed=$linux_seed check known= saved=tests/bootstrap/lower.b0
    first_lower_image "$w" "$seed" &
    check=$!
    if [[ -f $saved ]] && first_pair "$w" "$seed" "$saved"; then known=$saved; fi
    wait "$check"
    if [[ -z $known ]] || ! cmp -s "$known" "$w/lower.b0"; then
        first_pair "$w" "$seed" "$w/lower.b0"
    fi
    first_image "$w/filter" "$w/c0"
    first_program "$w/filter" "$w/lower" "$w/filter.b0"
    first_program "$w/filter" "$w/filter" "$w/filter.b0"
    first_program "$w/c0" "$w/filter" "$c/core/compiler.b0"
    rm "$w"/{lower,filter}.b0 "$w/seeded"
}

# The text of C0, which is core or wide, with these files behind it.
compiler() { join "$c/$1.files" "${@:2}"; }

binder() { compiler "$1" "$n/process_entry.lyr" "${@:2}"; }

# C0 has just enough room for the source of the binder, so half of the space in front of
# each line goes, and so do lines that hold nothing. A block of steps ends by its column.
# Half of the space keeps the order of all columns, none would not. No string of the
# source goes over a line. The space that aligns a := or an arrow goes as well, if no
# string stands in front of it, and in a line without any no space stays around one.
dense() {
    sed 's/^\( *\)\1/\1/; /^[[:space:]]*$/d
        s/^\([^"]*[^" ]\)   *:= /\1 := /
        s/^\([^"]*[^" ]\)   *-> /\1 -> /
        /"/!s/ := /:=/g
        /"/!s/ -> /->/g'
}

first_linker() {
    join "$n/process_table.lyr" \
        "$n"/linux_{x64,code,records,segments,threads,files,process}.lyr
}

# .x/boot.sh needs no more than the functions.
if [[ ${BASH_SOURCE[0]} == "$0" ]]; then
    set -euo pipefail
    w=$1
    first_units "$w"
    first_tools "$w"
    binder wide | dense > "$w/bind.lyr"
    first_linker > "$w/link.lyr"
    for name in bind link; do
        first_image "$w/$name" "$w/c0"
        first_program "$w/$name" "$w/filter" "$w/$name.b0"
        rm "$w/$name".{lyr,b0}
    done
    rm "$w"/{lower,filter}.lyr
fi
