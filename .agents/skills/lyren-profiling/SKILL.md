---
name: lyren-profiling
description: Use to profile a native Lyren process such as the seed, c0, bind, link, a trimmed filter or lr with hyperfine, valgrind, cachegrind or massif, or to compare those costs between revisions.
---

# Profile native processes

Start at the repository root. Follow [project instructions](../../../AGENTS.md)
and the measurement rules in [performance](../lyren-performance/SKILL.md).

This workflow measures whole processes from outside. It does not count C0
instructions or tokens of a unit. Those are build limits, checked by the
[resource guards](../../../.x/resources.lr).

## Know what can be attributed

The seed emits a static x86-64 ELF with no sections and no symbols. Code
moves between blocks with `jmp *%rax`, never `call` or `ret`, and the
entry point is 0x400120. Callgrind therefore charges every instruction to
that one address. Report costs per process and per input, not per
function, until the seed can emit an address map.

| Metric | Tool | Use |
| --- | --- | --- |
| Retired instructions (Ir) | `valgrind --tool=cachegrind --cache-sim=no` | Exact and repeatable. The primary number for a regression. |
| Peak mapped memory | `valgrind --tool=massif --pages-as-heap=yes` | The arena and stack are pages, not malloc calls. |
| Peak RSS | GNU `time -f %M` | Needs a direct run. |
| Wall time | `hyperfine -N` | Only on Linux x86-64 hardware. |
| Cache misses | `cachegrind --cache-sim=yes` | A simulated cache. Label it as a model. |

## Prepare the host

On Linux x86-64 install valgrind, hyperfine, GNU time and jq, for example
with `sudo apt-get install -y valgrind hyperfine time jq`.

On Apple silicon use the x86-64 Linux container from the
[workspace workflow](../lyren-workspace/SKILL.md). Build the tools there with
the usual emulation, then profile under Rosetta. Valgrind crashes at
startup under QEMU user mode. Under Rosetta the seed itself crashes when
run directly but runs correctly inside valgrind, so its RSS and wall time
are NA. Wall times under either emulator are not comparable with CI. Ir
counts under the same valgrind version are expected to match Linux
hardware, but confirm one row there before comparing across hosts.

## Measure one process

