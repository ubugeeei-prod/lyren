# Show the tasks that lyren runs as strings, and count their products and tests.
# Lines that start with a tab come from tasks.sh.
source .x/ui.sh || return 1

current=-1 total= workers= failed= built=0 reused=0 passed=0 product=

# Set current to the string of a task. A task that nobody announced is one
# that the last string waits for.
find_task() {
    for ((current = 0; current < ${#names[@]}; current++)); do
        if [[ ${names[current]} == "$1" ]]; then return; fi
    done
    current=$((${#names[@]} - 1)) states[current]=wait
    insert "$current" "$1"
}

task_rest() {
    if ((current < 0)) || [[ ${states[current]} != run ]]; then return; fi
    if (($1)); then
        failed="$failed${failed:+, }${names[current]}"
        rest "$current" broken "exit $1"
    else
        rest "$current" done "${remarks[current]-}"
    fi
}

task_line() {
    local name status seconds
    case $1 in
        $'\tplan '*)
            string ${1#* }
            current=-1 below='preparing the tools'
            lyre_try ;;
        $'\ttotal '*) total=${1##* } ;;
        '     Run  parallel · '*)
            task_rest 0
            workers=${1#*· } below=
            for name in $workers; do find_task "$name"; start "$current"; done
            current=-1 ;;
        # The group has no work of its own.
        '     Run  check') return ;;
        '     Run  '*)
            name=${1#*Run  }
            if ((current >= 0)) && [[ ${names[current]} != "$name" ]]; then
                task_rest 0
            fi
            # A worker writes everything at once when it ends.
            if [[ -n $workers ]] && ((current >= 0)); then times[current]=; fi
            find_task "$name"
            built=0 reused=0 passed=0
            if [[ ${states[current]} != run ]]; then start "$current"; fi ;;
        $'\tdone '*)
            read -r _ name status seconds <<< "$1"
            find_task "$name"
            began[current]=$((SECONDS - seconds))
            task_rest "$status"
            current=-1 ;;
        '   Built  '*)
            built=$((built + 1)) product=${1##*/.work/} below=${1##*/.work/}
            pluck ;;
        '  Reused  '*) reused=$((reused + 1)) product=${1##*/.work/}; pluck ;;
        'ok '*) passed=$((passed + 1)) below=${1#ok }; pluck ;;
        "$passed passed") return ;;
        *) note "$((current < 0 ? 0 : current))" "$1"; return ;;
    esac
    if ((current < 0)); then return; fi
    if ((passed)); then remarks[current]="$passed passed"
    elif [[ -n $total ]]; then remarks[current]=$((built + reused))/$total
    elif ((built)); then remarks[current]="$built built"
    elif ((reused)); then remarks[current]=cached; fi
}

task_list() {
    title tasks
    printf '  %sbuild%s  all dev binaries    %scheck%s  lint and tests\n' \
        "$bold" "$reset" "$bold" "$reset"
    printf '  %sstage%s  compiler only       %sboot%s   refresh tools\n\n' \
        "$bold" "$reset" "$bold" "$reset"
}

task_console() {
    local status summary ring=
    title "$*"
    string "$1"
    start 0
    current=0
    follow task_line dispatch "$@"
    status=$?
    if ((status)) && [[ -z $failed ]] && ((current < 0)); then current=0; fi
    task_rest "$status"
    spell "$SECONDS"
    summary="Done in $spelled."
    if ((status)); then
        summary="Failed in ${failed:-$1} after $spelled. The full log is $log."
    elif [[ $1 == build ]] && ((built + reused == 1)); then
        summary="Built .work/${product/  /, } in $spelled."
    elif [[ $1 == build ]]; then
        summary="Built $built and reused $reused in $spelled. \
They are in .work/${product%%/*}."
    fi
    if ((status == 0 && ${#names[@]} > 1 && SECONDS > 2)); then ring=yes; fi
    finale "$summary" "$ring"
    return "$status"
}
