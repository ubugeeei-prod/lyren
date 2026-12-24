# Guard scenario replay

Suite 38 checks and runs the
[guard scenarios](../../../lyren/.x/tests/guards.jsonl) as a user would,
with the [next-dialect checker](../../../lyren/elaborate/) and the
[reference evaluator](../../../lyren/interpret/). [replay.lr](replay.lr)
builds five programs: the parse filter, the checker's two filters, the
evaluator's filter and a comparator made of the parser,
[rows.lr](rows.lr) and [check.lr](check.lr). Only the parse filter and
the comparator carry the parser. Each unit goes through `bind_input.lr`,
which drops indentation and whole-line comments.

For every [scenario program](../../../lyren/.x/tests/guards/) and
[adjacent program](cases/), the suite writes its tree image with request
`I` of the parse filter. It then runs the checker's filters on the image
with request `C` and writes `<id> <verdict>`. After an `accepted` verdict,
and only then, it runs the evaluator's filter on the same image with
request `R` and appends its observation to the same line:

```text
fallback accepted entries 1 body recover drops recover value 2
```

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

## Adjacent cases

Each case changes one thing next to a scenario row.

| Case | Next to | Shows |
| --- | --- | --- |
| [body_effects](cases/body_effects.lr) | log | A body may log after its guard. |
| [body_move](cases/body_move.lr) | move | A body may take the payload by value. |
| [body_unique](cases/body_unique.lr) | unique | A body may lend the payload exclusively, then move it. |
| [copy](cases/copy.lr) | capture | A guard may copy a copyable input and lend the payload. |
| [retry](cases/retry.lr) | fallback | Two guards fail in order, and the next arm still owns the payload. |
| [first](cases/first.lr) | commit | A guard that holds stops the arms, so a later guard is never entered. |
| [keep](cases/keep.lr) | fallback | No arm takes the payload, so the match drops it once in `select`. |
| [twice](cases/twice.lr) | commit | A body cannot move the payload twice. |
| [resubject](cases/resubject.lr) | fallback | A match owns its subject, so a second match cannot. |
| [numeric](cases/numeric.lr) | commit | A guard must be Boolean. |
| [uncovered](cases/uncovered.lr) | commit | A guarded arm covers no case. |
| [second](cases/second.lr) | dead | The guard of every arm is checked. |
| [declared](cases/declared.lr) | log | A declared log effect still rejects the guard. |
| [untyped](cases/untyped.lr) | poly | An untyped input is unsupported, not rejected. |
| [forward](cases/forward.lr) | skip | Eight nested checks of later declarations are accepted. |
| [nesting](cases/nesting.lr) | skip | A ninth ends with `limit nesting` instead of a native trap. |
| [pure_closure](cases/pure_closure.lr) | hidden | A pure clause handed to `apply` keeps the guard pure and runs. |
| [impure_argument](cases/impure_argument.lr) | poly | A logging predicate cannot stand where an input expects a pure one. |
| [bound_variable](cases/bound_variable.lr) | open | An effect variable does not fit a declared `log` bound. |
| [signature](cases/signature.lr) | commit | A probe with a written pure signature over a pure body runs. |
| [hidden_signature](cases/hidden_signature.lr) | log | A written pure signature cannot hide the log of its body. |
| [contravariant](cases/contravariant.lr) | hidden | A caller that needs a pure test cannot stand for a caller of a logging one. |
| [body_failure](cases/body_failure.lr) | failure | A body may fail, and this run never reaches it. |
| [total_recursion](cases/total_recursion.lr) | partial | A recursion cannot claim a total signature, since nothing certifies its termination. |
| [unannotated_recursion](cases/unannotated_recursion.lr) | partial | A recursion without a written signature is unsupported, not rejected. |
| [body_diverge](cases/body_diverge.lr) | partial | A body may call a recursion that might not end, and this one ends. |
| [unawaited](cases/unawaited.lr) | suspend | Making a future does not run it, so a guard may make a logging one and drop it. |
| [body_await](cases/body_await.lr) | suspend | A body may await, and the future gives its value. |
| [latent_await](cases/latent_await.lr) | suspend | Awaiting runs the future's `log` too, which a body bound to `async` rejects. |
| [body_cell](cases/body_cell.lr) | cell | A body may write through the cell. The write drops the old handle in `use`, and the new one goes when `use` drops the cell. |
| [global_cell](cases/global_cell.lr) | cell | A top-level cell would need `sync`, so it is unsupported, not accepted. |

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
- Accepting a total signature on a recursion. Case total_recursion is
  then accepted.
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

## Run on Apple silicon

Build each unit like any C0 unit after trimming it, then check and run
one program with the filters.

```text
cat lyren/syntax/{arena,tokens,lexer,expressions,groups,clauses}.lr > parser.lr
cat lyren/syntax/arena.lr lyren/elaborate/{tree,words,print}.lr > loader.lr
cat parser.lr lyren/syntax/integers.lr lyren/elaborate/parse.lr | trim > parse.lr
cat loader.lr lyren/elaborate/{arena,types,literals,scope,ownership,effects}.lr \
  lyren/elaborate/{expressions,guards,forms,declarations,report,records,sums,variants,main}.lr \
  | trim > checker.lr
cat loader.lr lyren/interpret/{arena,values,evaluate}.lr \
  lyren/interpret/{guards,numerals,records,handlers,operators,overflow,bits,locals,sums,run,main}.lr | trim > evaluator.lr
cat loader.lr lyren/interpret/arena.lr lyren/syntax/{text,fragments}.lr \
  lyren/interpret/{observe,report}.lr | trim > observer.lr
cat parser.lr lyren/elaborate/{words,print}.lr \
  tests/compiler/guards/{rows,check}.lr | trim > compare.lr
# c0, lower and ld each unit, then:
printf I | cat - lyren/.x/tests/guards/fallback.lr | ./parse > image
printf C | cat - image | ./checker
printf R | cat - image | ./evaluator | ./observer
```

The trimmed units have 58,904, 135,564, 93,943 and 32,947 of the
wide compiler's 143,359 input bytes. The whole suite took 8.0 s on Darwin, including
four compilations, 46 parses, 46 checks and 20 runs.
