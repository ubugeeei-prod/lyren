# Written usages in the Lyren checker

An input may say how often its clause uses it, as
[chapter 4](../.x/spec/04-typed-clauses.md#usage-annotations) writes it.
[usages.lyr](usages.lyr) and [erasure.lyr](erasure.lyr) count the uses and
record erased inputs. An unannotated copyable, loan-free input with no runtime
demand is inferred as zero in `zero (...)` output of `lsp_settle` request `Z`.

| Written | Meaning |
| --- | --- |
| `(x @ 0 : t)` | Erased: no use at run time, and no word in the generated program. |
| `(x @ 1 : t)` | Used exactly once on every path to the end of the clause. |
| `(x @ q : t)` | Bound to an earlier `{q : usage}` parameter and forwarded once at `q`. |

A signature may write them too, as in `let f : (x @ 0 : u32) -> u32`, and a clause
under it takes them over. The name in a signature is for its reader: no index of
the result reads it yet.

## An erased input

The body has no value for `x`, so any use at run time is `rejected usage` at that
use. `x` may go to an input that is erased itself. So a loan of `x` is `rejected
usage` as well, as `ref x` and `inspect x` with `inspect : ref u32 -> u32` are: by
chapter 10 a read through a loan is a use at run time, and no input that holds a loan is
inferred as zero. Any other input without a usage is `unsupported expression`, since the
checker does not infer that its function ignores it, and so is an argument that computes
with `x`.

A call evaluates what it gives to an erased input and drops the value, so the log
and a failure of the argument stay. `t` copies or is `linear` and holds no loan;
passing a `linear` local at `@ 0` does not discharge its linear duty, so the local
stays with the caller, which still has to consume it. Passing a fresh `linear`
temporary is rejected as `unused_linear`. Any other `t` is `unsupported binder`.

## An input that is used once

A number copies, and `x @ 1` counts it all the same. A second use is `rejected
usage` at that use, and a path without one at the name of the input. A type
parameter or an explicit abstract type `(a : type 0)` is counted whatever it
stands for, and an unannotated `(x : a)` does not copy. A borrow is
no use. `let _ := x;` is one, as it drops the value in so many words, and the end
of the clause is none.

A name for the value is counted as `x` is, or a `let` would undo the promise:

- `let y := x;`, and `y` for a value that holds `x`, as `(x, 1)` or `some x`.
- Each name that an arm of `match x with` gives to a part. A wildcard drops its part.

An operator, a text, a conversion and an input that is used once itself take the
value over, so their result is not counted. An input without a usage takes over a box,
a vec and a value of a `new` type, since none of them ever copies. These are
unsupported:

- An input without a usage for any other value, `expression` at the call, as its
  function may use the value twice, and for an owner where the result may hold it.
- A use of a part as `x.0`, one in a guard and one in a function or a future that
  runs later, `expression` at the use.
- A partial call that holds `x`, and a place that stores it, as `xs[0] := x`.
- A failure or an `await` while `x` may be unused, `binder`.
- A type that may hold a loan, `binder`.

## A type letter for a linear value

In `let apply : (a -> b) -> a -> b := | f x -> f x` the usage of `x` is that of the input
of `f`, as [chapter 10](../.x/spec/10-elaboration.md#higher-order-use) says of direct
forwarding. So `a` may stand for `linear t`, and `apply finish (linear t)` consumes its
value once if `finish` does. [forwarding.lyr](forwarding.lyr) finds this in the
signature and in the clause of the function:

- It has one clause, whose inputs are names and whose body is an input, as in `| x -> x`,
  or a complete call of an input with inputs alone, as in `| f y x -> f x y`.
- Each input of type `a` stands once in that body, where an `a` is taken.
  Plain parentheses around a name leave the count unchanged. In
  [the grouped calls](../.x/tests/inference/usage/contracts.lyr), `(f) ((x))`
  hands on `x` once. The call `f x (x)`
  [uses it twice](../../tests/soundness/ownership/grouped_linear.lyr).
- `a` stands nowhere else but in what a function takes or gives. `option a`, `ref a` and
  the entry of a row do not count.

For any other function `a := linear t` is `unsupported generic`, also where braces say
it, as in `keep {a := linear t}`. That holds for `| f g x -> f (g x)` as well, where
`g x` may give a function that waits with `x` in it.

A parameter may also stand for a type function. With `{f := (| _ -> linear t)}` each value
of a type `f u8` is linear, so the three rules hold for `f u8` as they do for `a`:
`{f : type -> type} -> f u8 -> f u8` may hand such a value on with `| x -> x`, and
[a function that loses it](../../tests/soundness/ownership/linear_by_type_function.lyr) is
`unsupported generic`.

An inferred `f` never brings a duty. The arguments tell it, and a clause may
[drop a value](../../tests/soundness/ownership/linear_dropped_before_function.lyr) of type
`f a` before that. So `lose (good ())` with a `result (linear token) u8` is `unsupported
generic` as well, and braces say it where the function hands the value on.

## Passing a callback to a traversal

The body of each [visit](../.x/tests/inference/usage/calls.lyr) calls its callback
once per element of a fixed array. An empty visit drops a captured ticket. A visit
with one element lets the callback consume the ticket, and a visit with two elements
requires a callback that can run twice (INF.USE.036–039).

A partial application that holds a linear input must run exactly once.
The [call count](calls.md#inputs) rules out a second call.
[close_duties](duties.lyr) leaves the other question to the settling filter.
[linear_calls.lyr](linear_calls.lyr) checks the uses of the local that holds
the prefix and the input that receives it, by their binding identities.

- The prefix needs one more argument. The next step calls it directly or
  passes it to a single unguarded clause. The clause must call the input
  on every path. The arms of a match count separately. A visit that returns
  zero without calling the input leaves the duty unused (INF.USE.017–019).
- If the visit still needs one argument, its body has not run. The local
  that holds this second prefix has to run in turn. See INF.USE.020 and
  [the skipped and repeated calls](../.x/tests/inference/usage/prefixes.lyr).
- This check follows adjacent steps with simple arguments such as locals,
  numerals and arrays of them. A callback may take an element at a known
  in-bounds index. Parentheses around the match subject, an array element,
  the array name or its index preserve the same check (INF.USE.047–048).
  Guards, intervening computations and arguments that
  could leave early still need a proof of use. Passing the linear state
  explicitly lets the checker follow it in the body (INF.USE.029–031).

## In a type

The usage is a part of the function type. `(v @ 0 : u32) -> u32` takes no function
that says something else or nothing, which is `unsupported binder` at the
argument. The type is shown as `(_ @ 0 : u32) -> u32`.

[TYP.USAGE](../.x/tests/types/usage/counted.lyr) and
[TYP.ERASE](../.x/tests/types/erasure/calls.lyr) show each rule.
