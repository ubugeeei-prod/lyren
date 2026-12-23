# The builder is a separate Bash process. Its exit status, diagnostics and
# final stdout line must survive rendering, including on Bash 3.2 on macOS.
boot_console() {
    local accent= dim= good= bad= reset=
    if [[ -z ${NO_COLOR:-} ]]; then
        accent=$'\033[1;36m' dim=$'\033[2m' good=$'\033[1;32m'
        bad=$'\033[1;31m' reset=$'\033[0m'
    fi
    local reused=0 active=' ' completed=0 parallel=0 jobs=0 name= list= live=
    local phase=0 started=0 label= detail= line= tick=0 width
    local labels=('' 'macOS SDK' 'Compiler' 'Native toolchain' 'Workspace' 'Verify')
    local meter=('' '◆────' '━◆───' '━━◆──' '━━━◆─' '━━━━◆')
    local frames=(⠋ ⠙ ⠹ ⠸ ⠼ ⠴ ⠦ ⠧ ⠇ ⠏)
    width=$(tput cols 2>/dev/null || echo 80)
    SECONDS=0
    printf '\n  %s◆ Lyren%s   %sboot  /  macOS arm64%s\n\n' \
        "$accent" "$reset" "$dim" "$reset" >&2
    while :; do
        if ((phase)); then
            printf '\r\033[K  %s%s%s  ' "$accent" "${frames[tick % 10]}" "$reset" >&2
            if ((width >= 72)); then
                printf '%s%s%s  ' "$accent" "${meter[phase]}" "$reset" >&2
            fi
            printf '%s/5  %s' "$phase" "$label" >&2
            if ((width >= 64)); then
                printf '  %s%-18s%s' "$dim" "$detail" "$reset" >&2
            fi
            printf '  %s%02d:%02d%s' "$dim" "$((SECONDS/60))" \
                "$((SECONDS%60))" "$reset" >&2
        fi
        if ((jobs > 0 && width >= 48)); then
            list=${active# }
            printf '\n\033[K     %s▸ %s%s\033[A' "$accent" "${list:0:width-10}" "$reset" >&2
            live=yes
        fi
        tick=$((tick+1))
        line=
        local before=$SECONDS
        local ended=0
        IFS= read -r -t 1 line || ended=1
        if [[ -n $live ]]; then
            printf '\r\033[B\033[K\033[A' >&2
            live=
        fi
        if ((ended)); then
            # Bash 3.2 returns 1 for both timeout and EOF.
            if [[ -z $line ]] && ((SECONDS > before)); then continue; fi
            if [[ -n $line ]]; then printf '\r\033[K%s\n' "$line" >&2; fi
            printf '\r\033[K  %s✗%s  %s  %s\n' \
                "$bad" "$reset" "${label:-Boot}" "$detail" >&2
            return 1
        fi
        local next=$phase
        case $line in
            'Locating macOS SDK') next=1 ;;
            'Reusing workspace tools') label='Up to date'; continue ;;
            'Reusing native toolchain') next=3 ;;
            'Reusing '*) reused=$((reused+1)); continue ;;
            'Compiling '*) next=2 ;;
            'Building workspace tools') next=4 ;;
            'Parallel build x4') parallel=1 ;;
            'Building '*)
                if ((phase < 4)); then
                    next=3
                else
                    active="$active${line#Building } "
                    jobs=$((jobs+1))
                fi ;;
            'Linked '*)
                name=${line#Linked }
                if [[ $active == *" $name "* ]]; then
                    active=${active/" $name "/ }
                    jobs=$((jobs-1))
                fi
                completed=$((completed+1)) ;;
            'Checking lr tasks') next=5 ;;
            'Built '*) next=6 ;;
            *) printf '\r\033[K%s\n' "$line" >&2; continue ;;
        esac
        if ((next != phase)); then
            if ((phase)); then
                printf '\r\033[K  %s✓%s  %-16s %s%3ds%s\n' "$good" "$reset" \
                    "$label" "$dim" "$((SECONDS-started))" "$reset" >&2
            fi
            if ((next == 6)); then
                printf '\n  %s◆ Ready%s  %02d:%02d   %s./x%s lists tasks\n\n' \
                    "$good" "$reset" "$((SECONDS/60))" "$((SECONDS%60))" \
                    "$accent" "$reset" >&2
                if [[ ! -t 1 ]]; then printf '%s\n' "$line"; fi
                return 0
            fi
            phase=$next started=$SECONDS label=${labels[next]}
        fi
        if ((phase == 4)); then
            detail="$completed linked"
            if ((reused)); then detail="$reused cached · $completed linked"
            elif ((parallel)); then detail="$jobs live · $detail"; fi
            continue
        fi
        detail=${line#* }
        case $line in
            'Reusing native toolchain') detail=cached ;;
            'Compiling '*) label=Compiler ;;
            'Locating '*|'Building workspace tools') detail= ;;
            'Building workspace packer') detail=packer ;;
        esac
    done
}
