# Optimization Coverage Benchmark Runner

[Research proposal](../../../coda/optimizations/coverage.md) · [Benchmarks](../README.md) ·
[Manifest](programs.tsv)

Run the 40-program panel (12 AWFY, 25 standard library, and 3 outside-the-score
checks) with paired timing, frozen expected answers in [want/](want/), equal-weight
eight-family scoring, and the broad-gain screening decision.

## Quick start

Check the scoring and output-verification rules without timing any benchmark:

```sh
./x run bench_coverage_check
```

Run an identical-compiler A/A screen across all 40 programs with the current
bootstrapped `lyr`:

```sh
./x run bench_coverage
```

Compare two compilers (for example an older checkout `OLD` and the current
bootstrapped compiler `boot`):

```sh
lyr=$(cat .work/boot-path)
"$lyr" exec .x/bench/coverage/compare.lyr -- \
  OLD boot .work/bench-coverage --cpu 6 --pairs 15
```

## Arguments

```text
compare.lyr -- OLD NEW WORK [--cpu N] [--pairs N] [--limit SECONDS] [--strict] [NAME...]
```

- `OLD` and `NEW` are each a path to `lyr`, `boot` (reads `.work/boot-path`), or
  `LYR@FOLDER` (uses `FOLDER` for the benchmark sources; `boot@FOLDER` reads
  `FOLDER/.work/boot-path`).
- `WORK` receives built executables under `bin/`, build logs under `logs/`, the
  isolated runtime directory `cwd/`, the deterministic 100,000-line `usage.jsonl`
  fixture when `json_lines` is selected, and raw paired nanosecond timings in
  `pairs.tsv`.
- `--cpu N` pins each timed launch to one Linux processor with `taskset -c N`.
- `--pairs N` sets the number of measured pairs after one discarded warmup pair
  (default `15`; smaller values mark the screen decision as smoke-only).
- `--limit SECONDS` sets the per-process timeout in seconds (default `90`).
- `--strict` exits with status 1 if any selected program fails, mismatches its
  expected output, or (on a full 40-program run) misses the broad-gain screen.
- `[NAME...]` restricts the run to named cases from [programs.tsv](programs.tsv).
  Partial runs check every output and print per-program rows while suppressing
  the full-panel score.

## What it checks

- Every timed launch (including warmup) validates stdout against [want/](want/):
  the first line for AWFY, all 17 batch checksums plus `value ()` for
  `succinct`, and exact output for all other cases.
- Raw paired ratios `New / Old` are reduced by median per program, geometric
  mean per family, and equal-weight geometric mean across the eight families
  (baseline `100.00`).
- One session is a screen only; see [Confirmation](../../../coda/optimizations/coverage.md#confirmation)
  for the multi-session interval protocol.
