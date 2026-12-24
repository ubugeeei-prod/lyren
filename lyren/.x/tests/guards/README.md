# Guard scenario programs

Each program binds the predicate of one row of
[guards.jsonl](../guards.jsonl) in the template of
[pure guards](../../spec/06-guards.md). Its first line names the row. A
handle never copies, `use` and `recover` each consume it once and
`select` holds the template's match. `main` supplies the row's subject.

The [guard replay](../../../../tests/compiler/guards/README.md) checks
each program with the [next-dialect checker](../../../elaborate/), and the
[reference evaluator](../../../interpret/) runs each one it accepts. The
evaluator counts guard entries and names the selected body and the
declaration whose call dropped each resource.

| Row | Program | Checked | Run |
| --- | --- | --- | --- |
| skip | [skip.lyr](skip.lyr): `probe` returns true, subject `none` | accepted | no entry, `empty`, nothing to drop |
| commit | [commit.lyr](commit.lyr): `probe` returns true | accepted | 1 entry, `use`, dropped in `use` |
| fallback | [fallback.lyr](fallback.lyr): `probe` returns false | accepted | 1 entry, `recover`, dropped in `recover` |
| local | [local.lyr](local.lyr): `probe` spends a fresh token, false | accepted | 1 entry, `recover`, token dropped in `spend` |
| log | [log.lyr](log.lyr): `probe` logs | rejected effect | |
| dead | [dead.lyr](dead.lyr): `probe` logs, subject `none` | rejected effect | |
| move | [move.lyr](move.lyr): `probe` takes `handle` by value | rejected ownership | |
| unique | [unique.lyr](unique.lyr): `probe` takes `mut handle` | rejected ownership | |
| poly | [poly.lyr](poly.lyr): `probe` passes the pure `ready` to `apply`, whose effects are its predicate's | accepted | 1 entry, `use`, dropped in `use` |
| open | [open.lyr](open.lyr): `probe` has an effect variable that no input fixes | rejected effect | |
| hidden | [hidden.lyr](hidden.lyr): `probe` passes a logging clause to `apply` | rejected effect | |
| failure | [failure.lyr](failure.lyr): `probe` calls `fail` in a branch that never runs | rejected effect | |
| partial | [partial.lyr](partial.lyr): `probe` calls itself in a branch that never runs, with a signature that admits `diverge` | rejected effect | |
| suspend | [suspend.lyr](suspend.lyr): `probe` awaits a future of `true` that it makes | rejected effect | |
| cell | [cell.lyr](cell.lyr): the handle is a `cell u32`, and `probe` writes through its shared loan with `cell.set` | rejected effect | |

These rows are pending until the checker has the feature in the second
column.

| Row | Missing |
| --- | --- |
| capture | Usage annotations such as `(probe @ 1 : ...)`, which the parser reads |
| implicit | Default fields such as `(seed : u32 := random (),)`, which the parser reads |
