# Live output for ./x. The work runs in the background and writes to a log.
# This shell follows the log and draws, so a slow terminal never holds up a
# build. It runs on Bash 3.2, which macOS ships. Sourcing it fails where
# escape sequences do not belong. The caller then prints plain lines.
[[ -t 1 && -t 2 && ${TERM:-dumb} != dumb && -z ${CI:-}${NO_COLOR:-} ]] || return 1

SECONDS=0
log=.work/x.log
good=$'\033[1;32m' bad=$'\033[1;31m' dim=$'\033[2m' reset=$'\033[0m'
clear=$'\r\033[J' hide=$'\033[?25l' show=$'\033[?25h'
petals=(· ✢ ✶ ✻ ✽ ✻ ✶ ✢)
# From violet to teal. All have a medium brightness, so the text stays
# readable on light and on dark backgrounds.
shades=("38;5;135" "38;5;99" "38;5;63" "38;5;32" "38;5;31")
if (($(tput colors 2>/dev/null || echo 8) < 256)); then
    shades=(36 36 36 36 36)
fi

# The current step: its name, the text while it runs, its place, a remark
# and the line below. An empty start time means that it is unknown.
label= doing=Starting position= detail= below= opened=0 closed=0
notes=() noted=0 tick=0 width=80 spelled= extra=

measure() {
    width=$(stty size <&2 2>/dev/null)
    width=${width#* }
    if ((width == 0)); then width=80; elif ((width < 24)); then width=24; fi
}

title() {
    printf '\n  \033[1;%sm◆ Lyren%s  %s%s%s\n\n' \
        "${shades[4]}" "$reset" "$dim" "$1" "$reset" >&2
}

# Results come back in variables because $(...) would fork in every frame.
spell() {
    spelled=$1s
    if (($1 == 0)); then spelled='<1s'; fi
    if (($1 > 59)); then spelled="$(($1 / 60))m $(($1 % 60))s"; fi
}

# Join the parts that fit into the given number of columns.
join() {
    local room=$1 part longer
    shift
    extra=
    for part; do
        longer="$extra${extra:+ · }$part"
        if [[ -n $part ]] && ((${#longer} <= room)); then extra=$longer; fi
    done
}

# Print a finished line: a mark, a name in a column and the remarks that fit.
row() {
    local mark=$1 column=$((width < 60 ? 0 : $2)) name=${3:0:width-14}
    shift 3
    join $((width - 7 - (${#name} > column ? ${#name} : column))) "$@"
    printf '%s  %s%s %-*s  %s%s%s\n' "$clear" "$mark" "$reset" \
        "$column" "$name" "$dim" "$extra" "$reset" >&2
}

# Begin a step. The one before it has succeeded.
step() {
    if [[ -n $label ]]; then close "${good}✓"; fi
    label=$1 doing=$2 detail= below= opened=$SECONDS
}

# Replace the live lines by one line for the step and the end of its output.
close() {
    local i=$((noted > 20 ? noted - 20 : 0)) lead=⎿
    spelled=
    if [[ -n $opened ]]; then spell $((SECONDS - opened)); fi
    row "$1" 18 "$label" "$spelled" "$detail"
    if ((i)); then
        printf '    %s⎿ %d earlier lines in %s%s\n' "$dim" "$i" "$log" "$reset" >&2
        lead=' '
    fi
    for ((; i < noted; i++)); do
        printf '    %s%s%s %s\n' "$dim" "$lead" "$reset" "${notes[i % 20]}" >&2
        lead=' '
    done
    label= noted=0 closed=$((closed + 1))
}

# Keep a line of output until its step ends. Show it below the step meanwhile.
note() {
    notes[noted % 20]=$1
    noted=$((noted + 1)) below=${1//[[:cntrl:]]/ }
}

# A light crosses the text from left to right while the flower opens and closes.
draw() {
    local text=${doing:0:width-8} lit= i far petal=$((tick / 2 % 8))
    local at=$((tick % (${#text} + 16) - 4))
    for ((i = 0; i < ${#text}; i++)); do
        far=$((i > at ? i - at : at - i))
        lit="$lit"$'\033['"${shades[far < 4 ? far : 4]}m${text:i:1}"
    done
    spell "$SECONDS"
    join $((width - 8 - ${#text})) "$position" "$spelled" "$detail"
    far=$((petal > 4 ? petal - 4 : 4 - petal))
    printf '\r  \033[%sm%s %s…%s  %s%s%s\033[K\n    %s%s%s\033[K\033[A' \
        "${shades[far]}" "${petals[petal]}" "$lit" "$reset" "$dim" "$extra" \
        "$reset" "$dim" "${below:+⎿ ${below:0:width-8}}" "$reset" >&2
    tick=$((tick + 1))
}

# The last line of a run.
verdict() {
    local word="${good}◆ $2" hint=$3
    if (($1)); then word="${bad}✗ Failed" hint="full log in $log"; fi
    spell "$SECONDS"
    join $((width - 13)) "$spelled" "$hint"
    printf '\n  %s%s  %s%s%s\n\n' "$word" "$reset" "$dim" "$extra" "$reset" >&2
}

# Stop a process and all below it. Background jobs ignore Ctrl-C.
halt() {
    local child children
    children=$(pgrep -P "$1")
    kill "$1" 2>/dev/null
    for child in $children; do halt "$child"; done
}

# Restore the terminal first, so that a second signal can end the wait.
interrupt() {
    trap - HUP INT QUIT TERM TSTP
    label=${label:-$doing} detail=interrupted
    close "${bad}✗"
    printf '%s\n' "$show" >&2
    halt "$job"
    wait "$job" 2>/dev/null
    kill -s "$1" $$
    exit 1
}

# Run a command and hand each line that it writes to a handler. Return the
# status of the command.
follow() {
    local handler=$1 alive=yes line partial= name caught=
    shift
    [[ -d .work ]] || mkdir -m 700 .work || return
    # A new file, because another ./x may still write to the old one.
    rm -f "$log"
    : > "$log" || return
    measure
    trap 'printf "%s" "$clear$show" >&2' EXIT
    "$@" <&0 >> "$log" 2>&1 &
    job=$!
    for name in HUP INT QUIT TERM; do trap "caught=$name" "$name"; done
    trap 'printf "%s" "$clear$show" >&2; kill -STOP $$; printf "%s" "$hide" >&2' TSTP
    trap measure WINCH
    exec 3< "$log"
    # A read that times out makes the pause between frames without a
    # process. Bash 3.2 takes whole seconds only, so it has to run sleep.
    # Ctrl-Z must not stop that process, because this shell waits for it.
    if ((BASH_VERSINFO[0] > 3)) && { [[ -p .work/idle ]] || mkfifo .work/idle; }; then
        exec 4<> .work/idle
        idle() { read -r -t .06 <&4; }
    else
        idle() { (trap '' TSTP && exec sleep .06); }
    fi
    printf '%s' "$hide" >&2
    while [[ -n $alive ]]; do
        kill -0 "$job" 2>/dev/null || alive=
        while [[ -z $caught ]] && IFS= read -r line <&3; do
            "$handler" "$partial$line"
            partial=
        done
        if [[ -n $caught ]]; then interrupt "$caught"; fi
        partial=$partial$line
        if [[ -n $alive ]]; then draw; idle; fi
    done
    if [[ -n $partial ]]; then "$handler" "$partial"; fi
    printf '%s' "$clear$show" >&2
    trap - HUP INT QUIT TERM TSTP WINCH
    wait "$job" 2>/dev/null
}
