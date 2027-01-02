# How often a function runs in the Lyren checker

What the [checker](README.md) asks of a function that consumes what it holds.
[calls.lyr](calls.lyr) follows each function to its calls, and
[limits.lyr](limits.lyr) compares the types of two functions.

A clause value that consumes a capture runs at most once, by
[chapter 28](../.x/spec/28-computation.md#functions), and so does a prefix that
holds an owner. After `let f := | () -> shut h;` a second `f ()` is an ownership
error at that call. A clause value that only reads or lends what it captured may
run again. [MEM.OWN](../.x/tests/ownership/owners/calls.lyr) shows both sides of
each rule here, and [its neighbor](../.x/tests/ownership/owners/repeats.lyr) what
the checker learns late.

## The number of a function

A function runs again or once at most. The checker keeps that beside the type
of the arrow, and no written type tells it. A function that runs once does not
copy. So a call uses it up as a move does, a second name takes it over, and what
captures it runs once too.

Three things limit a function:

- its body gives away an owner that it captured, which a call does to a function
  that itself runs once,
- it is a prefix that was given such a value, as `close h` of a function with
  two inputs, also for an input that only lends it, or
- it comes out of a call that was given one, as `later h` for
  `let later := | (x : a) -> (| () -> x)`. After `let n := later 3;` the function
  `n` may run again.

An input without a written type counts as one of a type parameter as long as nothing
tells its type, so `let later := | x -> (| () -> x)` has the same limit, see
[the inputs that nothing tells](awaited.md). [MEM.OWN.371 and
372](../.x/tests/ownership/owners/repeats.lyr) show both sides. Such an input that a call
takes before anything tells its type holds what the call site gives for it, and not
what the input of the callee would allow. So `let twice := | f -> compose f f` for
`compose := | f g -> (| x -> g (f x))` gives a function that may run again for one that
does, and a function that runs once is still refused as its argument, see
[untold_once_composed_twice](../../tests/soundness/ownership/untold_once_composed_twice.lyr)
and its twin.

So does what a pattern takes out of an input that
[only its constructors tell](declarations.md), as `x` in `| none -> () | some x -> ...`.
The end of a clause value decides: if its body told that `x` is a `u32`, it may run
again, and if it told a box, a second call is an ownership error. While nothing has
told, a second call is unsupported `generic`, also where a later step would tell a type
that copies. The attacks named `inferred_payload_` in
[tests/soundness/ownership](../../tests/soundness/ownership) show both sides.

Under a signature each arm tells how often the result runs, and the arm with the
fewest calls counts. A body that calls its own function before all arms have told
takes the result to run again, and no arm may then give another one. Each use of an
alias of a function type, as `let step : type := u32 -> u32`, has a number of its own.

A shared loan of a place limits nothing here, since [kept loans](loans.md) already follow
it. A prefix that was given an exclusive loan has that place alone, and so has a clause
value that writes what it captured. [Overlapping calls](#overlapping-calls) says when such
a function may run again. A new value that an input only lends is an owner that the prefix
holds, since no place has it, so its one call ends it:

```lyren full
let env.core.(mem.(ref), num.(u32))

let handle := new u32

let add : ref handle -> u32 -> u32 :=
  | (handle a) b -> a + b

let main :=
  | () -> (
    let f := add (handle 1);
    f 5
  )
```

A second `f 6` is an ownership error, and so is a use of `f` after `let g := f;`.
With `let h := handle 1;` before it, `add h` may be called again. If the input
borrows a part, as in `add (made ()).left`, the type of the whole tells. The attacks
named `lent_owner_` in [tests/soundness/ownership](../../tests/soundness/ownership)
show both sides.

An option, a result, a sum, a product, a record or an array counts by its parts.
For a record with type parameters, each field counts with the arguments in place.
In [held_record_copy](../../tests/soundness/ownership/held_record_copy.lyr),
`keep` gives a function that returns a `packet u32` twice. It can do so because
both fields copy. An owner supplied by
[the type argument](../../tests/soundness/ownership/held_record_argument.lyr) or
held in [a fixed field](../../tests/soundness/ownership/held_record_field.lyr)
limits it to one call.

## Overlapping calls

A function that has a place alone may be called again only when nothing of the call
before is left. A local that holds a clause value has each call checked where it stands.
An input, a field and a prefix have no such check, so there the
[type](alone.lyr) of the function has to rule an overlap out, or the function counts as
one that runs once:

| What the type shows | Why two calls may overlap |
| --- | --- |
| A result that may hold a loan | The loan of the first call is alive in the second |
| An input of a prefix with a cell that has room for a loan | The first call may leave the loan there |
| An input that holds a function | It may call the function that is running |
| An operation of the program, or `async` | Another clause or task runs while the call waits |

So `fold 3 (add x)` with `add : mut u32 -> u32 -> u32 / state` may call the prefix three
times. In `add x`, all that is left behind is a number. A declared function only retains
its arguments until it has as many as its clauses take, so `add3 x` for a function of
three inputs may run again as well. What a local does with its first argument is not
known here: a result that is a function counts as one that keeps the loan. A clause value
counts by its body as well: one that writes a captured place and gives a loan runs once,
whatever its type is. The attacks named `mut_prefix_` and `writer_called_` in
[tests/soundness/ownership](../../tests/soundness/ownership) have a program for each row
beside a twin that is accepted.

A clause value that writes a captured place may still ask an operation if it goes
straight to an input of a declared function. In the
[heap test](../../tests/stdlib/testing/samples.lyr#L61-L66) the clause passed to
`vec.each` pops an item from `h` and calls `expect`, which may ask `missed`.
The declared function must get all its arguments, and neither another input nor the
result may have room for a function. So only `vec.each` can call the clause value here,
and it stands still while an operation waits. Its type must not name the operation
either, since it might answer that itself. In
[writer_waits_in_prefix](../../tests/soundness/ownership/writer_waits_in_prefix.lyr) and
[writer_waits_in_result](../../tests/soundness/ownership/writer_waits_in_result.lyr) the
clause value gets out of such a call.

A type parameter as the input of a prefix may hide such a cell, so that prefix runs once
too. For a clause value it hides nothing that could call it: a function that made a value
of that type from another function would be a callback whose result holds a function,
which no input [accepts](loans.md).

## Inputs

An input that is a function has its uses counted in the body of its function. It
takes a function that runs once if each path

- calls it at most once, with all of its arguments,
- passes it once to an input that takes such a function, also to that of the
  function being checked, or
- gives it another name, which is counted in its place.

A clause value that calls the input once is counted in its place too, where a name
or such an input receives it. So `let g := | () -> f (); g ()` is one call of `f`.
As the result of a function a clause value may call several inputs. It then runs as
often as they do, so `compose f g` for `| f g -> (| n -> f (g n))` runs once if it
was given a function that runs once.

A second use on one path means that the function may run again, and so does passing
it to an input that does. Then a function that runs once is an ownership error as
the argument:

```lyren
let twice : (() -> ()) -> () :=
  | f -> (
    f ();
    f ()
  )
```

The error stands at the argument, but where a clause value calls or moves a captured
local function that runs once, it stands at that use:
`map (| y -> sum (mapped (| x -> x + y))) ys` is wrong at `mapped`, see
[INF.NAME.609–615](../.x/tests/inference/names/once_locals.lyr).

A written signature changes nothing, as the body tells. Where no body tells, the
function may be called again: the input of an input, a field of a record, the
payload of a sum, the element of an array and a
[callback of a foreign function](bindings.md#foreign-functions). There a function
that runs once is an ownership error if the type was written and unsupported
`generic` if it was inferred, since another type may fit.

## Lazy inputs

[Chapter 21](../.x/spec/21-resources.md#effects-and-handlers) lets an input wait:

```lyren
let or_zero : bool -> lazy (u32 / log) -> u32 / log :=
  | true x  -> force x
  | false _ -> 0
```

A call `or_zero ready (work ())` runs `work ()` only where the body has `force x`. The
[parse filter](lazies.lyr) writes the type as `() -> u32 / log`, the argument as
`| () -> work ()` and the force as `x ()`, and marks the arrow, since `force` uses the
computation up. So the marked arrow has the number of a function that runs once from the
start, and a second `force x` on one path is an ownership error. The effects belong to the
force, so a function that forces its input has them in its type. A local waits in the
same way, as in `let later : lazy (u32 / log) := work ();`. The name of a lazy input goes
on as it is where another function expects one. An [owner without a
name](owned_paths.md#an-owner-that-a-call-borrows) in the argument lives as long as the
body: the force makes it and ends it.

Such a function is a value as any other one. The parse filter finds the callee of each call
by a written type ([lazy_callees.lyr](lazy_callees.lyr)): that of a declaration, of an
input or of a local, or what is left of one behind a call with some of its arguments. So
`or_zero true`, `work () |> or_zero true` and a call of `f : lazy u32 -> u32` keep the
argument waiting, and clauses that stand where such a function is expected get names that
wait ([INF.USE.049–052](../.x/tests/inference/usage/lazy_values.lyr)). A function of a
type that nothing on the way writes takes a `() -> t` there, as the error says. In the
type of a field or of a result `lazy` itself is an `unsupported type`.

The payload of a constructor can wait, too, and so can a part of its product, as in
`later (lazy u32)` and `more (u32, lazy stream)`. The constructor is a function of it, so
[lazy_payloads.lyr](lazy_payloads.lyr) writes `later (work ())` and `| later n -> force n`
out in the same way. Nothing runs at the constructor or at the match
([TYP.PROD.325–327](../.x/tests/types/products/payloads.lyr)). Each use of the constructor
has to show the parts: a product stands there written out, and a pattern gives a lazy part
a name or `_`.

`force` takes a name. An overload set with `lazy` in some of its clauses keeps the word
too, since a call does not tell the parse filter which clause it means.

A program may give `force` a meaning of its own. A module that declares it has no other
one, and a declaration that binds it as a local keeps every use in it, as
[this attack](../../tests/soundness/types/force_of_a_local.lyr) shows. The same holds for
[a local with the name `lazy`](../../tests/soundness/types/lazy_of_a_local.lyr), which is
no type. [Programs](../../tests/elaboration/rules/evaluation/not_demanded.lyr) and
[RUN.PROG.316–317](../.x/tests/evaluation/programs/endings.lyr) show both sides.

## What is missing

- The checker loses count of an input that is a result itself, as in `| f -> f`, or
  that goes into a type parameter, a value of another type, a guard or a clause
  value which none of the places above receives, or that is called with some of its
  arguments. After that a function that runs once is unsupported `generic` as the
  argument.
- A polymorphic function that gives its input to itself loses count of it, unless the same
  path has called the input before. Then this is a second use, as in
  `each f (cons (x, xs))` with `f x + each f xs`.
- The uses of a [polymorphic input](declarations.md#polymorphic-inputs) are not
  counted, so there a function that runs once is unsupported `generic` as well.
- A local function that was given an exclusive loan and still takes two arguments runs
  once, as `g x` for `let g := add3;`. The clause value `| a b -> add3 x a b` may run
  again.
- A function that a call gives counts as holding all that the call was given, also
  an owner that the body dropped. So it may be rejected where it could run again.
- A function that calls itself and gives a function that runs once is unsupported
  `recursion`.
- `(f @ 1 : t -> u)`, which demands exactly one call, is [unsupported](usages.md).
- The call of a function that runs once out of a field, as `r.run ()`, is
  unsupported `expression`. A match may take it out first.
- A sum whose constructors are still being checked counts as an owner.
