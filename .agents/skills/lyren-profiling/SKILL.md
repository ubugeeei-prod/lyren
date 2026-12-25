---
name: lyren-profiling
description: Use to profile a native Lyren process such as the seed, c0, bind, link, a trimmed filter or lyren with hyperfine, valgrind, cachegrind or massif, or to compare those costs between revisions.
---

# Profile native processes

Start at the repository root. Follow [project instructions](../../../AGENTS.md)
and the measurement rules in [performance](../lyren-performance/SKILL.md).

This workflow measures whole processes from outside. It does not count C0
instructions or tokens of a unit. Those are build limits, checked by the
[resource guards](../../../.x/resources.lyr).

## Know what can be attributed

A tool that the seed lowers, such as c0, bind, link or a trimmed filter,
is a static x86-64 ELF with no sections and no symbols. Code moves between
blocks with `jmp *%rax`, never `call` or `ret`, so callgrind charges the
whole run to the entry point 0x400120. Every B0 record still owns one
64-byte slot from 0x400140, and a fused span owns that many slots, so
an address gives its record. [Attribute](#attribute-a-seed-lowered-tool)
the cost to B0 functions that way. The [compact
programs](../../../lyren/compiler/backends/native/README.md#compact-linux-programs)
of a boot and what `link` builds, such as lyren or the corpus runner, have no
such slots. Report them per process.

To see which functions of the compiler do the work, count their entries.
`lyren test --profile //bootstrap:spec` compiles a small program, and
`lyren profile` with the joined [C0 sources](../../../lyren/bootstrap/c0/core/)
as FILE and as input compiles C0 itself. Both numbers are exact and do not
depend on the host.

The seed itself is an ordinary ELF built with `-s`. [Rebuild it with
symbols](#profile-the-seed) to see its functions.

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
"$work/c0" < lyren/build/native/bind_input.lyr | "$seed" > "$work/trim"
# The seed refuses the wide compiler, which asks for 5 MiB of memory.
cat "$n"/{linux_x64,lower_entry}.lyr | "$work/c0" | "$seed" > "$work/lower"
chmod 700 "$work/lower"
c=lyren/bootstrap/c0/core
sed '/^[[:space:]]*\/\//d' "$c"/{layout_wide,lexer,modules,image,signatures,expressions,variants,emit,clauses}.lyr \
  "$c/b0_entry.lyr" | "$work/c0" > "$in/c0_wide.b0"
"$work/lower" < "$in/c0_wide.b0" > "$work/c0_wide"
chmod 700 "$work/trim" "$work/c0_wide"
cat "$e/memory.lyr" "$s/arena.lyr" \
  "$e"/{tree,arena,words,print,types,families,nodes,masks,marks,unify}.lyr \
  "$e"/{numerals,candidates,literals,scope,flow,loan_types,loans,uses}.lyr \
  "$e"/{usages,parts,passing,stores,payloads,ownership,effects}.lyr \
  "$e"/{expressions,operators,exact,bits,division,lanes,conversions}.lyr \
  "$e"/{arrays,slices,guards,forms,calls,limits,kinds,polymorphic}.lyr \
  "$e"/{patterns,arguments,binders,declarations,records,sums,variants}.lyr \
  "$e"/{results,products,futures,tasks,atomics,vectors,regions,storage}.lyr \
  "$e"/{writes,arenas,owners,raises,constants,indices,host,main}.lyr > "$in/check.lyr"
"$work/trim" < "$in/check.lyr" > "$in/check-trimmed.lyr"
"$work/c0_wide" < "$in/check-trimmed.lyr" > "$in/check.b0"
"$work/lower" < "$in/check.b0" > "$work/check"
cat "$s"/{arena,tokens,lexer,names,blocks,kinds,expressions}.lyr \
  "$s"/{groups,clauses,integers}.lyr \
  "$e"/{modules,link,columns,arms,stages,parse}.lyr |
  "$work/trim" | "$work/c0" > "$in/parse.b0"
"$seed" < "$in/parse.b0" > "$work/parse"
chmod 700 "$work/check" "$work/parse"
(printf I; cat tests/compiler/defaults/cases/identity.lyr) > "$in/parse-request"
"$work/parse" < "$in/parse-request" > "$in/image"
(printf C; cat "$in/image") > "$in/check-request"
bash .x/join.sh "$n"/{process,host_process}.lyr lyren/build/native/host.lyr \
  lyren/lsp/{common,json}.lyr tests/corpus/compiler.lyr > "$in/adapter.lyr"
"$work/bind" < "$in/adapter.lyr" > "$in/adapter.lrp"
```

The files of the checker are those of `next_checker` in
[workspace.lyr](../../../.x/workspace.lyr). If the wide compiler reports E19,
this copy of the list misses a new one. The checker has about 83,000
[instructions](../../../lyren/bootstrap/b0/README.md#length), more than the
65,536 that the seed takes, so `$work/lower` lowers it.

On Apple silicon run the commands above under QEMU and switch to Rosetta
for the profile below.

```bash
printf 'label\tbytes\texit\tdigest\tIr\tpeak_KiB\trss_KiB\twall_ms\n'
profile trim "$work/trim" "$in/check.lyr"
profile c0_wide "$work/c0_wide" "$in/check-trimmed.lyr"
profile lower "$work/lower" "$in/check.b0"
profile seed "$seed" "$in/parse.b0"
profile parse "$work/parse" "$in/parse-request"
profile check "$work/check" "$in/check-request"
profile bind "$work/bind" "$in/adapter.lyr"
profile link "$work/link" "$in/adapter.lrp"
```

Check the digests first. The `lower` output must equal `$work/check`, that of
`seed` must equal `$work/parse`, and the digests of unchanged inputs must
match between revisions.

## Attribute a seed-lowered tool

Run callgrind with `--dump-instr=yes` and pass the B0 image the tool was
lowered from, such as `$in/c0_wide.b0` for c0_wide. This
needs GNU od and prints self Ir per B0 function, named by the record of
its first instruction. Function starts are the entry jump and the Call
targets.

```bash
attribute() {
  local image=$1 profile=$2
  od -An -v -tu1 -w5 -j4 "$image" |
    awk 'NR == 1 || $1 == 14 {print $2 + 256 * $3 + 65536 * $4 + 16777216 * $5}' |
    sort -nu > "$profile.starts"
  awk 'function hex(s,  i, v) {
      for (i = 3; i <= length(s); i++)
        v = v * 16 + index("0123456789abcdef", substr(s, i, 1)) - 1
      return v
    }
    /^calls=/ {skip = 1; next}
    /^(0x[0-9a-f]+|[+-][0-9]+|\*) / {
      if ($1 ~ /^0x/) pos = hex($1); else if ($1 != "*") pos += $1
      if (skip) {skip = 0; next}
      if (pos >= 4194624) cost[int((pos - 4194624) / 64)] += $3
    }
    END {for (r in cost) print r, cost[r]}' "$profile" | sort -n |
    awk -v starts="$profile.starts" '
      BEGIN {while ((getline s < starts) > 0) list[n++] = s; k = 0}
      {while (k + 1 < n && list[k + 1] <= $1) k++; sum[list[k]] += $2; total += $2}
      END {for (f in sum) printf "%d\t%d\t%.1f%%\n", f, sum[f], 100 * sum[f] / total}' |
    sort -t "$(printf '\t')" -k2,2nr
}
valgrind --tool=callgrind --dump-instr=yes --callgrind-out-file="$PROFILE_DIR/c0.cl" \
  "$work/c0_wide" < "$in/check-trimmed.lyr" > /dev/null
attribute "$in/c0_wide.b0" "$PROFILE_DIR/c0.cl" | head
```

The rows add up to the cachegrind total except a few prologue
instructions. To read a hot function, list its records. C0 does not emit
functions in declaration order, so identify them by their bodies.

```bash
od -An -v -tu1 -w5 -j4 "$in/c0_wide.b0" |
  awk -v from=4 -v to=65 'NR - 1 >= from && NR - 1 < to {
    print NR - 1, $1, $2 + 256 * $3 + 65536 * $4 + 16777216 * $5}'
```

Opcodes are listed in the [B0 draft](../../../lyren/bootstrap/b0/README.md).

## Profile the seed

Follow the [Linux x86-64 build](../../../lyren/bootstrap/b0/mlir/README.md#linux-x86-64)
with LLVM 17, for example the Debian packages mlir-17-tools, clang-17 and
lld-17. Drop `-s` from the ld.lld command and write `$sym/linux0.sym`
in a scratch directory `$sym`. Check that the backend
image matches the fixture. Another clang does not reproduce the pinned
bytes, so check that the rebuilt seed writes the same ELF as the pinned
one for your input and that its Ir stays close. Generated functions are
named `f` followed by the record of their first instruction. The
runtime operations are always inlined into them. To see the cost of an
operation, rebuild without `alwaysinline` in runtime.mlir.

```bash
valgrind --tool=callgrind --callgrind-out-file="$PROFILE_DIR/seed.cl" \
  "$sym/linux0.sym" < "$in/parse.b0" > "$PROFILE_DIR/seed.elf"
cmp "$PROFILE_DIR/seed.elf" "$work/parse"
callgrind_annotate "$PROFILE_DIR/seed.cl" | head -30
callgrind_annotate --inclusive=yes "$PROFILE_DIR/seed.cl" | head -30
```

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
