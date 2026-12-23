#!/usr/bin/env bash
# Build only the binder, linker and workspace packer before handing off to Lyren.
set -euo pipefail
if [[ -t 2 && ${TERM:-dumb} != dumb && -z ${CI:-} && $(uname -sm) == "Darwin arm64" ]]; then
    source .x/boot-ui.sh
    set +e
    bash .x/boot.sh 2>&1 | boot_console
    result=("${PIPESTATUS[@]}")
    if ((result[0])); then exit "${result[0]}"; fi
    exit "${result[1]}"
fi

umask 077
mkdir -p .work
w=$(mktemp -d "$PWD/.work/boot.XXXXXXXX")
trap 'rm -rf "$w"' EXIT
c=lyren/bootstrap/c0/core
n=lyren/compiler/backends/native
m=lyren/bootstrap/b0/mlir
cat "$c"/{lexer,image,signatures,expressions,variants,emit,clauses}.lr \
    "$n/process_entry.lr" > "$w/bind.lr"
cat "$n"/{process,host_process,report_process}.lr lyren/build/native/records.lr \
    .x/native_host.lr > "$w/api.lr"

mach() {
    /usr/bin/ld -arch arm64 -platform_version macos 13.0 13.0 \
        -syslibroot "$sdk" -lSystem -o "$w/$1" "$w/$1.o"
}

translate() {
    printf 'Compiling %s\n' "$2" >&2
    "$mlir" --mlir-to-llvmir "$1" -o "$w/$2.ll"
    /usr/bin/clang -Wno-override-module -O1 "$w/$2.ll" -o "$w/$2"
}

case $(uname -s)-$(uname -m) in
    Darwin-arm64)
        echo 'Locating macOS SDK' >&2
        sdk=$(/usr/bin/xcrun --sdk macosx --show-sdk-path)
        if [[ -n ${MLIR_TRANSLATE:-} ]]; then
            mlir=$MLIR_TRANSLATE
        elif [[ ${LYREN_NIX_BOOT:-} == 1 ]]; then
            echo 'Resolving MLIR 17 with Nix' >&2
            # Cache a store path, not a GC root. Re-resolve after collection
            # or a change to the pinned toolchain.
            key=$(cat .x/nix/flake.{nix,lock} .x/nix/shell.nix | sha256sum)
            cache=.work/mlir-17-${key%% *}
            package=
            if [[ -f $cache ]]; then
                IFS= read -r package < "$cache" || package=
            fi
            if [[ ! -x $package/bin/mlir-translate || -z $package ]]; then
                package=$(nix --extra-experimental-features 'nix-command flakes' build \
                    --no-link --print-out-paths path:./.x/nix#mlir)
                printf '%s\n' "$package" > "$w/mlir-path"
                mv -f "$w/mlir-path" "$cache"
            fi
            mlir=$package/bin/mlir-translate
        else
            mlir=$(command -v mlir-translate || echo /opt/homebrew/opt/llvm@17/bin/mlir-translate)
        fi
        translate "$m/seed.mlir" seed
        cat "$n"/{darwin_macho,darwin_arm64}.lr > "$w/lower.lr"
        for tool in c0 lower; do
            image="$c/compiler.b0"
            if [[ $tool == lower ]]; then
                image="$w/lower.b0"
                "$w/c0" < "$w/lower.lr" > "$image"
            fi
            cat "$m/runtime.mlir" > "$w/unit.mlir"
            "$w/seed" < "$image" >> "$w/unit.mlir"
            translate "$w/unit.mlir" "$tool"
        done
        cat "$n/darwin_macho.lr" > "$w/arm64.lr"
        sed '/^let main :/,$d' "$n/darwin_arm64.lr" >> "$w/arm64.lr"
        cat "$n/darwin_host.lr" >> "$w/arm64.lr"
        cat "$w/arm64.lr" "$n/darwin_process.lr" > "$w/link.lr"
        for tool in bind link; do
            printf 'Building %s\n' "$tool" >&2
            "$w/c0" < "$w/$tool.lr" | "$w/lower" > "$w/$tool.o"
            mach "$tool"
        done
        echo 'Building workspace packer' >&2
        cat "$w/api.lr" .x/{workspace,darwin_pack}.lr |
            "$w/bind" | "$w/link" > "$w/pack.o"
        mach pack
        ;;
    Linux-x86_64)
        seed="$m/linux0.static"
        "$seed" < "$c/compiler.b0" > "$w/c0"
        chmod 700 "$w/c0"
        "$w/c0" < "$w/bind.lr" | "$seed" > "$w/bind"
        cat "$n"/{linux_x64,linux_process}.lr | "$w/c0" | "$seed" > "$w/link"
        chmod 700 "$w/bind" "$w/link"
        cat "$w/api.lr" .x/{workspace,pack}.lr | "$w/bind" | "$w/link" > "$w/pack"
        chmod 700 "$w/pack"
        ;;
    *) echo 'Expected Apple silicon or Linux x86-64.' >&2; exit 1 ;;
esac

echo 'Building workspace tools' >&2
"$w/pack" "$w"
echo 'Checking lr tasks' >&2
"$w/lr" tasks >/dev/null
printf '%s\n' "$w/lr" > "$w/current"
trap - EXIT
mv -f "$w/current" .work/boot-path
if [[ -t 1 ]]; then
    echo 'Ready. Run ./x to list tasks.'
else
    printf 'Built %s/lr\n' "$w"
fi
