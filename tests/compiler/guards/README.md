# Guard scenario replay

Suite 38 checks the [guard scenarios](../../../lyren/.x/tests/guards.jsonl)
with the [next-dialect checker](../../../lyren/elaborate/).
[replay.lr](replay.lr) joins the five parser sources, the checker,
[rows.lr](rows.lr) and [check.lr](check.lr), drops indentation and
whole-line comments with `bind_input.lr` and compiles the unit. Its
standard input holds the scenario rows, the adjacent [cases.jsonl](cases.jsonl),
the [scenario programs](../../../lyren/.x/tests/guards/) and the
[adjacent programs](cases/). The output must match [rows.txt](rows.txt).

The replay never chooses a program or an answer by id. For each row it
reads `expect`, checks the program whose first line names that id and
prints the verdict. A row without a program is listed as pending, and a
program without a row fails the replay.

- The verdict must equal the status. A rejection must name the rule, an
  unsupported verdict the feature and a limit verdict the limit. A
  recovered tree, a missing feature and an exhausted limit never pass as
  a rejection. A key counts only before a colon, so a value such as
  `"status": "limit"` is never read as the key `"limit"`.
- A scenario row describes a probe, so its rejection must lie inside a
  `when` slot of the tree. A later consequence, such as a body using a
  payload the guard already moved, does not count.

## Adjacent cases

Each case changes one thing next to a scenario row.

| Case | Next to | Shows |
| --- | --- | --- |
| [body_effects](cases/body_effects.lr) | log | A body may log after its guard. |
| [body_move](cases/body_move.lr) | move | A body may take the payload by value. |
| [body_unique](cases/body_unique.lr) | unique | A body may lend the payload exclusively, then move it. |
| [copy](cases/copy.lr) | capture | A guard may copy a copyable input and lend the payload. |
| [twice](cases/twice.lr) | commit | A body cannot move the payload twice. |
| [resubject](cases/resubject.lr) | fallback | A match owns its subject, so a second match cannot. |
| [numeric](cases/numeric.lr) | commit | A guard must be Boolean. |
| [uncovered](cases/uncovered.lr) | commit | A guarded arm covers no case. |
| [second](cases/second.lr) | dead | The guard of every arm is checked. |
| [declared](cases/declared.lr) | log | A declared log effect still rejects the guard. |
| [untyped](cases/untyped.lr) | poly | An untyped input is unsupported, not rejected. |
| [forward](cases/forward.lr) | skip | Eight nested checks of later declarations are accepted. |
| [nesting](cases/nesting.lr) | skip | A ninth ends with `limit nesting` instead of a native trap. |

## Controls

Each of these changes made the replay fail when it was added.

- Expecting `ownership` for row log, or `rejected` for case untyped.
- Renaming the id of case twice, which leaves its program without a row.
- Not raising the guard floor. Row move is then rejected outside the
  guard, at the body's second use.
- Not checking the guard's effects. Row log is then accepted.

## Run on Apple silicon

Build the unit like any C0 unit after trimming it.

```text
cat lyren/syntax/{arena,lexer,expressions,groups,clauses}.lr \
  lyren/elaborate/{arena,types,scope,expressions,guards,declarations,report}.lr \
  tests/compiler/guards/{rows,check}.lr > full.lr
trim < full.lr > check.lr
c0 < check.lr > check.b0
lower < check.b0 > check.o
ld -arch arm64 -platform_version macos 13.0 13.0 \
  -syslibroot "$sdk" -lSystem -o check check.o
cat lyren/.x/tests/guards.jsonl tests/compiler/guards/cases.jsonl \
  lyren/.x/tests/guards/*.lr tests/compiler/guards/cases/*.lr | ./check
```

The trimmed unit has 79,175 of C0's 81,919 input bytes, about 19,160 of
its 21,999 tokens and 24,835 instructions. The replay of 30 rows and 21
programs took 0.11 s, and the whole suite 2.9 s including both
compilations.
