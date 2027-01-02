# Lyren syntax trees

Parses Lyren expressions and declarations into lossless syntax trees before name resolution, following the [clause-boundary rules](../.x/spec/05-bars.md) (a bare `|` ends a clause body at its own delimiter depth; elsewhere `|` is infix). Broken input retains zero-width missing nodes and intact siblings. S0, C0, and the [dependent checker](../compiler/dependent/) keep separate parsers.

Join sources in order with [join.sh](../../.x/join.sh) and append [main.lyr](main.lyr) for the filter. Units without their own memory declaration start with [memory.lyr](memory.lyr) (arena > 1 MiB); compile units > 122,879 bytes with the [wide compiler](../bootstrap/c0/core/README.md#units-with-more-tokens).

1. [arena.lyr](arena.lyr): arena layout, source and node table (sufficient for tree-image readers).
2. [tokens.lyr](tokens.lyr): token kinds/table, failure/depth registers, limits (parser only).
3. [scalars.lyr](scalars/scalars.lyr): UTF-8 decoding, bidi controls, and where a name or a number ends. It is a module of Lyren with [S0 in the tree](../bootstrap/pinned/README.md), so an edit needs one more step before the boot. [reorder.lyr](reorder.lyr) and [names.lyr](names.lyr) give its functions offsets in the source. [characters.lyr](scalars/characters.lyr) beside it reads [character literals and escapes](literals.md#characters) in the same way.
4. [lexer.lyr](lexer.lyr), [multiline.lyr](multiline.lyr), [composed.lyr](composed.lyr): tokenization, multiline strings, and decomposition for the [checker](../elaborate/names.md).
5. [blocks.lyr](blocks.lyr): inserts implicit [block](#blocks) tokens. [lists.lyr](lists.lyr) ends inner lists at an outer bar.
6. [kinds.lyr](kinds.lyr), [expressions.lyr](expressions.lyr), [groups.lyr](groups.lyr), [clauses.lyr](clauses.lyr), [loops.lyr](loops.lyr): node kinds/builders/budgets, operands, groups, effect rows, clauses, matches, loops, declarations.
7. [output.lyr](output.lyr), [observe.lyr](observe.lyr) (optional S-expression printer)
   and [layout.files](layout.files). The [line rules](spacing/lines.lyr) choose
   separators, callback boundaries and how far to preserve a broken declaration.
   [Trivia scans](spacing/trivia.lyr) take absolute byte offsets in the parser arena.
   [layout.lyr](layout.lyr) walks the tree and marks the token rows.
   [writer.lyr](writer.lyr) writes the formatted text.
   [reread.lyr](reread.md) maintains trees across edits.

Every clause starts with a bar, including a single callback or match arm.
[Missing bars](missing_bars.lyr) leave a zero-width error at the first pattern.
Only recovery builds such a list. Arrows in types keep their ordinary meaning.

Standalone arena-only readers: [text.lyr](text.lyr) (string [contents](#literal-contents)), [fragments.lyr](fragments.lyr) (text between holes), [origins.lyr](origins.lyr) (byte origins), [integers.lyr](integers.lyr) (integer values), [numerals.lyr](numerals.lyr) ([IEEE bits](numerals.md#ieee-bits)), [decimal.lyr](decimal.lyr) (fixed-decimal coefficients).

Filter protocol (stdin: request byte + source): `T` prints `parsed`/`recovered` + S-expression; `F` prints [layout](#layout) (or recovered expression unchanged).

```text
$ printf 'T| x -> x |> f | y -> y' | syntax
parsed
(clauses (clause (x) (|> x f)) (clause (y) y))
$ printf 'Fmatch x with|a->0|b->1' | syntax
match x with
  | a -> 0
  | b -> 1
```

## Grammar

Sources starting with `let` (possibly after error tokens kept as junk) parse as a declaration unit; others parse as one standalone expression. Only two rules depend on spacing: `[` indexes an immediately adjacent operand (rule 14), and indentation separates [block](#blocks) steps.

```text
unit        = declaration+
declaration = "let" [scope] (name (":" operation | [":" signature] ":=" expression)
            | "{" name ":" signature "}" ":=" expression | selection)
operation   = signature              -- rule 19, then next let or EOF
scope       = "{" name {"." name} "}"
selection   = name ("." (name | number | group))+
signature   = expression             -- rows after /, rule 18
expression  = clauses | arrow
clauses     = clause+
clause      = "|" atom* [":" result] ["when" slot] "->" body
slot        = infix                  -- | is infix, -> ends slot
result      = infix                  -- bare | or -> ends it, rows too
body        = arrow                  -- bare | ends body
arrow       = infix ["->" arrow]
infix       = callback (operator callback)*
row         = infix ("," infix)+     -- after /, each tighter than /
callback    = operand ["with" clauses]         -- with ends a slot instead
operand     = "match" slot "with" clauses | ("-" | "!") operand
            | (scope | binder+) ("?" suffix*)*
scope       = "with" handler "(" [elements] ")"
handler     = (name | group) ("." (name | number | group))*
binder      = postfix ["@" quantity]          -- @ only after plain name
postfix     = (atom | "." name) suffix*
suffix      = "." (name | number | group) | index
index       = "[" [range | elements] "]"      -- no space/comment before [
range       = element ".." expression [("," | ";") elements]
atom        = name | number | string | char | group
string      = text ("${" hole "}" text)*      -- one token, rule 17
char        = "'" text "'"                   -- one token, literals.md
hole        = expression junk*               -- standalone expression
quantity    = "0" | "1" | name | "(" quantity ")"
group       = "(" [elements] ")" | "[" [elements] "]" | "{" [elements] "}"
elements    = element ("," element)* [","] | element (";" element)* [";"]
element     = binding | sum | spread | expression [":" expression] [":=" expression]
spread      = ".." expression                -- product component only
binding     = "let" atom+ [":" signature] ":=" value       -- then ";"
value       = scope | ["with"] expression    -- rule 13 picks reading
sum         = ("|" atom* [":" result])+      -- first ends at | or )
```

**Lexing.**
- Keywords: `let`, `match`, `with`, `when`. Tokenize `||` and `|>` before `|`. Reserved [source-profile](../.x/spec/03-syntax.md) glyphs map to canonical tokens (`→`=`->`, `≤`=`<=`, `≥`=`>=`, `∧`=`&&`, `∨`=`||`, `¬`=`!`, `forall`=`∀`, `exist`=`∃`); trees print ASCII, layout [prints glyphs](../fmt/README.md#symbols) except arrows which keep input spelling.
- Identifiers start with letter/`_` and continue with letters, `_`, Unicode decimal digits, U+00B7, U+0300–U+036F (except U+034F), U+3099, U+309A. Supported letter scripts: ASCII, Latin-1/Extended/Additional, spacing modifier letters, Greek (with accented capitals), Cyrillic (+Supplement), Armenian, Georgian, Cherokee, kana, Han (unified extensions through J, excluding gaps/compatibility ideographs; kana/Han admit XID_Start marks), Hangul, Deseret (e.g., `µs`, `col·lega`, `Ґа`, `ết`, `Άλ`, `ユーザー`, `人々`, `値２`).
- Strings end at the next unescaped `"` on their line outside holes. Invalid UTF-8 bytes or bidi-reordering controls (e.g., U+202E, checked solely by `lex_source_end` in [names.lyr](names.lyr)) in strings/holes/comments emit error tokens (consuming one invalid byte or whole bidi char) without breaking string/comment termination (`"a<ff>b" c` -> `"a<ff>`, `b"`, `c`; `\` never absorbs bytes `> 127`, so `"\é"` stays a string rejected by `text.lyr`, while `"\<ff>"` errors). Leading BOM is trivia; interior U+FEFF is an error token. Comment error tokens attach as junk per [comment_errors.lyr](comment_errors.lyr).
- Holes `${...}` nest braces and strings (one string token; line comments inside holes hide the rest of the line; unclosed holes before line break/EOF turn the literal into an error token; `\$` escapes `${`). Multiline strings open with `>= 3` quotes + newline and close on a line of exact quote count ([multiline.md](multiline.md)). `raw` + spaces/tabs + quote on the same line forms one raw string token (no escapes/holes; works on multiline and inside holes, not after `αraw` or across newlines). Layout preserves every byte of string tokens.
- Numbers: decimal with optional `.digits` (`0..10` stays a range) and `e`/`E` exponent (`1.25e-2`, `2.5E+10`), or hex `0x` + hex digits + optional `.hex` + `p`/`P` binary exponent (R189 `0x1.8p+1`; `0x1e5` is one number). Suffixes/malformed tails join into one error token (`42u32`, `1e`, `1_000`, `0X1f`, `0x`, `0x1p`, per [Ch. 14](../.x/spec/14-data.md)). The checker evaluates exact values (`1e5`, `2.0` fit `u32`; `1.5` does not).

**Disambiguation rules:**
1. Clause bodies stop at bare `|` before checking infix precedence (`| x -> f x + n | y -> 2` has two clauses).
2. Groups reset the bar stop (`(x | y)` is infix; `(| y -> (x | y))` sets an inner stop).
3. Match subjects, guards, and result types are slots ended by `with`/`->`; bare `|` is infix in subjects/guards but ends result types (`| x : (nat | string) -> x`).
4. A line-leading bar at an outer list’s column resumes that list within the same group.
   Inside a line, only a group boundary or `;` ends the list.
5. Bodies never start with a clause list (`| x -> | y -> 1` leaves the first body missing).
6. Clause headers are flat sequences of atoms/selections (`shapes.line`); elaboration distinguishes constructors from parameters.
7. [Usage](../.x/spec/04-typed-clauses.md#usage-annotations) `x @ q` binds tighter than application (only `0`, `1`, names, or `(q)`; legacy `(0 x : a)` errors on `0`, while `u8 3` still applies).
8. `let` at group-element start is a local binding ended by `;`; `let _ := with alloc r; sample ()` desugars to callback binding `(with (_) (app alloc r))` unless rule 13 opens a scope.
9. Leading `|` in a group starts a clause list if followed by `->`/`when`, or a sum constructor list (`(| none | some a)` / GADT `(| nil : ilist a 0 | cons (a, ilist a n) : ilist a (succ n))`) if followed by `|` or close delimiter; empty header `(| : t)` yields `(missing header)`.
10. `:=` roles ([Ch. 10](../.x/spec/10-elaboration.md#binding-update-and-equality)): binding after `let`; product field `(x := 1,)` (singleton needs `,`); named arg `id {a := nat} 42`; sequence update `(x := 2; x)` (trailing update misses `;`, chained `:=` is junk).
11. `.` selects members tighter than application (`ieee.equal x y`); `let ops.(local := answer)` renames; unary `.name` is a [projection](../.x/spec/02-language.md#projections-and-pipelines) (`(app map (. name))`); prefix `-`, `!`, `~` apply to the next operand.
12. Postfix `with` outside slots passes clauses as a final argument ([callback](../.x/spec/02-language.md#control-as-application), [`new u8 with | () -> 3`](../.x/spec/07-defaults.md#direct-construction)); [`opaque`](../.x/spec/12-kernel.md#opaque-definitions) takes clauses directly after declaration `:=`.
13. Leading `with` opens a [handler scope](../.x/spec/28-computation.md#handler-values) (`with (alloc r) (leaf 42)` or before a block, where the handler may be an unparenthesized call; trailing token `with h (f) x` errors). After `let x :=`, a following body makes a scope (`let _ := with f (a);`), whereas `let _ := with (f (a));` is a rule-8 callback binding.
14. `[...]` produces `(brackets ...)`; adjacent `xs[0]` indexes tighter than application (`a.b[i].c`), while spaced `visit [7] f` is an argument. Ranges `xs[1..4]` (`(.. 1 4)`, looser than operators) appear only as the sole/first index element. Handlers and declaration names take no index.
15. Postfix `?` ([Ch. 21](../.x/spec/21-resources.md)) applies to a whole application/scope tighter than prefix/infix (`-f x? + 1` = `(+ (- (? (app f x))) 1)`) and chains with suffixes.
16. Leading `..` spreads in products/braces (`(..base, y := 2)`, R169/R171, `f {..defaults, size := 4}`, singleton needs `,`); elsewhere (`(..a; b)`, `[..xs]`) stays `(error .. a)`.
17. String holes ([Ch. 3](../.x/spec/03-syntax.md#literals)) parse as standalone expressions into `(string "..." (hole ...))` children (R220/R212/R221); broken holes recover inside the hole; hole tokens are lexed past the token table and dropped after parsing.
18. Effect rows after `/` in signatures/clause results/constructor results chain on `,` (`(effects ...)` for >= 2 effects; single effect stays `(/ u8 log)`), stopping at `->`; elsewhere `,` keeps its group/guard role (`let v := a / b, c` errors on `, c`).
19. Top-level `let` may omit `:= value` when its signature is a function type ending in an effect row ([operation](../.x/spec/28-computation.md#operations), e.g., `let read_file : string -> string / fs.read`); non-arrow types, rowless signatures, and local bindings still require `:=`.

[Equality](../.x/spec/02-language.md#equality-and-comparison-precedence)
shares the comparison level but cannot occur in a chain. Write `(x |> f) = y`
to compare the result. Without parentheses `x |> f = y` pipes into `(f = y)`.

**Stage precedence (loosest to tightest):** `|>`, `||`, `&&`, comparisons ([chained](../.x/spec/02-language.md#operators-and-extension-scopes): `0 < mark 3 < mark 5` -> `(chain 0 (< (app mark 3)) (< (app mark 5)))`; R229), `|`, `^`, `&`, `<<`/`>>`, `+`/`-`, `*`/`/`/`%`, `**` (right-associative, R232; prefix binds tighter: `-x ** 2` = `(** (- x) 2)`). `->` associates right outside slots.

## Blocks

[blocks.lyr](blocks.lyr) inserts zero-width `(` / `;` / `)` tokens (`hidden` distinguishes them; `token_at` returns the last token at an offset) for indented [sequences](../.x/spec/03-syntax.md#layout-of-sequences) so block and parenthesized syntax yield identical trees:

```text
$ printf 'T| x ->\n  f x\n  g' | syntax
parsed
(clauses (clause (x) (group (seq (app f x) g))))
```

- Only a clause `->`, a line-ending `:=`, or a handler end ([scopes.lyr](scopes.lyr)) opens a block. Single-step blocks add no group unless starting with `let` or a handler without parens; closing `)` is placed after trailing comments belonging to the block.
- Misaligned columns or leading tabs emit `token_lost` (editor [N17](../lsp/README.md#sources-in-lyren)). Under-indented `|`, `|>`, or body-start tokens wrap in error nodes storing the expected 1-based column (e.g., `(|> a (error |> #5 b))`).
- String holes have no blocks; unclosed groups close when indentation [leaves them](unclosed.md) (`token_unclosed`); bare `;` outside parens is `token_loose` ([ungrouped.md](ungrouped.md)).

## Recovery

A column-1 name followed by `:` or `:=` after a declaration/import inserts a zero-width `let` (kept invalid). Recovery scans ahead for `->` only to distinguish [unparenthesized constructors](ungrouped.md) from clauses and [multi-step arm bars](ungrouped.md#arms-of-several-steps) from infix `|`, never consuming the next `let`. Missing nodes have zero width at the previous token's end.

| Input | Recovered tree |
| --- | --- |
| `\| x -> x \| y` / `match x with \| a -> n \|` / `new u8 with` / `let y := opaque \| 4` | Missing arrow+body / header+arrow+body / `arms` / arrow+body |
| `\| x -> (x \| ) \| y -> 0` / `\| x -> \| y -> 1` | `(missing operand)` in group / `(missing body)` in first clause |
| `(a` / `xs[i` / `let x := f (a (b)` + `g x` at `let` col | `(missing close)` (group closes [before `g`](unclosed.md)) |
| `(x @ : a)` / `(x := 1)` / `(..a; b)`, `[..xs]` / `(a; x := 2)` | `(missing quantity)` / `(missing comma)` / `(error .. a)` / `(missing semicolon)` |
| `(\n  let x := 1\n  let y := 2; y)` / `(\| x \| y -> 1)` / `(let x := 1)` / `(let x := with; x)` | `(missing semicolon)` / sum + error `-> 1` / `(missing body)` / `(missing value)` |
| `with (alloc r)` / `with alloc r\ncount a` / `with 3 (x)` | `(missing body)` / `(missing body)` + next step / `(missing handler)` + `(missing body)` + error |
| `let f := (a;` + `let g := 0` / `let f :=` + `let g := 1` / `let f : u32 -> u32` | Group closes before `let g` / `(missing value)` / `(missing define)` + `(missing value)` |
| `"x=${1 + }"`, `"${}"` / `"a${)}b"`, `"${let}"` | Hole `(missing operand)` / missing operand + error token |
| `"""\na ${x\n"""` / `"""\na ${f "b\n"""` / `"""\na ${"b<ff>"} c\n"""` + `let g := 2` | Hole `x` + `(missing close)` / `(app f (error "b))` + `(missing close)` / 2 error tokens, `let g` intact |
| `let f : a / x, := g` / misaligned block line `b` | Row `(missing operand)` / `(error b)` |
| `let x = 1`, `let a<U+202E>b := 1`, `let a<U+202E>.b := 1`, `a.<U+202E>b`, `let core.<U+202E>(option)` | `(error =)` stands for `:=`; bidi error token keeps value/selection ([cut_names.lyr](cut_names.lyr)) |
| `\| x -> a; b` / multi-step arm missing group | Group holds [`(missing open)`](ungrouped.md) / [`(missing group)`](ungrouped.md#arms-of-several-steps) |

An unclosed local `let` reaching EOF or another `let` rewinds once (linear work) to close the group and parse `let` as a top-level declaration—unless indented at the previous step's column (`> 1`), where only `;` is missing (likewise after a step with an error, [steps.md](steps.md)). Other missing kinds: `with`, `arms`, `name`, `define`, `value`, `handler`. `syntax_complete` is `false` whenever any missing or error node exists.

## Trees

Leaves keep source spelling; other nodes print as S-expressions (node records store kind, detail byte, height, and byte span):
`(op x y)`, `(-> a b)`, `(app f x y)`, `(group e)`/`(braces e)`/`(brackets e)`/`(group)`, `(tuple a b)`/`(seq a b)` (trailing `,`/`;` preserved), `(: x t)`, `(clauses ...)`, `(clause (x y) (when g) body)`, `(match subj (clauses ...))`, `(scope h body)`, `(@ x 1)`, `(= x y)`, `(field x 1)`/`(update x 2)`/`(rename local answer)`, `(spread base)`, `(. ieee equal)`/`(index xs (brackets i))`/`(- 0.0)`, `(? ...)`, `(chain a (< b) (<= c))`, `(string "${a}/${b}" (hole a) (hole b))`, `(/ t (effects a b))`, `(let f val)`/`(unit ...)`, `(let (x) val)`/`(with (x) val)`, `(sum (none) (some a))` / `(sum ((nil) (: (app ilist a 0))))`.

## Layout

Preserves every comment and token (except canonical glyphs), changing only whitespace so output re-parses to the same tree. Broken declarations in a unit stay verbatim, with each indented `let` that recovery split from them (adding one space if a newline would open a multiline string, e.g. `"""let g`); recovered standalone expressions stay unchanged.

- **Indentation (2 spaces/level):** Clause bars indent 1 level below `:=`/`with` (or align at group/margin level; single inline clauses like `path {| i -> a} x y` stay inline). Block steps indent 1 level below `->`/`:=` (keeping trailing comments inside). Comment-split bodies indent further. Chains of `>= 2` `|>` align 1 level below input ([canonical layout](../.x/spec/02-language.md#canonical-layout)); groups containing chains, clauses, matches, sequences, sums, or comments break 1 level in.
- **Spacing:** Single space between tokens (including before `->`/`:=`), none inside delimiters, before `,`/`;`, around member `.`, or before index `[` / `?`—except space after multiline string closing quotes before `.`/`?`, and space disambiguating numeric `.` (`x.0 .1`) or projection `.` (`0x1 . f`, `map .name`).
- **Blank lines & newlines:** 1 blank line before each formatted declaration; comment-line starts, leading doc blocks (`///`), and blank lines after comments are preserved; other blank lines collapse. CRLF and leading BOM are preserved.
- **Fixed point:** Formatting is idempotent; only comment spacing, block lines, breaks before `[`/`.name`, and breaks between `raw` and `"` are significant. Example: `(match a with | x -> f x; g y)` formats with `match` indented inside `( ... )`, `| x -> f x;` indented beneath `match`, and `g y` aligned with `match`.

## Limits and cost

Any limit fails the parse with `L<reason>@<offset>` and traps (arena remains reusable):

| Reason | Limit |
| --- | --- |
| 1 / 2 / 3 | 524,287 source bytes / 81,920 tokens (incl. EOF & block signs) / 65,520 nodes (incl. [checker](../elaborate/README.md) nodes) |
| 4 / 5 / 6 | 32 nested expr/operand/hole levels / 1,024 missing+error nodes / `4 * tokens + 64` loop steps (incl. hole tokens) |
| 7 / 8 / 9 | Tree height 64 (62 infix ops, 61 indices, 20 matches) / 400,000 output bytes / 160 closed [modules](../elaborate/modules.md) |

Nesting caps native recursion: 15 parens/brackets/scopes, 10 callbacks, 10 nested [block+binding+match](../../tests/compiler/syntax/README.md#limits) levels, 15 nested holes (16th stops; lexer alone allows 32). Effect rows are height 1 (40,956 effects fit and the next one hits the token limit).

A parse arena takes 3,559,936 bytes. The token table reserves 12 bytes per
row. The [benchmark](../../.x/bench/syntax_limits.md) exercises all three
limits in one program and measures [small-file cost](../../.x/bench/syntax_limits.md#small-file-cost).

## Literal contents

[literals.md](literals.md) documents character literals, [text.lyr](text.lyr) (string/char decoding), [fragments.lyr](fragments.lyr) (inter-hole text), and [origins.lyr](origins.lyr) (source byte mapping).

## Numeral values

[numerals.md](numerals.md) documents IEEE bits, fixed decimals, fixed integers, rounding, and rejections across [integers.lyr](integers.lyr), [numerals.lyr](numerals.lyr), and [decimal.lyr](decimal.lyr).

## Not yet

- Missing: declared precedence graphs, range operator `..` outside an index (`1..3`
  errors, while `xs[i..j]` parses), full Unicode identifier properties
  ([names.md](../elaborate/names.md)), width/alignment in `syntax` itself (handled by
  [`lyr fmt`](../fmt/README.md#lyren) via [width.md](../fmt/width.md) and
  [alignment](../fmt/README.md#alignment)).
- Downstream support: hover uses literal/numeral decoders (evaluator [rounds numerals
  itself](../interpret/floats.md)); checker types holes, escapes,
  [`char`](../elaborate/characters.md), [arrays](../elaborate/arrays.md), comparison
  chains, product spreads, and [effect rows](../elaborate/rules.md) (<= 1
  variable/region; group-element callbacks still take 1 effect), and rejects GADT
  constructor results in [recursion.md](../elaborate/recursion.md) as `unsupported
  type`; the [generator](../generate/README.md) reads [arrays](../generate/arrays.md),
  comparison chains, product spreads and [`?`](../generate/results.md); tree images
  validate the first 37 node kinds, including effect rows and char literals.
- Pending spec decision: [INF.USE.012](../.x/tests/inference/usage/contracts.lyr) (`let _ := with defer (finish x);`) parses as a rule-13 scope rather than callback `with (defer (finish x));`. See [syntax tests](../../tests/compiler/syntax/README.md).
