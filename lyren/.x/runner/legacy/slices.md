# Moved slices

Records each slice of [legacy cases](README.md) migrated out of `tests/cases`: target family/shard, rule provenance, and stage verdicts at migration time. See [README.md](README.md) for replay and migration instructions.

## The first slice

Six ID pairs shared identical bytes, form, context, and observation (differing only as law/pair/boundary identities; module pairs keep the earlier draft and expression pairs are fragments). Accepted halves `P04a`, `P05a`, and `P10a` moved with their pairs:

| Case | IDs | Observation |
| --- | --- | --- |
| `EFF.STAGE.002` | `R040`, `P05b` | check rejected |
| `RUN.NUM.001` | `R096`, `U255` | value `0` |
| `RUN.NUM.002` | `R155`, `F64_1` | value `0x8000000000000000` |
| `EFF.STAGE.004` | `R157`, `P04b` | check rejected |
| `SYN.LIT.002` | `R190`, `P10b` | check rejected |
| `SYN.LIT.003` | `R203`, `X255` | hex `ff` |

The [literal adapter](../../../../tests/corpus/adapter.lyr) reproduces the 3 expression cases and returns `unsupported` for the 6 module IDs:
- The [dependent checker](../../../compiler/dependent/) (`D`) accepts `P10a`, rejects `R190`/`P10b` with `E31` at `42u32` (suffix rule, matching `SYN.OP.018` in Lyren), and stops at `comptime` (`E32`) in `P05a` and `()` or `| ->` (`E31`) in the other three.
- The Lyren group filter returns `unsupported tree@0` for `let x = e`; it accepts `let x := 42`, but leaves `let x := 42u32` unsupported (lexer keeps the suffix in one error token).
- Open decision: staging fixtures call `random ()` out of scope, whereas Chapter 19 requires `random.entropy` with an explicit source, so `P04a` needs a source and rejections of `P04b`, `R040`, `R157` must come from staging rather than an unknown name.

## Numerals

Pairs `P00`, `P11`, `P12`, `P13`, `P19` and laws `R189`, `R191`–`R193` (one ID each) joined `SYN.LIT`: `numerals.lyr` (spellings), `values.lyr` (exact values), and `ranges.lyr` (destination ranges). Literal adapter: `unsupported` for all 14.

- Dependent checker (`D`): stops at `u8` (`E32`) in `P00`, `.` (`E30`) in `P11`–`P13`, and rejects both halves of `P19` (`E36`, parsing `0b101` as `0` applied to `b101`), so the compiler adapter fails `P19a` and passes `P19b` incidentally.
- Lyren: `let x : u8 := 1` passes and `:= 256` fails as `type` (range rule active); `0.5`, `1.0`, `0x1.8p1` reach the checker (fractions unsupported); `.5`, `1.`, `0x1.8p`, `0b101`, `0b102` return `unsupported tree@0`.
- Chapter 14 omits binary numerals and the Lyren lexer tokenizes `0b101` as an error, leaving `P19a` without a rule. Rules for `R189`, `R191`–`R193` are covered separately in [`tests/compiler/syntax/numerals.md`](../../../../tests/compiler/syntax/numerals.md).

## Stages

Laws `R037`–`R042` (Chapter 9 stage table, 1 ID each; 3 retain scenario setup in context) joined `EFF.STAGE`: `quotation.lyr` (`R037`–`R039`), `comptime.lyr` (`R041` beside `R040`), and `conversion.lyr` (`R042`). Literal adapter: `unsupported` for all 5; dependent checker (`D`) stops at list literals (`E30`, `R041`–`R042`), `expr` (`E32`, `R037`), and `quote` (`E31`, `R038`–`R039`).

## Arithmetic

Laws `R125`–`R138` and pairs `P01`–`P03` joined `RUN.NUM`: `division.lyr` (quotients/zero divisors; `P01b` and `R128` stay separate due to different bytes), `widths.lyr` (fixed widths), `floats.lyr` (two roundings beside `R155`), and `approximation.lyr` (growth/tolerance/library). Literal adapter: `unsupported` for all 20; dependent checker (`D`) stops at `/` or unknown names (`E30`/`E31`/`E32`). In Lyren, `let x := u32 1 + u32 2` passes and `u32 1 + u8 2` fails as `type` (`P02` control); `div` and `/` are unsupported (`P01`, `P03` have no next control yet).

