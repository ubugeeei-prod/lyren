# Draw the steps of a run as the strings of a lyre. A waiting string is thin,
# a finished one is still and solid, and a failed one is broken. Progress
# plucks the strings that run. They swing as standing waves and fall quiet,
# so motion always means that something was finished.

names=() states=() began=() times=() remarks=()
swing=0 beat=0 plucks=0 level=0 ringing=0 resting=0 below= shown= spelled= shape= text=
waves=() cells=0 column=0 width=80 height=24

# Brass for the strings, with the same contrast on light and on dark. With
# fewer than 256 colors the strings keep the color of the text.
brass=$'\033[38;5;136m' red=$'\033[31m' dim=$'\033[2m' bold=$'\033[1m'
reset=$'\033[0m'
if (($(tput colors 2>/dev/null || echo 8) < 256)); then brass=; fi

# Two dots of a cell, each in one of four rows, give one of 16 braille
# patterns. Rows run from the top. A locale without them gets ASCII.
dots=(⠉ ⠑ ⠡ ⢁ ⠊ ⠒ ⠢ ⢂ ⠌ ⠔ ⠤ ⢄ ⡈ ⡐ ⡠ ⣀)
thin=─ solid=━ snapped='⠤⢄⡀  ⢀⡠⠤'
if ((${#thin} > 1)); then
    dots=('~' '~' - - '~' - - - - - - '~' - - '~' '~')
    thin=- solid== snapped='=\    /='
fi

# How far a string swings in each frame of one period, in percent.
turns=(100 81 31 -31 -81 -100 -81 -31 31 81)

# Give the strings their places. Call it again when the window changes.
tune() {
    local size name
    size=$(stty size <&2 2>/dev/null)
    height=${size% *} width=${size#* } column=0 waves=() shown=
    if ((width == 0)); then width=80 height=24; fi
    for name in "${names[@]}"; do
        if ((${#name} > column)); then column=${#name}; fi
    done
    if ((column > width - 21)); then column=$((width > 25 ? width - 21 : 4)); fi
    cells=$((width - column - 31))
    if ((cells > 40)); then cells=40; elif ((cells < 8)); then cells=8; fi
}

# Set the strings of the run, all of them waiting.
string() {
    local i
    names=("$@") states=() began=() times=() remarks=()
    for ((i = 0; i < $#; i++)); do states[i]=wait; done
    tune
}

# Add a string that nobody announced, in front of the one at INDEX.
insert() {
    local i=${#names[@]}
    for ((; i > $1; i--)); do
        names[i]=${names[i - 1]} states[i]=${states[i - 1]}
        began[i]=${began[i - 1]-} times[i]=${times[i - 1]-}
        remarks[i]=${remarks[i - 1]-}
    done
    names[$1]=$2 states[$1]=wait began[$1]= times[$1]= remarks[$1]=
    tune
}

# LYREN_MOTION=reduced keeps the strings still.
pluck() {
    if [[ ${LYREN_MOTION-} == reduced ]]; then return; fi
    swing=2200 beat=0 plucks=$((plucks + 1))
}

start() {
    states[$1]=run began[$1]=$SECONDS
    pluck
}

# Bring string INDEX to rest as done or broken, with its time and a remark.
rest() {
    spell $((SECONDS - began[$1]))
    states[$1]=$2 times[$1]=$spelled remarks[$1]=$3
    pluck
}

# Results come back in variables because $(...) would fork in every frame.
spell() {
    spelled=$1s
    if (($1 == 0)); then spelled='<1s'; fi
    if (($1 > 59)); then spelled="$(($1 / 60))m $(($1 % 60))s"; fi
}

# Set shape to the standing wave of a partial at the current level, which
# counts tenths of a dot. Each shape is computed once. Bhaskara's formula
# gives the sine: 16p / (5 - 4p) for p = u(1 - u) on each half wave.
wave() {
    local key=$(($1 * 64 + level + 32)) span=$((2 * cells - 1)) x p sway dot left
    shape=${waves[key]-}
    if [[ -n $shape ]]; then return; fi
    for ((x = 0; x < 2 * cells; x++)); do
        p=$(($1 * x % span)) p=$((p * (span - p)))
        sway=$((level * 16000 * p / (5 * span * span - 4 * p)))
        if (($1 * x / span % 2)); then sway=$((-sway)); fi
        dot=$((sway > 9500 ? 3 : sway > -3000 ? 2 : sway > -9500 ? 1 : 0))
        if ((x % 2)); then shape=$shape${dots[4 * left + dot]}; else left=$dot; fi
    done
    waves[key]=$shape
}

# Set text to the line of string INDEX. Its partial changes with each pluck.
line() {
    local tint=$brass mode=${states[$1]} time=${times[$1]-} remark=${remarks[$1]-}
    local partial=$((2 + ($1 + plucks) % 4)) half room=$((width - column - cells - 15))
    if ((partial > cells / 4)); then partial=$((cells / 4)); fi
    printf -v shape '%*s' "$cells" ''
    case $mode in
        wait) tint=$dim shape=${shape// /$thin} ;;
        done) shape=${shape// /$solid} ;;
        broken)
            half=$(((cells - ${#snapped}) / 2)) tint=$red shape=${shape// /$solid}
            shape=${shape:0:half}$snapped${shape:half + ${#snapped}} ;;
        run) spell $((SECONDS - began[$1])); time=$spelled ;;
    esac
    if [[ $mode == run ]] || ((ringing)); then wave "$partial"; fi
    if ((${#remark} > room)); then remark=; fi
    printf -v text '  %-*s  %s%s%s  %7s  %s' "$column" "${names[$1]:0:column}" \
        "$tint" "$shape" "$reset" "$time" "$remark"
}

# Write the block when it changed and return to its first line. The block has
# a line for each string and one for what is active now. A window that is too
# low for all strings shows those that run.
draw() {
    local i block= lines=1 fit=$((height - 3)) low=
    if [[ -n $coming ]]; then lyre_enter; fi
    if [[ -n $lyre ]]; then lyre_paint; return; fi
    if ((${#names[@]} > fit && resting == 0)); then low=yes; fi
    level=$((swing * turns[beat % 10] / 10000)) beat=$((beat + 1))
    swing=$((swing * 96 / 100))
    for ((i = 0; i < ${#names[@]}; i++)); do
        if [[ $low && (${states[i]} != run || $lines -gt $fit) ]]; then continue; fi
        line "$i"
        block=$block$text$'\033[K\n' lines=$((lines + 1))
    done
    block=$block$'\033[K\n  '$dim${below:0:width - 3}$reset$'\033[J'
    if [[ $block == "$shown" ]]; then return; fi
    shown=$block
    printf '\r%s\033[%dA\r' "$block" "$lines" >&2
}

# Let all strings ring together for a quarter of a second.
chord() {
    local i
    if [[ -n $lyre ]]; then
        told=()
        for i in 1 2 3 4 5 6 7 8; do draw; idle; done
        return
    fi
    ringing=1
    for swing in 2200 1700 1300 700; do
        beat=$((swing == 1700 || swing == 700 ? 5 : 0))
        draw
        idle
    done
    ringing=0
}

# Draw the strings at rest and leave the cursor below them. The picture of a
# lyre stays if the first word says so.
settle() {
    swing=0 below= hint= resting=1
    if [[ -n $1 && -n $lyre ]] && lyre_end; then return; fi
    lyre_stop
    draw
    printf '\033[%dB\033[J' "${#names[@]}" >&2
}
