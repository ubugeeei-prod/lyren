# The launcher owns terminal output. Keep the driver's stdout available
# for test output and machine-readable plans.
set -eu
lyren=$1
shift
live=

# Tell the display something that the plain output does not say.
tell() {
    if [[ -n $live ]]; then printf '\t%s\n' "$*"; fi
}

build_plan() {
    local plan
    plan=$("$lyren" plan) || return
    printf '%s\n' "$plan" | while IFS=$'\t' read -r kind label rest; do
        [[ $kind == binary ]] || continue
        case $1 in
            --dry-run) printf 'build\t%s\tdev\n' "$label" ;;
            --explain) printf '  build %s using profile dev\n' "$label" ;;
        esac
    done
}

# Compare the driver's plan with the combined plans of the proposed
# workers. An extra dependency shared by two lanes would execute twice.
# In that case, or for new actions, defer to the serial scheduler.
independent_checks() {
    local tmp=$1 task pid action rest status=0
    local workers=()
    shift
    # Never overlap arbitrary commands.
    while read -r task action rest; do
        case $action in
            lint|build|test|group) ;;
            *) return 1 ;;
        esac
    done <"$tmp/plan"
    for task in "$@"; do
        "$lyren" run "$task" --dry-run >"$tmp/$task.plan" 2>/dev/null &
        workers+=("$!")
    done
    for pid in "${workers[@]}"; do wait "$pid" || status=$?; done
    ((status == 0)) || return 1
    {
        for task in "$@"; do cat "$tmp/$task.plan"; done
        printf 'std_tests\tgroup\ncheck\tgroup\n'
    } >"$tmp/combined"
    cmp -s "$tmp/plan" "$tmp/combined"
}

run_worker() {
    local status=0
    SECONDS=0
    "$lyren" run "$1" || status=$?
    tell "done $1 $status $SECONDS"
    return "$status"
}

check_workspace() (
    local tmp task status=0 i=0
    local tasks=(lint_code_width lint_file_length lint_file_order smoke assertions)
    local pids=()
    tmp=$(mktemp -d "${TMPDIR:-/tmp}/lyren-check.XXXXXXXX") || exit 1
    trap 'rm -rf "$tmp"' EXIT
    "$lyren" run check --dry-run >"$tmp/plan" || exit $?
    # Each suite of std is a lane of its own.
    while IFS=$'\t' read -r task _; do
        case $task in 'std#'*) tasks+=("$task") ;; esac
    done <"$tmp/plan"
    tell plan $(sed '/\tgroup$/d; s/\t.*//' "$tmp/plan")
    if ! independent_checks "$tmp" lint "${tasks[@]}"; then
        "$lyren" run check
        exit $?
    fi
    # Cache the evaluated configurations before starting independent workers.
    "$lyren" run lint || exit $?
    for task in "${tasks[@]}"; do
        run_worker "$task" >"$tmp/$task" 2>"$tmp/$task.err" &
        pids+=("$!")
    done
    printf "     Run  parallel · %s\n" "${tasks[*]}" >&2
    for task in "${tasks[@]}"; do
        wait "${pids[i]}" || status=$?
        cat "$tmp/$task.err" >&2 || status=$?
        cat "$tmp/$task" || status=$?
        i=$((i+1))
    done
    if ((status == 0)); then printf '     Run  check\n' >&2; fi
    exit "$status"
)

dispatch() {
    case ${1-} in
        ''|-h|--help) printf 'build\n'; "$lyren" tasks ;;
        build)
            shift
            case ${1-} in
                --dry-run|--explain) [[ $# == 1 ]] || return 2; build_plan "$1" ;;
                *)
                    if [[ $# == 0 && -n $live ]]; then
                        tell "total $(build_plan --dry-run | wc -l)"
                    fi
                    "$lyren" build "$@" ;;
            esac ;;
        check)
            if [[ $# == 1 && -z ${LYREN:-} ]]; then
                check_workspace
            else
                "$lyren" run "$@"
            fi ;;
        *) "$lyren" run "$@" ;;
    esac
}

if ! source .x/task-ui.sh; then
    dispatch "$@"
    exit
fi
set +e
case "$* " in
    ' '|'-h '*|'--help '*) task_list; dispatch ;;
    *' --dry-run '*|*' --explain '*) dispatch "$@" ;;
    *) live=yes; task_console "$@" ;;
esac
