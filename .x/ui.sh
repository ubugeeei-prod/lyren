# Live output for ./x. The work runs in the background and writes to a log.
# This shell follows the log and draws, so a slow terminal never holds up a
# build. It runs on Bash 3.2, which macOS ships. Sourcing it fails where
# escape sequences do not belong. The caller then prints plain lines.
[[ -t 1 && -t 2 && ${TERM:-dumb} != dumb && -z ${CI:-}${NO_COLOR:-} ]] || return 1

SECONDS=0
log=.work/x.log
clear=$'\r\033[J' hide=$'\033[?25l' show=$'\033[?25h'
source .x/strings.sh

# The last 20 lines that each step wrote, and how many it wrote in all.
notes=() noted=()

title() {
    printf '\n  %sLyren%s  %s\n\n' "$bold" "$reset" "$1" >&2
}

note() {
    local kept=${noted[$1]:-0}
    notes[$1 * 20 + kept % 20]=$2
    noted[$1]=$((kept + 1)) below=${2//[[:cntrl:]]/ }
}

# Below the strings, print what the steps wrote.
print_notes() {
    local i n kept
    for ((i = 0; i < ${#names[@]}; i++)); do
        kept=${noted[i]:-0}
        if ((kept == 0)); then continue; fi
        printf '\n  %s%s%s\n' "$bold" "${names[i]}" "$reset" >&2
        if ((kept > 20)); then
            printf '    %s%d earlier lines are in %s%s\n' \
                "$dim" "$((kept - 20))" "$log" "$reset" >&2
        fi
        for ((n = kept > 20 ? kept - 20 : 0; n < kept; n++)); do
            printf '    %s\n' "${notes[i * 20 + n % 20]}" >&2
        done
    done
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
    local i
    trap - EXIT HUP INT QUIT TERM TSTP WINCH
    for ((i = 0; i < ${#names[@]}; i++)); do
        if [[ ${states[i]} == run ]]; then rest "$i" broken interrupted; fi
    done
    settle
    print_notes
    printf '%s\n' "$show" >&2
    halt "$job"
    wait "$job" 2>/dev/null
    kill -s "$1" $$
    exit 1
}

# Run a command and hand each line that it writes to a handler. Return the
# status of the command. The caller ends the picture with finale.
follow() {
    local handler=$1 alive=yes line partial= name caught=
    shift
    [[ -d .work ]] || mkdir -m 700 .work || return
    # A new file, because another ./x may still write to the old one.
    rm -f "$log"
    : > "$log" || return
    trap 'printf "%s" "$clear$show" >&2' EXIT
    "$@" <&0 >> "$log" 2>&1 &
    job=$!
    for name in HUP INT QUIT TERM; do trap "caught=$name" "$name"; done
    trap 'printf "%s" "$clear$show" >&2; kill -STOP $$
        shown=; printf "%s" "$hide" >&2' TSTP
    trap 'tune; printf "%s" "$clear" >&2' WINCH
    exec 3< "$log"
    # A read that times out makes the pause between frames without a
    # process. Bash 3.2 takes whole seconds only, so it has to run sleep.
    # Ctrl-Z must not stop that process, because this shell waits for it.
    if ((BASH_VERSINFO[0] > 3)) && { [[ -p .work/idle ]] || mkfifo .work/idle; }
    then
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
    trap - HUP INT QUIT TERM TSTP WINCH
    wait "$job" 2>/dev/null
}

# End the picture with a chord if the run was long enough for one, and print
# the summary.
finale() {
    if [[ -n $2 && ${LYREN_MOTION-} != reduced ]]; then chord; fi
    settle
    trap - EXIT
    print_notes
    printf '%s\n  %s\n\n' "$show" "$1" >&2
}
