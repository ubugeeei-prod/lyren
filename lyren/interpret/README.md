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
3. [frames.lyr](frames.lyr) runs a body in the frame of its call, and a
   [call in last position](calls.md#calls-in-last-position) in the same frame.
4. [guards.lyr](guards.lyr) runs matches and their guards, selects the
   clause that an argument takes, through the guards of its group, and
   reads the width that a written type names. An input that is a name alone
   and a clause without a result have the types that the parse filter took
   from the signature.
5. [numerals.lyr](numerals.lyr) tests a numeral pattern against a number and
   reads the integer scalar that a name spells.
6. [floats.lyr](floats.lyr) gives a numeral the scalar that a written type
   names and keeps the literals.
7. [literals.lyr](literals.lyr) reads the exact value of a numeral and rounds a
   number to a floating format, see [floats](floats.md). The
   [generator](../generate/lowering.md) joins this file, too.
8. [reals.lyr](reals.lyr) runs the operators on floating numbers, and
   `ieee.equal` and `bits.equal`, and gives the bits of a number.
9. [records.lyr](records.lyr) constructs nominal values, through their
   constructor clauses or, for a record, field by field, reads fields,
   writes cells and drops values.
10. [handlers.lyr](handlers.lyr) finds the handler of a scope `with h (e)` and
    runs `with attempt (e)`.
11. [storage.lyr](storage.lyr) makes boxes and arenas and runs the scope
    `with (alloc p) (e)`.
12. [pointers.lyr](pointers.lyr) runs the members of `ptr` and asks each access
    of a place that has a pointer or a loan whether it is valid.
13. [operators.lyr](operators.lyr) runs the operators on integers and truth
    values.
14. [overflow.lyr](overflow.lyr) runs `checked.add`, `overflowing.add` and
    `saturating.add`, and the same forms of `sub` and `mul`.
15. [bits.lyr](bits.lyr) runs the bit operations and the shifts.
16. [division.lyr](division.lyr) runs `div`, `mod`, `quot` and `rem`.
17. [wide.lyr](wide.lyr) runs numbers of more than 64 bits.
18. [quadruple.lyr](quadruple.lyr) rounds to `float 128` and runs its
    operators, with whole numbers of any size.
19. [lanes.lyr](lanes.lyr) runs [vectors and masks](operators.md#lanes).
20. [arrays.lyr](arrays.lyr) makes arrays and reads their elements.
21. [slices.lyr](slices.lyr) makes the slices `xs[a..b]` and runs `slice.get`.
22. [locals.lyr](locals.lyr) runs sequences, binds their locals and drops
    them when they end. An application runs there too, `drop x` among them,
    since the input of a pipeline waits for it as a hidden local.
23. [sums.lyr](sums.lyr) constructs values of declared sums and gives a
    payload the widths that its declaration writes.
24. [results.lyr](results.lyr) makes the values `ok v` and `err x` and reads
    the types that `result t e` writes.
25. [products.lyr](products.lyr) makes products, names the inputs of a clause,
    binds the parts of products and records in patterns and takes them out of
    what a match or a call consumes.
26. [letters.lyr](letters.lyr) finds the loans that a type letter stands for.
27. [futures.lyr](futures.lyr) makes clause values and futures with their
    captures, awaits futures and runs the children of `join` and `race`.
28. [tasks.lyr](tasks.lyr) runs `with scope (e)` and the tasks that `fork`
    gives it.
29. [atomics.lyr](atomics.lyr) runs the operations on atomic cells.
30. [vectors.lyr](vectors.lyr) runs [growable vectors](storage.md#vectors).
31. [stages.lyr](stages.lyr) evaluates the `comptime` expressions before
    `main` and writes their values into a tree, see
    [values at build time](stages.md).
32. [extents.lyr](../compiler/layout/extents.lyr) and
    [layouts.lyr](../elaborate/layouts.lyr) compute the layout of a written
    type, and [queries.lyr](queries.lyr) answers `mem.size_of`,
    `mem.align_of` and `mem.offset_of` with them.
33. [text.lyr](../syntax/text.lyr) and [fragments.lyr](../syntax/fragments.lyr)
    decode a literal, and [texts.lyr](texts.lyr) runs `str.len`, `str.get`,
    `str.slice` and `string.view` on the [bytes](texts.md#how-a-program-reads-a-text).
34. [run.lyr](run.lyr) calls `main` and checks that nothing leaked.
35. [main.lyr](main.lyr) is the run filter.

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
[types of the numerals](operators.md) that no written type gives and the
conversions, which only the generator needs. A row that does not fit the image, a missing end or a byte after it runs nothing. Without
the table a `default` call and an operation on two such numerals are
unsupported 1.

The run filter writes the request, the tree it loaded and the trace:
the arena's registers, declarations, events, value records and the bytes of the
texts that the program read, as `trace_region` in trace.lyr lays them out. The
observer reads them back at the same places, so both filters must come from the
same arena.lyr and trace.lyr. It prints as the request asks, and `unsupported tree` when the run filter
had no tree or resolutions to run, which it shows by writing the request
alone. Requests `P` and `N` print [reports for lyren](#reports-for-lyren).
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

Only a value of a nominal type, a [box](storage.md), or an option that holds
one, is a resource and moves. Every other value is shared by all of its uses.
Each call has a frame of bindings. An owner drops what it still holds when its
frame ends, in reverse order of acquisition, and a view never does.

- An argument for a `ref` or `mut` input is lent: a place, in
  parentheses too, stays with its owner and the callee's binding is a
  view. Any other argument moves, and the callee owns it. A temporary
  lent to such an input belongs to the callee's frame, which drops it as
  the call ends, while the input only lends it. An implicit input such as
  `{e : effect}` takes no argument and one in braces, as `{f := option}`, gives
  none, since effects and types are not values.
- A type letter may stand for a loan. In `apply size h`, for `apply` of type
  `(a -> b) -> a -> b` and a `size` that takes a `ref`, the checker solves `a`
  from `size` and lends `h`. The evaluator reads that off the arguments before
  `h`: a function that lends where its type names the letter, or a loan for an
  input that the letter types itself. A partial application keeps it for its
  next 32 inputs. A name that braces bind works as a letter does. A call that
  writes a loan in braces, as `{a := ref t}`, or a function that may give one,
  as `{f := (| t -> t)}`, is unsupported 2, since no argument shows it.
- A view lends what its owner holds only while that lives. Using a view
  whose resource was dropped, as when a clause value or a partial
  application keeps the view longer than the owner, ends the run as
  invalid 5. The resource may be in an option or a cell that the view
  lends.
- A `mut` input holds what it lends alone once its call starts. A call
  whose other input holds the same resource, lent or owned, as
  `append stream stream` for a `mut` and a `ref` input, never starts:
  invalid 6 at the call. Nor does one whose resource a call around it
  has been lent and not started yet, as `refill` in
  `reserve stream (refill stream)`, since that loan lasts as long as
  `reserve`. A reader inside an argument's own call has ended by then,
  and a copied `u32` holds no resource. Nor does a call whose other
  input is a clause value or a future that keeps the resource through a
  capture its body names, as `reserve h (| () -> peek h)`: the call could
  read it while the `mut` input holds it. Every named binding of the
  maker is captured, so a body that never names `h` keeps no reader of
  it, and one that binds an `h` itself, as in `(| () -> (let h := u32 4; h))`,
  is unsupported 5 there. Nor does a call while a future of the caller that
  has not run, alone or inside an option, a sum, a product or a scope, keeps
  such a reader, as `bump h` in
  `match future (size h) with | pending -> (bump h; pending.await)`, since a
  suspended computation keeps its loans until it completes or is cleaned up.
  After `pending.await` the same `bump h` runs. Until its call starts, or
  becomes a partial application, an argument lent from a place is pending, and
  then a view.
- Nor may a place move while a loan of it is pending, as `close stream`
  in `measure stream (close stream)`: the move itself is invalid 6, the
  first event that breaks the rule, even when no call reads the stream
  later, so such a run no longer completes. A clause value or a future
  made there that consumes the place moves it too, where it is made.
  Nor may it move while a future of the frame that has not run keeps a
  reader of it, as `close h` in `match future (size h) with | pending
  -> (close h; pending.await)`: invalid 6 at that `h`, where the run
  used to go on until the awaited future read the dropped handle.
- A consuming use of a view, as a result or a match subject, gives a
  loan: a value that lends the view's value and drops nothing. An
  argument or a subject binds a loan as a view, so a function can return
  its `ref` input and the loan is lent on. Passing a loan whose resource
  was dropped, as a loan of a temporary its callee dropped, is invalid 5.
  No other value keeps a loan: a field, an option, a cell's contents, a
  representation or `main`'s value that would is unsupported 3.
- A clause value runs in a frame of its own, like a declared function,
  and its drops count for the declaration that calls it.
- `future e` keeps `e` unevaluated. `.await` runs it in a frame of its
  own and gives its value. An owner that the future took and its run did
  not use, as `h` in `future (false ∧ close h)`, drops as the run ends.
- `join` and `race` keep the futures of a product. `.await` runs these
  children in input order, each one to its end, since nothing here waits for
  an event. `join` holds each result until all children have one. The first
  failure ends the scope, which then drops the results that it holds and what
  the children after the failing one captured. The first child of a `race`
  reports before any other could, with its value or its failure, so no other
  one starts, and the scope drops what they captured. It drops both in input
  order, as [chapter 29](../.x/spec/29-concurrency.md#closing-and-publication)
  orders the reports of independent children. A scope that nothing awaits
  drops its children as a product does, the last one first.
- `fork f` in `with scope (e)` makes a task that waits, and `e` goes on. The
  await of a task that waits runs all waiting tasks of its scope, in the order
  of their forks, and then gives the result of that one. When `e` has given its
  value and its locals are gone, the scope runs the tasks that are left. The
  owner of a task owns its result, so dropping it before the task ran does not
  stop the task, whose result then drops at once. The provider that serves the
  scope serves its tasks. A failure of `e` or of a task ends the scope: the tasks
  that still wait never start, and the scope drops what they captured in the
  order of the forks. No attempt inside a scope that the failure of its task ends
  catches that failure. An inner scope that it ends as well drops what waits
  there first.
- A clause value or a future captures the places it may use where it is
  made, as [functions](../.x/spec/28-computation.md#functions) retain
  places. See [captures](#captures).
- A cell moves like a resource and dropping it drops its contents.
  `cell.set` lends the cell, replaces the contents in place, so every
  loan sees the write, and drops the old contents in the running call. A
  cell made for the write alone is dropped after it.
- An atomic cell moves in the same way. The evaluator runs one thread, so each
  operation of [chapter 22](../.x/spec/22-memory.md) acts at once and the next one
  sees it, whatever their orders. A run shows sequential results only.
- A value of a declared sum is no resource of its own. It owns its
  payload, so it moves when the payload holds a resource. A match takes
  the bound payloads out of its subject and drops the others.
- A value of a result, `ok v` or `err x`, owns its payload as a value of a
  declared sum does, moves, drops and counts levels like one, and prints as
  its constructor applies, as in `value err 7`. A type written as
  `result u8 u32` gives the numbers in either payload their width.
- A product owns its components, which run once each from left to right.
  When a later one fails, those made before it drop. Dropping the
  product drops them from the last to the first. A pattern `(x, _)`
  takes the parts that it names out of the product and its owner keeps
  the rest, in an arm and as an input. So `| (x, _) z -> 3` drops `z`,
  then `x` and then the part that has no name, as
  [RUN.UNIT.053](../.x/tests/evaluation/units/products.lyr) runs.
- A value of more than 16 levels is `limit 7`. A constructor with a
  payload, a product, a record, an array and a box are a level each, and so
  is a clause value, a future or a partial application that owns something.
  What a cell, an option or a nominal value holds adds its own levels only.
  Dropping or matching a value takes native frames for each level, so once
  one of n levels exists, the run nests n / 2 levels less, rounded up.
- A match evaluates its subject once and a hidden binding owns it, or
  views it when the subject is a loan. An arm's binder is a view of what
  its pattern matches, the payload under `some`, also nested, or the
  whole subject for a lone name. A record pattern, as `(width := w)`,
  binds views of its fields and `_` none, and the hidden owner keeps the
  record. A pattern `t p` of a nominal type matches `p` with the
  representation in the same way. A numeral pattern matches the number it names and binds nothing:
  the signs and all words of the two are compared, since an `i128` -1 and
  18446744073709551615 share their first two words. A numeral that the
  evaluator does not read as a value either, as `1e2`, is unsupported 1
  once an arm with it is tried. Once the arm is taken, a binder of a field
  that holds a resource takes it out of the record, as chapter 26 moves `h`
  alone out of `s`: the arm drops it, or what it was given to does, and the
  hidden owner drops the rest after the arm, so `(h := x, n := m) -> close x + m`
  destroys the handle in `close` and then the record, as TYP.MATCH.025
  runs. A guard that fails first moves nothing.
- A guard runs once and its entry is recorded. When it fails, the arm's
  views are discarded and nothing is destroyed. The next arm sees the
  original owner intact.
- When the guard holds, or the arm has none, the view becomes the owner
  and the hidden owner gives up what the view holds, unless the subject
  is a loan, whose binder stays a view. Then the body runs. Whatever no
  arm took is dropped when the match ends.
- After `main` returns, its value is dropped and every resource must have
  been dropped exactly once.

The checker rejects a move under a pending loan, and the evaluator, run
anyway as suite 48 does, stops at the same place:

```text
$ printf I | cat - tests/compiler/destruction/cases/idle_reserve.lyr | parse > idle_reserve.image
$ printf C | cat - idle_reserve.image | elaborate > idle_reserve.checked
$ printf C | cat - idle_reserve.checked idle_reserve.image | settle
rejected ownership@324
$ printf D | cat - idle_reserve.image | interpret | observe
invalid 6@324
```

In `reserve h (close h)`, `close` takes `h` while `reserve`'s exclusive
loan of it is pending, and `reserve` never reads `h` afterwards, so
before moves asked for pending loans this run completed with `value 8`.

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
last owner bound, so the first handle goes before the second one. Several
names, a pattern and `let _ := with h;` of any handler but `unsafe` are
unsupported 1, as they are for the checker.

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
is selected before `i` runs, and an index that is not below the length ends
the run as unsupported, although the checker accepts none. The elements
share one type, so a numeral beside `f32 1.5` rounds to that format. A report
spells an array as its literal, `value [7, 5, 12]`. An element that is an
owner or holds a loan or a future is unsupported.

`xs[i] := e` selects the element, then runs `e` and writes the value into the
record of the element. A `mut` binding, a loan and a slice share the records of
their owner, so each of them sees the write. A number that shows no scalar takes
that of the element before it, and without one the run ends as unsupported.

The array of `stack.array u8 16` starts with a length and no records, since no
chapter says what its elements hold. The first write to an element adds a record
with its index, which a read of the array or of a slice of it finds, so 4,096
elements cost only those written. A read or a write passes the records of the
elements that were reached later, and each is a step. Reading an element that
nothing wrote and moving the array end the run as unsupported.

A slice `xs[a..b]` is a loan of an array value that shares the records of
`xs` from `a` up to `b`, so making one copies no element, and `mut` changes
nothing about it. `xs` is selected first, then `a` and `b` run. Bounds that
are out of order or past the length end the run as unsupported, although the
checker accepts none. As other loans, a slice inside an option, a cell or a
record, or as the result of `main`, is unsupported.

`slice.get i xs` runs `i` and then `xs`, and never fails: an index past the
slice gives `none`. Its option holds the element itself and no loan of it, which
shows no difference, since an element owns nothing and the checker lets nobody
write to it while the option lives. Without its slice, as in `slice.get 1`, it is
unsupported.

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
record holds the field values. Its own resource drops first, where a
custom destructor would run, and then its fields from the last one
declared to the first, as
[partial moves and destruction](../.x/spec/26-destruction.md#exit-paths)
orders them, so a field that owns fields drops them the same way.
`main` reports a record by label, as in
`value size (width 512, height 512)`, a product as it is written, as in
`value (3, (true, ()))` or `value (3,)`, and an option as its constructor
applies, as in `value none` or `value some 5000000000`. A numeral that no
written type reached is exact, and a negative one keeps a mark of its
sign, so it prints as written, as in `value some -1`. A payload that is
itself `some`, a nominal value or `bytes` takes parentheses, as in
`value some (some 255)`. Any other value, such as a function or a cell,
prints as `value other`.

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
read, so `(size (width := 7,)).width + 1` gives 8 and drops the record in
`main`. A field of a place that an argument lends to a `ref` or `mut`
input is lent in place, so `peek s.h` for `h : handle` gives `peek` a
view of the handle that `s` keeps, and the frame that owns `s` drops the
record and then the handle, as INF.PROJ.027 runs. Any other field read
must copy: one that holds a resource, read by value or from a temporary,
needs a place inside the record, so such a run is unsupported 1. So
`| (f : frame) -> f.inner.width`, for a `frame` whose `inner` is a
`size (width := 512,)`, gives 512 with request `D` as `drops
width_of,width_of destroys frame,size value 512`: the frame that owns `f`
dropped it, the record first and then its field, and a rule renders its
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
EFF.FAIL.121 to 127 trace kept results.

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
| `unsupported` | 1 an expression, 2 a call, also of a function that an [import](../elaborate/bindings.md#calls) binds, 3 a loan that another value would keep, 4 no `main` of unit or an imported one, 5 a capture or a supplied argument that owns a resource or holds a future |
| `limit` | 1 declarations, 2 bindings, 3 events, 4 resources, 5 values, 6 steps, 7 depth |

An invalid outcome means the checker accepted a unit it should have
rejected. A missing feature and an exhausted limit never count as a
completed run or a failure. An outcome or a failure of a
[value at build time](stages.md) has the word `comptime` before
it. Once a run raised a failure or ended, a
missing feature that only reflects the value it did not give is no new
outcome.

## Reports for lyren

`lyren exec --next` runs a unit with request `P`, so the observer prints
what the program gave: each log entry on a line of its own and, after a
completed run, `value` and main's value. After a NUL, which no such line
holds, come rows for the user: why the run stopped, if it did, and that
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
| events | 512 |
| resources | 2,048 |
| values | 4,096 records of 16 bytes |
| steps | 40,000, within the native fuel of B0 code, counting one per declaration of its name's bucket or capture a name lookup compares, one per eight places of the stack it passes, one per source byte a capture check scans, one per node the lending walk visits, one per argument or input of a function type that the search for a [type letter](#ownership-at-run-time) reads and one per step of a [layout query](../elaborate/layouts.md#layout-queries) |
| depth | 31, less what the value of the most levels reserves, nested evaluations, constructions, guards of a group's clauses and applications of leftover arguments |
| resolutions | 256 resolved `default` calls, read before the run |

The arena takes 202,836 bytes beside the syntax arena. The last 98,304 hold a
word for each node of the tree, the type that the checker gave a numeral, and
the observer goes without them. A value is never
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
same bucket, as the checker's lookups do. On darwin-01 a main that calls
each of 1,000 functions once runs to its value in 0.18 s of user time.

Native B0 code runs on a fixed fuel of B0 records and stops without a
line once it is spent. With call_budget of the execution suite, a limit
of 45,000 steps still ends the run and one of 46,000 writes no trace,
when the repository's Darwin lowerer builds the run filter, so the 40,000
steps leave about an eighth of the fuel. On darwin-01 they take 0.26 s of
user time. Asking whether the run has halted reads one byte, which every
evaluation does several times.

Trimmed as the replays build them, the run filter takes 258,800 of the
655,359 bytes and about 70,000 of the 163,838 tokens that the
[wide compiler](../bootstrap/c0/core/README.md#units-with-more-tokens) reads, and the observer, with
the lexer's text decoder, 62,700 bytes and about 17,700 tokens. A written byte
takes a system call, and the run filter writes the tree again for the
observer, so lookup_cost's run took 0.28 s and its report 0.03 s on darwin-01.

## Not yet

Captures of an owner's resource or future that the walk cannot place,
partial applications of a callee that owns its captures, captures of a
view of a future, suspension itself, loans kept inside other values, a
type letter whose loan only a signature, a function's result or a part of
an argument shows, whose place then moves, the exclusivity of a `mut` loan
taken as a value or by a type letter, products with labels that no record
declares, moving a field that does not copy out by value, the leading-dot
projection function `.name`, effects other than `log` and `fail`, handlers
other than `attempt`, `alloc`, `scope` and `unsafe`, destructors with effects,
constructor clauses and top-level values that hold
resources are missing, and so is the checker's choice between heads that one
value class does not tell apart, as `u8` and `u32` inputs, for a numeral that
no written type reached. So are a comparison chain, an integer
written with a point or an exponent, a choice between heads by any other
integer type, and the loan that a clause value bound in the caller's frame
keeps while a later call takes the same place exclusively, which needs the
liveness of that binding, since a clause value that no later use reaches
keeps no live loan.
The checker rejects the kept readers that the evaluator ends with invalid 6, a
call's own input and a pending future of its caller or of a moved place's
frame. Nor does the evaluator see that a local which views `x` is read after
`bump x` took `x` exclusively, as in `let v := view x; bump x; size v`, so
that run completes, although the checker [rejects it](../elaborate/loans.md)
at `x`.
