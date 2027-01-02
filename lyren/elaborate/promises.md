# State at return

[The checker of Lyren](README.md)

A function can promise what an exclusive loan holds when it returns, as
[chapter 9](../.x/spec/09-types.md#state-at-return) says. The promise stands in the `post` of
a [contract](contracts.md#what-is-a-contract):

```lyren full
let env.core.(
  bool.(bool, false, true),
  effect.(fail, state),
  mem.(mut),
  num.(u32),
)

let clear : mut u32 -> bool -> () / state, fail bool :=
  | m true  -> (
    m := 0;
  )
  | _ false -> fail false

let clear_contract := (
  subject := clear,
  post    := (
    input  := 0,
    on_ok  := (| _   new -> new = 0),
    on_err := (| old new -> new = old),
  ),
)
```

[promises.lyr](promises.lyr) checks the two conditions as the second one of a
[refinement](transitions.md). The settling filter then proves each of them at every exit of
its kind. Nothing of a promise runs.

## Verdicts

| Verdict | When |
| --- | --- |
| accepted | Each exit of its kind has a proof. A promise about an exit that the function does not have holds |
| `rejected evidence` at the condition | Some exit leaves a value that the condition does not hold for, or comes behind a call that promises too little for it |
| unsupported `expression` at the condition | The reader does not know what an exit leaves, or the body has a form that the tables below do not name |
| unsupported `type` or `clauses` in the contract | The promise has another form than the one below, so nothing would check it |

## The contract

`input` is a numeral below 16. It counts the explicit inputs, and that input is a `mut t` for
an integer type, a sum of [states](transitions.md#states-with-names) or a refinement of one.
`on_ok` and `on_err` are one clause each with two names, and at least one of them is there. A
function has one promise. A contract may also have a [`cost`](contracts.md).

Not yet: a place for a product, a record, a `bool` or a float, a condition in several
clauses, `on_cancel`, a second input of one function, and a function of another module. A unit
with a [destructor](declarations.md#destructors) has no promise, since it runs behind the
value that a body gives.

As with a [bound](contracts.md#what-is-a-contract), a name, a `let` or a second name for the
subject in the contract is unsupported `clauses`, and a value with a written type or without
both exits stays a record.

## The exits

[return_exits.lyr](return_exits.lyr) lists the exits before anything is proved. An exit by a
value is the last node of a clause or of an arm. An exit by a failure is a node that may fail:

- `fail e`, and a call whose row has `fail`, a letter or an effect of the unit,
- a division, a shift, an index, a conversion, and a check that the
  [prover](../prove/README.md) leaves in the program,
- arithmetic of a number without a width, which asks for storage.

The list knows names, numerals, texts, operators, products, sequences, `let`, `match`,
writes, `x.y`, `x[i]` and calls. Up to 32 exits count. Any other form may leave in another way
or write the place later: a function value, a handler, `with`, a loop, a future, a list, a
string, a local `mut`. Then the promise is unsupported. So is it if a second name has the loan,
as behind `let r := m;`. Only a `match` may give the place another name, and the
[clauses](declarations.md) of a function do.

## What is in the place

[returned.lyr](returned.lyr) follows the place from the value that the call found there. Each
clause starts from that value, and knows that the clauses before it did not match. A write
puts a number there, and arms of which one wrote leave it unknown. An exit is asked with what
the place holds at that node. A failure leaves from the node itself, so a call that fails
leaves the place as the call left it.

What is known ends where a function gets the place, where a function value is used and where
a handler or another thread may take over. Then the promise of the function that was called
counts, if it has one:

```lyren full
let env.core.(
  effect.(state),
  mem.(mut),
  num.(u32),
)

let rise : mut u32 -> () / state :=
  | m when m < 9 -> (
    m := m + 1;
  )
  | _            -> ()

let rise_contract := (
  subject := rise,
  post    := (input := 0, on_ok := (| old new -> new = old ∨ new = old + 1)),
)

let start : mut u32 -> () / state :=
  | m -> (
    m := 1;
    rise m;
    rise m
  )

let start_contract := (
  subject := start,
  post    := (input := 0, on_ok := (| _ new -> new < 4)),
)
```

Here `old` is what the place held where the call started, if the other arguments run nothing,
and else any value. The caller gets the fact only if

- the function stands before the one that calls it, so no promise rests on itself. A
  recursion and two functions that call one another know nothing behind such a call,
- the call gives each input, and the place itself is the promised one,
- the result is a number, a state, a truth value or `()`. Any other one may hold the loan, and
  the next function that gets it may write there.

Only a function with a promise of its own follows a place. In any other one a promise of a
callee tells nothing yet. Write a [refinement](refinements.md) there.

[Cases](../.x/tests/ownership/evidence/promises.lyr) show each verdict, and the programs
`post_*` among the [attacks](../../tests/soundness/README.md), as
[post_loan_handed_on](../../tests/soundness/ownership/post_loan_handed_on.lyr),
[post_argument_writes](../../tests/soundness/ownership/post_argument_writes.lyr) and
[post_failing_storage](../../tests/soundness/ownership/post_failing_storage.lyr), try to get a
wrong one past the rule.
