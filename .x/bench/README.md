# Benchmarks

For incremental builds, see the [synthetic DAG](scale.md) and the
[real workspace probe](workspace.md). The latter runs the packed CLI
against generated packages and checks cache reuse and failure behavior.

## Native process probe

The Lyren package lives here. Cross-language inputs live in [tests/bench](../../tests/bench/).

Run from the workspace root on a Linux x86-64 worker with rustc on PATH.

```
rustc --edition=2021 --test -O .x/bench/compare.rs -o /tmp/lr-compare
/tmp/lr-compare --exact compare --nocapture
```

The fixture reads a one-byte seed. For n from one million down to one,
update h to the low 32 bits of 1664525 times h plus n plus floor(h / 65536).
Write the final value as four little-endian bytes. The harness checks every
run against a separate 64-bit recurrence. A mismatched result, failed build
or unsuccessful process fails the test. Missing optional tools are reported.
No toolchain is installed. Go uses the local toolchain with its proxy off.

The test compiles the fixture to B0 and verifies seed zero in the VM.
It also compiles the native Lyren driver using the pinned B0 image and
produces a Linux x86-64 ELF. Rust uses optimized stripped code, Go uses
its default optimizer with stripped symbols, and Zig uses stripped
ReleaseFast with libc. Other Unix hosts can exercise available baselines
and check ELF generation, but skip measuring the incompatible Lyren executable.

One warmup (42) precedes seven recorded seeds (0, 1, 17, 98, 128, 203, 255).
The process order rotates between seeds. The CSV columns report the file
length in bytes, median and range of wall times in nanoseconds, maximum
nonzero Linux x86-64 child RSS in KiB and the number of timed launches.
NA means unavailable. Launch, pipe I/O and waiting for exit are timed.
Compilation and correctness checks are outside the timer. RSS comes from
wait4 for each child and may be coarse for short runs.

Keep logs with host and compiler versions. Runtimes, linking policies
and the cost of Lyren's checked instruction budget differ. A single
small workload does not establish a language-wide ranking. Retain
artifacts under the ignored .out directory for inspection.
