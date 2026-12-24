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
outcomes, events and value records that both filters read, with one LF
between files. For the run filter, then join these files in this order.

1. [values.lyr](values.lyr) makes values, resources, captures and texts
   with the values of their holes, and wraps integers.
2. [evaluate.lyr](evaluate.lyr) evaluates names, calls and groups in frames
   of bindings.
3. [guards.lyr](guards.lyr) runs matches and their guards, selects the
   clause that an argument takes, through the guards of its group, and
   reads the width that a written type names. An input that is a name alone
   and a clause without a result have the types that the parse filter took
   from the signature.
4. [numerals.lyr](numerals.lyr) tests a numeral pattern against a number and
   reads the integer scalar that a name spells.
5. [floats.lyr](floats.lyr) rounds a number to a floating format and gives
   a numeral the scalar that a written type names.
6. [literals.lyr](literals.lyr) reads the exact value of a numeral that no
   integer of 64 bits holds, see [floats](floats.md).
7. [reals.lyr](reals.lyr) runs the operators on floating numbers.
8. [records.lyr](records.lyr) constructs nominal values, through their
   constructor clauses or, for a record, field by field, reads fields,
   writes cells and drops values.
9. [handlers.lyr](handlers.lyr) runs a handler scope, `with attempt (e)`.
10. [operators.lyr](operators.lyr) runs the operators on integers and truth
    values.
11. [overflow.lyr](overflow.lyr) runs `checked.add`, `overflowing.add` and
    `saturating.add`, and the same forms of `sub` and `mul`.
12. [bits.lyr](bits.lyr) runs the bit operations and the shifts.
13. [wide.lyr](wide.lyr) runs numbers of more than 64 bits.
14. [division.lyr](division.lyr) runs `div`, `mod`, `quot` and `rem`.
15. [arrays.lyr](arrays.lyr) makes arrays and reads their elements.
16. [locals.lyr](locals.lyr) runs sequences, binds their locals and drops
    them when they end. An application runs there too, since the input of a
    pipeline waits for it as a hidden local.
17. [sums.lyr](sums.lyr) constructs values of declared sums, binds their
    payloads in patterns and takes fields out of what a match consumes.
18. [storage.lyr](storage.lyr) makes boxes and arenas and runs the scope
    `with (alloc p) (e)`.
19. [stages.lyr](stages.lyr) evaluates the `comptime` expressions before
    `main` and writes their values into a tree.
20. [results.lyr](results.lyr) makes the values `ok v` and `err x` and reads
    the types that `result t e` writes.
21. [run.lyr](run.lyr) calls `main` and checks that nothing leaked.
22. [main.lyr](main.lyr) is the run filter.

For the observer, join [text.lyr](../syntax/text.lyr) and
[fragments.lyr](../syntax/fragments.lyr) of lyren/syntax, which decode a
literal as the lexer reads it, then [observe.lyr](observe.lyr), which
reports a run in one line, [float_text.lyr](float_text.lyr), which spells
its floating numbers, and [report.lyr](report.lyr), the observer filter.

Request `R` runs the unit in the image that follows it, and request `L`
runs it the same way and also lists the text of each log entry, in
order, after `logs`. Request `D` runs it and names the declaration of
each value destroyed, in order, after `destroys`, so a test can see
which owner went first, then lists the log entries as `L` does. When the
unit calls `default`, the resolutions that the checker's request `E`
wrote for the same image follow the image. Each must name an application
in the image and a nominal declaration of the unit, the table must end
the input and hold at most 256 records, or nothing runs.

