# Reference evaluator

This library runs a next-dialect unit that the
[next-dialect checker](../elaborate/) accepted and observes it from
outside the program: each guard entry, the arm each guarded match
selects, each resource it destroys and where. It is the evaluator that
[pure guards](../.x/spec/06-guards.md) and the built-in interpreter of
[checked execution](../.x/spec/30-execution.md) describe, for the
checker's fragment. It trusts the checker's verdict, so run the checker
first.

Like the checker, the evaluator loads the tree image that the parse
filter wrote. It is two filters, each one C0 unit, so that running a
unit and reporting what it did each have room within C0's limits: the
run filter `interpret` runs the unit and writes what it observed as a
trace, and the observer filter `observe` prints that trace in one line.
The lists [run.files](run.files) and [observe.files](observe.files) name their files.
For either, concatenate `lyren/syntax/arena.lyr`, then `tree.lyr`,
`words.lyr` and `print.lyr` from [lyren/elaborate](../elaborate/), then
[arena.lyr](arena.lyr), which holds the registers, tables, limits,
outcomes, events and value records that both filters read, and
[numbers.lyr](numbers.lyr), which reads the words of an integer and names
the scalars, and [trace.lyr](trace.lyr), which lays out what the run leaves for the
observer, with one LF between files. [memory.lyr](memory.lyr) stands before all
of them and asks for the memory that either filter needs. For the run filter, then
join these files in this order.

1. [values.lyr](values.lyr) makes values, resources, captures and texts
   with the values of their holes, and wraps integers.
2. [evaluate.lyr](evaluate.lyr) evaluates names, calls and groups in frames
   of bindings.
3. [facts.lyr](facts.lyr) keeps what a run finds out once about a node: the
   declaration that a name denotes, the binder of a local, the scalar of a type
   and the value of a numeral.
