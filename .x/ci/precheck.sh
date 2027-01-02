#!/usr/bin/env bash
# ./x supplies the booted driver. Keep all scratch files out of the checkout
# copied to Linux, including the decisions for this run.

# Suite 7 reads more than the workspace targets. Mirror the roots in
# tests/compiler/tooling/tree.lyr and the two extra files in layout.lyr.
# A successful lint process can still report findings on stdout.
lint_changes() {
    local lint=$1 output=$2 path
    while IFS= read -r -d '' path; do
        [[ $path == *.lyr ]] || continue
        case $path in
            lyren/*|coda/*|tono/*|.x/*) ;;
            tests/compiler/tooling/layout.lyr|tests/compiler/tooling/tree.lyr) ;;
            tests/*/*) continue ;;
            tests/*) ;;
            */*) continue ;;
        esac
        [[ -f $path && ! -L $path ]] || continue
        if ! "$lint" < "$path" > "$output" || [[ -s $output ]]; then
            printf '%s\n' "$path" >&2
            cat "$output" >&2
            return 1
        fi
    done
}

# Suite 9 reads the root members before the first profile. Later member
# rows belong to nested packages. Task previews never start the tasks.
check_root_workspace() {
    local data=$1 name
    "$lyr" pkg list > "$work/packages" || return 1
    awk -F '\t' '$1 == "profile" { exit } $1 == "member"' "$work/packages" \
        > "$work/list" || return 1
    diff -u "$data/root_members.txt" "$work/list" || return 1
    "$lyr" tasks > "$work/list" || return 1
    diff -u "$data/root_tasks.txt" "$work/list" || return 1
    for name in check precheck; do
        "$lyr" run "$name" --dry-run > "$work/list" || return 1
        diff -u "$data/$name.txt" "$work/list" || return 1
    done
}

