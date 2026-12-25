#!/usr/bin/env bash
# Build C0, the lowerer, the binder and the linker of this tree on Linux x86-64
# from the checked-in seed and compiler image. Run this from the root of the
# repository. DIR receives c0, lower, bind and link.
#
#     bash .x/first_stage.sh DIR
#
# The seed does not recognize the helper functions that C0 writes today. What it
# lowers is right, but takes about eight times the instructions. So the seed
# lowers only C0 and the lowerer, whose own code for both is fast again.
#
# A new seed, made from the lowerer of this tree, would lower them as fast. Then
# these second steps can go: the two lines below that start with "$w/lower" and
# lower.b0 with them, the second `lower` and `c0` of linux_tools in .x/boot.sh, and
# those of .x/standalone.lyr. The suites could take the seed again, see
# first_lowerer in tests/compiler/schedule.lyr. A seed that takes `env.memory`
# could lower the linker, too.
set -euo pipefail
w=$1
c=lyren/bootstrap/c0/core
n=lyren/compiler/backends/native
seed=lyren/bootstrap/b0/native/linux0.static

join() { bash .x/join.sh "$@"; }

# Write a program from standard input to a file and make it executable.
program() {
    cat > "$1.new"
    chmod 700 "$1.new"
    mv -f "$1.new" "$1"
}

"$seed" < "$c/compiler.b0" | program "$w/c0"
join "$n"/{linux_x64,lower_entry}.lyr | "$w/c0" > "$w/lower.b0"
"$seed" < "$w/lower.b0" | program "$w/lower"
"$w/lower" < "$w/lower.b0" | program "$w/lower"
"$w/lower" < "$c/compiler.b0" | program "$w/c0"

# The seed also refuses programs that ask for memory, such as the linker. The binder
# only fits into the narrow layout of C0 without the lines that hold nothing and with
# half of the space in front of the others, see dense in boot.sh.
join "$c"/{layout,lexer,modules,image,signatures,expressions,variants,emit,clauses}.lyr \
    "$n/process_entry.lyr" | sed 's/^\( *\)\1/\1/; /^[[:space:]]*$/d' |
    "$w/c0" | "$w/lower" | program "$w/bind"
join "$n"/{process_table,linux_{x64,code,records,segments,threads,files,process}}.lyr |
    "$w/c0" | "$w/lower" | program "$w/link"
rm "$w/lower.b0"
