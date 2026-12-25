# Construction scenario programs

Each program states one row of [defaults.jsonl](../defaults.jsonl) with
the declarations of [construction and derived defaults](../../spec/07-defaults.md).
Its first line names the row. `retry_count` is the chapter's

```lyren
let retry_count := new u8 with
  | ()       -> 3
  | (n : u8) -> n
```

The [construction replay](../../../../tests/compiler/defaults/README.md)
checks each program with the [next-dialect checker](../../../elaborate/)
and runs each accepted one in the
[reference evaluator](../../../interpret/), which reports the value
`main` returns. A value of a nominal type shows its declaration and
representation, so `retry_count containing 3` reads `retry_count 3`.

| Row | Program | Checked and run |
| --- | --- | --- |
| direct | [direct.lyr](direct.lyr): `main` returns `retry_count ()` | accepted, value `retry_count 3` |
| literal | [literal.lyr](literal.lyr): `main` returns `retry_count 5` | accepted, value `retry_count 5` |
| generic | [generic.lyr](generic.lyr): `a : retry_count := default ()`, and `main` returns `default ()` at `retry_count` | accepted, the same run as direct |
| scalar | [scalar.lyr](scalar.lyr): `main` returns `saved := u8 3` as a `u8` | accepted, value `3` |
| alias | [alias.lyr](alias.lyr): `main` returns `alias ()` | accepted, value `retry_count 3` |
| order | [order.lyr](order.lyr): `traced (a := ..., c := ...)` with logging initializers for b and d | accepted, `logs a,c,b,d` |
| override | [override.lyr](override.lyr): `seeded (seed := 7,)` under `/ log`, whose initializer logs and rolls | accepted, no log, value `seeded (seed 7)` |
| depend | [depend.lyr](depend.lyr): `size (width := 512,)` with `height : u32 := width` | accepted, value `size (width 512, height 512)` |
| derive | [derive.lyr](derive.lyr): `make` derives the default of a record whose initializer acquires a `handle`, and `main` never calls it | accepted, `drops -`: nothing acquired |
| owned | [owned.lyr](owned.lyr): `keep (default ()) (default ())` | accepted, `drops keep,keep` |
| failure | [failure.lyr](failure.lyr): `quad ()`, whose defaults acquire `first` and `second`, then `fail (reason 7)` for c before d's `fourth` | accepted, `drops quad,quad,end`, `failed reason 7`: b then a released once, d never made |
| apply_scalar | [apply_scalar.lyr](apply_scalar.lyr): `saved ()` | rejected type |
| range | [range.lyr](range.lyr): `retry_count 256` | rejected type |
| plain | [plain.lyr](plain.lyr): `count ()` after `new u8` | rejected type |
| unknown | [unknown.lyr](unknown.lyr): `made := default ()` with no type | rejected type |
| missing | [missing.lyr](missing.lyr): `coord ()` while `x : u32` has no initializer | rejected type |
| cycle | [cycle.lyr](cycle.lyr): `a : u32 := b` before `b : u32 := a` | rejected scope |
| duplicate | [duplicate.lyr](duplicate.lyr): two `()` entries | rejected coverage |
| bypass | [bypass.lyr](bypass.lyr): `only 5` with only a unit entry | rejected type |
| self | [self.lyr](self.lyr): the unit entry uses `again`, which returns `default ()` at an alias of the type | rejected type |
| guard | [guard.lyr](guard.lyr): a guard calls `fair (default ())` for a type whose unit entry is random | rejected effect |

Each value of a `new` type that `main` returns is dropped once after `main` ends,
which the run reports as `drops end`. A record of numbers copies, so no run drops one. The checker resolves each `default ()` to
the unit operation of the type its context fixes, a unit entry or a
record's empty input, and the evaluator runs it as `retry_count ()` or
`pooled ()` does. In row owned each call acquires its own `retry_count`,
and `keep` drops both when it returns. Row derive resolves a default
whose initializer acquires a `handle`, and since nothing calls it, the
run acquires nothing; calling it instead reports `drops end,end`. The
acquisition of a nominal resource stands for the allocation of these
rows, which are older than the boxes of the evaluator. In row guard the
random source is `roll : () -> u8 / random`, whose signature names the
effect. In row failure the initializers run in `quad`'s frame,
so both drops count for `quad`, and the failure carries `reason` on to
main's caller, which drops it at the end. Request `D` of the evaluator
names their order, `destroys second,first,reason`, which the
[destruction replay](../../../../tests/compiler/destruction/README.md)
pins for explicit fields in case failing_third.

These rows are pending until the checker or a runner has the feature in
the second column.

| Rows | Missing |
| --- | --- |
| abstract, generic_missing | Abstract result types with default evidence supplied through the generic interface |
| effects | A program only. A default has the effects of the entry that it calls, and the evaluator [runs a box](../../../interpret/storage.md) |
| shared, consume | Copyable nominal values and clause values that capture a handle as a unit entry |
| sealed, private, foreign | Visibility of constructors and representations across modules |

## Ordered products

[Target observations](products.jsonl) cover [ordered product identity,
patterns and recovery](../../spec/02-language.md#labels-spread-and-assignment)
and [field updates](../../spec/26-destruction.md#field-updates).
These scenarios are pending full-language checks. Suite 39 exercises
record construction separately with the ordered, reversed and bare_names
fixtures. The order row skips b and d, then runs their defaults after
the two explicit fields.

## Positional calls

The application rows in [products.jsonl](products.jsonl) use the declarations
in [positional application](../../spec/02-language.md#positional-application).
Suite 39 checks explicit construction and forwarding in its config_inline
and config_value fixtures. [TYP.PROD](../types/products/expected.lyr) checks and runs
the literal, saved, anonymous, custom and unit rows with the next-dialect filters. A
constructor that another module hides and candidates that split by a label are open.
