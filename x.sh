#!/bin/sh
set -eu

CDPATH= cd -P "$(dirname "$0")"
if [ "${1-}" = dev ]; then
    shift
    flake=path:./.x/nix
    features='nix-command flakes'
    if [ "$(uname -sm)" = 'Darwin arm64' ]; then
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
    shift
    exec bash .x/boot.sh "$@"
fi

lyren=${LYREN:-lyren}
if [ -z "${LYREN:-}" ] && [ -f .work/boot-path ]; then
    IFS= read -r lyren < .work/boot-path
    # A boot from before the command was called lyren recorded the driver lr.
    [ "${lyren##*/}" = lyren ] || lyren=lyren
fi
if ! lyren=$(command -v "$lyren"); then
    echo 'Run ./x boot first or set LYREN to an existing lyren.' >&2
    exit 127
fi

# The driver of the last boot builds .x/tasks.lyr after a change or another boot,
# and LYREN does if there was no boot.
tasks=.work/tasks
if ! [ "$tasks" -nt .x/tasks.lyr ] || ! [ "$tasks" -nt .work/boot-path ]; then
    builder=$lyren
    if [ -f .work/boot-path ]; then IFS= read -r builder < .work/boot-path; fi
    [ -x "$builder" ] || builder=$lyren
    [ -d .work ] || mkdir -m 700 .work
    if ! said=$("$builder" build --dialect full lyren/std/next/host.lyr \
        lyren/std/next/text.lyr .x/tasks.lyr --out "$tasks.$$" 2>&1); then
        printf '%s\n' "$said" >&2
        exit 1
    fi
    mv -f "$tasks.$$" "$tasks"
fi

# The boot has also built the display from .x/display. Without a boot there is none.
display=
if [ -f .work/boot-path ]; then
    IFS= read -r display < .work/boot-path
    display=${display%/*}/task_display
fi
if [ -x "$display" ]; then exec "$display" "$tasks" "$lyren" "$@"; fi
exec "$tasks" plain "$lyren" "$@"
