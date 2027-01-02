# Proof experiments

From the root on Apple silicon or Linux x86-64, run `./x boot`, then:

```sh
"$(cat .work/boot-path)" exec --native tests/experiments/run/main.lyr
```

Pass issue numbers after `--` (e.g., `-- 4072 4076`) to select experiments; CI runs all of them and expects `PASS` lines and exit 0. [long.lyr](run/long.lyr) runs slower suites (`tags`, `history`, `sharing`) the same way. Each experiment writes `.work/experiments/report.txt` and diffs it against [reports/](reports/); these experiments alter no compiler policy or library implementation.

## [3988](https://github.com/lyren-lang/lyren/issues/3988) · Growth failures

Run `-- 3988`. [grow.lyr](grow.lyr) starts with 0 or 1 item in a 7-slot arena (capacities 1, 2, 4 exhaust it; 5th push fails, or `make` fails at zero-based `stop`, both returning `oom`). The model intersects the weak-rule length interval with each guarantee: a [refused push](../../lyren/.x/spec/46-library-laws.md#items-in-place) drops new items, while a [failed callback](../../lyren/std/vec.md) keeps earlier items. In [reports/3988.txt](reports/3988.txt), 5 inputs are `uncovered` by the weak rule alone; forcing rollback on every `oom` yields 3 `conflict`s (none on 1st-call failure). Evaluator and native code agree on all 8 inputs with 0 `violation`s (status and length only).

## [3992](https://github.com/lyren-lang/lyren/issues/3992) · Owners across grow

Run `-- 3988 3992`. [releases.lyr](releases.lyr) starts with item 9 and grows by 3 or 4 items in a 7-slot vec arena; each item owns a strong ticket whose destructor prints its number. Across 6 trials ([reports/3992.txt](reports/3992.txt)): on push failure at index 4, the vec releases 3, 2, 1 then the failed push releases 4 (caller keeps 9); on `make` failure (`fail make 4`), caller keeps 9, 1, 2, 3 ([vec.md](../../lyren/std/vec.md)). On [scope exit](../../lyren/.x/spec/26-destruction.md#exit-paths), tickets drop in reverse order; evaluator and native runs must match exactly (payload destruction only).

## [4071](https://github.com/lyren-lang/lyren/issues/4071) · Search contracts

[search.lyr](search.lyr) compares `vec.search` against a backwards scan across all 35 sorted rows of lengths 0–4 over `{0, 1, 2}` (3 keys each). Both satisfy the weak law; the backwards scan violates the [first-match law](../../lyren/.x/spec/46-library-laws.md#items-in-place) 30 times (first witness: key `0` in `[0, 0]`, indices 0 vs 1). Evaluator and native runs must agree.

### When keys hide an error

Run `tags`. [tags.lyr](tags.lyr) encodes item `i` as `3 * i + key` so operations see only keys while independent scans check exact order across all 364 rows (lengths 0–5, keys `{0, 1, 2}`) plus 32 threshold cases (4 patterns × lengths 12, 13, 19–21, 39–41). All 4 library operations pass; deliberate mutations fail as follows:

| Change | Visible from keys alone | Extra rows caught by tags | Total |
| --- | ---: | ---: | ---: |
| Reverse input before stable sort | 0 | 380 | 380 |
| Keep the last item of each run | 0 | 286 | 286 |
| Reverse the retained items | 201 | 159 | 360 |

Output columns are length, base-3 input code (LSB first), sort, unstable sort, dedup, retain; length 2 code 0 exposes all three mutations (unstable sort reordered ties on 21 inputs, intentionally unconstrained). [edges.lyr](../stdlib/vecs/edges.lyr) pins the [first-in-run rule](../../lyren/std/vec.md) using tens digits (`10, 20, 12` for `10, 11, 20, 21, 12, 13`).

## [4072](https://github.com/lyren-lang/lyren/issues/4072) · Window validation

[run/window.lyr](run/window.lyr) feeds [run/graphs.lyr](run/graphs.lyr) 5-block graphs (`G`, `M`, `J`, `W`) proposing to replace `x + 3 < n` with `1`: `G` dominates with both tests; `M` branches on a flag instead of `3 < n`; `J` lets the flag bypass `3 < n`; `W` replaces `x < n - 3` with the flag. Over all byte pairs, `x < n - 3` has 759 counterexamples unguarded and 0 guarded.

The runner `cmp`s 32-bit `ranges` output byte-for-byte (proposal in `G`, input in `M`/`J`/`W`), verifies all 12 modules, and compares 9 executions per graph (`x = n = 0`, flag `1` witnesses `M`/`J`; `x = 1, n = 4`, flag `1` witnesses `W`). [Suite 52](../compiler/coda/graph/README.md#passes) compiles [the window generator](window/driver/main.lyr) with C0 and compares wrapping bytes in [window/model.lyr](window/model.lyr) (listed in [inputs.lyr](../compiler/inputs.lyr)).

The [driver package](window/driver/.config.lyr) selects S0 for the generator. Leave the command dialect unset so the model and imported arithmetic keep their own dialects. Experiment 4072 compares both generators for each shape (`G`/`M`/`J`/`W`) before assembly. Only matching inputs, proposals and validation messages reach the wire checks and report. To run just the twelve text comparisons, use [run/window_cases.lyr](run/window_cases.lyr).

```sh
"$(cat .work/boot-path)" exec --native tests/experiments/run/window_cases.lyr
```

## [4073](https://github.com/lyren-lang/lyren/issues/4073) · Mutation of library laws

Run `-- 4073`. Taking prefixes of [numbers.lyr](../../lyren/std/proof/numbers.lyr), 14 single-part mutations yield 3 ill-typed statements (`E37`) and 11 well-formed statements, of which 7 pass with the unchanged proof (3 equivalent, 4 weaker). [law_witnesses.lyr](law_witnesses.lyr) models each law over `0..8` (divisors from `1`) in both evaluator and native runs:

| Original law | Weaker statement accepted by proof | Newly allowed answer | Rows |
| --- | --- | --- | ---: |
| `minus_law` | Require `d + y = x` only if `y < x` | `x = y = 0, d = 1` | 72 |
| `remainder_below` | `r ≤ k` | `n = 0, k = 1, r = 1` | 72 |
| `remainder_below` | `r < k + quotient n 8` | `n = 8, k = 1, r = 1` | 8 |
| `quotient_most` | `k * q ≤ n + k` | `n = 0, k = 1, q = 1` | 71 |

The 3 equivalent changes (`r < k` ↔ `r + 1 ≤ k`, `a ≤ b` ↔ `a < b + 1`) are proved equivalent by the dependent checker. All 3 stronger statements fail (`y ≤ x + 1` -> `E37`; `r + 1 < k` and `k * q < n` -> `E38`); dropping `k` (`q ≤ n`) also fails (`E38`) despite being weaker (`n = 1, k = 2, q = 1`; proved from `1 ≤ k`). [run/witnesses.lyr](run/witnesses.lyr) diffs `.work/experiments/law_cases.txt` against [reports/law_cases.txt](reports/law_cases.txt) (223 rows, 215 distinct; the 8 rows of row 3 overlap row 2).

## [4074](https://github.com/lyren-lang/lyren/issues/4074) · Timing of corrective feedback

[phases.lyr](phases.lyr) (input `I` immediate / `D` deferred) checks 4 bit-triple proposals (0: id, 1: swap 0-1, 2: swap 1-2, 3: outer swap correction) against a reversal table (8 checks + 8 replays each). `I` runs `0313` (10 distinct witnesses); `D` runs `0123` (16 witnesses, including those 10); both have 0 misses.

Run `-- 4073 4074` (or `-- 4074` using saved cases) to verify saved witnesses analytically (e.g., relaxed `quotient_most` admits `floor(n / k) + 1`). Replacing `r ≤ k` with `r < k + quotient n 8` eliminates `n = 0, k = 1, r = 1` but leaves 8 passing witnesses at `n = 8`; the 3 equivalent successor forms reject all 223 saved answers.

## [4075](https://github.com/lyren-lang/lyren/issues/4075) · Reuse a checked rotation

[rotation.lyr](rotation.lyr) proves 1-turn triple rotation; [run/rotations.lyr](run/rotations.lyr) extends it to 2–5 turns (trying 1 turn too few -> `E38`, then retrying). Restarting from seed takes 19 dependent checker calls; resuming keeps checked source and saves `1+2+3+4 = 10` calls (9 total), producing byte-identical outputs (`1P` is also checked separately outside both budgets).

[turns.lyr](turns.lyr) emits proof (`P`) and executable (`E`); invalid inputs (`0E`, `6P`, `1X`, `2`) exit 1 with empty stdout and `lyr: The tool stopped early.` on stderr. Inspect a candidate via:

```sh
lyr=$(cat .work/boot-path)
printf 3P | "$lyr" exec --native tests/experiments/turns.lyr
```

[split.lyr](split.lyr) checks each executable and `vec.rotate 2` against [Ch. 46](../../lyren/.x/spec/46-library-laws.md#items-in-place) on all 8 bit triples + `(2, 5, 7)`: 1/3/4 turns miss 7 cases, 2/5 turns match all 9; evaluator and native agree.

## [4076](https://github.com/lyren-lang/lyren/issues/4076) · Costs of a sum of facts

[facts.lyr](facts.lyr) emits little-endian frames (e.g. `16DT` = rule-2 sum of 16 distinct `xᵢ ≤ 1`, tight bound; inspect with `printf 16DT | "$lyr" exec --native tests/experiments/facts.lyr | od -tx1`). Both replays accept 13, 14, and 16 inputs. `history` builds the `17dec0c9f` adapter ([kernel.md](../../tono/kernel.md#what-the-kernel-lacks)), which checks 13 and hits `E39` at 14/16 (current adapter checks all 3; 1 node cited 16× passes both; bound 15 fails replays `51` and kernel `E37`).

[terms.lyr](terms.lyr) emits proof bodies for `n * x ≤ k` given `x ≤ 1` (`NNKK{E|S|R}`, e.g. `0807S`; [run/costs.lyr](run/costs.lyr) checks that bad `0808X`/`0808` exit 1 with `lyr: The tool stopped early.`): `E` repeated addition, `S` checked doubling lemma, `R` [reflection](reflect.lyr) on `n ≤ k` (all kernel-checked).

| Method | `n = 8` | `n = 16` | `n = 32` | `k = n` / `k = n − 1` |
| --- | --- | --- | --- | --- |
| Explicit (`E`) | 29 / 112 | 61 / 146 | 125 / 210 | `K` / `E38` |
| Double (`S`) | 40 / 212 | 53 / 227 | 67 / 241 | `K` / `E38` |
| Reflect (`R`) | 20 / 2098 | 22 / 2102 | 22 / 2102 | `K` / `E37` at 8, `E39` / `E39` above |

Sizes are body / complete UTF-8 source bytes (not peak arena usage; [wide checker](../../lyren/compiler/dependent/README.md) holds 191,557 records, 200 levels).
The complete reflection source includes the comparison definitions and all of [reflect.lyr](reflect.lyr), including whitespace.

### When sharing changes the verdict

Run `sharing` (short 4076 checks [weight_cases.lyr](weight_cases.lyr) + [solver.lyr](solver.lyr)). Two temporary adapters print source bytes; one adds [weights.lyr](weights.lyr) to merge consecutive identical rule-2 premises before unsigned overflow. For depth-`d` doubling (`2ᵈx ≤ 2ᵈ` citing the prior step twice):

| Depth | Replays | Original bytes & result | Grouped bytes & result |
| --- | --- | --- | --- |
| 6 / 7 / 9 | `00` | 3649 `K` / 6165 `fuel` / 21249 `fuel` | 1364 `K` / 1400 `K` / 1468 `K` |
| 10 / 11 | `00` | 24000 `U8` / 24000 `U8` | 1506 `K` / 1542 `K` |
| 12 / 13 | `01` | 24000 `U8` / 24000 `U8` | 1578 `K` / 1614 `fuel` |

`fuel` = 20B steps; `U8` = source buffer full; at depth 12 the [second replay](../../lyren/audit/nodes.lyr) hits its 4,096-visit limit (8,191 needed). Lowering the bound by 1 or changing the first weight to 2 fails all checks at depths 1–13. Citing the initial fact directly with weight `2ᵈ` takes 1,221 bytes at depth 12 and passes all 31 powers `2..2³¹` (all 31 lowered bounds fail). Across 153 [solver scenarios](../solver/README.md), all 93 phase-B adapter results were identical in both builds, so production printing remains ungrouped.

## [4077](https://github.com/lyren-lang/lyren/issues/4077) · Reuse under changes of contract

[reuse.lyr](reuse.lyr) compares 6 guarantees on total functions `{0, 1, 2} -> {0, 1, 2}`: identity, `+1` identity, `y ≤ x`, `y ≥ x`, identity on `{0, 1}`, and unconstrained (first two equivalent; bounds incomparable; restricting preserves identity). Run `-- 4077` across all 32 [withdrawal masks](../../lyren/.x/runner/artifacts/withdrawals.lyr), cross-checking incremental intersection against fresh search over all 27 functions (subject/observation mismatches always miss; unknown traces stay unresolved).

Same guarantee on both routes: 20/36 implications × 5 surviving masks = 100 reuses in 1,152 decisions. Independent guarantees + target (6 × 6 × 6 × 32 decisions, 100% agreement):

| Surviving proofs | Masks | Reuses per mask |
| --- | ---: | ---: |
| Both | 1 | 172 |
| Arithmetic alone / Kernel alone | 1 / 3 | 120 / 120 |
| Neither | 27 | 0 |

10 of 652 valid reuses require both proofs (e.g., `y ≤ x` ∧ `x ≤ y` -> identity; losing kernel allows constant 0 at `x = 1`). Naive single-route survival would permit `172 × 5 = 860` reuses (208 unsound). [Suite 59](../compiler/models/README.md) runs [contracts.lyr](contracts.lyr) with the [cache model](../../lyren/.x/tests/models.md#cache-model) via the [native replay](../compiler/native/README.md#run-chosen-suites) (`--only "59" 1` on Linux x86-64; [artifacts.txt](../compiler/models/artifacts.txt) records 6 leases in 64 queries; dropping the 2nd arithmetic check corrupts masks 4 and 12).

## [4078](https://github.com/lyren-lang/lyren/issues/4078) · What a certificate proves

Run `-- 4078`. Sends [handwritten frames](facts.lyr) to [Tono](../../tono/README.md#certificates), [second replay](../../lyren/audit/), and [kernel adapter](../../tono/kernel.md). [reports/4078.txt](reports/4078.txt) lists both replay verdicts (`0` = accept) and the kernel verdict.

### Assumptions and weighted sums

[rules.lyr](rules.lyr) models rule 1 (key transport) and rule 2 (`combine`/`surplus`: `x ≤ u`, `y ≤ v` -> `a*x + b*y ≤ t` when `a ≤ m`, `b ≤ n`, `m*u + n*v ≤ t`). In `Wnkw`, facts are `x ≤ 1`, `y ≤ 1`, weights `2` and `w`, goal `2*x + n*y ≤ k`:

| Case | Proposed step | Replays | Kernel |
| --- | --- | --- | --- |
| `A12` / `A22` / `A13` | Cite key 1 for `1 ≤ 2` / key 2 / key 1 for `1 ≤ 3` | `00` / `41` / `41` | `K` / `E32` / `K` ([counting](../../lyren/.x/spec/12-kernel.md#proofs-of-orders)) |
| `W131`, `W020`, `W031`, `W141`, `W242` | Valid weighted sums (`2x+y≤3`, `2x≤2`, surplus `y`/`1`, weight 2) | `00` | `K` |
| `W121`, `W130`, `W241` | Bound 2, zero weight on `y`, or `1 − y` surplus | `51` | `E37` |

### Coverage, recovery, and refinements

- **Rule 13 coverage**: `Cwkm` ([rule 13](../../tono/bounds.md#rule-13)) claims `x < m` or `k ≤ w*x` (requires `k ≤ m` and `1 ≤ w`). [coverage.lyr](coverage.lyr) proves the claim holds for all natural `x` **iff** `k ≤ w*m` (for `w = 1`, recovers [audit/README.md](../compiler/audit/README.md)). Example: `C232` (`x < 2` ∨ `3 ≤ 2*x`) fails rule 13 but `beyond` proves it (`3 ≤ 4`; `4` passes, `5` leaves a gap at `2`).
- **Recovering refused steps** (version 9 control): splitting on `compare m x` leaves `m ≤ x` -> `k ≤ w*x` (`Rwkmq` with weight `q = w`; `R2422` succeeds, weights `1`/`3` fail). Across all `8³ = 512` triples (`0..7`, batch `B`, [run/replays.lyr](run/replays.lyr)): 252 accepted by rule 13, 114 refused by rule 13 but accepted by `R`, 146 refused by both. For all 260 refusals, `decisions.lyr` generates a dependent proof (via `split`) or refutation (via `necessary` at `x = m`); all 260 check together (mutating `C242` gives `E37`; mutating `C252` gives `E38`).

### Searching the original goal

Mode `S` sends all 512 disjunctions to Tono under signature version 10 with only [rule 13](../../tono/bounds.md#rule-13) and 2 steps: 252 prove without a weight, 114 prove with a weight, and 146 remain open (refuted at `x = m`). Mode `Q` tests explicit weights (`0`, too small, too large, boundary gap) through both replays and the kernel adapter. The [Lyren prover](../../lyren/prove/README.md) still requests version 9.

- **Result-type refinements** ([run/refinements.lyr](run/refinements.lyr)): checks 512 Lyren programs returning `n` if `n < 100` else `9` under `x < m` ∨ `k ≤ w*x` (decided by `k ≤ w*m`): 366 succeed, 7 error `N30` (`w = m = 0`, `k > 0`), and 139 warn `N31` ([open](../../lyren/prove/README.md#answers); 90 valid at `9`, 49 fail at `9` too with `w = 0`, first diagnostic on `n`). Replacing the first return with `m` on all 146 gaps yields `N30` (compare `C252-n.lyr` and `C252-2.lyr`).

## [8200](https://github.com/lyren-lang/lyren/issues/8200) · Goals for agents

Run `-- 8200`. An agent wrote proofs for 10 tasks and heard `lyr check`, in some groups also the goal and inputs at open places and errors, or types with the names of the source. In 250 attempts from nothing and 576 behind 48 failed answers, neither changed how many laws it proved or how many checks it used. Only a first answer that must have an open goal cost 1.06 checks more (p = 0.002). [goals/](goals/README.md) has the plan, the tasks, the programs, all answers and the limits. The runner builds the programs, checks the 20 solutions and the display of a goal, and compares the tables of [attempts.txt](goals/attempts.txt) with [reports/8200.txt](reports/8200.txt). It calls no model.
