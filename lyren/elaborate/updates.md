# Writes of a place

How the [checker](README.md) treats an assignment to a
[mutable place](rules.md#mutable-places). For `xs[i] := e;` see [arrays](arrays.md).

`ref e` borrows its operand as a shared input and keeps its origin in the result.
The last use of the result releases the loan. When `ref` reborrows an exclusive
loan, writes through the parent must wait until that last use.

```lyren full
let env.core.(mem.(mut), num.(u32))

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
  index is not told apart. An element of a [vec](vecs.md) is lent likewise.
  No type tells the length of one in a field, so there the numerals below 4096 have places
  of their own, and `f p.xs[4096]` is unsupported.
- `xs[i].y := e;` writes a field of an element, where `f xs[i].y` could take it. The index
  runs before `e`, as in `xs[i] := e;`. In a vec the field is lent until the write is
  done, so `e` may read `xs` and may not push to it, take an element out or write the
  same field. `e` may exchange elements and parts of them, also the same field, as in
  `xs[i].y := mem.replace xs[i].y e;`, since that changes no length and moves no element.
  An exchange of `xs` itself, and one in a function value, is an ownership error there.
- `v[i].ys[j] := e;` writes one element of an array in an element of a vec `v` and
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
  atomic, a value of a type parameter and a write through a loan in a field.

## Evidence across mutation

[Written numbers](written.md) tells how a proof knows the integer in a local. For a
`nat` in a field, and for one in a local that [written.lyr](written.lyr) cannot tell,
as after `(i, j) := (j, i);`, [observations.lyr](observations.lyr) follows the place
from its local `mut` binding to each copy in the same sequence. A store gives the place the value
of its right side. A saved copy keeps its own value. For a field, a write to a
sibling preserves it and a record written to a parent supplies new fields by
label. Simultaneous assignment uses the values saved before any write.

After an unguarded match with two arms on a Boolean input, each arm relates the
copy to the last store on that path. An arm without a write carries the entering
value. A bound must hold on both paths. The checker gives up the connection on
an unknown use such as lending the place to a call. An unrelated suspension
leaves a private place alone.

The [effect row](effects.md) can include a bounds check for an immediate copy
after storing an unconstrained input. A proof about that input keeps the
decision for the prover. Inferring a check for a mix of known and unknown
values after a join is still unsupported.

See [chapter 26](../.x/spec/26-destruction.md#evidence-across-mutation) and
[MEM.FACT](../.x/tests/ownership/evidence/).

## Places without a first value

`let x : t := mut mem.uninit;` reserves a place that holds nothing yet, by [chapter
26](../.x/spec/26-destruction.md#initially-empty-places):

```lyren full
let env.core.(
  bool.(bool, false, true),
  effect.(state),
  mem.(mem, mut),
  num.(u32),
)

let pick : bool -> u32 / state :=
  | flag -> (
    let x : u32 := mut mem.uninit;
    match flag with
      | true  -> (
        x := 2;
      )
      | false -> (
        x := 3;
      );
    x + 0
  )

let main :=
  | () -> pick true * 10 + pick false
```

This gives 23. The place begins as one whose value moved away, so each rule of those holds,
and the first write fills it and drops nothing. A type that copies never moves, so a bit
beside the state of the name says that it began empty, see
[empty_places.lyr](empty_places.lyr).

- A use, a loan, a capture or an exchange that may come before the first write is an
  ownership error with the reason `empty`. So is one after a match with an arm that leaves
  the place empty, after an attempt that may fail before the write, and in delayed work
  that a failure or a cancellation may run before it.
- `mem.uninit` is no value. Anywhere but behind the `mut` of a local with a written type it
  is an ownership error with the reason `storage`.
- A declared record with up to eight fields can take them in any order. Each
  field starts in the same state as after a move, with a row of its own in
  [field_moves.lyr](field_moves.lyr). Only the fields already written can be read
  or lent. Passing the whole record requires all of them on every incoming path.
  See [MEM.PLACE.169 and 170](../.x/tests/ownership/places/empty_types.lyr)
  and the cases for [field writes](../.x/tests/ownership/places/empty_fields.lyr)
  and [control flow](../.x/tests/ownership/places/empty_paths.lyr).
- A larger record still needs a whole first value. The
  [evaluator](../interpret/empty_places.lyr) and
  [generated code](../generate/runtime_vecs.lyr) keep three bits per field number
  to drop an unfinished record's fields in reverse acquisition order.
- An array takes a whole value first, also as a field of such a record. Its elements can
  change after that. A write on any path that leads through an index, as `r.xs[0]`,
  `r.xs[0].y` or `p.1[0]`, fills no field. Where the array is empty or moved away, on some
  way to the write or by the value that it stores, this is an ownership error with the
  reason `empty` or `moved`. The array has to be there before that value is made. `slots`
  is for an array that fills one by one. See the cases for
  [arrays](../.x/tests/ownership/places/empty_arrays.lyr), [their
  elements](../.x/tests/ownership/places/empty_elements.lyr) and [their
  owners](../.x/tests/ownership/places/empty_array_owners.lyr).
- Unsupported types include a function, a loan, a refinement and a type parameter.

The cases are [the ones that run](../.x/tests/ownership/places/empty_runs.lyr), [their
types](../.x/tests/ownership/places/empty_types.lyr), [uses that come too
early](../.x/tests/ownership/places/empty_uses.lyr) and [other places for
`mem.uninit`](../.x/tests/ownership/places/empty_storage.lyr).

## Loop headers

In [`loop initial with`](../.x/spec/02-language.md#control-as-application)
the initial expression runs once. It is everything between `loop` and
`with`, so `loop start 0 with` starts from `start 0`
([syntax/loops.lyr](../syntax/loops.lyr)). Each arm matches the state. A final
`next state` transfers a new value of that type to the same loop. It may
also end a sequence or an arm of a final match. A value leaves the loop.
Local and declared functions named `loop` or `next` keep their meaning.

[iterations.lyr](iterations.lyr) starts the header after consuming the
initial value. It joins the states of the surrounding names at each
reachable `next`, after consuming the new state and checking the duties
of the iteration. If a name or field gained a possible move, a loan
became stale, a transition widened the state's arenas, or a pass solved
an older metavariable, blurred an older provider region or widened a
surrounding binding's region on a path reaching `next`, the arms are
checked again from the wider header. Writes to surrounding bindings on
returning arms alone are deferred and replayed once the loop exits (or
pinned into the header if the 32-entry bind log or 64-entry exit log
fills). Each pass adds a fact or finishes. Only returning arms
contribute to the exit.

For example, moving `p.x` before `next` leaves `p.y` available. Every
path from the header to a read of `p.x` must restore it first. The
[initialization and loan cases](../.x/tests/ownership/places/iterations.lyr)
include a write that conflicts with a read in a later iteration.

The state may be a `ref`, a `mut`, a `str` view, a slice, a function, a
value free of loans or a product of such states. A function counts with
the loans, owners and arenas that it captured, as where a body returns
it: `next (| () -> see r)` with a loan `r` of a local of the turn is
rejected. Each `next` checks that the new
state can outlive the arm. It joins any arena brought by the new state
into the loop header's state type (component by component for tuple
literals, and across the whole state otherwise) and sets its loans aside
until all arms have been checked. The next pass starts from the widened
header, including every new loan in the part of the state that received
it and every arena, solved metavariable, blurred provider region or
`next`-reaching outer binding widening that a pass introduced, with the
loop's exit regions recomputed from that header. For example, starting
from `(n, ref x, ref x)`, the transition `(k, _, b) -> next (k - 1, b, ref y)`
can put a loan of `y` in the second component after two turns. A write
to `y` followed by a read through that component conflicts. See the
[state loan cases](../.x/tests/ownership/places/iteration_loans.lyr) and
the soundness fixtures [loop_next_local_arena][loop_arena] and
[loop_outer_cell_return][loop_cell].

[loop_arena]: ../../tests/soundness/ownership/loop_next_local_arena.lyr
[loop_cell]: ../../tests/soundness/ownership/loop_outer_cell_return.lyr

A turn may also leave a loan outside the state: in a cell that is bound around the loop,
or in a task that nobody awaits, which its scope may run later. `send_loans` marks
these loans at `next`, and the next pass starts with them. So after
`w := i; let _ := spawn (future (w := 7; u32 1)); next (i + 1)` the write of `w` in the
second turn conflicts with the task of the first one. A loan from an arm that leaves
the loop reaches no other turn. See the
[cases of turns](../.x/tests/ownership/borrows/turns.lyr).

The checker requires `diverge` for a transition. A state cannot carry a
counted input's usage obligation. A loop inside cancellation cleanup is
unsupported. See the
[transfer cases](../.x/tests/ownership/places/iteration_states.lyr) for
failure, suspension and cancellation in the reference evaluator.
[Native loops](../generate/parts.md#loop-states) also
[resume](../generate/turns.md#loop-parts) after a turn and unwind on
failure or cancellation.

## Several places at once

`(x, y) := (y, x);` swaps two places. All of `e` runs before the first write, so its
failure writes nothing. The parse filter rewrites `(x, y) := e;` as
`let (a, b) := e; x := a; y := b;` with names that no source can spell, see
[together.lyr](together.lyr), so each write follows the rules above and an owner moves
without a copy. The places may stand in nested products, as in `(x, (p.y, z)) := e;`.

- Each place is a name or a path of fields. One with an index, as in
  `(xs[0], xs[1]) := e;`, is unsupported, since the index would run after the first write.
- Places that overlap are an ownership error, as in `(x, x) := e;` and
  `(p, p.x) := e;`. So is `(q, x) := e;` where `q` is a `mut` loan of `x`, in either order,
  since no order of the writes would be the right one.
- A numeral takes the type of its place. Any other component of `e` is checked before the
  places are known, so write `point (x := 1, y := 2)` for a record. A text literal is a
  `str` there. For a place of type `string`, bind it with that type first.

## Functions in a place

```lyren full
let env.core.(mem.(mut), num.(u32))

let main :=
  | () -> (
    let f : u32 -> u32 := mut (| n -> n + 1);
    let a := f 1;
    f :=
      | n -> n * 10 + a;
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

## Types told later

`let h := mut (heap.empty_in r);` leaves the type of an item open, and a
`heap.push order (u32 3) h;` further on tells it. So whether the value may hold a loan is
asked again where the place ends, by [places.lyr](places.lyr). If it may, or if nothing has
told the type by then, the place is unsupported. A call on the way that may store a
loan which ends first is an ownership error there, see
[told_later.lyr](../.x/tests/ownership/places/told_later.lyr).

## Writes in a function value

`| n -> (x := n;)` and `future (x := 5;)` may write a place around them. By [chapter
28](../.x/spec/28-computation.md#functions) each call needs an exclusive environment, so
the value has an exclusive loan of `x`, or of the field or the element that it writes,
from where it is made to its last use.

```lyren full
let env.core.(mem.(mut), num.(u32))

let main :=
  | () -> (
    let x : u32 := mut 1;
    let add :=
      | (n : u32) -> (
        x := x + n;
      );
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

```lyren full
let env.core.(
  effect.(state),
  mem.(box, mem, mut),
  num.(u32),
  option.(none, option),
)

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
  shows that they are equal. So it is for the elements of a vec, for
  `mem.swap ps[i].x ps[j].x` and for any two [paths](paths.lyr) that differ in one index
  alone.
- A direct call `f xs[i] xs[j]` can lend two elements of an array or vec
  when the prover establishes that the indices differ. Both inputs can be
  exclusive, or one can be shared in either position. Two shared inputs
  need no such proof and can read the same element.
  The elements can be integers, booleans, characters or floating-point numbers.
  The caller may own the collection or hold a `mut` loan of it.
  This also works within a mutable slice. A disjoint part of the parent
  can remain lent across the call.
  Parentheses around a collection, an index or an element preserve the
  place. Either index may be a numeral. The declared function must take
  exactly those two inputs and return such a scalar or unit. The call holds
  the whole collection exclusively until it returns. Bounds checks cannot
  substitute for a proof of disjointness. A missing proof rejects the loan
  even under `fail bounds`. See
  [MEM.BORROW.681–693](../.x/tests/ownership/borrows/disjoint.lyr),
  [MEM.BORROW.694–714](../.x/tests/ownership/borrows/collection_indices.lyr),
  [MEM.BORROW.715–721](../.x/tests/ownership/borrows/characters.lyr) and
  [MEM.BORROW.722–738](../.x/tests/ownership/borrows/mixed_indices.lyr).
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
  `u32 -> u32 -> mut (vec a) -> () / state` may do `mem.swap xs[i] xs[j]`.
- Unsupported are an owner in a field, either name without both arguments, and
  `mem.take`, whose signature has the effect of making the default.

[MEM.OWN](../.x/tests/ownership/owners/exchanges.lyr) shows them.

[SYN.BIND](../.x/tests/syntax/bindings/writes.lyr) has the writes that run, those of a
[field](../.x/tests/syntax/bindings/written_fields.lyr) and the
[blocked](../.x/tests/syntax/bindings/blocked.lyr) ones, those of
[functions](../.x/tests/syntax/bindings/functions.lyr), and
[MEM.OWN](../.x/tests/ownership/owners/assigned.lyr) those of an owner, also of a place
that is [empty](../.x/tests/ownership/owners/refilled.lyr).

## Loans in a place

A local `mut` place may hold a shared loan of any type, alone, in an option or in a field
of a record ([fixed_loans.lyr](fixed_loans.lyr),
[chapter 26](../.x/spec/26-destruction.md#shared-loans-in-local-storage)):

```lyren
let pick : ref {q} handle -> ref {q} handle -> ref {q} handle :=
  | a b -> (
    let best := mut (ref a);
    best := ref b;
    best
  )
```

- `p := e;` adds the loans of `e` to those of `p`, and a later use of `p` uses them all.
  So no owner behind them may move, take a write or end before that use.
- `mut e` at the tail of a block, match arm or non-`attempt` scope that initializes a
  `let` binding also creates a mutable place, and rejects any loan of an owner that ends
  with that block or arm
  ([MEM.BORROW.782](../.x/tests/ownership/borrows/fixed_loans.lyr)). A block that also
  owns a value with a custom destructor still reports `unsupported type` (for example,
  `(let g := file 6; mut (file 1))`).
- A write of the whole of `p` in the sequence of steps that makes `p` ends the earlier
  loans. One in an arm, a loop or a clause keeps them, as does a write of a field. A copy
  that was read before has the loan itself.
- A function or a future that reads `p` lends it as any other place, so its last call
  comes before the next write of `p`.
- `cell.set c e` and `vec.push e v` add loans likewise, and so does a call whose
  signature stores an input with a region in such a `cell`, `mut` or `vec` input, as
  `put : ref {q} t -> mut (vec (ref {q} t)) -> () / alloc, state` does.
- An exchange of the loan, and a write of one through an input without a named region are
  unsupported `region`. So are a push into a captured `vec`, and one into a `vec` input
  whose elements hold loans in another type, as `option (ref {q} t)`.
- At run time the write is that of a reference. It neither counts nor drops anything.
  The evaluator makes the name a view of the new owner. It does not evaluate the write of
  a loan of an owner through a `mut` input or in a field.
