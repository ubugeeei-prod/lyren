# Let a program in Lyren paint the strings as a lyre. The boot compiles the
# painter in .x/lyre with the tools that it has just built. This shell stays
# in charge: it sends the state, waits for each frame and draws the plain
# strings again if the painter stops or is late.

lyre= late=0 strung=0 told=() panel=() heard=0 rows=14 left=44

# The painter as one unit, in the order that C0 reads it.
lyre_unit() {
    local n=lyren/compiler/backends/native
    cat $n/{process,host_process,report_process,thread_process}.lyr \
        .x/lyre/{strings,picture,painter,main}.lyr
}

# Tell whether the window, the strings and the locale have room for it.
lyre_fits() {
    [[ ${LYREN_MOTION-} != reduced && ${#thin} == 1 && -x .work/lyre ]] &&
        ((width >= 80 && height > rows + 5 && column < 18)) &&
        ((${#names[@]} > 2 && ${#names[@]} < 11))
}

# Take the lines of the picture below the cursor and tell how to fill them.
lyre_room() {
    local depth=0 line i
    if ((${#brass})); then depth=1; fi
    if [[ ${COLORTERM-} == truecolor || ${COLORTERM-} == 24bit ]]; then depth=2; fi
    printf -v line '%*s' "$((rows - 1))" ''
    printf '%s\033[?2026h%s\033[%dA' "$clear" "${line// /$'\n'}" "$((rows - 1))" >&2
    told=() panel=() heard=$plucks strung=${#names[@]}
    for ((i = 0; i < rows; i++)); do panel[i]=; done
    printf 'r\nc %d %d %d %d %d\n' \
        "$((column + 4))" "$cells" "$left" "$strung" "$depth" >&5
}

# Start the painter. Opening the two pipes waits for its side.
lyre_start() {
    local pipe=.work/lyre.$$
    trap '' PIPE
    mkfifo "$pipe.in" "$pipe.out" || return
    # Ctrl-Z must not stop it in the middle of a frame.
    (
        trap '' TSTP
        exec .work/lyre 3< "$pipe.in" 4>&2 5> "$pipe.out" 6<&- 2>/dev/null
    ) &
    lyre=$! late=0
    exec 5> "$pipe.in" 6< "$pipe.out"
    rm -f "$pipe.in" "$pipe.out"
    lyre_room
}

# Hand over to the painter if it is current and has room.
lyre_try() {
    if [[ -z $lyre ]] && lyre_fits && lyre_unit | cmp -s - .work/lyre.lyr; then
        lyre_start
    fi
}

# Paint a last frame at rest and leave the cursor below the picture. Fail if
# the painter stops before that.
lyre_end() {
    lyre_paint
    if [[ -n $lyre ]]; then lyre_frame q; fi
    if [[ -z $lyre ]]; then return 1; fi
    exec 5>&- 6<&-
    wait "$lyre"
    lyre=
    printf '\033[%dB\n' "$((rows - 1))" >&2
}

# Go back to the plain strings.
lyre_stop() {
    if [[ -z $lyre ]]; then return; fi
    exec 5>&- 6<&-
    kill -9 "$lyre" 2>/dev/null
    wait "$lyre" 2>/dev/null
    lyre= shown=
    printf '\033[?2026l\033[0m%s' "$clear" >&2
}

# Send a frame and wait until it is on the screen. A frame that takes more
# than three seconds means that the painter hangs.
lyre_frame() {
    local answer
    # Bash 3.2 keeps what a closed pipe did not take and would print it later.
    if ! printf '%s\n' "$1" 2>/dev/null >&5; then echo > /dev/null; fi
    if IFS= read -r -t 1 answer <&6; then
        late=0
    elif kill -0 "$lyre" 2>/dev/null && ((late < 2)); then
        late=$((late + 1))
    else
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
    lyre_frame "${orders}f"
}
