# The launcher owns terminal output. Keep the driver's stdout available
# for test output and machine-readable plans.
set -eu
lr=$1
shift

build_plan() {
    local plan
    plan=$("$lr" plan) || return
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
        "$lr" run "$task" --dry-run >"$tmp/$task.plan" 2>/dev/null &
        workers+=("$!")
    done
    for pid in "${workers[@]}"; do wait "$pid" || status=$?; done
    ((status == 0)) || return 1
    {
        for task in "$@"; do cat "$tmp/$task.plan"; done
        printf 'check\tgroup\n'
    } >"$tmp/combined"
    cmp -s "$tmp/plan" "$tmp/combined"
}

check_workspace() (
    local tmp task status=0 i=0
    local tasks=(lint_code_width lint_file_length smoke assertions std_tests)
    local pids=()
    tmp=$(mktemp -d "${TMPDIR:-/tmp}/lr-check.XXXXXXXX") || exit 1
    trap 'rm -rf "$tmp"' EXIT
    "$lr" run check --dry-run >"$tmp/plan" || exit $?
    if ! independent_checks "$tmp" lint "${tasks[@]}"; then
        "$lr" run check
        exit $?
    fi
    # Populate shared manifest slots before starting independent workers.
    "$lr" run lint || exit $?
    for task in "${tasks[@]}"; do
        "$lr" run "$task" >"$tmp/$task" 2>"$tmp/$task.err" &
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
        ''|-h|--help) printf 'build\n'; "$lr" tasks ;;
        build)
            shift
            case ${1-} in
                --dry-run|--explain) [[ $# == 1 ]] || return 2; build_plan "$1" ;;
                *) "$lr" build "$@" ;;
            esac ;;
        check)
            if [[ $# == 1 && -z ${LR:-} ]]; then
                check_workspace
            else
                "$lr" run "$@"
            fi ;;
        *) "$lr" run "$@" ;;
    esac
}

if [[ ! -t 2 || ${TERM:-dumb} == dumb || -n ${CI:-} ]]; then
    dispatch "$@"
    exit
fi
source .x/task-ui.sh
set +e
if [[ -t 1 ]]; then
    dispatch "$@" 2>&1 | task_console "${1:-tasks}" >&2
    results=("${PIPESTATUS[@]}")
else
    {
        dispatch "$@" 2>&1 >&3 | task_console "${1:-tasks}" >&2
        results=("${PIPESTATUS[@]}")
    } 3>&1
fi
status=${results[0]}
if ((status == 0)); then status=${results[1]}; fi
task_finish "$status" >&2
exit "$status"
