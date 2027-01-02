# Dependent checking through native execution

[corpus.lyr](corpus.lyr) provides 20 sources and independent expectations, each running nine observations in order with checks on exit status, empty stderr, and exact stdout through EOF (a trap alone cannot pass):

| Cases | Coverage |
| --- | --- |
| `0–2` | Wrong index in unused post-`main` proof or mistyped witness. |
| `3–8` | Level instantiation, non-cumulativity, wrong level, partial calls. |
| `9–13` | Expected domain/arg clause selection, ambiguity, no match, overlap. |
| `14` | Two runtime calls using a value checked against an indexed family. |
| `15–17` | Missing `main`, open type parameter, unavailable implicit I/O. |
| `18–19` | One trailing space expanding a valid unit from 65,535 to 65,536 bytes. The editor and progress request report the byte limit. A, D and T keep the bare E39 offset. |

The checker accepts 8 sources (scalar stage 5, function stage 6; missing `main` = `E45`, unsupported signatures = `E46`; all 12 checker failures keep code and byte offset). [rejection.lyr](../../../lyren/compiler/dependent/tests/rejection.lyr) requires a recorded failure, no first fact, and empty stdout for all 14 function rejections. Each successful function joins [scalar.lyr](scalar.lyr) (four full words) or [binary.lyr](binary.lyr) (`8*x - 3*y` over all 65,536 byte pairs + two full-width pairs) with emitted S0, compiles, and runs.

## Native replay

