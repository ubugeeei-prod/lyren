# Solver scenario replay

Suite 33 of the [native replay](../native/) runs [main.lyr](main.lyr) on
Linux x86-64 as `solver-replay LOWER0 DIR`. DIR needs the files `c0-wide` and
`compact` that suite 0 builds there. They compile and lower every program below,
and LOWER0 is not used. Each stage runs in its own process and exits zero with
empty stderr.

1. Build the [solver process](../../../tono/) and the
   [second client](../../solver/) as separate executables. The client
   includes no solver or compiler source.
2. Run [parts.lyr](../../../tono/tests/parts.lyr),
   [sweeps.lyr](../../../tono/tests/sweeps.lyr) and
   [models.lyr](../../../tono/tests/models.lyr) against the library.
   After checking arithmetic, `parts` reuses its minimum arena for the
   [inequality cases](../../../tono/tests/inequalities/inequalities.lyr).
   Check its output against [graphs.txt](../../solver/graphs.txt).
   These cases cover all 64 sets of forward inequalities on four naturals.
   A path from the first to the last requires a proof in 47 cases and the
   other 17 require a model. Both a fresh session and one that just popped
   a direct assumption must agree. Each final proof has to replay with the
   original facts alone. With no budget the three-edge chain must report
   exhaustion in both sessions.
   The [prover budget test](../../../lyren/prove/tests/budget.lyr) checks both
   limits on a guarded sum. A required question must retry the same comparison
   after a cutoff, including a proof that the sum does not wrap.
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

The [full Lyren counters](counts/counts.lyr) count LF bytes for phase B
and complete frames for phase W. The four-byte little-endian length is
the number of words following the header. The replay also passes the
header `00 00 01 00` alone. Its 65,536 words are missing, so counting
only the low two bytes and accepting an empty frame fails the replay.

On failure inspect `DIR/graphs`, `DIR/sweeps-output`, `DIR/models-output`,
`DIR/phase`, `DIR/frames`, `DIR/outputs`, `DIR/second`,
`DIR/wire-cases`, `DIR/report`, `DIR/mutants`,
`DIR/kernel-input`, `DIR/kernel`, `DIR/forged` and `DIR/sessions`.

## Missed propagation in a chain

After `./x boot`, run `"$(cat .work/boot-path)" exec tono/tests/parts.lyr`.
Expect `47 proofs and 17 models, fresh and after pop` for the 64 graphs.
These counts cover one goal on four naturals with forward edges only.

The extra checks for [#3985](https://github.com/lyren-lang/lyren/issues/3985)
give the facts of graph 7 in reverse order. With `x2 < x3` first and
`x0 < x1` last, one [pass](../../../tono/README.md#differences) reaches
only `x1`. The next reaches `x2`. After seven candidates and two passes
over three facts and four natural bounds, budget 21 runs out. Step 22
proves `x0 < x3`. Both sessions must also prove it at budget 4096.

For a negative control, set `DIR` to the directory of suite 33 after the
Linux x86-64 replay. Skip further passes only during proof search. The
countermodel search has target 17.

```sh
sed '/| 3 -> match passes with/i\
      | 3 when target < 17 -> (2, after)
' "$DIR/parts.lyr" | "$DIR/c0-wide" | "$DIR/compact" > "$DIR/once"
chmod 700 "$DIR/once"
"$DIR/once"
```

The forward graphs alone passed this change. The extra check exits nonzero
with `fresh graph 7 reversed budget 4096 expected 1 found 0`. Here 0 means
no accepted answer. Budget exhaustion would print 3.
