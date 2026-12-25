# Tono

**Pre-alpha.** A standalone, proof-producing solver for the
[solver contract](../lyren/.x/spec/13-solver.md). It imports no Lyren syntax,
compiler, kernel or backend and needs no external solver, process,
network, libc or global allocator. Two small modules of the standard library,
[cmp](../lyren/std/cmp/README.md) and
[num.bits](../lyren/std/num/README.md#bits-of-a-word), are all that it takes
from outside. Every word of state lives in regions the caller owns: an arena of
at least 156,032 bytes, the command stream and the output region. Exhaustion is
reported as a failure code. The library itself never allocates.

Tono is four packages. What decides about a proof is [replay](replay/.config.lyr), and
its configuration shows that it does not depend on a search.

**[problem](problem/.config.lyr)** says what a goal means. Both others read it.

| File | Responsibility |
| --- | --- |
| [words.lyr](problem/words.lyr) | Little-endian words, exact signed arithmetic, arena layout |
| [terms.lyr](problem/terms.lyr) | Signature, sorts, typed term graph, facts, scopes |
| [forms.lyr](problem/forms.lyr) | Prefix forms, laws and constructors |
| [linear.lyr](problem/linear.lyr) | Natural rows, evaluation and the variables of a term |
| [numbers.lyr](problem/numbers.lyr) | Exact integers below 2^240 and their divisions |
| [bounds.lyr](problem/bounds.lyr) | Comparisons as rows of such numbers, replay of rule 2 and of the [rules 11 and 13](bounds.md) |

**[replay](replay/.config.lyr)** decides whether a certificate is a proof.

| File | Responsibility |
| --- | --- |
| [rules.lyr](replay/rules.lyr) | Certificate rules with variables: laws, hypotheses, induction |
| [replay.lyr](replay/replay.lyr) | Independent certificate replay |

**[search](search/.config.lyr)** looks for a proof or a countermodel.

| File | Responsibility |
| --- | --- |
| [certificates.lyr](search/certificates.lyr) | Key of a goal with its facts, and the writer of certificates |
| [search.lyr](search/search.lyr) | Candidates of at most two facts, budgets and the truth of a goal at an assignment |
| [models.lyr](search/models.lyr) | A goal as a polynomial in the variable that changes |
| [countermodels.lyr](search/countermodels.lyr) | The assignments that a search for a countermodel tries |
| [wrapping.lyr](search/wrapping.lyr) | Eight-bit words, whose sums and products wrap |
| [differences.lyr](search/differences.lyr) | Chains of any number of natural facts |
| [pivots.lyr](search/pivots.lyr) | The simplex method on rows of exact integers |
| [simplex.lyr](search/simplex.lyr) | Bounds with division, contradictory facts and products |
| [cases.lyr](search/cases.lyr) | Proofs by cases on a disjunction among the facts |
| [paths.lyr](search/paths.lyr) | Points, congruence closure and the proofs of paths |
| [logic.lyr](search/logic.lyr) | Constructive propositions and Kripke countermodels |

**[tono](.config.lyr)** itself chooses a search and speaks with a client.

| File | Responsibility |
| --- | --- |
| [solve.lyr](solve.lyr) | Laws, induction, goal dispatch and the result cache |
| [session.lyr](session.lyr) | Session wire format |
| [main.lyr](main.lyr) | Batch process interface |

Each file is a module. Its imports at the top name what it takes from other
files. A name does not repeat its module, so a caller writes `terms.kind` and
`words.fail`. Each file reads only files above it, in its own table or an earlier
one. forms.lyr checks path forms with the other term kinds, without reaching path
search, and solve.lyr follows every search that it chooses between.

Replay shares only the problem interpretation with search: typed forms,
rows and evaluation. Search re-checks each proof with replay before it
reports it, and a client should replay it again in its own session. That does not
help against a mistake in the shared code. So the next-dialect checker takes a proof
only if a [second replay](../lyren/audit/README.md) confirms it. That one was written
from this page alone and has its own numbers, reader and table of terms. A change to the
[certificates](#certificates) or to the rules has to change it, too.

## Build

On Apple silicon, join the library and the process entry, then compile, lower
and link them. The unit is too large for the plain C0, so use the
[wide compiler](../lyren/bootstrap/c0/core/README.md#units-with-more-tokens). M
names the directory that holds it as `c0_wide`, next to the native lowerer.

```sh
bash .x/join.sh tono/main.lyr > .work/solver.lyr
"$M/c0_wide" < .work/solver.lyr > .work/solver.b0
"$M/lower" < .work/solver.b0 > .work/solver.o
/usr/bin/ld -arch arm64 -platform_version macos 13.0 13.0 \
    -syslibroot "$(/usr/bin/xcrun --sdk macosx --show-sdk-path)" \
    -lSystem -o .work/solver .work/solver.o
```

On Linux x86-64 the [native replay](../tests/compiler/solver/) builds the same
unit and drives it through the [second client](../tests/solver/). It also builds
the three programs in [tests](tests/), which check names that the package keeps to
itself.

## Package

Each package declares its files as libraries, and [tono](.config.lyr) main.lyr as the
binary `solver`. A library lists only the libraries of Tono it reads that none of its
other dependencies reach, so certificates lists replay alone. Those dependencies and
theirs hold every file that the library reads, so each library compiles with them
alone. A library of std stands in the list of each one that imports it. In a workspace
with the members `tono` and `std`, `lyr build //tono:solver` writes the image that the
recipe above lowers. On Linux `--profile release` makes the fastest solver,
[with Coda](../coda/arch/x64/README.md#measurements). `lyr build //tono:session` writes
a B0 library whose header names `run_session` and `run_words`. The
[prover](../lyren/prove/README.md) of the checker for the full dialect is such a client.

Another package reaches Tono only through `run_session` and `run_words` in session.lyr
and `word_at` and `set_word` in words.lyr, the four functions marked
`{public}`. It needs direct dependencies on the library `session` of `tono` and on
`words` of `tono/problem`. Any other name of the library, such as
`open_arena`, fails that package's build with E26.

## Calling Tono from a checker

A checker sends one obligation as one session, reads the answer and
replays it in a second session. [Goals of a program](goals.md) lists what gets an
answer and how long it takes. The checker needs the public functions and no
other knowledge of the solver:

| Function | Use |
| --- | --- |
| `set_word region i n` | Write command word i |
| `run_session arena input output` | Run the commands, return the number of output words or 0 when the output region is too small |
| `run_words arena input output n` | The same for the first n words of `input`, so that one region serves many sessions |
| `word_at region i` | Read output word i |

`arena` has at least 156,032 bytes, and more room keeps more proofs in the
cache. `input` holds exactly the command words. `output` takes at most
2,052 words per solve, 2 per replay and 3 at the end. The regions must not
overlap. Their old contents do not matter, and nothing is kept between
calls. Input that is malformed in any way gives a failure code. Only a
host that calls `run_session` below more than about 40 frames of its own
can exhaust the frames of the runtime.

1. **Translate.** Send the [signature](#signature-1-version-1), then each
   type the obligation needs as a sort, then a variable for every name and
   for every subterm that the theory does not read, such as a call in a
   bound. Two subterms may share a variable only if the checker's own
   conversion says they are equal. Then send the terms, one `assume` per
   local proof with a stable identity, and the goal last. Leave out a fact
   the theory cannot state. That can lose a proof but never prove more.
   An equation that holds for all values is a [law](#laws-and-constructors).
   Declare a type's constructors only when they are all of them: Tono
   cannot check this, and a missing one would prove too much.
2. **Solve** with command 11 and read the record.

   | Status | Meaning for the obligation |
   | --- | --- |
   | 1 | Proved, if step 3 succeeds. Word 2 of the record is the length of the certificate, which starts at word 4. |
   | 2, 4, 5 | Open. The payload is a candidate countermodel to show, never a proof of the negation. |
   | 3 | Open. Reason 1 means that the budget ran out, so a larger one may answer. |

3. **Replay.** Open a new session with the same words up to the facts,
   then send command 12 with the goal, the length and the certificate.
   Accept only the output 12, 0 for this command. Rebuild the proof term
   from the nodes in order: every node names earlier premises, and node
   conclusions use slots, which are the variables in declaration order.
   Slots 16 to 31 are the variables of induction cases. Rule 8 becomes a
   law applied to elements, rule 9 a bound hypothesis and rule 10 the
   eliminator of the carrier. Rule 11 needs lemmas about sums and products of
   naturals or integers and that a comparison holds or fails. Rule 13 needs the
   same. Rule 12 eliminates a disjunction, whose two sides are the hypotheses of its
   proofs.
   The kernel must then check the term against the original goal.
4. **Undo.** Between obligations of one scope the checker can keep a
   session's words and append to them. Commands 9 and 10 bracket the facts
   of an inner scope.

For `i + 1 < n` with the goal `i < n` the first session is

| Words | Command | Term |
| --- | --- | --- |
| 1, 1, 1 | signature 1 version 1 | |
| 2, 1 | variable i | 0 |
| 2, 1 | variable n | 1 |
| 3, 1, 1 | constant 1 | 2 |
| 4, 1, 0, 2 | i + 1 | 3 |
| 6, 3, 1 | i + 1 < n | 4 |
| 8, 7, 4 | assume it with identity 7 | |
| 6, 0, 1 | i < n | 5 |
| 11, 5, 14, 4096, 0 | solve with rules 1 to 3 and 4,096 steps | |

and it answers 11, 1 with a certificate of two nodes, which cite fact 7
and combine it with weight one.

## Batch process

Standard input holds frames. Each frame is a word count followed by that
many command words. Each frame runs as a fresh session and writes its
output words, whose first word is their own count. A truncated frame or
one above 16,384 words traps.

## Session wire format

All values are little-endian u32 words. Terms are numbered from zero in
declaration order and may only refer to earlier terms, so every graph is
acyclic.

| Opcode | Command | Operands |
| --- | --- | --- |
| 1 | signature | id, version |
| 2 | variable | sort |
| 3 | constant | sort, value |
| 4, 5 | add, multiply | sort, left term, right term |
| 6, 7 | less, at most | left term, right term |
| 8 | assume | stable identity, proposition term |
| 9, 10 | push, pop | none |
| 11 | solve | goal, rules, budget, completion order |
| 12 | replay | goal, length, certificate words |
| 13 | connective | kind, left term, right term |
| 14 | element | path term the proof inhabits |
| 15 | apply | function term, input term |
| 16 | sort | domain and codomain, or two zeros |
| 17 | law | variable term, path or law term |
| 18 | constructor | variable term |

Output word 0 holds the number of output words. A solve appends 11,
status, detail, cost and a payload. Status 1 is a proof whose detail is
the certificate length. Status 2 is a candidate countermodel: the number
of slots, then each slot with its value. A value has one word, and from version 9
on two, the low one first, with an integer in two's complement. Status 4 is a
Kripke countermodel: the frame, the number of slots, then slot and world-set pairs.
Status 5 is a [model of paths](#paths). Status 3
is unknown with reason 1 budget, 2 unsupported, 3 no derivation within
the bounded search, 4 capacity, 5 a certificate that failed its own
replay, 6 no countermodel in a theory that proves nothing yet or
7 a conversion goal, which only the host decides. A replay appends 12
and its verdict. A rejected command appends 13, a failure code and its
index, then the session stops. A complete stream ends with 14 and the
command count.

Command failures: 1 malformed, 2 ill-typed or unknown term, 4 capacity,
5 unsupported or repeated signature, 6 duplicate stable identity in
scope, 7 pop without push.

## Signature 1 version 1

Sort 1 holds exact naturals below 2^28. Sort 2 holds eight-bit words with
wrapping addition and multiplication. Sort 3 holds propositions. A
comparison takes two operands of one numeric sort. The theory follows
the sort of the compared terms, so a natural bound never applies to
wrapping addition.

The rule mask has bit 2^r for rule r. Rule 1 cites an assumption, rule 2
is a natural linear combination and rule 3 checks every eight-bit
assignment. Mask 14 permits all three. Mask 0 disables search.

Version 2 adds propositional atoms, which are variables of sort 3, and
command 13 with kind 9 falsity, 10 not, 11 and, 12 or or 13 implies.
Their operands are propositions; falsity ignores them and not reads only
the left term.

Version 3 adds abstract elements, which are variables of sort 4, and
proofs of sort 5 declared by command 14 with the path they inhabit.
Command 13 kind 14 states `path a b` and kind 15 the conversion
judgement; both take two elements of one sort, and two proofs must
inhabit structurally equal paths. Rules 4 to 7 are reflexivity, symmetry,
transitivity and congruence of paths. A path proof needs rule 1 and all
four, mask 242. With another mask search still closes the facts but
answers 3 with reason 3 instead of a proof. Version 5 adds rules 8 to 10:
an instance of a law, a hypothesis and induction. Bit 256 lets search use
laws and bits 512 and 1,024 let it use induction, so mask 2,046 permits
every rule.

Version 6 adds no command, sort or rule. With it a natural goal is also
searched by [differences](#differences), if the mask permits rules 1 and 2.
Versions 1 to 5 keep their answers and costs, so a host moves to version 6
when it is ready for other costs.

Version 7 takes natural constants up to 4,294,967,295. A larger number is a
product or a sum of them, and wide [numbers](bounds.md#numbers) hold its value.
The version also adds [rule 11](bounds.md#rule-11) with bit 2,048 of the
mask, so mask 4,094 permits every rule. Versions 7 and 8 only replay such a
certificate. Their search does not find one and reads no constant of 2^28 or more.

Version 8 adds rule 12 with bit 4,096, so mask 8,190 permits every rule. A fact
of a natural goal can then be a disjunction of comparisons, which search
[splits](#cases) if the mask permits rules 1, 2, 9 and 12, mask 4,614. In
earlier versions search makes no use of such a fact.

Version 9 adds sort 7, exact [integers](bounds.md#naturals-and-integers). With it
search finds [bounds](#bounds) of rule 11, if the mask permits rules 1 and 11, mask
2,050, reads every constant and gives the values of a countermodel two words. The
version also adds [rule 13](bounds.md#rule-13) with bit 8,192, so mask 16,382 permits
every rule. A new host should send this version. It can still change until one does.

## Sorts and functions

Version 4 adds declared sorts and application. Command 16 declares sort
16, 17 and so on: a carrier from two zeros, or an arrow from an element
sort to an element sort. Sort 4 and every declared sort are element sorts,
and command 2 declares a variable of any of them. An arrow whose codomain
is an arrow takes several inputs. Command 15 applies a function to one
input of its domain and gives a term of the codomain. Two sorts are equal
only when they are the same declaration. A host declares an arrow once
and reuses its number.

`path f g` between two functions is a proposition like any other path.
Popping a scope also removes the sorts declared since the push.

## Laws and constructors

Version 5 adds laws and constructors. Command 17 puts a variable in front
of a path between elements, or in front of another law, and gives a term
that only `assume` accepts. The law `∀ (m : nat) -> f (suc m) = suc (f m)`
is the path, then command 17 with m. A law lists a variable once. The
variable is an ordinary one of the session, and its other uses mean what
they meant before. The law alone gives it no value, because its sort may be
empty. So a proof can take it for an element only if the goal, a fact or a
constructor uses it outside the laws that list it.

Command 18 declares a variable as the next constructor of the carrier that
its sort leads to. Each input of a constructor is the carrier or a sort
declared before it. Declare every constructor before the first goal that
needs induction: a proof has one case for each constructor in scope.
Popping a scope removes the constructors declared since the push.

[solve.lyr](solve.lyr) searches in this order:

1. It closes the path facts as [paths](#paths) describes.
2. Then it tries each law, in scope order, on each application among the
   points. The law's left side is a pattern. A match joins the instance's
   two sides, and new subterms become new points. If a round joined
   anything, search closes the points again and starts another round.
3. If no more follows, or a table is full, it tries induction on each
   variable of the goal, in slot order. Each case starts again from the
   facts. The claim about each input of the same carrier is a hypothesis,
   so step 2 runs in every case too.

Closing costs what it costs without laws. Each attempt of a law at a point
costs one step, whether it matches or not, and so does each case of an
induction. All of them share the one budget.

This search is shallow on purpose:

- An induction never starts another induction inside a case. `m + n = n + m`
  from the two equations of `+` alone stays unknown. With `0 + n = n` and
  `suc m + n = suc (m + n)` as further laws it is proved, and each of these
  two laws is proved from the equations. A host proves lemmas first and
  sends them as laws.
- A law is used from left to right. Its left side must be an application of
  at most 16 levels that mentions every variable of the law.
- One attempt compares at most 256 applications, and one search uses at
  most 64 instances and hypotheses.

A goal without a derivation answers 3 with reason 3, 4 or 1 and claims no
model, because nothing has checked the classes against the laws and the
constructors.

| Goal, from the two equations of `+` | Cost | Nodes |
| --- | --- | --- |
| `0 + n = n` | 47 | 9 |
| `suc m + n = suc (m + n)` | 92 | 17 |
| `m + n = n + m`, with both goals above as laws | 108 | 17 |
| `(m + n) + k = m + (n + k)` | 185 | 22 |

## Paths

A path goal goes to [paths.lyr](search/paths.lyr), which closes the path facts
under congruence. Its points are the distinct subterms of the goal and
the facts, at most 126 of them, numbered in reading order. Search first
joins the sides of each fact in scope order. Then it visits the points in
order and joins each application with the earliest one before it that has
an equal function and an equal input, until a whole pass joins nothing.
Each fact and each visited application costs one step, and search stops
once the sides of the goal are joined.

Every join is a link in a tree with its fact or with congruence as its
reason. The certificate walks the tree from one side of the goal to the
other and proves the links of a congruence the same way. It proves a walk
of n links in two halves, so its nodes nest as deep as the logarithm of n
and not as deep as n. A path is proved once per certificate. Nothing else
holds: no rule identifies two proofs of the same path, so `path p q` for
two proofs of `path x y` stays underivable, and no path becomes a
conversion. A conversion goal is refused with reason 7 without any search.

A closed search without a proof returns status 5, its classes as a model.
The payload is the number of points, then four words per point: 1, the
slot, 0 and the class of a variable, or 5, the number of the function's
point, the number of the input's point and the class of an application.
A client reads the value of an application off any point whose parts have
the same classes. If a fact in scope is not a path, search claims no model
and answers 3 with reason 3.

## Constructive propositions

A goal that is not a comparison goes to [logic.lyr](search/logic.lyr). Truth
tables are never used, because they accept `not (not p)` as proof of p.
Instead the theory searches Kripke models: frame 0 has one world, frame 1
a chain of two, frame 2 a chain of three and frame 3 a root below two
incomparable worlds. Each atom holds on an upward-closed set of worlds.
A model whose root forces every fact but not the goal shows that no
intuitionistic derivation exists. Each candidate model costs one step;
sets that are not upward closed are skipped free. The theory does not
prove anything yet, so exhausting the frames gives reason 6 rather than
an open verdict.

## Search

Each attempt costs one step, including a failed one, and attempts have a
stable order. A budget of zero allows no attempt. For a natural goal,
candidate 0 uses no premise and candidate j + 1 uses fact j. Each proves
the goal row E from premise row P with the least multiplier w >= 1 such
that E - wP has no negative entry. Natural variables are nonnegative, so
P >= 0 implies E >= 0. After the single facts, each pair of facts j < k
is one candidate, in the order (0, 1), (0, 2), ..., (1, 2). Its first
multiplier runs from 1 to 8 and its second is the least that leaves
E - w1 P1 - w2 P2 without a negative entry. With n facts a natural goal
has n + 1 + n (n - 1) / 2 candidates, so from `i < j` and `j <= n` the
proof of `i < n` costs four steps. A pair that leaves some entry negative for
all multipliers is refused before any of them is tried, at the same cost.

The completion order only changes the order in which allowed attempts
are evaluated. Order 1 evaluates them last first. Both report the
earliest success in stable order and charge every attempt up to it.

### Differences

Under version 6 a natural goal that no candidate proves goes to
[differences.lyr](search/differences.lyr), the first step of the planned
[linear arithmetic](../lyren/.x/spec/13-solver.md#search). It serves a goal
whose row has at most one coefficient 1, at most one -1 and no other, such as
`i + 2 < n`, and reads the facts of that shape. Each fact bounds one variable
by another one or by a constant. Search follows these bounds from the left side
of the goal and proves it as soon as the right side is close enough. A visit of
one fact, or of `0 <= v` for one variable, costs one step.

| Goal | Facts | Cost | Nodes |
| --- | --- | --- | --- |
| `i < n` | `i < j`, `j <= k`, `k <= n` | 10 | 5 |
| `a <= p` | 15 facts from `a <= b` to `o <= p` | 136 | 29 |

If the goal does not follow, the search repeats its passes with the negated
goal. They end with values for every variable, which refute the goal unless a
fact of another shape fails or a value reaches 2^28. Then the search for
[bounds](#bounds) goes on, or before version 9 the assignments below.
Contradictory facts have no countermodel. Before version 9 search stops there with
reason 3, because no rule of these versions proves every goal from them.

### Bounds

Under version 9 a natural goal that neither the candidates nor the chains prove
goes to the [search for bounds](bounds.md#search), and so does every goal about
integers. This search divides, proves goals from contradictory facts and multiplies
facts. The goal and the facts can have any shape and any constant.

### Cases

From version 8 on a natural goal that is still open goes to
[cases.lyr](search/cases.lyr), step 4 of the linear arithmetic. From version 9 on a goal
about integers does too. The first fact that is a disjunction of comparisons of the
same sort is replaced by its left side and the goal is searched again, then the same
with its right side. A case costs one step for the new side alone, one for each pair
of it with another fact, and then the steps of the differences and of the bounds.
With these a side that contradicts the facts proves its case. The
[contract](../lyren/.x/spec/13-solver.md#cases) says when the right case is left out
and which answer counts.

| Goal | Facts | Cost | Nodes |
| --- | --- | --- | --- |
| `m < n` | `m <= a or m <= b`, `a < n`, `b < n` | 27 | 8 |
| `i < n` | `i < n or n < i`, `i <= n` | 18 | 7 |

A search assumes at most 64 sides at the same time. A case that needs more stays
open with reason 4, and the search goes on with the next case. The certificate is a
tighter limit for most proofs. The side of a disjunction can be a disjunction again.
A case without a proof and without a further disjunction goes on to the assignments
below. The first countermodel is the answer. Without one it is the reason of the last
case that stayed open.

A fact with any other part than such comparisons, such as `x < 3 or p` with an atom p,
is not split and stays in every case. So the first case that has no proof and no other
disjunction ends the search with reason 2.

### Assignments

Without a proof, search first tries values that refute most false
goals: 0, 1, the last value of the range and each constant of the goal and
the facts with its two neighbours. It takes at most 16 values, and for
several variables only as many as give at most 256 assignments. Each
assignment costs one step, so a later answer costs at most 256 steps more
than it would without this pass. For integers -1 and the last value below zero
come next to the first three.

Then natural search assigns each variable from 0 up to the largest constant plus
one, in stable order. From version 9 on it stops after at most 256 assignments,
because the search for bounds has tried better values before. Half of the values of
an integer are below zero. That enumeration can only find a countermodel. A goal about
at most two eight-bit variables has 256 or 65,536 assignments, and each one costs a
step. If the budget covers them all, search writes the rule 3 certificate at once,
because its replay tries every assignment anyway. Only when the replay refuses it does
search go through the assignments itself, to name the first one that refutes the goal.
Neither verdict ever proves a negation.

Both go through the assignments in sweeps of 256, in which one variable takes all of
its values. A term is a polynomial in that variable. If its degree is at most two, its
second difference is the same everywhere, also modulo 256. So
[linear.lyr](problem/linear.lyr) evaluates the term for the first three values, and each
further one takes two sums. Mostly one side of a comparison is constant and the other
one takes each value once. Then the values that fail are a run, which goes at once. A
term of a higher degree is evaluated for each value.

From version 9 on, the goals about naturals and integers profit in the same way. Most
assignments change only the first variable x. So [models.lyr](search/models.lyr) turns the goal
into a row of [bounds](bounds.md), which is a + b * x + c * x * x with a, b and c from
the other variables. A goal with terms of a higher degree, or with numbers that may have
no room, is evaluated at each assignment.

### Cached proofs

A proof is cached under its rules, goal form and every fact in scope with
its stable identity. A hit replays the stored certificate and charges its
stored cost. A smaller budget searches afresh and stops exactly where a
cold search stops. Popping a scope truncates variables, terms, facts and
cached results made since the push.

## Certificates

A certificate holds version 1, the signature id and version, the node
count and the nodes. Each node lists its rule, premise count, premise
indices, parameter count, parameters, conclusion length and conclusion.
Conclusions are prefix forms with variable slots. Premises must refer to
earlier nodes. The last node must conclude the goal.

| Rule | Parameters | Replay check |
| --- | --- | --- |
| 1 assumption | stable identity | A fact in scope has that identity and the same form |
| 2 natural linear | one multiplier per premise | Conclusion row minus weighted premise rows has no negative entry |
| 3 eight-bit cases | none | Every assignment that satisfies the premises satisfies the conclusion |
| 4 path reflexivity | none | Both sides of the concluded path are the same element |
| 5 path symmetry | none | The conclusion swaps the sides of its one premise |
| 6 path transitivity | none | The right side of the first premise is the left of the second |
| 7 path congruence | none | Both sides are applications, the first premise joins their functions and the second their inputs |
| 8 instance | none | The conclusion is the path of the law in the premise with one form for each listed variable |
| 9 hypothesis | none | The conclusion is a path, or from version 8 on a comparison or a disjunction. It stays open |
| 10 induction | slot of the variable, then a slot for each input of each constructor | Each premise proves the case of one constructor, in the order of their declaration |
| 11 [bounds](bounds.md#rule-11) | terms of four words | -1 minus the sum of the terms is never negative |
| 12 cases | none | The first premise is a disjunction, and the second and the third have the same conclusion as the node |
| 13 [one of two](bounds.md#rule-13) | none | The conclusion is a disjunction of two comparisons, and the second one holds wherever the first one fails |

Rules 8 to 10 need version 5, rule 11 needs version 7, rule 12 version 8 and rule 13
version 9.
Rule 12 closes the hypothesis with the form of the left side in the second
premise only and the one of the right side in the third only. Every other
hypothesis stays open and every variable stays free, also those of the
disjunction. Slots 16 to 31 are variables of the certificate. The first use of
such a slot fixes its sort. In rule 10 the inputs of a case are such variables.
They are distinct, and neither the conclusion nor a hypothesis that stays open
may use them. An instance needs a form for every listed variable, so a law that
lists a variable without using it has none.

Replay verdicts: 0 valid, 1 malformed, 2 premise not earlier, 3 unknown
rule, 4 foreign assumption, 5 failed rule check, 6 other goal,
7 other signature and 8 an open hypothesis or a free variable that the problem
does not have. An invalid certificate never falls back to search.

### Table of nodes

Replay keeps a row for each node: the place of its conclusion, the hypotheses
that it leaves open and the variables that it leaves free. The rows of earlier
replays are still there. So replay trusts no count, index or slot of a
certificate. It compares each one with the present certificate and session
before a rule reads with it. Rule 8 once cited a premise without counting its
premises, and a node of an earlier certificate served as its law.

These checks come before every rule:

- The certificate has version 1, names the signature and the version of the
  session and holds 1 to 64 nodes. None of its variables has a sort yet.
- A node has at most 64 premises, and all its lists end inside the certificate.
- The conclusion is a typed proposition or a law and fills the length that the
  node states.
- Every premise is an earlier node.
- The row of the node is empty.

A rule adds its own:

| Rule | Premises | Parameters | What else |
| --- | --- | --- | --- |
| 1 | None | One | The identity is searched among the facts in scope. The conclusion is that fact, word by word |
| 2 | Compare naturals | One for each premise | The conclusion compares naturals |
| 3 | Compare words of eight bits | None | The conclusion compares such words too. Two variables at most |
| 4 to 7 | None for 4, one for 5 and two for 6 and 7. All are paths | None | The conclusion is a path |
| 8 | One, which is a law | None | No variable has a form yet. In the end each listed one has a form of its sort |
| 9 | None | None | The conclusion is a path, from version 8 on also a comparison or a disjunction. The node leaves itself open |
| 10 | One for each constructor that the session has for the carrier, and at least one | The slot of the variable, one slot for each input of each constructor and no more | The inputs of a case are variables of the certificate that the claim does not use, each a different one. An open hypothesis states the claim about an input, or it mentions no input and stays open. The variable of the induction stays free, because its carrier may be empty |
| 11 | Compare naturals, or integers from version 9 on | Four words for each term | Version 7. The conclusion compares terms of the same sort. A factor is a slot or one of the listed premises, and for integers no slot. A slot that no form uses stands for any natural |
| 12 | Three: a disjunction and two that state the goal of the node | None | Version 8. The hypothesis of a side closes only in the proof of its own case |
| 13 | None | None | Version 9. The conclusion is a disjunction whose two sides compare naturals or both integers |

At the end the last node states the goal, word by word. It leaves no hypothesis
open, and it leaves only [variables of the problem](#laws-and-constructors) free.
Leave out one of these checks, and a [session](../tests/solver/README.md#wire-checks)
or a [changed certificate](../tests/solver/README.md#changed-certificates) of the
tests ends with another verdict. A few further checks only keep an address inside
the arena or end early. Without them a later check gives the same verdict.

## Lyren kernel

The [kernel adapter](../lyren/compiler/dependent/solver/solver.lyr) reads the same
frames and rebuilds a certificate as a term, which the kernel checks against the
original goal. It accepts fewer certificates than replay does.
[Tono and the Lyren kernel](kernel.md) explains its answers, induction and
[what the kernel lacks](kernel.md#what-the-kernel-lacks). It takes no verdict of a
replay, so it needs no [second one](../lyren/audit/README.md).

## Limits

The arena holds 16 variable slots, 256 terms, 64 facts, 16 scopes and 64
certificate nodes. The cache key with the goal and every fact in scope fits in
1,536 words. A combination of more than two facts needs version 6. The first
multiplier of a pair stays below 9. In the worst case 64 facts and 16 variables
take 2,081 steps for the candidates, 1,360 for the differences and 1,377 for their
countermodel, so a proof by differences fits in 4,096 steps. A search for bounds
has at most 96 rows and 32 columns, one for the constant, each variable and each
product of two. Rows and products beyond that are left out. A countermodel has
values below 2^64, or from -2^63 to 2^63 - 1.

[main.lyr](main.lyr) asks for 6 MiB, which gives the process 30 billion fuel units
for all of its frames. The costliest of 1,904 random problems with up to 60 facts
took 6.4 of them within 4,096 steps, about 0.16 s. Within 16,384 steps the
costliest of 947 took 19.6. A process that runs out of them exits with 1 and does not
answer the frame. A goal with 60 levels of products and constants of 32 bits takes
about 10 million units for each assignment, so with two disjunctions of 32 sides it
can use up a process within 4,096 steps. The eight-bit enumeration stops at two
variables, which take 0.02 to 0.3 billion, or 1.2 with a product of three.

Propositions have countermodels of at most three worlds and no proofs. Functions
take and return elements, not naturals, words or proofs, so a path and a
comparison share no term. A term has at most 64 levels, and a certificate form
with more is malformed. A session has 16 constructors and a certificate 16
variables of its own. Tono takes every
[step](../lyren/.x/spec/13-solver.md#steps-of-linear-arithmetic) of the contract's
linear arithmetic. Fractions, words that wrap at more than eight bits and products of
three variables are not implemented. The
[kernel adapter](kernel.md#what-the-kernel-lacks) rebuilds fewer certificates
than replay accepts.

The solver is about 260 KB of source with 45,900 tokens. The wide compiler
reads 1,310,719 bytes and 327,678 tokens, so a further theory fits in the same
unit. [lyr build](../lyren/build/README.md#limits-of-a-target) has the same
limits. The image of the solver has about 49,700 instructions, of which there
may be 455,000, and 65,536 for WebAssembly and LLVM.
