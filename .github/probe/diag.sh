#!/bin/bash
# diag.sh LABEL DIR: boot in DIR and show what the processes wait for if it takes too long.
look() {
    ps -eo pid,ppid,stat,wchan:32,etime,time,args --forest | cut -c1-160 | tail -45
    for p in /proc/[0-9]*; do
        c=$(tr '\0' ' ' < "$p/cmdline" 2>/dev/null | cut -c1-60)
        case $c in *cat*|*bind*|*link*|*c0*|*lower*|*pack*) echo "${p##*/} [$c] $(cat "$p/syscall" 2>&1)"; ls -l "$p/fd" 2>/dev/null | awk 'NR>1{print "    " $9,$10,$11}' ;; esac
    done
}
[ "$1" = look ] && { look; exit; }
cd "$2" || exit 1
s=$SECONDS
setsid sh ./x.sh boot > "/tmp/$1.log" 2>&1 &
pid=$!
while kill -0 $pid 2>/dev/null && ((SECONDS - s < 60)); do sleep 0.5; done
if kill -0 $pid 2>/dev/null; then
    echo "== $1 HANGS"; cat "/tmp/$1.log"; look; kill -- -$pid
else
    wait $pid; echo "== $1 status $? after $((SECONDS - s)) s"; tail -5 "/tmp/$1.log"
fi
