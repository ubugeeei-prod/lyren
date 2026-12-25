# Refinements

A refinement is an integer type with a condition on its values:

```lyren
let positive := refine u32 (| x -> x > 0)

let share : u32 -> positive -> u32 :=
  | total parts -> div total parts

let halves : u32 -> u32 :=
  | n when 0 < n -> share 42 n
  | _            -> 0
```

`share` divides without a check, since each `positive` was proved to be above zero when
it was made. [refinements.lyr](refinements.lyr) checks the types,
[carriers.lyr](carriers.lyr) reads them and [predicates.lyr](predicates.lyr) tells the
[prover](../prove/README.md) what they say.

## What the specification decides

- A refinement combines a representation with a predicate and requires evidence at
  construction ([chapter 9](../.x/spec/09-types.md#propositions-and-equality)). A nominal
  type alone does not exclude zero.
- The arm of a guard that succeeds has the guard as evidence
  ([chapter 10](../.x/spec/10-elaboration.md#decidable-guards-and-relation-laws)).
- An omitted proof starts the automatic search. The solver never inserts a check that
  runs, and an answer `unknown` leaves the obligation open
  ([chapter 13](../.x/spec/13-solver.md)). Only the operations of [chapter
  30](../.x/spec/30-execution.md#operation-preconditions) have a checked fallback, and
  a refinement is none of them.
- A literal that the predicate refutes is rejected (rule R034, `let x : positive := -1`).
- Evidence is not in the program that runs ([chapter 24](../.x/spec/24-layout.md)).

## Rules

A value enters the type where an expression is checked against it: an argument, a
result, a field, a payload, an element, a write or a `let` with a type. The settling
filter then asks the prover for the predicate at that value. It uses what it knows of an
index: guards around the place, numerals, sums that cannot wrap, and what other
refinements say. A guard on `mod n 2 = 0` proves the same words of a predicate, and one
on `(n = 2) ∨ (n = 4)` is [split into its cases](../prove/README.md#cases).

| Answer | Verdict |
| --- | --- |
| proved | accepted |
| refuted | `rejected type` at the value |
| open | `unsupported expression` at the value, never accepted |

A use by value gives a value of the carrier, so `x + 1` for `x : positive` is a `u32`.
The predicate stays known for that value, also under another name, so it can enter the
same type, or a weaker one, again. A shared loan of a `positive` can be read as one of a
`u32`. An exclusive loan keeps the type, since a write through it has to keep the
predicate.

A type parameter can stand for a refinement. Braces give it, as in
`twice {a := small} step 3`, or an argument, or the refinement that is expected of the
call. Then each argument of that type needs its proof.

Two uses of one declaration are one type. Two declarations are two types, and a value
goes from one to the other with a proof.

The predicate is one clause with one input. Its body holds numbers, constants, the
operators on numbers, comparisons, `∧`, `∨`, `¬` and a division by a known number other
than zero. A body like this ends, has no effects and can be read by the prover. An
arithmetic operation in it wraps as anywhere else.

The [evaluator](../interpret/) needs no rule: it runs the value of the carrier, and the
checker has read the types.

The predicate leaves no code. For the [generator](../generate/) a refinement is another
name of its carrier, so a value costs what one of the carrier does, and the division in
`share` above becomes `v1 / v2` with no test for zero. The generator does not prove
anything itself. It refuses a unit with a refinement as an `unsupported declaration`
unless the settling filter says that the checker accepted it.

## Open in the specification

No chapter decides these, so the checker reports them as unsupported.

- Whether the name of a refinement makes a value, as `positive x`.
- Whether `option positive` is an `option u32`, or `positive -> t` takes a `u32 -> t`.
  Each such pair of types is unsupported.
- Whether two declarations with the same predicate are one type.
- Whether a clause for `positive` and one for `u32` have one head.
- What layout a refinement has, and whether an option of one may use an excluded value.
- What such a type means in a C signature.

Chapter 9 does not say with which words a value enters and leaves either. The rules above
follow R034, which gives `positive` a plain literal, and chapter 10, which uses a proof
relation, itself a refinement, as its carrier.

## Not yet

- A refinement of anything but an integer type. The book also refines `type u` and
  `a -> b`, whose predicates are propositions.
- `refine` inside another type. Give it a declaration.
- Predicates that are named, call functions or have several clauses.
- An open numeral that meets the type after it was read, as in `let x := some 3` before
  `x` goes to an `option positive`. Write the type at the `let`.
- A generic function that gets such a function after a plain number, for the same reason,
  unless its result is expected to be a refinement.
- `twice step 3` where a `u32` is expected and `step` takes a `small`: the type that is
  expected makes the parameter a `u32`. Write `twice {a := small} step 3`.
- `atomic positive`, whose sums would write unproved numbers.
- Proofs that the prover does not find, such as `mod (x + 2) 2 = 0` from
  `mod x 2 = 0`.

[Cases](../.x/tests/types/proofs/refinements.lyr) show the rules, and the [judgment
replay](../../tests/compiler/judgments/refined.md) has the near programs that stay
unsupported.
