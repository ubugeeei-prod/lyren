# How often a function runs in the next-dialect checker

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
  two inputs, or
- it comes out of a call that was given one, as `later h` for
  `let later := | (x : a) -> (| () -> x)`. After `let n := later 3;` the function
  `n` may run again.

Under a signature each arm tells how often the result runs, and the arm with the
fewest calls counts. A body that calls its own function before all arms have told
takes the result to run again, and no arm may then give another one. Each use of an
alias of a function type, as `let step := u32 -> u32`, has a number of its own.

A loan limits nothing here, since [kept loans](loans.md) already follow it. An
option, a result, a sum, a product or an array counts by its parts.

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
let twice :=
  | (f : () -> ()) : () -> (
    f ();
    f ()
  )
```

A written signature changes nothing, as the body tells. Where no body tells, the
function may be called again: the input of an input, a field of a record, the
payload of a sum and the element of an array. There a function that runs once is
an ownership error if the type was written and unsupported `generic` if it was
inferred, since another type may fit.

## What is missing

- The checker loses count of an input that is a result itself, as in `| f -> f`, or
  that goes into a type parameter, a value of another type, a guard or a clause
  value which none of the places above receives, or that is called with some of its
  arguments. After that a function that runs once is unsupported `generic` as the
  argument.
- The uses of a [polymorphic input](declarations.md#polymorphic-inputs) are not
  counted, so there a function that runs once is unsupported `generic` as well.
- A function that a call gives counts as holding all that the call was given, also
  an owner that the body dropped. So it may be rejected where it could run again.
- A function that calls itself and gives a function that runs once is unsupported
  `recursion`.
- `(f @ 1 : t -> u)`, which demands exactly one call, is [unsupported](usages.md).
- The call of a function that runs once out of a field, as `r.run ()`, is
  unsupported `expression`. A match may take it out first.
- A sum whose constructors are still being checked counts as an owner.
