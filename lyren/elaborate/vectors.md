# Vectors in the next-dialect checker

What the [checker](README.md) asks of `vector t`, beside the [other
rules](rules.md). [vectors.lyr](vectors.lyr) checks the part of
[collection storage](../.x/spec/43-operations.md#collection-storage) that this
page names, and the [evaluator](../interpret/storage.md#vectors) runs it.

```lyren
let r := arena 9

let main :=
  | () -> (
    let xs : vector u8 := mut (vector.empty_in r ());
    vector.push 250 xs;
    xs[0] := 7;
    xs[0]
  )
```

- **Making one.** `vector.empty_in r ()` gives an empty vector, and the
  provider `r` will serve its slots. That requests nothing yet. The arena must
  outlive the vector, so `r` is a place. The one of
  `vector.empty_in (arena 3) ()` ends with the call, which is rejected for
  `region`. A provider that a call or a match gives may be any that these were
  given. The type of a vector records its region, as that of a box does, see
  [storage regions](regions.md).
- **Places.** `let xs := mut (e);` introduces a place that may change, by
  [chapter 2](../.x/spec/02-language.md#declarations-and-scope). A plain `let`
  does not, so a push into its vector is rejected for `ownership`. No chapter
  says whether an input that owns its vector, or a name of a pattern, may
  change, so a push into it is unsupported. So is `mut` before anything but a
  call that gives a vector.
- **Growing.** `vector.push e xs` takes `e` first and then lends `xs`
  exclusively. It adds the effect `alloc` and gives a
  `result () (t, alloc_error)`. A push that the provider refuses hands `e` back
  with the cause and raises nothing. The type of `xs` decides the type of `e`,
  so 250 is an octet above, and the first element decides it for a vector
  without a written type.
- **Shrinking.** `vector.pop xs` lends `xs` exclusively and gives the last element as
  an `option t`, or `none`. The element belongs to the caller then, and may come from
  any arena that the vector's elements may.
- **Reading.** `vector.len xs` and `vector.capacity xs` are `u32`, which stands
  for the index type of the target. `xs[i]` gives an element by value where its
  type copies and lends it anywhere else. A loan of an element, or of a part of
  one, is a loan of `xs`, so a push or a write while it lives is an ownership
  error. A `match` or a `let` pattern on an element that does not copy, or on a
  part of one, reads it in place, see [elements.lyr](elements.lyr). Its names may
  stand for parts that copy. A name for any other part, `let p := xs[0]` and a call
  that takes `xs[0]` would move it out of the vector, an ownership error. Where a
  type parameter leaves that open they are unsupported. So is a name for an array, or
  for a part that holds one, until native code copies its blocks: a write or a pop gives
  them back. `xs[0].a` reads the field and copies it.
- **Writing.** `xs[i] := e;` in a sequence replaces an element. It lends `xs`
  exclusively before the index runs, so `i` and `e` may read `xs` and not change
  it. Only an exchange of elements or of parts of them may stand in `e`, as in
  `xs[i] := mem.replace xs[j] e;`, since it moves no element. `i` and `j` may be equal.
- **In a field.** `p.xs[i]` and `p.xs[i] := e;` do the same for a vector that a field
  holds, also in `q.p.xs[i]` and through a `mut` input. The write lends `p.xs` alone, so
  `e` may write `p.n`, but not `p` or `p.xs`. A guard on `vector.len p.xs` proves an
  index, see [below](#proofs-about-a-length). Without one the index requests
  `fail bounds`.
  `f p.xs[0]` for a `mut` input, `mem.swap p.xs[0] p.xs[1]` and `p.ys[0].x := e;` work
  as without the field, but `p.rows[0][1] := e;` for a vector of arrays is unsupported.
- **Lending an element.** `f xs[i]` for a `mut` input lends the element where it lies,
  and `f xs[i].x` a field of it, as in an [array](updates.md). While the loan lives, a
  push, a pop, a move of `xs`, a call that takes `xs` and any index that may be `i` are
  errors of `ownership`, since [growth may move the
  slots](../.x/spec/26-destruction.md#storage-obligations). A loan that a function gives
  back lives until its last use. `f xs[0] xs[1]` takes two elements, `f xs[i] xs[j]`
  does not. The effects are those of `xs[i] := e;`. The element may own something, and
  what the callee puts there may not lie in an arena that ends before `xs`. Behind a
  `ref (vector t)` it is a type error. `xs[i].x := e;` is such a call, too, see
  [writes](updates.md), but behind a `ref` it is unsupported.
- **Views.** `vector.view xs` borrows `xs` and gives all its elements as a `slice t`,
  see [slices](slices.md). While something uses the slice, `xs` cannot change, move
  or end. A view of a vector that no name holds is unsupported.
- **Effects.** A push, a pop and a write change storage. Where a caller lent the vector
  they have the effect `state`, as `cell.set` has, since the caller observes the
  change by [chapter 21](../.x/spec/21-resources.md#effects-and-handlers). A
  function of type `mut (vector u8) -> () / alloc` therefore cannot push. The
  change of a vector that no one else sees adds nothing.
- **Bounds.** No type tells the length of a vector, so `xs[i]` adds the effect
  `fail` for the failure `bounds`, by
  [chapter 30](../.x/spec/30-execution.md#indexing). An index that a proof
  settles must not request it. So where the scope may tell the length, after a guard,
  in an arm, and in a `let` that was not lent exclusively before, the
  [prover](../prove/README.md) has to show `i < vector.len xs`. An access that it
  leaves open keeps its check where the row [lets it fail](effects.md#checks), and is
  unsupported or an effect error anywhere else. See [proofs](#proofs-about-a-length). An
  index that is no integer, or a negative one, is a type error, and so is `vector.len xs` or
  `vector.capacity xs` as an index of the same `xs`, since no element stands
  there. A numeral above the greatest `u32` is unsupported.
- **Elements.** An element stays in the vector past the call that put it there.
  One that may hold a loan, a future, a provider or another vector, also in a
  record, a sum or a cell, is unsupported, since the type of the vector has no
  place for its region.
- **Functions.** The type `u32 -> u32` does not tell what a function captured. So
  `vector.push f xs` takes a function only where the program shows that it holds
  nothing of the kind: `f` is a declared function, or a clause without effects whose
  outer names are numbers and other values that copy and never change. A local that
  holds a function, a function with some of its arguments and `xs[i] := f;` are
  unsupported.
- **Generic functions.** A type parameter may be such an element, so
  `add : a -> mut (vector a) -> ()` may push its `a`. Each use of a function whose type
  names a `vector a`, or an `f a` where `f` may be `vector`, asks what `a` is once the
  declaration around it is checked. A loan or a vector is unsupported there. A sum or a
  record that has a `vector a` in it asks as well.

## Proofs about a length

```lyren
let double : mut (vector u32) -> u32 -> () / state, diverge :=
  | xs i when i < vector.len xs -> (
    xs[i] := xs[i] * 2;
    double xs (i + 1)
  )
  | _ _ -> ()
```

No row of `double` names `fail`, since the guard proves both accesses. A vector behind
a `ref`, or one that nobody lends exclusively, has one length. That of any other holds
as long as its name stands only in `vector.len xs`, `xs[i]` and `xs[i] := e;`.
[sized.lyr](sized.lyr) forgets it where the name stands anywhere else, as in
`vector.pop xs`, or in an arm before, and where a function begins or ends, since its body
may run again after the vector changed. A call that takes another vector or record, as
`cut ys`, keeps the length of `xs`: no two exclusive loans that are in use are of one
place. A length that an argument asked ends with a call that takes a vector or a record
in this way, since the callee runs behind the arguments. The
[guards](../.x/tests/evaluation/units/vector_guards.lyr) show what is proved, and the
attacks `index_*` and `length_*` of the [soundness tests](../../tests/soundness/README.md) what is not.

In a field, `i < vector.len p.xs` proves `p.xs[i]` in the same way, also in `q.p.xs`.
Behind a `ref`, or in a local that nobody lends exclusively, the length stays, whatever
`p` goes into. Any other `p` keeps it while it stands only in such lengths and elements,
in their writes and in other fields that hold a number. A write to `p` or `p.xs`, a push
and a call that takes `p` end it, and a new guard tells it again.
[field_lengths.lyr](field_lengths.lyr) has room for eight lengths of one declaration at a
time. It forgets the rest, whose accesses then need `fail bounds`.

A place of `let xs := mut (e);` that a push changed requests `fail` also behind a guard.

## Not yet

`reserve`, `try_push`, `fixed`, `spare`, `write`, `put`,
`finish`, `collect_in`, `empty` with the default provider, a member with fewer
arguments or as a value and an import from `env.std.vector` are unsupported. No
chapter lists the alternatives of `alloc_error` or says whether it copies, so
nothing but a name or `_` matches one, and a second use of it is unsupported.

Some indexes request `fail` although the scope refutes them. The length that a
`let` names, as in `let n := vector.len xs; xs[n]`, is not compared with that of
`xs`, nor is one behind a conversion or of another name for the same vector. And
an arm that pushes makes the length open in the arms after it too. All these
accesses raise `bounds` when they run.

[MEM.ALLOC](../.x/tests/ownership/allocation/vectors.lyr) shows each case from
101 on, and its cases of
[regions](../.x/tests/ownership/allocation/vector_regions.lyr) show what outlives
an arena. Those of [functions](../.x/tests/ownership/allocation/vector_functions.lyr)
show which one may be an element. Those of [bounds](../.x/tests/ownership/allocation/vector_bounds.lyr)
show which index is refuted, and those of
[loans](../.x/tests/ownership/allocation/vector_lent.lyr) which element may be lent.
Those of [fields](../.x/tests/ownership/allocation/vector_fields.lyr) show a write in an
element and a loan of one that owns something, and those of
[places](../.x/tests/ownership/allocation/vector_places.lyr) and
[their parts](../.x/tests/ownership/allocation/vector_field_parts.lyr) a vector in a field.
Those of its [guards](../.x/tests/ownership/allocation/vector_field_guards.lyr) and the
attacks `field_*` show which index of one is proved.
