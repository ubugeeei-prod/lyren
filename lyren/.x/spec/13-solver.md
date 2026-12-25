# Independent proof solver

[12 · Checking, computation and evidence](12-kernel.md) · [Contents](README.md) · [14 · Numbers and text](14-data.md)

**Accepted design, pre-alpha.** The default elaborator may call the full
in-house solver for omitted proof arguments. The first implementation can
support a smaller set of theories. These are internal milestones.
[Acceptance cases](../../../tests/elaboration/README.md#independent-solver) track the full contract. See [solver tests](../../../tests/solver/) for executable coverage.

## Component boundary

Provide a standalone library in this monorepo. A second language must
be able to submit a typed problem and replay the resulting certificate
without importing Lyren syntax, its compiler, its kernel or its backend.
Require no external solver, process, network, libc or global allocator.
Accept caller-owned storage and return a bounded failure on exhaustion.
Support static linking. Target an implementation in Lyren with checked
correctness results for individual algorithms.

The interface takes a versioned theory signature, typed term graph,
scoped assumptions with stable identities, goal, permitted rules and
step budget. A session can extend a context and roll back to a snapshot.
Rollback removes local facts and all their consequences. One-shot and
incremental calls on the same logical input must agree.

- The host elaborates names, fixes overloads and tracks metas, levels,
  usage and branch scope. It translates supported constraints and checks
  proposed substitutions for scope, occurs checks and typing. A solver
  answer cannot select an overload or assign an arbitrary type.
- The solver returns evidence, a candidate countermodel, or unknown with
  a reason. Each evidence node names its rule, premises and conclusion.
  Reject malformed graphs, cycles, foreign assumptions and unknown rules.
- The Lyren adapter reconstructs proof terms from the original context.
  The kernel checks the exact goal independently. A solver verdict,
  model or failed search never supplies a proof of negation. Invalid
  evidence fails the declaration. Unknown leaves the obligation open.
  Explicit proofs remain checkable with search disabled.

For [natural index recovery](42-inference.md#recovering-natural-indices),
check witness and uniqueness certificates independently of optional
proof-search budgets. A model is never a choice of an implicit argument.

## Automatic search

For an omitted proof such as a bound on array access, first check local
evidence and conversion. Then run applicable built-in theories, including
their combinations, without an extra keyword. For natural indices, from
a local proof of i + 1 < n derive i < n by transitivity with i < i + 1.
Reconstruct that derivation against the same n and i. The solver never
inserts a runtime check or trusted assertion. An ordinary proof parameter
requires checked evidence. For a declared [operation precondition](30-execution.md#operation-preconditions)
the elaborator may instead handle an undecided goal with the operation's
typed failure path. The resulting check supplies no unconditional proof.

Allow explicitly scoped lemmas. Importing an unrelated module cannot
silently extend the rule set. Erasure alone never requests proof search
for arbitrary data. Apply [usage checks](10-elaboration.md#ownership-and-erasure)
to reconstructed terms. Do not use proof search to decide conversion.

The target includes propositional reasoning, congruence, linear integer
and rational arithmetic, fixed-width bit vectors, polynomial identities
and inductive constructors. Select theories by the typed operators in
the problem. Preserve overflow, signedness and rounding semantics.
A natural number bound cannot be applied to wrapping addition without
a checked bridge. Keep floating comparison distinct from Path.

Respect constructive logic. Classical reasoning requires appropriate
evidence, including decidability where needed. Refuting the negation of
an arbitrary goal gives only double negation. Path reasoning requires
checked congruence or transport. Never assume proof uniqueness, reflect
paths into conversion or unfold opaque bodies.

## Linear arithmetic

This section fixes how the solver reaches a goal that needs more than two
facts, rounding, contradictory facts, cases, signed integers or products.
[Tono](../../../tono/README.md#search) does all of it under version 9 of its
signature. It lists the [goals of programs](../../../tono/goals.md) that it proves,
with their costs, and [what stays open](../../../tono/goals.md#what-stays-open).

### Rows and their combination

A comparison of two terms is a row: a constant and one coefficient for each
variable and for each product of two variables. It states that its value is not
negative. `x <= y` is the row y - x, `x < y` is y - x - 1 and falsity is the
row -1.

A node of bounds concludes a row E from the rows of its premises. It lists
terms, each a natural weight w and two factors f and g. A factor is one of
these:

- the constant one
- a natural variable
- the row of a premise
- the row -E - 1, which negates the conclusion

The checker multiplies all terms out and computes

```text
R := -1 - (w1 f1 g1 + ... + wn fn gn)
```

and accepts the node only under these conditions:

- The constant of R is not negative.
- The coefficient of each natural variable and of each product of such variables
  is not negative.
- The coefficient of each integer variable is zero, and so is the one of each product
  of two different ones.
- The coefficient of the square of an integer variable is not negative.

This is sound. Assume that every premise holds and the conclusion does not.
Then no factor is negative, so the sum of the terms is at least zero. But R is
not negative for any values of the variables, so the sum is at most minus one.
A comparison of numbers holds or fails, so the conclusion holds. That needs no
classical step, because such a comparison can be decided.

With the constant one as the second factor this is the usual linear rule. If
the negation has the weight k and the premises P1 to Pn have the weights w1 to
wn, then

```text
R = k E + (k - 1) - (w1 P1 + ... + wn Pn)
```

- With k = 1 this adds bounds up.
- A larger k divides and rounds down: from `4 * i < 4 * n` weight one and k = 4
  give `i < n`. k = 5 is refused there.
- With k = 0 the premises contradict each other, so they prove any conclusion.

With a variable or a row as the second factor the node multiplies bounds. For
natural w, `i < h` gives (h - i - 1) * w. With `j < w` this proves
`i * w + j < h * w`, the bound of an index into a flattened grid.

Compute rows exactly. Refuse a result outside the supported range and never wrap
it.

### Search

First try no fact, each fact and each pair of facts. A goal that these prove
then keeps its certificate and its cost in every later step. If these
candidates fail, run two more searches, first differences and then bounds, before
enumerating countermodels.

**Differences.** This search serves a goal `a + c <= b + d` whose row has at
most one coefficient 1, at most one coefficient -1 and no other. It reads each
fact with such a row, which bounds a - b by d - c. Zero is one more point, and
`0 <= v` holds for each natural variable v. Starting from the left side of the
goal, find the least bound on its difference to every other point. The goal
follows if the bound at its right side is small enough. The facts on the way
are the premises, each with weight one. For falsity start with the bound zero
at every point.

- One pass visits each fact in scope order, then each `0 <= v` in slot
  order. Each visit costs one step. Only a smaller bound replaces an older
  one, so the first of two equal routes wins.
- Stop at the first visit after which the goal follows, or after a pass that
  changes nothing. With v variables a change in pass v + 1 shows that the facts
  contradict each other. Then no countermodel exists, and the search for bounds
  proves every goal.
- With 16 variables and 64 facts this costs at most 1,360 steps. The
  candidates before it cost at most 2,081, so a proof by differences fits in
  the default budget of 4,096.
- The certificate proves the way in two halves, so no node has more than two
  premises and nodes nest as deep as the logarithm of the way. A half concludes
  the sum of its facts. If the goal needs less, first the right half and then
  the left one states a weaker bound, down to `a <= b`.

If the goal does not follow, the same passes over the facts and the negated
goal, from the bound zero at every point, give a candidate countermodel. Check
it against every fact, because this search skips each fact of another shape. If
it fails there, go on. With the limits above these passes cost up to 1,377 steps
more, so the default budget can end before a countermodel.

**Bounds.** Take the row of the negated goal, -E - 1, then the row of each fact in
scope order, then their [products](#products). Look for values that make every row
nonnegative, with the simplex method:

- Each row states that its slack is its constant plus the coefficients times their
  monomials. A monomial is a variable or a product. No slack and no monomial is
  negative.
- While a constant is negative, take a row with a negative constant and a column
  with a positive coefficient in it, and exchange what they stand for. Always take
  the least label, the slacks in the order of the rows and then the monomials in
  the order in which they arose. So the exchanges never go round, and a budget
  stops the search at the same one each time.
- An integer variable can be negative, and so can a product of two different ones.
  Exchange each of them with a slack first, if a row allows it. Its row then says
  only what its value is, so never take that row again.
- A row with a negative constant and no positive coefficient is a contradiction.
  Its coefficients at the slacks are the weights of the node. The weight of the
  negated goal is the divisor.
- If that divisor is zero, the facts contradict each other and prove any goal.
- If no constant is negative, the constants are values that satisfy every row, but
  they can be fractions. Round all of them down, then up, and check the goal and
  each fact. This gives most countermodels.
- The negated goal only guides this search. The certificate proves the goal
  from the facts and needs no classical step.
- Compute exactly, with integers and one divisor for each row. A number or a
  table without room is no contradiction.

This search is complete for rationals, not for integers. No integers satisfy
both `2 * x <= 2 * y + 1` and `2 * y + 1 <= 2 * x`, but no sum of these rows
shows it. Two nodes do, the first of which concludes `x <= y`. Search can leave
such a goal open. The host can then ask for `x <= y` first.

### Contradictory facts

The host can ask for falsity as the goal, which it states as `1 <= 0`. A proof says
that no execution reaches this point, so the branch is dead. A countermodel gives
values that satisfy every fact.

To reject an operation for its
[precondition](30-execution.md#operation-preconditions), the host needs a
checked proof of the opposite comparison, such as `n <= i` for `i < n`, and
values that satisfy every fact, which it checks itself. The proof alone is not
enough, because contradictory facts prove everything.

This rule is for refutations from facts. An intrinsically invalid constant
needs neither: a divisor that is [definitionally zero](16-division.md#failure-and-evidence)
is rejected in every arm, even in one whose facts contradict each other.

The values cover only what the host sent. If it left out a fact, or sent a
compound term as a variable without every fact that defines it, the real facts
may still contradict each other. Keep the declared check in that case.

### Cases

A fact can be a disjunction of comparisons. A case node has three premises:
the disjunction and two proofs of its own conclusion. The first proof may use
the left side as a hypothesis, the second the right side. These hypotheses
stay open like those of [induction](#laws-and-induction). The case node closes
each one in its own proof and nowhere else.

A disjunction of two comparisons can also be a node without premises, such as
`i < n or n <= i`. It is valid if the second comparison holds wherever the first one
fails. Let E and F be their [rows](#rows-and-their-combination). The checker accepts
the node only if E + F + 1 is never negative, which it sees from the coefficients as
it does for R. If both comparisons failed, both rows would be at most minus one, and
so would this sum. That needs no classical step either. With such a node a proof can
treat two ranges of a number by themselves: `a <= a * a` follows from `a <= 0` and
also from `1 <= a`, but from no sum of rows, because 1/2 refutes it.

Search splits only a disjunction that is a fact, never an arbitrary
comparison. When the searches above fail, it takes the first such fact in
scope order. The side of a case then stands in the place of that fact, so a side
that is a disjunction itself can be split next. The left case comes first, and
all cases share one budget. Four rules keep the work small and its order fixed:

- If the proof of a case does not use its side, it already proves the goal and
  needs no case node. After such a left case there is no right one.
- A countermodel of one case satisfies the disjunction as well, so it refutes
  the goal and ends the search.
- If the left case stays open, no proof can follow. The right case is still
  searched, because it may have a countermodel. The search ends if the left case
  met a fact that it could neither split nor evaluate, because this fact stays in
  the right case too.
- A case tries only the combinations that use its side. The others failed before
  the split.

A side that contradicts the facts proves its case for every goal, with a
[node of bounds](#rows-and-their-combination) that does not cite the negated goal.

The host sends each part of a conjunction by itself, and a proof that two
numbers differ as `i < n or n < i`.

### Integers and wide bounds

An integer variable has no least value, so its coefficient in R must be zero.
From `i < n` follows `i < 2 * n` for naturals. For integers -2 and -1 refute
it. A natural that occurs in an integer term keeps its bound `0 <= v`. If the
solver has one sort in a node, the host sends this bound as a fact about an integer.
The range of a signed word is two more facts, such as `-128 <= x` and `x <= 127`.

Read every constant of u64 and i64 exactly, with enough room for weights and
sums. Such a bound still speaks about naturals and not about words. From
`n < 4294967295` follows `n + 1 <= 4294967295`, which the host needs before it
reads a u32 addition `n + 1` as the natural one.

### Products

A product of variables counts as a variable of its own in a row, and it is
natural when all its factors are. A node of bounds multiplies two rows, as the
index into a grid [above](#rows-and-their-combination) shows.

Search multiplies the negated goal and the facts, if their own rows have no
product. It takes these rows in their order. It multiplies each one by the
natural variables that occur in products, in slot order, and then by itself and the
later rows. The negated goal is not multiplied by itself. Each product costs one step,
even if search does not take it:

- First take only a product whose monomials all occur in earlier rows, so that no
  new one arises. If the rows have a solution that is no countermodel, start again.
- Now also take a product that shares a product of two variables with an earlier
  row. This can bring in new ones, so repeat it until no product is new. From
  `a <= b`, `b <= c` and `c <= d` this proves `a * k <= d * k`.

### What the host sends

The solver knows no subtraction of naturals, no division, no mask and no word
addition. The host names the result and sends what the definition of the operation
proves:

| Operation on naturals or unsigned words | Facts | Needed first |
| --- | --- | --- |
| `d := len - at` | `d + at <= len`, `len <= d + at` | `at <= len` |
| `q := n / k`, `r := n % k` with a constant k above zero | `k * q + r <= n`, `n <= k * q + r`, `r < k` | None |
| `r := x & c` | `r <= x`, `r <= c` | None |
| `r := x \| c` | `x <= r`, `c <= r`, `r <= x + c` | None |
| `r := x ^ c` | `r <= x + c` | None |
| `s := x + y` in w bits | `s <= x + y`, `x + y <= s` | `x + y < 2^w` in naturals |
| `d := x - y` in w bits | `d + y <= x`, `x <= d + y` | `y <= x` |
| `p := x * y` in w bits | `p <= x * y`, `x * y <= p` | `x * y < 2^w` in naturals |

Each fact needs checked evidence like any other assumption. If what an operation needs
first has no proof at a place, the host sends its result there as some number of its
type, which is true of every result.

These parts stay with the host as well:

- It keeps each value apart from the later ones of the same place. A name that a write
  can change is another number at each read.
- It decides which facts hold at a point and keeps them valid across
  [mutation](26-destruction.md#evidence-across-mutation).
- It states loop invariants. The solver can prove that a step preserves one
  but never guesses it.
- It gives two subterms one variable only when conversion makes them equal.

## Paths and functions

A typed problem can declare carriers, arrows between them and functions
as variables of an arrow. A function takes one input at a time, so a
function of two inputs returns a function. Proofs are elements of no
carrier and no function takes or returns one.

A path certificate has one node per use of reflexivity, symmetry,
transitivity or congruence. Congruence takes two premises, a path between
two functions and a path between two inputs, and concludes the path
between the two applications. A unary node per argument position would
need the position as a parameter and could not use an equation between
functions. With the binary node replay compares four forms and reads no
position, and each node is one use of path induction in the kernel.

When no derivation exists, the solver may return its classes as a finite
model: a class for each subterm of the facts and the goal. The client
accepts it only if equal functions at equal inputs have equal results,
every fact holds and the goal's sides have different classes. For two
proofs of one path such a model says that these rules identify nothing.
It never says that the proofs differ.

## Laws and induction

A fact can be a law: a path that holds for every value of the variables it
lists. The only use of a law is an instance, which gives each listed
variable one element of its sort. A law binds these variables, and stating
it does not say that their sorts have elements. A goal is never a law. Its
variables already stand for any value.

A carrier can have constructors: functions into it that together reach
each of its elements. The host lists all of them, for example zero and suc
for naturals or every case of a declared sum. The solver takes the list as
part of the problem and cannot check that it is complete. An input of a
constructor is the carrier itself or a sort declared before it. So no
constructor takes a function on its own carrier, and induction needs no
separate check of positivity.

An induction node names one variable of the claim. It has one premise for
each constructor. That premise proves the claim with the constructor,
applied to new variables, in place of the named one. It may use the claim
about each new variable of the same carrier as a hypothesis.

A hypothesis is a node of its own. Replay tracks for each node which
hypotheses stay open and which variables stay free. Induction closes the
hypotheses and the variables of its cases. A [case node](#cases) closes the
hypotheses of its two proofs. Nothing else closes any. The last node must
leave no hypothesis open and no variable free but those of the problem.
These two sets have a reason each:

- An open hypothesis at the end would prove the goal from itself.
- A free variable at the end assumes that its sort has an element. The
  variables of the problem may do that, because a host declares them for
  elements that it has. A variable that a law lists is one of them only if the
  goal, a fact or a constructor uses it outside the laws that list it.

The variables of a case are never variables of the problem. No fact can
mention them, so replay compares them only with the claim and with the
hypotheses that stay open.

The kernel checks such a proof for every carrier that has the listed
constructors and their induction principle. The principle is a parameter of
the statement and no axiom. A host that uses the proof for a type of its own
supplies the principle by induction over that type. An incomplete list of
constructors fails there.

Search for such proofs can be shallow and bounded. A search that stops
without a proof is inconclusive. The classes of a path search are no model
once a law or a constructor is in scope, because neither has been checked
against them.

## Reproducibility

Version theory rules, scheduling and logical step costs. Charge for
rule attempts, including failed attempts, in stable order. Zero steps
allow no solver attempts. Stop before exceeding the budget. Never use
elapsed time or worker arrival order to choose evidence. Cancellation
and resource exhaustion are inconclusive.

Cache by signature, goal, scoped facts, rules, semantics, versions and
budget. Include host transparency and relevant dependency identities
when reusing reconstructed proofs. Replay cached evidence and account
for its logical cost. A warm cache must not bypass a smaller budget.
Parallelize independent goals and publish results in stable goal order.
Keep evidence sharing separate from runtime representation.

## Implementation order

1. Exercise standalone submission, scope rollback and certificate replay
   with natural bounds and a client independent of the Lyren compiler.
2. Reconstruct the same proofs in Lyren and test corrupted evidence at
   the kernel boundary. Compare cold and incremental runs.
3. Expand theory coverage with a checker and negative cases for each
   rule. Measure time, memory and certificate size per theory. Keep
   concrete algorithms replaceable behind the contract.

### Steps of linear arithmetic

Add [linear arithmetic](#linear-arithmetic) in this order. Each step is useful
without the later ones. A step that changes the rules, the order of search or
its costs gets a new version of the signature.

| Step | Adds | Change to the trusted check |
| --- | --- | --- |
| 1, in Tono as version 6 | Differences over any number of facts | None |
| 2, in Tono as version 9 | Bounds of any shape, with a divisor | Reads a divisor |
| 3, in Tono as version 9 | Contradictory facts | Lets a combination conclude falsity, and concludes any goal from falsity |
| 4, in Tono as version 8 | Cases | Lets a hypothesis state a comparison, and closes the hypotheses of a case node |
| 5, in Tono as version 9 | Integers and wide bounds | Reads constants below zero and of more than one word, requires zero for integer variables and computes in a wider range |
| 6, in Tono as version 9 | Products | Multiplies two rows |

One check of Tono serves the steps 2, 3, 5 and 6, the
[node of bounds](#rows-and-their-combination). Replay has it since version 7 of the
signature, and for integers since version 9.

Two limits stay open next to these steps:

- **Kernel.** Accepted replay is no kernel proof. The adapter rebuilds every step for
  naturals, since the kernel adds and multiplies
  [proofs of orders](12-kernel.md#proofs-of-orders). It has no term for integers. Tono
  gives the reasons under
  [what the kernel lacks](../../../tono/kernel.md#what-the-kernel-lacks).
  Such proofs leave the obligation open until that changes.
- **Host.** The next-dialect checker asks the solver about
  [each index](30-execution.md#operation-preconditions) of an array, each divisor, each
  count of a shift and each conversion to a type that does not hold every number of the
  source. Its [prover](../../prove/README.md) sends naturals alone. No kernel checks
  these proofs yet, so it takes one only if a [second replay](../../audit/README.md)
  that shares no code with the solver confirms the certificate. If the two disagree, the
  verdict of the unit is `internal`, which accepts nothing. A range still has a rule of
  its own.

Suite 33 and `lyren build` compile Tono with the
[wide compiler](../../bootstrap/c0/core/README.md#units-with-more-tokens), which
leaves [room for a further theory](../../../tono/README.md#limits).
