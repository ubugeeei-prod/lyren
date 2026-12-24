# Play the lyre while the boot runs. The mouse strums the strings and the
# number keys pluck them. A click or the wheel leaves the mouse to the
# terminal until the next number. Every other key is kept and pushed back
# into the terminal at the end, so that the next prompt reads it. This needs
# Bash 5 and a terminal that takes text back, as macOS does.

playing= keys= typed= digits= pressed=0 strums= origin=0 asked=0 mouse= hint=

# Put text in front of what the terminal reads next (TIOCSTI).
push_back() {
    printf '%s' "$1" | /usr/bin/perl -e 'local $/; my $text = <STDIN>;
        open my $tty, "+<", "/dev/tty" or exit 1;
        ioctl $tty, 0x80017472, $_ or exit 1 for split //, $text' 2>/dev/null
}

# Try the way back with one byte before any key is taken. What was typed
# until now stands before that byte.
play_start() {
    local probe=$'\001'
    if [[ -z ${playable-} || -z $terminal || -n $playing ]]; then return; fi
    if ((BASH_VERSINFO[0] < 5)); then return; fi
    stty -icanon min 1 time 0 <&2
    if push_back "$probe" && IFS= read -r -d "$probe" -t .5 typed <&2; then
        playing=yes asked=0 mouse=
        play_hint
        play_origin
    else
        push_back "$typed"
        typed=
        stty icanon <&2
    fi
}

# Ask where the picture is. The cursor waits in its first line. Only a
# terminal that answers sends the mouse, because its last answer tells that
# no report is on its way any more.
play_origin() {
    if [[ -n $playing ]]; then
        origin=0 asked=$((asked + 1))
        printf '\033[6n' >&2
    fi
}

play_mouse() {
    if [[ $mouse == "$1" ]]; then return; fi
    mouse=$1
    if [[ $mouse == on ]]; then printf '\033[?1003h\033[?1006h' >&2
    else printf '\033[?1003l\033[?1006l' >&2; fi
}

# Tell what the keys do now. The terminal does not show what is typed.
play_hint() {
    if [[ -n $typed && $typed != *$'\n' ]]; then
        hint='Your text goes to the next prompt'
    elif [[ $mouse == on ]]; then
        hint="The mouse and keys 1 to $strung play"
    else
        hint="Keys 1 to $strung play"
    fi
}

# Take one key or report from the front of keys. Fail at the end and before
# a sequence that is not complete.
play_key() {
    local report=$'^\033\\[<([0-9]+);([0-9]+);([0-9]+)[Mm]'
    local place=$'^\033\\[([0-9]+);[0-9]+R' begin=$'^\033(\\[[0-9;<]*)?$' key
    if [[ -z $keys || $keys =~ $begin ]]; then return 1; fi
    if [[ $keys =~ $report ]]; then
        # 32 stands for a move, and 64 for the wheel.
        if (((BASH_REMATCH[1] & 96) != 32)); then
            play_mouse free
        elif ((origin && BASH_REMATCH[3] >= origin)); then
            key="$((BASH_REMATCH[2] - 1)) $((BASH_REMATCH[3] - origin))"
            strums="${strums}m $key"$'\n'
        fi
    elif [[ $keys =~ $place ]]; then
        origin=${BASH_REMATCH[1]} asked=$((asked - 1))
        if [[ -z $mouse ]]; then play_mouse on; fi
    else
        key=${keys:0:1}
        play_letter "$key"
        keys=${keys:1}
        return
    fi
    keys=${keys:${#BASH_REMATCH[0]}}
}

# A number plucks a string. It belongs to a text if it is not the first of a
# line, or if more follows as fast as people type.
play_letter() {
    local now=${EPOCHREALTIME/[.,]/}
    local fast=$((now - pressed < 400000))
    if [[ (-z $typed || $typed == *$'\n') && $1 == [1-9] && ! $1 -gt $strung ]]; then
        if ((!fast)); then digits=; fi
        digits=$digits$1 pressed=$now
        strums="${strums}p $(($1 - 1)) $((6 + RANDOM % 37)) 36"$'\n'
        if [[ $mouse == free ]]; then play_mouse on; fi
        return
    fi
    if ((fast)); then typed=$typed$digits; fi
    typed=$typed$1 digits=
}

# Wait for the next frame and take the keys of that time. A report can come
# in parts, so the start of one stays in keys.
play_idle() {
    local more=
    IFS= read -r -N 512 -t .025 more <&2
    if [[ -z $more ]]; then return; fi
    keys=$keys$more
    while play_key; do :; done
    play_hint
}

# Take the reports that are on their way, and give the text back if there
# is a word. A terminal that has answered before gets more time for it.
play_stop() {
    local wait=10
    if [[ -z $playing ]]; then return; fi
    if [[ -n $mouse ]]; then wait=40; fi
    play_mouse free
    play_origin
    for ((; wait > 0 && asked > 0; wait--)); do play_idle; done
    # What is left of keys now was an escape key.
    if [[ $keys != *'<'* ]]; then typed=$typed$keys; fi
    if [[ -n $1 && -n $typed ]]; then push_back "$typed"; fi
    stty icanon <&2
    playing= typed= keys= digits= hint=
}
