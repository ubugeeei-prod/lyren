accent= good= bad= dim= reset=
if [[ -z ${NO_COLOR:-} ]]; then
    accent=$'\033[1;36m' good=$'\033[1;32m' bad=$'\033[1;31m'
    dim=$'\033[2m' reset=$'\033[0m'
fi
SECONDS=0

task_console() {
    local line name size built=0 reused=0 passed=0
    printf '\n  %s◆ Lyren%s   %s%s%s\n\n' "$accent" "$reset" "$dim" "$1" "$reset"
    case $1 in
        tasks|-h|--help)
            printf '  %sbuild%s     all dev binaries    %sstage%s    compiler only\n' \
                "$accent" "$reset" "$accent" "$reset"
            printf '  %scheck%s     lint and tests     %sboot%s     refresh tools\n\n' \
                "$accent" "$reset" "$accent" "$reset" ;;
    esac
    while IFS= read -r line || [[ -n $line ]]; do
        line=${line#"$PWD/"}
        case $line in
            '     Run  '*)
                printf '  %s▸%s %s\n' "$accent" "$reset" "${line#*Run  }" ;;
            '   Built  '*|'  Reused  '*)
                name=${line##*/.work/}
                size=${name##*  }
                name=${name%  *}
                case $line in
                    *'Reused  '*)
                        reused=$((reused+1))
                        printf '  %s↺ %-32s  %s%s\n' \
                            "$dim" "$name" "$size" "$reset" ;;
                    *)
                        built=$((built+1))
                        printf '  %s✓%s %-32s  %s%s%s\n' "$good" "$reset" "$name" \
                            "$dim" "$size" "$reset" ;;
                esac ;;
            'ok '*)
                passed=$((passed+1))
                printf '    %s✓%s %s\n' "$good" "$reset" "${line#ok }" ;;
            *) printf '%s\n' "$line" ;;
        esac
    done
    if ((built+reused)); then
        printf '\n  %s%d built  ·  %d reused%s\n' "$dim" "$built" "$reused" "$reset"
    fi
    if ((passed)); then printf '  %s%d passed%s\n' "$good" "$passed" "$reset"; fi
}

task_finish() {
    local label="${good}✓ Done" elapsed='<1s'
    if ((SECONDS)); then elapsed="${SECONDS}s"; fi
    if (($1)); then label="${bad}✗ Failed ($1)"; fi
    printf '  %s%s   %s%s%s\n\n' "$label" "$reset" "$dim" \
        "$elapsed" "$reset"
}
