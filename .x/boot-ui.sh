# Show ./x boot as five strings. The names of the actions come from boot.sh
# and darwin_pack.lyr.
source .x/ui.sh || return 1

current=-1 active= linked=0 reused=0 removed=

# Move on to a string. A string that is skipped has cached results.
boot_step() {
    local i
    active=
    if ((current == $1)); then pluck; return; fi
    boot_rest done ''
    for ((i = current + 1; i < $1; i++)); do states[i]=done remarks[i]=cached; done
    current=$1
    start "$1"
}

boot_rest() {
    if ((current >= 0)); then rest "$current" "$1" "${2:-${remarks[current]-}}"; fi
}

boot_line() {
    local name=${1#* }
    case $1 in
        'Locating macOS SDK') boot_step 0 ;;
        'Compiling '*) boot_step 1; active="$name  " ;;
        'Reusing native toolchain') boot_step 2; remarks[2]=cached ;;
        'Reusing workspace tools') boot_step 3; remarks[3]=cached ;;
        'Building workspace tools') boot_step 3 ;;
        'Checking lyren tasks') boot_step 4 ;;
        'Linked lyre') lyre_try; return ;;
        'Building '*)
            if ((current < 3)); then boot_step 2; fi
            active="$active$name  " ;;
        'Linked '*)
            linked=$((linked + 1)) active=${active/"$name  "/}
            pluck ;;
        'Reusing '*) reused=$((reused + 1)); pluck ;;
        'Removed '*) removed=" $1."; return ;;
        'Parallel build x'*|'Built '*) return ;;
        *) note "$((current < 0 ? 0 : current))" "$1"; return ;;
    esac
    below=$active
    if ((current == 3 && linked + reused)); then
        remarks[3]="$((linked + reused)) tools"
    fi
}

boot_console() {
    local status summary ring moving=yes
    if [[ ${LYREN_MOTION-} == reduced ]]; then moving=; fi
    title 'boot, macOS arm64'
    string 'macOS SDK' 'Compiler' 'Native toolchain' 'Workspace tools' 'Self-check'
    playable=yes
    follow boot_line env LYREN_LYRE=$moving bash .x/boot.sh --jobs "$1"
    status=$? active=${active%  }
    if ((status)); then
        boot_rest broken "${active:+$active, }exit $status"
        spell "$SECONDS"
        finale "Boot failed${active:+ in $active} with exit $status after $spelled. \
The full log is $log." ''
        return "$status"
    fi
    boot_rest done ''
    states=(done done done done done)
    spell "$SECONDS"
    summary="Ready in $spelled. ./x lists the tasks."
    if ((linked && reused)); then summary="$summary $reused tools were cached."; fi
    # A lyre on the screen plays to its end. Plain strings ring after real work.
    if ((linked)); then ring=yes; else ring=$lyre; fi
    finale "$summary$removed" "$ring"
}
