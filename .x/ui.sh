# Live output for ./x. The work runs in the background and writes to a log.
# This shell follows the log and draws, so a slow terminal never holds up a
# build. It runs on Bash 3.2, which macOS ships. Sourcing it fails where
# escape sequences do not belong. The caller then prints plain lines.
[[ -t 1 && -t 2 && ${TERM:-dumb} != dumb && -z ${CI:-}${NO_COLOR:-} ]] || return 1

SECONDS=0
log=.work/x.log
clear=$'\r\033[J' hide=$'\033[?25l' show=$'\033[?25h'
source .x/strings.sh
source .x/lyre.sh
source .x/play.sh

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

# What the user types belongs to the next prompt. Without echo it stays out
# of the picture until then. A background job must not touch the terminal.
terminal=
hush() {
    if [[ $(ps -o stat= -p $$) != *+* ]]; then return; fi
    terminal=$(stty -g <&2)
    stty -echo <&2
    printf "%s" "$hide" >&2
}

# Give the terminal back. With a word, also what was typed meanwhile.
unhush() {
    play_stop "$1"
    if [[ -n $terminal ]]; then stty "$terminal" <&2; fi
    printf '%s' "$show" >&2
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
    # The terminal drops what was typed before Ctrl-C, and so does this.
    if [[ $1 == INT || $1 == QUIT ]]; then play_stop ''; fi
    settle ''
    unhush back
    print_notes
    echo >&2
    halt "$job"
    wait "$job" 2>/dev/null
    kill -s "$1" $$
    exit 1
}

# Stop with the work on Ctrl-Z, and fit the strings to a new window.
react() {
    case $1 in
        TSTP) printf '%s' "$clear" >&2; unhush ''; kill -STOP $$; hush ;;
        WINCH) tune ;;
        *) interrupt "$1" ;;
    esac
    shown=
    if [[ -z $lyre ]]; then printf '%s' "$clear" >&2; lyre_try
    elif lyre_fits; then lyre_room; play_start
    else lyre_stop; fi
}

# Set up idle, the pause between two frames. A read that times out needs no
# process. Bash 3.2 takes whole seconds only, so there it asks a zsh that
# can wait for less, and starts sleep if there is none.
clock_start() {
    local pipe
    idle() { (trap '' TSTP && exec sleep .06); }
    # A Windows drive in WSL holds no pipes, so this one is not in .work.
    pipe=$(mktemp -u) && mkfifo -m 600 "$pipe" || return
    exec 4<> "$pipe"
    if ((BASH_VERSINFO[0] > 3)); then
        idle() {
            if [[ -n $playing ]]; then play_idle
            elif [[ -n $lyre ]]; then read -r -t .025 <&4
            else read -r -t .06 <&4; fi
        }
    elif [[ -x /bin/zsh ]]; then
        exec 7> >(trap '' TSTP; exec /bin/zsh -fc 'zmodload zsh/zselect
            while read -r n; do zselect -t $n; print; done' > "$pipe")
        idle() {
            if [[ -n $lyre ]]; then echo 2 >&7; else echo 6 >&7; fi
            read -r -t 1 <&4
        }
        idle
    fi
    rm -f "$pipe"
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
    trap 'printf "%s" "$clear" >&2; unhush back' EXIT
    "$@" <&0 >> "$log" 2>&1 &
    job=$!
    # The loop acts on a signal, so that no frame is on its way then.
    for name in HUP INT QUIT TERM TSTP WINCH; do trap "caught=$name" "$name"; done
    exec 3< "$log"
    clock_start
    hush
    lyre_try
    while [[ -n $alive ]]; do
        kill -0 "$job" 2>/dev/null || alive=
        while [[ -z $caught ]] && IFS= read -r line <&3; do
            "$handler" "$partial$line"
            partial=
        done
        partial=$partial$line
        if [[ -n $caught ]]; then name=$caught caught=; react "$name"; fi
        if [[ -n $alive ]]; then draw; idle; fi
    done
    if [[ -n $partial ]]; then "$handler" "$partial"; fi
    trap - HUP INT QUIT TERM TSTP WINCH
    wait "$job" 2>/dev/null
}

# End the picture with a chord if the run was long enough for one, and print
# the summary.
finale() {
    if [[ -n $2 && ${LYREN_MOTION-} != reduced ]]; then chord "$1"
    elif [[ -n $lyre ]]; then lyre_break; fi
    settle "$2"
    unhush back
    trap - EXIT
    print_notes
    printf '\n  %s\n\n' "$1" >&2
}
