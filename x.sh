#!/bin/sh
set -eu

CDPATH= cd -P "$(dirname "$0")"
if [ "${1-}" = dev ]; then
    shift
    flake=path:./.x/nix
    features='nix-command flakes'
    if [ "${1-}" = --full ]; then
        shift
        flake="$flake#full"
    elif [ "$(uname -sm)" = 'Darwin arm64' ]; then
        # nix develop also brings in a second SDK and Clang through stdenv.
        unset DEVELOPER_DIR SDKROOT
        if [ "$#" -eq 0 ]; then set -- -c bash --norc -i; fi
        exec nix --extra-experimental-features "$features" shell "$flake#dev" "$@"
    fi
    exec nix --extra-experimental-features "$features" develop "$flake" "$@"
fi

# Link this workspace with mold where it supports Mach-O, from 3.1 on.
if [ -z "${LYREN_LD+set}" ] && LYREN_LD=$(command -v ld64.mold); then
    export LYREN_LD
else
    [ -n "${LYREN_LD-}" ] || unset LYREN_LD
fi

if [ "${1-}" = boot ]; then
    [ "$#" -eq 1 ] || { echo 'Usage: ./x boot' >&2; exit 2; }
    exec bash .x/boot.sh
fi

lyren=${LYREN:-lyren}
if [ -z "${LYREN:-}" ] && [ -f .work/boot-path ]; then
    IFS= read -r lyren < .work/boot-path
    # A boot from before the command was called lyren recorded the driver lr.
    [ "${lyren##*/}" = lyren ] || lyren=lyren
fi
if ! command -v "$lyren" >/dev/null 2>&1; then
    echo 'Run ./x boot first or set LYREN to an existing lyren.' >&2
    exit 127
fi

exec bash .x/tasks.sh "$lyren" "$@"
