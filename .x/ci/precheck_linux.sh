#!/usr/bin/env bash
# Run in a private directory containing the worktree and optionally the
# merge base. Preserve the first failed command, including pipeline failures.
set -euo pipefail
work=$PWD
suites=$1
seed=lyren/bootstrap/b0/native/linux0.static
selected() { grep -qx "$1" "$work/plan"; }

runner() {
    bash .x/first_stage.sh .
    bash .x/join.sh --used tests/compiler/runner.lyr | ./bind | ./link > replay
    chmod 700 replay
}

# Use the same input copies, lowering and tool identities as the PR job.
# The file of base keys is private to this comparison.
if selected keys; then
    tar xf base.tar
    (
        cd base
        runner
        bash .x/join.sh --used tests/compiler/base_keys.lyr |
            ./bind | ./link > base_keys
        chmod 700 base_keys
        mkdir "$work/out"
        ./replay "$seed" "$work/out" --only 0 1
        ./base_keys all "$work/out" "$work/passes"
    )
fi

cd tree
if grep -Eq '^(sizes|binaries|cli_tests|library_tests)$' "$work/plan"; then
    ./x boot --jobs 1
    lyr=$(cat .work/boot-path)
    if selected sizes; then
        awk '
            NF != 3 || $1 !~ /^[0-9]+$/ || $2 !~ /^[0-9]+$/ { bad = 1; print }
            $1 > $2 { print "Above the limit:", $0; bad = 1 }
            END { exit (!NR || bad) }
        ' "${lyr%/lyr}/workspace-tools.sizes.tsv"
    fi
    for name in cli_tests library_tests binaries; do
        if selected "$name"; then "$lyr" task "$name" --jobs 1; fi
    done
fi
if [[ -n $suites ]]; then
    runner
    mkdir "$work/run"
    touch "$work/passes"
    ./replay "$seed" "$work/run" --only "$suites" 1 --stop --results "$work/passes" --reuse
fi
