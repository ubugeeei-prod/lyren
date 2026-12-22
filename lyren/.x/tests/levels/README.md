# Level scenario programs

Each program realizes one row of [levels.jsonl](../levels.jsonl) under
[universe schemas and conversion](../../spec/11-levels.md) in the
grammar of the [dependent checker](../../../compiler/dependent/). Its
first line names the row. The
[level replay](../../../../tests/compiler/levels/README.md) sends each
program to the checker's CLI filter with request byte D.

| Row | Program | Checked |
| --- | --- | --- |
| levels_successor | [levels_successor.lr](levels_successor.lr): `type 0` declared in `type 1` | accepted |
| levels_cycle | [levels_cycle.lr](levels_cycle.lr): `type u` declared in `type u` | rejected at the body, which has `type (u + 1)` |
| levels_larger | [levels_larger.lr](levels_larger.lr): `nat` declared in `type 1` | rejected at `nat`, which has `type 0` |
| levels_pi | [levels_pi.lr](levels_pi.lr): `forall (a : type u) -> a -> a` declared in `type (u + 1)` | accepted |
| levels_absorb | [levels_absorb.lr](levels_absorb.lr): a type in `type (max (u + 1) (max u 1))` returned in `type (u + 1)` | accepted |
| levels_zero | [levels_zero.lr](levels_zero.lr): a type in `type (max u 1)` returned in `type u` | rejected at the body, which has `type (max u 1)` |
| levels_offset | [levels_offset.lr](levels_offset.lr): a type in `type ((max u v) + 1)` returned in `type (max (u + 1) (v + 1))` | accepted |
| levels_internal | [levels_internal.lr](levels_internal.lr): `forall (u : level) -> type u` declared in `type 0` | rejected at `level` |
| levels_fuel | [levels_fuel.lr](levels_fuel.lr): two constructions of 64 nested function types compared in `same` | blocked by the depth guard (E39) before the conversion is decided |

Function type formation takes the same maxima as `max`. The adjacent
cases `absorb_formation` and `zero_formation` state those of
`levels_absorb` and `levels_zero` as function types.

These rows are pending until the feature in the second column exists.

| Row | Missing |
| --- | --- |
| levels_order | A canonical maximum. Conversion identifies `max u v` with `max v u` (adjacent case `order_conversion`), but the printed interface keeps the written order: `a -> b` over `a : type u` and `b : type v` is in `type (max u v)` and `b -> a` in `type (max v u)`. |
| levels_identity, levels_fresh | Implicit insertion with level inference and generalization. `{u : level}` still takes a positional argument. |
| levels_reflect, levels_strict, levels_max | Bare `type`, level unknowns and their constraints. |
| levels_pair, levels_storage | Dependent pairs. A level cannot fill a runtime input either, nor can a maximum be a value, see the adjacent cases `level_argument` and `max_value`. |
| levels_path, levels_opaque, levels_explicit | Identity types, `refl` and opaque definitions. |
