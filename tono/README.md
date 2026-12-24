# Tono

**Pre-alpha.** A standalone, proof-producing solver for the
[solver contract](../lyren/.x/spec/13-solver.md). It imports no Lyren syntax,
compiler, kernel or backend and needs no external solver, process,
network, libc or global allocator. Every word of state lives in regions
the caller owns: an arena of at least 46,808 bytes, the command stream
and the output region. Exhaustion is reported as a failure code. The
library itself never allocates.

| File | Responsibility |
| --- | --- |
| [words.lyr](words.lyr) | Little-endian words, exact signed arithmetic, arena layout |
| [terms.lyr](terms.lyr) | Signature, sorts, typed term graph, facts, scopes |
| [forms.lyr](forms.lyr) | Prefix forms, laws and constructors |
| [linear.lyr](linear.lyr) | Natural rows, evaluation and variable masks |
| [numbers.lyr](numbers.lyr) | Exact integers below 2^176 and exact division |
| [bounds.lyr](bounds.lyr) | Comparisons as rows of such numbers, replay of rules 2 and 11 |
| [replay_rules.lyr](replay_rules.lyr) | Certificate rules with variables: laws, hypotheses, induction |
| [replay.lyr](replay.lyr) | Independent certificate replay |
| [search.lyr](search.lyr) | Candidates of at most two facts, budgets and countermodels |
| [differences.lyr](differences.lyr) | Chains of any number of natural facts |
| [paths.lyr](paths.lyr) | Points, congruence closure and the proofs of paths |
| [logic.lyr](logic.lyr) | Constructive propositions and Kripke countermodels |
| [solve.lyr](solve.lyr) | Laws, induction, goal dispatch and the result cache |
| [session.lyr](session.lyr) | Session wire format |
| [main.lyr](main.lyr) | Batch process interface |

Each file reads only the files above it, so every prefix of the table
compiles on its own. forms.lyr checks path forms with the other term
kinds, without reaching path search, and solve.lyr follows every search
that it chooses between.

Replay shares only the problem interpretation with search: typed forms,
rows and evaluation. Search re-checks each proof with replay before it
reports it, and a client should replay it again in its own session.

## Build

On Apple silicon, join the library and the process entry, then compile,
lower and link as for any C0 unit. M names the directory holding the
native compiler and lowerer. The joined source is near C0's former 81,919-byte
limit, so it first passes through `.work/trim`, built the same way from
[bind_input.lyr](../lyren/build/native/bind_input.lyr), which drops
indentation and whole-line comments.

```sh
cat tono/{words,terms,forms,linear,numbers,bounds,replay_rules,replay}.lyr \
  tono/{search,differences,paths,logic,solve,session,main}.lyr > .work/joined.lyr
.work/trim < .work/joined.lyr > .work/solver.lyr
"$M/compiler" < .work/solver.lyr > .work/solver.b0
"$M/lower" < .work/solver.b0 > .work/solver.o
/usr/bin/ld -arch arm64 -platform_version macos 13.0 13.0 \
    -syslibroot "$(/usr/bin/xcrun --sdk macosx --show-sdk-path)" \
    -lSystem -o .work/solver .work/solver.o
```

On Linux x86-64 the [native replay](../tests/compiler/solver/) builds the
same unit with the seed and drives it through the
[second client](../tests/solver/).

## Package

[.config.lyr](.config.lyr) declares each file of the table as a library
and main.lyr as the binary `solver`. A library lists only the libraries
it reads that none of its other dependencies reach, so search lists
replay alone. Those dependencies and theirs hold every file that the
library reads, so each library compiles with them alone. In a
workspace with the member `tono`, `lyren build //tono:solver` writes the
image that the recipe above lowers. `lyren build //tono:session` is meant to
write a B0 library whose header names `run_session`, but it fails with E1: the
library has more than the 122,879 source bytes that the driver allows here. The
repository root does not list the member yet, so build Tono here with the
recipe.

Another package reaches Tono only through `run_session` in session.lyr
and `word_at` and `set_word` in words.lyr, the three functions marked
`{public}`. It needs direct dependencies on `imported ("tono", "session")`
and `imported ("tono", "words")`. Any other name of the library, such as
`open_arena`, fails that package's build with E26.

## Calling Tono from a checker

A checker sends one obligation as one session, reads the answer and
replays it in a second session. It needs the three public functions and
no other knowledge of the solver:

