# Inspection, debugging and profiling

[Contents](README.md) · [Cases](../tests/inspection.jsonl)

Use the same immutable query as [cost preview](31-cost.md). Internal
driver contract: lyren inspect followed by a view and an optional resolved
subject. Default to the configured root target. Ambiguous target or
subject requires a selection. Queries read existing snapshots only.
A separate explicit build or measurement produces missing evidence.
These commands are design targets.

| View | Required observations |
| --- | --- |
| size | deployed ranges, retention edges, unique and shared bytes, padding |
| layout | fields, stride, validity and selected tag codec |
| cost | phase, guarantees, estimates, measurements and unknowns |
| asm | linked instruction ranges, relocations and source origins |
| ir | checked, erased and optimized bodies with stable correspondence |
| optimization | applied and rejected rules, evidence and missed obligations |
| build | invalidations, cache decisions, dependency chain and bytes rewritten |

A record includes schema revision, snapshot, target, artifact identity
when known, subject, view, phase, assumptions, units, status and origin
list. Sort by logical declaration identity then phase and address range.
Distinguish unavailable from zero and suppressed private data. The same
snapshot gives the same semantic rows in text, machine output and editor.
Separate volatile samples and wall-clock times from deterministic results.

## Source correspondence

Carry a many-to-many relation from original byte spans through macro calls,
inlining, specialization, suspension states, instructions and final ranges.
A breakpoint maps to all executable ranges for its span. Report a missing
range when eliminated. Never silently bind to the next statement. Track
variable locations by half-open instruction range and initialized pieces.
At a gap report unavailable. Reconstruct only with a checked, pure,
nontrapping expression over recorded live pieces. Never invoke user code,
read padding, touch a device or revive moved storage to display a value.

Emit optional DWARF 5 sidecars for ELF and source maps for generated
browser code. Use separate Wasm instruction offsets and generated text
coordinates. Match build identity, load bias and target before symbolizing.
Keep original and expansion locations. Omit physical checkout paths by
default. Separate physical stacks from reconstructed await chains. Mark
missing parents and unknown frames. A stripped image must run without its
sidecar. A debug sidecar alone cannot change deployed instruction bytes.

## Measurement

Sampling and tracing are explicit sessions. Record workload, exact image,
hardware, clock, warmup, repetitions, sample period, unit and dropped event
counts. Report counts with their denominator. Never infer zero allocations
or a hard bound from sampling. An instrumented build has its own identity.
Use bounded caller storage on freestanding targets. On overflow count loss
without allocating or blocking an interrupt. Distinguish allocation attempts,
live bytes, peaks, inclusive samples, self samples, build work and elapsed
time. Attribute shared code to all retaining roots but count each physical
range once in the union. Never sum parallel durations to claim latency.
