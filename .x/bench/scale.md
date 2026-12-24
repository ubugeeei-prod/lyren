# Synthetic invalidation probe

Run [scale.lyr](scale.lyr) with one decimal size and LF on standard input.
It accepts 1000, 10000 or 100000. For example, from the workspace root
with lyren on PATH, run this command.

```
printf '10000\n' | lyren exec .x/bench/scale.lyr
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
cached revision, cached value and a reference value. The 100000-node
graph therefore uses 800000 bytes plus runtime and reporting overhead.
Its largest index stored in an edge is 49999. Each edit gets a globally
increasing revision. A node reuses its cached result exactly when the
maximum revision across itself and its dependencies is unchanged.

The program counts recomputed nodes during four successive passes.

| Field | Workload | Expected count |
| --- | --- | --- |
| nodes | Cold population | N |
| unchanged | No edit | 0 |
| leaf | Change the final node's local input | 1 |
| shared | Change the root's local input | N |

Every pass also rebuilds all payloads from the dependency formulas
without consulting the stored edges or cached revisions. The probe
traps on any payload or count disagreement before printing the summary.

A timed invocation includes construction, all four topological scans,
their full reference rebuilds and reporting. A cache hit still costs a
visit. The sizes are counts of synthetic graph nodes. This workload
does not establish a compiler source-size limit, package build time,
persistent cache hit rate or peak host memory.
