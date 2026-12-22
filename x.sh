#!/bin/sh
set -eu

CDPATH= cd -P "$(dirname "$0")"
if [ "${1-}" = boot ]; then
    [ "$#" -eq 1 ] || { echo 'Usage: ./x boot' >&2; exit 2; }
    exec bash .x/boot.sh
fi

lr=${LR:-lr}
if [ -z "${LR:-}" ] && [ -f .work/boot-path ]; then
    IFS= read -r lr < .work/boot-path
fi
if ! command -v "$lr" >/dev/null 2>&1; then
    echo 'Run ./x boot first or set LR to an existing lr.' >&2
    exit 127
fi

case ${1-} in
    ''|--help|-h) exec "$lr" tasks ;;
    *) exec "$lr" run "$@" ;;
esac
