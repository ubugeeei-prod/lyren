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

dispatch() {
    local plan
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
            # The driver runs the steps side by side and reports them in order.
            if [[ -n $live ]]; then
                plan=$("$lyren" run check --dry-run) || return
                tell plan $(sed '/\tgroup$/d; s/\t.*//' <<< "$plan")
            fi
            "$lyren" run "$@" ;;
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
