# Tono

**Pre-alpha.** A standalone, proof-producing solver for the
[solver contract](../lyren/.x/spec/13-solver.md). It imports no Lyren syntax,
compiler, kernel or backend and needs no external solver, process,
network, libc or global allocator. Every word of state lives in regions
the caller owns: an arena of at least 28,288 bytes, the command stream
and the output region. Exhaustion is reported as a failure code. The
library itself never allocates.

| File | Responsibility |
| --- | --- |
| [words.lr](words.lr) | Little-endian words, exact signed arithmetic, arena layout |
| [terms.lr](terms.lr) | Signature, typed term graph, path forms, facts, scopes, prefix forms |
| [linear.lr](linear.lr) | Natural rows, evaluation and variable masks |
| [replay.lr](replay.lr) | Independent certificate replay |
| [search.lr](search.lr) | Stable search, budgets and countermodels |
| [paths.lr](paths.lr) | Elements, proofs of paths and path search |
| [logic.lr](logic.lr) | Constructive propositions and Kripke countermodels |
| [solve.lr](solve.lr) | Goal dispatch and the result cache |
| [session.lr](session.lr) | Session wire format |
| [main.lr](main.lr) | Batch process interface |

Each file reads only the files above it, so every prefix of the table
compiles on its own. terms.lr checks path forms with the other term
kinds, without reaching path search, and solve.lr follows every search
that it chooses between.

Replay shares only the problem interpretation with search: typed forms,
rows and evaluation. Search re-checks each proof with replay before it
reports it, and a client should replay it again in its own session.

## Build

On Apple silicon, join the library and the process entry, then compile,
lower and link as for any C0 unit. M names the directory holding the
native compiler and lowerer. The joined source is near C0's former 81,919-byte
limit, so it first passes through `.work/trim`, built the same way from
[bind_input.lr](../lyren/build/native/bind_input.lr), which drops
indentation and whole-line comments.

```sh
cat tono/{words,terms,linear,replay,search,paths,logic,solve,session,main}.lr \
  > .work/joined.lr
.work/trim < .work/joined.lr > .work/solver.lr
"$M/compiler" < .work/solver.lr > .work/solver.b0
"$M/lower" < .work/solver.b0 > .work/solver.o
/usr/bin/ld -arch arm64 -platform_version macos 13.0 13.0 \
    -syslibroot "$(/usr/bin/xcrun --sdk macosx --show-sdk-path)" \
    -lSystem -o .work/solver .work/solver.o
```

On Linux x86-64 the [native replay](../tests/compiler/solver/) builds the
same unit with the seed and drives it through the
[second client](../tests/solver/).

## Package

[.config.lr](.config.lr) declares each file of the table as a library
and main.lr as the binary `solver`. A library lists only the libraries
it reads that none of its other dependencies reach, so search lists
replay alone. Those dependencies and theirs hold every file that the
library reads, so each library compiles with them alone. In a
workspace with the member `tono`, `lr build //tono:solver` writes the
image that the recipe above lowers, and `lr build //tono:session`
writes a B0 library whose header names `run_session`. The repository
root does not list the member yet, so build Tono here with the recipe.

Another package reaches Tono only through `run_session` in session.lr
and `word_at` and `set_word` in words.lr, the three functions marked
`{public}`. It needs direct dependencies on `imported ("tono", "session")`
and `imported ("tono", "words")`. Any other name of the library, such as
`open_arena`, fails that package's build with E26.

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

Output word 0 holds the number of output words. A solve appends 11,
status, detail, cost and a payload. Status 1 is a proof whose detail is
the certificate length. Status 2 is a candidate countermodel: the number
of slots, then slot and value pairs. Status 4 is a Kripke countermodel:
the frame, the number of slots, then slot and world-set pairs. Status 3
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
inhabit structurally equal paths. Rules 4, 5 and 6 are reflexivity,
symmetry and transitivity of paths.

## Paths

A path goal goes to [paths.lr](paths.lr). Search links element slots
outward from the left side over the path facts in scope order, one step
per examined fact, until the right side is reached or a full pass adds
nothing. The certificate cites the facts and combines them with
symmetry and transitivity. Nothing else holds: no rule identifies two
proofs of the same path, so `path p q` for two proofs of `path x y`
stays underivable, and no path becomes a conversion. A conversion goal
is refused with reason 7 without any search.

## Constructive propositions

A goal that is not a comparison goes to [logic.lr](logic.lr). Truth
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
proof of `i < n` costs four steps.

The completion order only changes the order in which allowed attempts
are evaluated. Order 1 evaluates them last first. Both report the
earliest success in stable order and charge every attempt up to it.

Without a proof, natural search assigns each variable from 0 up to the
largest constant plus one, in stable order. That enumeration can only
find a countermodel. Eight-bit search checks every assignment of at most
two variables. Completing them without a countermodel yields a rule 3
certificate. Neither verdict ever proves a negation.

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

Replay verdicts: 0 valid, 1 malformed, 2 premise not earlier, 3 unknown
rule, 4 foreign assumption, 5 failed rule check, 6 other goal and
7 other signature. An invalid certificate never falls back to search.

## Lyren kernel

The [kernel adapter](../lyren/compiler/dependent/solver.lr) reads the
same frames. For each replay command it states the original goal under
its variables and facts in the dependent checker's language, rebuilds
the certificate as a term and runs the existing checker, whose recheck
is the kernel. The goal picks one prelude, and only its definitions give
the goal its meaning. Naturals are Church numerals, defined up to the
largest declared constant, and `le` is the least relation closed under
reflexivity and successor; `le_refl`, `le_step`, `le_down` and
`le_trans` are ordinary definitions the kernel checks with every
obligation. A path is Leibniz equality at a level-polymorphic carrier:
elements sit at level 0 in an abstract `carrier : type 0`, and a proof
sits at level 1 in the path between elements it inhabits. `path_refl`,
`path_sym` and `path_trans` are ordinary terms too, and nothing
identifies two proofs of one path.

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
as `bounds_sum`, are refused with reason 4. Rules 4, 5 and 6 become
`path_refl`, `path_sym` and `path_trans`. The kernel's depth guard of
40 limits numerals to 24. Each run checks one selected frame because the
natural prelude and one proof use most of a process's B0 fuel; the
heaviest frame, `closed`, takes 0.94 s of about 1.1 s on Apple silicon.
Propositions have no reconstruction:
their connectives become terms every printer refuses, so a replay that
states one is refused with reason 6.

## Limits

The arena holds 8 variable slots, 256 terms, 64 facts, 16 scopes and
64 certificate nodes. The cache key with the goal and every fact in scope
fits in 1,536 words. Combinations use at most two premises, and the
first multiplier of a pair stays below 9. Products need a constant
factor. The eight-bit enumeration stops at two variables.
Propositions have countermodels of at most three worlds and no proofs.
Paths have no function symbols, so congruence never applies. Rational,
polynomial and inductive theories are not implemented. The kernel
adapter cannot rebuild weights above one, pairs that do not chain,
large numerals, eight-bit cases or paths between proofs of proofs, so
`double` and `bounds_sum` are replayed but not kernel checked. Church
numerals have no induction, so a sum of bounds would need another
encoding. The trimmed adapter unit is about 72 KB and 21,946 C0 tokens
of the 21,999 allowed; further reconstructions need a unit of their own.

The library with the wire checks is about 83 KB of source. Like the
adapter it passes through the workspace's input filter, which leaves
about 62 KB and 16,200 C0 tokens. A further theory still fits beside it,
but the C0 token limit will call for a unit of its own behind the same
wire format.
