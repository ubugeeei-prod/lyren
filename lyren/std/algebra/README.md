# Algebra

Laws and structures as values. The [plan](../functional.md#structures) says
what follows.

## Operations with laws

[algebra.lyr](algebra.lyr) is the first module of the
[functional library](../functional.md#laws). It follows path.lyr. A law is a
type, and a structure is an operation next to the proofs of its laws.

| Name | Meaning |
| --- | --- |
| `associative f`, `commutative f`, `idempotent f` | Laws of an operation `f : a -> a -> a` |
| `left_unit f e`, `right_unit f e` | `e` changes nothing on that side |
| `semigroup a` | An associative operation, `(f, law)` |
| `monoid a` | A semigroup with a unit, `(semigroup, (e, (left, right)))` |
| `combine m`, `empty m` | The operation and the unit of a monoid |
| `first a`, `last a` | The semigroups that keep the first or the last value |
| `flipped m` | The monoid with its inputs exchanged |
| `units_agree` | A left unit equals every right unit of the same operation |

A proof by calculation is a pipeline. Each stage names the next term and the
reason. Save this as `units.lyr` and run `lyr check --dependent units.lyr`.
The first step uses the right unit law backwards to reach `f e i`. The second
uses the left unit law to reach `i`.

```lyren dependent
let env.core.universe.(level, type)

let env.std.proof.path.(start, symm, to)

let left_unit : ∀ {u : level} {a : type u} -> (a -> a -> a) -> a -> type u :=
  | f e -> ∀ (x : a) -> f e x = x

let right_unit : ∀ {u : level} {a : type u} -> (a -> a -> a) -> a -> type u :=
  | f e -> ∀ (x : a) -> f x e = x

let units_agree :=
  | {u : level} {a : type u} {f : a -> a -> a} {e : a} (left : left_unit f e) {i : a}
    (right : right_unit f i) : e = i ->
    start e
      |> to (f e i) (symm (right e))
      |> to i (left i)
```

[undo.lyr](../../../tests/dependent/algebra/undo.lyr) has a chain of five stages.
In [regroup.lyr](../../../tests/dependent/algebra/regroup.lyr) a law changes the
type of a value, and the compiled program holds no trace of the proof:

```sh
# Imports come first, so this replaces the header of regroup.lyr.
{ echo 'let env.core.num.(nat, u32)'
  cat lyren/std/proof/path.lyr lyren/std/algebra/algebra.lyr
  sed '/^let env\.core\.($/,/^)$/d' tests/dependent/algebra/regroup.lyr
} > unit.lyr
lyr check --dependent unit.lyr
```

- **Pairs, not records.** The fragment has no records yet, so the parts have
  no names: `m.0.0` is the operation of a monoid.
- **No function composition.** `| x -> f x` does not convert to `f` here, so
  composition is no checked monoid.
- **Long chains are expensive.** The checker stops without a verdict when its
  fuel runs out. path.lyr, algebra.lyr and undo.lyr together use half of it. So
  keep a unit to a few long chains.