| Function | Use |
| --- | --- |
| `set_word region i n` | Write command word i |
| `run_session arena input output` | Run the commands, return the number of output words or 0 when the output region is too small |
| `word_at region i` | Read output word i |

`arena` has at least 46,808 bytes, and more room keeps more proofs in the
cache. `input` holds exactly the command words. `output` takes at most
2,052 words per solve, 2 per replay and 3 at the end. The regions must not
overlap. Their old contents do not matter, and nothing is kept between
calls. Input that is malformed in any way gives a failure code. Only a
host that calls `run_session` below more than about 100 frames of its own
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
   naturals and that a comparison holds or fails.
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
of slots, then slot and value pairs. Status 4 is a Kripke countermodel:
the frame, the number of slots, then slot and world-set pairs. Status 5
is a [model of paths](#paths). Status 3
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
product or a sum of them, and [numbers](#numbers) of 176 bits hold its value.
The version also adds [rule 11](#bounds-with-products) with bit 2,048 of the
mask, so mask 4,094 permits every rule. A host can send such a certificate, but
search does not find one yet and reads no constant of 2^28 or more.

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
they meant before.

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

A path goal goes to [paths.lyr](paths.lyr), which closes the path facts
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

A goal that is not a comparison goes to [logic.lyr](logic.lyr). Truth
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
[differences.lyr](differences.lyr), the first step of the planned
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
fact of another shape fails or a value reaches 2^28. Then the assignments below
go on as in the earlier versions. Contradictory facts have no countermodel, and
a goal such as `n < m` needs the rule for falsity, which is a later step. So
search stops there with reason 3. It leaves `1 <= 0` open as well, although
rule 2 can prove that goal from the same facts.

### Assignments

Without a proof, search first tries values that refute most false
goals: 0, 1, the last value of the range and each constant of the goal and
the facts with its two neighbours. It takes at most 16 values, and for
several variables only as many as give at most 256 assignments. Each
assignment costs one step, so a later answer costs at most 256 steps more
than it would without this pass.

Then natural search assigns each variable from 0 up to the largest
constant plus one, in stable order. That enumeration can only find a
countermodel. A goal about at most two eight-bit variables has 256 or
65,536 assignments, and each one costs a step. If the budget covers them
all, search writes the rule 3 certificate at once, because its replay
tries every assignment anyway. Only when the replay refuses it does search
go through the assignments itself, to name the first one that refutes the
goal. Neither verdict ever proves a negation.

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
| 9 hypothesis | none | The conclusion is a path. It stays open |
| 10 induction | slot of the variable, then a slot for each input of each constructor | Each premise proves the case of one constructor, in the order of their declaration |
| 11 bounds with products | terms of four words | -1 minus the sum of the terms has no negative entry |

Rules 8 to 10 need version 5 and rule 11 needs version 7. Slots 16 to 31 are
variables of the certificate. The first use of such a slot fixes its sort. In rule 10 the
inputs of a case are such variables. They are distinct, and neither the
conclusion nor a hypothesis that stays open may use them. An instance needs
a form for every listed variable, so a law that lists a variable without
using it has none.

Replay verdicts: 0 valid, 1 malformed, 2 premise not earlier, 3 unknown
rule, 4 foreign assumption, 5 failed rule check, 6 other goal,
7 other signature and 8 a hypothesis or a certificate variable that is still
open. An invalid certificate never falls back to search.

### Bounds with products

Rule 11 concludes one comparison of naturals from others. A comparison is a
row E that is not negative: `x <= y` is the row y - x and `x < y` is y - x - 1.
Each term of the parameters has a weight, the low word first, and two factors:

| Factor | Row |
| --- | --- |
| 0 | the constant 1 |
| 1 to 16 | the variable in slot 0 to 15 |
| 17 | -E - 1, the negation of the conclusion |
| 18 + i | premise i |

Assume that the premises hold and the conclusion fails. Then no factor is
negative, and neither is the sum of the terms, which are products of a weight
and two factors. Replay multiplies them out. If -1 minus the sum has no
negative entry, the sum is at most -1 for all values of the variables. So the
conclusion holds. One rule serves these cases:

| Case | Example | Terms |
| --- | --- | --- |
| Sum of bounds | `lo + i < n` from `lo + d <= n` and `i < d` | The negation and both premises |
| Division | `i < n` from `4 * i < 4 * n` | Four times the negation and the premise |
| Contradictory facts | anything from `i < n` and `n <= i` | Both premises, without the negation |
| Product | `i * w + j < h * w` from `i < h` and `j < w` | The negation, w times the first premise and the second one |

No entry has more than two variables. A product of three is refused, even if it
would cancel later. A row has room for 32 entries: the constant, the variables
and their products. A certificate beyond a limit fails with verdict 5.

### Numbers

An entry is an integer with a sign and a magnitude below 2^176. A result that
needs more fails the rule with verdict 5 and is never cut off. Rule 2 computes
with the same rows in every version, so its weights and sums do not end at 2^28
and its forms may multiply two variables.

## Lyren kernel

The [kernel adapter](../lyren/compiler/dependent/solver.lyr) reads the
same frames. For each replay command it states the original goal under
its variables and facts in the dependent checker's language, rebuilds
the certificate as a term and runs the existing checker, whose recheck
is the kernel. The goal picks one prelude, and only its definitions give
the goal its meaning. Naturals are Church numerals, defined up to the
largest declared constant, and `le` is the least relation closed under
reflexivity and successor; `le_refl`, `le_step`, `le_down` and
`le_trans` are ordinary definitions the kernel checks with every
obligation. A path is the checker's own `x = y`. Every carrier is a
`type 0` binder and a function a variable of its arrow type. A path
between elements of such a carrier lives in `type 0` too, so proofs of
proofs at any depth need nothing more. `same`, `symm`, `trans` and `ap`
are ordinary terms built from path induction, and nothing identifies two
proofs of one path. [Laws and induction](#induction-in-the-kernel) need no
declared type.

It prints `K` only after kernel acceptance, the checker diagnostic on a
rejection, or `U` and a reason before the kernel runs: 1 malformed,
2 premise not earlier, 3 unknown rule, 4 shape without a reconstruction,
5 weight or premise count, 6 sort outside the goal's theory, such as
wrapping words, 7 numeral beyond the kernel depth, 8 capacity. A
refusal while declaring holds for the rest of the frame. Rule 1 becomes
a hypothesis. Rule 2 is rebuilt for a closed conclusion by `le_step`
from `le_refl`. With weight one on one premise `le p u`, the same upper
bound and a goal bound g at most eight successors below p, it is
`le_down` applied that many times. With weight one on each of two
premises `le p m` and `le q u`, where q is at most eight successors
above m, it is `le_trans p m u` over the first premise and the lowered
second one, lowered again to the goal's bound. Other combinations, such
as `bounds_sum`, are refused with reason 4. Rules 4 to 7 become `same`,
`symm`, `trans` and `ap`, applied to the terms of their premises. A
premise that several nodes share is written once per use. The kernel's
depth guard of 40 limits numerals to 24 and nested path rules to about as
many. A chain of ten facts passes, since it nests four rules deep. Each
run checks one selected frame, so one obligation never uses the fuel of
another. A frame takes at most 2.8 of the 5 billion fuel units, which is
less than 0.2 s on Apple silicon. Lowered by the Linux seed, the costliest
frame of the scenarios needs 4.9. Propositions have no reconstruction:
their connectives become terms every printer refuses, so a replay that
states one is refused with reason 6.

### Induction in the kernel

A goal with laws or constructors is stated for every type that has them.
The constructors of a carrier come with its induction principle, one more
binder with a case for each of them. For `0 + n = n` the statement is

```lyren
∀ (c0 : type 0) (v0 : c0) (v1 : c0 -> c0) (v2 : c0 -> c0 -> c0) (v3 : c0)
  (i16 :
    ∀ (x : c0) (p : c0 -> type 0) (m0 : p v0)
      (m1 : ∀ (a0 : c0) (r0 : p a0) -> p (v1 a0)) -> p x)
  (h1 : ∀ (v6 : c0) -> v2 v6 v0 = v6)
  (h2 : ∀ (v6 v7 : c0) -> v2 v6 (v1 v7) = v1 (v2 v6 v7)) ->
  v2 v0 v3 = v3
```

Rule 8 applies a law to its elements. Rule 9 names the claim about an input
of a case, as `r0` does above. Rule 10 applies the principle to the
variable, the claim as a function of it and one proof per constructor. The
principle is no axiom. The host supplies it with `elim` when it uses the
proof for its own type, so it cannot use a proof that leaves out one of its
constructors:

```lyren
let num : type 0 := (
  | zero
  | succ num
)

let plus :=
  | (m n : num) : num ->
    elim (| (x : num) -> num) m (| (x r : num) -> succ r) n

let by_cases :=
  | (x : num) (p : num -> type 0) (m0 : p zero)
    (m1 : ∀ (a0 : num) (r0 : p a0) -> p (succ a0)) : p x ->
    elim p m0 m1 x

let zero_plus :=
  | (n : num) : plus zero n = n ->
    goal_proof num zero (| (x : num) -> succ x) plus n by_cases
      (| (m : num) : plus m zero = m -> refl)
      (| (m k : num) : plus m (succ k) = succ (plus m k) -> refl)
```

The statement binds a variable only when the constructors, the goal or a
fact use it, because every binder counts towards the depth of 40.

### What the kernel lacks

Replay accepts `double`, `bounds_sum` and `many_names`, but the kernel
does not check them. The missing proofs were written by hand to find the
cause of each gap.

| Certificate | Refusal | Cause |
| --- | --- | --- |
| A chain of four or more natural facts | E39 | Capacity, as for the weights below. A chain of three needs 4.3 to 5.3 of the 5 billion fuel units. `chain_three` and `chain_strict` pass, but `i < n` from `i < j`, `j < k` and `k < n` ends the process without a verdict. More facts in scope or larger numerals can also fill the arena. |
| A strict bound that only the second premise gives, such as `i < n` from `i <= j` and `j < n`, or the inner node `j + 1 < n` of `chain_tight` | U4 | A rule of the adapter that nobody has written. It drops the strictness of the second premise. |
| Weight above one, a pair that is no chain, a wider upper bound | U4, U5 | Capacity of the [checker](../lyren/compiler/dependent/README.md). It unfolds every definition, so proofs about Church numerals grow too large. |
| Constant above 24 | U7 | Arithmetic on `nat` literals. The kernel holds a literal of any size but has no successor, sum or order on it. Its depth guard of 40 counts each successor of a numeral. |
| Eight-bit cases | U6 | A finite type with an eliminator, or a computation the kernel can run. One case split has up to 65,536 assignments. |

The gap of weights is not a missing rule. Two bounds add up without an axiom
once each variable comes with its own induction principle, the usual
definition of a natural. The proof has to move one summand past another:

- The lemmas before that step use 3.6 of the 5 billion fuel units of a
  process, 1.6 of them for the prelude that the adapter prints today.
- The step itself fills the arena of 960,000 bytes (E39), even when every
  lemma it uses is assumed.

An inductive `nat` with an eliminator, or definitions that stay folded
until a comparison needs them, would remove this cause. Stated for any
type with Peano's axioms, `m + n = n + m` does check today, with 2.4
billion units. The adapter does not use that form, because it would
change what the goal says.

The depth guard counts binders as well as nested applications, so the
number of names and facts also bounds what the kernel can check. The
induction rows of the [scenarios](../tests/solver/README.md) reach a depth
of 29 to 39. A longer proof by induction, or one with more laws, stops at
the guard or at the end of the arena with E39.

## Limits

The arena holds 16 variable slots, 256 terms, 64 facts, 16 scopes and
64 certificate nodes. The cache key with the goal and every fact in scope
fits in 1,536 words. A combination of more than two facts needs version 6 and
uses each fact once. The first multiplier of a pair stays below 9. In the worst
case 64 facts and 16 variables take 2,081 steps for the candidates, 1,360 for
the differences and 1,377 for their countermodel, so a proof fits in 4,096
steps and a countermodel may not. Such a search takes about 0.5 of the 5 billion
fuel units of a process. Products need a constant
factor. The eight-bit enumeration stops at two variables, which take 0.6 to
1.0 of the 5 billion fuel units of a process.
Propositions have countermodels of at most three worlds and no proofs.
Functions take and return elements, not naturals, words or proofs, so a
path and a comparison share no term. A term has at most 64 levels, and a
certificate form with more is malformed. A session has 16 constructors
and a certificate 16 variables of its own. Rational and polynomial
theories are not implemented. The [linear arithmetic](../lyren/.x/spec/13-solver.md#linear-arithmetic)
of the contract lifts several of these limits in [steps](../lyren/.x/spec/13-solver.md#steps-of-linear-arithmetic),
the first of which is version 6. The [kernel adapter](#what-the-kernel-lacks)
rebuilds fewer certificates than replay accepts.

The solver is about 180 KB of source. Like the adapter it passes through
the workspace's input filter, which leaves about 107 KB and 32,000 of the
33,097 C0 tokens that a unit may have. A further theory will need a unit of
its own behind the same wire format.
