# Guard scenario programs

Each program binds the predicate of one row of
[guards.jsonl](../guards.jsonl) in the template of
[pure guards](../../spec/06-guards.md). Its first line names the row. A
handle never copies, `use` and `recover` each consume it once and
`select` holds the template's match. `main` supplies the row's subject.

The [guard replay](../../../../tests/compiler/guards/README.md) checks
each program with the [next-dialect checker](../../../elaborate/). An
accepted row's guard entries and selected body still await an evaluator.

| Row | Program | Checked |
| --- | --- | --- |
| skip | [skip.lr](skip.lr): `probe` returns true, subject `none` | accepted |
| commit | [commit.lr](commit.lr): `probe` returns true | accepted |
| fallback | [fallback.lr](fallback.lr): `probe` returns false | accepted |
| local | [local.lr](local.lr): `probe` spends a fresh token, false | accepted |
| log | [log.lr](log.lr): `probe` logs | rejected effect |
| dead | [dead.lr](dead.lr): `probe` logs, subject `none` | rejected effect |
| move | [move.lr](move.lr): `probe` takes `handle` by value | rejected ownership |
| unique | [unique.lr](unique.lr): `probe` takes `mut handle` | rejected ownership |

These rows are pending until the checker has the feature in the second
column.

| Row | Missing |
| --- | --- |
| poly | Effect variables such as `{e : effect}` |
| capture | Usage annotations such as `(probe @ 1 : ...)`, which the parser lacks |
| cell | Cells and their `state` writes |
| suspend | Futures and `await` |
| failure | `fail` and a type for no result |
| partial | Recursion, whose unproved termination has the `diverge` effect |
| hidden | Clause values invoked as closures |
| implicit | Default fields, whose `:=` the parser lacks inside groups |
| open | Effect variables |
