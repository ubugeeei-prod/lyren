# Solver scenario replay

Suite 33 of the [native replay](../native/) runs [main.lr](main.lr) on
Linux x86-64 as `solver-replay LOWER0 DIR`. Each stage runs in its own
process and exits zero with empty stderr.

1. Lower C0 with the seed.
2. Build the input filter
   [bind_input.lr](../../../lyren/build/native/bind_input.lr) as
   `DIR/trim`. The solver library with the wire checks and the kernel
   adapter exceed C0's former 81,919 source bytes, so their joined sources pass
   through it, which drops indentation and whole-line comments.
3. Build the [solver process](../../../tono/) and the
   [second client](../../solver/) as separate executables. The client
   includes no solver or compiler source.
4. Build the library with [wire.lr](../../solver/wire.lr) and run its
   bounded-failure cases.
5. Pass client phases A and B through the solver process.
6. Feed solver.jsonl followed by
   [adjacent.jsonl](../../solver/adjacent.jsonl) to every phase and
   require the phase R report to equal
   [report.txt](../../solver/report.txt) byte for byte.
7. Build the [kernel adapter](../../../lyren/compiler/dependent/solver.lr)
   from the dependent checker core and run it once per phase B frame.
   The joined lines must equal [kernel.txt](../../solver/kernel.txt).

On failure inspect `DIR/phase`, `DIR/frames`, `DIR/outputs`,
`DIR/second`, `DIR/wire-cases`, `DIR/report`, `DIR/kernel-input` and
`DIR/kernel`.
