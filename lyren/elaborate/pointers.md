# Raw pointers

What the [checker](README.md) asks of the operations on raw pointers and on the registers
of a device, by [chapter 23](../.x/spec/23-provenance.md). [pointers.lyr](pointers.lyr)
gives them their types, and the [evaluator](../interpret/pointers.md) checks each access of
a run.

## Making and using one

`ptr t` is a raw pointer that only reads and `ptr_mut t` one that also
writes. `ptr.from_ref` derives the first from a `ref` origin and `ptr.from_mut` the
second from a `mut` origin, as [addresses and access
authority](../.x/spec/23-provenance.md) asks. Neither has an effect. An input
`x : mut u16` is a shared origin too, whose pointer is a `ptr u16`: a `ref` input of
an unknown type reads through an exclusive loan. `ptr.read` reads through `ptr`,
`ptr.write` writes through `ptr_mut`, and both request `unsafe`. [What a read gives
must copy](../.x/tests/ownership/pointers/reads.lyr), also inside the boundary. A
pointer does, and so does [a function that shows what it holds](#reading-a-function).
A write over an owner still checks. A `ptr` where `ptr_mut` is expected
is a type error, since a write may not recover permission from a shared view, and only
`ptr.as_const` narrows a `ptr_mut` to a `ptr`.

## Reading a function

By [chapter 21](../.x/spec/21-resources.md#copying) a function copies if each of its
captures does. No type tells the captures, and a pointer keeps no loan of what it reads.
So `ptr.read (ptr.from_ref g)` and `peek g`, for a `peek` that copies what its input
lends, look at the local `g`. [bare_functions.lyr](bare_functions.lyr) marks a local
that never changes and that is bound to

- the name of a declared function,
- a clause value that keeps only copies, as of a `u32`, a record of them or another
  marked local, or
- the name of another marked local.

A function that runs at most once and one that has a place alone are `rejected copy`.
Any other is unsupported `generic`: one that keeps a loan, a text or a number
without a width, an input, a prefix, a part of a value, what a call gives and what a
pointer in a local reaches. The mark holds for the argument that names the local. Each
later function that comes to the same type parameter in that call has to show the
same, see `refuses_asked` in [limits.lyr](limits.lyr).
[MEM.ADDR.140–151](../.x/tests/ownership/pointers/functions.lyr) and the attacks named
`copied_function_` and `read_function_` in
[tests/soundness](../../tests/soundness/README.md) show both sides.

## The boundary

The boundary `with unsafe (e)` discharges
`unsafe` from `e` and adds its other effects to the enclosing computation. Every other
handler leaves `unsafe` in place. The sequence form `let _ := with unsafe;` does the
same for the rest of its sequence, and what ran before it keeps its effects. A pointer
keeps no loan of its origin, unlike a `ref` result, see [kept loans](loans.md).

## Addresses

`ptr.address`, `ptr.offset`, `ptr.with_address` and `ptr.map_address`
have the [signatures](../.x/spec/23-provenance.md#pointer-signatures) of chapter 23,
where an address is a `u64` and a distance an `i64` on this target.
[pointers.lyr](pointers.lyr) makes each of them a set of two functions, for `ptr t` and
for `ptr_mut t`, and the first argument chooses one. So the result has the permission of
the argument, and an input whose type nothing tells yet is unsupported, as for any
overload. Reading an address has the effect `address_observation`, which no boundary
takes away. The others may fail with `bounds`, also where the distance is zero.
`ptr.map_address p f` has the effects of `f` as well. None of the three takes a pointer
that a foreign function gives [without an extent](bindings.md#raw-results-and-their-extent).
See the
[cases](../.x/tests/ownership/pointers/derived.lyr).

## Scalar accesses

`ptr.read_unaligned`, `ptr.write_unaligned`, `volatile.read` and
`volatile.write` request `unsafe` and take a number of a fixed width, a truth value or
a raw pointer. A record, a tuple, an option, a sum, an array, a text or a loan is a type
error there, an owner does not copy, and a type parameter is unsupported `generic`.
Each of them needs its call, so as a value it is unsupported. The checker has no
`mapping t` yet, so it types an access of a register, but no program can make the pointer
to one. See the [cases](../.x/tests/ownership/pointers/scalars.lyr).
