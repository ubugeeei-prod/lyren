# Counting bits and line feeds

[Benchmarks](README.md) · [S0 masks](../../lyren/bootstrap/int/masks.lyr) ·
[CLI](../../lyren/cli/profile.lyr)

Apple M5, macOS 26.6.2, arm64. These measurements compare `b8cbb8c540`
with the changes to S0 masks and the CLI on that revision, before rebasing.
Use the same compiler tools for both. Build once, warm up twice, then
alternate the order of 15 pairs. Time one process at a time including
startup and check stdout on every run. Times below are medians in
milliseconds with the middle half of the measurements in parentheses.

| Work | Before | After |
| --- | ---: | ---: |
| S0 count, full words | 223.90 (218.28–224.43) | 22.08 (21.76–22.49) |
| S0 count, low four bits | 22.51 (22.38–22.76) | 21.56 (21.30–21.81) |
| CLI line feeds, one in 65 | 38.66 (38.43–39.13) | 17.53 (17.25–17.86) |
| CLI line feeds, all LF | 31.35 (27.60–31.68) | 17.42 (17.33–17.56) |
| Tono search frames | 10.73 (10.33–11.84) | 10.64 (10.44–11.42) |

The first four rows isolate functions. The last runs the solver. Its two
ranges overlap, so the faster count alone shows no clear change to the
whole search. Check the emitted code with `otool -tv`. The new solver
has two sites with `cnt.8b` and `addv.8b`.

## Inputs and checks

- Sum 20,000,000 calls to `count` starting with word 123. After each call,
  replace the word with `1664525 * word + 1013904223` modulo 2³². The sum
  is 320004190. Pass `word % 16` instead, keeping the same generator, to
  get 40000000. The small case avoids the cost of interpreting S0 `and`.
- Fill 262144 bytes once. Read the period as one byte from stdin. Put LF
  at every multiple of the period including zero and `32 + i % 224` at all
  other offsets i. Starting with zero, pass the sum to `line_feeds` for
  each k from 240 down to 1, from `k % 7` up to but excluding
  `262144 - k % 5`. For periods 65 and 1 expect 967714 and 62913363.
  With the plain Darwin lowerer, use 10 passes to fit the fuel budget.
  Expect 40321 and 2621393. The respective median times with that lowerer
  went from 13.91 to 6.40 ms and from 14.89 to 7.02 ms.
- Join [Tono](../../tono/README.md) and use the [second client](../../tests/solver/)
  on `solver.jsonl` followed by `adjacent.jsonl`. Time five copies of
  phase A in one input stream. Check the replies byte for byte and also
  run phases B and R separately to check the proofs and countermodels.

For the S0 probes append a tail-recursive loop and the decimal printer of
[print.lyr](../../lyren/bootstrap/io/print.lyr) to the body of the masks
module or the definition of `line_feeds`. Use the tools beside
`$(cat .work/boot-path)` after `./x boot`.
Compile with `c0_wide`, prefix the image with `F` to omit fuel checks, send
it through `lift`, then `optimize` with `all` and a newline, and write the
object with `aarch64_macos`. For Tono use `wide all` and the wide writer
budget of [the driver](../../lyren/build/optimize.lyr). For the plain run
send the original image to `darwin_arm64`. Link each object with `cc`.
