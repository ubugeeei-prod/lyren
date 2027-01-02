# Guard scenario replay

Suite 38 checks and runs the
[guard scenarios](../../../lyren/.x/tests/guards.jsonl) as a user would,
with the [Lyren checker](../../../lyren/elaborate/) and the
[reference evaluator](../../../lyren/interpret/). [replay.lyr](replay.lyr)
builds six programs: the parse filter, the checker's two filters, the
evaluator's two filters and a comparator made of the parser,
the [full Lyren observation reader](observations/observations.lyr),
[row reader](rows.lyr), [index](index.lyr) and [check.lyr](check.lyr).
Only the parse filter and the comparator carry the parser.

Suites 38, 45, 48 and 49 share [index.files](index.files). The reader
indexes the starts of verdict and fixture names in input order. A hash
chooses the first slot to try. The lookup compares the whole id in the
requested part of the input, so collisions and reversed listings keep
their meaning. A row always sees the first verdict for its id. Claiming
that verdict twice fails even when the total line count is right.

For every [scenario program](../../../lyren/.x/tests/guards/) and
[adjacent program](cases/), the suite writes its tree image with request
`I` of the parse filter. It then runs the checker's filters on the image
with request `C` and writes `<id> <verdict>`. After an `accepted` verdict,
and only then, it runs the evaluator's filter on the same image with
request `R` and appends its observation to the same line:

```text
fallback accepted entries 1 body recover drops recover value 2
```