## Machine and mathematical numbers

Laws `R097`–`R109` joined `RUN.NUM`: `floats.lyr` (float laws), `exact.lyr` (`R100`–`R101` with `R125`), `approximation.lyr` (`R105` beside `R136`), and `constructions.lyr` (4 library laws plus `R137`–`R138`, matching Chapter 14 law by law). Moving kept IDs. Literal adapter: `unsupported` for all 13; `R097` stops dependent checker at fraction (`E30`), and Lyren checker rejects `f32` in `let x : f32 := f32 1.5` as `scope`.

## Conversions

Laws `R110`–`R124` (except `R122`) joined `RUN.NUM` by concept: `floats.lyr` (ties, pi at binary32, strict order), `exact.lyr` (rational default, immediate storage, exact scaling), `widths.lyr` (comptime folding), `approximation.lyr` (rounding error, sine lemma, explicit approximation), and `constructions.lyr` (static shapes/units). `R124` (nominal `yen`) joined `SYN.LIT` `ranges.lyr`. `R122` (known-dictionary dispatch, Chapter 9) moved later under [Ownership](#ownership). Literal adapter: `unsupported` for all 14.

## Evaluation

Laws `R142`–`R154` and `R156` (Chapter 2 evaluation) formed `RUN.EVAL`: `sharing.lyr` (sharing/delay/memoization), `order.lyr` (argument/component order, laziness), `clauses.lyr` (arm priority, skipped guards, structural recursion), and `application.lyr` (partial application, currying, captures, saturated calls). Six observe traces (read as text products, emitted as JSON arrays). Literal adapter: `unsupported` for all 14. `R139`–`R141` moved under [Scale and range](#scale-and-range).

## Text

Laws `R194`–`R202` and pairs `P09`, `P15` joined `SYN.LIT`: `characters.lyr` (char scalars), `bytes.lyr` (bytes beside `R203`), and `text.lyr` (decoding, views, indexing, graphemes, normalization, ASCII). `R201` and `P09b` stay separate (`P09b` adds annotation); `R194`, `R200`, `R202` contain non-ASCII UTF-8 decoded as in the lexer.

- Literal adapter: `unsupported` for all 13; dependent checker (`D`) stops at opening quotes (`E30`) and `| ->` in `R197` (`E31`).
- Lyren: accepts `let s := "abc"` and `let x : char := 'a'` ([characters](../../../elaborate/characters.md)), rejects `let c := 'ab'` as `rejected literal`, and stops at `array` in `let x : array u8 4 := "abcd"` (`unsupported type@8`).
- Spec drift: Chapter 14 has no rule elaborating text literals to arrays (`P15a` rests on the pair alone); `utf8.decode`, `str.view`, `own`, `ascii_str` are draft names ([Chapter 43](../../spec/43-operations.md) uses `str.from_utf8` and `str.graphemes`); `R200` checks only the NFC half, with no non-NFC comparison or char > `U+10FFFF`.

## Labels

Laws `R158`–`R171` and pair `P06` (Chapters 2 & 7) formed `TYP.PROD`: `labels.lyr` (construction, lookup, order, repeated/unknown/missing/shorthand fields; `R162` and `P06b` stay separate by bytes), `defaults.lyr` (initializers), and `spreads.lyr`. Literal adapter: `unsupported` for all 16; dependent checker (`D`) stops at `=` (`E31`) in `R162`, `P06a`, `P06b`.

Three draft examples contradicted [Chapter 2](../../spec/02-language.md#labels-spread-and-assignment) and were updated to Lyren examples (with `R161` and `R165` aligned to Chapter 2):

| Case | ID | Draft example | Current example |
| --- | --- | --- | --- |
| `TYP.PROD.001` | `R158` | `()` requests `connect` defaults | Labels of one record; bare `()` stays unit ([Chapter 7](../../spec/07-defaults.md#expected-record-type)) |
| `TYP.PROD.004` | `R161` | Out-of-order fields accepted | Trace of fields in declaration order |
| `TYP.PROD.010` | `R165` | Bare `x` means `x = x` | Bare `x` for a labeled field rejected |

`R160` keeps its anonymous-product observation. Controls exist in [`transcript.txt`](../../../../tests/elaboration/rules/products/transcript.txt) and suite 39: [`ordered.lyr`](../../../../tests/compiler/defaults/cases/ordered.lyr) passes, [`reversed.lyr`](../../../../tests/compiler/defaults/cases/reversed.lyr) fails `rejected type@160`, and [`bare_names.lyr`](../../../../tests/compiler/defaults/cases/bare_names.lyr) fails `rejected type@154`. Lyren checker also has controls for `R162`–`R164` and `P06`: accepts `(a := u32 1, b := u32 2)`, rejects `let p := (x := u32 1, x := u32 2)` (`scope@22`), unknown field (`type@91`), and missing required field (`type@66`). Single-field products currently require a trailing comma in next (`(x := u32 42,)` passes; `(x := u32 42)` gives `unsupported tree@0`), whereas Chapter 2 says only that a trailing comma can mark a singleton.

## Updates

Laws `R172`–`R188` (1 ID each) joined `TYP.PROD` `spreads.lyr` (spread names, overrides, conflicts, ownership, privacy, forwarding, dependent lengths) and `assignment.lyr` (simultaneous assignment snapshot, order, failure, shape, invariants, swaps, aliasing, capacity, storage, atomicity). All match current rules (reading `:=` for draft `=`; Chapter 2 orders RHS left-to-right, Chapter 21 separates capacity from initialized length, Chapter 25 keeps assignment a move/copy so `R187` swaps without heap; `R177` plain-spread forwarding comes from the rule index since Chapter 25 restricts no-temporary guarantees to direct initializers like `box.init`). Literal adapter: `unsupported` for all 17; dependent checker (`D`) stops at `R174` first field (`E31`) and `R185` semicolon (`E30`). Lyren parser accepts `(..a, ..b)` and `(p, q) := (q, p);`, but Lyren checker rejects spreads (`unsupported expression`) and `mut`.

## Scale and range

Laws `R139`–`R141` (1 ID each, Chapter 14) joined `RUN.NUM`: `approximation.lyr` (`R139` fixed scale), `widths.lyr` (`R140` range; no chapter names `parse_as`, applying Chapter 14's literal range rule to parsed text), and `exact.lyr` (`R141` two instantiations of `1 / 3`). Literal adapter: `unsupported` for all 3; dependent checker (`D`) stops at `/` in `R141` (`E30`). Lyren checker accepts `let third := 1 / 3` and [`third.lyr`](../../../../tests/elaboration/rules/numbers/third.lyr) uses it at 3 types. `R122` joined `TYP.SPEC` under [Ownership](#ownership).

## Costs

Laws `R043`–`R048` (1 ID each) formed `RUN.COST`: `recursion.lyr` (divergence, mutual tail calls, tail construction) and `budgets.lyr` (unmet stack limit, peak vs cumulative allocation — 16 cumulative vs 8 peak bytes for two 8-byte steps, sequential sums, max branch, hard-limit rejection). Chapters 8, 21, and 31 match except two rule-index-only promises: Chapter 31 requires final-image evidence for stack reuse (`R044` constant stack is not promised), and Chapter 25 limits zero-staging guarantees to promised direct initializers (`R045` zero auxiliary allocations for plain `map` is not promised).

Literal adapter: `unsupported` for all 6. Lyren group filter checks `R043`: unannotated `let forever := | (x : u32) : u32 -> forever x` returns `accepted diverge forever`, while annotated `let forever : u32 -> u32 := | x -> forever x` returns `rejected termination@37`. Lyren checker leaves the accepted group `unsupported recursion@4`; no stage measures stack/allocation/query budgets yet.

## Allocation

Laws `R013`–`R020` (Chapters 21, 25, 29) formed `MEM.ALLOC`: `regions.lyr` (caller region, exhaustion — full arenas never fall back to heap — initialization), `pins.lyr` (pinned handles, local pins), and `futures.lyr` (awaiting/cancelling; parent cancellation never retries, `R020`). `R018` and `R019` share bytes `t.await` with distinct contexts/observations (2 cases, 1 digest). `R015` (zero full-size temporaries when boxing `large ()`) is law-only since Chapter 21 promises direct init only for `box.init`. Literal adapter: `unsupported` for all 8; Lyren checker rejects `box` as `scope`.

## Effects

Laws `R049`–`R060` (1 ID each) split into `EFF.HANDLE` (`R049`–`R057`: operations, handlers, resolution, composition, bounds, partial signatures, local mutation — Chapter 21) and `TYP.CONV` (`R058`–`R060`: definitional equality — pure local-state interpretation, no unfolding opaque exports, no simplifier rules). Literal adapter: `unsupported` for all 12; dependent checker (`D`) stops at `()` (`E31`, `R056`) and `/` (`E30`, `R057`).

Draft `R056` inferred `stdout` for `let f : int -> unit = | n -> print n`. Per the Lyren checker's [effects contract](../../../elaborate/effects.md) and [Chapter 9](../../spec/09-types.md), function signatures carry exact named effects and only clauses infer effects; `R056` and its case were updated, with controls in [`effects_of_clause.lyr`](../../../../tests/elaboration/rules/types/effects_of_clause.lyr) and [`effects_of_signature.lyr`](../../../../tests/elaboration/rules/types/effects_of_signature.lyr).

## Memory

Laws `R069`–`R083` (1 ID each, Chapter 21) formed `MEM.BORROW` (places, disjointness, reservations, argument positions, last use, reborrows, disjoint access sets) and `MEM.RAW` (`pointers.lyr`, `representation.lyr`: provenance, offsets, alignment, initialization, foreign layout, byte order, bit fields, volatile reads). All match current rules; all but `R081` are prose scenarios; literal adapter: `unsupported` for all 15. `R061`–`R068` moved under [Proofs and patterns](#proofs-and-patterns).

## Ownership

Eleven usage/ownership laws (Chapter 21; `R008` guard follows Chapter 2 where only successful guards commit moves) formed `MEM.OWN`: `moves.lyr` (duplication, drops, exclusive arms, guarded moves), `closures.lyr` (captures, one-shot closures), and `cleanup.lyr` (partial moves, fallible close, scoped cleanup, escaping references). `R003` (erase bounds evidence) and `R122` (dispatch known dictionary) formed `TYP.SPEC` per Chapter 9 ("Specialize known dictionaries and remove unused evidence."). All 13 have 1 ID each, match current rules, and return `unsupported` in the literal adapter (`R001`–`R002` observe inferred requirements; Lyren checker leaves product results like `(u32, u32)` unsupported).

## Tasks

Laws `R021`–`R026` (Chapters 21 & 29) formed `EFF.TASK` (pending captures, race cleanup, ordered attempts, scoped children, migrating executor, `rc` in a product). `R032` and `R033` (matrix multiply, Chapter 14) joined `RUN.NUM` beside `R111` and `R138` (sharing bytes `matmul a b` under static vs dynamic setup -> 2 cases, 1 digest). All 8 agree with current rules and return `unsupported` in the literal adapter. `R026` (`let state := (value : rc int,)`) introduced `dialect := next` in the reader (rejecting unknown dialects by line); Lyren parser and group filter accept it, and Lyren checker stops at `rc int` (`unsupported type@22`).

## Dictionaries

Laws `R027`–`R031` (1 ID each, prose scenarios) joined `TYP.SPEC`: `dictionaries.lyr` (derivation, imported alternative, local dictionary for foreign pair — Chapter 9) and `specialization.lyr` beside `R003`/`R122` (static branch on type description, guaranteed CPU features). `R030`'s static branch and `R031`'s absent runtime probe are law-only (Chapter 36 only lets board descriptors name CPU/features). Literal adapter: `unsupported` for all 5. `R034`–`R036` moved next.

## Proofs and patterns

Laws `R034`–`R036` (refinement, search, tactics) and `R061`, `R063`, `R064` (linear transport, reflection, NaN equality) formed `TYP.PROOF` `proofs.lyr` (Chapters 9, 27 — mathematical equivalence preserves no runtime resource — 40, and 14 — IEEE NaN comparison differs from path reflexivity). `R062` (concrete representation size) joined `MEM.RAW`. `R065`–`R068` joined `RUN.EVAL` `clauses.lyr` (positive guard evidence, guards give no coverage, failed extractor, prism round trip — Chapters 2 & 6). All 11 match current rules and return `unsupported` in the literal adapter, completing the concurrency/derivation and proofs/patterns groups.

## Grammars

Laws `R241`–`R256` (Chapter 2; plus Chapter 32 for idempotent formatting `R252` and resolved-identity rename `R251`) formed `SYN.GRAMMAR`: `scope.lyr` (introduction, visibility, scope exit, re-export), `expansion.lyr` (hygiene, expansion types, origins, rename, free refs, inspection), and `parsing.lyr` (embedding, ambiguity, invalidation, formatting, agreement). `R249` and `R256` share bytes `sql "select a"` under different setups (2 cases, 1 digest); `R250` preserves `${id}` via raw string. All 16 match current rules (prose scenarios; literal adapter: `unsupported`).

Laws `R257`–`R269` (1 ID each, Chapter 2; plus Chapter 9 ban on untracked build host effects for `R261`) joined `SYN.GRAMMAR` `runtime.lyr` (shared checking, delimiter isolation, optional completion, first-class parsers, build effects, reproduction, spelling capture, forged nodes, nested origins, observed settings, recovery, completion budgets, fragment order). All 13 match current rules (literal adapter: `unsupported`), completing syntax-extension groups.

## Operators

Laws `R226`–`R240` (1 ID each) formed `SYN.OP`: `names.lyr` (scripts, arrow glyphs, NFC identifiers — Chapter 3), `precedence.lyr` (chains, precedence, mixfix, associativity, transitivity, cycles, unrelated ops, selective imports), and `resolution.lyr` (partial application, overloading, recovery, formatting — Chapters 2 & 32). All 15 match current rules (literal adapter: `unsupported`). Contexts of `R230`, `R233`, `R235`, `R236` use `⊗`/`⊕`, so plain strings now accept valid UTF-8 and reject malformed sequences by line (`precedence.lyr:32: expected the end of a plain string`). Syntax README links to `R229`/`R232` were updated.

## Pairs

Four remaining pairs joined their rule families (8 halves, all matching current rules; literal adapter: `unsupported`): `P07` (`refl` on equal/unequal numerals -> `TYP.PROOF`), `P14` (wildcard vs lone `0` clause -> `RUN.EVAL` beside `R066`), `P16` (`bool` vs numeral -> `SYN.LIT` `ranges.lyr`), and `P18` (left operand vs wildcard arg -> `SYN.OP` beside `R237`). `P08` (length-2 array at 2 vs 3) and `P17` (`nat` at `type 0` vs `type 1`, Chapter 9) stayed in `tests/cases` for the levels work.

## Quotation

Sixteen string/interpolation laws (Chapter 14; `R212` is Chapter 14's example) joined `SYN.LIT`: `text.lyr` (borrowing, ownership, C strings, 3 grapheme lengths), `escapes.lyr` (scalar/byte escapes, empty quotes, unknown escape, decoded spans), and `interpolation.lyr` (SQL params, piped/streamed/plain/nested holes, static concat, separators). All match current rules; literal adapter reproduces `R207` and returns `unsupported` for the other 15. Six laws initially stayed in `tests/cases` (`R204` lone `0xff`, `R214`/`R219` escaped values, `R215`/`R217`/`R218` triple quotes).

## Validation

Laws `R084`–`R095` formed `MEM.CHECK`: `machine.lyr` (atomic orders, lane arithmetic/masks, asm outputs), `boundaries.lyr` (address spaces, calling conventions, C layout, unsafe boundary), and `models.lyr` (model-checked accesses, generated inputs). Chapters 21, 14, 35, and 23 state 9 of them; `R086` (lane count), `R094` (fitting generated inputs), and `R095` (shrinking) are law-only. `R092` and `R093` share bytes `unsafe (ptr.write p 1)` under distinct setups (2 cases, 1 digest). Literal adapter: `unsupported` for all 12.

## Quotes

Laws `R214`, `R215`, `R217`, `R218`, `R219` (Chapter 14; verified by Lyren lexer's `syntax_contents` and [`contents.lyr`](../../../../tests/compiler/syntax/contents.lyr)) joined `SYN.LIT` `quotes.lyr`: `raw "\n${x}"` (`R214`), `raw "\d+"` (`R219`), preserved line break (`R217`), stripped closing indentation (`R215`), and four quotes enclosing three (`R218`). The reader now supports >= 3-quote delimiters and `raw` values (rejecting runs >= delimiter length, `< 3` quotes after `raw`, raw text in traces, and unclosed raw strings by line). Literal adapter: `unsupported` for all 5.

## Boundary families

Boundary families `C`, `F`, `N`, `I`, `T`, `U`, `X` moved whole (1 ID each, none pending). The literal adapter reproduces every case and catches mutations (verified via `C000080 FAIL observation mismatch` on `c2 81` for `\u{80}`, `N1258` on `let n : i8 := 128`, `I1053` on `div (-128) (3)` = `-42`, `U127` on `(u8 127) + 1` = `-128`, `X128` on `bytes "\x80"` = `c2 80`):

- **`C` (17 scalar escapes -> `SYN.LIT` `scalars.lyr`):** Chapter 3 boundaries for 1/2/3/4-byte UTF-8 (`\u{7f}`, `\u{7ff}`, `\u{ffff}`, `\u{10ffff}`) and rejected surrogates `\u{d800}`..`\u{dfff}` and `\u{110000}`.
- **`F` (IEEE `bits` patterns -> `RUN.NUM` `floats.lyr` beside `R155`/`F64_1`):** `0`, `1.5`, `0.1`, `16777217` (rounds ties-to-even to `16777216` at `f32`), `-3.125`, `1e-40` (`f32` subnormal), `1e-5` at `f32`/`f64`, and `-0.0` at `f32` (Chapter 14). Header keeps 4 lines so anchors hold.
- **`N` (`let n : T := v` -> `SYN.LIT` `signed.lyr`, `unsigned.lyr`):** Min, max, inner neighbors, and one past either end for 8–128-bit integers (`dialect := next`, Chapter 14).
- **`I` (`div`, `mod`, `quot`, `rem` -> `RUN.NUM`, 5 sign-named shards):** Dividends `-128, -17, -7, -1, 0, 1, 7, 17, 127` by divisors `-7, -3, -1, 1, 3, 7`. Chapter 16 floors `div` and truncates `quot` (differing only on inexact mixed-sign pairs). Unconstrained precision makes `div (-128) (-1) = 128` (vs `R130` `-128` at `i8`).
- **`T` (`let s : str := "\xHH"`, `00`..`ff` -> `SYN.LIT` `text_octets_00_1f.lyr`..`text_octets_e0_ff.lyr`):** `dialect := next`; Chapter 3 rejects `\xHH` in text literals even for ASCII. [Compiler adapter](../../../../tests/corpus/README.md#compiler-adapter) `next` passed all 256 (`rejected literal@16`; expecting `T065` accepted fails with `T065 FAIL observation mismatch`; `"a"`, `"\u{41}"`, `"\0"` pass).
- **`U` (`(u8 n) + 1`, `0`..`254` -> `RUN.NUM` `byte_successors_00_1f.lyr`..`byte_successors_e0_fe.lyr`):** Chapter 14 wraps mod `2^8`, so `0..254` are exact and only `U255` (`addition.lyr` with `R096`) wraps to `0`.
- **`X` (`bytes "\xHH"`, `00`..`fe` -> `SYN.LIT` `byte_escapes_00_1f.lyr`..`byte_escapes_e0_fe.lyr` beside `X255`/`R203` in `bytes.lyr`):** Chapters 3 & 14 decode `\xHH` as raw single octets, including UTF-8 continuation/lead/invalid octets.

## Encoding

`R204` (`let x = "`, byte `0xff`, `"`) joined `SYN.LIT` `text.lyr` as `SYN.LIT.706` using byte-literal source syntax `source := bytes "let x = \"\xff\""` (Chapter 3 rejects invalid UTF-8 without repair). The runner emits the exact 11 bytes of deleted `tests/cases/R204.lyr` verified by row digest (`\xfe` fails digest; `\u{ff}` or holes stop the reader by line; `\x6Cet x = \x22\xFF\"` produces identical bytes). Literal adapter: `unsupported`. Only `P08` and `P17` remain in `tests/cases`.
