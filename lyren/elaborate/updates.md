# Writes of a place

How the [checker](README.md) treats an assignment to a
[mutable place](rules.md#mutable-places). For `xs[i] := e;` see [arrays](arrays.md).

```lyren
let main :=
  | () ->
    let i := mut (u32 1)
    let j := i
    i := i + 1
    (i, j)
```

This gives `(2, 1)`, since a copy keeps what it had.

`x := e;` and `p.y := e;` check `e` first, which may read the place, and then use the
place exclusively, see [updates.lyr](updates.lyr). `x` is a place that `mut` made
or a `mut` input, whose write has the effect `state`. A write through a `ref` is a type
error, and one of any other name an ownership error.

- A write to a field with a [refinement](refinements.md) needs a proof, although a read
  of the field gives a value of the carrier.
- What a guard or a match found of the local holds no longer, also after one arm that
  writes it, so `xs[i]` needs a new guard.
- A loan with a later use blocks the write. A function or a future that reads a place of
  `mut` has a shared loan of it, by [chapter
  28](../.x/spec/28-computation.md#functions). Where it leaves the scope of the place it
  takes a copy, as before.
- A write of `p.y` leaves a loan of `p.x` alone and ends one of `p`, `p.y` or a part of
  `p.y`. The same holds for `f p.y` where `f` takes a `mut` input. Such a field may be
  whatever a write may replace. In a path so deep that the checker cannot tell the
  fields apart, 18 records of two fields for example, both are unsupported.
- `f xs[i]` for a `mut` input lends one element of an array that the local `xs` is or
  lends exclusively. Two numerals that differ name two elements, and any other index may
  name each of them. So `f xs[i].y` lends one field of an element, `f p.xs[i]` an
  element of a field and `f xs[0][i]` one of an element. `xs[i].x` and `xs[j].y` are
  never the same place, and `xs[i].y` may lie in `xs[1]`. What stands behind a second
  index is not told apart. An element of a [vector](vectors.md) is lent likewise.
  No type tells the length of one in a field, so there the numerals below 4096 have places
  of their own, and `f p.xs[4096]` is unsupported.
- `xs[i].y := e;` writes a field of an element, where `f xs[i].y` could take it. The index
  runs before `e`, as in `xs[i] := e;`. In a vector the field is lent until the write is
  done, so `e` may read `xs` and may not push to it, take an element out or write the
  same field. `e` may exchange elements and parts of them, also the same field, as in
  `xs[i].y := mem.replace xs[i].y e;`, since that changes no length and moves no element.
  An exchange of `xs` itself, and one in a function value, is an ownership error there.
- `v[i].ys[j] := e;` writes one element of an array in an element of a vector `v` and
  lends that place in the same way. Behind two indices `e` may exchange nothing of `v`,
  which is an ownership error, as it might replace `ys`. `v[i].g[j][k] := e;` is
  unsupported `region`, since the checker does not tell places behind three indices
  apart for a loan. `v[i].g[j] := e;` writes the whole row.
- The old value of an owner drops once, after `e` has run, so a failure of `e` leaves it
  in place. The new one moves in. It may not lie in an arena that ends before the place,
  also where a callee writes it, as for [`mem.replace`](#replacing-and-swapping).
- `x := e;` fills a place again whose value moved away, by [chapter
  26](../.x/spec/26-destruction.md#initialization-and-loans), and then drops nothing. So
  `b := grow b` may stand twice. `e` runs while the place is empty, and a failure of `e`
  leaves it empty. After a match the place is full if each arm that goes on left it so,
  and after an attempt if it was full at each failure and at the end. A write of a field
  of an empty place is an ownership error, and so is any write through a `mut` input that
  moved away, which is a loan. In the body of a function value or a future, the write of
  a place whose value that body took along is unsupported.
- `let s := mut none; s := some (box 4);` is unsupported `region` at the `let`, also for
  `some 4`: the type is still open there, so nothing says which arena the value keeps
  or that it holds no loan. Write the type: `let s : option (box u32) := mut none;`.
- A place may hold a function, itself or in a field, a component or an option, as [the
  next part](#functions-in-a-place) says.
- Unsupported are a value that holds a loan, a linear value, a future, a provider or an
  atomic, a value of a type parameter, a write through a loan in a field, and
  `(x, y) := e`.

## Functions in a place

```lyren
let main :=
  | () -> (
    let f : u32 -> u32 := mut (| n -> n + 1);
    let a := f 1;
    f := | n -> n * 10 + a;
    (a, f 4)
  )
```

This gives `(2, 42)`. The type of a function does not tell the loans that it retains, so
the checker asks the value itself: `mut e` and `e` of a write may bring none. A declared
function, one with arguments that copy, and a clause value that copies what it uses
bring none. A name that was bound before the write keeps the old function, and another
function that calls `f` lends it.

- A function that runs once at most is unsupported there, as [chapter
  28](../.x/spec/28-computation.md#functions) lets a function without a body to look at
  be called again. So an old function owns nothing, and the write drops nothing.
- A write through a `mut` input, or of a place around a clause value or a future, is
  unsupported. What goes there may be a function that a caller supplied, and no loan of
  the callee tells what that one retains.
- Unsupported are also a function in an array, a payload of a declared sum or a record
  with type parameters, one that lends something, and `mem.replace` and `mem.swap`.
- The evaluator runs all of these. The generator writes a record with a function if an
  owner stands beside it, and says unsupported for the rest.

## Writes in a function value

`| n -> (x := n;)` and `future (x := 5;)` may write a place around them. By [chapter
28](../.x/spec/28-computation.md#functions) each call needs an exclusive environment, so
the value has an exclusive loan of `x`, or of the field or the element that it writes,
from where it is made to its last use.

```lyren
let main :=
  | () -> (
    let x : u32 := mut 1;
    let add := | (n : u32) -> (x := x + n;);
    add 2;
    add 7;
    x
  )
```

This gives 10. In between nobody else may use `x`, a second function that writes it and a
copy of `add` included. The function cannot leave the scope of `x`. A guard proves
nothing of a local that a function writes, so test a copy of it.
[`mem.replace` and `mem.swap`](#replacing-and-swapping) in a function value need their
places the same way.
[SYN.BIND](../.x/tests/syntax/bindings/around.lyr) shows these.

## Replacing and swapping

`mem.replace x e` puts `e` into the place `x` and gives what was there, and
`mem.swap x y` lets two places change what they hold. The places stay filled, so
nothing drops and the value need not copy. [exchanges.lyr](exchanges.lyr) gives them
these types, by [chapter 21](../.x/spec/21-resources.md#places-bits-and-raw-memory):

```text
mem.replace : mut {r} a -> a -> a / state r
mem.swap    : mut {r} a -> mut {s} a -> () / state r, state s
```

```lyren
let take : mut (option (box u32)) -> option (box u32) / state :=
  | slot -> mem.replace slot none
```

- A place is what a call may lend to a `mut` input, so the rules for loans of fields and
  elements above hold. `mem.swap p.a p.b` is right and `mem.swap p.a p.a` an ownership
  error.
- `mem.swap xs[i] xs[j]` needs a proof that the indices differ, as [chapter
  21](../.x/spec/21-resources.md#places-bits-and-raw-memory) asks. The
  [prover](../prove/README.md) finds it from the guards around the call: `i < j`,
  `¬(i = j)`, or nothing for `xs[i]` and `xs[i + 1]` below the end. The two loans count
  as one of the whole array until the call ends, so a loan of any element meets them.
  Without a proof the call is unsupported, and it is an ownership error where the prover
  shows that they are equal. So it is for the elements of a vector, for
  `mem.swap ps[i].x ps[j].x` and for any two [paths](paths.lyr) that differ in one index
  alone. No other function takes two such elements yet.
- The new contents may not lie in an arena that ends before the place, also where a
  callee puts them there. A swap may put the contents of each place into the other one,
  so both have to end before the arenas of both, as `x` and `y` with an older arena.
- Contents that may hold a loan or a function, a linear value, a future, a provider and
  an atomic are unsupported, also in a field or a payload.
- A type parameter may stand for the contents, as in
  `let take : mut (option a) -> option a / state`. It gets two [notes](loanless.lyr): that
  it holds no loan and no function, and that it holds none of the other contents above.
  The notes go to each use of `take`, also through other functions, and a use with such a
  type is unsupported `region`. It may stand for the elements too, so a function of type
  `u32 -> u32 -> mut (vector a) -> () / state` may do `mem.swap xs[i] xs[j]`.
- Unsupported are an owner in a field, either name without both arguments, and
  `mem.take`, whose signature has the effect of making the default.

[MEM.OWN](../.x/tests/ownership/owners/exchanges.lyr) shows them.

[SYN.BIND](../.x/tests/syntax/bindings/writes.lyr) has the writes that run, those of a
[field](../.x/tests/syntax/bindings/written_fields.lyr) and the
[blocked](../.x/tests/syntax/bindings/blocked.lyr) ones, those of
[functions](../.x/tests/syntax/bindings/functions.lyr), and
[MEM.OWN](../.x/tests/ownership/owners/assigned.lyr) those of an owner, also of a place
that is [empty](../.x/tests/ownership/owners/refilled.lyr).