# Match the components job's serial execution. Older builds of Node 24
# have no JSPI. The other poll files can still exercise the generated host.
wasm_tests() {
    local lyr=$1 group file jspi=false
    local candidates=() files=()
    shift
    if ! command -v node >/dev/null; then
        echo "precheck: skipped Wasm $* (Node.js unavailable)" >&2
        return
    fi
    if node -e 'process.exit(typeof WebAssembly.promising === "function" &&
                            typeof WebAssembly.Suspending === "function" ? 0 : 1)'
    then
        jspi=true
    fi
    for group in "$@"; do
        candidates+=(tests/compiler/wasm/"$group"/*.test.mjs)
        if [[ $group == poll ]]; then candidates+=(tests/compiler/wasm/poll/types.mjs); fi
    done
    for file in "${candidates[@]}"; do
        case $file in
            */core/js.test.mjs|*/core/library.test.mjs|*/poll/types.mjs)
                if ! command -v tsc >/dev/null; then
                    echo "precheck: skipped $file (tsc unavailable)" >&2
                    continue
                fi ;;
            */poll/jspi.test.mjs|*/poll/compat.test.mjs|*/poll/plans.test.mjs)
                if ! "$jspi"; then
                    echo "precheck: skipped $file (Node.js lacks JSPI)" >&2
                    continue
                fi ;;
        esac
        files+=("$file")
    done
    if (( ${#files[@]} )); then
        LYREN="$lyr" node --test --test-concurrency=1 "${files[@]}"
    fi
}

darwin_link() {
    /usr/bin/ld -arch arm64 -platform_version macos 13.0 13.0 \
        -syslibroot "$sdk" -lSystem -o "$1" "$1.o"
}

darwin_program() {
    "$tools/workspace-tools/darwin_arm64" > "$1.o"
    darwin_link "$1"
}

native() {
    local exe=$work/$1
    "$tools/bind" | "$tools/link" > "$exe.o"
    if [[ $host == Darwin-arm64 ]]; then
        darwin_link "$exe"
    else
        mv "$exe.o" "$exe"
    fi
    chmod 700 "$exe"
}

# WASI runs check again outside the checkout. Exercise the same copy
# and its lint prerequisite without installing Wasmtime or downloading tools.
check_wasi_workspace() (
    local files=(lyren/build/native/records.lyr .x/native_host.lyr .x/ci/wasi.files)
    {
        printf '%s\n' .config.lyr .gitignore .x/wasi_tasks.lyr .x/ci/dialects.lyr \
            "${files[@]}"
        bash .x/join.sh --files "${files[@]}" | cut -d ' ' -f 1
    } > "$work/wasi-inputs"
    if grep -Fqxf "$work/wasi-inputs" "$work/changed"; then
        echo 'precheck: WASI workspace lint'
        if "$dry"; then return; fi
        bash .x/join.sh --tools "$tools/workspace-tools" "${files[@]}" | native wasi
        unset GIT_DIR GIT_WORK_TREE GIT_INDEX_FILE
        export GIT_CEILING_DIRECTORIES="$work"
        "$work/wasi" "$lyr" "$work" --workspace-only
        cd "$work/workspace"
        git ls-files --error-unmatch .config.lyr .x/ci/dialects.lyr > /dev/null
        "$lyr" task lint --jobs 1
        "$lyr" task lint_code_width --jobs 1
    fi
)

# The boot records transitive inputs, including nested manifests. Use the
# program of bootstrap-beside so changes to the parser also check the scopes
# the editor reconstructs after lowering.
check_lsp_names() {
    local cases=tests/compiler/lsp/names.files records=lyren/build/native/records.lyr
    local bin=$tools/workspace-tools
    {
        printf '%s\n' "$records" "$cases" lyren/build/tests/hosts.lyr
        cat "$tools"/unit_files/{lsp,lsp_parse,lsp_names}
        bash .x/join.sh --files "$cases" | cut -d ' ' -f 1
    } > "$work/name-inputs"
    if grep -Fqxf "$work/name-inputs" "$work/changed"; then
        echo 'precheck: Darwin LSP names'
        if "$dry"; then return; fi
        bash .x/join.sh --tools "$bin" "$records" "$cases" | native lsp_names_tests
        "$work/lsp_names_tests" "$bin" > "$work/names.log" || {
            cat "$work/names.log" >&2
            return 1
        }
        printf 'Next-dialect name tests passed.\n' | diff -u - "$work/names.log"
    fi
}

# Keep suite 70's generated programs on the Mac. The Darwin adapters put
# process calls in front of the runtime and turn the linker's object into
# an executable, just as they do for the other Darwin replays.
corpus_tools() {
    local bin=$tools/workspace-tools name
    local adapters=(lyren/build/native/records.lyr .x/native_host.lyr .x/test_shell.lyr
                    tests/compiler/darwin/programs.lyr)
    bash .x/join.sh "${adapters[@]}" tests/compiler/darwin/linked.lyr | native compact
    bash .x/join.sh "${adapters[@]}" tests/compiler/darwin/bound_unit.lyr | native c0-wide
    ln -s "$tools/link" "$work/compact.object"
    ln -s "$bin/lyr-tools" "$work/compact.helper"
    ln -s "$tools/bind" "$work/c0-wide.object"
    {
        sed '/^let env/d' lyren/compiler/backends/native/process.lyr
        printf '\nlet env.module := env.deps.compiler.backends.native.process\n'
    } > "$work/c0-wide.calls"
    for name in parse:lsp_parse groups:next_groups check:lsp_check settle:lsp_settle \
                evaluate:next_run observe:next_observe collect:next_collect; do
        ln -s "$bin/${name#*:}" "$work/soundness-${name%:*}"
    done
    # The generator is three filters (native/generator.lyr).
    ln -s "$bin" "$work/tools"
    cat > "$work/soundness-generate" <<'GENERATOR'
#!/bin/bash
set -eo pipefail
bin=${0%/*}/tools
"$bin/next_load" | "$bin/next_generate" | "$bin/next_finish"
GENERATOR
    chmod 700 "$work/soundness-generate"
    "$work/compare" "$work/"
    mkdir "$work/part"
}

# The list comes from the same module that the full replay passes to find.
check_corpora() {
    local path root
    bash .x/join.sh --tools "$tools/workspace-tools" --used \
        tests/compiler/soundness/changed.lyr | native compare
    "$work/compare" > "$work/roots"
    while IFS= read -r -d '' path; do
        [[ $path == *.lyr && -f $path && ! -L $path ]] || continue
        while IFS= read -r root; do
            [[ $path == "$root"/* ]] || continue
            echo "precheck: Darwin suite 70 $path"
            if "$dry"; then break; fi
            if [[ ! -d $work/part ]]; then corpus_tools </dev/null; fi
            : > "$work/part/why"
            if ! "$work/compare" "$work/part/" "$path" </dev/null; then
                echo "precheck: suite 70 failed for $path" >&2
                cat "$work/part/why" >&2
                echo >&2
                return 1
            fi
            if [[ -s $work/part/why ]]; then
                cat "$work/part/why" >&2
                echo >&2
            fi
            break
        done < "$work/roots"
    done < "$work/paths"
}

# Suite 86 assembles each text found by graph/found.lyr and checks that
# disassembly reproduces the original bytes. Link the two tools from the
# host build only for the first surviving text.
check_coda_texts() {
    local graph=$1 path
    while IFS= read -r -d '' path; do
        case $path in
            tests/compiler/coda/graph/modules/*.coda|coda/examples/*.coda) ;;
            *) continue ;;
        esac
        [[ -f $path && ! -L $path ]] || continue
        echo "precheck: Darwin suite 86 (text) $path"
        if "$dry"; then continue; fi
        if [[ ! -x $work/coda_dis ]]; then
            darwin_program "$work/coda_asm" < "$graph/coda_asm.b0"
            darwin_program "$work/coda_dis" < "$graph/coda_dis.b0"
        fi
        if ! "$work/coda_asm" < "$path" > "$work/module.cw"; then
            cat "$work/module.cw" >&2
            return 1
        fi
        if ! "$work/coda_dis" < "$work/module.cw" > "$work/text"; then
            cat "$work/text" >&2
            return 1
        fi
        diff -u "$path" "$work/text" || return 1
    done
}

# Linux binds the runners with ordinary limits. A Darwin boot keeps that
# binder's source even when it reuses the wide executable.
bind_inputs() {
    local binder=$tools/bind
    if [[ $host == Darwin-arm64 ]]; then
        binder=$tools/plain_bind
        if [[ ! -x $binder ]]; then binder=$work/plain_bind; fi
    fi
    if [[ ! -x $binder && $binder == "$work/plain_bind" ]]; then
        "$tools/workspace-tools/c0" < "$tools/plain_bind.lyr" | darwin_program "$binder"
    fi
    bash .x/join.sh --tools "$tools/workspace-tools" "$@" < /dev/null |
        "$binder" > "$work/bound" || {
            head -c 160 "$work/bound" >&2
            return 1
        }
}

# Match the source files that make the runner itself. A changed fixture
# alone still selects the replay, but cannot put the runner over a limit.
check_runners() {
    local files=()
    "$choose" --runners > "$work/runners"
    awk 'FILENAME == ARGV[1] { changed[$0] = 1; next }
        { for (i = 2; i <= NF; ++i) if ($i in changed) { print; break } }
    ' "$work/changed" "$work/runners" > "$work/selected"
    while read -r -a files; do
        echo "precheck: bind native suite ${files[0]}"
        if ! "$dry"; then bind_inputs "${files[@]:1}"; fi
    done < "$work/selected"
}

# Include transitive inputs of the native replay command and the three
# standalone joiners. Their units have different roots from the CLI.
check_unit() {
    local entry=$1
    shift
    {
        printf '%s\n' "$entry" .x/join.sh
        bash .x/join.sh --files "$@" "$entry" | cut -d ' ' -f 1
    } > "$work/inputs"
    if grep -Fqxf "$work/inputs" "$work/changed"; then
        echo "precheck: bind $entry"
        if ! "$dry"; then bind_inputs "$@" "$entry"; fi
    fi
}

check_units() {
    check_unit tests/compiler/runner.lyr --used
    check_unit lyren/playground/unit.files
    check_unit lyren/playground/imports.files
    check_unit lyren/.x/runner/unit.files lyren/build/native/records.lyr
}

# The Darwin regression test sources the same helpers.
if [[ ${BASH_SOURCE[0]} != "$0" ]]; then return; fi
set -euo pipefail
SECONDS=0
work=
finish() {
    local status=$?
    if [[ -n $work ]]; then rm -rf "$work"; fi
    echo "precheck: elapsed ${SECONDS}s (exit $status)" >&2
}
trap finish EXIT
lyr=$1
shift
dry=false
linux=false
extra=()
usage() {
    echo 'Usage: ./x precheck [--dry-run] [--linux] [--jobs 1] [TASK ...]' >&2
    exit 2
}
while (( $# )); do
    case $1 in
        --dry-run) dry=true ;;
        --linux) linux=true ;;
        --jobs) [[ ${2:-} == 1 ]] || usage; shift ;;
        -*|'') usage ;;
        *) extra+=("$1") ;;
    esac
    shift
done

base=$(git merge-base origin/main HEAD) || {
    echo 'precheck needs the history of origin/main. Run git fetch origin main.' >&2
    exit 1
}
work=$(mktemp -d "$PWD/.work/precheck.XXXXXXXX")
git diff --no-renames --name-only -z "$base" -- > "$work/paths"
git ls-files --others --exclude-standard -z >> "$work/paths"

# Build the selector with the same binder and linker as the native runner.
tools=$(dirname "$(cat .work/boot-path)")
host=$(uname -s)-$(uname -m)
case $host in
    Darwin-arm64) sdk=$(xcrun --sdk macosx --show-sdk-path) ;;
    Linux-x86_64) linux=true ;;
    *) echo "Unsupported precheck host $host" >&2; exit 1 ;;
esac
choose=$work/choose
bash .x/join.sh --used tests/compiler/precheck.lyr | native choose
bash .x/ci/precheck_test.sh "$choose"
# Bound the selector's arena even on large renames.
xargs -0 -n 32 "$choose" < "$work/paths" |
    tr ' ' '\n' | LC_ALL=C sort -u > "$work/plan"

selected() { grep -Fqx -- "$1" "$work/plan"; }
task() {
    echo "precheck: $1"
    if "$dry"; then
        "$lyr" run "$1" --dry-run
    else
        "$lyr" task "$1" --jobs 1
    fi
}
echo 'precheck: lint changed sources (suite 7)'
if ! "$dry"; then
    lint_changes "$tools/workspace-tools/lint" "$work/diagnostics" < "$work/paths"
fi
# Check width and declaration order before the larger joins and inventory.
task precheck
tr '\0' '\n' < "$work/paths" > "$work/changed"
check_runners
check_units
if [[ $host == Darwin-arm64 ]] && selected 9; then
    echo 'precheck: Darwin suite 9 (root members and tasks)'
    if ! "$dry"; then check_root_workspace tests/compiler/workspace/data; fi
fi
if selected progress; then
    echo 'precheck: ./x progress --check'
    if ! "$dry"; then ./x progress --check; fi
fi
if selected launcher; then task launcher; fi
for name in ${extra[@]+"${extra[@]}"}; do
    case $name in
        cli_tests|library_tests|binaries|page_examples|derivatives|\
        theorem_audit|reference_audit|wasm_sizes)
            echo "$name" >> "$work/plan" ;;
        launcher) if ! selected launcher; then task launcher; fi ;;
        *) task "$name" ;;
    esac
done
if selected wasm_sizes; then task wasm_sizes; fi
if selected derivatives; then task derivatives; fi
if selected theorem_audit; then task theorem_audit; fi
if selected reference_audit; then task reference_audit; fi

suites=$(sed -n '/^[0-9][0-9]*$/p' "$work/plan" | sort -n | paste -sd ' ' -)
label=Linux
if ! "$linux"; then label='skipped Linux (requires --linux)'; fi
needed=false
for step in sizes cli_tests library_tests binaries; do
    if selected "$step"; then
        needed=true
        echo "precheck: $label $step"
    fi
done
if [[ -n $suites ]]; then
    needed=true
    echo "precheck: $label native $suites"
fi
if ! "$needed"; then linux=false; fi

# These names and their Linux counterparts are documented in
# tests/compiler/darwin/README.md. Keep CLI parts in separate processes.
darwin=()
if [[ $host == Darwin-arm64 ]]; then
    echo 'precheck: Darwin build'
    if ! "$dry"; then ./x build --jobs 1; fi
    check_lsp_names
    check_wasi_workspace
    if selected 70; then check_corpora; fi
    if selected 86; then
        check_coda_texts .work/dev/coda+graph < "$work/paths"
    fi
    # Suite 72 reads the joined sources and needs no target executable.
    if selected 72; then
        echo 'precheck: Darwin suite 72 (places)'
        if ! "$dry"; then
            bash .x/join.sh --used tests/compiler/places/replay.lyr | native places
            mkdir "$work/cases"
            "$work/places" "$tools" "$work/cases"
        fi
    fi
    while read -r number name; do
        if selected "$number"; then darwin+=("$name"); fi
    done <<'SUITES'
20 evidence
35 binders
45 judgments
55 coda_machine
75 coda_next
84 coda_api
92 theorems
93 coda_limits
95 coda_workers
96 proofs
97 coda_held
SUITES
    if selected cli_tests; then
        darwin+=(cli_builds cli_examples cli_refusals cli_reports)
    fi
    if selected library_tests; then darwin+=(cli_library); fi
    # The "others" group already includes the offline WASI modes, workers and files.
    if selected darwin; then
        darwin+=(others)
    else
        if selected wasi_offline; then darwin+=(manifest native linker); fi
        if selected 60; then darwin+=(workers); fi
        if selected 71; then darwin+=(files); fi
    fi
    if (( ${#darwin[@]} )); then
        echo "precheck: Darwin replay ${darwin[*]}"
    fi
fi
wasm=()
for group in command core poll; do
    if selected "wasm_$group"; then wasm+=("$group"); fi
done
if (( ${#wasm[@]} )); then
    echo "precheck: Wasm on Node.js ${wasm[*]}"
    if ! "$dry"; then wasm_tests "$lyr" "${wasm[@]}"; fi
fi
echo 'precheck: tracked source languages'
experiments=$(sed -n 's/^experiment=//p' "$work/plan" | paste -sd ' ' -)
if selected experiment=all; then experiments=all; fi
if [[ -n $experiments ]]; then
    echo "precheck: experiments $experiments"
fi
if "$dry"; then
    if selected page_examples; then task page_examples; fi
    exit 0
fi

if (( ${#darwin[@]} )); then
    bash .x/join.sh lyren/build/native/records.lyr .x/native_host.lyr \
        tests/compiler/darwin/{programs,replay}.lyr | native replay
    for name in "${darwin[@]}"; do
        mkdir "$work/$name"
        "$work/replay" "$tools" "$work/$name" "$name"
        rm -rf "${work:?}/$name"
    done
fi

# Check names and executable bits on the tree we would push, using the
# same inventory as probes verify. Keep the build out of the private index.
"$lyr" build .x/languages/languages.lyr --out "$work/languages"

# A private index includes unstaged edits, additions and deletions without
# altering the user's index. Never mix native tools with the host boot.
(
    export GIT_INDEX_FILE=$work/index
    objects=$(git rev-parse --path-format=absolute --git-path objects)
    mkdir "$work/objects"
    export GIT_OBJECT_DIRECTORY=$work/objects
    export GIT_ALTERNATE_OBJECT_DIRECTORIES=$objects
    git read-tree HEAD
    git add -A -- .
    tree=$(git write-tree)
    git ls-tree -rlz "$tree" | "$work/languages"
    # pages.lyr uses git ls-files. Include new pages and omit deleted ones.
    if selected page_examples; then task page_examples; fi
    if "$linux"; then git archive --prefix=tree/ "$tree" > "$work/tree.tar"; fi
)
if [[ -n $experiments ]]; then
    run=("$lyr" exec --native tests/experiments/run/main.lyr)
    if [[ $experiments != all ]]; then
        read -r -a names <<< "$experiments"
        run+=(-- "${names[@]}")
    fi
    "${run[@]}"
fi
if ! "$linux"; then exit 0; fi
if selected keys; then
    git archive --prefix=base/ "$base" > "$work/base.tar"
fi
repo=$PWD
cd "$work"
if [[ $host == Linux-x86_64 ]]; then
    tar xf tree.tar
    bash tree/.x/ci/precheck_linux.sh "$suites"
elif [[ $(docker info --format '{{.Architecture}}' 2>/dev/null || :) == x86_64 ]]; then
    image=$(docker build -q --platform linux/amd64 --target tools - \
        < "$repo/.x/ci/precheck.Dockerfile")
    tar --no-xattrs -cf - plan ./*.tar | docker run --rm -i --platform linux/amd64 \
        --network none "$image" bash -ec '
            tar xf -
            tar xf tree.tar
            bash tree/.x/ci/precheck_linux.sh "$1"
        ' bash "$suites"
else
    if [[ -x /opt/homebrew/bin/qemu-system-x86_64 ]]; then
        export PATH=$PATH:/opt/homebrew/bin
    fi
    if ! command -v qemu-system-x86_64 >/dev/null; then
        echo 'precheck needs qemu-system-x86_64 or an x86-64 Docker engine.' >&2
        exit 1
    fi
    bash "$repo/.x/ci/precheck_vm.sh" "$repo" "$suites"
fi
