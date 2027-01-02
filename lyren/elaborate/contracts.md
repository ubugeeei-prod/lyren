# State and resource contracts in the Lyren checker

[The checker of Lyren](README.md)

[contracts.lyr](contracts.lyr) checks the contracts of
[chapter 31](../.x/spec/31-cost.md#writing-a-contract). So far that is the quantity
`requests`, as a bound over the inputs of the subject:

```lyren full
let env.core.(
  array.(vec),
  effect.(state),
  mem.(alloc, mut),
  num.(u32),
)

let fills : mut (vec u32) -> u32 -> () / alloc, state :=
  | _ 0  -> ()
  | xs n -> (
    let _ := vec.push n xs;
    fills xs (n - 1)
  )

let fills_contract := (
  subject := fills,
  cost    :=
    | _ n -> (requests := n,),
)
```

## State at return

[Chapter 09](../.x/spec/09-types.md#state-at-return) lets a contract
describe the final value of a mutable input. [The checker](posts.lyr)
recognizes a product with a function as its `subject` and a `post` product
with an `input` number and one or both of `on_ok` and `on_err`. As with
costs, the declaration has no written type. The predicates are erased.

The supported input is a `mut u32`, numbered from zero. A predicate
compares the final value with the entry value or a word literal. Each
arm starts with the entry value. A direct store of a literal replaces
the current fact for the checked binder. Every arm must establish the
promise for its exit. A propagated `fail` owes only `on_err`. A unit
return owes only `on_ok`. A mismatch reports `evidence` at the equality.

A direct tail call passing the same input as its sole argument can use
a promise already checked in this unit for the same exit. The callee's
entry value is the caller's latest store. An absent promise, an indirect
call or a write through an unknown alias cannot supply evidence. These
forms, handlers, general predicates and imported promises remain outside
this checker. See [the store cases](../.x/tests/ownership/evidence/stores.lyr).

## What is a resource contract

A declaration without a written type is a contract if it is a product of labeled values,
`subject` names a function of the unit, and `cost` is one clause whose product names a
quantity or an exit of chapter 31. Any other product with these labels is an ordinary
[record or value](products.md). A contract is no value, so a use of its name is
unsupported `generic`.

Nothing would check a bound that such a value gives in another way. So the types of its
parts are read once the unit is checked. If `subject` is a function and `cost` is or
gives a product with a quantity, the value is unsupported `clauses`. That holds for a
bound behind a `let`, a `match`, parentheses, a call or the name of a function, and for
a subject that is a second name. A record such as
`(subject := f, cost := | (n : u32) -> (price := n,))` names no quantity and stays one,
and so does a value with a written type.

The check runs after that of the whole unit. It reads the types and meanings that the
[marks](marks.lyr) keep for each node.

## Verdicts

| Verdict | When |
| --- | --- |
| accepted | The bound is at least the count for all values of the inputs |
| `rejected evidence` at the quantity | The count is exact and above the bound for some inputs. Reason `requests`. If the function calls an input whose row may have `alloc`, no bound is enough, and the reason is `free_requests` with the name of the input |
| unsupported | Anything else: the function or the bound is outside of the tables below, or the count may be more than what any run asks for |

## Bounds

A bound is a sum of numerals below 1,048,576 and of inputs, each times a numeral, as in
`2 * n + 1`. One numeral may be taken from it at the end, as in `n - 1`. That has a value
only where it is not below zero, so only such inputs can show that the bound is too small.
Inputs are natural numbers here, and no sum or product wraps. An input in a bound has an
unsigned type or `nat` and is one of the first eight.

Not yet: `infinite`, `unknown`, `cost f x`, `vec.len xs`, products of inputs, clauses
with types or guards, fields beside `subject` and `cost`, and all other quantities.

## The count

A function whose row has neither `alloc` nor a letter asks for nothing, whatever its
body holds, since [not even an arena](../.x/spec/25-placement.md#storage-in-contracts)
takes `alloc` out of a row. Any other one is [walked](request_counts.lyr):

| Form | Count |
| --- | --- |
| `vec.push`, `vec.append`, `vec.repeat` | 1 each, the most that one call asks for |
| The other members of `vec` but `empty_in`, `turn` and `pour` | 0 |
| A call whose row has neither `alloc` nor a letter | That of its arguments |
| A call of another function of the unit | Its count with these arguments, as many as its clause takes. An argument that the count depends on is an input or a numeral |
| A call of an input | Not bounded |
| A sequence, `let`, a product, arithmetic and comparisons of numbers of a fixed width | The sum of the parts |
| `match` | The most of its arms |
| Anything else, as `box`, a constructor with a handle, a scope, a closure, a text with holes or a number of type `nat` | unsupported |

A function in a unit with a [destructor](declarations.md#destructors) is
unsupported too, if it may ask at all.

[Recursion](request_bounds.lyr) has a count if each path calls the function itself once
at most and one input `x` is `x - 1` in all of these calls, below an arm that takes 0 for
it. Then `s` requests in a turn and `c` in the last one make `s * x + c`. Two calls on
one path, as in the two steps of a sequence, the parts of a product, the arguments of a
call or a `match` and its subject, double the turns with each step. Any such and any other
recursion that asks for something is unsupported, also if the group filter shows that it
ends. So are functions that call one another.

The count is exact for what a vec answers and for the clauses of the function, which are
choices that no earlier step fixes. Arms that differ elsewhere may depend on an earlier
choice. A call may also fail or never end. In these cases the count is a bound and
can prove a contract, but it never rejects one.

[Cases](../.x/tests/ownership/resources/contracts.lyr) show each verdict, and
[contract_climbs](../../tests/soundness/effects/contract_climbs.lyr),
[contract_doubles](../../tests/soundness/effects/contract_doubles.lyr),
[contract_hides_answer](../../tests/soundness/effects/contract_hides_answer.lyr),
[contract_behind_let](../../tests/soundness/effects/contract_behind_let.lyr) and
[contract_typed_inputs](../../tests/soundness/effects/contract_typed_inputs.lyr) attack
the rule.
