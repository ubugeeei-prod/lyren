#!/bin/sh
# task_display calls this only for commands that need the task runner.
set -eu
lyr=$2
# Rebuild after a launcher change or a new boot. LYREN handles the first run.
source_file=.x/display/launcher/tasks.lyr
tasks=.work/tasks
if ! [ "$tasks" -nt "$source_file" ] || ! [ "$tasks" -nt .work/boot-path ]; then
    builder=$lyr
    if [ -f .work/boot-path ]; then IFS= read -r builder < .work/boot-path; fi
    [ -x "$builder" ] || builder=$lyr
    [ -d .work ] || mkdir -m 700 .work
    if ! said=$("$builder" build lyren/std/host.lyr \
        lyren/std/list.lyr lyren/std/text.lyr lyren/std/time/time.lyr \
        lyren/std/process.lyr "$source_file" --out "$tasks.$$" 2>&1); then
        printf '%s\n' "$said" >&2
        exit 1
    fi
    mv -f "$tasks.$$" "$tasks"
fi

exec "$tasks" "$@"