4. [frames.lyr](frames.lyr) runs a body in the frame of its call, and a
   [call in last position](calls.md#calls-in-last-position) in the same frame.
5. [guards.lyr](guards.lyr) runs matches and their guards, selects the
   clause that an argument takes, through the guards of its group, and
   reads the width that a written type names.
   [lent_patterns.lyr](lent_patterns.lyr) lends the parts that a pattern
   names with a type `mut t`. An input that is a name alone
   and a clause without a result have the types that the parse filter took
   from the signature.
6. [numerals.lyr](numerals.lyr) tests a numeral pattern against a number and
   reads the integer scalar that a name spells.
7. [floats.lyr](floats.lyr) gives a numeral the scalar that a written type
   names and keeps the literals.
8. [literals.lyr](literals.lyr) reads the exact value of a numeral and rounds a
   number to a floating format, see [floats](floats.md). The
   [generator](../generate/lowering.md) joins this file, too.
9. [reals.lyr](reals.lyr) runs the operators on floating numbers, and
   `ieee.equal` and `bits.equal`, and gives the bits of a number.
10. [records.lyr](records.lyr) constructs nominal values, through their
    constructor clauses or, for a record, field by field, reads fields and
    drops values. [cells.lyr](cells.lyr) reads and writes cells, and
    [updates.lyr](updates.lyr) writes [places](#places-that-change), whose contents
    [exchanges.lyr](exchanges.lyr) replaces and swaps.
11. [handlers.lyr](handlers.lyr) finds the handler of a scope `with h (e)` and
    runs `with attempt (e)`, whose sum of [several
    failures](../elaborate/results.md#several-failures) [captures.lyr](captures.lyr)
    makes.
12. [requests.lyr](requests.lyr) runs the [operations of a program and their
    handlers](../elaborate/handlers.md), and [settled.lyr](settled.lyr) what a clause
    does after the rest.
13. [storage.lyr](storage.lyr) makes boxes and arenas and runs the scope
    `with (alloc p) (e)`.
14. [pointers.lyr](pointers.lyr) runs the members of `ptr` and asks each access
    of a place that has a pointer or a loan whether it is valid, and
    [part_places.lyr](part_places.lyr) finds the fields and elements that they name.
15. [operators.lyr](operators.lyr) runs the operators on integers and truth
    values.
16. [overflow.lyr](overflow.lyr) runs `checked.add`, `overflowing.add` and
    `saturating.add`, and the same forms of `sub` and `mul`.
17. [bits.lyr](bits.lyr) runs the bit operations and the shifts.
18. [division.lyr](division.lyr) runs `div`, `mod`, `quot` and `rem`.
19. [wide.lyr](wide.lyr) runs numbers of more than 64 bits, and
    [quotients.lyr](quotients.lyr) divides them.
20. [quadruple.lyr](quadruple.lyr) rounds to `float 128` and runs its
    operators, with whole numbers of any size. [fused.lyr](fused.lyr) runs
    `fma` for every format in the same way.
21. [lanes.lyr](lanes.lyr) runs [vectors and masks](operators.md#lanes).
22. [arrays.lyr](arrays.lyr) makes arrays and reads their elements,
    [array_copies.lyr](array_copies.lyr) copies them,
    [stored_arrays.lyr](stored_arrays.lyr) keeps `stack.array` in a sparse
    16-way trie, unless they are the loans of [array_loans.lyr](array_loans.lyr).
23. [slices.lyr](slices.lyr) makes the slices `xs[a..b]` and runs `slice.get`.
24. [locals.lyr](locals.lyr) runs sequences, binds their locals and drops
    them when they end. An application runs there too, since the input
    of a pipeline waits for it as a hidden local. `drop x` is one, and
    `linear x`, which is `x`.
25. [sums.lyr](sums.lyr) constructs values of declared sums and gives a
    payload the widths that its declaration writes.
26. [results.lyr](results.lyr) makes the values `ok v` and `err x`, `inl v`
    and `inr x`, and reads the types that `result t e` and `(t | e)` write.
27. [products.lyr](products.lyr) makes products, names the inputs of a clause,
    binds the parts of products and records in patterns and takes them out of
    what a match or a call consumes.
28. [letters.lyr](letters.lyr) finds the loans that a type letter stands for.
29. [futures.lyr](futures.lyr) makes clause values and futures with their
    captures and awaits futures. [joins.lyr](joins.lyr) runs the children
    of `join` and `race`.
30. [tasks.lyr](tasks.lyr) runs `with scope (e)` and the tasks that `fork`
    gives it. [pauses.lyr](pauses.lyr) leaves a task that gives its
    [turn](ownership.md#turns-of-tasks) and goes on with it later, and
    [loops.lyr](loops.lyr) one that waits for a time.
31. [atomics.lyr](atomics.lyr) runs the operations on atomic cells.
32. [vectors.lyr](vectors.lyr) runs [growable vectors](storage.md#vectors), and
    [general.lyr](general.lyr) the general `len`. [features.lyr](features.lyr) answers a
    test for a [feature of the processor](../elaborate/features.md) with `none`.
33. [stages.lyr](stages.lyr) evaluates the `comptime` expressions before
    `main` and writes their values into a tree, see
    [values at build time](stages.md).
34. [extents.lyr](../compiler/layout/extents.lyr) and
    [layouts.lyr](../elaborate/layouts.lyr) compute the layout of a written
    type, and [queries.lyr](queries.lyr) answers `mem.size_of`,
    `mem.align_of` and `mem.offset_of` with them.
35. [text.lyr](../syntax/text.lyr) and [fragments.lyr](../syntax/fragments.lyr)
    decode a literal, and [texts.lyr](texts.lyr) and [octet_texts.lyr](octet_texts.lyr)
    run the operations of `str` and `string.view` on the
    [bytes](texts.md#how-a-program-reads-a-text).
36. [run.lyr](run.lyr) calls `main` and checks that nothing leaked.
37. [main.lyr](main.lyr) is the run filter.

For the observer, join [text.lyr](../syntax/text.lyr) and
[fragments.lyr](../syntax/fragments.lyr) of lyren/syntax, which decode a
literal as the lexer reads it, then [digits.lyr](digits.lyr), which prints
integers and counts the observer's work, [observe.lyr](observe.lyr), which
reports a run in one line, and [report.lyr](report.lyr), the observer
filter.

Request `R` runs the unit in the image that follows it, and request `L`
runs it the same way and also lists the text of each log entry, in
order, after `logs`. Request `D` runs it and names the declaration of
each value destroyed, in order, after `destroys`, so a test can see
which owner went first, then lists the log entries as `L` does. What the
checker's request `E` solved for the same image may follow it: the declaration
that each `default` call runs, at most 256 of them, the
[types of the numerals](operators.md) that no written type gives, the declaration
that a [product constructs](../elaborate/products.md#expected-records) and the
conversions, which only the generator needs. A row that does not fit the image, a missing end or a byte after it runs nothing. Without
the table a `default` call and an operation on two such numerals are
unsupported 1.

The run filter writes the request, the tree it loaded and the trace:
the arena's registers, declarations, events, value records and the bytes of the
texts that the program read, as `trace_region` in trace.lyr lays them out. The
observer reads them back at the same places, so both filters must come from the
same arena.lyr and trace.lyr. It prints as the request asks, and `unsupported tree` when the run filter
had no tree or resolutions to run, which it shows by writing the request
alone. Requests `P` and `N` print [reports for lyr](#reports-for-lyr).

The run filter answers request `T` with what it writes for `P` and puts in front of it
what [`lyr test --coverage`](../test/coverage.md#the-full-dialect) reads: `T`, the steps of
the run and the length of the source, four bytes each with the low one first, and then a
byte for each place of the source. It is 1 if the body of a clause starts there and ran.
The observer does not take these.

A trace that ends early, goes on or counts more records than
their tables hold prints nothing, as an unknown request does in either
filter.

```text
$ printf I | cat - lyren/.x/tests/guards/fallback.lyr | parse > fallback.image
$ printf C | cat - fallback.image | elaborate > fallback.checked
$ printf C | cat - fallback.checked fallback.image | settle
accepted
$ printf R | cat - fallback.image | interpret | observe
entries 1 body recover drops recover value 2
```

The guard ran once and failed, the fallback arm took the payload, and
`recover` dropped it when its call ended. main gave 2.

## Ownership at run time

[ownership.md](ownership.md) says how the evaluator moves, lends and drops values.

## Local bindings

In a sequence, `let x := e;` runs `e` once and binds `x` for the rest of
the sequence, as [chapter 02](../.x/spec/02-language.md) evaluates it, so
`e` never sees its own binding. `let x : t := e;` also gives a number the
width that `t` writes, and `let _ := e;` drops the value before the next
element runs. A later binding of a name hides an earlier one.

- A local owns its value as an input owns its argument, and moves the
  same way. A local that binds a loan views what it lends. If that was
  dropped already, a use of the local is invalid 5 and an unused one
  breaks nothing.
- When the sequence ends, after its value was made, its locals drop what
  they still hold in reverse order of binding, a hidden one too. A
  failure drops them the same way, before a `with attempt (e)` around the
  sequence gives its payload. The checker lets such a sequence give only
  a truth value, an integer, a text, unit or a product of these, so no loan of
  a local leaves it.
- A future moves from place to place even when it owns nothing, so
  `let _ := f;` ends the loans that `f` kept.

```text
$ printf D | cat - binding_moved.image | interpret | observe
entries 0 body - drops main,main destroys first,second value 3
```

There `let x := first 1; let y := second 2; let z := x;` left `z` as the
last owner bound, so the first handle goes before the second one.
`let (a, b) := e;` binds its names for the rest of the sequence, as the
[rule](../elaborate/rules.md#bindings-of-a-pattern) says, so a part that no name takes
drops at the end of the sequence. So does a box that [`box p`](storage.md) opened.

## Calls

A call evaluates its callee, then its arguments once, left to right, in
the caller's scope, then runs the clause in a frame of its own.
[calls.md](calls.md) describes pipelines, partial applications, calls
with more arguments and how a callee of several clauses selects one.

## Operators

`+`, `-`, `*`, `&`, `|`, `^` and the comparisons take two integers of one
type, `~` and the shifts one, and `∧`, `∨` and `¬` take truth values.
`checked.add`, `overflowing.add` and `saturating.add`, the same forms of `sub`
and `mul`, and `div`, `mod`, `quot` and `rem` take two integers as `+` does, and
`ieee.equal` and `bits.equal` two [floating numbers](floats.md#equality). How
they run, and how an addition finds the width at which it wraps, are on
[a page of their own](operators.md).

## Arrays

`[x, y, z]` runs its elements from left to right into records that stand
one after another, so `xs[i]` reaches one without passing the others. `xs`
is selected before `i` runs, and an index that is not below the length raises
`bounds`. The evaluator checks each index, also one that the checker proved. The elements
share one type, so a numeral beside `f32 1.5` rounds to that format. A report
spells an array as its literal, `value [7, 5, 12]`. An element that is an
owner or holds a loan or a future is unsupported.

`xs[i] := e` selects the element, then runs `e` and writes the value into the
record of the element. A `mut` binding, a loan and a slice share the records of
their owner, so each of them sees the write. A number that shows no scalar takes
that of the element before it, and without one the run ends as unsupported.

The array of `stack.array u8 16` starts with a length and no records. The first
read or write of an element allocates the 16-element leaf and branch path along a
sparse 16-way trie ([stored_arrays.lyr](stored_arrays.lyr)), starting each
element as the default of its type, so large arrays pay only for reached chunks
and reach any element in at most one step per branch level.

An array copies if its elements do ([chapter 21](../.x/spec/21-resources.md#copying)).
Only a place that `let xs := mut e;` made or that a `mut` input lends is ever written. So
a use of such a place by value copies, and so do the binding of `mut e` and a new array
for a `mut` input. An array in a record, an option or a sum that goes into a place is
copied, too, also into an element or a vector, see `own_arrays`: `p.xs[0] := e;` writes
the records of the array that `p` holds. Any other use shares the records, which nobody can tell. Each element
of a copy is a step. [array_copies.lyr](array_copies.lyr) makes the copies.
An element that is an array itself is copied with the array around it, where `xs[i]` is
used by value and where `xs[i] := e;` takes it, so no two arrays share such an element.
Once a `mut` input took a loan, a copy has records of its own in the elements too, see
`copied_element`.

A slice `xs[a..b]` is a loan of an array value that shares the records of
`xs` from `a` up to `b`, so making one copies no element, and `mut` changes
nothing about it. `xs` is selected first, then `a` and `b` run. Bounds that
are out of order or past the length end the run as unsupported, although the
checker accepts none. As other loans, a slice inside an option, a cell or a
record, or as the result of `main`, is unsupported.

`bytes` are a slice whose octets the run [decodes](texts.md) when it first needs
them. `slice.len xs`, `xs[i]`, `xs[a..b]` and `slice.get` read them like the elements
of an array. [general.lyr](general.lyr) runs the
[general `len`](../elaborate/slices.md#general-length), which the value chooses.

`slice.get i xs` runs `i` and then `xs`, and never fails: an index past the
slice gives `none`. Its option holds the element itself and no loan of it, which
shows no difference, since an element owns nothing and the checker lets nobody
write to it while the option lives. `slice.at i xs` gives the element itself. Without
its slice, as in `slice.get 1`, each is unsupported.

## Text

A text literal runs to a value that keeps the literal and the value of
each of its holes. How the holes run, how the observer prints a text and
when it prints `other` instead are on [a page of their own](texts.md).

## Storage

`box e`, `box.init e`, `arena n` and the scope `with (alloc p) (e)` run as
[boxes, arenas and vectors](storage.md) describes: the order of a request, the
failure `oom`, the drops, what ends with an arena and how a `vector t` grows.

## Pointers

`ptr.from_ref`, `ptr.from_mut`, `ptr.read` and `ptr.write` run, and each access
is checked against the [origin of its pointer](pointers.md). A misuse ends the
run as invalid 7, 8 or 9.

## Places that change

Values are shared, so `let j := i;` and a tuple with `i` hold the record of `i`. In a
unit that writes `x := e;` or `p.y := e;` each local of `mut` has a record of its own,
and a consuming use copies it. The write replaces what that record says. Nothing below
it changes: a write of a field makes the records on the way to it anew, so an older copy
of `p` keeps its fields. A function in a place is such a record too. A place whose value moved away gets a new record and drops
nothing. So does a place whose value owns nothing, as a function value may have taken
that along. A `mut` input takes a loan that names the record. A field that
goes to one gets a record of its own first, which `p` then has too. So does an element
`xs[i]` of what a write may replace, a field in it and an element of a field. An element
or a field that owns something keeps its record, since no copy may have the same
resource, and the loan names that. `xs[i].y := e;` gives the element a new record with
the other field. The result `mut {r} u32` of `| p -> p.y` or `| xs i ->
xs[i].y` is such a loan as well. The checker tells where, and without its answers such a
result is unsupported, since a copy would lose the writes.

The record that such a loan names stays in the root, so in `take a.x a` the second
argument would share it and see what the call writes. Chapter 21 lets that read end before
the call. So once a `mut` input took a loan, each use by value of a name, a field or an
element copies all the records in it that a write may replace, see `taken_apart`.

Such a run trusts the checker that no loan conflicts. A unit that names pointers checks
each access instead, and there only a number or a truth value is written.

A whole array keeps its record and its rows, as slices share them. `a := e;`,
`mem.replace` and `mem.swap` copy the new elements into the rows, see `fill_array`. An
array in a field has no name of its own, so `p.xs := e;` gives the field a copy of `e`.
`e` in `g[i][j] := e;`, `p.xs[i] := e;` or `p.xs[i].y := e;` may write `g` or `p`, which
gives it other arrays. So the way to the element is walked once for the indices and once
more after `e`, see [array_paths.lyr](array_paths.lyr). The checker lets no `e` change a
vector in a field, and the write drops the old element there.

Of any other place `mem.replace` and `mem.swap` copy the record of the old contents and
then write as above, also where an input lends an element or a field. Where a call gives
the place, as in `mem.swap (row xs 0) n`, they write the record that its loan names. They
may move an owner. The copy has the same resource, and the place has another one from
then on, so each drops once. `x := e;` does the same where either value is an owner, and
drops the copy after the write. A vector and a cell are such owners as a box is. A field
may own something only before or only after the write. Unsupported are an owner in an
element or behind such a call for the first two, and all three in a unit that names
pointers. A `ref` input that takes the loan of an owner from a call only views it, and
the owner stays with its place.

## Captures

A clause value or a future captures each named binding of the frame
that makes it. Which owners its body takes along, which it lends from
their places, and where that is unsupported are on
[a page of their own](captures.md).

## Construction

A nominal value is a new resource that holds its representation. A plain
`new u32` takes the representation as given, a number in its written width.
With constructor clauses, as in `new u8 with | () -> 3 | (n : u8) -> n`, the
argument selects the clause as it selects a candidate of an overload set, see
[Calls](calls.md):
`()` takes unit, `u8` and `u32` take a number, an `option` input takes
`none` and `some`, and a nominal input the value of its declaration.
That clause runs in a frame of the nominal declaration, which owns the
argument, and its body gives the representation. `main` reports such a
value with its declaration and representation, as `value retry_count
3`. The scalar constructors `u32` and `u8` give their argument, which
then carries its width.

The checker selects a clause by the argument's type, which this
evaluator does not keep. When a number fits two heads, as a numeral
without a constructor fits both a u8 and a u32 input, the call is
unsupported rather than guessed.
Constructor clauses of one head are a group too, whose guards run in
the nominal declaration's frame, as in `new u32 with | (n : u32) when
big n -> 3 | (m : u32) -> m`.

A `default ()` call that the checker resolved constructs its target
exactly as applying that type to `()` does, through the same unit entry
and with no dictionary in between, so `default ()` at `retry_count`
reports `value retry_count 3` like `retry_count ()`. Without its
resolution the name `default` has no value and the run is unsupported.

A record runs its construction in two passes. The explicit fields are
evaluated once, in source order, in the caller's scope. Then each field
in declaration order either keeps its explicit value or runs its
initializer, in a frame of the record's declaration that sees only the
fields bound before it, so an overridden initializer never runs. The
record holds the field values. It owns something while a field does, so a
write can begin or end that, also through a loan. Such a record drops first,
where a custom destructor would run, and then its fields from the last one
declared to the first, as
[partial moves and destruction](../.x/spec/26-destruction.md#exit-paths)
orders them, so a field that owns fields drops them the same way.
`main` reports a record by label, as in
`value size (width 512, height 512)`, a product as it is written, as in
`value (3, (true, ()))`, `value (3,)` or `value (a := 1, b := 2)`, and an option as its
constructor applies, as in `value none` or `value some 5000000000`. A numeral that no
written type reached is exact, and a negative one keeps a mark of its sign, so it prints
as written, as in `value some -1`. A payload that is itself `some`, a nominal value or
`bytes` takes parentheses, as in `value some (some 255)`. Any other value, such as a
function or a cell, prints as `value other`.

A field holds the number its initializer or argument gave with the width
its declaration writes, as the checker typed it there, so
`size (width := 512,)` holds a `u32` 512 for `width : u32`. A later
initializer reads that width too, so `height : u32 := width + 1` adds as
a `u32`. `p.name` reads the field `name` of the record that `p` holds, as
[field projection](../.x/spec/26-destruction.md#field-projection-functions)
does. A receiver that is a place, a name in parentheses too, or a path of
projections from one, as `f.inner` in `f.inner.width`, stays where it is,
lent for the read, and each field of the path is read in place. Any other
receiver is a temporary, which the running frame drops once its field is
read, so `(size (width := 7,)).width + 1` gives 8. A field of a place that an argument lends to a `ref` or `mut`
input is lent in place, so `peek s.h` for `h : handle` gives `peek` a
view of the handle that `s` keeps, and the frame that owns `s` drops the
record and then the handle, as INF.PROJ.027 runs. Any other field read
must copy: one that holds a resource, read by value or from a temporary,
needs a place inside the record, so such a run is unsupported 1. So
`| (f : frame) -> f.inner.width`, for a `frame` whose `inner` is a
`size (width := 512,)`, gives 512 with request `D` as `drops - value 512`:
both records copy, so the run destroys neither. And a rule renders its
fields through the holes of a text, as RUN.UNIT.014 gives
`"title: Reading\nlimit: 3"`.

## Failure

`fail x` raises `x` as the declared failure of the call, as
[effects and handlers](../.x/spec/21-resources.md#effects-and-handlers)
describe. It unwinds to the nearest `with attempt (e)` around it, see
below, or else to main's caller, and the run reports what
[checked execution](../.x/spec/30-execution.md#integrated-mode) calls an
expected program failure:

```text
$ printf L | cat - sequence_stop.image | interpret | observe
entries 0 body - drops - logs before failed "stop"@217
```

- Evaluation stops at the raise. A sequence runs its next element, a
  call its next argument and its body, and a match its arms only after
  what comes before completes, so the log after the failure never runs.
- Failure is an exit for ownership. Each frame the failure leaves drops
  what its owners still hold, in reverse order of acquisition, and those
  drops count for the frame's declaration. When an argument fails, the
  call never starts, and the caller drops the arguments it already gave.
  When a record's initializer fails, the record's frame drops the field
  values it holds, and the record never exists.
- The failure owns its value. After main's frame is gone the run drops
  it, so `fail (reason 7)` reports `drops end failed reason 7@199`.
- The events before the raise stay. The line ends with the failure
  instead of main's value and with the offset of the `fail` that raised
  it.

A raise is not an outcome: an invalid drop or a leak found while the
failure unwinds still ends the run as `invalid`.

`with attempt (e)`, the prelude's handler of failure, protects `e` as
[typed failure composition](../.x/spec/21-resources.md#typed-failure-composition)
asks. A failure raised in `e` ends it at once, the frames it leaves drop
what they own on the way, and the scope gives `err` of the failure's
payload, while an `e` that completes gives `ok` of its value, and the
run goes on after the scope. Where a sequence discards the result, the
scope gives the payload itself, which the discard drops in the running
frame, as dropping `ok v` or `err x` drops `v` or `x`. `alloc p` selects
the provider of [boxes](storage.md), and another handler is unsupported 1.
EFF.FAIL.121 to 127 trace kept results. Around [failures of several
types](../elaborate/results.md#several-failures) the checker says in which order the
types stand in the sum. The evaluator finds the payload among them by its head, as
below, and wraps it in `inl` and `inr`. EFF.FAIL.292 to 300 trace those.

`with (attempt t) (e)` does so for a payload of type `t`. Any other failure goes on
to the next handler. The evaluator keeps no types and reads the head of `t` off the
payload, as it does for [overloads](#calls). It asks each part of a tuple, and one
that differs shows that the types do. A payload of an option, a function, a declared
type with parameters or a product with labels does not tell and is unsupported 1 there,
as is a number without a scalar. `let _ := with attempt;` protects the rest of its
sequence, whose last call then keeps the frame. EFF.FAIL.240 to 249 trace both, and
EFF.FAIL.264 and 265 take tuples.

`e?` runs `e` once and gives the payload of `ok v`, or raises that of
`err x` as `fail x` does, at the offset of `e`. EFF.FAIL.141 to 145 trace
both.

```lyren
let handle := new u32

let reason := new u32

let risky :=
  | (h : handle) : u32 -> fail (reason 7)

let keep :=
  | (h : handle) : u32 -> (with attempt (risky (handle 2); log "after"); 3)

let main :=
  | () -> keep (handle 1)
```

```text
$ printf D | cat - keep.image | interpret | observe
entries 0 body - drops risky,keep,keep destroys handle,reason,handle value 3
```

`risky`'s frame dropped its handle as the failure left it, the scope
caught `reason 7`, which `keep` dropped there, `after` never logged, and
`keep` dropped its own handle as it returned. RUN.UNIT.010 and 011 trace
the failing and the completing scope.

## Outcomes

A run that does not complete prints its outcome, its detail and the
source offset, as in `invalid 2@318`.

| Outcome | Detail |
| --- | --- |
| `invalid` | 1 a moved value was used, 2 a resource was dropped twice, 3 one leaked, 4 no arm matched, 5 a view was used after what it lends was dropped, 6 a loan conflict: a call would start with an exclusive loan of a resource that another input holds, or a resource would move while a call that has not started holds a loan of it |
| `unsupported` | 1 an expression, 2 a call, also of a function whose body is [foreign](../elaborate/bindings.md#foreign-functions), 3 a loan that another value would keep, 4 no `main` of unit or a foreign one, 5 a capture or a supplied argument that owns a resource or holds a future, 6 an [operation of the host](record.md) that no recorded run answers |
| `limit` | 1 declarations, 2 bindings, 3 events, 4 resources, 5 values, 6 steps, 7 depth |

An invalid outcome means the checker accepted a unit it should have
rejected. A missing feature and an exhausted limit never count as a
completed run or a failure. An outcome or a failure of a
[value at build time](stages.md) has the word `comptime` before
it. Once a run raised a failure or ended, a
missing feature that only reflects the value it did not give is no new
outcome.

## Reports for lyr

`lyr exec` runs a unit with request `P`, so the observer prints
what the program gave: each log entry on a line of its own and, after a
completed run, `value` and main's value. If that value is an
[exit](../.x/spec/30-execution.md#program-entry), it has no line. After a NUL, which no
such line holds, comes the row `exit 7` of such a program, with which `lyr` ends, and
then rows for the user: why the run stopped, if it did, and that
[something did not fit](texts.md#limits) into these lines. A row, as
`N34@81 main failed with "too large"`, goes to the CLI diagnostics, and the
first one decides the exit status.

| Code | Severity | Run |
| --- | --- | --- |
| N34 | Error | a failure reached main's caller, at the `fail` that raised it, or left a `comptime` expression, as in `comptime failed with "zero"` |
| N35 | Warning | unsupported, as in `Not evaluated yet: unsupported call` |
| N36 | Warning | limit, as in `the evaluator's limit on steps was reached`, or `on output` where a text or a value printed as `other` for want of room |
| N37 | Error | invalid, as in `The checker accepted a run that used a moved value` |

## Limits and cost

| Limit | Bound |
| --- | --- |
| declarations | 1,024 in 1,024 name buckets |
| bindings | 512 |
| events | 262,144 |
| resources | 262,144 |
| values | 640,000 records of 16 bytes |
| steps | 2,000,000, see [Steps](#steps) |
| depth | 120, less what the value of the most levels reserves, nested evaluations, constructions, guards of a group's clauses and applications of leftover arguments |
| levels of a value | 64, see [Ownership](ownership.md) |
| resolutions | 256 resolved `default` calls, read before the run |

Both filters have 15 MiB of memory, and the arena takes 14,333,984 bytes beside the
syntax arena. Its tables start as zeros and the values lie at the end, so a run
touches only the memory that it uses: a small unit takes 3.6 MiB and as long as it
took with an arena of 0.7 MB. Three words for each node of the tree, the type that
the checker gave a numeral and the two of [facts.lyr](facts.lyr), have no use in the
observer. A value is never
freed during a run. Unit, the Booleans, none and each prelude word have
one shared value, and a function, a constructor or a top-level value is
made at its first use and shared by every later one, so a call or a
discarded result takes no record and reading a top-level value never
runs its initializer again.
Each capture takes a value record, so making a clause value in a frame
of n named bindings takes n records. A number that needs more than two
words takes a record more for each four of them, so 2^65535 - 1 takes 513,
see [Wide numbers](operators.md#wide-numbers).

A name lookup compares only the declarations whose names hash to the
same bucket, as the checker's lookups do, and only when the run meets the name
the first time. A local is found by the node that binds it. A loop that calls a
function in each turn takes about 570,000 B0 records a turn that way. On darwin-01 a main that calls
each of 1,000 functions once runs to its value in 0.18 s of user time.

A function that builds a list by recursion meets the limit on depth before that on levels.
With 120 evaluations and 64 levels,

```lyren
| n -> cons (n, box (build (n - 1)))
```

ends after 19 boxes, since each takes six evaluations. With the call in a local each takes
three, and 31 boxes fit, as many as a value holds:

```lyren
| n -> (
  let rest := build (n - 1);
  cons (n, box rest)
)
```

### Steps

A step is a measure of work. An evaluation takes one, and so does each of these:

- a declaration of its name's bucket that the first lookup of a name compares
- a capture that a lookup compares, eight places of the stack that it passes, or four
  inputs that a partial application or a clause value looks through
- an arm that does not match, a clause that a call selects, three inputs that it
  names, or an input that a partial application kept
- an argument or an input of a function type that the search for a
  [type letter](#ownership-at-run-time) reads
- a source byte that a capture check scans, or a node that the lending walk visits
- eight pairs that a walk of a whole value passes, which looks for what moves
- half of a `mem.replace` or a `mem.swap`, beside the step of its call
- a step of a [layout query](../elaborate/layouts.md#layout-queries)
- an operation on two floating numbers, and more for a quotient, for `float 128` and
  for [wide numbers](operators.md#wide-numbers)

Native B0 code runs on a fixed fuel of B0 records, 75 billion for 15 MiB, and stops
once it is spent. A step of a plain call takes about 35,500 of them. The run writes its
trace at the end, 230 for each byte of up to 14 MB. So behind 1,880,000 steps
the run takes another one for each 128 bytes that the trace has by then. With
[call_budget](../../tests/compiler/execution/cases/call_budget.lyr) of the execution
suite 5% of the fuel is left when the run has ended, and
[fuel.lyr](../../tests/compiler/execution/fuel.lyr) fails there once it is less than 3%.
With [trace_budget](../../tests/compiler/execution/cases/trace_budget.lyr), whose trace
has 10 MB, at least 2% is left. To read the largest unit can take more than that. On
darwin-01 the steps take about a second of user time.

A loop of 100,000 turns ends with its value if a turn takes at most 20 steps, as one
that tests a number, calls a function and goes on with two arguments does. One that
makes a record anew in each turn takes 30 and stops after 66,000 turns.

Asking whether the run has halted reads one byte, which every
evaluation does several times.

Joined, the run filter takes 481,400 of the 1,310,719 bytes and about 98,900 of
the 327,678 tokens that the
[wide compiler](../bootstrap/c0/core/README.md#units-with-more-tokens) reads, and
the observer, with the lexer's text decoder, 102,200 bytes and about 21,200 tokens.
A written byte takes a system call, and the run filter writes the tree again for
the observer, so lookup_cost's run took 0.28 s and its report 0.03 s on darwin-01.

## Not yet

Captures of an owner's resource or future that the walk cannot place,
partial applications of a callee that owns its captures, captures of a
view of a future, suspension itself, loans kept inside other values, a
type letter whose loan only a signature, a function's result or a part of
an argument shows, whose place then moves, the exclusivity of a `mut` loan
taken as a value or by a type letter, patterns of products
with labels that no record declares, moving a field that does not copy out by value, the
leading-dot projection function `.name`, what the
[handlers](../elaborate/handlers.md) of a program do not take, destructors with effects
and constructor clauses are missing, and so is the checker's choice between heads that one
value class does not tell apart, as `u8` and `u32` inputs, for a numeral that no written
type reached. So are a comparison chain, an integer written with a point or an exponent,
a choice between heads by any other integer type, and the loan that a clause value bound
in the caller's frame keeps while a later call takes the same place exclusively, which
needs the liveness of that binding, since a clause value that no later use reaches keeps
no live loan. The checker rejects the kept readers that the evaluator ends with invalid
6, a call's own input and a pending future of its caller or of a moved place's frame.
Nor does the evaluator see that a local which views `x` is read after `bump x` took `x`
exclusively, as in `let v := view x; bump x; size v`, so that run completes, although
the checker [rejects it](../elaborate/loans.md) at `x`.
