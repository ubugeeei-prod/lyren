# Recursion scenario programs

Each program realizes one row of [recursion.jsonl](../recursion.jsonl)
under [recursive groups and productivity](../../spec/08-recursion.md).
Its first line names the row. The
[recursion replay](../../../../tests/compiler/recursion/README.md) checks
each program with the
[group filter](../../../elaborate/README.md#recursive-groups), and the
next-dialect checker reads only a unit whose groups the filter accepts.

| Row | Program | Checked |
| --- | --- | --- |
| recursion_negative | [recursion_negative.lr](recursion_negative.lr): `node (tree -> nat)` | rejected positivity at the domain's `tree` |
| recursion_double | [recursion_double.lr](recursion_double.lr): `node ((tree -> nat) -> nat)` | rejected positivity at the inner `tree` |
| recursion_alias | [recursion_alias.lr](recursion_alias.lr): `node hide` with `hide := tree -> nat` | rejected positivity at `tree` in `hide` |
| recursion_unknown | [recursion_unknown.lr](recursion_unknown.lr): `node (f (tree f))` for a parameter `f : type -> type` | rejected positivity at `tree` inside `f` |
| recursion_mutual | [recursion_mutual.lr](recursion_mutual.lr): `a` holds `b`, `b` holds `a -> nat` | rejected positivity at `a` in `b` |

These rows are pending until the feature in the second column exists.

| Row | Missing |
| --- | --- |
| recursion_tree, recursion_field | The checker reads no sums, so a unit whose groups pass stops there. |
| recursion_subterm, recursion_same, recursion_runtime, recursion_mutual_down, recursion_escape | Termination of recursive function groups. |
| recursion_guard, recursion_forced, recursion_helper, recursion_mutual_stream, recursion_bad_stream | Productivity of corecursive groups. |
| recursion_prefix | Paths and conversion in the next-dialect checker. |
