#!/usr/bin/env bash
# Exercise the compiled selector with paths alone. No worktree changes and
# no Linux tools are needed. Pass the executable built by precheck.sh.
set -euo pipefail
test_dialects() (
    scratch=$(mktemp -d "$PWD/.work/precheck-dialects.XXXXXXXX")
    trap 'rm -rf "$scratch"' EXIT
    "$(cat .work/boot-path)" build .x/ci/dialects.lyr --out "$scratch/check"
    mkdir "$scratch/tree"
    cd "$scratch/tree"
    unset GIT_DIR GIT_WORK_TREE GIT_INDEX_FILE
    if GIT_CEILING_DIRECTORIES="$scratch" ../check 2> report; then
        echo 'Accepted a failed Git search' >&2
        exit 1
    fi
    git init -q
    mkdir -p .github/workflows tests/compiler/darwin
    ln -s compiler/darwin tests/next
    option=--dialect
    printf '%s %s\n' "$option" full > .github/workflows/check.yml
    printf '%s %s\n' "$option" s0 "$option" fuller > guide.md
    git add .github tests guide.md
    ../check

    rm tests/next
    ln -s compiler tests/next
    if ../check 2> report; then
        echo 'Accepted a different target for the Mac workflow link' >&2
        exit 1
    fi
    grep -Fq 'tests/next:1:' report

    printf '%s %s\n%s\t%s\n' "$option" full "$option" full >> guide.md
    rm tests/next
    for path in tests/next tests/full lyren/std/src; do
        mkdir -p "$path"
        touch "$path/case.lyr"
    done
    git add tests lyren
    if ../check 2> report; then
        echo 'Accepted redundant dialect options or directories' >&2
        exit 1
    fi
    for where in guide.md:3 guide.md:4 {tests/next,tests/full,lyren/std/src}/case.lyr:1; do
        grep -Fq "$where:" report || { cat report >&2; exit 1; }
    done
)

test_lint_changes() (
    # shellcheck source=.x/ci/precheck.sh
    source .x/ci/precheck.sh
    lint=$(dirname "$(cat .work/boot-path)")/workspace-tools/lint
    scratch=$(mktemp -d "$PWD/.work/precheck-lint.XXXXXXXX")
    trap 'rm -rf "$scratch"' EXIT
    cd "$scratch"
    mkdir -p lyren/std/iter tests/compiler/tooling
    echo 'let x := ((((0))))' > bad
    echo 'let x := 0' > lyren/good.lyr
    cp bad tests/compiler/invalid.lyr
    ln -s bad link.lyr
    printf '%s\0' lyren/good.lyr tests/compiler/invalid.lyr link.lyr gone.lyr |
        lint_changes "$lint" diagnostics
    if printf '%s\0' lyren/good.lyr | lint_changes false diagnostics 2> report; then
        echo 'Ignored a lint process failure' >&2
        exit 1
    fi
    grep -Fxq lyren/good.lyr report
    for path in lyren/std/iter/sum_ops.lyr 'tests/top level.lyr' .config.lyr \
        tests/compiler/tooling/tree.lyr; do
        cp bad "$path"
        if printf '%s\0' "$path" | lint_changes "$lint" diagnostics 2> report; then
            echo "Missed a lint finding in $path" >&2
            exit 1
        fi
        grep -Fxq "$path" report
        grep -Fxq 'L1@1:13' report
    done
)

