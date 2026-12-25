# Show the tasks that lyren runs as strings, and count their products and tests.
# The first argument is the program of tasks.lyr and the second is lyren. Lines that
# start with a tab come from that program. Without a display it takes the place of
# this shell, so its output stays as it is.
set -u
tasks=$1 lyren=$2
shift 2
if ! source .x/ui.sh; then exec "$tasks" plain "$lyren" "$@"; fi

current=-1 planned= total= failed= built=0 reused=0 passed=0 product=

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
    local name
    case $1 in
        $'\tplan '*)
            string ${1#* }
            current=-1 planned=yes below='preparing the tools'
            lyre_try ;;
        $'\ttotal '*) total=${1##* } ;;
        '     Run  '*)
            name=${1#*Run  }
            # The plan has a string for each step with work, so this is a group.
            if [[ -n $planned && " ${names[*]} " != *" $name "* ]]; then return; fi
            if ((current >= 0)) && [[ ${names[current]} != "$name" ]]; then
                task_rest 0
            fi
            find_task "$name"
            built=0 reused=0 passed=0
            if [[ ${states[current]} != run ]]; then start "$current"; fi ;;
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
    follow task_line "$tasks" live "$lyren" "$@"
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

case "$* " in
    ' '|'-h '*|'--help '*) task_list; exec "$tasks" plain "$lyren" "$@" ;;
    *' --dry-run '*|*' --explain '*) exec "$tasks" plain "$lyren" "$@" ;;
    *) task_console "$@" ;;
esac
