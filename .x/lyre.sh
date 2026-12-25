# Let a program in Lyren paint the strings as a lyre. The boot compiles the
# painter in .x/lyre with the tools that it has just built. This shell stays
# in charge: it sends the state, waits for each frame and draws the plain
# strings again if the painter stops or is late.

lyre= painter= coming= late=0 strung=0 told=() panel=() heard=0 rows=14 left=44
frames=0

# The painter as one unit, in the order that C0 reads it.
lyre_unit() {
    local n=lyren/compiler/backends/native
    cat $n/{process,host_process,report_process,thread_process}.lyr \
        .x/lyre/{strings,camera,model,solid,picture,cells,painter,main}.lyr
}

# Tell whether the window, the strings and the locale have room for it. A
# painter that stopped by itself once does not get a second try.
lyre_fits() {
    [[ ${LYREN_MOTION-} != reduced && ${#thin} == 1 && -x .work/lyre ]] &&
        ((late < 3)) &&
        ((width >= 80 && height > 19 && column < 18)) &&
        ((${#names[@]} > 2 && ${#names[@]} < 11))
}

# Take the lines of the picture below the cursor and tell how to fill them.
lyre_room() {
    local depth=0 wide=$((width - left > 56 ? 56 : width - left)) line i
    # The picture is about twice as wide as high, and room for the summary stays.
    rows=$((height - 6 < wide / 2 ? height - 6 : wide / 2))
    if ((rows > 27)); then rows=27; fi
    if ((${#brass})); then depth=1; fi
    if [[ ${COLORTERM-} == truecolor || ${COLORTERM-} == 24bit ]]; then depth=2; fi
    printf -v line '%*s' "$((rows - 1))" ''
    printf '%s\033[?2026h%s\033[%dA' "$clear" "${line// /$'\n'}" "$((rows - 1))" >&2
    told=() panel=() heard=$plucks strung=${#names[@]}
    for ((i = 0; i < rows; i++)); do panel[i]=; done
    printf 'r\nc %d %d %d %d %d %d %d\n' "$((column + 4))" "$cells" \
        "$left" "$strung" "$depth" "$rows" "$wide" >&5
    play_origin
}

# Start the painter behind the plain strings. On a busy machine macOS can hold
# up the first start of a program for seconds, so it has a trial run first and
# removes a pipe when it is ready. Opening the pipes waits for its side.
lyre_start() {
    local pipe=.work/lyre.$$
    trap '' PIPE
    mkfifo "$pipe.in" "$pipe.out" || return
    # Ctrl-Z must not stop it in the middle of a frame.
    (
        trap '' TSTP
        exec 3< "$pipe.in" 4>&2 5> "$pipe.out" 6<&- 2>/dev/null
        .work/lyre 3< /dev/null 4> /dev/null 5> /dev/null || exit
        rm -f "$pipe.in"
        exec .work/lyre
    ) &
    painter=$! coming=$pipe.in
    exec 5> "$pipe.in" 6< "$pipe.out"
    rm -f "$pipe.out"
}

# Let the painter take over once it is ready.
lyre_enter() {
    if [[ -e $coming ]]; then return; fi
    coming= lyre=$painter late=0 frames=0
    if ! lyre_fits; then lyre_stop; return; fi
    lyre_room
    play_start
}

# Hand over to the painter if it is current and has room.
lyre_try() {
    if [[ -z $painter ]] && lyre_fits && lyre_unit | cmp -s - .work/lyre.lyr; then
        lyre_start
    fi
}

# End the music before the picture stops: let the lines finish their turn into
# the lyre, turn it around once while a hand runs over all strings, let them ring
# and lay the hand on them. After 24 frames under the hand no string swings by
# half a dot. The first words of the summary stand in the picture at once. The
# work is done, so a command that was typed meanwhile does not wait, and Ctrl-C
# skips the rest.
lyre_fade() {
    local i=0 swept=$((2 * strung)) rung cut=
    # A short run gets a short ending.
    rung=$((swept + (SECONDS > 5 ? 20 : 0))) below=${1%%.*}
    trap 'cut=yes' INT
    while [[ -n $lyre && -z $cut && ${typed-} != *$'\n'* ]] && ((i < rung + 24)); do
        if ((frames >= 24)); then
            if ((i == 0)); then strums="${strums}e $((rung + 20))"$'\n'; fi
            if ((i < swept && i % 2 == 0)); then
                strums="${strums}p $((i / 2)) 24 40"$'\n'
            elif ((i == rung)); then
                strums="${strums}h 18"$'\n'
            fi
            i=$((i + 1))
        fi
        draw
        idle
    done
    trap - INT
}

# Show for a moment how a string breaks and the color leaves the lyre. The plain
# strings come back then, because they leave room for the messages.
lyre_break() {
    local i cut=
    trap 'cut=yes' INT
    for ((i = 0; i < 18; i++)); do
        if [[ -z $lyre || -n $cut ]]; then break; fi
        draw
        idle
    done
    trap - INT
}

# Paint a last frame at rest and leave the cursor below the picture. Fail if
# the painter stops before that.
lyre_end() {
    lyre_paint
    if [[ -n $lyre ]]; then lyre_frame q; fi
    if [[ -z $lyre ]]; then return 1; fi
    printf 'x\n' >&5
    exec 5>&- 6<&-
    wait "$lyre"
    lyre= painter=
    printf '\033[%dB\n' "$((rows - 1))" >&2
}

# Go back to the plain strings.
lyre_stop() {
    if [[ -z $painter ]]; then return; fi
    play_stop back
    exec 5>&- 6<&-
    kill -9 "$painter" 2>/dev/null
    wait "$painter" 2>/dev/null
    if [[ -n $coming ]]; then rm -f "$coming"; fi
    lyre= painter= coming= shown=
    printf '\033[?2026l\033[0m%s' "$clear" >&2
}

# Send a frame and wait until it is on the screen. A frame that takes more
# than three seconds means that the painter hangs.
lyre_frame() {
    local answer
    # Bash 3.2 keeps what a closed pipe did not take and would print it later.
    if ! printf '%s\n' "$1" 2>/dev/null >&5; then echo > /dev/null; fi
    if IFS= read -r -t 1 answer <&6; then
        late=0 frames=$((frames + 1))
    elif kill -0 "$lyre" 2>/dev/null && ((late < 2)); then
        late=$((late + 1))
    else
        late=3
        lyre_stop
    fi
}

# Add text for one line of the panel to orders if it changed.
lyre_text() {
    if [[ ${panel[$1]} == "$2" ]]; then return; fi
    panel[$1]=$2
    printf -v text 't %d 2 %d %-41.41s\n' "$1" "$3" "${2//[^[:ascii:]]/?}"
    orders=$orders$text
}

# Paint the strings, their times and what is active now.
lyre_paint() {
    local i orders= mode time ink fresh=$((plucks - heard))
    # A task that nobody announced adds a string.
    if ((${#names[@]} != strung)); then
        if lyre_fits; then lyre_room; else lyre_stop; draw; return; fi
    fi
    heard=$plucks
    for ((i = 0; i < ${#names[@]}; i++)); do
        mode=${states[i]} time=${times[i]-} ink=0
        if [[ $mode == run ]]; then spell $((SECONDS - began[i])); time=$spelled; fi
        if [[ $mode == wait ]]; then ink=1; fi
        printf -v text '%-*s %7s  %s' "$column" "${names[i]}" "$time" "${remarks[i]-}"
        lyre_text "$i" "$text" "$ink"
        if [[ ${told[i]-} != "$mode" ]]; then
            told[i]=$mode orders="${orders}s $i ${mode:0:1}"$'\n'
        elif [[ $mode != run ]] || ((fresh == 0)); then
            continue
        fi
        if [[ $mode == wait ]]; then continue; fi
        orders="${orders}p $i $((6 + (plucks * 17 + i * 11) % 37)) 36"$'\n'
    done
    lyre_text "$((i + 1))" "$below" 1
    lyre_text "$((rows - 1))" "$hint" 1
    lyre_frame "$strums${orders}f"
    strums=
}