Build `$work/c0`, `$work/bind` and `$work/link` as in the
[corpus runner](../../../tests/corpus/README.md#native-conformance-runner).
Source this function in Bash. It keeps raw files under
`$PROFILE_DIR/LABEL` and prints one tab-separated row.

```bash
profile() {
  local label=$1 exe=$2 input=$3 d="$PROFILE_DIR/$1"
  mkdir -p "$d"
  local status digest ir peak rss=NA wall=NA
  valgrind --tool=cachegrind --cache-sim=no --cachegrind-out-file="$d/cachegrind.out" \
    "$exe" < "$input" > "$d/output" 2> "$d/cachegrind.log"
  status=$?
  grep -q '^summary:' "$d/cachegrind.out" 2> /dev/null ||
    { echo "$label: no cachegrind summary, see $d/cachegrind.log" >&2; return 1; }
  digest=$(sha256sum < "$d/output" | cut -c1-16)
  ir=$(awk '/^summary:/ {print $2}' "$d/cachegrind.out")
  valgrind --tool=massif --pages-as-heap=yes --massif-out-file="$d/massif.out" \
    "$exe" < "$input" > /dev/null 2> "$d/massif.log"
  peak=$(awk -F= '/^mem_heap_B=/ {if ($2 > m) m = $2} END {print int(m / 1024)}' \
    "$d/massif.out")
  "$exe" < "$input" > "$d/direct" 2> /dev/null
  if [ $? = "$status" ] && cmp -s "$d/output" "$d/direct"; then
    rss=$(/usr/bin/time -q -f %M "$exe" < "$input" 2>&1 > /dev/null | tail -n1)
    if [ "${PROFILE_WALL:-0}" = 1 ]; then
      hyperfine -N -i --warmup 1 --runs "${PROFILE_RUNS:-10}" --input "$input" \
        --output null --style none --export-json "$d/time.json" "$exe" > /dev/null 2>&1
      wall=$(jq -r '.results[0] | [.median, .min, .max]
        | map(. * 1000000 | round / 1000) | join("/")' "$d/time.json")
    fi
  fi
  printf '%s\t%s\t%s\t%s\t%s\t%s\t%s\t%s\n' "$label" "$(wc -c < "$input")" \
    "$status" "$digest" "$ir" "$peak" "$rss" "$wall"
}
```

The columns are label, input bytes, exit status, output digest, Ir, peak
mapped KiB, peak RSS KiB and wall milliseconds as median/min/max. The
valgrind run gives the reference output. RSS and wall time are measured
only when a direct run reproduces its exit status and bytes. A nonzero
exit is data, as for a rejected unit. Set `PROFILE_WALL=1` on Linux
hardware only.

## Profile the toolchain stages

This profiles the steps that build the [next checker](../../../lyren/elaborate/)
and one check through it. Keep `$PROFILE_DIR` outside tracked paths.

```bash
seed=lyren/bootstrap/b0/mlir/linux0.static s=lyren/syntax e=lyren/elaborate
n=lyren/compiler/backends/native in="$PROFILE_DIR/inputs"
mkdir -p "$in"
"$work/c0" < lyren/build/native/bind_input.lr | "$seed" > "$work/trim"
chmod 700 "$work/trim"
cat "$s/arena.lr" "$e"/{tree,arena,words,types,scope,ownership,effects}.lr \
  "$e"/{expressions,guards,declarations,print,report,records,main}.lr > "$in/check.lr"
"$work/trim" < "$in/check.lr" > "$in/check-trimmed.lr"
"$work/c0" < "$in/check-trimmed.lr" > "$in/check.b0"
"$seed" < "$in/check.b0" > "$work/check"
cat "$s"/{arena,lexer,expressions,groups,clauses}.lr "$e/parse.lr" |
  "$work/trim" | "$work/c0" | "$seed" > "$work/parse"
chmod 700 "$work/check" "$work/parse"
(printf I; cat tests/compiler/defaults/cases/identity.lr) > "$in/parse-request"
"$work/parse" < "$in/parse-request" > "$in/image"
(printf C; cat "$in/image") > "$in/check-request"
cat "$n"/{process,host_process}.lr lyren/build/native/host.lr \
  lyren/lsp/{common,json}.lr tests/corpus/compiler.lr > "$in/adapter.lr"
"$work/bind" < "$in/adapter.lr" > "$in/adapter.lrp"
```

On Apple silicon run the commands above under QEMU and switch to Rosetta
for the profile below.

```bash
printf 'label\tbytes\texit\tdigest\tIr\tpeak_KiB\trss_KiB\twall_ms\n'
profile trim "$work/trim" "$in/check.lr"
profile c0 "$work/c0" "$in/check-trimmed.lr"
profile seed "$seed" "$in/check.b0"
profile parse "$work/parse" "$in/parse-request"
profile check "$work/check" "$in/check-request"
profile bind "$work/bind" "$in/adapter.lr"
profile link "$work/link" "$in/adapter.lrp"
```

Check the digests first. The `seed` output must equal `$work/check`, and
the digests of unchanged inputs must match between revisions.

## Compare revisions

Use one `git worktree` and one `$work` per revision. Feed both the same
saved input files, not inputs regenerated by each revision, unless the
input is what changed. Report Ir and its delta for every row, with the
revision, host, valgrind version and input digest. Ir needs one run. Wall
time needs repeated paired runs on the same idle Linux machine, as in
[performance](../lyren-performance/SKILL.md). A change in digest is a
behavior change. Explain it before comparing cost.

Record the stage table in the handoff or the change that it justifies.
Do not record emulated wall time as a speed claim.
