# Dependent pairs

A pair type `(x : a, b x)` lets the type of the second component depend on
the first. [Chapter 12](../../.x/spec/12-kernel.md#dependent-pairs) gives the
contract that [pairs.lyr](pairs.lyr) and the [kernel](kernel.lyr) implement.

```lyren
let singleton :=
  | (n : nat) : type 0 -> (m : nat, n = m)

let center :=
  | (n : nat) : singleton n -> (n, refl)

let witness :=
  | (n : nat) (p : singleton n) : n = p.0 -> p.1
```

- **Type.** `(x : a, b x)` binds `x` in the second component only. `(a, b)`
  has no label. Either one lives in the maximum of both universes.
- **Pair.** The first component is checked against `a` and the second
  against `b` at the first (E37). So a proof about 4 cannot stand next to 3
  in a `(n : nat, n = n)`.
- **No expected type.** `(u32, bool)` is a pair type, since both components
  are types. `(1, true)` is a pair of that type. An argument that decides an
  implicit input is such a place, so name a dependent pair before
  passing it there. A component without a sort of its own, such as a
  polymorphic function, is rejected (E36).
- **Projection.** `p.0` and `p.1` bind more tightly than application, so
  `f p.0` passes the first component. Any other number is a syntax error
  (E31) and a receiver that is no pair a type error (E37). `p.x` is the component
  with the label `x`.
- **Computation.** `(l, r).0` is `l`. An assumed `p` converts to `(p.0, p.1)`, so
  `refl` proves a law such as `map a a (| x -> x) = (| p -> p)`.
- **Labels.** `(x : a, b)`, `(y : a, b)` and `(a, b)` are three types. A pair
  `(l, r)` without labels fits any of them.
- **More components.** `(a, b, c)` is `(a, (b, c))`, for types and for values.
- **Implicit inputs.** An argument of type `(x : a, b)` fixes the implicit
  inputs in its domain. A fiber fixes one only if it does not depend on `x`.
- **Usage.** A pair uses both of its components and each projection uses the
  whole pair. So an `@ 1` pair allows one projection.
- **Code.** The [specializer](specialize.md) takes no pair as input or result
  of `main`. Every other one reduces to the components that `main` uses.

## Structures

A pair type with labels is a structure: its data come first, and the laws about them are
components like any other.

```lyren
let monoid : type 1 := (
  carrier : type 0,
  op      : carrier -> carrier -> carrier,
  one     : carrier,
  left    : ∀ (x : carrier) -> op one x = x,
  right   : ∀ (x : carrier) -> op x one = x,
)

let sums : monoid := (
  carrier := nat,
  op      := | x y -> x + y,
  one     := 0,
  left    := | x -> refl,
  right   := | x -> refl,
)

let square :=
  | {m : monoid} (x : m.carrier) : m.carrier -> m.op x x

let nine : square {m := sums} 9 = 18 := refl
```

- The labels of a value are those of the type, in its order. Another one is an error at
  the label (E37), and so is `m.unit` where the type has no `unit`. A type cannot have
  one label twice (E33).
- The last component can have a label too. It belongs to the type, so `(x : a, y : b)`
  and `(x : a, z : b)` do not convert to each other.
- Inside of the type a label is a name for the later components. Outside, a component is
  written behind its structure, `m.op x y`. So the laws of two monoids never mix.
- `square x` finds its monoid in the type of `x` if that is `m.carrier` for some `m`. A
  carrier that computes, as `nat` here, does not say whose it is, so name the structure.
- Labels exist in the checker alone. The kernel sees nested pairs, and `m.one` is
  `m.1.1.0` there.

A projection is the transparent call of `| (q : (x : a, b x)) -> q.0` or
`q.1`. The kernel therefore checks the component that the result drops, by
the rule that covers every call. [The mutations](../../../tests/compiler/evidence/mutations.md)
107 to 121 break each premise. The cases of [pairs](../../.x/tests/evidence/pairs/dependent.lyr)
and of [structures](../../.x/tests/evidence/pairs/structures.lyr) pin what the checker
accepts.