test_coda_texts() (
    # shellcheck source=.x/ci/precheck.sh
    source .x/ci/precheck.sh
    work=$(mktemp -d "$PWD/.work/precheck-text.XXXXXXXX")
    trap 'rm -r "$work"' EXIT
    tools=$(dirname "$(cat .work/boot-path)")
    sdk=$(xcrun --sdk macosx --show-sdk-path)
    graph=$PWD/.work/dev/coda+graph
    module='tests/compiler/coda/graph/modules/a module.coda'
    example=coda/examples/nested/example.coda
    cd "$work"
    mkdir -p "$(dirname "$module")" "$(dirname "$example")"
    cat > "$module" <<'MODULE'
coda 2 {
  export @word
  @word() → i32 {
  ^0:
    ← -2147483644:i32
  }
}
MODULE
    cp "$module" "$example"
    ln -s "$work/$module" coda/examples/link.coda
    dry=true
    printf '%s\0' "$module" "$example" > paths
    check_coda_texts "$graph" < paths > expected
    [[ $(wc -l < expected) -eq 2 && ! -e coda_asm ]]
    dry=false
    echo 'bad' > unrelated.coda
    printf '%s\0' coda/examples/{gone,link}.coda unrelated.coda > skipped
    check_coda_texts "$graph" < skipped > log
    [[ ! -s log && ! -e coda_asm ]]
    check_coda_texts "$graph" < paths > log
    diff -u expected log
    sed 's/-2147483644/0x80000004/' "$module" > "$example"
    if check_coda_texts "$graph" < paths > log; then
        echo 'Missed a noncanonical i32 literal' >&2
        exit 1
    fi
    grep -Fq '0x80000004:i32' log
    grep -Fq -- '-2147483644:i32' log
    echo 'coda 2 {' > "$module"
    if check_coda_texts "$graph" < paths > log 2> report; then
        echo 'Ignored an assembly failure' >&2
        exit 1
    fi
    grep -Fxq 'T3@9' report
)

