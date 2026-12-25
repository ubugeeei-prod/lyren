# Solver scenario replay

Suite 33 of the [native replay](../native/) runs [main.lyr](main.lyr) on
Linux x86-64 as `solver-replay LOWER0 DIR`. DIR needs the files `c0-wide` and
`compact` that suite 0 builds there. They compile and lower every program below,
and LOWER0 is not used. Each stage runs in its own process and exits zero with
empty stderr.

1. Build the [solver process](../../../tono/) and the
   [second client](../../solver/) as separate executables. The client
   includes no solver or compiler source.
2. Build three files of the library with
   [parts.lyr](../../../tono/tests/parts.lyr), four with
   [sweeps.lyr](../../../tono/tests/sweeps.lyr) and eleven with
   [models.lyr](../../../tono/tests/models.lyr), and run their checks.
3. Pass the sessions of [wire.lyr](../../solver/wire.lyr), client phase W,
   through the solver process and let client phase C check the outputs.
4. Pass client phases A and B through the solver process.
5. Feed solver.jsonl followed by
   [adjacent.jsonl](../../solver/adjacent.jsonl) to every phase and
   require the phase R report to equal
   [report.txt](../../solver/report.txt) byte for byte.
6. Build [mutants.lyr](../../../tono/tests/mutants.lyr) with the library of the
   solver, let it change the certificates of phase B and require its counts to equal
   [mutants.txt](../../solver/mutants.txt).
7. Build the [kernel adapter](../../../lyren/compiler/dependent/solver/solver.lyr)
   from the dependent checker core and run it once per phase B frame.
   The joined lines must equal [kernel.txt](../../solver/kernel.txt).
8. Run the adapter on the frames of client phase F, which no solver sees.
   The joined lines must equal [forged.txt](../../solver/forged.txt).
9. Run the adapter on the sessions of step 3. The joined lines must equal
   [sessions.txt](../../solver/sessions.txt).

The harness streams the frames and outputs of the phases through one
buffer, so their size does not depend on its arena. These limits remain:

| File | Bytes | Reason |
| --- | --- | --- |
| `DIR/outputs` and `DIR/second` together | 196,608 | The client keeps them in one region |
| A scenario file | 65,535 | The buffer that holds one file |
| `DIR/frames` in `DIR/mutate-input` | 131,072 | The region for the frames in mutants.lyr |
| `DIR/kernel-output` | 1,024 | The buffer for one line of the adapter |

A larger file fails the suite with a line that names the file and the
limit, such as `DIR/outputs holds more than 196608 bytes`.

On failure inspect `DIR/parts-output`, `DIR/sweeps-output`, `DIR/models-output`,
`DIR/phase`, `DIR/frames`, `DIR/outputs`, `DIR/second`, `DIR/wire-cases`, `DIR/report`, `DIR/mutants`,
`DIR/kernel-input`, `DIR/kernel`, `DIR/forged` and `DIR/sessions`.
