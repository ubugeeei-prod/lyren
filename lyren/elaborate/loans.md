# Kept loans

Eight files implement the part of
[borrow checking](../.x/spec/26-destruction.md#borrow-checking) that
follows a loan past the call that took it. [loans.lyr](loans.lyr) keeps the
table of loans, [uses.lyr](uses.lyr) tells which of them a use of a place
ends, [loan_types.lyr](loan_types.lyr) reads from the type of a callee which
its result holds, [parts.lyr](parts.lyr) tells which part of a value a loan
belongs to, [passing.lyr](passing.lyr) moves the loans of the arguments into
the parts of a result, [stores.lyr](stores.lyr) tells which of them a call may
put into a cell and [payloads.lyr](payloads.lyr) which its failure may carry, and
[flow.lyr](flow.lyr) joins the states of names where paths meet.
[rules.md](rules.md) states the loans of one call.

## What keeps a loan

A value may keep a loan past the call that took it, and the name it is
bound to keeps it as long as the name is used. The declared type of the
callee tells which loans the
[result of a call](../.x/spec/26-destruction.md#loans-of-results-callbacks-and-failures)
keeps. The body is never read.

- A type parameter holds what came in as that parameter. For
  `first : a -> b -> a`, `v` in `let v := first (view x) (view y);` keeps the
  loan of `x` and not that of `y`.
- A loan of a named region holds what came in with that region. For
  `left : ref {r} t -> ref t -> ref {r} t`, `left x y` keeps the loan of `x`.
- A loan without a region holds every loan that came in, as `pick x y` does
  for `pick : ref t -> ref t -> ref t`.
- A function among the inputs passes on what it was given, so
  `apply view (view x)` keeps the loan of `x` for `apply : (a -> b) -> a -> b`.
- A result that holds no loan, as a number, keeps none.

A result may be a `mut` as well. With
`cell : mut r -> bool -> mut u32` and `let k := cell x true;` nobody else uses `x` until
the last use of `k`: not `x.m`, no second `cell x false` and no write of `x`. A tuple, an
option or a function value that holds `k` holds `x` in the same way.

A name that a pattern binds keeps the loans of the part that it names, and
another name for a value the same loans. A lent field is a loan of that part of
the record that owns it, so `swap p.x p.y` and a write of `p.y` under a loan of
`p.x` conflict with nothing, while `p`, `p.x` and what `p.x` lies in or holds do.
[spans.lyr](spans.lyr) gives each path its part. A path through a field that holds
a shared loan only passes that loan on. Where an input is a loan of a loan, as in
`ref (mut t)`, a name of type `mut t` lends its own place and not what it
lends itself.

### The region of a result

The regions in a signature stand for any, and each call chooses them. With
`last : ref {s} t -> ref {s} t` and `l : ref {r} t` the result of `last l` has the region
`r`, so a function may give it as its own `ref {r} t`, see
[region_calls.lyr](region_calls.lyr). All arguments of the region `s` have to be loans of
one region of the caller, by the rule for callbacks below. Otherwise the result fits no
named region: where they differ, where one lends a place of this computation, and where
another input names `s` further inside its type, as an option does. An input that is a
function tells its region, see below.

A call may also give a function that takes further loans of `s`. With
`pick : ref {s} t -> ref {s} t -> ref {s} t` the function `pick y` holds a loan of `s`,
so a later argument does not choose `s` anew. The type of `pick y` keeps what the
arguments so far agree on, and `pick y x` and `let f := pick y; f x` mean the same: the
result has the region `r` if `x` and `y` are both loans of `r`, and otherwise it fits no
named region. The row names the state of every region that an argument was a loan of.
Where such a function meets a type that would forget this, the check stops as
`unsupported region`: a field of type `ref {z} t -> ref {z} t`, since a use of the field
may choose any `z`, and two functions in one `match` or for one type letter that hold
loans of different regions.
The same holds for a function that took its loan inside another value, as
`inside (some y)` with `inside : option (ref {s} t) -> ref {s} t -> ref {s} t` did.

Such a function may be a callback, since the call chooses `z` there. With
`thru : (ref {z} t -> ref {z} t) -> ref {z} t -> ref {z} t` the callback `pick y` tells
the call that `z` is the region of `y`, as a loan of `y` itself would. So `thru (pick y) x`
has the region `r` if `x` and `y` are both loans of `r`, and otherwise it fits no named
region. Each arm of a `match` tells its own. A callback that holds no loan, as `same`,
tells nothing, and `x` alone decides. A callback with an effect that holds a loan is
`unsupported region`.

Generic calls share the parts of a type, so `grow (grow (pick y))` may name `s` more often
than any program writes it. Each region is decided once for a call, and a shared part is
changed once. So a long chain of such calls costs little more than a short one.

A clause without a written result promises its callers only the regions that it takes
itself. In `let give := | (y : ref t) -> last y` the result is a loan of the region of
`last`, which says nothing about `y`. So its type is `ref t -> ref t`, and the result
lends whatever went in. Where no input holds a loan, as in `| () -> pick y`, the type
stays as it is, since the function value itself retains the loans.

### A callback that names a region

An input such as `g : ref {r} t -> ref {r} t` takes loans of the region `r` alone.
Otherwise the result would carry `r` while it lends what another region protects, and a
caller could use it after the owner is gone. What counts depends on how the argument is
lent, and anything else is a type error:

- A loan of the same kind has to name `r`.
- An exclusive loan that goes to a shared input, as in `g y` for `y : mut {r} t`, has to
  name `r` as well. One inside another value never goes there, since it is lent for no
  longer than that value.
- A place, as in `g p.a`, needs `r` on the last loan on the way to it. So does a range,
  and so does a place that holds a loan where the input asks for that loan's place. A
  place of this computation has no such loan and ends with it.

A function that calls itself chooses the regions of its signature anew, as any caller
does. So `run : ref {r} t -> u32 -> u32` may lend a place of its body to `run near 3`,
and the result of `run k h` has the region of `k`. A region that a callback of the
signature names stays the same in such a call, since the callback at hand takes loans of
that region alone.

A call reads the region of a loan that an argument is, not of one inside it. So with
`same : option (ref {s} t) -> option (ref {s} t)` the result of `same x` has no region
that the checker knows. A body whose signature asks for one is `unsupported region`
there. In a call of the function itself such a region stays that of the signature if the
result or a row names it, so `run h (n - 1)` may give its own option on.

## Functions and futures

A partial application retains the loans it was given, a clause value those
of the places that its body lends, and a future those until it ends or is
dropped. A place that the body also consumes belongs to the clause value,
which then retains no loan of it. If the body only reads a part that copies,
as in `| () : u32 -> v.count` or `| () : u32 -> v[0]`, the value lends `v`
while `v` is in scope and leaves with a copy of the part.

A clause value may run again, so a name that its body uses must keep its loans
through the whole body. For `let v := view x;` the value `| () -> size v + edit x` is
an ownership error at `x`, since the second call would use `v` after the first one
took `x`. So it is if another arm of the body uses `v`, and for
`future (size v + shut x)`, which takes `x` along while `v` borrows it. A body may
lend `x` itself in turn, as in `| () -> size x + edit x`.

What a call of a clause value or an await gives is another matter: it holds
only the loans of the body's value. For
`after : u32 -> ref {r} t -> ref {r} t` and
`let f := | () -> after (size x) y;` the name `f` retains the loans of `x`
and `y`, and `v` in `let v := f ();` keeps that of `y` alone. The same holds
if `f` is a future and `v` is `f.await`, which is a new value and no part of
`f`. If `v` is a function whose calls give a future, in a pair or alone, the
type does not tell which loans that future owes, so `v` keeps those of `f`.

`join (f, g)` retains the loans of both futures and gives each result with
its own loans in its own component. `race (f, g)` retains the loans of both
and gives a result with those of either. A task keeps the loans of the future
that it runs, and its await, `join` and `race` treat them in the same way.

A function that gives an exclusive loan of what it captured needs its
environment alone for each call, by
[chapter 28](../.x/spec/28-computation.md#functions). So what a call of it gives
borrows the function too. After `let f := edit x;` the results of `f 1` and `f 2`
are never in use at once, but `f 2` may follow the last use of `f 1`. A function
owns nothing, so what its last call gave may outlive it.

The same holds for a function that changes what it captured, as
`| () -> bump x`. Another name for it, an argument, a function and a future that
use it borrow it exclusively. So after `let a := future (f ());` the use of `f` in
`let b := future (f ());` ends the loan of `a`, and `both f f` is an ownership error.

### Tasks that nobody awaits

A scope may run a task until it ends, after the names of its body are gone. So
where a task is dropped, its scope takes over its loans:

```lyren
let main :=
  | () -> with scope (
    let h := handle 1;
    let _ := fork (future (size h));
    3
  )
```

- `_`, a step, a pattern and the end of a name on a path that does not await it
  drop a task. A loan of a name of the scope's body is an ownership error there.
- A failure in an `attempt` inside the scope drops the tasks made in it, while
  the scope goes on. A call that may fail is such a place too. A failure that
  leaves the scope cancels its tasks.
- A place around the scope stays lent until the scope ends, so moving that place
  or writing to it in the scope is an ownership error. A task that one arm drops
  matters after the match and not in the other arms. After a failure that an
  `attempt` in the scope handles, or beside an arm that fails, such a use is
  unsupported.
- What `join`, `race` or a product makes of tasks of several scopes leaves each task
  to its own scope where it is dropped. The type does not say which of them has a
  loan, so a loan that matters to the outermost scope is unsupported there.
- A task whose arena ends in the body is unsupported, see
  [regions](regions.md), and so is a pending future beside a call that may fail
  in such an `attempt`, as in `(future (size h), box 1)`.

## Elements

A loan is of a whole place or of a range of its elements. `view xs[1]` lends one
element of `xs` and `xs[0..2]` two, and a use of other elements meets neither. An
index or a bound that is no numeral stands for every element, and an empty range
for none. A field behind an index is that field of these elements, so `xs[i].x` meets
`xs[1]` and `xs[1].x` but not `xs[1].y`. A copy keeps the range that was taken, and a slice of a slice borrows
from the first one and keeps its loan too. See [slices](slices.md). The loans
that the elements themselves hold are one [part](#parts).

## Parts

The components of a product, the fields of a record and what `ok` and `err`
carry keep their loans apart, and so do the parts of a part. A pattern, a
selection and `x?` take only the loans of the part that they take out. So in
`match (view x, view y) with | (v, w) -> …` the name `v` keeps the loan of
`x` alone, and `x?` raises only what the error keeps. If a single part of a
type may hold a loan, that part keeps every loan of the value, wherever the
value came from. The elements of an array are one part, since an index may
select any of them, so `xs[0]` of `[view x, view y]` keeps both loans.

In the result of a call each part holds what its own type leaves room for.
For `swap : (a, b) -> (b, a)` the first part of `swap (view x, view y)`
keeps the loan of `y` alone. For `twin : ref t -> ref t -> (ref t, ref t)`
both parts of `twin x y` may hold either loan, so the use of either one
after `shut y` is an error.

A use of a name is a use of every part. After `let p := (view x, view y);`
and `shut y`, matching on `p` is an error at `shut y`, and so is `p.left`
for a record, whichever part the code goes on with.

## What a call stores

A call with the effect `state` may put a loan into storage that another
argument lends: a cell behind any loan, or what a `mut` input lends. The
declared type of the callee tells which, as it does for a result. What came in
as the same type parameter or with the same named region may go there. So
`put c (view x)` may store the loan of `x` in `c` for
`put : ref {r} (cell a) -> a -> () / state r`. A function that a name declares
with clauses stores nothing else, since the check of its body refuses that: a
loan type without a region has one of its own in each input. So in the body of
`| (c : ref (cell (ref t))) (x : ref t) -> cell.set c x` the store is
unsupported, and with `ref {q} t` in both inputs it is accepted. Any other
callee, as `cell.set`, an input or the value of a local, may store every loan
that comes in with it.

- What borrows a place of this computation may not go behind a loan input:
  `| (c : ref (cell (ref t))) (h : t) -> cell.set c (view h)` is an ownership
  error, since the cell outlives `h`.
- In a cell that this computation owns it would have to keep `h` in place, and
  no name takes on a loan after it was bound yet. So there it is unsupported.
- A loan that a caller gave may go into a cell that this computation owns.
- The type of a function does not say what it captured. So a cell with room for
  one may keep any loan that comes in with the call, also under a declared type:
  `keep c (| () -> size h)` is unsupported for
  `keep : ref (cell (() -> u32)) -> (() -> u32) -> () / state`.
- The caller of `| (k : () -> u32) -> cell.set c k` does not see `c`, whether that is
  a cell or a loan of one. A function that gives `| () -> cell.set c (| () -> size x)`
  in a pair does not show that its input `x` goes into `c` later. Such a store is
  unsupported in a unit that also calls, with the loan of a place of its own, a
  function that may be this clause value or run it. That is any call with the
  effect `state` whose callee is no declared function or takes a function that
  writes, and any whose result holds a function or a future.
- A function that waits for the rest of its inputs has no type that tells of
  such a store. So `cell.set c` is unsupported for a cell with room for a loan.
- `cell.get c` and `cell.replace c x` are unsupported for a cell with room for a loan.
  `c` does not name the loans that went into it after it was bound, so what comes back
  would have none of them. That is also why a loan or a function in a cell needs no
  further check: nothing in this fragment takes one out.

## When a loan ends

Moving the owner or lending it exclusively ends a shared loan of it, and
any use of it ends an exclusive one. That use is accepted by itself. Only
if a name that held the loan is used later is it an ownership error, at
the use that ended the loan. So `let v := view x; shut x; size v` is
rejected at `shut x`'s argument, and `let n := size v; shut x; n` is
accepted, as chapter 26 keeps a loan live only while a later use may reach
it. A value that no name holds yet is always used later, so
`after (view x) (shut x)` is rejected, and dropping a pending future uses
its loans. So does dropping a function that owns one. Only a function that
[runs once at most](calls.md) may, and its call ends the loans that it owes,
unless the result may hold a future that owes them.

A guard runs before the later arms are tried, so a loan that it ends is ended for
all of them. After `match mut xs[0..2] with` no arm may bind the slice below a
guard that reads `xs[0]`. Only one arm runs its body, which ends nothing for
another arm.

A value may not leave a clause, an arm, a clause value or a sequence with a
loan of what is bound there: `keep : t -> ref t` with the body `view h` is
an ownership error at `view h`. Neither may a value that `fail` or `x?`
raises, of any type, up to the scope that handles it. Nor may either keep a
loan of a number that was only computed, as in `same (n + 1)`. Such a
temporary lasts until the body or the attempt scope around it ends, so a
name may keep its loan until then.

## Paths

The state of a name is a set of facts, each true on some path to the code
being checked: the name moved, it is still there, it lost a loan, or a
future in it lost one that it owes. Paths that meet unite their facts. So a
name may have moved in one arm and lost its loan in another, and a future
that one arm awaits may still wait after the match.

- Only a path that goes on joins the others. An arm that ends in `fail`
  leaves no mark on the code after its match, and nothing after a failure
  adds a verdict about loans.
- The states at each `x?` and each call that may fail inside an attempt
  scope join those at its end, since the failure goes on there. `fail` drops
  what was bound since the scope began, with its pending futures.
- The right operand of `∧` and `∨` runs on one of two paths.
- A pattern `_` leaves its part in the subject. If the part may own a
  pending future, the loans of that future last through the arm.

## Open parts

These uses are `unsupported region`, and never accepted.

- Whether a function that a call gives, or a sum whose type does not show
  it, keeps a loan, once the owner has changed or where the value outlives
  the owner, as in `fail (make h)`.
- Whether a function that gives a function, or a future that gives a future,
  retains a loan itself or only what it gives does, once it gave that.
- The result of a callback that takes a loan without a region and gives a
  type parameter that may hold it, as `with_handle (handle 1) view` for
  `with_handle : handle -> (ref handle -> b) -> b`. The spec refuses it. A type
  parameter of the function around cannot name the region of that loan, so a function
  may hand such a callback on, and the call that says what it stands for is judged.
- How long a temporary that owns something lives once the call that borrowed
  it has ended, as in `size (view (handle 1))`. A match on such a loan and
  a pattern that looks through one are uses too, as in `match view (handle 1) with`. A
  match on a value that only holds one looks at the value alone.
- A call that may [store](#what-a-call-stores) a loan of a place of this
  computation in a cell of it, or one that no type tells about.
- Some calls whose failure may [carry a loan](rules.md) of
  what it drops, where no type tells which.
- Which part of the payload of a declared sum a loan belongs to, and which
  part of a value from the fifth level or the 31st part on.
- Which part of a value of type `f a` a loan belongs to, once `f` stands for
  `result t`: the result of `keep r` for `keep : f a -> f a` holds the loans
  of both parts of `r` as one.
- Giving away a name whose type is not known yet, as `n` in
  `let n := none; let r := view n; let p := n;`, once `r` is used after it.
  That use copies `n` or moves it, as its type will tell.

A name of a type that is not known yet may lose a loan before a use fixes
that type. The type then tells: `counts o` with `o : option u32` uses no
loan, and `reads o` with `o : option (ref t)` is `unsupported region`.

A value of type `f a`, where `f` stands for a
[constructor](declarations.md#higher-kinds), holds what came in as `f` or as
`a`. So `lift map view (some (view x))` keeps the loan of `x` for
`lift : ((a -> b) -> f a -> f b) -> (a -> b) -> f a -> f b`, and
`lift map size (some (view x))` of type `option u32` keeps none. Type
arguments in braces lend nothing.

A name keeps the declared type of the function that it holds, also after
some arguments. So with `let q := second (view x);`, `q (view y)` keeps the
loan of `y` and not that of `x`. A function that comes out of a match, a
field or a call has only the type of this use, which may no longer tell two
type parameters apart, so a call of it keeps the loans of each argument
whose type fits its result.

A pattern on a [field behind a loan](../.x/tests/ownership/borrows/lent_fields.lyr), as
in `match d.p with` for `d : mut outer`, reads the field where it is. A name for a part
that copies holds a copy, so an arm may write the field. A name for any other part would
be a loan of it and is `unsupported pattern`.

[MEM.BORROW](../.x/tests/ownership/borrows/locals.lyr) shows each case, with
the [values](../.x/tests/ownership/borrows/values.lyr) that keep a loan, the
[paths](../.x/tests/ownership/borrows/paths.lyr), the
[results](../.x/tests/ownership/borrows/results.lyr) of calls, the
[parts](../.x/tests/ownership/borrows/parts.lyr) of values, what the
[elements](../.x/tests/ownership/borrows/elements.lyr) of arrays hold, what
functions and futures [give](../.x/tests/ownership/borrows/given.lyr) and what
their bodies [hold](../.x/tests/ownership/borrows/held.lyr) at once, what a
[pattern](../.x/tests/ownership/borrows/shown.lyr) lends, who may use a
function that [changes](../.x/tests/ownership/borrows/alone.lyr) something, the
loans of [tasks](../.x/tests/ownership/borrows/tasks.lyr), also those that
nobody [awaits](../.x/tests/ownership/borrows/drops.lyr), the parts that a call
[passes on](../.x/tests/ownership/borrows/passed.lyr), what may leave their
[bodies](../.x/tests/ownership/borrows/bodies.lyr), and the loans of
[slices](../.x/tests/ownership/borrows/slices.lyr), of [parts of
elements](../.x/tests/ownership/borrows/places.lyr) and of the elements that a
[call](../.x/tests/ownership/borrows/slice_calls.lyr) takes. The
[stores](../.x/tests/ownership/borrows/stores.lyr) are those of a call that may
put a loan into a cell, and [others](../.x/tests/ownership/borrows/keepers.lyr)
put a function there that lends something.
