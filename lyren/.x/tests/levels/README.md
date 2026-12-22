# Level scenario programs

Each program realizes one row of [levels.jsonl](../levels.jsonl) under
[universe schemas and conversion](../../spec/11-levels.md) in the
grammar of the [dependent checker](../../../compiler/dependent/). Its
first line names the row. The
[level replay](../../../../tests/compiler/levels/README.md) sends each
program to the checker's CLI filter with request byte T and keeps the
printed type of an accepted program's last declaration.

| Row | Program | Checked |
| --- | --- | --- |
| levels_successor | [levels_successor.lr](levels_successor.lr): `type 0` declared in `type 1` | accepted, `type 1` |
| levels_cycle | [levels_cycle.lr](levels_cycle.lr): `type u` declared in `type u` | rejected at the body, which has `type (u + 1)` |
| levels_larger | [levels_larger.lr](levels_larger.lr): `nat` declared in `type 1` | rejected at `nat`, which has `type 0` |
| levels_identity | [levels_identity.lr](levels_identity.lr): the chapter's `id`, declared `forall {u : level} -> forall {a : type u} -> forall (x : a) -> a` with the clause `\| (x : a) -> x`, used as `id nat` and `id (type 0)` | accepted, `small` in `type 0` with u as 1 and `larger` in `type 1` with u as 2 |
| levels_pi | [levels_pi.lr](levels_pi.lr): `forall (a : type u) -> a -> a` declared in `type (u + 1)` | accepted |
| levels_path | [levels_path.lr](levels_path.lr): `path x y` for `x y : a` and `a : type u` declared in `type u` | accepted |
| levels_order | [levels_order.lr](levels_order.lr): types in `type (max u v)` and `type (max v u)` | accepted, both printed as `type (max u v)` |
| levels_absorb | [levels_absorb.lr](levels_absorb.lr): a type in `type (max (u + 1) (max u 1))` returned in `type (u + 1)` | accepted, the input printed in `type (u + 1)` |
| levels_zero | [levels_zero.lr](levels_zero.lr): a type in `type (max u 1)` returned in `type u` | rejected at the body, which has `type (max 1 u)` |
| levels_offset | [levels_offset.lr](levels_offset.lr): a type in `type ((max u v) + 1)` returned in `type (max (u + 1) (v + 1))` | accepted |
| levels_internal | [levels_internal.lr](levels_internal.lr): `forall (u : level) -> type u` declared in `type 0` | rejected at `level` |
| levels_fuel | [levels_fuel.lr](levels_fuel.lr): two constructions of 64 nested function types compared in `same` | blocked by the depth guard (E39) before the conversion is decided |
| levels_explicit | [levels_explicit.lr](levels_explicit.lr): `refl` declared in `path x x` | accepted by conversion, without proof search |

Function type formation takes the same maxima as `max`. The adjacent
cases `absorb_formation`, `zero_formation` and `order_formation` state
those of `levels_absorb`, `levels_zero` and `levels_order` as function
types.

These rows are pending until the feature in the second column exists.

| Row | Missing |
| --- | --- |
| levels_fresh | Generalization of a signature without written levels. |
| levels_reflect, levels_strict, levels_max | Bare `type`, level unknowns and their constraints. |
| levels_pair, levels_storage | Dependent pairs. A level cannot fill a runtime input either, nor can a maximum be a value, see the adjacent cases `level_argument` and `max_value`. |
| levels_opaque | Opaque definitions and lemmas about them. Path types and `refl` exist. |
