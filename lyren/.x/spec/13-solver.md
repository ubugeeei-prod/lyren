# Independent proof solver

[12 · Checking, computation and evidence](12-kernel.md) · [Contents](README.md) · [14 · Numbers and text](14-data.md)

**Accepted design, pre-alpha.** The default elaborator may call the full
in-house solver for omitted proof arguments. The first implementation can
support a smaller set of theories. These are internal milestones.
[Acceptance cases](../../../tests/elaboration/solver.jsonl) track the full contract. See [solver tests](../../../tests/solver/) for executable coverage.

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
variable one element of its sort. A goal is never a law. Its variables
already stand for any value.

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
hypotheses stay open and which certificate variables stay free. Induction
closes the hypotheses and the variables of its cases and nothing else
does. The last node must leave neither. These two sets have a reason each:

- An open hypothesis at the end would prove the goal from itself.
- A free variable at the end would assume that its sort has an element.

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
