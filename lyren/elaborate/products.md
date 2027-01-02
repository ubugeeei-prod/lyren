# Products in the Lyren checker

What the [checker](README.md) asks of products that no record declares, beside the
[other rules](rules.md). [products.lyr](products.lyr) checks them.

`(t, u)` is the type of `(a, b)`, and `(t,)` that of `(a,)`, as
[chapter 2](../.x/spec/02-language.md#products-sums-and-nominal-identity)
says, while `(t)` is `t`. Two products are one type when they have as many
components and each agrees with the one in its position, so `(a, (b, c))`,
`((a, b), c)` and `(a, b, c)` are three types. The components run once each,
from left to right. A known type gives each component its own, so `(3, 4)` is
a `(u8, u32)`, and a component of another type is a type error at that
component, as [TYP.PROD](../.x/tests/types/products/components.lyr) shows. A
product copies when each of its components does.

`(x := a, y := b)` is a product with labels and `(x : t, y : u)` its type, as
[chapter 2](../.x/spec/02-language.md#labels-spread-and-assignment) says. The
labels, their order and whether there are any are a part of the type, as
[named.lyr](../.x/tests/types/products/named.lyr) shows: no expected type moves
a component to its label, and `(1, 2)` is no `(x : u8, y : u8)`. A component
with another label, or without one where the type has it, is a type error at
that component. So is a second component with a label in a value. In a type it
is a second name, which is a scope error. A type parameter in such a type stands
for types alone. A record is a type of its own, so neither `point (x := 1)` nor
its type is a product with the same labels. `join` keeps the labels of its
children, see [rules.md](rules.md).

A declaration whose value is `(x := u8 1, y := u8 2)` is a constant, with a signature
or without one, as
[chapter 7](../.x/spec/07-defaults.md#values-at-module-scope) says. So `p` is a product
as a local `p` is: `p.x` reads a component, `p` is neither a type nor a constructor,
no component may name the label of an earlier one, and one that needs `p` itself is a
cycle of values, as [named.lyr](../.x/tests/types/products/named.lyr) and
[measures.lyr](../.x/tests/types/stability/measures.lyr) show. A record has a component
that states its type, as `(x : u8 := 1, y := x)`. The metadata of an
[export](../.x/spec/35-abi.md#binding-and-target-selection) has none and still
declares a record, see [bindings.lyr](bindings.lyr).

The rule reads no type, since `groups.lyr`, the
[evaluator](../interpret/products.lyr) and the
[generator](../generate/collect.lyr) decide it before they know one: each component
is a name, `:=` and an expression. A change of it has to change all of them. So a
signature that names a record makes a constant too.

## Expected records

Where the type expected is a record, `(port := 80,)` is `settings (port := 80,)`, as
[chapter 7](../.x/spec/07-defaults.md#expected-record-type) says, in a constant, a
local, an argument, a result, a field, a payload or an element alike. The same holds
of `new (w : u8, h : u8)` without constructor clauses.
[record_literals.lyr](record_literals.lyr) checks the fields by the rules of that
application, and the effects of the defaults left out join the computation. The first label makes it such a literal and says
nothing else: no declaration is looked up by its labels, so without that type the
literal is a product, and a name bound to a product stays one. `()` is no record,
and a type with constructor clauses takes no literal, both a type error, as
[expected.lyr](../.x/tests/types/products/expected.lyr) shows. The tree does not tell
what such a literal makes, so request `E` names the declaration for the evaluator and
the generator, see [the table](README.md).

`settings e` takes a literal, `()`, or any expression whose type is the labeled product
of `settings`'s fields—behind a `match`, a `let` block, a local binding or a call. In the
direct literal and `()` forms, omitted fields run their declared defaults; otherwise the
checker checks `e` against the labeled product type of the record's fields, and the
evaluator, generator and `next_coda` hand its components directly into the record without
double ownership, see
[made_elsewhere.lyr](../.x/tests/types/products/made_elsewhere.lyr).

## Names for a product

`let pair := (u64, u64)` gives the type a name, as `let word := u64` does
([chapter 2](../.x/spec/02-language.md)). It makes no new type, so `(1, 2)` is a `pair`. A
tuple of values looks the same, so [named_products.lyr](named_products.lyr) asks each part:
`(u32, option u32)` is a type, and `(8, 16)` and `(u32 8, 16)` are values. An applied type
gets a name the same way, as in `let words := list u32` or `let parsed := result u32 u8`, if
all its arguments are types. `meter (u32 3)` has a value there and stays a call. A name for
`mut t` is unsupported, and so is an applied type with a function type in it. A sum that
holds itself through such a name, as `node (u32, forest)` with `let forest := list tree`, is
unsupported recursion, so write `list tree` there. A block has no names for types. See
[TYP.IDENT.065–086](../.x/tests/types/identity/applied_names.lyr). A part can be a
function type, an applied type or another such name. Give a product that contains a
function type a [type annotation](../.x/spec/05-bars.md#leading-clause-bars), as in
`let step : type := (u32 -> u32, option pair)`. A function value in a product starts
with a bar, as in `(| n -> n * 10, some (4, 2))`. See
[TYP.PROD.260 to 269](../.x/tests/types/products/aliases.lyr).

## Expected numbers

Where the type expected is a type that `new` makes of a number type, a numeral is the
application of its constructor: after `let yen := new u32` the 1200 in
`let price : yen := 1200` is `yen 1200`, as R124 asks. It has to fit the number type.
[price.lyr](../../tests/elaboration/rules/numbers/price.lyr) shows it in a constant and in
arguments. A type with constructor clauses takes no numeral, and a name that is bound to
a number stays one, both a type error. Request `E` names the declaration here, too.

## Labels and selections

A record of a component in [types.lyr](types.lyr) holds the node that spelled
its label first in the unit. So two labels are one when their words are, and a
type compares and prints without a walk over the source.

`p.x` selects the component `x` as [rules.md](rules.md) says of a field: one that
copies is read by value, and a `ref` input borrows it, a part of `p`, for the call.
The loans in the other components stay with `p`, see [parts.lyr](parts.lyr), whose
`labeled_parts` gives the fields of a record and the components of a product alike.
A label that the product lacks is a type error at the member, and no function in
scope fills the gap, as [selections.lyr](../.x/tests/types/products/selections.lyr)
shows.

The same list tells an immediately applied clause the type of its input.
In `(| n -> n + 1) p.value`, a field of `packet u8` gives the clause
a byte even if another call reads a `packet u16`. Reading the type leaves
the projection to check the loan and any move at the argument. See
[INF.APP.416–420](../.x/tests/inference/application/loans.lyr).

Inside a [packed record](layouts.md#explicit-layouts), a path such as `t.q.b`
may copy the value of `b`. A `ref` or `mut` input may borrow it only when its
written type has alignment one. The checker follows the selection to the
component's own type, even when another product uses the same label.
Borrowing [the whole product](../../tests/compiler/judgments/cases/packed_product.lyr)
is unsupported while its alignment is unknown.

`config.port` reads the component of a `let settings := new (port : u32, retries : u32)`
too, as [chapter 2](../.x/spec/02-language.md) does. The value of a type of its own
never copies, so the read leaves `config` where it is, and a move takes all of it, as
[fields.lyr](../.x/tests/types/products/fields.lyr) shows. The evaluator reads through
the type in the same way, and so do the generator and `next_coda`. A field may be a cell
that owns a vec or a box, as [cell_fields.lyr](../.x/tests/types/products/cell_fields.lyr)
shows.

A pattern `(p, q)` has a pattern for each component, in an arm, under a
constructor and as an input, as the
[cases of patterns](../.x/tests/types/products/patterns.lyr) show. As an input
it takes one product: `| (x : u8, y : u8) -> x` is a function of a `(u8, u8)`,
not of two octets. Under a signature its names may leave their types out.
Without one each has to state its type or stand in a pattern that does, as
`((x, y) : (u8, u8))`. A type after a pattern has to be the type there and
tests nothing, as
[chapter 4](../.x/spec/04-typed-clauses.md#pattern-annotations) says. A pattern
of another length is a type error, and so are labels against a product without
them and positions against one with labels. `(x := p, y := q)` takes a product with
labels apart, in a match, an input or a `let`. It names every label in the order of the
type, as [chapter 2](../.x/spec/02-language.md#labels-spread-and-assignment) asks:
another label, one too many and a second `x` are type errors.

The type of such an input is made of what its parts state. A part that takes a
function with fewer effects than the signature gives it is an effect error, as
[EFF.ROW](../.x/tests/effects/rows/places.lyr) shows, and a type after the
pattern that says more than a part is a type error at that part. So neither
hides what the function does. A part may state more effects.

A pattern `t p` opens a value of `let t := new r;`, as `user_id n` does, and `p`
matches the `r` that it holds. For a record `p` takes the fields by their labels,
as in `point (x := a, y := b)`. The constructor of another type is a type error,
an alias of `t` opens the same values, and a local named `t` makes the pattern
unsupported. The match takes the value, which moves, as
[TYP.IDENT](../.x/tests/types/identity/openings.lyr) shows. A type whose value owns
storage, one with constructor clauses and a loan of a value open nothing yet.

A match splits a product into its components, and a value of its own type into what
it holds, so `(true, _)` and `(_, true)`
leave `(false, false)` without an arm, a coverage error.

A product may be the payload of a constructor of a
[declared sum](declarations.md). Its components may name the sum itself, as in
`node (u32, list)`, but none may hold a loan or a cell.

A later component of a product with labels may name an earlier `nat` component as
an index, as in `(n : nat, i : fin n)` or `(n : nat, xs : array u8 n, i : fin n)`.
Each label comes into scope only for the components that follow it, shadowing any
outer binding of the same name. Construction substitutes the supplied natural
into later component types. A pattern opens each dependent component with a
fresh natural parameter. See
[labeled_patterns.lyr](../.x/tests/types/products/labeled_patterns.lyr).

Projecting `p.n` yields plain `nat`. For a local with a written type and an
immutable tuple literal, a projection can also use an earlier length:

```lyren
let p : (n : nat, xs : array u8 n, i : fin n) :=
  (n := 3, xs := [4, 6, 7], i := 2);
p.xs[p.i]
```

Here `p.xs` has type `array u8 3` and `p.i` has type `fin 3`. A path can
reach another tuple literal inside the first. Each length that the selected
type uses must be a closed numeral or a declared natural with that numeral as
its value. The [projection](parts.lyr) follows the binding, the labels and
the declaration marked in the initializer. A different `n` in scope at the
read cannot supply the length. See
[projections](../.x/tests/evaluation/programs/projections.lyr)
and [declared numbers](../.x/tests/types/indices/constants.lyr).

For an input, an alias or a mutable local, use a pattern to open the
dependent components of an owned value. A projection with a length still
bound inside the tuple is unsupported. So are writing or exclusively
borrowing a label that another component uses, exclusively borrowing a
dependent component, and destructuring a `mut` loan of a dependent product.

## A field that gives a length

```lyren full
let env.core.(
  array.(array),
  mem.(ref),
  num.(u32),
)

let row := (
  size  : u32,
  items : array u32 size,
)

let last : ref row -> u32 :=
  | (size := n, items := xs) when 0 < n -> xs[n - 1]
  | _                                   -> 0

let main :=
  | () -> last (row (size := 2, items := [3, 4]))
```

[own_lengths.lyr](own_lengths.lyr) gives such a field a number of its own in the type,
as for the `n` of a product. The field may be a `nat` or an unsigned integer.

- **Construction.** A later field is checked against its type with the number that the
  field was given: a numeral, `u32 2`, a declared number, the name of a local, or the
  initializer where the construction leaves the field out. The name that a pattern gave
  the number also fits the array beside it. Any other value is a number that nobody
  knows, so no array fits it.
- **Patterns.** Each pattern opens the record with a new number, which the name of the
  field stands for. So a guard on it proves an index, and the arrays of two records
  differ in length until a guard says `n = m`.
- **Writes.** A whole record takes the place of another one, whatever their lengths are.
  Neither the number nor what depends on it can be written, exchanged or lent
  exclusively by a path. A pattern can lend the array as `(xs : mut (array u32 n))`,
  which keeps its length.

Reading such an array as `r.items`, a spread of such a record and its use as the fields
of a `row` parameter are unsupported. No chapter says how a record holds in line an
array whose length only the program knows, so its size, its alignment and its offsets
are unsupported, too. See [the cases](../.x/tests/evaluation/programs/own_lengths.lyr),
[what they refuse](../.x/tests/evaluation/programs/own_length_refusals.lyr) and the
[attacks](../../tests/soundness/types/own_length_write.lyr).

## Values with their types

`(e : t)` is `e` checked against `t`, and `(x : u32, y : u32)` can be a pair of two such
values. The parse filter writes the binding that
[chapter 4](../.x/spec/04-typed-clauses.md#pattern-annotations) names, in
[ascriptions.lyr](ascriptions.lyr). So the checker, the evaluator and the generators read
nothing new, and an owner moves once:

| Source | What they read |
| --- | --- |
| `(e : t)` | `(let v : t := e; v)` |
| `(x : t, y : u)` with inputs `x` and `y` | `((let v : t := x; v), (let w : u := y; w))` |

No source spells `v` and `w`. With a comma the same signs declare a record or give a
product type, where `x` and `y` are labels. The filter reads no types, so what binds the
names decides:

- Without a comma there is no product and no label, so `(k : u32)` is always a value.
- In a product a name is a value if an input, a pattern or a `let` around it binds it. A
  name of the top level is a label, as in `let point := (x : u32, y : u32)`, also if `x` is
  declared.
- What is no name, as in `(3 : u8, 4 : u8)` or `(f x : u32, 1)`, is a value.
- One value makes the whole product one of values, as in `(y : u32, true : bool)`.
- In a signature, a pattern, a sum, braces and a function type the signs keep their meaning.

An ascribed place is a value too. So no call writes to `n` through `(n : u32)`, and
`look (b : box u32)` takes the box from `b` where `look b` borrows it.
[TYP.MATCH.456–471 and 481–482](../.x/tests/types/matches/ascriptions.lyr) show these
rules.

## Spreads

`(..p, y := e)` has the components of `p` and `y`, as
[chapter 2](../.x/spec/02-language.md#labels-spread-and-assignment) says. The parse
filter writes them out in [spreads.lyr](spreads.lyr), so the checker, the evaluator and
the generator read a product without a spread:

| Source | What they read |
| --- | --- |
| `(..p, y := e)` with `p := (x := 1, y := 2)` | `(x := p.x, y := e)` |
| `point (..p, y := e)` with a `p` of the record `point` | `point (x := p.x, y := e)` |
| `(..p, x := e)` with the same `p` | `(let b := p.y; (x := e, y := b))` |
| `point (..p, x := e)` | `(let b := p.y; point (x := e, y := b))` |
| `(..p, 0)` with `p := (2, 1)` | `(let (a, b) := p; (a, b, 0))` |
| `(..f (), y := e)` | `(let s := f (); (..s, y := e))` |

No source spells `a`, `b` and `s`, the names that the filter gives.

- A component after the spread replaces the one of its label in its place, so nothing
  reads or moves that field of `p`.
- All components run in the order of the source, and a spread reads its fields where it
  stands. So the fields of `p` behind the place of `e` are read before `e` runs, see
  [spread_order.lyr](spread_order.lyr). An owner among them has moved, and `e` cannot
  use it any more. If `e` is a name, a path, a number or a text, nothing runs and the
  product stays as in the first two rows.
- Two spreads with one label are an error at the second, unless a component after both
  has that label. So are two components that replace one label, one that stands out of
  the order of the labels and one that stands before the spread of its label.
- A record, a type of its own and constructor clauses check what they get as if the
  program had written it. So a spread gives no way around a clause that a type has for
  its values, and a field too many or too few is the error of the record.

The filter reads no types. It takes the labels from the source, in
[shown_labels.lyr](shown_labels.lyr): from the product or the call of a record that a
name is bound to, or from the type at the name, in its signature or of the function
that is called. A product pattern in a clause input follows the product in the
signature, one position or matching label at a time. In `(p, n)` against
`(point, u8)`, `..p` spreads the fields of `point`. A label never binds the name
of a field, as [TYP.PROD.224–226](../.x/tests/types/products/labeled_patterns.lyr)
show. A product pattern of a `let` can follow either its written type or the
corresponding product in the value. In `let (p, n) := (point (x := 3, y := 4), 8)`,
`..p` still has the labels of `point`. A binder hides an outer name even where
its source gives no labels. See
[TYP.PROD.228–232](../.x/tests/types/products/labeled_patterns.lyr).

If the name is bound to a `match`, the filter looks through its arms in order.
The first body that shows the labels supplies them for the spread. The checker
still requires all arms to agree on the result type. In
[TYP.PROD.316](../.x/tests/types/products/spread_defaults.lyr), the first arm
returns a pattern variable and the second returns a parameter whose signature
gives the labels.

A field counts whether it has a default or not, as in `(floor : i8, moved : u64 := 0)`.
What the spread supplies keeps its default from running, and a default fills a field
that `p` lacks, see [TYP.PROD.300–314](../.x/tests/types/products/spread_defaults.lyr).
A default without a type, as in `i := inner (y := 2,)`, names its field but not the
labels of `i`, so `..o.i` stays unsupported there. In a function for all types `t` the
spread of a `held t` is unsupported as well if it moves a field of type `t`, as
`held (item := h.item, n := 6)` is. A type of its own has no defaults yet: `new (a : u8 := 1,
b : u8)` is an unsupported type.
A record, `ref` and `mut` lead to the product, and so does a path as `p.from`.
Another value, as `f ()` in `(..f (), x := 1)`, gets a name in front of the product if
only numbers and texts stand before the dots, and then its labels come from what `f`
gives ([TYP.PROD.317 and 320](../.x/tests/types/products/spread_values.lyr)). Everything
else stays an unsupported expression: such a value behind a component that runs or
reads something, a spread of a product with a spread, a pattern without a visible product, a generic value and a
product without labels after a component that runs something.
The programs in [tests/elaboration/rules/products](../../tests/elaboration/rules/products/filled.lyr)
show each rule.

## Not yet

No chapter says whether a component that has to be a loan borrows a place by
itself, as an argument does, so that is unsupported, unless it is a
[field](rules.md) of the place. So are an input `(p, q)` that is a loan of a
product, `=` on products, a component by its position, as `p.0`, where a pattern
takes the product apart, and labels in an input without a signature, as in
`| ((x := n, y := m) : point) -> n`: a match takes a record apart, which such a
clause is not.

A literal at an input `ref size` or `mut size` is unsupported, since chapter 7 asks for
a record type and does not say whether that is what a loan input lends, while
`f (size (w := 1, h := 2))` lends the new record. So is one at
`layout packed size`, whose values a name for that type makes.

No chapter says whether `p.x` reads a component behind constructor clauses, which may
keep an invariant, or through a second type of its own, as in `let t := new r` for
such an `r` or a record `r`. So `hidden_part` in [parts.lyr](parts.lyr) makes both
unsupported, while a label that none of them has is a type error. A loan that such a
value holds has no known part in the type of a function's result, so a move of what it
lends is unsupported while the value lives. A default in `new (w : u8, h : u8 := 3)` is
unsupported in the type itself.

An update of a component is unsupported. So are moving a component that does
not copy out of `p`, a product with labels on only some components, and a component
that states its type in a constant with a signature, as `x : u8 := 1` in
`let p : (x : u8,) := (x : u8 := 1,)`, since no chapter says what it means there.

`let pair := (u8, u8)` is a product of two constructors, which
full Lyren also reads as a type, so `pair` as a type is unsupported.

A type may hold one component many times over, as when each local is a pair of
the one before. A walk over such a type counts four steps for each component,
so a type of a hundred thousand of them ends with `limit steps`.
