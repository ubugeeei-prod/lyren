# Synthetic invalidation probe

Run [the invalidation probe](scale.lyr) with one decimal size and LF on
standard input. It accepts 1000, 10000 or 100000, including leading zeros.
The workspace selects S0 for bootstrap tools. Run the probe from the root
with the Lyren reader.

```
printf '10000\n' | lyr exec --dialect full .x/bench/scale.lyr
```

Expected output

```
nodes=10000 unchanged=0 leaf=1 shared=10000
```

One invocation constructs a single directed acyclic graph in topological
order. Node zero has no dependencies. Node one reads zero. For each
remaining node i the two inputs are floor(i / 2) and floor((i - 1) / 3).
Both precede i. Every node reaches zero through its first input.

Each node stores two 16-bit indices and four bytes for local revision,
cached revision, cached value and a reference value. The program
uses two 32-bit words per vector element. The first stores the left
index in the low half and the right index in the high half. The second
stores the four bytes in the order above, starting at the low end.
Each node occupies eight bytes. The largest index stored in an edge is 49999.

The incremental pass reads each parent's second word once. A missing
parent contributes zero for both revision and payload. A cache update
preserves the local and reference bytes. The reference pass derives
its own indices from the node number and replaces only the high byte.
Each edit gets a globally increasing revision. A node reuses its cached
result exactly when the maximum revision across itself and its dependencies
is unchanged.

The program counts recomputed nodes during four successive passes.

| Field | Workload | Expected count |
| --- | --- | --- |
| nodes | Cold population | N |
| unchanged | No edit | 0 |
| leaf | Change the final node's local input | 1 |
| shared | Change the root's local input | N |

Every pass also rebuilds all payloads from the dependency formulas
without consulting the stored edges or cached revisions. The probe
fails on any payload or count disagreement before printing the summary.

At each size the [resource driver](../resources.lyr) checks the output
before measuring peak memory and checks it again with an empty cache.
Each memory sample and timed invocation starts in a fresh directory under
`.work`. That keeps compilation in the measurement, as in the S0 series.
The
[dashboard](../progress/README.md#performance) keeps the two series
separate by the Git blob ID of this probe.

To check the input boundaries from the root after boot, run in Bash.
Missing LF and any byte after LF must fail without a partial summary.

```bash
set -euo pipefail
lyr=$(cat .work/boot-path)
dir=$(mktemp -d .work/scale.XXXXXXXX)
for n in 1000 10000 100000; do
  printf 'nodes=%s unchanged=0 leaf=1 shared=%s\n' "$n" "$n" > "$dir/want"
  for input in "$n" "00$n"; do
    printf '%s\n' "$input" | "$lyr" exec --dialect full .x/bench/scale.lyr > "$dir/got"
    cmp "$dir/want" "$dir/got"
  done
done
for bad in '' '1000' '1000\nx' '1001\n' '1000\r\n' '1000\n\0' '1000000\n'; do
  status=0
  printf '%b' "$bad" | "$lyr" exec --dialect full .x/bench/scale.lyr \
    > "$dir/got" 2> "$dir/err" || status=$?
  test "$status" = 1
  test ! -s "$dir/got"
  printf 'lyr: The program stopped early.\n' | cmp - "$dir/err"
done
```

For JSON diagnostics, pass `-- --ai` to the program. A leading `--ai`
only selects the output of the driver.

For a negative control, use a scratch copy of the program. Replace
the left index in `construct` with zero, or change the leaf edit from
2 to 1. With `1000` and LF the first change must fail the independent
payload check and the second must fail the recomputation count. Both
must exit 1 without a summary.

Check both index widths at 100000 nodes. Node 99999 reads 49999 and
33332. Masking either index to 15 bits in `update` must fail the payload
check at this size, although 1000 nodes still pass. For an independent
check, summing the fresh payload bytes after each pass at 100000 nodes
gives 12484308, 12484308, 12484309 and 12507477 in that order.

A timed invocation includes construction, all four topological scans,
their full reference rebuilds and reporting. A cache hit still costs a
visit. The sizes are counts of synthetic graph nodes. This workload
does not establish a compiler source-size limit, package build time,
persistent cache hit rate or peak host memory.
