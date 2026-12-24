# Solver scenario replay

Suite 33 of the [native replay](../native/) runs [main.lyr](main.lyr) on
Linux x86-64 as `solver-replay LOWER0 DIR`. Each stage runs in its own
process and exits zero with empty stderr.

1. Lower C0 with the seed.
2. Build the input filter
   [bind_input.lyr](../../../lyren/build/native/bind_input.lyr) as
   `DIR/trim`. The solver and the kernel adapter exceed C0's former 81,919
   source bytes, so their joined sources pass through it, which drops
   indentation and whole-line comments.
3. Build the [solver process](../../../tono/) and the
   [second client](../../solver/) as separate executables. The client
   includes no solver or compiler source.
4. Build three files of the library with
   [parts.lyr](../../solver/parts.lyr) and run its checks.
5. Pass the sessions of [wire.lyr](../../solver/wire.lyr), client phase W,
   through the solver process and let client phase C check the outputs.
6. Pass client phases A and B through the solver process.
7. Feed solver.jsonl followed by
   [adjacent.jsonl](../../solver/adjacent.jsonl) to every phase and
   require the phase R report to equal
   [report.txt](../../solver/report.txt) byte for byte.
8. Build the [kernel adapter](../../../lyren/compiler/dependent/solver.lyr)
   from the dependent checker core and run it once per phase B frame.
   The joined lines must equal [kernel.txt](../../solver/kernel.txt).
9. Run the adapter on the frames of client phase F, which no solver sees.
   The joined lines must equal [forged.txt](../../solver/forged.txt).

The harness streams the frames and outputs of the phases through one
buffer, so their size does not depend on its arena. These limits remain:

| File | Bytes | Reason |
| --- | --- | --- |
| `DIR/outputs` and `DIR/second` together | 131,072 | The client keeps them in one region |
| A source or scenario file | 65,535 | The buffer that holds one file |
| `DIR/kernel-output` | 1,024 | The buffer for one line of the adapter |

A larger file fails the suite with a line that names the file and the
limit, such as `DIR/outputs holds more than 131072 bytes`.

On failure inspect `DIR/parts-output`, `DIR/phase`, `DIR/frames`,
`DIR/outputs`, `DIR/second`, `DIR/wire-cases`, `DIR/report`,
`DIR/kernel-input`, `DIR/kernel` and `DIR/forged`.
