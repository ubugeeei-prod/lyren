# Dependent pairs

A pair type `(x : a, b x)` lets the type of the second component depend on
the first. [Chapter 12](../../.x/spec/12-kernel.md#dependent-pairs) gives the
contract that [pairs.lyr](pairs.lyr) and the [kernel](kernel.lyr) implement.

```lyren
let env.core.num.(nat)
let env.core.proof.(refl)
let env.core.universe.(type)

let singleton : nat -> type 0 :=
  | n -> (m : nat, n = m)

let center : ∀ (n : nat) -> singleton n :=
  | n -> (n, refl)

let witness : ∀ (n : nat) (p : singleton n) -> n = p.0 :=
  | n p -> p.1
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
  with the label `x`. A triple is a pair with a pair on its right, so its
  third component is `p.1.1`. In a tuple of four the third is `p.1.1.0`.
- **Computation.** `(l, r).0` is `l`. An assumed `p` converts to `(p.0, p.1)`, so
  `refl` proves a law such as `map a a (| x -> x) = (| p -> p)`. A component whose
  type is an order converts by that order, so an assumed `x` of `(i : nat, i < n)`
  also converts to `(x.0, l)` for any proof `l : x.0 < n`. Pair eta applies when at
  least one side is an explicit pair, so two assumed variables of `(0 ≤ 0, 0 ≤ 0)`
  each convert to `(refl, refl)` but not directly to each other.
- **Labels.** `(x : a, b)`, `(y : a, b)` and `(a, b)` are three types. A pair
  `(l, r)` without labels fits any of them.
- **More components.** `(a, b, c)` is `(a, (b, c))`, for types and for values.
- **Implicit inputs.** An argument of type `(x : a, b)` fixes the implicit
  inputs in its domain. A fiber fixes one only if it does not depend on `x`.
- **Usage.** A pair uses both of its components and each projection uses the
  whole pair. So an `@ 1` pair allows one projection.
- **Code.** The [specializer](specialize.md) takes no pair as input or result
  of `main`. Every other one reduces to the components that `main` uses.

## Inferring a long pair

In `(a, b, c)`, inference of a finishes before inference of `(b, c)`.
Keeping a call frame for every comma can leave too little space to
reach c. Once the checker records the expected type for the editor,
[`placed`](check.lyr) can make a [tail call](../../.x/spec/s0/nested-calls.md#loops)
to synthesis for pair syntax. Its result has a pair type or a universe.
Neither can need overload selection or implicit arguments. Synthesis
still visits both components and checks an expected pair type.

The [wide pair cases](../../../tests/compiler/evidence/rows.lyr) use 192
components. A change from `nat` to `usage` in the last field of the
expected type must fail at the argument. An unknown name at the end
of a pair of values must fail at that name. The syntax nesting limit
and the reserve for checking a term still apply.

## Finding a hidden difference

The [type printer](display.lyr) visits at most 32 nodes per type. In a
list of primitive types each comma and the field before it use two
nodes. With sixteen copies of `nat` followed by `usage` on one side and
another `nat` on the other, both previews end at the same ellipsis.
The checker reports `At component 17, expected usage, found nat.` when
the parameter ends in `usage` and the argument ends in `nat`.

A constant universe costs a third node for its level. Ten fields of
`type 0` use 30 nodes. If the last field is `type 1`, its two nodes
still fit. If another field follows it, the pair uses one of those nodes
and hides the level. The printer can then report the difference at
component 11.

[The diagnostic](display_rows.lyr) counts from one along the right side
of the pair. It compares the saved labels, the primitive types (`nat`,
`usage`, `u32` and `bool`) and the forms of the other types without running
conversion again. It also skips a field whose label agrees and whose type
on both sides is the same bound variable. This takes one preview node
per variable, just like a primitive type. The checker compares the two
references to the binder. Different variables with the same spelling
stop this scan.

If both pairs begin with the same label and the same closed universe
level, the printer remembers their two keys. For example, in two copies
of `(a : type 0, x : a, z : a)`, both x fields refer to their own a.
Extend x to x0 through x127 as in the
[nested pair check](../../../tests/compiler/evidence/usages.md#nested-pair-types).
If the parameter ends in `z : t` for an outer t, the checker says
`At component 130, expected t, found a.` The scan only pairs the leading
field. It leaves open levels and maxima to the original type previews.

When a hidden field uses that leading key on one side and a primitive
or a constant universe on the other, the printer names the key's role.
After `a : type 0` and fifteen fields of type `a`, a final `a` in place
of `bool` gives `At component 17, expected bool, found type field a.`
This also distinguishes a [field named `nat`](../../../tests/compiler/levels/replay.lyr)
from the primitive `nat` reached through an alias.

When a function returns a pair, the printer can follow its leading type
parameter into the result. It keeps the keys from the inputs and spends
only the preview nodes left after them. With fifteen copies of the
parameter before a final mismatch, it can say
`At result component 16, expected bool, found type parameter a.`
With fourteen copies the last type is still visible. A different label
or a second type binder leaves both previews in place.

If the second component is itself a function, the printer can follow
inputs and fields through the end of the type. Depth counts one
step for each function result or second component, including the result
of the leading type parameter. For example, after eight functions
returning pairs the [diagnostic](../../../tests/compiler/evidence/library.lyr)
can say `At depth 17 through results and second components, expected u32, found bool.`

The same count applies to eight copies of `{x : a} -> (l : a, r : ...)`
after the leading type parameter. Names and labels cost no preview nodes.
The input may be renamed. Both labels and the braces must agree. The
printer follows a named input or field only when the two domains are
matching references or primitives. It stops at another type parameter.

A matching `@ 0` or `@ 1` on a named input spends one node for the
literal. After the type parameter, five copies of
`{x @ 0 : a} -> (l : a, r : ...)` spend 25 nodes. A final
`(v @ 1 : nat) ->` leaves room to show `bool` but hides the level in
`type 0`.

A [usage parameter](../../../tests/compiler/evidence/usages.md#repeated-type-parameters)
can precede the type parameter. The printer checks that the two uses
refer to corresponding binders, even when their names differ. For example,
after `forall (q t : usage) -> forall (a : type 0) ->` and nine inputs
like `(x @ q : a) ->`, it can say
`After 12 inputs, expected u32, found bool.` Each leading usage costs two
nodes and each marked input costs three. With eight inputs, `bool` is
visible but the level in `type 0` is hidden.

The printer looks up each key in its own prefix. For example, with
`(r s : usage)` on the other side, `@ q` and `@ t` can alternate as long
as the other side alternates `@ r` and `@ s` in the same positions. After
512 such repetitions, the printer can say
`After 1027 inputs, expected u32, found bool.`
It checks every mark, including those outside the preview. When the
input types agree but a hidden mark differs, it shows the position of
each binding. For example, add a third usage on each side and change
only the last mark after the 1,024 alternating inputs.
`At input 1029, expected @ h (input 3), found @ q (input 1).`
A visible difference, a free usage or a key that could be captured
keeps both previews.

For a difference in the input itself, the arrow and its written usage
each spend one node before the printer reaches the type. With two usage
parameters and one type parameter, seven marked inputs and one plain
input spend 30 nodes in total. If the next input expects `nat` in place
of `a`, the [diagnostic](../../../tests/compiler/evidence/library.lyr)
says `At input 12, expected nat, found type parameter a.` Without the
plain input, the two types still fit. The marks on the differing input
must agree too.

After sixteen matching fields, a parameter ending in
`m : nat, usage` and an argument ending in `n : nat, nat` give
`At component 17, expected m : nat, found n : nat.` If both labels are `n`,
the first difference is the type at component 18. The same rule applies to
a missing label or a change to the last label. A pair type that goes on
where the other one ends differs at that component. The printer keeps both
previews if the difference is visible or it cannot establish that the
preceding fields agree. The [tests](../../../tests/compiler/evidence/rows.lyr)
cover both an argument (E37) and a declared result (E38).

A long first component can hide the last one in both previews. After an
actual ellipsis the printer follows equally labelled pairs to their last
component. It compares calls, projections and the two visible fields of
a pair in print order. A shared sum or constructor name costs one node.
For example, in `r t (app (k, x)) w` and `r t (app (k, y)) w` the
[comparison](../../../tests/compiler/evidence/places.lyr) passes the
common type `t` and constructors `app` and `k` to reach `x` and `y`.
Only a difference found within the budget prompts another preview
of the last component on both sides. The enclosing keys count
towards the same 32-node limit and keep their scope. This comparison
uses the saved types and does not retry conversion.

When a label hides a free name, the preview marks that use with
`outer`. In `(w : nat, (outer w = w))` the left endpoint comes from
the caller and the right one names the first field. This is display
notation. Rename the caller's variable to write the type in source.
The [CLI cases](../../../tests/compiler/evidence/library.lyr) distinguish
a change of label alone from a change of endpoint. The printer compares
saved references, primitive types, closed universes, applications, paths
and numeric bounds to a bounded depth before saying only labels differ.
For example, `(n : nat, n < 5)` and `(m : nat, m < 5)` differ only in the
label. The [diagnostic checks](../../../tests/compiler/evidence/proofs.lyr)
compare the stored products, coefficients, tails and exact numerals. A
different bound or an unfinished comparison leaves the two previews alone.

Either component can hide a change to a long numeral. If the labels
and the other component agree, the printer compares the endpoints
of an order or an equality with matching carriers. Only the second
component can refer to the pair's own key.
When the previews omit the differing digit, the message gives its
position from the right, the expected digit and the supplied digit.
The [boundary cases](../../../tests/compiler/evidence/proofs.lyr) keep
the last visible digit at 117 places and hide the leading digit at 118.

In the [first component checks](../../../tests/compiler/evidence/proofs.lyr)
the types are `(p : 0 <= m, nat)` and `(p : 0 <= n, nat)`. With
`m` and `n` written as 6 and 5 followed by 117 zeros, both previews
end in the same zeros. The diagnostic identifies digit 118 of the
right endpoints. Changing the second `nat` to `bool` leaves the two
previews alone.

In `((nat, a), b)` the printer reaches `nat` by following the first
component twice. Each step uses one preview node. When the component
scan cannot locate the difference, the printer can follow those first
components through older pairs with matching labels. It reports the
depth separately from a position in a list. For example, the
[repeated pair test](../../../tests/compiler/evidence/shared.lyr) gives
`At depth 3072 in the first components, expected bool, found u32.`

The printer also follows function inputs inside first components and
first components inside function inputs. Each step still costs one node.
For example, after 31 enclosing pairs, `bool -> nat` and `nat -> nat`
both appear as `... -> ...`. The [level tests](../../../tests/compiler/levels/replay.lyr)
expect `At depth 32 through input types and first components, expected bool, found nat.`
The printer stops at different labels or visibility, or a written usage.

## Structures

A pair type with labels is a structure: its data come first, and the laws about them are
components like any other.

```lyren full
let env.core.(
  num.(nat),
  proof.(refl),
  universe.(type),
)

let monoid : type 1 := (
  carrier : type 0,
  op      : carrier -> carrier -> carrier,
  one     : carrier,
  left    : ∀ (x : carrier) -> op one x = x,
  right   : ∀ (x : carrier) -> op x one = x,
)

let sums : monoid := (
  carrier := nat,
  op      :=
    | x y -> x + y,
  one  := 0,
  left :=
    | x -> refl,
  right :=
    | x -> refl,
)

let square : ∀ {m : monoid} -> m.carrier -> m.carrier :=
  | x -> m.op x x

let nine : square {m := sums} 9 = 18 := refl
```

- The labels of a value are those of the type, in its order. Another one is an error at
  the label (E37), and so is `m.unit` where the type has no `unit`. A type cannot have
  one label twice (E33).
- The last component can have a label too. It belongs to the type, so `(x : a, y : b)`
  and `(x : a, z : b)` do not convert to each other.
- [Type queries and diagnostics](display.lyr) show both labels when present.
  In `(nat, y : bool)`, hovering over `y` gives `bool`. An inferred pair
  such as `(x := 1, y := true)` also records the type at each label.
- Inside of the type a label is a name for the later components. Outside, a component is
  written behind its structure, `m.op x y`. So the laws of two monoids never mix.
- `square x` finds its monoid in the type of `x` if that is `m.carrier` for some `m`. A
  carrier that computes, as `nat` here, does not say whose it is, so name the structure.
- Labels exist in the checker alone. The kernel sees nested pairs, and `m.one` is
  `m.1.1.0` there.

A projection of a concrete pair is the transparent call of
`| (q : (x : a, b x)) -> q.0` or `q.1`. Its call record keeps the component
that the result drops. On a neutral operand, both a numeric and a named
projection retain the operand itself. The kernel derives its type and checks
the projection directly. In `t.1.1.0` it therefore checks one chain instead
of a separate transparent call for every prefix. Each projection still
uses the whole pair. The [projection rows](../../../tests/compiler/evidence/rows.lyr)
check a long chain and the single-use rule.

The checker and kernel both use [`component_type`](terms.lyr) for a
second projection. If 32 visits suffice to show that the fiber contains
no variables, it is already the result type. This avoids rebuilding the
tail of the [lock state](../../../tests/dependent/theorems/lock_rules.lyr)
at each projection. A variable anywhere in the fiber, even one outside
the pair, sends it through the usual substitution of `p.0`. So does a
written usage or an unfinished scan. Record cases 60–63 compare a
constant tail with a type and a usage that both depend on the first field.

[The mutations](../../../tests/compiler/evidence/mutations.md)
107 to 121 break each premise. The cases of [pairs](../../.x/tests/evidence/pairs/dependent.lyr)
and of [structures](../../.x/tests/evidence/pairs/structures.lyr) pin what the checker
accepts.
