# Solver scenario replay

Suite 33 of the [native replay](../native/) runs [main.lr](main.lr) on
Linux x86-64 as `solver-replay LOWER0 DIR`. Each stage runs in its own
process and exits zero with empty stderr.

1. Lower C0 with the seed.
2. Build the [solver process](../../../tono/) and the
   [second client](../../solver/) as separate executables. The client
   includes no solver or compiler source.
3. Build the library with [wire.lr](../../solver/wire.lr) and run its
   bounded-failure cases.
4. Pass client phases A and B through the solver process.
5. Feed solver.jsonl followed by
   [adjacent.jsonl](../../solver/adjacent.jsonl) to every phase and
   require the phase R report to equal
   [report.txt](../../solver/report.txt) byte for byte.
6. Build the [kernel adapter](../../../lyren/compiler/dependent/solver.lr)
   from the dependent checker core and run it once per phase B frame.
   The joined unit exceeds C0's 81,919 source bytes, so it first passes
   through [bind_input.lr](../../../lyren/cli/native/bind_input.lr).
   The joined lines must equal [kernel.txt](../../solver/kernel.txt).

On failure inspect `DIR/phase`, `DIR/frames`, `DIR/outputs`,
`DIR/second`, `DIR/wire-cases`, `DIR/report`, `DIR/kernel-input` and
`DIR/kernel`.
