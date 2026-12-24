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
For either, concatenate `lyren/syntax/arena.lr`, then `tree.lr`,
`words.lr` and `print.lr` from [lyren/elaborate](../elaborate/), then
[arena.lr](arena.lr), which holds the registers, tables, limits,
outcomes, events and value records that both filters read, with one LF
between files. For the run filter, then join these files in this order.

1. [values.lr](values.lr) makes values, resources, captures and texts
   with the values of their holes, and wraps integers.
2. [evaluate.lr](evaluate.lr) evaluates names, calls, groups and
   sequences in frames of bindings.
3. [guards.lr](guards.lr) runs matches and their guards, selects the
   clause that an argument takes, through the guards of its group, and
   reads the width that a written type names.
4. [numerals.lr](numerals.lr) tests a numeral pattern against a number.
5. [records.lr](records.lr) constructs nominal values, through their
   constructor clauses or, for a record, field by field, reads fields,
   writes cells and drops values.
6. [handlers.lr](handlers.lr) runs a handler scope, `with attempt (e)`.
7. [operators.lr](operators.lr) runs the operators on integers and truth
   values.
8. [locals.lr](locals.lr) binds the locals of a sequence and drops them
   when it ends.
9. [run.lr](run.lr) calls `main` and checks that nothing leaked.
10. [main.lr](main.lr) is the run filter.

For the observer, join [text.lr](../syntax/text.lr) and
[fragments.lr](../syntax/fragments.lr) of lyren/syntax, which decode a
literal as the lexer reads it, then [observe.lr](observe.lr), which
reports a run in one line, and [report.lr](report.lr), the observer
filter.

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
`trace_region` in arena.lr lays them out. The observer reads them back
at the same places, so both filters must come from the same arena.lr. It
prints as the request asks, and `unsupported tree` when the run filter
had no tree or resolutions to run, which it shows by writing the request
alone. A trace that ends early, goes on or counts more records than
their tables hold prints nothing, as an unknown request does in either
filter.

```text
$ printf I | cat - lyren/.x/tests/guards/fallback.lr | parse > fallback.image
$ printf C | cat - fallback.image | elaborate
accepted
$ printf R | cat - fallback.image | interpret | observe
entries 1 body recover drops recover value 2
```

The guard ran once and failed, the fallback arm took the payload, and
`recover` dropped it when its call ended. main gave 2.

## Ownership at run time

Only a value of a nominal type, or an option that holds one, is a
resource and moves. Every other value is shared by all of its uses. Each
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
  not use, as `h` in `future (false && close h)`, drops as the run ends.
