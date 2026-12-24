# Show the tasks that lr runs as steps, and their products and tests as
# counts. Lines that start with a tab come from tasks.sh.
source .x/ui.sh || return 1

total= workers= started=0 failed=0 built=0 reused=0 passed=0

task_line() {
    local name status seconds
    case $1 in
        $'\tplan '*) total=${1##* } ;;
        '     Run  parallel · '*)
            if [[ -n $label ]]; then close "${good}✓"; fi
            workers="${1#*· } " ;;
        # The group has no work of its own.
        '     Run  check') return ;;
        '     Run  '*)
            name=${1#*Run  } started=$((started + 1)) built=0 reused=0 passed=0
            step "$name" "Running $name"
            position=${total:+$started/$total}
            # The output of a worker arrives at once, when the worker ends.
            if [[ -n $workers ]]; then opened=; fi ;;
        $'\tdone '*)
            read -r _ name status seconds <<< "$1"
            opened=$((SECONDS - seconds)) workers=${workers/"$name "/}
            finish "$status" ;;
        '   Built  '*) built=$((built + 1)); product "${1##*/.work/}" ;;
        '  Reused  '*) reused=$((reused + 1)) ;;
        'ok '*) passed=$((passed + 1)) below=${1#ok } ;;
        "$passed passed") ;;
        *) note "$1" ;;
    esac
    detail=
    if [[ -z $label ]]; then
        below=
        set -- $workers
        if (($# == 1)); then doing="Running $1"; fi
        if (($# > 1)); then doing="Running $# tasks" below=${workers// /  }; fi
        return
    fi
    if ((built)); then detail="$built built"; fi
    if ((reused)); then detail="$detail${detail:+ · }$reused reused"; fi
    if ((passed)); then detail="$detail${detail:+ · }$passed passed"; fi
    if [[ $label == build && -n $total ]]; then position=$((built + reused))/$total; fi
}

# ./x build is one step. Each product that it builds gets a line.
product() {
    if [[ $label == build ]]; then row "${good}✓" 32 "${1%  *}" "${1##*  }"; fi
}

finish() {
    if (($1)); then
        failed=$((failed + 1)) detail="exit $1"
        close "${bad}✗"
    else
        close "${good}✓"
    fi
}

task_list() {
    title tasks
    printf '  %sbuild%s  all dev binaries    %scheck%s  lint and tests\n' \
        "$good" "$reset" "$good" "$reset"
    printf '  %sstage%s  compiler only       %sboot%s   refresh tools\n\n' \
        "$good" "$reset" "$good" "$reset"
}

task_console() {
    local status
    title "$*"
    if [[ $1 == build ]]; then step build Building; fi
    follow task_line dispatch "$@"
    status=$?
    if ((status && failed == 0 || noted)); then label=${label:-$1}; fi
    if [[ -n $label ]]; then finish "$status"; fi
    if ((status || closed > 1)); then
        verdict "$status" Done ''
    else
        printf '\n' >&2
    fi
    return "$status"
}