[suites.lyr](../suites.lyr) runs [replay.lyr](replay.lyr) under `--all` with the 3rd-gen compiler/lowerer (editor tests share [dependent.lyr](../native/dependent.lyr)). Units assemble via [join.sh](../../../.x/join.sh) and the [wide compiler](../../../lyren/bootstrap/c0/core/README.md#units-with-more-tokens). Under `lyren/compiler/dependent/`, `core` is `arena.lyr`, `memos.lyr`, `syntax.lyr`, `trust.lyr`, `ledger.lyr`, `terms.lyr`, `faces.lyr`, `substitution.lyr`, `arithmetic.lyr`, `monomials.lyr`, `factor_keys.lyr`, `products.lyr`, `composition.lyr`, `transport.lyr`, `glue.lyr`, `rows.lyr`, `kernel.lyr`, `kernel_paths.lyr`, `kernel_sums.lyr`, `higher.lyr`, `kernel_glue.lyr`, `kernel_ends.lyr`, `kernel_names.lyr`, `kernel_uses.lyr`, `kernel_calls.lyr`, `projections.lyr`, `calls.lyr`, `uses.lyr`, `numbers.lyr`, `paths.lyr`, `univalence.lyr`, `modules.lyr`, `pairs.lyr`, `sums.lyr`, `nested.lyr`, `nested_squares.lyr`, `nested_maps.lyr`, `nested_inductions.lyr`, `groups.lyr`, `written_rows.lyr`, `check.lyr`, `trial_digits.lyr`, `solutions.lyr`, `evidence.lyr`, `implicits.lyr`, `signatures.lyr`, `declarations.lyr`, `facts.lyr`, `display_rows.lyr`, `display.lyr`; `pass` appends `specialize.lyr`; `editor prefix` joins `lyren/lsp/common.lyr` and `lyren/lsp/response.lyr`.

| Filter | Files in order |
| --- | --- |
| `check` / `stage` | `core`, `main.lyr` / `pass`, `specialize_main.lyr` |
| [`residual`](../../../lyren/compiler/dependent/specialize.md#typed-residual-graph) | `pass`, `residual_main.lyr` |
| [`scalar`](../../../lyren/compiler/dependent/specialize.md#scalar-coda) | `pass`, `scalar_coda.lyr` |
| `function` / `rejection` | `pass`, `tests/function_entry.lyr` / `pass`, `tests/rejection.lyr` |
| `cli` / `render` | `dialect.lyr`, `pass`, `executable.lyr` / `editor prefix`, `core`, `lyren/lsp/render.lyr` |
| `drawn` / `ledger` | `core`, `tests/arithmetic.lyr` / `core`, [`tests/ledger.lyr`](mutations.md#assumption-ledgers) |

Each case runs in a child process (1 MiB never freed; case 19 uses nearly half with 64 KiB requests + 8 KiB compiled image). A stream probe (`corpus.lyr`, `editor.lyr`, `observations.lyr`, `probe.lyr` + host/native/ELF helpers) takes 3 raw bytes `(case 0–19, obs 0–8, dir 0|1)` returning stdin/driver (`0`) or decimal exit + LF + stdout (`1`). Observations 0–8: checker, scalar stage, auto check (`cli`), forced check (`cli`), types (`cli`), hover row (`render`), diagnostics (`render`), function stage, execution/silent rejection (explicit args, inferred results, pure supplied ops; no ownership/implicits/tactics). [Part 2](replay.lyr) checks erasure of written zero inputs at start/middle/end of [supplied operations](../../../lyren/compiler/dependent/specialize.md#executing-on-real-inputs) (returned prefix, opaque alias, bad index `E37`, nested calls vs. [binary.lyr](binary.lyr)).

## Usage annotations

Suite 35 runs [rows.lyr](rows.lyr) (separately from the corpus and [theorems](#theorems)) using [cli.lyr](cli.lyr). Cases `TYP.USAGE.001–019` live in [usage shards](../../../lyren/.x/tests/types/usage/) (`legacy` IDs) and run via the [conformance runner](../../../lyren/.x/tests/README.md#the-dependent-checker). [usages.lyr](usages.lyr) keeps 22 adjacent rejection checks (erased/ordinary calls, linear used twice or at `q`, unused linear in overload arm, usage in conversion, positional implicit, implicit split, level/global after `@`, literal `2`, result/typed input after untyped name, 3-payload alternative, unclosed body after theorem, duplicate decl, numeral suffix; 6 rows pin `E49` at inline-clause binder/capture for equal/distinct usage params) plus [usage.lyr](../../dependent/usage.lyr) interface printing. `clause_results` pins wrong body under declared type and unbound input name.

## Erasure

Cases `TYP.ERASE.001–022` live in [erasure shards](../../../lyren/.x/tests/types/erasure/) (`legacy` IDs; request `X` checks `zero` list; `freeze`/`regression` split into client vs. previous/frozen/regressed `E49`). [erasure.lyr](erasure.lyr) checks expanded preview `f : ∀ (k @ 0 : nat) -> u32` while `T` prints `i : ∀ (n : nat) -> u32`, 10 `D`-mode inference checks (chain/erased arg accepted; via fn param or declared sig `E49`), 6 signature-runtime checks, two-clause common input, and 4 functions keeping `i`'s input (pair, result, path end). Omitted implicit arguments demand locals via [inserted.lyr](../../dependent/inserted.lyr). Grammar selection: unannotated chain prints `f : ∀ (k : nat) -> u32`; `nat := u32` answers `A` with `S`; lone `CR` ends comments (`E38` and grammar selection). Six `D` numeral tests: `4,294,967,296` accepted at `nat`, `E30` at `u32`; `nat`/`u32` mismatches give `E38`.

## Code of both halves

Because elaborator and [kernel](../../../lyren/compiler/dependent/kernel.lyr) share numbers, names, substitution, and conversion ([trusted.md](../../../lyren/compiler/dependent/trusted.md), `PRF.POINT.027`), 13 rows in [shared.lyr](shared.lyr) must fail under `D` at exact sites:

| Source | Code | Invariant |
| --- | --- | --- |
| `p 4000000001` vs. `p 5000000001` (& levels) | `E38` | Upper digits of numerals count. |
| `derived_mac`/`random_half`; `unused_branch`/`copy_fields` | `E38` | Same-hash names differ (same & different lengths). |
| `(x : 5)`, `let f : 5 := 5` | `E35` | Value is not a type (kernel alone says `E38`). |
| `forall {v : nat} -> nat` vs. `(v : nat)`; `(v @ 0 : nat)` | `E37` | Braces and binder usage belong to the type. |
| `p n` vs. `p 3` under `n` (decl `n := 3`); `q p.0` vs. `q p.1` | `E38` | Input shadows decl; pair projections differ. |
| `let far : u32 := 5000000000` | `E70` | Upper digits trigger overflow. |
| `(10^18 - 1)^2` short by `10^18`; 22 copies of `xy` in `(2x+3y)(7x+11y)` | `E38` | Multi-limb carries and both factor orders count. |

- **Induction ([rows.lyr](rows.lyr))**: 80-addition function applied twice shares its [closed step](../../../lyren/compiler/dependent/sums.md#sharing-a-closed-method); second fold returning `succ y` at `y = zero` on `succ zero` equals `succ zero` and rejects `zero` (`E38`).
- **Polynomials & ordering ([shared.lyr](shared.lyr))**: 24-var sums with 12 shared (510 terms; `c11 -> c12` gives `E38`, `* 0/1/13` vs. `14`, `(3xy + 5y + 7)*10^9`, `P + 3P = 4P`); 28-var disjoint sums (784 terms: `0 + P = P + 0`, `+ (10^18 - 1) + (10^18 + 1) = 2·10^18 + P`, `+x`, reversed factors, `P + 3x + 5 + x`, `P + 3P = 4P` vs. `5P`/`2P`, `*x`, `*xy`, `(P + 13)*x`, `T` order of `(x + 2y + 3)*z`); cubics `x²y + y` vs. `y²x + y` (`4 = 6` at `1, 2`); quartic vs. cubic orders (`5 <= 3`, `5 <= 1` at `2, 1, 0`), 5-factor reversal, `(xa+xb+xc)(da+db+dc)` (`a*b*x*d` coeff 2); 18-var `(z*B)*(z^128*A)` and `(z*w)^64` (324 products, `z -> w` fails at byte 942); probe-chain `x*y*x*y*z + z <= y*y*x*y*z + z`; `(ax²+bx²+cx²)(ax+bx+cx)` (`x³ab` coeff 2); `(x²S)(y²S)`; 24-var distribution `A*B + B*C = B*(A+C)` (864 products: 288 shared, 576 unique); three 12-var sums (1,728 products); 28-var `(zX+3)(wY+4)` vs. `13`; `(ca+cb)(db+da)`.
- **Large squares & exponents ([rows.lyr](rows.lyr))**: `(t + 1)^2 = t(t + 1) + t + 1` with [packed exponents](../../../lyren/compiler/dependent/numbers.md#grouping-term-pairs) (`t = (a..f + 1)^4`, 7th var, 13-var base-5 vs. 14-var factor compare, `a^16 + b(b+1)^14` base 33); rectangular deg-1 × deg-3 (12th/13th vars `l, m`, 14th `n`, split bound `7 × 17 = 119 < 128`). Fourth powers `(S*S)*(S*S) = S*(S*(S*S))` for `12, 19, 24, 26, 27, 28, 29` vars (19: 190 terms, 18,145 pairs, 7,315 multisets; 24: 300 terms, 45,150 pairs, 17,550 products; 26: 23,751; 27: 27,405; 28: 31,465; 29: 134,880 pair bound, 35,960 products, leading/trailing unit). [library.lyr](library.lyr) checks multi-limb constants, digit 145 of a 145-digit numeral, digits 108/109 of a 118-digit numeral, inferring `n` from `p (n + k)` (6-limb borrow, cancellation, shortfall, shifted path endpoint agreement/natural carrier), removing `1` from `S^4 + 1` for a 12-var sum `S` by inference and induction, and checking the export trailer after 1,365 products (rejecting an extra unit on the right); 22-var `+1` eight times vs. `+8`/`+9`; 32-var `(x0*S + 3)^2` cross term `6*x0*S` vs. `5*x0*S`. Distinct-operand controls for `P = a² + 2ab + b²`, `(Na² + 2ab + b²)^2` (`N = 1, 10^9`, rejecting `N + 4`), cubics `(2,3,5,7)` × `(11,13,17,19)` (coeff `231` vs. `154`), `(25000a² + 2ab + 25000b²)^2` (`2*625000000 + 4`), and `(P + 65536)^2` (`+ 4294967296`).

## Blocks

[blocks.lyr](blocks.lyr) checks identical types and S0 for [blocks.lyr](../../dependent/blocks.lyr) and [blocks_equiv.lyr](../../dependent/blocks_equiv.lyr), then rejects under `D`: second line/operator/unaligned line (`E65`), `let` step (`E31`), semicolon (`E30`), missing value/body (`E31` at next `let`), plus one token per line at column 0 ([editor contract](../../../lyren/.x/spec/05-bars.md#editor-contract), no block).

## Goals at a cursor

Suite 37 builds the [goal reporter](../../../lyren/compiler/dependent/goals.md) with the [wide compiler](../../../lyren/bootstrap/c0/core/README.md#units-with-more-tokens); [reports.lyr](reports.lyr) and [goals.lyr](goals.lyr) run [cases.jsonl](../../dependent/goals/cases.jsonl) (separate unit to avoid C0's old 81,919-byte cap, sharing [binders.lyr](binders.lyr)) verifying exit 0, empty stderr, and exact JSON:

| Rows | Pinned behavior |
| --- | --- |
| `shared_arrows`, `arrow_usage`, `arrow_implicit`, `arrow_result`, `arrow_domain` | Sixteen binary type expansions reach the following declaration. Changes to the inner usage, braces, result or domain give E38. |
| `ternary_arrows`, `seven_arrows`, `arrow_arity`, `arrow_deep_*` | Sixteen expansions with three or seven inputs reach the next declaration. A changed arity or a difference at the last input or result gives E38. |
| `argument`, `head`, `binder`, `group_binder`, `group_domain` | Instantiated domain vs. body goal; binders see earlier only; shared domain sees none of group. |
| `declaration`, `keyword`, `between`, `commented_keyword` | Empty scope from `let` (even with comment); spacing before `let` keeps prior decl. |
| `declared`, `signed_binder`, `introduced`, `group_body`, `usage`, `shadowed`, `second_arm` | Written signature goal, grouped lines, usage, shadowing, fresh clause scope. |
| `inserted_level`, `used_before`, `used_above`, `read_ahead`, `dimension` | Inserted levels before naming input; forward decl types; `dimension` with ASCII signs. |
| `mismatch`, `within_error`, `unparsed`, `comment` | Partial state after `E38`/`E31`/`E30` in cursor's declaration. |
| `skipped`, `cascade`, `unparsed_before`, `skipped_byte`, `skipped_depth`, `later_error`, `duplicate`, `unread_name` | Earlier (`E38`/`E32`/`E31`/`E30`/`E39`) or later errors, duplicates (`E33`), unknown names leave goal complete. |
| `skipped_reference`, `mutual`, `own_first`, `eight_skips`, `ninth_skip`, `full_arena`, `s0` | Cursor decl's error follows others; 8 skips listed (9th omitted); full-arena `E39` stops recovery; S0 reports no goals. |
| `many_steps`, `many_records`, `long_proof` | Proofs that end a reporter with one MiB: without fuel, at `E39` and without memory ([#8669](https://github.com/lyren-lang/lyren/issues/8669)). |

65,535 bytes checks, 65,536 reports `E39@65535` without scope; 3-byte request or past-EOF cursor exits 1 with empty stdout; at limit `let b := u32` keeps header after earlier error, at 65,600 bytes nothing checks.

## The VS Code companion

[companion.lyr](companion.lyr) compiles [lyren/goals/](../../../lyren/goals/) twice via wide C0 + Coda (`lift` -> `compile`) to identical `goals.wasm` (`≤ 1 MiB`, wasm header, imports `env.read`/`env.write` only, no `__coda_trap_code` export and so no step budget) and generates identical `package.json` (`≤ 2 KiB`), `worker.js` (`≤ 2 KiB`), and `extension.js` (`≤ 16 KiB`; unknown generator requests exit 1 silently). Static checks verify the five-second timer, the guard against late callbacks, worker termination, `lyrenGoals.view`, `lyrenGoals.copy`, untrusted workspaces, no `lyr.*` contributions/settings/grammars, no webview/`innerHTML`/`child_process`/`fs`/`http`/`net`/`fetch`/settings/eval, `limits.lyr` caps, heap cap, import check, `E38` title, ticket staleness guard, natural-number/version reveal checks, and cursor-error labeling (mutating `innerHTML` or pre-recovery tree fails).

[vsix.lyr](vsix.lyr) builds [crc_main.lyr](crc_main.lyr) + `crc.lyr` (checking CRC-32 of `123456789`, `""`, `a`, quick brown fox in a single 1 MiB buffer), packs the VSIX twice identically, and verifies all 6 stored ZIP entries, fixed timestamps, headers, contiguous layout, exact bytes, manifest identities, CRCs, and rejection of over-budget/missing counts, wasm v2, short/trailing modules, and 1-byte archive corruption.

## Proofs about paths

[library.lyr](library.lyr) prepends [path.lyr](../../../lyren/std/proof/path.lyr) to [path/](../../dependent/path/) (and [algebra.lyr](../../../lyren/std/algebra/algebra.lyr) for [algebra/](../../dependent/algebra/)) under `D`: `carry`, `regroup`, `undo` check (`carry`/`regroup` match `*_s0` without proofs). [tally](../../dependent/tally/README.md) follows [incremental.lyr](../../../lyren/compiler/examples/dependent/incremental.lyr) (4 check; 6 in [reject/](../../dependent/tally/reject/) fail). Rejections:

| Source | Observation |
| --- | --- |
| `path/backward`, `path/order`, `path/erased`, `path/assumed` | `E37` wrong direction / non-meeting; `E49` erased `@ 0` transport path; `E38` assumed path doesn't reduce. |
| `algebra/gap`, `algebra/not_a_unit`, `algebra/no_law` | `E37` wrong stage term / non-unit monoid / missing associativity at `refl`. |
| `tally/reject/{partition,edit,keys,order,batch,repeated}` | `E38` at `refl` (`partition`, `keys`, `order`, `batch`); `E37` missing/repeated witness (`edit`, `repeated`). |

## Theorems

Suite 92 runs [theorems.lyr](theorems.lyr), [power_theorems.lyr](power_theorems.lyr)
and [path_theorems.lyr](path_theorems.lyr) via [theorem_rows.lyr](theorem_rows.lyr).
Suite 96 runs [library.lyr](library.lyr), [places.lyr](places.lyr) and the cases of single rules via
[proofs.lyr](proofs.lyr). [theorems.files](../darwin/theorems.files) and
[proofs.files](../darwin/proofs.files) list the same files for a Mac, and the workspace
compiles those lists on Linux, so a new file goes into both places. A theorem takes about
70 of the 51,136 instructions that the first binder compiles in one runner. They include the
[theorems](../../dependent/theorems/README.md) and the corresponding
[false claims](theorems.md). They also check the export and axiom ledger
through the final declaration of [carry.lyr](../../../lyren/compiler/examples/dependent/carry.lyr).
A type line binds a single dimension. A path clause that follows other inputs
must still reject a dimension that repeats one of their names. It starts
with the changes to evidence of [damaged.lyr](damaged.lyr), see [mutations.md](mutations.md).

The mixed recursion case adds the result of an induction into `nat` and
the result of applying an induction into `nat -> nat`. Commutativity
exchanges these summands. The two zero cases have different types and
need no comparison. Changing only the argument on one side gives
`E38` at the final `refl`, with `n = 0` as a counterexample.

The [repeated addition cases](places.lyr) check and export a billion
and one additions of 1,000,000,001 starting at 7. Reducing the answer
by one gives `E38`. The [induction rule](../../../lyren/compiler/dependent/numbers.md)
also applies to a known suffix of an unknown number. Summing the first
billion odd numbers must give a square, with the initial 7 counted once.
Starting at an unknown m adds twice m for each term. Omitting that
contribution must give `E38`. Doubling the accumulator or squaring the
index still needs the ordinary walk.

For a smaller comparison after boot, send the byte `D` followed by the
unit. Expect just `D` and exit status 0.

```bash
work=$(dirname "$(cat .work/boot-path)")
(printf D; cat <<'UNIT'
let p := | (i : nat) -> nat
let s : nat -> nat -> nat := | n a -> a + 3
let r : nat -> nat := elim p 7 s
let e : r 100000 = 300007 := refl
UNIT
) | "$work/workspace-tools/specialize"
```

On macOS arm64 at `a7b77e0237`, the median was 46.332 ms before and
1.805 ms after batching (31 alternating pairs after five warmups, including
startup). Counting successful 20-byte allocations in `arena.node` separately
gave 1,198,745 and 308 records. For `n + a + 2` and `r 3000 = 4504507`,
both versions allocated 53,767 records.

To measure the index case, use `a + n + 2` and `r 60000 = 1800090007`
in the same command. With the same sampling procedure on macOS arm64,
the median fell from 53.180 ms at `db1bf0d4d4` to 2.325 ms. The two
runs allocated 991,148 and 330 records per check. For `a + n*n` with
`r 500 = 41541757` both allocated 7,827 records.

The [long arithmetic chains](theorems.lyr) check and export 1,024 copies
of an order proof under addition and multiplication. The sum has 1,023
`joint` records. Leaving out a summand gives `E38`. A product of 3,073
variables checks, and a Boolean factor gives `E37` at its own position
in either kind of product. Adding `y + 1` to `x` 512 times gives
`x + 512 * y + 512`. Substituting 511 for the constant gives `E38` at `refl`.
The [mixed products](proofs.lyr) repeat the 3,073-factor check with calls
and projections, including a sum on the left. A smaller equality checks
the two coefficients after distribution, rejects a changed coefficient
and checks a zero among the factors.
See [numbers.md](../../../lyren/compiler/dependent/numbers.md#long-chains-of-additions-and-multiplications).

The [leading calls](places.lyr) add `call 1` on the left of a fourth power
of a sum of 24 variables. Nest 48 additions to get `48 * call 1` plus
the original 17,550 products. Changing 48 to 47 must give `E38` at
`refl`. A smaller case combines convertible calls across a projection
and checks the displayed order when the projection changes.

In the same row, put 48 distinct calls before that fourth power in
ascending and descending order. Each call is absent from the sum it
precedes. Adding one to the right side must still reach `E38` at `refl`.
For a match at the very end, `x + (a + 3*b + x)` must keep all three
copies of b after combining the two copies of x. A middle match must
keep both a multi-limb coefficient before it and the remaining suffix.

The [trailing calls](places.lyr) append 48 copies of `call 1` after the
fourth power. The first extends a sum ending in a bare product. The rest
increase the final coefficient. Claiming 49 copies must give `E38` at
`refl`. A middle match for `call (1+m)` after `999999999 * call (m+1)`
keeps the position and suffix when the count grows to a second limb.

The [last order](places.lyr) needs only `call 1` after the 17,550 products.
Replacing it with `call 2` must reach `refl` and give `E38`. In the scaled
case, a surplus coefficient cannot cover a missing constant or vice versa.

The library rows check
[long equality errors](../../../lyren/compiler/dependent/paths.md#reading-a-long-equality-error)
for hidden constants and coefficients, swaps, rotations and neutral applications.

[Suite 46](../levels/README.md) runs the [index cases](indices.lyr) with
the same CLI as the level cases. Keeping these groups in separate runners
lets the [first binder](https://github.com/lyren-lang/lyren/issues/6933)
compile both. After the [native build](../native/README.md#run-chosen-suites),
run `./replay LOWER0 DIR --only "35 46 92" 1` to include the acceptance rows too.

With `S` the sum of 24 variables, apply `back m = prev (prev m)` 22 times
to `S^4 + 46`, then check the same case with 44 written calls to `prev`.
Each written call records an argument for the kernel to check.
The 17,550 products stay unchanged. The result must check
against `S^4 + 2`. For `S^4 + 3`, the mismatch (`E38`) must name both constants.

For [implicit inputs](../../../lyren/compiler/dependent/implicits.md) of the form
`p (d * n + k)`, check the recovered value, including a divisor
and quotient above a limb and a sum of 10,626 products with wide
coefficients. Also check the expansion of `1000000001 * (2*a + 3*b + 2*c + 5)`
against independent coefficients. Increasing just the coefficient
of `c` by one must give E38. A closed remainder reports E37. An indivisible term
in an open sum or a missing input reports E36.

The [theorem cases](proofs.lyr) also supply a symbolic `k`. Cancel a
whole index, part of a coefficient across a limb boundary and all 1,365
products in a fourth power. Reorder calls and projections, change one
projection and leave both inputs unknown. Check inference from a result
type against both endpoints of the path.

For `p (n + m) m`, check that the second index can supply the first
one's offset. Try both argument orders, a multiplier, a square and a
chain of three inputs. Under a function type, neither solution can
refer to the function's own parameter. A zero multiplier erases the
missing input. It must still give E36 without comparing identical
types. An odd target for `2 * n` gives E37. A wrong witness fails
at its proof (E38).

Split the same equations between arguments and the expected result.
Link `p (n + m)`, `p (m + k)` and `p k` in both binder orders. Compare
the inferred call with the same call given all three indices by name.
Check the expected result after one or two applications, including an
index that occurs only in the result. Project a later argument by
position and label, including a nested field whose type mentions both
earlier components. A missing label supplies no type. For a call, use
[the selected type](../../../lyren/.x/tests/evidence/numbers/terms.lyr)
only if it needs neither the applied inputs nor the value of the call.
No local of a function type can escape into an index. Stop at a named
or implicit input. Check that a later argument
is still checked for its own type (E37) and used once if linear, and
that using an erased variable there still fails (E49).

For `p (d * n * n + k)`, check zero, a root across limbs, both neighbors
of a square (E37), a wrong witness (E38), permuted pairs of factors
and the square of `a*b+c`. In the square of `a*a+2`, `4*a*a` comes from
the cross term alone. In the square of `a*a*a+2*a*a+3*a`, the coefficient
of `a*a*a*a` is 10. Subtract 4 before halving to get 3. Recover 325 terms
from the fourth power of a sum of 25 variables and check the witness.
Recover `f a*f a+2` from its square, including in a path. Compare calls by
conversion and distinguish changes to the function, argument or projected
field. Count uses of both `f` and `a` after restoring the call.
Expand the fourth power of `f 1 + ... + f 8` into 330 distinct products.
Recover the 36-term square, reject an extra unit in the answer (E38)
and leave the input open if the fourth power gains one `f 1` (E36).
In a product with a constant and a projection, swap `f (a+b)` for
`f (b+a)`, then change the projected field or the argument.
Compare 1,001 products in reverse order in two fourth powers. Check
equality, an extra call on either side of an inequality and recovery
of the 66-term root. Replacing just `f 6` by `f 7` must fail.
Add these fourth powers with full or partial overlap. Swap the summands
and check `x + 2*y = 3*x` against an incorrect coefficient. Beyond the
thirteen base-five digits, recover the 231-term root of the fourth power
of a sum of 21 calls. Check a different root (E38) and a stray term (E36)
even when the coefficients still add to a square. Check the last square
below a limb boundary, the first above it and a root with a larger coefficient.
Change or drop a cross term, leave one factor
unpaired or ask for a cube and the input stays open (E36). Check that a
type preview marks a missing summand with `+ ...` and omits a final zero.
Count the uses of the inferred root and check both endpoints of a path.
Check that an erased input can be recovered and that halving `2*m`
uses a linear `m` once while halving `4*m` uses it twice.

## Scheduling a stack program

[stack_compiler.lyr](../../dependent/stack_compiler.lyr) checks `correct`, `scheduled_exchange` (commutative parent, `exchange` lemma even on underflow); [library.lyr](library.lyr) rejects [reversed operands](../../dependent/reject/stack_compiler.lyr) (`E38` at `correct`) and [unjustified exchange](../../dependent/reject/scheduled_exchange.lyr) (`E37` at law). The [expression compiler](../../../lyren/examples/compiler/) checks constant folding and rejects [swapped_fold](../../dependent/reject/swapped_fold.lyr) (`E38` at `step_sound`).

## Memory rows

[memory.lyr](memory.lyr) replays [memory.jsonl](../../../lyren/.x/tests/memory.jsonl) under `D` after [atomic.lyr](../../../lyren/std/sync/atomic.lyr) using [tests/dependent/atomic/](../../dependent/atomic/) (`D` exit 0, or `E37` at `trivial` exit 1): `memory_invalid_load`, `memory_invalid_store`, `memory_bad_fence`, `memory_cas_release`, `memory_order` -> `E37`; `memory_cas_sc` -> `D`; generic load forwarding (`seq_cst` checks, `release` `E37`). It also checks all 45 combinations from [orders.lyr](../../../lyren/.x/tests/orders.lyr) (20 forbidden units -> `E37`, 25 permitted in one unit; ~2.4 s on Darwin arm64).

Pending (21 rows): executions (`memory_cas_weak`, `memory_cas_strong`, `memory_cas_read`, `memory_mixed`, `memory_width`, `memory_read_pair`, `memory_publish`, `memory_relaxed`, `memory_sequence`, `memory_break`, `memory_fences`, `memory_sb`, `memory_sb_sc`, `memory_coherence`, `memory_cycle`, `memory_volatile`), foreign lifetimes (`memory_reuse`, `memory_ffi`), target/progress (`memory_irq`, `memory_device`, `memory_progress`).

## Damaged evidence

Closed-evidence mutations are documented in [mutations.md](mutations.md) and [glued.md](glued.md).

## Numbers of the kernel

[arithmetic.lyr](../../../lyren/compiler/dependent/tests/arithmetic.lyr) verifies [numbers.md](../../../lyren/compiler/dependent/numbers.md) by part byte (printing `K`): `0–21` (30 tree pairs each), `22` (60 up-to-7-limb pairs mod `65521`/`251` & successors, `(10^720 - 1)^2` and `* 10^720`), `23` (standalone factor, disjoint sums, `(2x+3y+5)(7x+11y+13)` with `xy` coeff `43` vs. `42`/`44`, 36 diagonals + 630 pairs, 12 squares of 10 / `E39` with 1,000 records left, 324 reversed terms in 325 words, 40-term fallback + 4 doubled in 46 records), `24–27` (12 order-proof pairs each). Checks equality (3 points mod `65521`), below/proofs (64 points `0..3`), order, and damaged non-normal records; validated against 22 hand-written arithmetic faults and 9 proof-rule faults.

Part 23 also checks `2 * f x + 47` against `z + 2 * f x + 47` with no free arena
records. The extra slot permits the order and rules out equality.
With two left products it checks the constants 47 and 48 in both directions.
At the twelve-term threshold, two occurrences of `2 * f x` must consume
two different slots. Comparing `xyz` to `zyx` at the same threshold must
leave the arena cursor unchanged. With no free records, the single-product
order must still find `zyx` for `xyz` and reject `yz`. Suite 96 also
[reverses two powers](places.lyr) of degree 1,600 each in an equality
and an order. Changing one factor must give E38 at `refl`. Repeat with
an extra factor `f (x+y)` opposite `f (y+x)`, then change the latter
to `f (x+x)` and require E38 at both proofs. Run the same four checks
with 2,000 alternating pairs on the left and grouped powers on the right,
then exchange the factor lists and check both proofs and both refusals again.
Also exchange two alternating blocks, 1,000 pairs each of `x*y` and
`a*b`, so neither side starts with a repeated factor. Repeat with
`f x` after the left blocks and before the right blocks. At 16 and 17
distinct variables, move the call to the front and check that changing
one variable still breaks equality at the same degree. At 16 and 17
calls, exchange their order and reject a changed multiplicity even
when the same two calls still occur on both sides.

Join each standalone benchmark after the core. The [identity probe](../../../lyren/compiler/dependent/tests/identity_bench.lyr)
checks a 200-row form 10,000 times and rejects a difference of one.
All thirteen inputs to the [product probe](../../../lyren/compiler/dependent/tests/product_bench.lyr)
must print `K`.

- Bytes `0–3` expand `(a*b + c)*(d + e)` 5,000 times at offsets `70,000`
  and `3,400,000` and with `2,000` bytes free. Byte `1` includes a
  collision at slot `4,181`.
- Bytes `4–5` square `x^d + y² + 2z²` without sharing in 34 and 52
  records for degrees 2 and 8.
- Byte `6` squares `x² + y + z + 7` in 40 words with 41 needed,
  preserving the cursor.
- Bytes `7–8` check the square of `f y + y + z + 7` with 38 and 39
  records free. Byte `9` checks the order of repeated calls in a damaged sum.
- Bytes `10–11` add two six-call sums with 51 and 52 records free,
  keeping the first spelling, unmatched calls and constant.
- Byte `12` compares `f 1 + 2*f 2 + f 3 + 7` with its three calls in reverse
  order 10,000 times. It rejects a changed coefficient, an extra term and
  a changed constant.

Kernel rules also use [mutations.md](mutations.md#rechecking-closed-evidence)
and [PRF.NUMBER](../../../lyren/.x/tests/evidence/numbers/terms.lyr).