The run filter writes the request, the tree it loaded and the trace:
the arena's registers, declarations, events and value records, as
`trace_region` in arena.lyr lays them out. The observer reads them back
at the same places, so both filters must come from the same arena.lyr. It
prints as the request asks, and `unsupported tree` when the run filter
had no tree or resolutions to run, which it shows by writing the request
alone. Requests `P` and `N` print [reports for lyren](#reports-for-lyren).
A trace that ends early, goes on or counts more records than
their tables hold prints nothing, as an unknown request does in either
filter.

```text
$ printf I | cat - lyren/.x/tests/guards/fallback.lyr | parse > fallback.image
$ printf C | cat - fallback.image | elaborate
accepted
$ printf R | cat - fallback.image | interpret | observe
entries 1 body recover drops recover value 2
```

The guard ran once and failed, the fallback arm took the payload, and
`recover` dropped it when its call ended. main gave 2.

## Values at build time

Every request that runs a unit first evaluates its `comptime` expressions,
in the order of the tree, an inner one before the one around it, also in
code that `main` never reaches. Each is evaluated once, and every use reads
that value from the table of resolutions, which holds 256 records. Past
them a use evaluates its expression again, to the same value.

Request `S` stops there and prints `accepted`, for a check that runs no
program. Request `K` writes the tree image again with each value as a
literal in the place of its expression, for the
[generator](../generate/), which knows nothing of `comptime`. It writes a
`u32`, `true` and `false`. A number of another scalar, or of none that a
type shows, and any other value are unsupported there. A value that owns a
resource, a loan or a future is unsupported for every request, since the
program may use it many times.

An expression without a value stops the build and `main` does not run:
[chapter 16](../.x/spec/16-division.md) and
[chapter 30](../.x/spec/30-execution.md) say that an unhandled failure
at comptime gives no value. The line names the phase, as in
`comptime failed "zero"@174` or `comptime limit 6@252`.

All of a unit's values together may take 20,000 of the 40,000 steps. No
chapter gives a number. This one leaves `main` as many again and keeps the
whole run within the native fuel. The other limits are shared with `main`,
so a build that fills the value records leaves `main` fewer.

## Ownership at run time

Only a value of a nominal type, a [box](storage.md), or an option that
holds one, is a resource and moves. Every other value is shared by all of its uses. Each
call has a frame of bindings. An owner drops what it still holds when its
frame ends, in reverse order of acquisition, and a view never does.

- An argument for a `ref` or `mut` input is lent: a place, in
  parentheses too, stays with its owner and the callee's binding is a
  view. Any other argument moves, and the callee owns it. A temporary
  lent to such an input belongs to the callee's frame, which drops it as
  the call ends, while the input only lends it. An implicit input such as
  `{e : effect}` takes no argument, since effects are not values.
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
  it, and one that binds an `h` itself, as in
  `(| () -> (let h := u32 4; h))`, is unsupported 5 there. Nor does a call while a future of the caller that has not run
  keeps such a reader, as `bump h` in `match future (size h) with |
  pending -> (bump h; pending.await)`, since a suspended computation
  keeps its loans until it completes or is cleaned up. After
  `pending.await` the same `bump h` runs. Until its call starts, or
  becomes a partial application, an argument lent from a place is
  pending, and then a view.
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
- A clause value or a future captures the places it may use where it is
  made, as [functions](../.x/spec/28-computation.md#functions) retain
  places. See [captures](#captures).
- A cell moves like a resource and dropping it drops its contents.
  `cell.set` lends the cell, replaces the contents in place, so every
  loan sees the write, and drops the old contents in the running call. A
  cell made for the write alone is dropped after it.
- A value of a declared sum is no resource of its own. It owns its
  payload, so it moves when the payload holds a resource. A match takes
  the bound payloads out of its subject and drops the others. Dropping a
  pair drops the right part, then the left, the reverse of the order that
  made them. When a later part fails, the parts made before it drop. A
  value nested in more than 16 levels of sums and pairs is `limit 7`.
  Dropping or matching one takes native frames for each level, so once a
  value of n levels exists, the run nests n / 2 levels less, rounded up.
- A value of a result, `ok v` or `err x`, owns its payload as a value of a
  declared sum does, moves, drops and counts levels like one, and prints as
  its constructor applies, as in `value err 7`. A type written as
  `result u8 u32` gives the numbers in either payload their width.
- A match evaluates its subject once and a hidden binding owns it, or
  views it when the subject is a loan. An arm's binder is a view of what
  its pattern matches, the payload under `some`, also nested, or the
  whole subject for a lone name. A record pattern, as `(width := w)`,
  binds views of its fields and `_` none, and the hidden owner keeps the
  record. A numeral pattern matches the number it names and binds nothing:
  the signs and all words of the two are compared, since an `i128` -1 and
  18446744073709551615 share their first two words. A numeral that the
  evaluator does not read as a value either, as `1e2`, is unsupported 1
  once an arm with it is tried. Once the
  arm is taken, a binder of a field that holds a
  resource takes it out of the record, as chapter 26 moves `h` alone out
  of `s`: the arm drops it, or what it was given to does, and the hidden
  owner drops the rest after the arm, so `(h := x, n := m) -> close x + m`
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
$ printf C | cat - idle_reserve.image | elaborate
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
  a truth value, an integer, a text or unit, so no loan of a local leaves
  it.
- A future moves from place to place even when it owns nothing, so
  `let _ := f;` ends the loans that `f` kept.

```text
$ printf D | cat - binding_moved.image | interpret | observe
entries 0 body - drops main,main destroys first,second value 3
```

There `let x := first 1; let y := second 2; let z := x;` left `z` as the
last owner bound, so the first handle goes before the second one. Several
names, a pattern and `let _ := with h;` are unsupported 1, as they are
for the checker.

## Calls

A call evaluates its callee, then its arguments once, left to right, in
the caller's scope, then runs the clause in a frame of its own. As
[functions](../.x/spec/28-computation.md#functions) describe:

- The input of a pipeline `x |> f a` runs before `f` and `a` and waits as
  a temporary owner of the caller's frame until the call takes it as its
  last argument, so it drops once if the stage fails first. A place runs
  nothing: the call lends or takes it in its turn.
- Too few arguments make a partial application. The call does not start,
  and the partial application keeps the function or clause value and the
  values supplied so far. A later call binds those first, then its own
  arguments, so `twice (first (note "once" 7))` logs `once` a single time.
  It shares the values it keeps, except a resource or a future that an
  owner or a lent temporary supplied: the partial application owns that
  one, as the frame of the call that has not started would, moves like a
  resource and drops it when it is dropped. The call that binds it takes
  it, once, so a second call finds it moved, invalid 1. A place lent to
  a `ref` or `mut` input stays a view, and every later call binds it as
  one. A view of a future, and a callee that owns its captures, stay
  unsupported 5.
- Arguments left over apply to the call's value, as application
  associates left. `make (note "a" 5) (note "b" 9)` runs `make`'s body
  before it evaluates the second argument, and logs `a,made,b`.
- A callee of several clauses takes one input, and its clauses form a
  group for each head of that input's type, an overload set when there
  are several heads. The checker selected the group whose head the
  argument's static type has, which the image does not carry. So the
  argument runs first, as any argument does, and its value selects the
  group whose input may take it, by a class that every type of one head
  shares: unit, a Boolean, a number of any integer type or a `fin`,
  text, an option, a function, a cell, or a nominal value of one declaration, read through
  aliases and through `ref` and `mut`. A number that a constructor such
  as `u8 n` or `i8 n` made, or an addition, carries its scalar, see
  [Addition](operators.md#addition), and takes only an input of that scalar. So does
  a top-level number whose signature writes its scalar, as
  `let big : u32 := 256`, so `widen big`
  runs the `u32` clause of `widen`, the value of a call whose clause
  writes its result scalar, as `| () : u32 -> 256` for
  `widen (size ())`, and a numeral bound to an input that writes its
  scalar, as the 7 of `relay 7` for `| (x : u8) -> describe x`, once the
  clause that binds it is chosen. Where one head alone may take the
  value, it is the checker's choice. A value that two heads may take, as
  a numeral typed by its context, which a `u8` and a `u32` input both
  take, selects none, and the call is unsupported 2 rather than guessed.
  So is a set whose
  clauses do not all lend, or all take, their argument, before it runs,
  since how it runs depends on the clause. The
  [inference replay](../../tests/compiler/inference/) pins the choice
  with case dispatch, where the first clause would give another
  candidate's value.
- The clauses of a group are one function, as
  [clauses](../.x/spec/04-typed-clauses.md) make them, in source order,
  also around another head's clauses. Each names the argument after its
  own binder and runs its guard once, in the callee's frame, and its
  entry is recorded. A failed guard destroys nothing, so the next clause
  finds the argument intact. The first clause whose guard holds, or that
  has none, runs, and a guarded group reports it as a guarded match
  reports its arm, so `pick (handle 1)` with a failing guard runs the
  fallback: `entries 1 body spend drops spend value 7`. A guard takes a
  level of its own, since it nests more native frames than a call.

## Operators

`+`, `-`, `*`, `&`, `|`, `^` and the comparisons take two integers of one
type, `~` and the shifts one, and `∧`, `∨` and `¬` take truth values.
`checked.add`, `overflowing.add` and `saturating.add`, the same forms of `sub`
and `mul`, `div`, `mod`, `quot` and `rem` take two integers as `+` does. How
they run, and how an addition finds the
width at which it wraps, are on [a page of their own](operators.md).

## Arrays

`[x, y, z]` runs its elements from left to right into records that stand
one after another, so `xs[i]` reaches one without passing the others. `xs`
is selected before `i` runs, and an index that is not below the length ends
the run as unsupported, although the checker accepts none. A report spells
an array as its literal, `value [7, 5, 12]`. An element that is an owner or
holds a loan or a future is unsupported.

## Text

A text literal runs to a value that keeps the literal and the value of
each of its holes. The holes run once each, left to right, as
[quotation and interpolation](../.x/spec/14-data.md#quotation-and-interpolation)
orders them, and read their places through shared loans, so a hole never
moves or drops what it names. The observer renders the text: it decodes
each fragment between the holes with the lexer's
[fragments.lyr](../syntax/fragments.lyr), as the checker reads the
literal, so escapes decode, a multiline literal loses its framing line
breaks and its closing indentation, and a raw literal keeps every byte.
A number renders in decimal and a text through its own literal and holes.

It prints a text value as a literal of its bytes spells it, in quotes. A
quote, a backslash and a `$` take a backslash, a line break, a return, a
tab and NUL take `\n`, `\r`, `\t` and `\0`, any other control takes
`\u{H}` in hex, and every other byte, UTF-8 beyond ASCII included,
stands for itself. So one line holds any text, and two texts print alike
only when their bytes do: `"a\nb"` prints as written, while `"a\\nb"`
and `raw "a\nb"` both print `"a\\nb"`. A log entry prints the same
spelling without quotes.

```lyren
let title :=
  | (rule : str) (line : u32) -> """
    rule ${rule}
      at line ${line}
    """

let main :=
  | () -> title "width" 88
```

The run gives `value "rule width\n  at line 88"`: each content line lost
the four spaces of the closing line and kept the rest, so the second one
starts with two. This is RUN.UNIT.018 of the
[text cases](../.x/tests/evaluation/units/texts.lyr).

A text renders at most 65,536 bytes and holds texts in its holes at most
16 deep, so a run that nests a text in itself cannot make the observer
work without end. A text beyond either limit, a fragment that does not
decode or a hole of another value prints `other`, never part of a text,
since the observer renders each text once unseen before it prints it.
A hole may hold a text that a call made, so RUN.UNIT.024 nests 16 texts
and renders, and RUN.UNIT.025 nests 17 and prints `other`. The checker
accepts neither a content line short of the closing indentation nor a
truth value in a hole. The evaluator shares a text like a number, so the
new text that holes make takes no allocation and no drop that a run
reports.

## Storage

`box e`, `box.init e`, `arena n` and the scope `with (alloc p) (e)` run as
[boxes and arenas](storage.md) describes: the order of a request, the
failure `oom`, the drops and what ends with an arena.

## Captures

A clause value or a future captures each named binding of the frame
that makes it. Which owners its body takes along, which it lends from
their places, and where that is unsupported are on
[a page of their own](captures.md).

## Construction

A nominal value is a new resource that holds its representation. A plain
`new u32` takes the representation as given. With constructor clauses,
as in `new u8 with | () -> 3 | (n : u8) -> n`, the argument selects the
clause as it selects a candidate of an overload set, see [Calls](#calls):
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
`value size (width 512, height 512)`, and an option as its constructor
applies, as in `value none` or `value some 5000000000`. A numeral that no
written type reached is exact, and a negative one keeps a mark of its
sign, so it prints as written, as in `value some -1`. A payload that is
itself `some` or a nominal value takes parentheses, as in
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
frame, as dropping `ok v` or `err x` drops `v` or `x`. EFF.FAIL.121
to 127 trace kept results. `alloc p` selects the provider of
[boxes](storage.md), and any other handler is unsupported 1.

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
| `unsupported` | 1 an expression, 2 a call, 3 a loan that another value would keep, 4 no `main` of unit, 5 a capture or a supplied argument that owns a resource or holds a future |
| `limit` | 1 declarations, 2 bindings, 3 events, 4 resources, 5 values, 6 steps, 7 depth |

An invalid outcome means the checker accepted a unit it should have
rejected. A missing feature and an exhausted limit never count as a
completed run or a failure. An outcome or a failure of a
[value at build time](#values-at-build-time) has the word `comptime` before
it. Once a run raised a failure or ended, a
missing feature that only reflects the value it did not give is no new
outcome.

## Reports for lyren

`lyren exec --next` runs a unit with request `P`, so the observer prints
what the program gave: each log entry on a line of its own and, after a
completed run, `value` and main's value. Then it replaces the first byte
of the same trace by `N`, for which the observer prints why the run
stopped, or nothing. That row, as `N34@81 main failed with "too large"`,
goes to the CLI diagnostics.

| Code | Severity | Run |
| --- | --- | --- |
| N34 | Error | a failure reached main's caller, at the `fail` that raised it, or left a `comptime` expression, as in `comptime failed with "zero"` |
| N35 | Warning | unsupported, as in `Not evaluated yet: unsupported call` |
| N36 | Warning | limit, as in `the evaluator's limit on steps was reached` |
| N37 | Error | invalid, as in `The checker accepted a run that used a moved value` |

## Limits and cost

| Limit | Bound |
| --- | --- |
| declarations | 1,024 in 1,024 name buckets |
| bindings | 512 |
| events | 512 |
| resources | 2,048 |
| values | 4,096 records of 16 bytes |
| steps | 40,000, within the native fuel of B0 code, counting one per declaration of its name's bucket or capture a name lookup compares, one per eight places of the stack it passes, one per source byte a capture check scans and one per node the lending walk visits |
| depth | 31, less what the deepest declared sum reserves, nested evaluations, constructions, guards of a group's clauses and applications of leftover arguments, within B0's 255 native frames |
| resolutions | 256 resolved `default` calls, read before the run |

The arena takes 104,524 bytes beside the syntax arena. A value is never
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
same bucket, as the checker's lookups do. Before that, each lookup took
a step per declaration of the unit, so a main that called each of 500
functions once stopped at the step limit. On darwin-01 a unit of 1,000
such functions now runs to its value in 0.18 s of user time.

Native B0 code runs on a fixed fuel of B0 records and stops without a
line once it is spent. With call_budget of the execution suite, a limit
of 50,000 steps still ends the run and one of 55,000 writes no trace,
when the repository's Darwin lowerer builds the run filter, as with the
single filter before the observer was split off, so the 40,000 steps
leave about a quarter of the fuel. An earlier revision still ended the
run at 70,000. 200,000 would outlast it: with shared values, 22,220
calls ran out of it and printed nothing. Before values were shared, the
4,096 records ended such a run first. On darwin-01, 40,000 steps take
0.26 s of user time when the repository's Darwin lowerer builds the
filter, and 0.65 s with the older seed lowerer. Asking whether the run
has halted reads one byte, which every evaluation does several times.

Trimmed as the replays build them, the run filter takes 156,815 of the
655,359 bytes and about 42,600 of the 163,838 tokens that the
[wide compiler](../bootstrap/c0/core/README.md#units-with-more-tokens) reads, and the observer, with
the lexer's text decoder, 43,071 bytes and about 12,300 tokens. A written byte
takes a system call, and the run filter writes the tree again for the
observer, so lookup_cost's run took 0.28 s and its report 0.03 s on
darwin-01, where the one filter before the split took 0.16 s.

## Not yet

Captures of an owner's resource or future that the walk cannot place,
partial applications of a callee that owns its captures, captures of a
view of a future, suspension itself, loans kept inside other values, the
exclusivity of a `mut` loan taken as a value, products other than
records, moving a field that does not copy out by value, the leading-dot
projection function `.name`, a pair whose right name is a scalar alias, a
number in a field of a sum's parameter type, or under `some`, that no
written type gives the width that arithmetic needs, as in
`match leaf 3 with | leaf r -> r + 1`, effects other than `log` and `fail`, handlers
other than `attempt` and `alloc`, destructors with effects, constructor clauses and
top-level values that hold resources are missing, and so is the checker's choice
between heads that one value class does not tell apart, as `u8` and
`u32` inputs, for a numeral that no written type reached. So are
`float 128`, an integer past 64 bits in a unit that names a floating
type, a comparison chain, an integer written with a point or an
exponent, a
choice between heads by any other integer type, and the loan that a
clause value bound in the caller's frame keeps while a later call takes
the same place exclusively, which needs the liveness of that binding,
since a clause value that no later use reaches keeps no live loan. The
checker rejects the kept readers that the evaluator ends with invalid 6,
a call's own input and a pending future of its caller or of a moved
place's frame. Nor does the evaluator see that a local which views `x`
is read after `bump x` took `x` exclusively, as in `let v := view x;
bump x; size v`, so that run completes, although the checker
[rejects it](../elaborate/loans.md) at `x`.
