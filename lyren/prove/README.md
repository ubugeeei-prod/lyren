# The prover

An index such as `xs[i + 1]` is safe where the program around it says so. The same
holds for a divisor, which must not be zero, for the count of a shift, which must be
below the width, and for a conversion to a type that does not hold every number of the
source, as `u8 (b - a)`. A value also has to satisfy the predicate of a
[refinement](../elaborate/refinements.md) that it enters. This library finds that out:
it follows what a program computes, compares and knows, and asks
[Tono](../../tono/README.md) for a proof of each place.

```lyren
let xs : array u8 4 := [10, 20, 30, 40]

let after : u32 -> u8 :=
  | i when i < 3 -> xs[i + 1]
  | _            -> 0
```

With `i < 4` in the guard the index can be 4, and `lyr check` names
the place. It also accepts such a place where the row of effects lets it
[fail](../elaborate/effects.md#checks), and the program checks it when it runs.

The library knows no syntax and no types. The [settling
filter](../elaborate/README.md) links it, writes the steps of a declaration in
[reading.lyr](../elaborate/reading.lyr) and reads the answers in
[asking.lyr](../elaborate/asking.lyr).

| File | What it holds |
| --- | --- |
| [steps.lyr](steps.lyr) | The table of steps: numbers, statements, events and questions |
| [facts.lyr](facts.lyr) | The statements that hold at a step, and the results known to be exact |
| [terms.lyr](terms.lyr) | One question in the words of a session of Tono |
| [search.lyr](search.lyr) | The search for one goal |
| [claims.lyr](claims.lyr) | Whether a statement holds that a call owes |
| [goals.lyr](goals.lyr) | The answers: proved, refuted or open |

## Steps

A step has a number and names earlier steps alone.

- **Numbers.** A numeral, some number of a type, some number below a bound, a pair, or
  an operation on two numbers. Each one is one value, so a place that a write can change
  is another step at each read.
- **Statements.** `<`, `≤` and `=` between numbers, `∧`, `∨` and `¬`.
- **Events.** A statement holds or fails from here on, or a block begins or ends. What a
  block learned ends with it. A guard holds in its arm, and each later arm knows that the
  earlier ones failed. The right operand of `∧` runs only where the left one holds.
  The body of an attempt may stop early and that of a future may never run, so each is a
  block. The reader has one around every expression whose parts do not surely run in
  order and to their end, also around one that it does not know.
- **Questions.** Whether a number is below another one, fits a type or is not zero, and
  whether a statement holds: by what is known there, or by another statement alone.

A value that the reader does not understand is some number of its type. Of a component of
a product it may know nothing at all, not even a step. That is `unknown`, a case of its
own, and each look at such a component makes a new step. Were it a number like 0, a
pattern `(3, 4)` would say of one value that it is 3 and 4, and everything would follow.
A step that is missing would let two values pass for one, too. So a table without room
for all steps answers no question, and neither does one in which a step names step 0.

## Machine numbers and exact ones

Tono computes with naturals, which never wrap. `i + 1` for `i : u32` wraps to 0 at the
end of the type, so it is not one more than `i` until a proof says that the sum fits:

- A sum, a difference, a product or `x << n` is the exact one where its exact value
  lies in the range of its type. The facts at the place of the question prove that, or
  the result stays some number of its type.
- A quotient and a remainder are the exact ones if the divisor is proved to be above zero
  and the dividend not to be below zero. Then all four functions of [chapter
  16](../.x/spec/16-division.md#arithmetic) agree.
- Each of these holds for operands of the type alone. A conversion such as `u32 j` is `j`
  itself, and in `(0 ≤ j) ∧ (u32 j & 1 < 1)` it runs only if `j` is not below zero. So
  the facts at the question have to show that an operand of another type fits.
- `x & y` is at most each operand, `x | y` is at least each one and at most their sum, and
  `x ^ y` is at most their sum, for unsigned numbers.

That two values are not equal gives no order, so the search has no use for such a fact. It
shows the same statement about the same two values, and nothing else.

A signed number, and `x - y`, is the difference of two naturals. A comparison adds to each
side what the other one takes away.

What was exact under a fact is so until the block of that fact ends. A result that was not
is asked again once more is known.

## Answers

| Answer | When |
| --- | --- |
| proved | Tono proves the goal and replays its certificate, and the [second replay](../audit/README.md) confirms it. |
| refuted | Tono proves the opposite, and some values satisfy every fact. The session said all that is known: no result in it was in doubt and no fact was left out. |
| open | Anything else, also a search that reached a limit |

If the second replay does not confirm a certificate, one of the two is wrong. Then the
goal stays open, and `disputed` tells the reader, who gives the unit the verdict
`internal proof` whatever else holds.

A statement is refuted otherwise: some values satisfy every fact and not the statement.
None of them may stand for a result, as that of a call, which the program may know better
than its steps do. A goal of Tono is one comparison. So both sides of `∧` and of `=` are
goals of their own, and for `a ∨ b` it is `b` where `a` does not hold.

Facts that contradict each other prove every goal, so a place in an arm that never runs is
proved. That is why the opposite alone refutes nothing, see [chapter
13](../.x/spec/13-solver.md#contradictory-facts).

A goal is tried first with the facts that speak of its numbers, directly or through other
facts, and then with all of them.

## Cases

A fact `a ∨ b` proves a goal that follows from `a` and also from `b`. When nothing else
shows the goal, the prover tries the latest two facts of this kind, and `¬ (a ∧ b)` is
one too. Inside a case it splits what the case says and one fact before it, so two
numbers with two values each have four cases.

An operation on the same two numbers is one step, however often a declaration writes it.
Only a type without a sign has this, since `mod` and `rem` may differ below zero. Two
numerals that divide give a numeral.

## Limits

| Limit | Value |
| --- | --- |
| Steps of one declaration | 4,095 |
| Facts at one place | 256 |
| Facts tried for a proof by cases | 2 |
| Steps back to an equal operation | 512 |
| Blocks inside each other | 128 |
| Steps of one search | 512 |
| Steps of all searches of a unit, 16 more for each session | 12,288 |
| Variables, terms and facts of a session | [Those of Tono](../../tono/README.md#limits) |

A question past a limit is open. The count of all searches keeps the filter from running
out of the instructions that its [memory](../bootstrap/b0/README.md#memory) pays for.
A question that comes again before any fact changed takes the earlier answer and no
steps.

## Checks

The cases for [indices](../.x/tests/types/arrays/proofs.lyr),
[divisors](../.x/tests/evaluation/numbers/divisors.lyr),
[shifts](../.x/tests/evaluation/numbers/shifts.lyr) and [narrowing
conversions](../.x/tests/evaluation/numbers/narrowing.lyr) hold programs with a proof,
which run in the evaluator and as native code, and some that a proof refutes. Those for
[proofs as inputs](../.x/tests/evaluation/programs/claims.lyr) ask for statements, and
[executable number proofs](../.x/tests/evidence/numbers/programs.lyr) pair them with
unsigned-word bounds. Request `P` of the [settling filter](../elaborate/settle.lyr)
writes the confirmed Tono replay frames of an accepted unit, which
[suite 73](../../tests/compiler/audit/README.md) replays in the dependent kernel in CI.
The [judgment replay](../../tests/compiler/judgments/README.md) has the near ones
without a proof, each with its place.
