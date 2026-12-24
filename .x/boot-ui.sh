# Show ./x boot as five steps. The names of the actions come from boot.sh
# and darwin_pack.lr.
source .x/ui.sh || return 1

stage=0 active= linked=0 reused=0

boot_step() {
    active=
    if ((stage == $1)); then return; fi
    stage=$1 position=$1/5
    step "$2" "$3"
}

boot_line() {
    local name=${1#* }
    case $1 in
        'Locating macOS SDK') boot_step 1 'macOS SDK' 'Locating the macOS SDK' ;;
        'Compiling '*)
            boot_step 2 'Compiler' 'Building the compiler'
            active="$name  " ;;
        'Reusing native toolchain')
            boot_step 3 'Native toolchain' 'Copying the native toolchain'
            detail=cached ;;
        'Reusing workspace tools')
            boot_step 4 'Workspace tools' 'Checking the workspace tools'
            detail='up to date' ;;
        'Building workspace tools')
            boot_step 4 'Workspace tools' 'Building the workspace tools' ;;
        'Checking lr tasks') boot_step 5 'Self-check' 'Checking the tasks' ;;
        'Building '*)
            if ((stage < 4)); then
                boot_step 3 'Native toolchain' 'Building the native toolchain'
            fi
            active="$active$name  " ;;
        'Linked '*) linked=$((linked + 1)) active=${active/"$name  "/} ;;
        'Reusing '*) reused=$((reused + 1)) ;;
        'Parallel build x4'|'Built '*) return ;;
        *) note "$1"; return ;;
    esac
    below=$active
    if ((stage != 4 || linked + reused == 0)); then return; fi
    detail="$linked linked"
    if ((reused)); then detail="$detail · $reused cached"; fi
}

boot_console() {
    local status
    title 'boot · macOS arm64'
    follow boot_line bash .x/boot.sh
    status=$?
    if ((status)); then
        label=${label:-Boot} detail="${active:+in ${active%  } · }exit $status"
        close "${bad}✗"
    elif [[ -n $label ]]; then
        close "${good}✓"
    fi
    verdict "$status" Ready './x lists the tasks'
    return "$status"
}
