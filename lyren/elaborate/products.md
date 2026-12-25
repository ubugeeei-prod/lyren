# Products in the next-dialect checker

What the [checker](README.md) asks of products without labels, beside the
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
them.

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

No chapter says how a product matches through a loan, nor whether a component
that has to be a loan borrows a place by itself, as an argument does, so both
are unsupported. So are `=` on products, a component by its position, as `p.0`,
where a pattern takes the product apart, a product with labels that no record
declares, and labels in an input without a signature, as in
`| ((x := n, y := m) : point) -> n`: a match takes a record apart, which such a
clause is not. `let pair := (u8, u8)` is a product of two constructors, which
full Lyren also reads as a type, so `pair` as a type is unsupported.

A type may hold one component many times over, as when each local is a pair of
the one before. A walk over such a type counts four steps for each component,
so a type of a hundred thousand of them ends with `limit steps`.
