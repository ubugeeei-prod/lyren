# Benchmarks

For incremental builds, see the [synthetic DAG](scale.md) and the
[real workspace probe](workspace.md). The latter runs the packed CLI
against generated packages and checks cache reuse and failure behavior.

## Native process probe

The [native report](native.lyr) uses the [comparison driver](../compare.lyr)
in the same child process as the specialization benchmarks. That process first
[builds and checks a standalone Linux lyren](../standalone.lyr).
That compiler builds [mix.lyr](mix.lyr) and its independent
[reference](reference.lyr). The only external-language sources in this
probe are three short [comparison inputs](../../tests/bench/).
An unavailable tool is listed as skipped. A present tool that fails
to compile or produces the wrong bytes fails the probe.

Run from the workspace root on Linux x86-64 with GNU time, Hyperfine
1.18 or later, jq and the existing CI transport. Use a fresh absolute
temporary directory without spaces for the Hyperfine command.

```
# Build "$work/probes" as in the repository README (Run the checks).
mkdir -p reports
"$work/probes" native "$work"
```

The fixture reads a one-byte seed. For n from one million down to one,
update h to the low 32 bits of 1664525 times h plus n plus floor(h / 65536).
Write the final value as four little-endian bytes. The oracle computes the
low and high halves separately with carry. Each of its eight answers must
match the fixed little-endian bytes before measuring the native programs.

One warmup (42) precedes seven seeds (0, 1, 17, 98, 128, 203, 255).
The starting slot rotates each round. Each timed run uses Hyperfine
without a shell, with a file for stdin and a fresh empty output file.
The driver checks the four bytes after every run. A separate checked
launch under GNU time records peak RSS for each seed. NA means that the
OS reported zero for every sample. Compilation is outside the timer.

See reports/native.md for the table, native.csv for machine-readable
results and the per-language JSON files for the individual measurements.
The same report then times [Coda sessions](coda.md) and appends
their percentiles. reports/coda.jsonl holds the two raw rows.
compare.log lists baseline versions and skips. The earlier Rust harness
timed pipes and measured memory in the same launch. Avoid combining
samples collected by the two methods into one time series.
