# The trusted base

The dependent checker inspects each unit twice: the elaborator builds term/type records from source, then the kernel re-derives types from records alone. A separate [model](judgments.md) checks a fragment; soundness obligations live in [chapter 12](../../.x/spec/12-kernel.md#soundness-obligations), and solver proofs rely on [Tono and the kernel](../../../tono/kernel.md) (`lyr check` delegates those to [two replays](../../audit/README.md)).

## What an accepted unit means

`check_all` ([declarations.lyr](declarations.lyr)) runs [kernel.lyr](kernel.lyr) immediately per theorem (before freeing proof records) and at the end for all other declarations; cached [prior runs](modules.md#checked-once) are also trusted. Acceptance guarantees on the records: every declaration (and both overload arms) has its type; every call's function/argument match and reduce to the saved result; every sum is strictly positive, universe-checked, and lists its constructors. Correspondence between source and records—including [nested types](sums.md#nested-types) (`list (tree a)` and its isomorphism)—rests on the elaborator.

## Conditional checking

In [assumption audits](modules.md#assumption-audits), [trust.lyr](trust.lyr) holds private driver-authorized grants; the kernel accepts a bodyless seal (`67`) only at its exact authorized record/name after verifying its closed signature (never unfolding through a seal; ordinary checking has no grants).

### Cross-checking dependencies

Before printing any row, the kernel runs [ledger.lyr](ledger.lyr) over 20-byte audit records in allocation order: `102` (declaration/group start + name), `103` (direct reference to a published entry/selected proof), `104` (level application; only complete applications of axiom schemas count). Bodyless seals contribute their grant; earlier-group refs contribute their verified sets; same-group refs add nothing.

Within one group, several uses of the same published numeral can share
a reference record. Its key contains both the entry and the group that
used it. Equal numbers can depend on different grants. Replay checks
the group of every reference against the preceding group marker and
rejects a mismatch at that marker. An evicted record can appear again
because inheriting the same sets twice leaves their union unchanged.
Each occurrence still goes through name resolution and usage checking.

The kernel marks expected identities (1 byte/slot), then walks group checked entries (`31`), saved calls (`32`, including erased arguments and prefix `92`), and seal (`67`) bodies/signatures (stopping at named seals; [anonymous order lemmas](implicits.md) and shared normal forms count independently; visited composite terms skip only if current marks cover the earlier group's sets). Every seal's defining-group sets must be covered, and at group end every reported grant/application must consume its mark once (`E38` at group name otherwise; [mutations](../../../tests/compiler/evidence/mutations.md#assumption-ledgers)). Audits with grants use one extra word/slot for seal ownership and non-recursive traversal. This establishes a lower bound only (cannot recover references leaving no seal; resolution/selection/level args remain elaborator-trusted; the driver also [byte-compares saved reports](modules.md#verify-a-saved-ledger)).

## Code that both halves use

Shared code (~3,170 of 4,780 non-comment/non-blank kernel lines: 980 in number normal forms/orders, 420 in [composition.lyr](composition.lyr)/[transport.lyr](transport.lyr), 320 in [glue.lyr](glue.lyr)) can deceive both halves at once. Each row was mutation-tested to confirm both halves accepted the invalid claim ([shared.lyr](../../../tests/compiler/evidence/shared.lyr) holds dedicated regressions; [faces.lyr](faces.md#terms-and-faces) has [own laws](../../../tests/compiler/faces/README.md) and normal forms check against [exact arithmetic](../../../tests/compiler/evidence/README.md#numbers-of-the-kernel)):

| Module | Injected fault | False claim accepted |
| --- | --- | --- |
| [arena.lyr](arena.lyr) | `reject` drops mismatch | Anything |
| [syntax.lyr](syntax.lyr) | `compare_nat` skips high digits / `fits_word` always true | `p 5000000001` from `p 4000000001` / `5000000000 : u32` |
| [terms.lyr](terms.lyr) | `below` reflexive / `carrier_at` always start | `type 0 : type 0` / wrong-type path endpoint |
| [substitution.lyr](substitution.lyr) | Calls/points/`same_sides`/products always agree; `same_input` skips usage; `project` swaps | `f 1 = f 2`; loop = reverse; `join p q = join p r`; `m*n = m*m`; erased for used; `(1,2).0 = 2` |
| [arithmetic.lyr](arithmetic.lyr) | `at_most` inverted; `recur` treats unknown as 0; `joint`/`area` drop right half; `refuted` always true; proofs always equal | `5 ≤ 3`; `twice n = 0`; `a+c ≤ b`; `2*a*b ≤ b*b`; anything from `n ≤ 0`; `p 2 refl` from `p 1 refl` |
| [monomials.lyr](monomials.lyr) / [factor_keys.lyr](factor_keys.lyr) / [products.lyr](products.lyr) | `pair_link` doubles left; `copies` checks presence; `build_sum` drops dup; degree-16 carry or trusted slot | `P+3*P = 2*P` (784-term); `x*x*y+y = y*y*x+y` (`check_powers`); `(a^2+2ab+b^2)^2` mid=5 (`middle_coefficient`); [square vs. rect](../../../tests/compiler/evidence/rows.lyr) |
| [transport.lyr](transport.lyr) | `moved` assumes constant line / `may_not_choose` permissive | Self-path is identity / erased input picks output |
| [glue.lyr](glue.lyr) | `glued` ignores face; `same_glued`/`same_element` (bases/points)/`same_on` (2nd cell) lax; `moved_glued` uses base; `inverse_of` identity | Wrong intermediate type; `ua f = ua h`; `glue p = glue q`; collapsed fibers; lost switch |
| [kernel_ends.lyr](kernel_ends.lyr) / [rows.lyr](rows.lyr) | `chosen` misses dim move; `same_codomain` skips row; `same_entry` skips payload | Erased input picks path; `log` as pure; `fail u32` = `fail bool` |
| [kernel_calls.lyr](kernel_calls.lyr) / [kernel_sums.lyr](kernel_sums.lyr) / [higher.lyr](higher.lyr) / [kernel.lyr](kernel.lyr) | `same_components` skips 2nd; induction method gets own claim; `path_goal` left end only; `misplaced` skips fn inputs; `distinct_heads` splits `u32` | `(p.0,p.0)=p`; arbitrary sum claim; every circle point = `base`; non-positive sum; duplicate overload |

## Kernel-only verification

Kernel-only code ([kernel.lyr](kernel.lyr), [kernel_paths.lyr](kernel_paths.lyr), [kernel_sums.lyr](kernel_sums.lyr), [kernel_glue.lyr](kernel_glue.lyr), [kernel_names.lyr](kernel_names.lyr), [kernel_uses.lyr](kernel_uses.lyr), [kernel_calls.lyr](kernel_calls.lyr), [kernel_ends.lyr](kernel_ends.lyr), `arithmetic.lyr`, `rows.lyr`, `arena.lyr`) guards against damaged records (elaborator also calls `chooses`, `kernel_ends.lyr`, [source-demand hooks](#source-demand), and function/pair eta in `kernel_calls.lyr`). Key invariants: pair eta compares order-typed (`70`) components only against neutral/elim terms; conversion requires shared type and rejects `0`; `derive_point` rejects unreduced heads/endpoints and checks endpoints against carriers; `derive_points` checks constant line on face; `replay` checks normal form and instantiated result conversion before body comparison; `verify_schema` checks level braces; `verify_line` checks equivalence universe; `verify_opened`/`extend_binder` check domain/usages; `same_path` checks carriers first; `kernel_ends.either` refuses unreduced paths (`36`, `64`). Units without `ua`/type-path joins never depend on `glue.lyr`/`kernel_glue.lyr`; [box-of-types](../../.x/spec/47-glued-types.md#boxes-of-types) equivalence soundness rests on [glued.md](../../../tests/compiler/evidence/glued.md#lines-of-types) plus substitution stability.

| Kernel functions | Verified invariant |
| --- | --- |
| `prepare_evidence`, `check_fields`, `verify_{entry,typed,value}` | All decls/sums/calls listed, fields in-bounds, recorded types valid, values inhabit them |
| `call_scope`, `verify_input`, `replay`, `derive_step` | Call fn/arg/result match in scope; syntax-directed typing per term kind |
| `verify_{side,overlap,line,map,equivalence,uniqueness}`, `scope_on`, `derive_{element,unglued}`, `verify_point(s)` | Box sides/overlaps, type lines, glued equivalences, elements, and ungluing on each face cell |
| `extend_scope`, `assumption`, `verify_cells`, `verify_chain` | In-scope unique vars/levels/dims; opaque definitions verified prior to use |
| `occurrence`, `precedes` | An older sum, or an older opaque definition whose value and type are older than itself, mentions no sum of the group; all unknown records count as occurrences |
| `derive_{number,order,bound,operation,refuted,cases,recursion}`, `asks`, `derive_codomain`, `step_spine` | Naturals, order proofs/refutations, effect rows (no row on call result), bool/nat elim |
| `verify_{scope,binding,written,argument,call,lookup,context,scale,demand,occurrence,usage}`, `switch_scope`, `enter_levels`, `fresh_key`, `assigned`, `visit_*`, `require_visit` | Lexical scopes, level copies, written quantities, arg/call bindings, required child visits, lookups, multipliers, usage counts/occurrences |
| `verify_sum`, `derive_induction` | Sum well-formedness (no param usage), induction motives and constructor methods |

[Kernel scope cells](kernel_uses.lyr) (30) use the position word in three ways.
The first cell stores its key (1). An extension above the largest key stores a
link to an older scope (30) and the new head gives the maximum. For any other
key the kernel [searches for duplicates](kernel.lyr) and stores the old maximum
on success. Zero means an unknown bound, including on scopes rebuilt on a face.
Their extensions keep the full duplicate search.

Each link starts at the previous scope or inherits its link. Every skipped
key exceeds the target's head because each extension added a new maximum.
Lookup can therefore take the link when the requested key is smaller than
the target's head. Restarting links after 2 KiB of key addresses limits how
many keys in a run need a linear search. The ordinary tail is always intact.
[Cases 220–229](../../../tests/compiler/evidence/mutations.md) check keys out of
order, duplicates beyond the nearest input and scratch reuse across declarations.

## Constructor order

The [path rule](../../.x/spec/12-kernel.md#sums-with-paths) allows only earlier
constructors at an end. For mutually defined sums, earlier means earlier in
the one list shared by the group. Checking one family at a time could mark a
point after the path simply because its family came first.

Each sum still owes a closed family of the right arity, independent of the
group. The oldest sum checks the list once. Every later sum must share the
oldest sum's list. For each constructor, [the kernel](kernel_sums.lyr) checks
membership, opens the parameters of its own family and checks its type before
marking it. A constructor cannot be marked twice in that walk. The replay
clears those marks before checking the evidence again. See
[higher cases 17–20](../../../tests/compiler/evidence/mutations.md#paths-numbers-orders-transports-compositions-and-higher-sums).

## Rechecking shared terms

The wide [arena](arena.lyr) gives the [kernel](kernel.lyr) 1,024 slots
for closed derivations and 512 slots for successful checks. Closed
formation, open pair types and open pair values share the latter table.
Both tables index permanent records by word address. Five words per
record reach every slot in a power-of-two table. A byte address would
reach only one in four. Each hit requires the full record address.

A closed derivation has two possible slots. When a different live term
occupies the first, the kernel uses a second slot whose distance depends
on the high part of the word address. This separates terms spaced exactly
1,024 records apart. Both lookups require the same generation or round.
If both slots are busy the second entry can be evicted. A miss always
replays the derivation.

A permanent type or constant universe survives one recheck. A scratch
type lasts one round. During replay, a value check using more than
1/32 of the remaining records can start a fresh round. When comparing
two open pairs, only a Boolean survives the comparison of their types
or their first components. All terms and environments needed by the
next comparison predate the saved cursor. [The same release rule](kernel_calls.lyr)
applies after each of these checks. Advance the round before restoring
the cursor so that reopening a term cannot return a cached application
whose record now holds a different field. See [record cases 113–121](../../../tests/compiler/evidence/mutations.md#records-casesrecordslyr).

On a formation miss, a cached `sort_code + k` derivation (`t : type k`, constant `k < 10^9`) satisfies formation directly; record-typed derivations still take normal formation (so [record case 47](tests/cases.records.lyr), where `t : (bool, bool)`, still fails at `main`). `derive_step` inherits pending leaves; `closed_binder` and `form_closed_arrow` [tail-call](../../.x/spec/s0/nested-calls.md#loops) body checks and cache only closed results.

For a pair value (47), the derived type is exactly its third field. The
kernel can therefore reuse a successful check of a permanent pair in the
same effective scope without retaining any newly derived type. A miss
still checks formation of the pair type and both components, including
the second at the first. A failed check leaves no entry.

An open application (10) can use the derivation table if the application
and its derived type are both permanent. Only a successful derivation in
the same effective scope can be reused. This lets `g x v x` share the
type of `x` when checking `v` releases scratch. The application’s own
two cache words still expire at every rewind.

A permanent pair type (46) can also save its formation check in an open
scope. A miss still derives a universe. The cache stores just the verdict,
so a caller that needs the universe level must derive it. The two tags
keep the judgments separate. Knowing that a pair value has a type gives
no evidence that the value is itself a type.

Each slot holds the full term address and a stamp. Closed formation uses
a generation below `first_round`. An open pair or application uses the round when its
scope (30) was allocated plus the scope's record index. The round is a
multiple of 2^18 in an arena of 4 MB and of 2^21 in the one of `lyr check` with 32 MB. The
index is smaller, since a record has 20 bytes. A live outer scope keeps its
stamp when an inner check releases scratch. A scope rebuilt at that
address has a new round, even if it binds the same key. A reset to the
first round clears the tables. [Cases 236–241](../../../tests/compiler/evidence/mutations.md)
distinguish the round, the scope address and the term address. Cases
246–249 borrow a pair type containing `x = x` under a binder that gives
the same key a different domain, across rounds or within one round.

Once half the rounds have passed, [`renew_rounds`](memos.lyr) returns to the first
round at the next declaration or call boundary. A single check that reaches
the last round renews before its next rewind. Renewal clears application
keys (10), saved result keys (98), records behind the cursor and both tables.
It assigns the first round to all surviving scopes (30). Their indices
are distinct. New allocations start one round later, so a reused address
cannot stand for the old scope. The reader also clears keys when it gives
back its scratch.
[Case 54](tests/cases.paths.lyr) goes round to the very same number and asks again with
another type.

On [suite 35 closed arrows](../../../tests/compiler/evidence/rows.lyr) (`a0 := nat`, `a1 := bool`, `a[i] := a[max(0, i - lag)] -> a[i - 1]`; identity passes, wrong return gives `E38` at `x`): at `83fc8c01c5`, `(n=640, lag=192)` hit arena limit in derivation and `(n=1,024, lag=80)` in formation; with word indexing in `108376971b`, `derive_step` calls fell from `57,665` to `512` at `(512, 192)` and `verify_form_step` from `90,347` to `768` at `(768, 80)`; reusing derived universes cut formation calls to `1` and made `(1,536, 512)` pass where `108376971b` gave `E39`.

## Delayed unfolding

In `f a b c`, [calls.lyr](calls.lyr) can collect a prefix (`92`) while
the next body is a lambda. A lambda argument opens the body immediately
if the prefix is empty. Later ones can join the prefix.
[Transparent calls](implicits.md#calls-of-transparent-functions) open
one domain at a time and stop at a partial application, a new implicit
group, a named argument, a computed head or a clause choice.

[Nested induction](sums.md#nested-types) methods stay in the resulting
induction, where the kernel checks them. They need no separate call
record (`32`). When a function returns such an induction, finish its
ordinary call first and keep the method marks on the returned lambdas.
Otherwise a discarded argument can disappear along with the prefix.
[Suite 92](../../../tests/compiler/evidence/mutations.md) changes each
such argument after elaboration and requires replay to reject it.

A prefix heads only a call record (`32`). [Replay](kernel_calls.lyr) checks
the open lambda once in the caller's scope, before any argument can erase
part of the body. Every prefix must be older than the next step. Replay
walks the original body and the type derived by [the kernel](kernel.lyr)
together. Each lambda must have the same key and domain as its derived
binder. Each saved body link must point to the next body in this walk.

Replay builds its own bindings. It opens each domain under the preceding
inputs, checks the argument in the caller's scope and only then binds it.
It checks a level as a rank. This avoids rebuilding the remaining lambdas
and their types after every input, including large domains such as the
[21-factor fourth power](../../../tests/compiler/evidence/indices.lyr).
The final type and reduction must still convert to the recorded ones.

The derived type is no part of the evidence, so a caller cannot supply one. Consecutive
calls share it only if they have the same head record and the same scope, and each of
them still checks its own argument. Order cases
[24–27](../../../tests/compiler/evidence/mutations.md) share a head between three calls
and refuse a last call with another input type, scope or domain.

The first call uses the fresh round that built its scope. Before reusing
scratch for another call, [`verify_inputs`](kernel_calls.lyr) advances the
round. If renewal is due, it returns the next call to [`verify_chain`](kernel.lyr)
without consuming it. The kernel drops the scope and derived type, renews
the rounds, rebuilds the scope and checks that call from the beginning.
[Suite 35](../../../tests/compiler/evidence/usages.lyr) checks 4,096 calls
under one binder. Order cases 28 and 29 check the first argument after
renewal in a longer sum.

[Conversion](substitution.lyr) checks arena failure before identity. Two
absent usages share the zero handle. A written `@ 0` has its own nonzero
handle, so exactly one absent usage fails before either tag is read
([suite 35](../../../tests/compiler/evidence/usages.lyr)). For distinct
nonzero handles, the two tags remain valid across the stack check in
`arena.enter`. Different tags can still convert by function or pair eta.

For two explicit pairs, [conversion](substitution.lyr) carries pending
substitutions down to the fields. It compares the stored types first,
then the first components, then the second. Only when both sides repeat
their respective first component can it skip the last comparison.
[Cases 253–255](../../../tests/compiler/evidence/mutations.md) change
which side repeats. A pair against a neutral still uses projection.
[Suite 92](../../../tests/compiler/evidence/mutations.md) changes an input
that determines the order a discarded proof must establish.
[Suite 92](../../../tests/compiler/evidence/path_theorems.lyr) repeats the state
monad construction and rejects a different state set for the last adjunction.
It also checks `limits.lyr` with thirty more uses of `product_kept` under one
fuel budget and rejects a wrong second projection
([#8785](https://github.com/lyren-lang/lyren/issues/8785)).

When checking a [number](numbers.md), `verify_number` can read two types
directly. A variable's exact key must have domain `nat` in the kernel's
own scope. A numeral must carry the `nat` mark. These are the same types
that `derive_other` would return, and conversion equates two primitive
`nat` types. All other inputs take the full check. [Number cases 4 and
33–35](../../../tests/compiler/evidence/mutations.md) cover an unmarked
coefficient, a bound natural, a boolean and a key with no binder.

For a call with checked inputs, [the kernel](kernel.lyr) derives each
argument's type in the caller's scope. It compares that type with the
domain under the bindings of the earlier inputs. A pair domain (46)
keeps its outer tag, so replay can compare the two components without
first building the whole substituted type. For other domains, replay still
opens the type before the schema check in `verify_value`. At a binder,
`verify_formation` leaves only a verdict. Its scratch can be released
before adding the original key and domain to the scope
([record cases 122–128](../../../tests/compiler/evidence/mutations.md#records-casesrecordslyr)).

Substitution can also expose a function inside an already checked body.
For `f x y`, [the elaborator](calls.lyr) substitutes each argument in the
caller's environment and collects inputs while the next body is a plain
lambda. A function or pair domain keeps its outer tag when rebound, so
this step can skip opening either domain. For other domains, check whether
substitution exposes an order and open the binder first in that case to
introduce the proof
([cases 229–231](../../../tests/compiler/evidence/usages.md#delaying-a-domain)).
Source calls still need the substituted domain to check the argument.
Only a complete value enters the application cache. For these
inner calls the kernel still [substitutes](substitution.lyr) one argument
at a time.
[Suite 35](../../../tests/compiler/evidence/usages.lyr) checks the result
of 84 alternating inputs and rejects swapped coefficients.

## Dependent projections

For `p : (a : type 0, b : type 0, a, b)`, the type of `p.1.1.0` is `p.0`.
[Projection checking](projections.lyr) keeps the selected type and the
bindings for the first components. Each second projection adds the first
component of that same pair through [`bind_argument`](kernel_calls.lyr).
Open the selected type at the end, or earlier if substitution may expose
a pair. This avoids rebuilding the rest of the record at each step.

The kernel derives the base in its own scope and checks every selector.
Only neutral lookup can start from a local entry and return no type on a
miss. [Cases 230–233](../../../tests/compiler/evidence/mutations.md) change
an inner selector, project from a non-pair or select the wrong dependency.

A projection has no substitution cache. After trimming the environment
and checking the walk depth, [substitution](substitution.lyr) can return
the original projection on a variable if lookup leaves that same variable
and [the shared record check](arena.lyr) accepts the original fields.
A different variable needs its own projection. A pair can reduce the
projection, even inside another one. [Scope cases
240–248](../../../tests/compiler/evidence/usages.md#substituting-a-projection)
cover those paths.

## Source demand

[uses.lyr](uses.lyr) marks byte 2 of each clause input (`19`) as `1` (written usage) or `4` ([unannotated](#inferred-erasure)) before checking the body (levels and theorem outlines unmarked).

* **Active scope** (word at byte `16`, `0` at declaration/group boundaries): `check.lyr`/`signatures.lyr` pass old and new scope cell (`18`: name, entry, old scope) to the kernel on entry/exit of every binder (including dims and ctor params). Inserted-level copies are verified in order. Spending an inserted normal form stops at multiplier `0` (saving work on [shared path endpoints](../../../.x/bench/conversion.md); [cases 200–201](../../../tests/compiler/evidence/usages.md#active-scope-and-call-arguments)).
* **Required visits** (byte 3 of children): `synthesize` sets `1` on required children (`+`, `*`, orders, equalities, ascriptions, pair components/labels, call heads, projections—excluding module qualifiers—and clause/signature/path-line bodies) and requires all cleared on return (0 extra records). Call arguments are read from source before checking (`id {u := 0}` vs. `id {a := nat}`).
* **Lookups, multipliers, occurrences**: `kernel_uses.lyr` verifies local lookups by exact length/bytes (1-entry tail cache per cell `18`; inserted vars match exact key), advancing restricted marks `1 -> 2 -> 3` (unchanged in erased positions or order proofs). Active multiplier at byte `56` checks push/restore (ends at `1`); inline clauses save enclosing factor + 1 in fresh key position word and fold on lookup; `uses.multiplier` checks products immediately via `verify_scale`. Each runtime use of a restricted input writes one 20-byte record (`93`) linked from the local's position word; preparation verifies exact 1-to-1 forward/back links (`1` for `@ 1`/`@ q`, `0` for `@ 0`/order proofs). Even with `terms.honoured` stubbed to `true`, `demand` broken, or `uses.demand`/`occurrence`/`scaled` faulted, lookup marks, occurrences, and `verify_scale` still reject `x @ 1` in `0`/`x + x`/`x * 0 + x * 0` and `x @ 0` in `x * 0` (`E38@0`; [usages.md](../../../tests/compiler/evidence/usages.md#source-counts)).

### Local names during replay

[`kernel_names.lyr`](kernel_names.lyr) checks the head of each lexical cell
before using its position word for a saved answer from the fixed tail.
Zero means no answer, and a cell address names a match. A set high bit
records a miss with 11 bits of length and 20 of source offset. A longer
name or larger offset leaves a miss uncached. The source stays fixed
even when checking releases temporary records. A hit of either kind
requires equal lengths and equal bytes. Inserted variables use keys.

[`same_bytes`](syntax.lyr) reads a two- or three-byte slice from the
high bytes of a [little-endian word](../../.x/spec/s0/README.md) ending
at its last byte. Source starts at byte 64, so the word is in bounds even
at offset zero. Division discards all bytes preceding the slice. Longer
slices compare both end words, which can overlap, then any remaining middle.

After eight saved misses on a walk, a new miss leaves the slot free
for a local match. This bounds the work added by distinct global names
without losing reuse for locals later in the same body. A new scope
checks its head before reaching any old miss. Copies that extend the
tail with inserted levels start with clear position words. The
[replay test](../../../tests/compiler/evidence/editor.lyr) uses nine
distinct globals, then repeats an older local before shadowing it.

## Written quantities

Before extending scope in `bound`, the kernel re-reads each typed clause/function binder so annotations cannot be dropped (e.g., `| (x @ 0 : nat) -> x * 0` counted unrestricted): only annotation (`33`) permits a key usage, numerals match exact records (`@ 0` has a record; null = unrestricted), and names resolve by source bytes to the nearest `usage` local ([usages.md](../../../tests/compiler/evidence/usages.md#written-quantities)). Untyped inputs inherit from signatures verified by `verify_value`.

## Argument bindings

To prevent `f q x` substituting `0` for `p`, [`verify_argument`](kernel_calls.lyr) checks every argument binding (`25`) against `(original_key, arg, prev_env)` across neutral pending args, delayed bindings, and prefix replay; `verify_call` checks call (`32`) head/arg and empty result slot. Primitive `nat`/`usage` and primitive-typed functions/pairs with empty usage/label slots skip fresh keys ([usages.md](../../../tests/compiler/evidence/usages.md#argument-bindings)).

## Renaming under a binder

Before substituting under a binder, [`verify_parameter`](kernel_calls.lyr) checks the fresh key (or 0-offset level record) and [`bind_argument`](#argument-bindings) checks the environment entry so old `p` cannot map to `0` ([scopes probe](../../../tests/compiler/evidence/usages.md#renaming-under-a-binder)). If substitution turns a type parameter into an order (e.g. `is_prop (m ≤ n)`), [`named_input`](kernel_calls.lyr) wraps the fresh key in an [order-proof record](numbers.md).

## Comparing two binders

[`same_input`](substitution.lyr) checks domains, usages, and braces first (short-circuiting identical-self bodies and primitive tags). `convertible` tail-calls [`direct_binder`](kernel_calls.lyr) for older domains (matching primitives, [constant universes](terms.lyr), domain [copies](arena.lyr), or shared results); on [closed arrows](#rechecking-shared-terms) with `lag = 2`, this avoided stack overflow so `n = 2,048` (1,023 steps) and `n = 2,304` (1,151 steps, `E39` at `0e8a98a78d`) both reach `E38` ([controls](../../../tests/compiler/levels/README.md#controls)).

When opening both bodies, [`bind_both`](kernel_calls.lyr) saves the arena cursor, requires the first new record to be a variable matching the domain, and checks both bindings before opening ([probes](../../../tests/compiler/evidence/usages.md#comparing-two-binders)). [`compare_open`](substitution.lyr) threads both environments across nested function types ([space checks](../../../tests/compiler/evidence/usages.md#nested-function-types)) and [pair types](pairs.md) (`same_input` compares field names as written, including the final label stored in the last key; [nested pairs](../../../tests/compiler/evidence/usages.md#nested-pair-types)).

For `a -> ... -> a`, [`repeated_inputs`](arena.lyr) counts inputs only
when every domain and the result share one record older than every key
in an ordered graph. No input can occur in that record. The walk follows
strictly older arrows and stops at the domain itself, which can also be
an arrow. Each input after the first must be explicit with no written
usage. Conversion still compares the outer inputs and requires equal
nonzero counts. For domains that are themselves arrows the scan has no
fixed arity limit. For other domains it only looks for up to four inputs.
Check for a possible result in those four positions before inspecting
keys. A matching second input alone would start a walk at every suffix
of the 128 inputs in [`delayed_domains`](../../../tests/compiler/evidence/usages.lyr).
A longer chain with a non-arrow domain takes the general path.
See the [goal cases](../../../tests/dependent/goals/cases.jsonl)
for different arities, domains, results, braces and usages.

Taking the maximum of a rank with itself preserves it. Formation and
universe synthesis can reuse the domain check, but [replay](kernel_calls.lyr)
still extends every scope. [Row cases 21–24](../../../tests/compiler/evidence/mutations.md#repeated-inputs)
check for a duplicate key. Substitution opens the domain once and
[freshens each key](kernel_uses.lyr) in order. Until the arrows are rebuilt
from the inside out, fresh keys link backwards through their position words.
Each word returns to zero before the key enters an arrow. The
[editor test](../../../tests/compiler/lsp/imports.lyr) exercises 20 inputs
and 128 expansions in the smaller arena.

Keep `fresh_body` separate from `fresh_arrows` and keep the universe in `derive_body`
in a local. [C0](../../bootstrap/c0/core/calling-convention.md) reserves
frame space for each operand waiting across a call, including operands
in other branches of the same function. Holding more operands across
recursive calls can exhaust the stack on the
[1,025-input comparison](../../../tests/compiler/levels/replay.lyr)
before the checker reaches the result.

## Function eta

[Function eta](../../.x/spec/12-kernel.md#eta-for-functions) compares `| x -> e` against `f` at a fresh input (short-circuiting `| x -> f x` for distinct vars and ordinary `x`). Otherwise [`same_at_input`](kernel_calls.lyr) saves the arena cursor, verifies the first new record is a fresh variable, checks `f` is applied to it (or its level wrapper), and verifies the binding maps the clause key to that argument with empty tail ([usages.md](../../../tests/compiler/evidence/usages.md#function-eta)).

## Symbolic substitution

A nested induction can apply a map to the result of its inverse. When both
the induction and its argument have tag 51, [the arena](arena.lyr) keeps
the last substitution result in a cell (98) owned by the outer term.
The cell also names the environment and the round. A private pairing of
dimensions can use the same slot for a successful comparison. Before
replay, [the kernel](kernel.lyr) clears the slot on every induction and
checks all three fields. A cache hit never supplies a typing judgment.
With no pending substitution, `same_fields` compares the three fields
directly. Reentering `compare_open` for every child of a nested induction
can leave too little fuel for export after checking succeeds.
[Suite 92](../../../tests/compiler/evidence/path_theorems.lyr) requires the final
declaration and export trailer for [the five motives of PRF.SUM.161](../../.x/tests/evidence/sums/copied_squares.lyr)
and rejects a duplicated motive in place of the one for the outer sum.

When `substitution.rebind` renews a key, `kernel_uses.fresh_key` verifies the new usage: numerals/absent stay unchanged; names are looked up via `assigned` independently of [faces.lyr](faces.lyr) (first cell `25` with same key directly, call `32` binds lambda key only, unbound keeps key, never null; [usages.md](../../../tests/compiler/evidence/usages.md#symbolic-substitution)).

[Renewing a binder](substitution.lyr) still checks its key and usage.
When all children precede their parents, a body older than the key cannot
use it. The same holds for a projection with an older base, a universe with
an older level and a neutral call with both an older head and an older
argument. The cache fields of the call do not count as children. Only the
local binding is redundant. Apply the outer substitution to the body.
When [opening one binder](substitution.lyr) with no outer substitution,
return the body directly in these cases. Checking the argument and
recording the call still happen at the call site.
If byte 25 marks a forward reference, [keep the local binding](kernel_calls.lyr).
[Scope cases 221–228](../../../tests/compiler/evidence/usages.md#renewing-an-input)
check both paths.

[Argument bindings](faces.lyr) cache a lower bound on the keys in their list
in the position word of cell 25. Each extension takes the smaller of its key
and the bound for the tail. A saved call contributes its lambda key. A plain
binding has a zero bound, which propagates through all extensions.
A key strictly below the bound is absent. This lets the elaborator keep
a binder even when the list has more than 32 bindings. At the bound
the scan requests substitution immediately. It cannot choose a value,
since a newer binding may shadow the one that supplied the bound.
[Cases 232–239](../../../tests/compiler/evidence/usages.md#probing-a-long-environment)
check that an unfinished search still forces substitution. Equal keys
select the innermost binding. The independent lookup in
[`assigned`](kernel_uses.lyr) ignores the bound.

For the elaborator's [binder scan](terms.lyr), a whole subterm can
precede the bound. If byte 25 is clear, its children precede it too.
Charge one visit for the subterm and continue with its siblings.
An empty environment asks whether a term has any keys at all and has
no bound. A forward reference disables the shortcut, even for an
older record.
[Cases 254–255](../../../tests/compiler/evidence/usages.md#scanning-an-older-domain)
check a shared domain and a forward reference.

After [`verify_argument`](kernel_calls.lyr) checks the key, value and tail,
[`mark_usage`](kernel_uses.lyr) records a distance in byte 2 of the binding.
The distance counts 20-byte records back to the last binding in a run of
strictly decreasing keys. A larger head can extend the tail's run. If the
distance would exceed 255, try just the immediate tail. Zero means the
head alone. [`node`](arena.lyr) clears the byte on every allocation, so
plain bindings and reused slots start with no jump.

When the graph is ordered, [substitution](substitution.lyr) can also
skip the run if the whole term precedes its last key. Equality must
keep that binding. With byte 25 set, substitution keeps the entire
environment. The hot dispatches read the low tag byte directly.
[Suite 92](../../../tests/compiler/evidence/path_theorems.lyr) checks the
five motives again after importing `elim` and `type` separately.

If the requested key is smaller than the last key, every binding in the
run misses. Resume at the last binding's tail. Otherwise inspect the head
and its ordinary tail in order, preserving shadowing. A call ends the
search even when its evidence field points to a binding in a
[damaged example](../../../tests/compiler/evidence/usages.md#symbolic-substitution).

## Inferred erasure

Unannotated clause inputs track two states: `4` (unused) flips to `5` on first nonzero-multiplier lookup (including inserted args) or `chooses` path-endpoint demand. Preparation requires count `0` for `4`, nonzero for `5`, and permits bit-1 inferred zero only on `4`. Overloads check matching left/right arm flags at calls and declaration replay. Partial applications/induction renew keys via [`fresh_key`](#symbolic-substitution) requiring matching brace and inferred-erasure flags ([usages.md](../../../tests/compiler/evidence/usages.md#inferred-erasure)).

## What the kernel cannot see

The elaborator searches each chain up to an exclusive end. Duplicate
checks stop at the current binder, local and global searches at zero,
and inserted levels at one. [`find_name`](syntax.lyr) keeps the query
hash for one walk. A matching hash still requires `same_name` since
[`xα` and `x_a`](../../../tests/compiler/evidence/replay.lyr) have the
same hash and length. The walk retains no hash after lookup because
[`remember_entry`](terms.lyr) can overwrite it with a value.
For global names longer than four bytes, [`global_slot`](modules.lyr)
also mixes the source words into the bucket index. The editor recovers
the lexer hash from the source before using the same index to find a
[declaration and its references](../../../tests/compiler/evidence/editor.lyr).
[`kernel_names.lyr`](kernel_names.lyr) checks local spellings independently.

* **Reading & completeness**: parser misreads, omitted levels/implicits/overload arms, and omissions from `read_unit`/`check_unit`/[`finish`](calls.lyr) (delayed calls reconstruct intermediate steps in scratch).
* **Usage gaps**: parser grouping, binder/domain/arg choice, other fresh-key sites, arena cursor, non-requirement to infer `@ 0`, `same_bytes`/length/position accuracy, module qualifiers, original inserted-level chains, level/dim readers, and unvisited subtrees or reverted temporary multipliers hidden by [normal-form](../../.x/spec/12-kernel.md#usage-in-a-normal-form) computation.
* **Names, dialect, display**: elaborator owns duplicate declarations, global/prelude lookup (and shadowing `nat`), [dialect.lyr](dialect.lyr) (`S` skips dependent checking), and [display.lyr](display.lyr) truncation (`...`).
* **External TCB**: unproved calculus consistency (ch. 9–12), pinned boot [C0](../../bootstrap/c0/)/lowerer, process semantics (`alloc` zeros, bounds/OOM traps, `u32` wrap, `E39`), CLI file passing, [request filter](requests.md) arena isolation, and OS/hardware. The kernel is a second pass in the same process over the same arena.