test_wasm_tests() (
    # shellcheck source=.x/ci/precheck.sh
    source .x/ci/precheck.sh
    # Only command lookup is needed. The Node stub prints its input files.
    hash -p /usr/bin/true tsc
    node() {
        if [[ $1 == -e ]]; then "$supports_jspi"; return; fi
        [[ $LYREN == /boot/lyr && $1 == --test && $2 == --test-concurrency=1 ]] ||
            return 1
        printf '%s\n' "${@:3}"
    }
    supports_jspi=true
    expected=$(printf '%s\n' tests/compiler/wasm/{command,core,poll}/*.test.mjs \
        tests/compiler/wasm/poll/types.mjs)
    actual=$(wasm_tests /boot/lyr command core poll)
    diff -u <(echo "$expected") <(echo "$actual")
    hash -r
    supports_jspi=false
    partial=$(PATH='' wasm_tests /boot/lyr core poll 2>&1)
    for name in compat jspi plans; do
        grep -Fq "skipped tests/compiler/wasm/poll/$name.test.mjs" <<< "$partial"
    done
    grep -Fxq tests/compiler/wasm/poll/binary.test.mjs <<< "$partial"
    grep -Fq 'skipped tests/compiler/wasm/poll/types.mjs' <<< "$partial"
    grep -Fq 'skipped tests/compiler/wasm/core/js.test.mjs' <<< "$partial"
    grep -Fxq tests/compiler/wasm/core/abi.test.mjs <<< "$partial"
    unset -f node
    missing=$(PATH='' wasm_tests /boot/lyr command 2>&1)
    grep -Fq 'skipped Wasm command (Node.js unavailable)' <<< "$missing"
)

test_root_workspace() (
    # shellcheck source=.x/ci/precheck.sh
    source .x/ci/precheck.sh
    work=$(mktemp -d "$PWD/.work/precheck-tasks.XXXXXXXX")
    trap 'rm -r "$work"' EXIT
    lyr=$(cat .work/boot-path)
    data=tests/compiler/workspace/data
    check_root_workspace "$data"
    cp "$data"/{root_members,root_tasks,check,precheck}.txt "$work"
    for name in root_members root_tasks check precheck; do
        sed '1d' "$data/$name.txt" > "$work/$name.txt"
        if check_root_workspace "$work" > "$work/report"; then
            echo "Missed a changed $name listing" >&2
            exit 1
        fi
        grep -Fq "$work/$name.txt" "$work/report"
        cp "$data/$name.txt" "$work"
    done
)

# Replay the Linux size check on a Mac without executing the sample images.
test_tool_sizes() (
    sizes_dir=$(mktemp -d "$PWD/.work/precheck-sizes.XXXXXXXX")
    trap 'rm -r "$sizes_dir"' EXIT
    cp .x/ci/.config.lyr .x/tool_sizes.lyr "$sizes_dir/"
    driver=$(cat .work/boot-path)
    cd "$sizes_dir"
    "$driver" build --frame-room 256 tool_sizes.lyr --out tool_sizes
    mkdir tools
    awk -F'"' '/^ *\("[a-z0-9_-]+", [0-9]+\),$/ {
        split($3, n, " ")
        printf "4\t%d\t%s\n", n[2] * 1024, $2
    }' tool_sizes.lyr > expected
    test -s expected
    while read -r _ _ name; do printf '\177ELF' > "tools/$name"; done < expected
    echo metadata > tools/driver.id
    chmod +x tools/driver.id
    ./tool_sizes tools
    cmp expected tools.sizes.tsv
    printf '\177ELF' > tools/aaa
    status=0
    ./tool_sizes tools 2> error || status=$?
    [[ $status == 1 ]]
    first=$(head -1 expected | cut -f3)
    echo "The package goes on with \"aaa\" and .x/tool_sizes.lyr with \"$first\"." > wanted
    cmp wanted error
    cmp expected tools.sizes.tsv
)

test_corpora() (
    # shellcheck source=.x/ci/precheck.sh
    source .x/ci/precheck.sh
    work=$(mktemp -d "$PWD/.work/precheck-corpus.XXXXXXXX")
    trap 'rm -r "$work"' EXIT
    tools=$(dirname "$(cat .work/boot-path)")
    host=Darwin-arm64
    sdk=$(xcrun --sdk macosx --show-sdk-path)
    example=tests/compiler/guards/cases/copy.lyr
    printf '%s\0' tests/compiler/guards/README.md tests/compiler/guards/missing.lyr \
        tests/compiler/soundness/changed.lyr "$example" > "$work/paths"
    dry=true
    check_corpora > "$work/plan"
    [[ $(cat "$work/plan") == "precheck: Darwin suite 70 $example" ]]
    [[ ! -e $work/part ]]
    dry=false
    check_corpora > "$work/log"
    cmp "$work/plan" "$work/log"
    grep -q '^value ' "$work/part/out"
    # The same evaluation must fail the comparison if generation stops.
    cat > "$work/soundness-generate" <<'REFUSE'
#!/bin/bash
printf 'unsupported recursion@0\n'
exit 1
REFUSE
    if "$work/compare" "$work/part/" "$example"; then
        echo 'Missed an evaluator-only program' >&2
        exit 1
    fi
    grep -Fq 'natively: unsupported recursion@0' "$work/part/why"
)

test_units() (
    # shellcheck source=.x/ci/precheck.sh
    source .x/ci/precheck.sh
    work=$(mktemp -d "$PWD/.work/precheck-join.XXXXXXXX")
    trap 'rm -r "$work"' EXIT
    dry=true
    echo lyren/cli/joined.lyr > "$work/changed"
    check_units > "$work/log"
    [[ $(grep -c '^precheck: bind ' "$work/log") == 3 ]]
    echo lyren/cli/import_lines.lyr > "$work/changed"
    [[ $(check_units) == 'precheck: bind lyren/playground/imports.files' ]]
    echo tests/compiler/suites.lyr > "$work/changed"
    [[ $(check_units) == 'precheck: bind tests/compiler/runner.lyr' ]]
    echo lyren/cli/project.lyr > "$work/changed"
    [[ -z $(check_units) ]]
    tools=$(dirname "$(cat .work/boot-path)")
    [[ -z $(check_lsp_names) ]]
    [[ -z $(check_wasi_workspace) ]]
    for file in .config.lyr .gitignore .x/{wasi_tasks,wasi_tests}.lyr \
                .x/ci/{dialects.lyr,wasi.files}; do
        echo "$file" > "$work/changed"
        [[ $(check_wasi_workspace) == 'precheck: WASI workspace lint' ]]
    done
    for file in lyren/elaborate/refused_owners.lyr lyren/lsp/reread.lyr \
                tests/compiler/lsp/{names.files,semantic.lyr}; do
        echo "$file" > "$work/changed"
        [[ $(check_lsp_names) == 'precheck: Darwin LSP names' ]]
    done
)

test_runners() (
    # shellcheck source=.x/ci/precheck.sh
    source .x/ci/precheck.sh
    work=$(mktemp -d "$PWD/.work/precheck-runners.XXXXXXXX")
    trap 'rm -r "$work"' EXIT
    dry=true
    printf '%s\n' tests/compiler/evidence/{rows,erasure}.lyr > "$work/changed"
    check_runners > "$work/log"
    [[ $(cat "$work/log") == 'precheck: bind native suite 35' ]]
    grep -q '^35 --used .*tests/compiler/evidence/rows.lyr' "$work/selected"
    echo tests/dependent/usage.lyr > "$work/changed"
    [[ -z $(check_runners) ]]
)

if [[ $1 == --darwin ]]; then
    test_units
    test_corpora
    test_root_workspace
    test_tool_sizes
    test_coda_texts
    test_lint_changes
    test_dialects
    test_wasm_tests
    # Exercise the public command without building a guest or running CLI
    # suites. Explicit tasks make this work on a clean tree as well.
    tasks=(cli_tests library_tests page_examples page_examples derivatives derivatives)
    host=$(./x precheck --dry-run "${tasks[@]}")
    both=$(./x precheck --dry-run --linux "${tasks[@]}")
    [[ $(grep -Fxc 'precheck: page_examples' <<< "$host") == 1 ]]
    [[ $(grep -Fxc 'precheck: derivatives' <<< "$host") == 1 ]]
    grep -Fx 'precheck: skipped Linux (requires --linux) cli_tests' <<< "$host"
    grep -Fx 'precheck: Linux cli_tests' <<< "$both"
    grep -E '^precheck: Darwin replay .*cli_builds .*cli_library' <<< "$host"
    for task in lint_dialects lint_code_width lint_file_order; do
        grep -q "^${task}[[:space:]]" <<< "$host"
    done
    skipped='skipped Linux (requires --linux)'
    [[ ${host//"$skipped"/Linux} == "$both" ]]
    exit 0
fi
choose=$1
test_runners

expect() {
    local path=$1 plan token
    shift
    plan=$("$choose" "$path" | tr ' ' '\n')
    for token in "$@"; do
        if ! grep -Fqx -- "$token" <<< "$plan"; then
            echo "Missing $token for $path in precheck plan: $plan" >&2
            exit 1
        fi
    done
}

expect coda/graph/places.lyr 7 51 52 55 69 72 75 84 86 87 93 95 97 keys \
    cli_tests library_tests binaries sizes
expect coda/examples/sum.coda 86
expect tests/compiler/coda/graph/modules/offset_add.coda 86
expect tests/compiler/coda/graph/modules/float_order.coda 55 86
expect tests/compiler/coda/machine/runs.txt 55
expect lyren/compiler/dependent/kernel.lyr 20 35 37 46 92 96 page_examples
expect lyren/elaborate/check.files 39 43 45 47 49 67
expect lyren/generate/generate.files 39 72 75 93 97 sizes
expect tests/compiler/coda/next/paced.lyr 97 keys
batch=$("$choose" lyren/cli/main.lyr coda/graph/dis_places.lyr coda/README.md)
[[ $(grep -cx 97 <<< "$batch") == 1 ]]
if grep -Eq '^(74|94)$' <<< "$batch"; then
    echo "Unexpected processor or long replay in native plan: $batch" >&2
    exit 1
fi
expect lyren/std/time/time.lyr 53 binaries sizes page_examples
[[ $("$choose" lyren/std/time.md) == page_examples ]]
[[ $("$choose" lyren/std/proof/tla/README.md) == page_examples ]]
expect .x/ci/pages.lyr page_examples
for path in tests/compiler/coda/grad/{replay.lyr,values.txt,programs/loss.lyr}; do
    [[ $("$choose" "$path") == derivatives ]]
done
expect lyren/.x/tests/types/matches/families.lyr progress
expect lyren/.x/runner/shards.txt progress
expect lyren/.x/runner/shards_2.txt progress
expect lyren/.x/runner/cases.lyr progress
expect .x/progress/main.lyr progress
expect .x/ci/reference.lyr reference_audit
expect tests/dependent/reference/lean-toolchain reference_audit
expect tests/dependent/reference/rules.lean reference_audit
expect tests/dependent/reference/audit.lean reference_audit
expect .x/ci/theorems.lyr theorem_audit
expect lyren/.x/spec/theorems.json theorem_audit
expect tests/dependent/theorems/octets.lyr theorem_audit
expect tests/dependent/theorems/cases.lyr theorem_audit
expect lyren/std/proof/numbers.lyr theorem_audit
expect lyren/compiler/dependent/kernel.lyr theorem_audit
expect .x/ci/derivatives.lyr derivatives
expect coda/grad/derive.lyr derivatives
expect coda/graph/state.lyr derivatives experiment=4072 keys
expect lyren/cli/gradient.lyr derivatives
expect lyren/coda/gradients.lyr derivatives
expect lyren/elaborate/gradient_rules.lyr derivatives
expect lyren/build/workspace.lyr 9 32 cli_tests library_tests
expect tests/compiler/workspace/data/root_members.txt 9
expect tests/compiler/workspace/data/root_tasks.txt 9
runtime=lyren/test/test_runtime.lyr
expect "$runtime" 7 9 32 57 72 keys cli_tests library_tests binaries sizes
if "$choose" "$runtime" | tr ' ' '\n' | grep -Fx all; then
    echo "The test runtime selected every suite" >&2
    exit 1
fi
expect tests/compiler/placement/readings.jsonl 41 keys
expect tests/compiler/places/replay.lyr 72
expect lyren/elaborate/arena.lyr 72
expect tests/compiler/tooling/layout.lyr 7
expect tests/compiler/clauses/dispatch.lyr 57 65 70
expect tests/compiler/clauses/reject/argument.lyr 7 57 65 70 keys
expect tests/compiler/guards/cases/bindings_past.lyr 38 70
expect tests/example-suite.lyr 7 57
expect tests/lanes/broken.lyr 57 cli_tests
roots=$(sed -n '/^let .* roots : /,/^]/s/^  "\([^"]*\)",$/\1/p' \
    tests/compiler/soundness/corpora.lyr)
[[ -n $roots ]]
while IFS= read -r root; do
    expect "$root/example.lyr" 70
done <<< "$roots"
expect lyren/compiler/dependent/goals_main.lyr experiment=8200 20
for input in prepare.lyr log.jsonl.xz tasks/01_plus_succ/laws.lyr; do
    [[ $("$choose" "tests/experiments/goals/$input") == experiment=8200 ]]
done
[[ $("$choose" tests/experiments/run/main.lyr) == experiment=all ]]
expect tests/experiments/window/model.lyr experiment=4072 keys
expect tests/experiments/window/driver/main.lyr experiment=4072 keys
expect tests/experiments/paired.lyr 73 75
expect tests/experiments/run/laws.lyr experiment=4073 experiment=4076 experiment=4078
expect lyren/std/proof/numbers.lyr experiment=4076 sizes
expect coda/graph/dis_places.lyr experiment=4072 keys
for report in tests/experiments/reports/[0-9]*.txt; do
    name=${report##*/}
    [[ $("$choose" "$report") == "experiment=${name%.txt}" ]]
done
expect .config.lyr darwin sizes binaries 0 7 45 60 71 97 keys page_examples
if "$choose" .config.lyr | tr ' ' '\n' | grep -Ex 'all|61|74|94'; then
    echo "Unexpected suite in the shared toolchain plan" >&2
    exit 1
fi
expect tests/compiler/darwin/autograd/accelerate.lyr darwin 70
expect tests/compiler/darwin/linalg/metal.lyr darwin 70
expect tests/compiler/wasm/commands/hello.lyr cli_tests library_tests 70 wasm_command
expect tests/compiler/wasm/world/add.wit cli_tests library_tests
expect tests/compiler/wasm/command/given.lyr wasm_command keys
expect tests/compiler/placement/values/turn_loop.out wasm_poll 41
expect tests/compiler/program/rw_tasks.lyr wasm_poll
expect tests/stdlib/host/spoiled.lyr wasm_poll cli_tests 70
expect lyren/compiler/backends/wasm/main.lyr wasm_command wasm_core wasm_poll
expect lyren/build/web/poll.js wasm_poll wasm_core
expect lyren/.x/tests/abi/web/hosts.lyr wasm_poll 70
expect lyren/.x/runner/adapters.lyr wasm_poll 70
expect lyren/.x/tests/abi/boundaries/signatures.lyr wasm_poll 70
expect lyren/elaborate/layouts.lyr wasm_poll
expect coda/component/world.lyr wasm_poll
[[ $("$choose" tests/compiler/wasm/poll/binary.lyr) == wasm_poll ]]
[[ $("$choose" tests/compiler/wasm/plans/core.lyr) == wasm_poll ]]
[[ $("$choose" tests/compiler/wasm/command/host.test.mjs) == wasm_command ]]
[[ $("$choose" tests/compiler/wasm/core/js.test.mjs) == wasm_core ]]
expect tests/compiler/darwin/loaded.lyr darwin keys
expect .x/tool_sizes.lyr sizes
expect .x/ci/wasm_sizes.lyr wasm_sizes
expect tests/compiler/wasm/sizes.tsv wasm_sizes
expect tests/compiler/wasm/commands/gunzip.lyr wasm_sizes wasm_command
expect .x/bench/awfy/bounce.lyr wasm_sizes
expect lyren/examples/realworld/physics/flat.wit wasm_sizes
expect lyren/std/compress/huffman.lyr wasm_sizes sizes
expect lyren/generate/generate.files wasm_sizes
expect .config.lyr wasm_sizes
expect x.sh launcher progress
expect .x/display/launcher/tasks.lyr launcher
[[ $("$choose" .x/languages/languages.lyr) == 7 ]]
# A driver change needs its own offline modes. A shared batch retains both plans.
for path in .x/wasi_tests.lyr .x/ci/wasi.files; do
    [[ $("$choose" "$path") == '7 wasi_offline' ]]
done
for path in .x/wasi_tasks.lyr .x/ci/dialects.lyr; do
    [[ $("$choose" "$path") == 7 ]]
done
batch=$("$choose" .x/wasi_tests.lyr .x/ci/cli.files)
grep -Fxq '7 wasi_offline' <<< "$batch"
grep -Fxq 'cli_tests library_tests 7' <<< "$batch"
expect .x/ci/cli.files cli_tests library_tests
expect coda/README.md keys
expect $'lyren/std/name with\na break.lyr' 53

docs=$("$choose" README.md .github/CONTRIBUTING.md coda/graph/README.md \
    tests/compiler/coda/grad/README.md \
    tests/compiler/wasm/poll/README.md .x/bench/awfy/README.md \
    tests/experiments/goals/README.md tests/compiler/guards/README.md)
[[ -z $docs ]]
