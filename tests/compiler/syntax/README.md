# Lyren syntax tests

These programs test the [syntax library](../../../lyren/syntax/) against [clause boundary rules](../../../lyren/.x/spec/05-bars.md). The [document runner](../document/runner.lyr) builds and runs them in the Linux bootstrap job; each program starts with the [parser sources](../../../lyren/syntax/parser.files) in order followed by [checks.lyr](checks.lyr). [units.md](units.md) documents per-program sources, stdin, C0 size budgets, and Apple silicon instructions. The runner also builds [main.lyr](../../../lyren/syntax/main.lyr) to verify a tree, a layout, an unchanged recovered expression, and a depth failure.

## Replay, layout, and broken declarations

- **Bars replay** ([bars.lyr](bars.lyr) + [requests.lyr](requests.lyr)): replays 21 cases from the [infix, clauses and recovery shards](../../../lyren/.x/tests/syntax/bars/) via [cases.lyr](../../../lyren/.x/runner/cases.lyr) without exposing IDs to the parser. Complete cases require complete trees; recovered cases require zero-width missing nodes at the finding end (e.g., `(missing body)` at 6 after `| x ->` in `SYN.BAR.020`). Five whitespace/name rewrites outside literals/comments must preserve the tree: (1) LF before every token, (2) space -> LF, (3) space -> CRLF, (4) space -> `// | x -> y\n`, (5) `_renamed` suffix on names (compared with `#`).
- **Layout** ([layouts.lyr](layouts.lyr), [laid.lyr](laid.lyr), [relaid.lyr](relaid.lyr)): formats all 21 cases in separate processes. Recovered expressions stay unformatted; `SYN.BAR.021` formats complete `g` and keeps broken `f`. All 16 complete cases + `SYN.BAR.021` match hand-written layouts (e.g., `SYN.BAR.014`), re-parse to the same tree, and reach a fixed point (`layouts: 21 bars cases, 17 at a fixed point`). `relaid.lyr` verifies 4 rewrites (`relaid: 16 bars layouts under four rewrites`; ignoring CRLF fails `SYN.BAR.001`). Column-based sequences are in [blocks.md](blocks.md).
- **Broken declarations** ([broken.lyr](broken.lyr)): formats 17 units around broken decls (unclosed group, junk, bodyless arm, broken 1st decl after BOM, comments, CRLF, adjacent broken decls, open multiline hole, quote-merging breaks, malformed-byte-cut comments). Surrounding decls lay out; 4 broken expressions never format. Fault controls: omitting `layout_apart` fails `quotes`; skipping cut-comment remainder or attaching error token to prior value fails `rest`.

## Equality, handlers, sources, and tokens

