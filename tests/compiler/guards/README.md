# Guard scenario replay

Suite 38 checks the [guard scenarios](../../../lyren/.x/tests/guards.jsonl)
with the [next-dialect checker](../../../lyren/elaborate/), as a user would.
[replay.lr](replay.lr) builds the checker's filter from the five parser
sources and the checker, and a comparator from the parser,
[rows.lr](rows.lr) and [check.lr](check.lr). Both units go through
`bind_input.lr`, which drops indentation and whole-line comments.

The suite runs the filter with request `C` on every
[scenario program](../../../lyren/.x/tests/guards/) and
[adjacent program](cases/) and writes `<id> <verdict>` for each. The
comparator reads those lines, the scenario rows, the adjacent
[cases.jsonl](cases.jsonl) and the programs. Its output must match
[rows.txt](rows.txt). The checker never shares a unit with the
comparison, so neither can lean on the other's code.

The comparator never chooses a program or an answer by id. For each row
it reads `expect` and the verdict of the program whose first line names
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

Build each unit like any C0 unit after trimming it, then check one
program with the filter.

```text
cat lyren/syntax/{arena,lexer,expressions,groups,clauses}.lr > parser.lr
cat parser.lr lyren/elaborate/{arena,types,scope,expressions,guards}.lr \
  lyren/elaborate/{declarations,print,report,main}.lr | trim > checker.lr
cat parser.lr lyren/elaborate/print.lr \
  tests/compiler/guards/{rows,check}.lr | trim > compare.lr
# c0, lower and ld each unit, then:
printf C | cat - lyren/.x/tests/guards/log.lr | ./checker
```

The filter prints `rejected effect@407`. Its trimmed unit has 74,168 of
C0's 81,919 input bytes, and the comparator's 45,956. The whole suite
took 3.8 s on Darwin, including both compilations and 21 runs of the
filter.
