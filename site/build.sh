#!/usr/bin/env bash
# Hand off to Lyren as soon as the standard process linker is available.
set -euo pipefail
[[ $(uname -sm) == 'Linux x86_64' && -f .config.lyr ]] || {
    echo 'Run bash site/build.sh at the Lyren root on Linux x86-64.' >&2
    exit 1
}
(cd lyren/bootstrap/b0/native && sha256sum -c linux.sha256)
mkdir -p .work
work=$(mktemp -d "$PWD/.work/site.XXXXXXXX")
trap 'rm -rf "$work"' EXIT
bash .x/first_stage.sh "$work"
bash .x/join.sh --raw site/tools/build.lyr | "$work/bind" | "$work/link" > "$work/site"
chmod 700 "$work/site"
"$work/site" "$work" "$@"