- A clause value or a future captures the places it may use where it is
  made, as [functions](../.x/spec/28-computation.md#functions) retain
  places. See [captures](#captures).
- A cell moves like a resource and dropping it drops its contents.
  `cell.set` lends the cell, replaces the contents in place, so every
  loan sees the write, and drops the old contents in the running call. A
  cell made for the write alone is dropped after it.
- A match evaluates its subject once and a hidden binding owns it, or
  views it when the subject is a loan. An arm's binder is a view of what
  its pattern matches, the payload under `some`, also nested, or the
  whole subject for a lone name. A record pattern, as `(width := w)`,
  binds views of its fields and `_` none, and the hidden owner keeps the
  record. A numeral pattern matches the number it names and binds nothing:
  both words of the two are compared, and their signs where a number has
  no scalar, since an `i128` -1 and 18446744073709551615 share their words.
  A numeral that the evaluator does not read as a value either, as `1e2` or
  one past 64 bits, is unsupported 1 once an arm with it is tried. Once the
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
$ printf I | cat - tests/compiler/destruction/cases/idle_reserve.lr | parse > idle_reserve.image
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
  [Addition](#addition), and takes only an input of that scalar. So does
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

`+`, `-` and `*` on two integers of one type run their left operand, then
their right one, and wrap at the width of that type, by the rules that
[Addition](#addition) gives for `+`: `u32 3 - 7` is 4294967292,
`i8 (-128) * (-1)` is -128 and `u64 4294967297 * 4294967299` keeps
17179869187, the product modulo 2^64. `<`, `>`, `<=` and `>=` run their
operands in the same order and compare them as signed or unsigned numbers
of that type, so `i8 (-1) < 1` is true and `u8 255 < 1` false.

`a && b` runs `b` only after `a` gave true, and `a || b` only after
false, as [chapter 21](../.x/spec/21-resources.md#effects-and-handlers)
lets the other value ignore the delayed right side. A skipped operand
logs nothing, fails nothing and moves nothing: in `now && close h` with
`now` false, `h` stays with its owner, whose frame drops it. The
[RUN.EVAL cases](../.x/tests/evaluation/terms/connectives.lr) and the
[RUN.NUM comparisons](../.x/tests/evaluation/numbers/comparisons.lr) pin
these runs.

## Addition

An addition of two integers of one type runs its left operand, then its
right one, and wraps the sum at the width of that type, as
[fixed-width addition](../.x/spec/14-data.md#arithmetic) does:
`u8 255 + 1` is 0, `u32 4294967295 + 1` is 0 and `i8 127 + 1` is -128.
A number keeps its low word first, the prelude word of its scalar second
and its high word third. The two words hold its two's complement, which
a signed scalar extends past its width with copies of its sign bit and
an unsigned one with zeros, as
[numeric profile 1](../.x/spec/15-numeric.md) reads signed values. So
`u64 4000000000 + u64 1000000000` carries into the high word and is
5000000000, and `i64 (-5) + 3` is -2, which the observer prints with
its minus. A minus right before a number belongs to the numeral, as the
checker reads it, so `i8 (-128)` holds -128. The evaluator keeps 64
bits, so a `u128` or an `i128`, as a constructor, an addition or a
written type, is unsupported 1, never truncated. The
[RUN.NUM cases](../.x/tests/evaluation/numbers/fixed.lr) pin each width's
wrap. The checker types the addition by
its left operand, while the evaluator keeps one kind for every integer
value, so it reads the width first from what the source
writes for the left operand: an application of a scalar's constructor,
as `u8` or `i64`, another
addition, or a local or capture
whose binder is written with an integer type, as the input of
`| (x : u8) -> x + 1`, or a transparent alias of one, such as
`let meters := u32`, which it unfolds as the checker does. A declared value gives its
signature's type, and a call that supplies every input of a declared
function gives the width that the result annotation of every clause
writes, past any effects. The candidate of a set, or the clause of a
group, that the call runs has that width too, so
`describe (seconds 3) + 1` adds as an octet when every candidate of
`describe` writes `u8`. When one candidate writes `u32` instead, the
checker still knows the width from the candidate it chose, which the
evaluator does not keep. A call of a local or a capture whose binder is
written with a function type gives the width of the type that its arrows
give once the call's arguments are applied, past any effects, so
`f (u8 255) + 1` is an octet addition for `(f : u8 -> u8 / log)` and a
`u32` one for `(f : u8 -> u32)`.

Where nothing written shows the width, the left operand's value may
carry it. A constructor, as `u8 n` or `i16 n`, gives a number that
carries its width, since the checker typed `n` with the constructor's
scalar and a value is used at one type only, and an addition's sum
carries the width it wrapped at.
So `describe (hours 3) + 1` is a `u32` addition when the hours candidate
gives `u32 255`, `g (u8 255) + 1` is an octet one when `g` is an arm's
binder, and so is a match or a sequence whose value is `u8 255`, as in
`(log "first"; u8 255) + 1`. A call's value takes the width that the
result type of the clause it ran writes, which the checker held the body
to, so `g 255 + 1` is an octet addition when that clause is
`| (x : u8) : u8 -> x`, and so is `x + (u8 100)` for the arm's binder of
`match small () with | x -> ...` when small writes `u8`, or a future's
awaited call of it. Of an overload set, the candidate that ran decides,
not the first one. The width goes into the record, as `u8 n` writes it,
so a call takes no new record, and the 5,555 calls of call_values still
fit the 4,096 records. An input that writes its scalar gives the
numeral it binds that width the same way, so `g 255 + 1` is an octet
addition for `| (x : u8) -> x` too, which writes no result type. A
numeral carries no width of its own, as the checker types it by its
context. When the left value is a numeral that no written type reached,
as in `0 < n`, the right operand shows the width in the same ways, since
the checker gave both one type. An operation where neither shows it stays
unsupported 1 rather than guess the width. Its operands run before that
is known.

```lr
let bump :=
  | (f : u8 -> u8) : u8 -> f (u8 255) + 1

let same :=
  | (x : u8) : u8 -> x

let main :=
  | () -> bump same
```

```text
$ printf I | cat - tests/compiler/execution/cases/add_local_call.lr | parse > add_local_call.image
$ printf C | cat - add_local_call.image | elaborate
accepted
$ printf L | cat - add_local_call.image | interpret | observe
entries 0 body - drops - value 0
```

The arrow written for `f` gives the call its octet, so 255 plus 1 is 0.
An overload set reads the same way when its candidates agree:

```text
$ printf L | cat - add_set_result.image | interpret | observe
entries 0 body - drops describe logs seconds value 0
```

Here [add_set_result](../../tests/compiler/execution/cases/add_set_result.lr)
called `describe (seconds 3) + 1`, whose candidates both write
`u8 / log`: the seconds candidate logged and gave 255, `describe`'s frame
dropped the seconds handle, and the sum is 0.

## Text

A text literal runs to a value that keeps the literal and the value of
each of its holes. The holes run once each, left to right, as
[quotation and interpolation](../.x/spec/14-data.md#quotation-and-interpolation)
orders them, and read their places through shared loans, so a hole never
moves or drops what it names. The observer renders the text: it decodes
each fragment between the holes with the lexer's
[fragments.lr](../syntax/fragments.lr), as the checker reads the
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

```lr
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
[text cases](../.x/tests/evaluation/units/texts.lr).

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
applies, as in `value none` or `value some 5000000000`. A payload that is
itself `some` or a nominal value takes parentheses, as in
`value some (some 255)`. Any other value, such as a function or a cell,
prints as `value other`.

A field holds the number its initializer or argument gave with the width
its declaration writes, as the checker typed it there, so
`size (width := 512,)` holds a `u32` 512 for `width : u32`. `p.name`
reads the field `name` of the record that `p` holds, as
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
run goes on after the scope. The checker accepts such a scope only where
a sequence discards its result, so the scope gives the payload, which
the discard drops in the running frame, as dropping `ok v` or `err x`
drops `v` or `x`. A kept result or another handler is unsupported 1.

```lr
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
completed run or a failure. Once a run raised a failure or ended, a
missing feature that only reflects the value it did not give is no new
outcome.

## Limits and cost

| Limit | Bound |
| --- | --- |
| declarations | 1,024 in 1,024 name buckets |
| bindings | 512 |
| events | 512 |
| resources | 2,048 |
| values | 4,096 records of 16 bytes |
| steps | 40,000, within the native fuel of B0 code, counting one per declaration of its name's bucket or capture a name lookup compares, one per eight places of the stack it passes, one per source byte a capture check scans and one per node the lending walk visits |
| depth | 31 nested evaluations, constructions, guards of a group's clauses and applications of leftover arguments, within B0's 255 native frames |
| resolutions | 256 resolved `default` calls, read before the run |

The arena takes 104,516 bytes beside the syntax arena. A value is never
freed during a run. Unit, the Booleans, none and each prelude word have
one shared value, and a function, a constructor or a top-level value is
made at its first use and shared by every later one, so a call or a
discarded result takes no record and reading a top-level value never
runs its initializer again.
Each capture takes a value record, so making a clause value in a frame
of n named bindings takes n records.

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

Trimmed as the replays build them, the run filter takes 81,161 of the
122,879 bytes and about 21,500 of the 35,998 tokens that the
[wide compiler](../bootstrap/c0/core/README.md#units-with-more-tokens) reads, and the observer, with
the lexer's text decoder, 32,408 bytes and about 9,200 tokens. A written byte
takes a system call, and the run filter writes the tree again for the
observer, so lookup_cost's run took 0.28 s and its report 0.03 s on
darwin-01, where the one filter before the split took 0.16 s.

## Not yet

Captures of an owner's resource or future that the walk cannot place,
partial applications of a callee that owns its captures, captures of a
view of a future, suspension itself, loans kept inside other values, the
exclusivity of a `mut` loan taken as a value, products other than
records, moving a field that does not copy out by value, the leading-dot
projection function `.name`, sums beyond `option`, a `result` that a
scope keeps, effects other than `log` and `fail`, handlers
other than `attempt`, destructors with effects, constructor clauses and
top-level values that hold resources are missing, and so is the checker's choice
between heads that one value class does not tell apart, as `u8` and
`u32` inputs, for a numeral that no written type reached. So are
`checked.add`, `overflowing.add` and `saturating.add`, a unit
that uses the name `float`, `f32` or `f64` without declaring it at top
level, since nothing here rounds, numbers
beyond 64 bits, a comparison chain, a number at an integer width that no prelude
word names, as `u24`, hex numerals with a point or an exponent, a
choice between heads by any other integer type, and the loan that a
clause value bound in the caller's frame keeps while a later call takes
the same place exclusively, which needs the liveness of that binding,
since a clause value that no later use reaches keeps no live loan. The
checker accepts the kept readers that the evaluator ends with invalid 6,
a call's own input and a pending future of its caller or of a moved
place's frame. Nor does the evaluator see that a local which views `x`
is read after `bump x` took `x` exclusively, as in `let v := view x;
bump x; size v`, which the checker accepts too, so that run completes.
