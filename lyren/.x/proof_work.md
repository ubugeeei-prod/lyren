# Which proofs reach a program?

A theorem can mention a transparent function in the dependent dialect. A
[lemma in a full program](../elaborate/propositions.md#lemmas) can use arithmetic
on its inputs, but it cannot yet use even a call of the identity function in
the same file. That distinction matters before adding ways to write more proofs.

## A call in a claim

After `./x boot`, run these from the root. The [five checks](../../tests/elaboration/refusals/claims/transcript.txt)
also run in the CLI refusal suite.

```sh
lyr=$(cat .work/boot-path)
cd tests/elaboration/refusals/claims
"$lyr" check --dependent call.lyr
"$lyr" check --dependent changed.lyr
"$lyr" check same.lyr
"$lyr" check wrong.lyr
"$lyr" check call.lyr
```

| Input | Observation on 1d98616eb0 with the new examples |
| --- | --- |
| [Call](../../tests/elaboration/refusals/claims/call.lyr), dependent | `keep x = x` checks by reduction, exit 0 |
| [Changed body](../../tests/elaboration/refusals/claims/changed.lyr), dependent | Returning zero makes the claim false at 1. E38, exit 1 |
| [Same input](../../tests/elaboration/refusals/claims/same.lyr), full | `x = x` checks, exit 0 |
| [Wrong claim](../../tests/elaboration/refusals/claims/wrong.lyr), full | `x = 0` fails at 1. N30, exit 1 |
| Call, full | N31 at `keep`, exit 2. The checker cannot decide this claim yet |

Start with this pair of bodies. It keeps the type and even the source of the
claim fixed, and avoids confusing exact arithmetic in a proposition with
wrapping arithmetic in a program. When the full checker can check the call,
require the changed body to fail there too. Check an opaque definition and
one with an effect before extending reduction to more functions.

## Order of work

These are the dispositions of [#10971](https://github.com/lyren-lang/lyren/issues/10971),
with what has landed since.
They order work under the [existing contracts](spec/contracts.md). They grant no
new reduction, syntax or authority. Apply the [three measures](spec/00-design.md#three-measures)
to each step. A proof should work for user definitions, show which evidence it
uses and leave no work in the program when its use is erased.

### A. Programs

- **A1 · Later.** First give the checker and the proof reader the same resolved
  definition, type and visibility. Permit unfolding only in the
  [total fragment](spec/09-types.md#stages). Compare the generated code with
  and without an erased claim.
- **A2 · Later.** Import [proof modules](../compiler/dependent/modules.md) into
  a program once both readers agree on levels, exports and axiom grants.
  A private helper must stay private across the import.
- **A3 · Later.** Recursive lemmas need the [decrease check](spec/08-recursion.md)
  for the whole group. Refuse a cycle that passes its input unchanged.
- **A4 · Later.** Before matching indexed families in full, track the index
  equations local to each arm. Compare the [dependent rules](../compiler/dependent/sums.md#parameters-and-indices)
  with [TYP.REC.074](tests/types/recursion/results.lyr).
- **A5 · Later.** Extend [specialization](../compiler/dependent/specialize.md)
  beyond its single word entry after imported bodies and their erased uses
  can be replayed together. Compare results with the checked closed unit.
- **A6 · Done** for [return facts](../elaborate/promises.md) about a number or a
  state in a lent place, within a module. A caller loses what a call may have
  written and gets what its function promises. Later: callers without a promise
  of their own, recursion, records and [other modules](spec/18-interfaces.md#interface-contracts).

### B. Writing a proof

- **B1 · Done** in the dependent dialect, by [`simp (p, q)`](../compiler/dependent/search.md#rewriting)
  ([#11002](https://github.com/lyren-lang/lyren/pull/11002)). The kernel checks
  the resulting term. Only the arguments are rules, each from left to right, so
  an equality that is in scope but not named [rewrites nothing](tests/evidence/search/simp.lyr).
  **Later:** report the rule, direction and instantiated premises of each step,
  and rewrite under [chapter 13](spec/13-solver.md) in a full program, where the
  word has no meaning yet (`N30`).
- **B2 · Done** in the dependent dialect, by [clauses with patterns, `match` and
  recursion](../compiler/dependent/matches.md). They become inductions, and the
  kernel checks these. The cases compare [a match](tests/evidence/clauses/patterns.lyr)
  and [a recursion](tests/evidence/clauses/recursion.lyr) with a handwritten term,
  and have a missing arm and [a wrong result index](tests/evidence/clauses/indices.lyr).
  A call can go [down several steps](tests/evidence/clauses/parts.lyr), as in `fib`.
  **Later:** mutual recursion, guards, local definitions, and patterns for nested
  types.
- **B3 · Done** for linear facts about `nat` in the dependent dialect, by
  [`omega`](../compiler/dependent/search.md#numbers) (#11002). It writes a term
  over `nat` that the kernel checks. **Later:** extend the search to words and
  integers when the client can reconstruct a term in the exact carrier. A
  natural identity alone cannot settle overflow, so `omega` [refuses](../compiler/dependent/search.md#limits)
  a goal about `u32` (`E71`). A full program does not have the word yet.
- **B4 · Later.** Wait for [kernel replay](../../tono/kernel.md) of the word
  operations and a checked translation of the goal. A solver answer alone
  cannot discharge it.
- **B5 · Later.** Give existential notation the [truncated meaning](../std/proof/logic.md)
  of chapter 9 once elaboration can enforce its elimination rule. A plain pair
  would let a program project the witness.
- **B6 · Later.** Search statements once the editor has an index of visible
  declarations for the [queried revision](spec/55-laws-and-goals.md#open-goals).
  Recheck suggestions in the local context.
- **B7 · Later.** Use [greatest fixed points](../std/proof/coinduction.lyr) now.
  Equations for partial computations need a separate account of their domain
  before a proof can use them. Divergence cannot justify conversion.
- **B8 · Done** in the dependent dialect, by
  [`grind (p, q)`](../compiler/dependent/search.md#classes-lemmas-and-cases). It joins
  equal terms, lemmas, a few cases and `omega`, gives the terms of a commutative ring
  normal forms, and writes a term that the kernel checks. **Later:** equations as rules
  inside a normal form, so that `1 + 1 = 0` gives `x + x = 0`.

### C. Libraries

- **C1 · No** to a theorem count as a goal. Choose the next abstraction from
  a proof that needs it, following the [mathematics plan](../../.github/GOALS.md#mathematics-in-the-dependent-dialect).
- **C2 · Later.** Promote a theorem from the [tests](../../tests/dependent/theorems/README.md)
  when a second client needs its statement and it has a public interface
  with audited assumptions. Keep an independent client test.

### D. Extensions

- **D1 · Later.** Generalize the [macro stage](../elaborate/notation.md#what-runs-today)
  once expansion tracks each declaration's identity, types and source spans.
  Test shadowing and two expansions in one unit.
- **D2 · Later.** Start with an option dictionary after implementing
  [smaller normalized keys](spec/18-interfaces.md#implicit-bindings).
  Reject cycles and ambiguous premises. Keep explicit selection available.
- **D3 · Later.** Derive functions for sums after the [description](spec/40-reflection.md)
  exposes every required constructor and payload with permission. Test a
  hidden constructor and a payload that lacks the requested operation.
- **D4 · Later.** Share [operator resolution](../elaborate/notation.md) when
  dependent terms can retain the resolved head and its scope through replay.
- **D5 · No** to unrestricted access to the elaborator. Use typed, scoped
  [reflection](spec/40-reflection.md) and recheck generated terms. A private
  declaration must stay hidden even in an error.

### E. Tools

- **E1 · Later.** Keep [local resolution](../build/packages.md) until acquisition
  can validate a pinned artifact and reproduce the build offline under
  [chapter 44](spec/44-packages.md).
- **E2 · Later.** An editor evaluation needs an explicit run request, a fixed
  revision, limits and host isolation. Opening a document must run nothing.
- **E3 · Later.** Reuse the [goal reporter](../compiler/dependent/goals.md) when
  another client can cancel queries and discard replies to older revisions.
  Check these against the [existing view](../goals/README.md#outdated-answers).
- **E4 · Later.** Extend [rename](../lsp/rename.md#limits) when the server can
  enumerate all affected uses at one revision and check every edited binding
  for capture. Decline the whole edit if a file is missing.
