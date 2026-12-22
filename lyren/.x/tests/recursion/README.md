# Recursion scenario programs

Each program realizes one row of [recursion.jsonl](../recursion.jsonl)
under [recursive groups and productivity](../../spec/08-recursion.md).
Its first line names the row. The
[recursion replay](../../../../tests/compiler/recursion/README.md) checks
each program with the
[group filter](../../../elaborate/README.md#recursive-groups). The
next-dialect checker reads only a unit whose groups the filter accepts,
and the [reference evaluator](../../../interpret/) runs each program the
checker accepts.

| Row | Program | Checked |
| --- | --- | --- |
| recursion_negative | [recursion_negative.lr](recursion_negative.lr): `node (tree -> nat)` | rejected positivity at the domain's `tree` |
| recursion_double | [recursion_double.lr](recursion_double.lr): `node ((tree -> nat) -> nat)` | rejected positivity at the inner `tree` |
| recursion_alias | [recursion_alias.lr](recursion_alias.lr): `node hide` with `hide := tree -> nat` | rejected positivity at `tree` in `hide` |
| recursion_unknown | [recursion_unknown.lr](recursion_unknown.lr): `node (f (tree f))` for a parameter `f : type -> type` | rejected positivity at `tree` inside `f` |
| recursion_mutual | [recursion_mutual.lr](recursion_mutual.lr): `a` holds `b`, `b` holds `a -> nat` | rejected positivity at `a` in `b` |
| recursion_same | [recursion_same.lr](recursion_same.lr): `same : u32 -> u32` calls `same n` | rejected termination at the call |
| recursion_runtime | [recursion_runtime.lr](recursion_runtime.lr): the same call under `u32 -> u32 / diverge` | groups `diverge same`, checker accepted, `main` gives 7 without the call |
| recursion_escape | [recursion_escape.lr](recursion_escape.lr): `run` hands `run caller` to its input `caller` | rejected termination at the escaping `run` |
| recursion_forced | [recursion_forced.lr](recursion_forced.lr): `let rest := ones ()` before `cons (1, rest)` | rejected productivity at the call in the `let` |
| recursion_helper | [recursion_helper.lr](recursion_helper.lr): `guard (ones guard)` for an input `guard : lazy stream -> stream` | rejected productivity at the call that `guard` receives |
| recursion_bad_stream | [recursion_bad_stream.lr](recursion_bad_stream.lr): one arm `cons (n, numbers n)`, the other `numbers n` | rejected productivity at the second arm's call |

These rows are pending until the feature in the second column exists.

| Row | Missing |
| --- | --- |
| recursion_tree, recursion_field, recursion_subterm, recursion_mutual_down | The checker reads no sums, so a unit whose groups pass stops there. The group filter already finds them inductive or total, see the adjacent cases. |
| recursion_guard, recursion_mutual_stream | The same: the group filter finds such streams productive, see the adjacent cases guarded and mutual_guarded, and the checker reads neither sums nor `lazy`. |
| recursion_prefix | Paths and conversion in the next-dialect checker. |
