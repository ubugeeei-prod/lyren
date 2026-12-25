# Results and failures

A failure may carry a value. [Chapter 21](../.x/spec/21-resources.md) gives
`fail e`, `attempt` and `x?`, and `result t e` is the type of what an attempt
gives:

```lyren
let checked :=
  | (n : u32) : result u32 string -> match n with
    | 0 -> err "zero"
    | _ -> ok (n * 2)

let twice :=
  | (n : u32) : u32 / fail string -> (checked n)? + 1

let main :=
  | () -> (with attempt (twice 4), with attempt (twice 0))
```

`main` gives `(ok 9, err "zero")`.

## Results

- `t` and `e` are of a type that copies and that a program prints: a number, a
  `fin`, `bool`, `()`, `str`, `string` or an option, a result, a tuple, a record or a
  [sum that copies](sums.md) of these. `e` may be `never`. One that holds an
  owner, as a list, a box, an array or a cell, has [a page of its own](holders.md).
  One that holds a function is unsupported.
- Any other result copies too, and it requests no slot. It takes one word for its tag, 0
  for `ok` and 1 for `err`, and as many as the longer of its two sides takes, 40 in
  all at most. The words that the shorter side leaves over are zero.
- Its type has a record in the table of [products.lyr](products.lyr), so equal types
  are equal words. A result goes wherever an option of that length goes.
- `ok x` and `err x` take the type that is expected where they stand and tell `x`
  its side of it. One without any is unsupported `expression`. A `let` always
  [has one](#types-that-a-let-leaves-open).
- A match takes `ok` and `err` with a pattern for what they carry, and guards. The
  arms must cover both, but for the side of a `never`.

- A [sum without a name](../elaborate/results.md#sums-without-a-name), `(a | b)`, has the
  words of a result, with the tag 0 for `inl` and 1 for `inr`. All of the above holds for
  it, also with owners inside. It is a type of its own.

## Types that a let leaves open

`let r := ok ();` does not say what `r` may fail with, and a later use may. The arms of
a match may each tell a part, as `| 0 -> none` and `| _ -> some (u64 5)` do. The
generator lowers a value before it reads its uses, so the checker hands over the whole
type of such a `let`, see `ask_value` in
[local_types.lyr](../elaborate/local_types.lyr). It stands in [told.lyr](told.lyr) under
the name that the `let` binds, and `bind_value` expects it as it would a written one.

A part that nothing settles is a `u32` here: a numeral has that type then, and no other
value of the part is ever made. A type that has no form here tells nothing, as that of a
loan, and neither does a row behind the first 4,096 words of them. Then a constructor
without a type stays unsupported.

## Raising

- `fail e` keeps the words of `e` and its type in the machine and gives the status 1. All that
  the function holds is dropped after that, newest first, and nothing on the way
  out keeps other words. So a call that passes the failure on does nothing for it.
- `x?` gives what `ok` carries and raises what `err` carries. An `x` of another type
  is a type error.
- Neither the row nor the signature has to name the failure. A row that does, as
  `u32 / fail u8`, gives the type to the numerals of each `fail` in the body. With
  several failures the only number among them does so, and a tuple takes the only one
  of its length.
- A function may fail with any number of types. [raised.lyr](raised.lyr) keeps them
  as an ordered list in the table of the products, so equal sets are equal words.
- An expression that never gives a value, as `fail e`, may be an arm, the end of a
  sequence and the body of a function or of an attempt. It is unsupported as an
  operand, an argument, a field or a payload.
- A `main` that fails prints `main failed with` and the value, or `fail` and the
  value in a test.

## Attempts

- An attempt that a sequence discards drops what its body gave. The body may give
  and raise anything there.
- Any other attempt is a value of type `result t e`: `t` is the type of its body and
  `e` that of the failures in it, or `never` without one.
- `with (attempt e) (body)` gives `result t e`. If the body failed with another
  type, what is around the scope fails with the same value, which never left the
  machine. The test is one comparison with the type that the machine noted, and it
  is left out where the body can fail with nothing else.
- `oom`, `zero_divisor` and the other three failures of the language are types without
  a word. The machine notes which one a step raised, and `err` keeps none. `box`
  and the constructors of a sum that holds itself ask for storage in the type of the
  program, so an attempt around them has `oom` for `e`.
- The checker proves the divisors of a function whose signature or row does not name
  `fail zero_divisor`, so an attempt around a call of it has no such failure. A row with
  a letter, as `u32 / e`, passes on what the divisions in it and in its calls do.
- An index that the checker did not prove fails with `bounds`, and `with attempt (at 9)`
  is `err bounds` then. So the count of a shift fails with `invalid_shift` and a
  conversion with `out_of_range`.
- Any other sum in a slot asks for none, see [sums](sums.md).
- Around [failures of several types](../elaborate/results.md#several-failures) `e` is a
  sum, whose order the checker hands over, see [captures.lyr](captures.lyr). The machine
  noted which failure it kept, so one comparison with each type but the last chooses the
  tags, and the words of the payload follow them.
- Any other division counts as a failure, even where the program excluded a divisor of
  zero. Beside a failure with a value it is left out, since the checker keeps no
  attempt that can fail in both ways.

## What is missing

A `fail` or `x?` that raises an owner, a kept attempt whose body gives a loan,
a bare `fail` in a row, an initializer of a field that raises, and a kept attempt
around a call of the function that it is in where no row tells the type. A kept attempt
right around a division counts its divisor as one that may be zero, also where the
checker proved it, and so does a call of a function without a signature.