The [local checker](../native/checker.lyr) in this replay reads the probe
without a separate termination check. For `unannotated_recursion` it reports
`unsupported recursion`. Running `lyr check` on the same file also checks
[termination](../../../lyren/elaborate/recursion.md#without-a-signature).
It rejects the unchanged argument at `probe x`, even though the other arm
returns `true`.

[The countdown](cases/inferred_recursion.lyr) reaches zero with an inferred
result type. The evaluator and the default native driver both return `1`.
The [generator](../../../lyren/generate/lowering.md) used by the
[soundness replay](../../soundness/README.md) requires a written result type
for recursive calls. Its [listing](../soundness/evaluated.txt) records
`unsupported recursion` for this probe.

The comparator reads those lines, the scenario rows, the adjacent
[cases.jsonl](cases.jsonl) and the programs. Its output must match
[rows.txt](rows.txt). Neither tool shares a unit with the comparison, so
none of them can lean on another's code.

The comparator never chooses a program or an answer by id. For each row
it reads `expect` and the line of the program whose first line names
that id. A row without a program is listed as pending, and a program
without a row fails the replay.

- The verdict must spell the status. A rejection must name the rule, an
  unsupported verdict the feature and a limit verdict the limit. A
  recovered tree, a missing feature and an exhausted limit never pass as
  a rejection. A key counts only before a colon, so a value such as
  `"status": "limit"` is never read as the key `"limit"`.
- A scenario row describes a probe, so its rejection must lie inside a
  `when` slot. The comparator parses the program again to find the slots
  around the verdict's offset. A later consequence, such as a body using
  a payload the guard already moved, does not count.
- An accepted program must run to completion, with every resource
  dropped exactly once. Where a row names `entries` or `body`, the guard
  entries and the body of the one selected arm must match.

Each fixture contributes one verdict line. Each matched row claims its
verdict once. Repeated rows cannot hide a missing fixture, and an extra
line fails even when the first verdict already matched. The reader checks
the field order printed by request `R`. Entry counts and guard offsets
must be complete decimal u32 values without leading zeros. The replay
also feeds synthetic lines directly to the comparator to test these
boundaries independently of the final listing comparison.

## Adjacent cases

Each case changes one thing next to a scenario row.

| Case | Next to | Shows |
| --- | --- | --- |
| [body_effects](cases/body_effects.lyr) | log | A body may log after its guard. |
| [body_move](cases/body_move.lyr) | move | A body may take the payload by value. |
| [body_unique](cases/body_unique.lyr) | unique | A body may lend the payload exclusively, then move it. |
| [copy](cases/copy.lyr) | capture | A guard may copy a copyable input and lend the payload. |
| [retry](cases/retry.lyr) | fallback | Two guards fail in order, and the next arm still owns the payload. |
| [first](cases/first.lyr) | commit | A guard that holds stops the arms, so a later guard is never entered. |
| [keep](cases/keep.lyr) | fallback | No arm takes the payload, so the match drops it once in `select`. |
| [twice](cases/twice.lyr) | commit | A body cannot move the payload twice. |
| [resubject](cases/resubject.lyr) | fallback | A match owns its subject, so a second match cannot. |
| [numeric](cases/numeric.lyr) | commit | A guard must be Boolean. |
| [uncovered](cases/uncovered.lyr) | commit | A guarded arm covers no case. |
| [second](cases/second.lyr) | dead | The guard of every arm is checked. |
| [declared](cases/declared.lyr) | log | A declared log effect still rejects the guard. |
| [untyped](cases/untyped.lyr) | poly | An untyped input is unsupported, not rejected. |
| [forward](cases/forward.lyr) | skip | Sixteen nested checks of later declarations are accepted. |
| [nesting](cases/nesting.lyr) | skip | A seventeenth exceeds the limit, so the checker reads the unit again and [checks each before its caller](../../../lyren/elaborate/limits.md#a-second-reading). |
| [nesting_within](cases/nesting_within.lyr) | nesting | Four nested checks whose calls stand three operators deep are accepted. |
| [nesting_deep](cases/nesting_deep.lyr) | nesting_within | Six whose calls stand four deep pass `limit depth` in the first reading, without a native trap, and are accepted in the second. |
| [nesting_hidden](cases/nesting_hidden.lyr) | nesting | Seventeen that each give a local the name of the next one, which its value calls, are accepted. |
| [ring](cases/ring.lyr) | nesting | Seventeen that call one another in a ring end with `limit nesting` in both readings. In a [third one](../../../lyren/elaborate/limits.md#a-third-reading) each waits for its check, and the ring is accepted. |
| [ring_bound](cases/ring_bound.lyr) | ring | Where each signature binds a type parameter none of them waits, so the third reading ends with `limit nesting` too. |
| [ring_wrong](cases/ring_wrong.lyr) | ring | The ninth gives a text where its signature says `u32`. A function that waited is still checked against its signature. |
| [ring_local](cases/ring_local.lyr) | ring | A local of the last one with the name of the first makes no ring, and neither does a field with that of the second. |
| [ring_inner](cases/ring_inner.lyr) | ring_local | A callee with a local of the same name leaves the local of its caller in place. |
| [ring_constructor](cases/ring_constructor.lyr) | ring_local | An input and a local with the names of constructors are no uses of their sum, which leads back to the first function. |
| [ring_deep](cases/ring_deep.lyr) | sums_deep | A ring of five whose calls stand eight sums deep ends both readings with `limit depth` and is accepted in the third. |
| [bindings_within](cases/bindings_within.lyr) | bindings_past | 250 bindings by pattern in a row are accepted, since a run of them nests nothing. |
| [bindings_past](cases/bindings_past.lyr) | bindings_within | 300 bind more names than the checker keeps: `limit bindings`, where it said unsupported `expression`. |
| [questions_within](cases/questions_within.lyr) | questions_past | 1,024 calls of a generic function that waits each ask the end of `main` whether what they give may cross, and all are answered. |
| [questions_past](cases/questions_past.lyr) | questions_within | One more call asks more than the checker keeps: `limit questions`. The 65th used to end as unsupported `sync`. |
| [closures_within](cases/closures_within.lyr) | nesting | Three nested checks whose calls stand three clause values deep are accepted. |
| [closures_deep](cases/closures_deep.lyr) | closures_within | With six clause values they need the second reading too. |
| [sums_deep](cases/sums_deep.lyr) | nesting_deep | So do five whose calls stand eight sums deep. |
| [records_deep](cases/records_deep.lyr) | nesting_deep | So do four whose calls stand five records deep. |
| [pushes_deep](cases/pushes_deep.lyr) | nesting | So do eight, seven of them in a sum in the element of a `vec.push`. The second reading finds that such a call is unsupported. |
| [lengths_deep](cases/lengths_deep.lyr) | nesting | Six, five of them below the length of two vecs, need the second reading and are accepted. |
| [pure_closure](cases/pure_closure.lyr) | hidden | A pure clause handed to `apply` keeps the guard pure and runs. |
| [impure_argument](cases/impure_argument.lyr) | poly | A logging predicate cannot stand where an input expects a pure one. |
| [bound_variable](cases/bound_variable.lyr) | open | An effect variable does not fit a declared `log` bound. |
| [signature](cases/signature.lyr) | commit | A probe with a written pure signature over a pure body runs. |
| [hidden_signature](cases/hidden_signature.lyr) | log | A written pure signature cannot hide the log of its body. |
| [contravariant](cases/contravariant.lyr) | hidden | A caller that needs a pure test cannot stand for a caller of a logging one. |
| [body_failure](cases/body_failure.lyr) | failure | A body may fail, and this run never reaches it. |
| [unannotated_recursion](cases/unannotated_recursion.lyr) | partial | The local checker cannot infer the input of `probe` from a call that only passes it on. |
| [inferred_recursion](cases/inferred_recursion.lyr) | partial | Matching a numeral constrains the input. The probe counts down to zero and the guard commits once. |
| [body_diverge](cases/body_diverge.lyr) | partial | A body may call a recursion that might not end, and this one ends. |
| [unawaited](cases/unawaited.lyr) | suspend | Making a future does not run it, so a guard may make a logging one and drop it. |
| [body_await](cases/body_await.lyr) | suspend | A body may await, and the future gives its value. |
| [latent_await](cases/latent_await.lyr) | suspend | Awaiting runs the future's `log` too, which a body bound to `async` rejects. |
| [body_cell](cases/body_cell.lyr) | cell | A body may write through the cell. The write drops the old handle in `use`, and the new one goes when `use` drops the cell. |
| [global_cell](cases/global_cell.lyr) | cell | A top-level cell would need `sync`, so it is unsupported, not accepted. |

## Controls

Each of these changes made the replay fail when it was added.

- Expecting `ownership` for row log, or `rejected` for case untyped.
- Renaming the id of case twice, which leaves its program without a row.
- Not raising the guard floor. Row move is then rejected outside the
  guard, at the body's second use.
- Not checking the guard's effects. Row log is then accepted.
- Not giving up the subject when an arm commits. Row commit then drops
  the handle twice and does not complete.
- Not recording guard entries. Row commit then reports no entry.
- Making the candidate an owner and releasing it when its guard fails.
  Row fallback then drops the handle once when the guard fails and again
  in `recover`, and its run ends `invalid 2`.
- Letting a guard keep an effect variable. Row open is then accepted.
- Never solving a callee's effect variable at a call. Row poly is then
  rejected for effect.
- Comparing a signature with the inferred type as the expected side.
  Case hidden_signature is then accepted.
- Comparing arrow domains in the same direction as results. Case
  contravariant is then accepted.
- Leaving every recursion unsupported. Row partial is then unsupported.
- Removing `fail` from the prelude. Row failure is then rejected for
  scope.
- Awaiting without `async`. Row suspend is then accepted.
- Awaiting without the future's latent effects. Case latent_await is
  then accepted.
- Adding a retained computation's effects where the future is made.
  Case unawaited is then rejected for effect.
- Writing a cell without `state`. Row cell is then accepted.
- Writing a cell without dropping its old contents. Case body_cell then
  leaks the first handle and does not complete.
- Accepting a top-level cell. Case global_cell is then accepted.
- Not counting the levels of an expression, see `descend_by`. Cases
  nesting_deep, closures_deep, sums_deep and records_deep are then accepted.

## Run one program

Run the [packed filters](../../../lyren/elaborate/README.md#run-the-filters-by-hand)
on one program.

```bash
t=$(dirname "$(cat .work/boot-path)")/workspace-tools
printf I | cat - lyren/.x/tests/guards/fallback.lyr | "$t/lsp_parse" > image
printf C | cat - image | "$t/lsp_check" > checked
printf C | cat - checked image | "$t/lsp_settle"
printf R | cat - image | "$t/next_run" | "$t/next_observe"
```

The pages of the [checker](../../../lyren/elaborate/README.md) and the
[evaluator](../../../lyren/interpret/README.md#limits-and-cost) give the sizes
of the trimmed filters. The whole suite took 8.0 s on Darwin, when it had
four compilations, 46 parses, 46 checks and 20 runs.
