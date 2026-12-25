# Products in the next-dialect checker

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

A declaration without a signature whose value is `(x := 1, y := 2)` declares a
record. A signature makes that value a constant, so
`let p : (x : u8, y : u8) := (x := 1, y := 2)` is a product as a local `p` is:
`p.x` reads a component, `p` is neither a type nor a constructor, no component may
name the label of an earlier one, and one that needs `p` itself is a cycle of
values, as [named.lyr](../.x/tests/types/products/named.lyr) shows. The rule reads
no type, since `groups.lyr`, the [evaluator](../interpret/products.lyr) and the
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

`config.port` reads the component of a `let settings := new (port : u32, retries : u32)`
too, as [chapter 2](../.x/spec/02-language.md) does. The value of a type of its own
never copies, so the read leaves `config` where it is, and a move takes all of it, as
[fields.lyr](../.x/tests/types/products/fields.lyr) shows. The evaluator reads through
the type in the same way, and so does the generator.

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
`layout packed size`, which the evaluator does not construct either.

No chapter says whether `p.x` reads a component behind constructor clauses, which may
keep an invariant, or through a second type of its own, as in `let t := new r` for
such an `r` or a record `r`. So `hidden_part` in [parts.lyr](parts.lyr) makes both
unsupported, while a label that none of them has is a type error. A loan that such a
value holds has no known part in the type of a function's result, so a move of what it
lends is unsupported while the value lives. A default in `new (w : u8, h : u8 := 3)` is
unsupported in the type itself.

An update of a component is unsupported. So are moving
a component that does not copy out of `p`, a `mut` input of one, one lent from a
product in a packed record, and components of which only some have a label, a type whose
component names an earlier label, as `(n : nat, i : fin n)`, and a component that
states its type in a constant with a signature, as `x : u8 := 1` in
`let p : (x : u8,) := (x : u8 := 1,)`, since no chapter says what it means there.

`let pair := (u8, u8)` is a product of two constructors, which
full Lyren also reads as a type, so `pair` as a type is unsupported.

A type may hold one component many times over, as when each local is a pair of
the one before. A walk over such a type counts four steps for each component,
so a type of a hundred thousand of them ends with `limit steps`.
