# The prover

An index such as `xs[i + 1]` is safe where the program around it says so. The same
holds for a divisor, which must not be zero, for the count of a shift, which must be
below the width, and for a conversion to a type that does not hold every number of the
source, as `u8 (b - a)`. A value also has to satisfy the predicate of a
[refinement](../elaborate/refinements.md) that it enters. This library finds that out:
it follows what a program computes, compares and knows, and asks
[Tono](../../tono/README.md) for a proof of each place.

```lyren full
let env.core.(array.(array), num.(u8, u32))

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
| [terms.lyr](terms.lyr) | The numbers of a question in the words of a session of Tono |
| [session.lyr](session.lyr) | The facts and the statement of a question in these words |
| [search.lyr](search.lyr) | The search for one goal |
| [helping.lyr](helping.lyr) | Which cases may help with a question |
| [claims.lyr](claims.lyr) | Whether a statement holds that a call owes |
| [apart.lyr](apart.lyr) | Whether a fact says that two values differ |
| [bitwise.lyr](bitwise.lyr) | Whether `x \| y` or `x ^ y` is below a number by the bits of `x` and `y` |
| [goals.lyr](goals.lyr) | The answers: proved, refuted or open |

## Steps

A step has a number and names earlier steps alone.

- **Numbers.** A numeral, some number of a type, some number below a bound, a pair, or
  an operation on two numbers. Each one is one value, so a place that a write can change
  is another step at each read.
- **Statements.** `<`, `≤` and `=` between numbers, `∧`, `∨` and `¬`.
- **Checked operations.** For numbers without a sign the reader writes `checked.sub a b`
  as the statement `b ≤ a` and the number `a - b`, and `checked.add a b` as a number `k`
  with `b ≤ k` and `a = k - b`. The pattern `some k` asks for the statement and names the
  number, and `none` asks for the opposite. The result of any other one is unknown.
- **Sums.** A value of a sum whose payloads lie in line is the place of its constructor
  among the others, and a number for each integer in a payload. So `wait n -> div 9 n` is
  proved behind `wait 0 -> 0`, in a unit with a refinement or without one. Any other sum
  says nothing. See [tags.lyr](../elaborate/tags.lyr) and
  [cases.lyr](../elaborate/cases.lyr).
- **Events.** A statement holds or fails from here on, or a block begins or ends. What a
  block learned ends with it. A guard holds in its arm, and each later arm knows that the
  earlier ones failed. The right operand of `∧` runs only where the left one holds.
  The body of an attempt may stop early and that of a future may never run, so each is a
  block. The reader has one around every expression whose parts do not surely run in
  order and to their end, also around one that it does not know.
- **The number of a match.** Behind a match that gives a number, one of its arms ran, and
  the number is that of this arm. The reader writes this as one statement with `∨`, so
  `xs[match n < 4 with | true -> n | false -> 3]` is a proof by [cases](#cases). What an
  inner match gives is known in its own arm only. An arm that fails gives no number, so
  nothing is known of the number of a match that has one.
  A match may also give a truth value, an option, a result, a sum or a tuple with
  these in it. Then the statement speaks of the side or the constructor and of the
  payload, and `some e`, `ok e`, `err e` and `none` say which they have. So behind
  `match n < 4 with | true -> none | false -> some n` an arm for `none` may read `xs[n]`.
- **The parts of a match.** A product of which nothing is known, such as an input, gets
  one value for each component before the first of several arms. So all arms speak of the
  same values, and behind `(_, 0) -> 0` the arm `(a, b) -> div a b` divides by a number
  that is not zero. This holds for tuples and for tuples in them. The fields of a record
  are its components in the order of the type, which each pattern has to keep, and those
  behind a `ref` are the same. A record with type parameters is not taken apart, and
  neither is one behind a `mut` loan. `ratio (over := 9, under := k)` is the product of
  its two values, and a match may give a record like a tuple. The payload of an option or
  a result is some value of its type and is taken apart in the same way, as in
  `some (_, 0)`. Each side of a result has a payload of its own. A value has 64 steps,
  and behind them no payload and no record is taken apart.
  The fields that a program gives a record are matched with those of its type by their
  labels. One that it leaves out takes a default, which is some value of its type here.
  A local that no `mut` made, or a `ref` input, keeps its components while its clause is
  read. So its patterns and a field such as `r.under` speak of the same numbers.
  A field of a declared record is the numeral that the declaration gives it, also through
  the names of other constants and `..r`. Any other field of one is some number.
- **The state of a loop.** A round may begin with the state of any `next`, so only its
  type is known. The clauses of the loop run in order on that one state, and each knows
  that the earlier ones did not match, as an arm does. This ends with the last clause:
  the next round has another state, and behind the loop nothing is known of either.
  [Invariants of a loop](invariants.md) says how a program states more, and why nobody
  searches for it.
- **Questions.** Whether a number is below another one, fits a type or is not zero, and
  whether a statement holds: by what is known there, or by another statement alone.
  A number is not zero if it is above zero or, of a signed type, below zero, or if the
  facts leave only these two ways, as `¬(y = 0)` does.

A value that the reader does not understand is some number of its type. Of a component of
a product it may know nothing at all, not even a step. That is `unknown`, a case of its
own, and each look at such a component makes a new step. Were it a number like 0, a
pattern `(3, 4)` would say of one value that it is 3 and 4, and everything would follow.
A step that is missing would let two values pass for one, too. So a table without room
for all steps answers no question, and neither does one in which a step names step 0.

When a pattern names an unknown integer component, the
[reader](../elaborate/matched.lyr) gives that name a fresh result step.
For example, a [call that returns a pair](../../tests/soundness/numbers/pair_bound_call.lyr)
may always give 2 as its first component. The reader does not see the body at
the call, so a model that chooses 9 cannot refute `i < 4`. The claim stays open.
A [guard on the same name](../../tests/soundness/numbers/pair_bound_guard_twin.lyr)
can still prove it. A guard on another component says nothing about this one.

## Machine numbers and exact ones

Tono computes with naturals, which never wrap. `i + 1` for `i : u32` wraps to 0 at the
end of the type, so it is not one more than `i` until a proof says that the sum fits:

- A sum, a difference, a product or `x << n` is the exact one where its exact value
  lies in the range of its type. The facts at the place of the question prove that, or
  the result stays some number of its type.
- A quotient and a remainder are the exact ones if the divisor is proved to be above zero
  and the dividend not to be below zero. Then all four functions of [chapter
  16](../.x/spec/16-division.md#arithmetic) agree. A positive number step or a
  free unsigned word with a visible lower bound of at least one needs no
  search for its sign. For example, after a guard `j < 1` fails, the
  divisor in `div 7 j` is positive. At every unsigned width this uses
  the same eight-fact window as subtraction.
  Other divisors still need the ordinary proof. The index bound and the
  separate check for division by zero remain in force.
  For a nonnegative dividend `x` and a positive nonliteral divisor `k`,
  [terms.lyr](terms.lyr) also records that the quotient `q` is at most
  `x`. For `k ≥ 1` and `x ≥ 0`, both rounding rules give
  `0 ≤ q ≤ k * q ≤ x`. A proof of an index such as `div 7 k` can use
  this bound directly. A literal divisor already gives a linear bound,
  so it needs no extra fact. The [budget test](tests/quotients.lyr) also
  checks that the bound stays out of a signed division where the
  dividend could be negative.
- If only the divisor `k` is proved to be above zero, `x` has a sign that nobody knows.
  Then `div x k` is still exact, as `k * div x k` is at most `x` and more than `x - k`.
  `mod x k` is at least 0 and less than `k`, `rem x k` lies between `-k` and `k`, and
  `k * quot x k` is less than `k` away from `x`. More facts may show later that `x` is
  not below zero.
- For unsigned `x`, `x >> n` is at most `x` once the facts at the question show
  that `0 ≤ n` and `n` is below the width. A numeral gives the exact quotient by
  `2^n`, rounded down, so for a signed `x` as well. For a variable count the bound alone
  proves [an index](../.x/tests/types/arrays/proofs.lyr) when `x` is in range. It
  cannot refute one when `x` is out of range. For a free `u32` count, a
  guard in the last eight visible facts can show that the count
  is below the width of `x`. The index still needs its own proof.
- Each of these holds for operands of the type alone. A conversion such as `u32 j` is `j`
  itself, and in `(0 ≤ j) ∧ (u32 j & 1 < 1)` it runs only if `j` is not below zero. So
  the facts at the question have to show that an operand of another type fits.
  Once both operands fit, adding a literal zero on either side cannot overflow
  an unsigned type. For `b[j + 0]` this saves the search for representability.
  For a free input `j` of width `w` in `u8`, `u16` or `u32` and positive
  literal `d`, a guard `j < n` with literal `n` also suffices for `j + d`
  or `d + j` if `n - 1 < 2^w - d`. For `j ≤ n`, the corresponding test is
  `n < 2^w - d`. At equality the sum can wrap. A product of the same
  width fits if either operand is a literal zero or one. For a literal
  factor `d ≥ 2`, the greatest allowed `j` must be at most
  `floor((2^w - 1) / d)`. For example, `85 * 3` fits in `u8` and `86 * 3`
  does not.
  For a free `u64`, the prover can use the same guard when it puts
  `j` strictly below `2^32 - 1`. A numeral step holds one unsigned
  word, so even the product of the two operands fits in 64 bits.
  Without that bound a nonzero literal can still overflow, and the
  ordinary search checks representability.
  Subtracting an unsigned value cannot increase the mathematical
  result. Once both operands fit, only the lower bound remains.
  At every unsigned width, `j - 0` always fits. With a positive
  literal `d`, a guard `n ≤ j` suffices for `j - d` when `d ≤ n`, and
  `n < j` suffices when `d - 1 ≤ n`.
  A left shift of an unsigned input by a positive literal count `d`
  fits width `w` when the guard puts `j` strictly below `2^(w - d)`.
  Where this bound needs more than a word, a strict bound of `2^32 - 1`
  suffices. A shift by zero preserves the input. The count must still
  be in range. For a sum or product above that requires `j << d` below
  a positive word limit `L`, the guard can bound `j` by
  `floor((L - 1) / 2^d)`. The [shift tests](tests/shifts.lyr) cover
  the boundary and the first offset that can wrap.
  [The test](facts.lyr) checks up to eight of the latest visible facts.
  A negated comparison reverses the operands and exchanges `<` with `≤`.
  For example, after an arm `| _ j when 16 ≤ j -> j`, the next arm knows
  `j < 16`. This shortcut requires the pattern to match unconditionally.
  In that case the prover keeps a failed comparison alone, so a session
  needs no variable to choose between a failed pattern and a failed guard.
  Otherwise the arm may have failed before testing its guard. An out-of-scope
  guard supplies no bound. Other cases still go through the ordinary search.
  The index itself still needs a proof at the access, just as for `b[j]`.
- `x & y` is at most each operand, `x | y` is at least each one and at most their sum, and
  `x ^ y` is at most their sum, for numbers that are not below zero. All three are not
  below zero then. If only the mask `k` is proved not to be below zero, `x & k` still
  lies between 0 and `k`. A numeral is a mask on either side, and another number only as
  the right operand.
  A mask of 33 to 64 bits arrives as a sum of [limbs](../elaborate/limbs.lyr), so it
  bounds the result too.
- Such a sum is too much for `x ^ 1 < 4` where `x < 4`. If Tono finds no proof that
  `x | y` or `x ^ y` is below a numeral `n`, [bitwise.lyr](bitwise.lyr) asks about the
  operands. A numeral `y` below `2^m` changes no bit from `m` on, so it is enough that
  `x` is below the last multiple of `2^m` up to `n`. For another `y`, both have to be
  below the last power of two up to `n`. This serves an index, a conversion and `<` in
  a condition, for a value that is `x | y` or `x ^ y` itself. In `(x ^ 1) + 4` only
  the bounds above are known.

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

The program may never reach a place. A call before it may fail, run forever or request
an operation whose handler does not come back, and a check at run time may fail, as that
of `xs[i]`, `div a b` or `u8 n`. Then the program went on for the values that get there,
and no step says which ones those are. So the reader holds an unread statement behind
such a call or operation, and nothing behind it is refuted. What it proves stays proved.
`with attempt (...)` takes every failure in it, so the program always goes on behind one
that can only fail. See [leaving.lyr](../elaborate/leaving.lyr).

The effect in a signature alone does not keep a claim open. In
[the call to check](../../tests/soundness/numbers/stopped_by_check.lyr), every
number that would break the bound makes the call fail first. The prover leaves
the claim open. [Remove the call](../../tests/soundness/numbers/stopped_no_call.lyr)
and keep the same signature, and the prover can refute the bound with 4.

A statement is refuted otherwise: some values satisfy every fact and not the statement.
None of them may stand for a result, as that of a call, which the program may know better
than its steps do. A goal of Tono is one comparison. So both sides of `∧` and of `=` are
goals of their own, and for `a ∨ b` it is `b` where `a` does not hold.

A condition of `refine` with many alternatives would give the last one the opposites of
all others as facts, which can be more than a search has room for. So where that proves
nothing, each alternative is tried alone. [The last of six](../../tests/soundness/numbers/stepped_mutex_last_choice_twin.lyr)
holds like the first, in whatever order the program writes them.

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

The statement about a match is tried only for a number that comes from that match, and
takes none of the two. So a match elsewhere hides no other case. If the match gave a
truth value, an option, a result or a sum, it is also tried where a fact says which one it
was, as in the arm for `none`.

A claim that stays open may be false in one arm alone, such as `i < 4` where a match gives
`k` for `true` and 3 for `false`. For a required claim without explicit evidence,
[claims.lyr](claims.lyr) can try the arms separately. It replaces the match
fact with one arm at a time, keeping all other facts. It can do this once more
for a match inside the arm. Both sides must prove the claim. A model satisfying
all the facts on either side can refute it. If the facts do not fit or the
answer stays open, the prover can still try all the arms together.

When the prover asks about all the arms together, Tono
takes no conjunction inside a disjunction. For `(a ∧ b) ∨ (c ∧ d)` a new number `s` is 0
or 1 for the side that holds. The facts are then `a` and `b` unless `0 < s`, and `c` and
`d` unless `s ≤ 0`. A truth value of which nothing is known is such a number too. This
costs more, so no question takes it whose place can have a check.

After proving the opposite of a required condition, the prover uses the same
encoding to find values that satisfy every fact. In
[refined_payload_slot](../../tests/soundness/numbers/refined_payload_slot.lyr),
the `low n` arm gives `n < 3`, while `high n` requires `5 < n`. The first bound
proves the opposite of the second. To refute the conversion, the prover must
also account for the other cases of the input refinement. The input `low 2`
shows that this arm can run. Changing the result to
[`low n`](../../tests/soundness/numbers/refined_payload_slot_twin.lyr) keeps the bound.

If the fact table filled up or the session left out a fact, the question stays
open. In [index_in_doubt](../../tests/compiler/judgments/cases/index_in_doubt.lyr),
the guard contains a product that may wrap. Knowing which arm ran still leaves
the value of the product in doubt.

What an arm knew ends with it, but its value may be a number that only this describes, as
the result of a match inside of it. So the statement about a match has all that each arm
knew. Without that a search could take values for a counterexample that no run has.

An operation on the same two numbers is one step, however often a declaration writes it.
`mod` and `rem` may differ below zero, so they are two operations for a type with a sign.
Two numerals without a sign that divide give a numeral.

### A number from an arm or from a pair

Suppose [a call](../../tests/soundness/numbers/branch_gives_any_number.lyr)
requires `i < 4`. When a match on a Boolean input gives `i` directly, the prover
can check each arm. It proves the bound for 2 and 3. Replacing 3 with 9 gives
a counterexample in the second arm.

Now let the [arms give pairs](../../tests/soundness/numbers/pair_bound_matched.lyr)
`(2, k)` and `(3, k)` and take the result apart with `let (i, _)`. For a tuple
of integers the reader gives each component its own step, following at most
eight links through nested products and their tails. It equates all the
components under the same guard. The proof for `i` still holds, and changing
3 to 9 still refutes it. For [two components](../../tests/soundness/numbers/pair_bound_same_arm_twin.lyr)
chosen from `(1, 2)` and `(7, 8)`, the pair `(7, 2)` is never a choice.
An [arm returning a call](../../tests/soundness/numbers/pair_bound_arm_call.lyr)
can still leave the components unknown.

A guard can supply the missing fact. In a match on a call returning a pair,
let `(i, _) when i < 4 -> i` be the first arm and `_ -> 3` the second. The
guard proves the bound in the first arm, and 3 satisfies it in the second.

## Limits

| Limit | Value |
| --- | --- |
| Steps of one declaration | 4,095 |
| Facts at one place | 256 |
| Facts tried for a proof by cases | 2 |
| Steps back to an equal operation | 512 |
| Blocks inside each other | 128 |
| Steps of one search | 512, or 3,072 with all that the arms of a match say |
| Steps of all searches of a unit, 16 more for each session | 23,040 |
| Of those, what each declaration gives back before its own searches | 3,072 |
| Of those, before a question with a check is left open | 6,144 |
| Variables, terms and facts of a session | [Those of Tono](../../tono/README.md#limits) |

A question past a limit is open. The count of all searches keeps the filter from running
out of the instructions that its [memory](../bootstrap/b0/README.md#memory) pays for.
A declaration that takes no more than its share is proved wherever it stands, also behind
[many others](../../tests/elaboration/refusals/proof_shares.lyr). Only one that takes more can find
the searches spent, by itself or by others like it. Where no
check stands in for its proof the unit ends with `limit proofs` and not with a missing
guard, see [proof_budget](../../tests/elaboration/refusals/proof_budget.lyr). A question that a
search finished stays refused, see [the late index](../../tests/elaboration/refusals/proof_budget_late.lyr).
A place whose row lets it [fail](../elaborate/effects.md#checks) gets a check where its
question stays open. Each session of that question, including those for its operands,
can spend only what remains of the first 6,144 steps. Each session first needs room
for its 16 steps and at least one solver step. The solver gets at most the steps
of one search and never more than remain after that charge.

A question that comes again before any fact changed takes the earlier answer and no
steps. If the limit cut a search short, a place that needs a proof can try the open
question again, including any operand whose exact value is still in doubt. After
boot, check [both limits, the retry and the branch facts](tests/budget.lyr) with
`"$(cat .work/boot-path)" exec lyren/prove/tests/budget.lyr < /dev/null`.

A later declaration can ask the same question with different step numbers.
The prover keeps up to 37 short replay frames in 18,944 bytes for this unit.
It looks in at most four rows, stopping at the first vacant one. If all
four differ, a new short proof replaces the first. Each comparison covers
the goal and every session command, including the facts. A match
saves only the search. Tono replays the certificate, the independent replay
checks it again and a recording still includes this frame. The usual 16
steps for the session count. A miss, a frame too large for its row or
less than a full search allowance takes the ordinary search path.

To keep a wide bound short, [terms.lyr](terms.lyr) builds an even power
of two above a word by squaring one term. For example, the bound of a
`u128` takes the constant 65536 and three products. Each product names
the same earlier term twice. The [quotient tests](tests/quotients.lyr)
repeat a wide index question to check that it fits a replay row.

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
