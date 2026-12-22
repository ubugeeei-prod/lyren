# Construction scenario programs

Each program states one row of [defaults.jsonl](../defaults.jsonl) with
the declarations of [construction and derived defaults](../../spec/07-defaults.md).
Its first line names the row. `retry_count` is the chapter's

```lr
let retry_count := new u8 with
  | ()       -> 3
  | (n : u8) -> n
```

The [construction replay](../../../../tests/compiler/defaults/README.md)
checks each program with the [next-dialect checker](../../../elaborate/).
It checks types, selection and identity. Nothing runs a program yet, so
the value an accepted row observes, such as `retry_count containing 3`,
still awaits an evaluator.

| Row | Program | Checked |
| --- | --- | --- |
| direct | [direct.lr](direct.lr): `retry_count ()` at type `retry_count` | accepted |
| literal | [literal.lr](literal.lr): `retry_count 5` | accepted |
| scalar | [scalar.lr](scalar.lr): `u8 3` at type `u8` | accepted |
| alias | [alias.lr](alias.lr): `alias ()` at type `retry_count` | accepted |
| apply_scalar | [apply_scalar.lr](apply_scalar.lr): `saved ()` | rejected type |
| range | [range.lr](range.lr): `retry_count 256` | rejected type |
| plain | [plain.lr](plain.lr): `count ()` after `new u8` | rejected type |
| duplicate | [duplicate.lr](duplicate.lr): two `()` entries | rejected coverage |
| bypass | [bypass.lr](bypass.lr): `only 5` with only a unit entry | rejected type |

These rows are pending until the checker or a runner has the feature in
the second column.

| Rows | Missing |
| --- | --- |
| generic, abstract, unknown, generic_missing | The generic `default` and its evidence |
| derive, owned, shared, effects, self, consume, guard | Derived dictionaries, ownership of results and effects through them |
| sealed, private, foreign | Visibility of constructors and representations across modules |
| order, override, depend, missing, cycle, failure | Labeled products with field initializers and an evaluator |
