---
name: lyren-performance
description: Use for Lyren speed, binary size, stack or allocation claims, cache efficiency, benchmarking, source mapping and inspection reports.
---

# Measure cost and validate optimizations

Start at the repository root. Follow [project instructions](../../../AGENTS.md).

Write the expected observable behavior before timing. Fix revision,
target, host, compiler profile, worker count, input, tools and cache state.
Test output equality and failures on both revisions. Separate wall time,
logical work, allocated bytes, retained size and peak memory.

Choose a workload from [benchmarks](../../../.x/bench/README.md). After boot,
check the [synthetic graph](../../../.x/bench/scale.md) independently.

```bash
lyren=$(cat .work/boot-path)
printf '10000\n' | "$lyren" exec .x/bench/scale.lyr
```

Expect `nodes=10000 unchanged=0 leaf=1 shared=10000`. This measures
invalidation on a synthetic graph. For real discovery and scheduling use
the [workspace probe](../../../.x/bench/workspace.md). For compiler costs inspect
[contracts](../../../lyren/.x/spec/31-cost.md) and [inspection tests](../../../tests/compiler/inspection/).
To profile one native process such as c0 or the seed, follow
[profiling](../lyren-profiling/SKILL.md).

Report cold, no-op, isolated edit and high fan-out edit separately. Compare
repeated paired runs under equal conditions. Include sample counts, medians,
variation and regressions. For size compare equivalent artifacts and count
shared ranges once. Check that a stale [sidecar](../../../lyren/compiler/inspect/)
is refused. Do not treat a skipped comparator as a win or an empirical
maximum as a proven bound. Save the reproducer and source of every number.
