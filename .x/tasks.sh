#!/bin/sh
# task_display calls this only for commands that need the task runner.
set -eu
lyr=$2
# The driver of the last boot builds .x/tasks.lyr after a change or another boot,
# and LYREN does if there was no boot.
tasks=.work/tasks
if ! [ "$tasks" -nt .x/tasks.lyr ] || ! [ "$tasks" -nt .work/boot-path ]; then
    builder=$lyr
    if [ -f .work/boot-path ]; then IFS= read -r builder < .work/boot-path; fi
    [ -x "$builder" ] || builder=$lyr
    [ -d .work ] || mkdir -m 700 .work
    if ! said=$("$builder" build --dialect full lyren/std/host.lyr \
        lyren/std/list.lyr lyren/std/text.lyr lyren/std/time/time.lyr \
        lyren/std/process.lyr .x/tasks.lyr --out "$tasks.$$" 2>&1); then
        printf '%s\n' "$said" >&2
        exit 1
    fi
    mv -f "$tasks.$$" "$tasks"
fi

exec "$tasks" "$@"
