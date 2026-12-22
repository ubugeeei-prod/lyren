#!/bin/sh
set -eu

CDPATH= cd -P "$(dirname "$0")"
lr=${LR:-lr}
if ! command -v "$lr" >/dev/null 2>&1; then
    echo 'Build lr first and set LR to its absolute path. See README.md.' >&2
    exit 127
fi

case ${1-} in
    ''|--help|-h) exec "$lr" tasks ;;
    *) exec "$lr" run "$@" ;;
esac
