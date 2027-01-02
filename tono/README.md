# Tono

**Pre-alpha.** Standalone, proof-producing solver for the [solver contract](../lyren/.x/spec/13-solver.md). Imports no Lyren syntax, compiler, kernel, backend, libc, external solver, process, network, or global allocator—only [num.bits](../lyren/std/num/README.md#bits-of-a-word). All state lives in caller-owned regions (arena >= 156,032 bytes, command stream, output region); exhaustion returns a failure code and Tono never allocates.

Tono comprises four packages; [replay](replay/.config.lyr) has no dependency on `search`. Each module imports only modules above it in its own or earlier tables (no repeated module prefixes, e.g. `terms.kind`, `words.fail`).

| Package | Modules | Responsibility |
| --- | --- | --- |
| [problem](problem/.config.lyr) | [words.lyr](problem/words.lyr), [terms.lyr](problem/terms.lyr), [forms.lyr](problem/forms.lyr), [linear.lyr](problem/linear.lyr), [numbers.lyr](problem/numbers.lyr), [bounds.lyr](problem/bounds.lyr) | Little-endian words/arena, signature/sorts/DAG/facts/scopes, prefix forms/laws/constructors/paths, natural rows/eval, exact ints `< 2^240`, [rules 2/11/13](bounds.md) |
| [replay](replay/.config.lyr) | [rules.lyr](replay/rules.lyr), [replay.lyr](replay/replay.lyr) | Variable rules (laws, hypotheses, induction) and independent certificate replay |
| [search](search/.config.lyr) | [certificates.lyr](search/certificates.lyr), [search.lyr](search/search.lyr), [models.lyr](search/models.lyr), [countermodels.lyr](search/countermodels.lyr), [wrapping.lyr](search/wrapping.lyr), [differences.lyr](search/differences.lyr), [pivots.lyr](search/pivots.lyr), [simplex.lyr](search/simplex.lyr), [cases.lyr](search/cases.lyr), [paths.lyr](search/paths.lyr), [logic.lyr](search/logic.lyr) | Goal keys/cert writer, <=2-fact search/budgets, polynomial models/countermodels, 8-bit wrapping, difference chains, exact simplex/bounds/products, case splits, congruence closure/paths, Kripke countermodels |
| [tono](.config.lyr) | [solve.lyr](solve.lyr), [session.lyr](session.lyr), [main.lyr](main.lyr) | Law/induction/goal dispatch + cache, session wire format, batch process interface |

Replay shares only `problem` with `search`. Search replays each proof before returning, and clients should replay in a fresh session; to guard against shared-code bugs, the Lyren checker also requires confirmation by an independent [second replay](../lyren/audit/README.md) written from this page alone (update it whenever [certificates](#certificates) or rules change).

## Build and packaging

On Apple silicon, compile with [c0_wide](../lyren/bootstrap/c0/core/README.md#units-with-more-tokens) (`M` is the packed tool directory):

```sh
M="$(dirname "$(cat .work/boot-path)")/workspace-tools"
bash .x/join.sh tono/main.lyr > .work/solver.lyr
"$M/c0_wide" < .work/solver.lyr > .work/solver.b0
"$M/darwin_arm64" < .work/solver.b0 > .work/solver.o
/usr/bin/ld -arch arm64 -platform_version macos 13.0 13.0 \
    -syslibroot "$(/usr/bin/xcrun --sdk macosx --show-sdk-path)" \
    -lSystem -o .work/solver .work/solver.o
```

Run `"$(cat .work/boot-path)" exec tono/tests/parts.lyr` to check the minimum
arena and [forward inequalities](tests/inequalities/inequalities.lyr).
The [propagation regression](../tests/compiler/solver/README.md#missed-propagation-in-a-chain)
also exercises the same facts in reverse order.

On Linux x86-64, [native replay](../tests/compiler/solver/) builds the same unit, drives it via the [second client](../tests/solver/), and builds the 3 internal tests in [tests/](tests/). With workspace members `tono` and `std`, `lyr build //tono:solver` builds the solver (`--profile release` uses [Coda](../coda/arch/x64/README.md#measurements)) and `lyr build //tono:session` builds the B0 library used by the [Lyren prover](../lyren/prove/README.md).

External packages may access only the four `{pub}` functions (`run_session`, `run_words` in `session.lyr`; `word_at`, `set_word` in `words.lyr`) via direct dependencies on `tono:session` and `tono/problem:words`; referencing internal names like `open_arena` fails with `E26`.

## Calling Tono from a checker

[Goals of a program](goals.md) documents supported goals and timings. Public API:
- `set_word region i n` / `word_at region i`: write command word `i` / read output word `i`.
- `run_session arena input output` / `run_words arena input output n`: execute commands (all or first `n` words), returning output word count or `0` if `output` is too small.

Regions must not overlap (`arena` >= 156,032 bytes, larger holds more cache; `output` needs <= 2,052 words/solve, 2/replay, 3 trailing). Prior contents are ignored and nothing persists across calls; malformed inputs return failure codes. Calling `run_session` below >~40 host frames can exhaust runtime stack frames.

1. **Translate**: send [signature](#signature-1-version-1), sorts, variables (one per name and opaque subterm; share only if checker conversion equates them), terms, `assume` per local proof with stable ID, and goal last. Omitting inexpressible facts is sound. Declare [laws](#laws-and-constructors) for universally valid equations and declare constructors only when exhaustive.
2. **Solve** (command 11): status `1` = proved pending step 3 (word 2 = cert length, cert starts at word 4); `2`/`4`/`5` = open with candidate countermodel (never a negation proof); `3` = open (reason `1` = budget exhausted).
3. **Replay**: open a fresh session through the facts, send command 12 (`goal, len, cert`), accept only `12, 0`, then reconstruct the proof term for kernel checking (slots = declaration-order vars, 16–31 = induction vars; rule 8 = law application, 9 = bound hypothesis, 10 = eliminator, 11/13 = arithmetic/comparison lemmas, 12 = disjunction elimination).
4. **Undo**: keep one session across a scope using commands 9 (`push`) and 10 (`pop`).

Example for `i + 1 < n` ⊢ `i < n`: `[1,1,1]` (sig 1 v1), `[2,1]` (`i`=0), `[2,1]` (`n`=1), `[3,1,1]` (`1`=2), `[4,1,0,2]` (`i+1`=3), `[6,3,1]` (`i+1<n`=4), `[8,7,4]` (assume ID 7), `[6,0,1]` (`i<n`=5), `[11,5,14,4096,0]` (solve, rules 1–3, budget 4,096) -> `11, 1` with a 2-node cert citing fact 7 with weight 1.

Batch process (`main.lyr`): stdin frames are `<word_count> <words...>` (<= 16,384 words; truncated/oversized traps); each runs in a fresh session and outputs `<word_count> <output_words...>`.

## Session wire format

All values are little-endian `u32` words. Terms number from `0` and reference only earlier terms (acyclic DAG).

| Opcode | Command | Operands |
| --- | --- | --- |
| 1 / 2 / 3 | `signature` / `variable` / `constant` | `id, version` / `sort` / `sort, value` |
| 4, 5 / 6, 7 | `add`, `multiply` / `less`, `at most` | `sort, left, right` / `left, right` |
| 8 / 9, 10 | `assume` / `push`, `pop` | `stable_id, prop` / none |
| 11 / 12 | `solve` / `replay` | `goal, rules, budget, order` / `goal, len, cert_words` |
| 13 / 14 / 15 | `connective` / `element` / `apply` | `kind, left, right` / `path_term` / `fn_term, arg_term` |
| 16 / 17 / 18 | `sort` / `law` / `constructor` | `dom, cod` (or `0, 0`) / `var, path_or_law` / `var` |

Output word 0 = word count. `solve` appends `11, status, detail, cost, payload`:
- `1`: proof (`detail` = cert length).
- `2`: countermodel (`n_slots`, then `slot, value`; 1 word, or 2 words lo-first two's complement from v9).
- `4`: Kripke countermodel (`frame, n_slots, (slot, world_set)...`).
- `5`: [path model](#paths).
- `3`: unknown (`detail`: `1` budget, `2` unsupported, `3` no derivation in bounded search, `4` capacity, `5` cert failed self-replay, `6` no countermodel in proof-less theory, `7` conversion goal).

`replay` appends `12, verdict`. Rejected commands append `13, failure_code, cmd_index` and stop (`1` malformed, `2` ill-typed/unknown term, `4` capacity, `5` unsupported/repeated signature, `6` duplicate stable ID in scope, `7` pop without push). Complete streams end with `14, cmd_count`.

## Signature 1 version 1

Sorts: `1` exact naturals `< 2^28`, `2` wrapping 8-bit words, `3` propositions (comparisons require matching numeric sorts). Rule mask bit `2^r` enables rule `r` (`0` disables search):
- **v1**: rules 1 (assumption), 2 (natural linear combination), 3 (8-bit exhaustive) — mask `14`.
- **v2**: prop atoms (sort 3 vars) and cmd 13 (`9` falsity, `10` not, `11` and, `12` or, `13` implies).
- **v3**: abstract elements (sort 4), path proofs (sort 5 via cmd 14), cmd 13 (`14` `path a b`, `15` conversion), rules 4–7 (refl/sym/trans/cong; path proof needs mask `242`).
- **v4**: declared carrier/arrow sorts (cmd 16, sort `16+`) and application (cmd 15). Sorts are nominal (reuse arrow IDs); `pop` removes sorts declared since `push`; `path f g` works on functions.
- **v5**: laws (cmd 17), constructors (cmd 18), rules 8–10 (instance bit 256, hypothesis 512, induction 1,024; all rules mask `2,046`).
- **v6**: enables [differences](#differences) for natural goals (rules 1+2) while preserving v1–v5 costs.
- **v7**: natural constants up to `4,294,967,295` ([wide numbers](bounds.md#numbers)) and [rule 11](bounds.md#rule-11) (bit 2,048, mask `4,094`; v7–v8 replay only).
- **v8**: rule 12 (bit 4,096, mask `8,190`), enabling [case splits](#cases) on disjunction facts (rules 1, 2, 9, 12 = mask `4,614`).
- **v9**: sort 7 exact [integers](bounds.md#naturals-and-integers), [bounds](#bounds) search for rule 11 (mask `2,050`), 2-word countermodels, and [rule 13](bounds.md#rule-13) (bit 8,192, mask `16,382`). Used by the Lyren prover.
- **v10**: rule-13 search on natural comparison disjunctions (1 step for base rule, 2nd for 1-weight linear combination; v9 search order unchanged).

## Laws and constructors

Command 17 quantifies a variable once over a path or law (usable only in `assume`; uninhabited-sort guard requires the variable to appear outside laws in goal, fact, or constructor to be instantiated as an element). Command 18 declares constructors of a carrier (inputs: carrier or earlier sorts; declare all before induction; `pop` removes them).

[solve.lyr](solve.lyr) runs: (1) [path congruence closure](#paths), (2) left-to-right law matching in scope order (each attempt costs 1 step; repeats closure while joins occur), (3) single-level induction over goal variables in slot order (1 step/case, re-running step 2 with inductive hypotheses). Deliberate bounds: no nested induction (`m + n = n + m` needs `0 + n = n` and `suc m + n = suc (m + n)` sent as laws), left-hand patterns <= 16 levels mentioning all law vars, <= 256 applications compared per attempt, <= 64 instances/hypotheses per search. Unproved goals return status 3 (`3`/`4`/`1`), never a model.

| Goal (from `+` equations) | Cost | Nodes |
| --- | --- | --- |
| `0 + n = n` / `suc m + n = suc (m + n)` | 47 / 92 | 9 / 17 |
| `m + n = n + m` (with both above as laws) / `(m + n) + k = m + (n + k)` | 108 / 185 | 17 / 22 |

## Paths

[paths.lyr](search/paths.lyr) closes path facts under congruence over <= 126 distinct subterms (1 step per fact or visited application). Joins form a reason tree; certificates split walks in half for logarithmic depth and prove each path once. No rule equates distinct proofs of `path x y`, and conversion goals fail immediately with reason `7`. Closed unproved path goals return status `5` (point count + 4 words/point: `1, slot, 0, class` or `5, fn_pt, arg_pt, class`) unless a non-path fact is in scope (status 3, reason 3).

Non-comparison goals go to [logic.lyr](search/logic.lyr), which searches upward-closed valuations on 4 Kripke frames (1-world, 2-chain, 3-chain, root + 2 incomparable worlds; 1 step/model) for intuitionistic countermodels (exhaustion returns reason `6`, never truth tables).

## Search

Every attempt costs 1 step in stable order (budget `0` allows none; completion order `1` evaluates reverse while still reporting earliest success and charging up to it). Natural candidates: no premise (`0`), each single fact (`j + 1`), then pairs `j < k` (`w1` in `1..8`, minimal `w2` leaving `E - w1*P1 - w2*P2 >= 0`; total `n + 1 + n(n-1)/2`, so `i < j, j <= n ⊢ i < n` costs 4 steps).

### Differences

Under v6+, open unit-difference natural goals (`<=1` coeff `+1`, `<=1` coeff `-1`) go to [differences.lyr](search/differences.lyr) (step 1 of [Ch. 13 search](../lyren/.x/spec/13-solver.md#search); 1 step/fact or `0 <= v`). Examples: `i < n` from 3 facts (cost 10, 5 nodes); `a <= p` from 15 facts (cost 136, 29 nodes). If unproved, negating the goal produces a countermodel (unless non-difference facts fail or values hit `2^28`, falling through to [bounds](#bounds) or assignments; contradictory facts stop with reason `3` before v9).

### Bounds

Under v9+, open natural goals and all integer goals go to [bounds search](bounds.md#search) (exact simplex with division, contradictions, products, and arbitrary shapes/constants).

### Cases

Under v8+ (naturals) and v9+ (integers), [cases.lyr](search/cases.lyr) splits the first disjunction-of-comparisons fact recursively (up to 64 active sides; deeper -> reason `4`; mixed non-comparison disjunctions stay unsplit -> reason `2`). Each case pays 1 step + pairs + differences/bounds ([Ch. 13 cases](../lyren/.x/spec/13-solver.md#cases)). Examples: `m < n` from `m <= a ∨ m <= b, a < n, b < n` (cost 27, 8 nodes); `i < n` from `i < n ∨ n < i, i <= n` (cost 18, 7 nodes).

### Assignments

Without a proof, search tries <= 16 key values (`0, 1`, range max, constants ± 1; plus `-1`, min for ints) up to 256 assignments (1 step each), then enumerates naturals `0..max_const+1` (capped at 256 from v9+). For <= 2 eight-bit variables (256 or 65,536 assignments), search writes a rule-3 cert directly if budget permits and enumerates only if replay rejects. Sweeps of 256 use finite second differences for degree-<=2 polynomials ([linear.lyr](problem/linear.lyr); [models.lyr](search/models.lyr) for v9+ naturals/ints).

Cached proofs key on `(rules, goal_form, in-scope facts + stable IDs)`; hits replay and charge stored cost (smaller budgets search cold); `pop` truncates entries since `push`.

## Certificates

Format: `version 1, sig_id, sig_ver, node_count, nodes...`. Each node has `rule, n_premises, premises, n_params, params, concl_len, conclusion` (prefix forms with var slots; premises strictly earlier; last node = goal). Verdicts: `0` valid, `1` malformed, `2` premise not earlier, `3` unknown rule, `4` foreign assumption, `5` failed rule check, `6` other goal, `7` other signature, `8` leaked open hypothesis/free variable. Invalid certificates never fall back to search.

Pre-rule checks (protecting against stale node rows from prior replays): version 1, matching sig/ver, 1–64 nodes, <= 64 premises/node, in-bounds lists, well-typed proposition/law filling `concl_len`, earlier premises, clean node row.

| Rule | Min ver | Premises | Params | Replay check |
| --- | --- | --- | --- | --- |
| 1 assumption | v1 | 0 | 1 (`id`) | In-scope fact with `id` matches conclusion word-for-word |
| 2 natural linear | v1 | Natural cmps | 1/premise | `concl - Σ wᵢ·Pᵢ` has no negative entry |
| 3 8-bit cases | v1 | 8-bit cmps | 0 | All assignments (<=2 vars) satisfying premises satisfy conclusion |
| 4–7 path refl/sym/trans/cong | v3 | 0 / 1 / 2 / 2 paths | 0 | Equal sides / swapped / chained / congruent applications |
| 8 instance | v5 | 1 law | 0 | Consistent sort-checked substitution for every listed law var |
| 9 hypothesis | v5 | 0 | 0 | Path (v8+: or cmp/disjunction); leaves node open |
| 10 induction | v5 | 1/constructor (>=1) | Var slot + case input slots | Distinct cert vars (16–31) unused in claim; open hyps match case inputs; induction var stays free |
| 11 [bounds](bounds.md#rule-11) | v7 | Nat (v9+: int) cmps | 4 words/term | `-1 - Σ terms >= 0` (no slot factors for ints) |
| 12 cases | v8 | 3 (disj + 2 goals) | 0 | Left/right side hyps close only in their respective premise |
| 13 [one of two](bounds.md#rule-13) | v9 | 0 | 0 (v10: 0–1 nat weight) | Disjunction of 2 nat or 2 int cmps; 2nd holds when 1st fails |

Final node must equal goal word-for-word with no open hypotheses and only [problem variables](#laws-and-constructors) free (tested by [wire checks](../tests/solver/README.md#wire-checks) and [changed certificates](../tests/solver/README.md#changed-certificates)). The [Lyren kernel adapter](../lyren/compiler/dependent/solver/solver.lyr) rebuilds certificates into kernel-checked terms ([kernel.md](kernel.md), [what the kernel lacks](kernel.md#what-the-kernel-lacks)) and needs no [second replay](../lyren/audit/README.md).

## Limits

- **Arena & search**: 16 var slots, 256 terms, 64 facts, 16 scopes, 64 cert nodes, 16 constructors, 16 cert vars (slots 16–31), 64 term levels, 1,536-word cache key. Combinations of >2 facts need v6; pair `w1 < 9`. Worst-case 64 facts × 16 vars = 2,081 candidate + 1,360 difference + 1,377 countermodel steps (fits in 4,096). Bounds search caps at 96 rows × 32 columns; countermodels fit `u64` / `i64`.
- **Fuel**: [main.lyr](main.lyr) requests 6 MiB (30B fuel units). Worst of 1,904 random problems (<=60 facts, 4,096 steps) took 6.4B (~0.16 s); worst of 947 at 16,384 steps took 19.6B. Exhaustion exits 1 without answering. 60-level 32-bit products take ~10M units/assignment; 2-var 8-bit takes 0.02–0.3B (1.2B for 3-way product).
- **Theory scope**: Kripke countermodels <=3 worlds (no prop proofs); functions operate on abstract elements only; no fractions, >8-bit wrapping words, or 3-var products (all [Ch. 13 linear arithmetic steps](../lyren/.x/spec/13-solver.md#steps-of-linear-arithmetic) implemented).
- **Footprint**: ~260 KB source / 45,900 tokens (wide compiler / [lyr build](../lyren/build/README.md#limits-of-a-target) cap: 2,883,583 bytes / 585,982 tokens); ~49,700 instructions (caps: 653,000 native, 65,536 Wasm).
