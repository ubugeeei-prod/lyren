#!/usr/bin/env bash
# Make the package of lyr for Linux on aarch64 on a Linux x86-64 machine, from the install
# of the last ./x boot:
#
#     bash .x/arm_pack.sh OUT
#
# OUT is a new directory. OUT/lyr runs on aarch64, wherever the directory stands there.
set -euo pipefail
if [[ $# != 1 || -e $1 ]]; then
    echo 'Usage: bash .x/arm_pack.sh OUT, with OUT a new directory' >&2
    exit 2
fi
if [[ $(uname -s)-$(uname -m) != Linux-x86_64 ]]; then
    echo 'Expected Linux x86-64.' >&2
    exit 1
fi
install=$(dirname "$(cat .work/boot-path)")
tools=$install/workspace-tools
mkdir -p "$1"
out=$(cd "$1" && pwd)
stop() { rm -rf "$out/units" "$out/unit_files" "$out/lowered" "$out"/arm_pack*; }
trap stop EXIT

join() { bash .x/join.sh "$@"; }
join lyren/build/native/records.lyr .x/native_host.lyr \
    .x/{build_steps,workspace,coda_tools,workers,arm_pack}.lyr > "$out/arm_pack.lyr"
"$install/bind" < "$out/arm_pack.lyr" | "$install/link" > "$out/arm_pack"
chmod 700 "$out/arm_pack"
"$out/arm_pack" "$install" "$out" "$(nproc)"

# What is no program is the same on every processor, and so is its digest.
for path in "$tools"/*; do
    name=${path##*/}
    [[ ! -e $out/workspace-tools/$name && $name != *.id ]] || continue
    [[ $(head -c 4 "$path" 2>/dev/null | tr -d '\0') != $'\x7fELF' ]] || continue
    cp -R "$path" "$out/workspace-tools/"
    [[ ! -e $path.id ]] || cp "$path.id" "$out/workspace-tools/"
done
# The existing cleanup removes units and the cross-compiler's file cache.
build_direct() {
    local target=$out/workspace-tools/$1 source_path=$PWD/$2
    (cd "$out/units" && "$install/lyr" build --target aarch64_linux --frame-room 256 \
        "$source_path" --out "$target")
    sha256sum < "$target" | cut -c1-64 | tr -d '\n' > "$target.id"
}
build_direct trim lyren/build/trim/main.lyr
build_direct cover lyren/compiler/inspect/cover/main.lyr
build_direct coverage lyren/compiler/inspect/coverage/main.lyr
build_direct mutation lyren/compiler/inspect/mutation/main.lyr
build_direct scaffold lyren/build/scaffold/main.lyr
build_direct help lyren/build/help/main.lyr
build_direct fuzz_program lyren/fuzz/program.lyr
build_direct fuzz_source lyren/fuzz/expressions/main.lyr
echo "Built $out/lyr"