- **Equality**: lossless trees for [binding, update, and equality](../../../lyren/.x/spec/10-elaboration.md#binding-update-and-equality) are checked via [SYN.BIND](../../../lyren/.x/tests/syntax/bindings/) (3 syntax errors stay recovered: `true = true = true`, `(x := 1)`, `(x := (1, 2))`). [identity cases](../../../lyren/.x/tests/types/identity/origins.lyr) are checked by [corpora.lyr](corpora.lyr) + [laid.lyr](laid.lyr) + [kept.lyr](kept.lyr) + [levels.lyr](levels.lyr) (catches token gluing on `TYP.IDENT.003`, string collapse, wrong close indent on `TYP.TERM.008`, bars beside `with` on usage `branches`).
- **Handlers** ([handlers.lyr](handlers.lyr), [steady.lyr](steady.lyr), `settled.lyr`, [scopes.lyr](scopes.lyr)): replays all 10 [handlers.jsonl](../../../lyren/.x/tests/placement/handlers.jsonl) rows of [construction in place](../../../lyren/.x/spec/25-placement.md) against [Ch. 28 handler rules](../../../lyren/.x/spec/28-computation.md#handler-values) (`missing_body` recovers `(missing body@14)`; other 9 parse completely, survive line-break rewrites, and settle: `handlers: 10 rows, 1 recovered`; `settled: 9 rows at a fixed point, 1 recovered and never laid out`). `scopes.lyr` checks 21 neighbors (`let x := with f a;`, `with escape`, `with f (a);`, postfix `with`, `new u8 with`, `opaque` after `:=`, 6 broken scopes: `scopes: 21 handler neighbors`).
- **Sources, aligned layouts, and fixtures**:
  - [sources.lyr](sources.lyr) pins 46 located trees (20 equality and comparison cases, 13 usage/binding cases incl. closing `(a;` before `let g := 0`, 4 leading-bar cases, 6 reserved Unicode glyphs/non-ASCII/malformed bytes/snowman, 2 constructor-result cases—circle HIT `( | base | loop : base = base )` [Ch. 9](../../../lyren/.x/spec/09-types.md)/D53 and implicit-binder `cons`, plus unterminated `let x "a := 1` -> `(missing define)`): `sources: 46 cases`.
  - [aligned.lyr](aligned.lyr) pins 48 layouts (9 clauses/sums/callbacks/Ch. 2 `option`/`new` constructors/blocks, 7 [brackets](#brackets), 1 range, 10 [effect rows](#effects), 9 handler neighbors, 3 [constructor results](#constructors), book `console`/`read_text`/hole callback, 6 single/multi-clause callbacks; [alignment](../../../lyren/fmt/README.md#alignment) runs later): `aligned: 48 layouts at a fixed point`.
  - [fixtures.lyr](fixtures.lyr) parses and formats the 11 top-level [tests/dependent](../../dependent/) fixtures (`fixtures: 11 files at a fixed point`).
- **Tokens, literals, numerals, lexical, and lines**:
  - [tokens.lyr](tokens.lyr) / [token_cases.lyr](token_cases.lyr) ([tokens.md](tokens.md)); [contents.lyr](contents.lyr), [fragments.lyr](fragments.lyr), [origins.lyr](origins.lyr), [chars.lyr](chars.lyr) ([literals.md](literals.md)); [bits.lyr](bits.lyr), [agree.lyr](agree.lyr), [decimals.lyr](decimals.lyr) ([numerals.md](numerals.md)).
  - [lexical.lyr](lexical.lyr): `"${"a"}"`, multiline indent/tab, CRLF detection outside strings, BOM, scientific floats (`1.25e-2`, `2.5E+10`), `.`/`?` spacing (`x.0 .1`, `0x1 . f`, `x.0.size`, `1.f`, `m.1.1.0`, `1e5.0`, `"a"?`), `raw` followed by string on next line vs `raw "x"`, and `e`+U+0301 (3 bytes, 2 scalars, 1 grapheme): `lexical: 26 layouts at a fixed point, a grapheme of 2 scalars`.
  - [lines.lyr](lines.lyr): comments before line-starting closers, broken groups/projections, continuation indentation, and pipes/chains/CRLF: `lines: 28 layouts at a fixed point`.

## Brackets

[brackets.lyr](brackets.lyr) pins 33 cases from rules 14 and 16 of [lyren/syntax/README.md](../../../lyren/syntax/README.md):
- 18 indexing/bracket cases from the spec and [rule corpus](../../cases/) (`xs[i]` vs `xs [i]`, `ref xs[0]`, `swap (mut xs[1]) ys`, `visit [7, 8] consume_once`, `[]`, `utf8.decode [195]`, `(3, [7, 5, 12])`, `m[i][j]`, `a.b[i].c`, `frame_length` from [00-design.md](../../../lyren/.x/spec/00-design.md), superseded `(0 x : nat)` of [TYP.USAGE.013](../../../lyren/.x/tests/types/usage/rejections.lyr) -> `(error 0 x)`, 4 broken brackets, `let xs[0] := 1` missing `:=`).
- 8 spread cases (`(..base, y := 2)` [R169](../../../lyren/.x/tests/types/products/spreads.lyr#L10), `(..p, 0)` [R171](../../../lyren/.x/tests/types/products/spreads.lyr#L37), `buf (..x, data := [1, 2, 3])` [R178](../../../lyren/.x/tests/types/products/spreads.lyr#L137), `f {..defaults, size := 4}`, and 4 broken spreads).
- 4 range cases (`xs[1..4]`, `mut xs[i..i + k]`, `xs[1..]`, non-index `[1..4]`).
- Summary: `brackets: 33 cases at a fixed point`.

[operators.lyr](operators.lyr) pins 14 cases (`operators: 14 cases at a fixed point`): rule 15 `?` (`(request ()?; finish x)` [INF.USE.011](../../../lyren/.x/tests/inference/usage/contracts.lyr), `-f x?? + g y? * 2`, lone `?`), shifts between `&` and `+` (`a < < b` missing middle), comparison chains (`0 < mark 3 < mark 5` [R229](../../../lyren/.x/tests/syntax/operators/precedence.lyr#L12), chained under `&&`, `(a < b) < c`, trailing `<`), and right-associative `**` (`a ** b ** c` [R232](../../../lyren/.x/tests/syntax/operators/precedence.lyr#L56), `2 * x ** 2 + y * z`, spaced `a * * b`). [aligned.lyr](aligned.lyr) pins 7 layouts of these forms.

## Holes, edits, and rereads

- **Holes** ([holes.lyr](holes.lyr), [holes.out](holes.out)): pins 34 located trees from rule 17 and [lyren/.x/tests](../../../lyren/.x/tests/) (`R220`, `R212`, `R221`/`syntax_nested` of the [source profile](#scenarios-of-the-source-profile), `R224`, `R265`, `R269`, `R214`, `\${`, nested braces/match/clauses/multiline, 8 broken holes, 4 unclosed multiline holes preserving following `(let g 2)`, 2 unclosed inner strings, 2 comment-hidden `}`, `ff` in inner string, 4 failing inner literals). Fault controls catch leaf-only string lexers and hole-formatting/group-breaking layouts; step/token limits run under [Limits](#limits). Summary: `holes: 34 cases, 2 layouts at a fixed point`.
- **Nested spans** ([nested.lyr](nested.lyr)): pins every node kind/span for 6 deeply nested/CRLF/broken (`ff`, U+202E) literals (`nested: 6 literals, every node at its place`).
- **Incremental edits** ([edits.lyr](edits.lyr)): follows `syntax_edit` across 5 deleted inner closers (`let s := "${f {x}}"`, `f {a := g {b := 1}}`, `"${f (x)}"`, `'('`, `'}'` in hole), verifying recovery and byte-identical node-table restoration on the same arena (`edits: 5 inner closers deleted, recovered and restored`).
- **Rereads** ([rereads.lyr](rereads.lyr)) checks the edit boundaries at each byte of a word, then applies 300 edits and their reversals to [rereads.txt](rereads.txt) both alone and with [rereads_broken.txt](rereads_broken.txt) appended. Each tree must match a [fresh parse](../../../lyren/syntax/reread.md). The [runner](../document/runner.lyr) also checks how many declarations survive in each direction.

## Constructors

[constructors.lyr](constructors.lyr) pins 18 located trees from rules 3 and 9 (`constructors: 18 cases at a fixed point`): indexed `ilist` ([02-language.md](../../../lyren/.x/spec/02-language.md), D04: `nil : ilist a 0`, `cons (a, ilist a n) : ilist a (succ n)`), grouped union results, guarded arms, arrow termination, and 6 recovery cases (result after bare bar, later result, bare/stray arrow, missing result type, trailing bar). [aligned.lyr](aligned.lyr) pins 3 layouts.

## Effects

[effects.lyr](effects.lyr) pins 22 located trees from rules 18–19 (`effects: 22 cases, 40956 effects in one row`): [21-resources](../../../lyren/.x/spec/21-resources.md) rows, single effects, rows in clauses/locals/callbacks/constructors, `console` record/pair commas, `read_text`, 6 recovery cases, operation decls (`let` ending after function type with row vs missing value), and 40,956 effects in one row. [aligned.lyr](aligned.lyr) pins complete layouts. Rows are parsed only (checker marks them unsupported).

## Corpora

[corpora.lyr](corpora.lyr) replays [usage](../../../lyren/.x/tests/types/usage/), [erasure](../../../lyren/.x/tests/types/erasure/), [rank](../../../lyren/.x/tests/inference/rank/), [runtime index](../../../lyren/.x/tests/types/indices/), [binding](../../../lyren/.x/tests/syntax/bindings/), [relation](../../../lyren/.x/tests/evidence/relations/), [name](../../../lyren/.x/tests/inference/names/), [term](../../../lyren/.x/tests/types/terms/), [identity](../../../lyren/.x/tests/types/identity/), [usage inference](../../../lyren/.x/tests/inference/usage/), and [view](../../../lyren/.x/tests/inference/views/) shards (one run per process). Parse-rejected cases (`TYP.USAGE.012`–`014`) must recover; all others must parse completely and settle to the same tree via [laid.lyr](laid.lyr) (including brackets, `?`, `α`, `→`). The runner verifies shard row counts dynamically (e.g. `corpora: 19 next rows, 3 of them rejected at parse`).

## Limits

Each mode accepts its boundary input, rejects one step past with its specific reason and no output, then reuses the arena/buffer to parse and format `x | y`.

| Mode | Case | Last accepted | Reason past it |
| --- | --- | --- | --- |
| `n` | Final node, followed by the first scratch word | 65,520 nodes | Nodes, scratch word intact |
| `n` | Nested parens, holes, multiline holes, `with h (...)`, brackets, spreads | 15 | Depth |
| `n` | Nested callbacks `(\| x -> ...)`, blocks, 9 operator levels in parens | 10 | Depth |
| `n` | Function type arrows, right-assoc powers `x ** x ** ...` | 30 | Depth |
| `n` | Nested matches, handlers `(let x := with ...; x)` | 20 | Height (depth at 64) |
| `n` | `x + x + ...` / indices `x[0][0]...` | 62 ops / 61 indices | Height |
| `s` | Source bytes / `f $ $ ...` / `( \| : t ... )` / layout in 1,032B buf | 524,287B / 1,024 errors / 1,024 missing names / 1,024B | Source / Repairs / Repairs / Layout |
| `t` / `h` | `(x, x, ...)` / `"${(x, x, ...)}"` | 81,920 tokens / 40,956 commas | Tokens |

Mode `h` also verifies 4 holes × 30 additions stay in the step budget (runs in 0.54 s on Apple silicon, within the ~1.1 s native budget).

## Drawn sources

[drawn.lyr](drawn.lyr) + [pieces.lyr](pieces.lyr) (ZX81 PRNG) fuzz 1,000 expression sources, 1,000 literal/hole sources, and 300 wrapped units (`let a:=0` ... `let c:=|x->x`):
- Invariants: no step failure (only depth limits, after which arena parses `x`); repair count = missing + error nodes; recovered expressions never format; complete trees format preserving non-whitespace bytes, re-parse identically, reach a fixed point, and pass `levels.lyr`.
- Exact pinned tallies: `drawn: 1000 sources, 377 complete and laid out, 593 recovered, 30 at the depth limit`; `drawn: 1000 sources of literals, 133 complete and laid out, 837 recovered`; `drawn: 300 units, 191 laid out around a broken declaration`.
- The [leading bar rule](../../../lyren/.x/spec/05-bars.md#leading-clause-bars)
  moves two expressions, one literal case and seven wrapped units into recovery.
  For example, the value in `let b:=0-> raw` needs a bar before `0`.
- Caught regressions: `""".0`, `0 .0`, `raw` before `"""`, `__ [0]`, missing-node repair count on `9<(..with(h)( "s")`, dropped comments on `[! _ ]<=x//c`, bad close level on `[ | x -> (`, #1319/`x //c`, #1336/`raw` before `"s" with`, and hole tokens kept in main table on `"a${x}" "a${x}".x == ¬ "a${x}"`.

## Scenarios of the source profile

Status of the 16 [profile](../../../lyren/.x/spec/01-profile.md) scenarios from `lyren/.x/tests/syntax.jsonl` (`legacy` field):

| Scenario | Requirement | Status |
| --- | --- | --- |
| `syntax_nfc`, `syntax_dup`, `syntax_text` | Composed/decomposed `é` binder, duplicate decl, text compare | `SYN.OP.036` (`17`), `SYN.OP.037` (`duplicate_name`), `SYN.LIT.731` (`2`) |
| `syntax_bidi`, `syntax_invalid`, `syntax_grapheme` | U+202E in name, bytes `61 ff 62`, `e`+U+0301 (3B/2S/1G) | `SYN.OP.032`, `SYN.OP.046`, `SYN.OP.047` + [lexical.lyr](lexical.lyr) |
| `syntax_arrow`, `syntax_raw`, `syntax_quotes`, `syntax_indent`, `syntax_nested` | `→`/`->`, raw `\n`/`${`, 4 quotes around 3, short indent, nested hole | `SYN.OP.039`, `SYN.LIT.390`, `SYN.LIT.389`, `SYN.LIT.419`, `SYN.LIT.387` |
| `syntax_edit` | Delete and restore inner closing brace | [edits.lyr](edits.lyr) (no case holds an edit) |
| `syntax_syntax`, `syntax_escape` | Competing parses; extension past closer | `SYN.GRAMMAR.013` (`R248`), `SYN.GRAMMAR.018` (`R258`) (draft) |
| `syntax_fuel`, `syntax_limit` | 1,000,001 expansion reductions; 65,537 tokens | None (no adapter computes an expansion) |
