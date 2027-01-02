# lyr lsp

LSP server invoked as `lyr lsp` (optional `--stdio`; any other argument errors) over
stdin/stdout with `Content-Length` CRLF framing, UTF-8 JSON, zero-based lines, and
UTF-16 character offsets.

## Document lifecycle and core features

- **Buffers & versions.** Tracks unsaved buffers by URI, supporting full and incremental
  sequential edits (out-of-line character = end of line). Document
  [versions](numerals/versions.lyr) must strictly increase in signed 32-bit order;
  older/equal versions, bad ranges, missing lines, or split surrogates discard the
  batch. Closing frees the buffer and clears diagnostics.
- **Input & linting.** Typing `\` offers 29 math symbol completions (`\neg` -> `¬`,
  `\forall` -> `∀`, `\lambda` -> `λ`) without invoking the checker. Every snapshot runs
  the built-in linter (up to 200 findings); `.config.lyr` checks via the [config
  frontend](../compiler/build/) without running; standalone S0 `env.test` files are
  linted only; ordinary files follow [CLI grammar
  selection](../compiler/dependent/#selecting-a-grammar). Never executes tasks, tests,
  user code, or [repo lint rules](../lint/README.md). [Range/doc
  formatting](range_format.md), [completion](completion.md), and [local
  rename](rename.md) run in memory without a workspace index.
- **Conditionals.** For an unknown `if`, N30 and the related N14 syntax errors
  suggest a [guarded clause or a match on the condition](../../tests/elaboration/refusals/no_if_repaired.lyr).
  A [guard](../.x/spec/06-guards.md) must be pure.
- **Dependent checker limits.** E39 names the limit when the checker records it.
  For example, it distinguishes a walk over a term from kernel replay. A limit
  with no recorded cause keeps the general advice to reduce nesting or input size.
- **Dialect selection.** Matches [`lyr check`](../build/commands.md#dialects): nearest
  `.config.lyr` declaring a dialect up to the workspace root. Other sources
  use Lyren. Configuration files use S0. The server resolves
  `untitled:` from its working directory. It queries the driver via
  [editor.lyr](../cli/editor.lyr) on open and invalidates the choice when
  `.config.lyr` saves. A broken configuration reports its error at the first
  `let`. Setting `initializationOptions.dialect` to `"full"` or `"s0"`
  overrides ordinary documents. Other values return `InvalidParams`.
  [Configuration modules](next.lyr) retain their own reader.
- **Hover, definition, references, highlights, inlay hints.**
  - `textDocument/hover` queries the latest accepted snapshot (Markdown fenced `lyren`
    block if preferred, else plaintext), returning `name : type` + UTF-16 range (or
    `null` off identifiers, on split surrogates, or on analysis failure; `InvalidParams`
    on bad positions/closed docs). Dependent source also shows `///` [doc
    blocks](../build/docs.md) (up to 4,096 bytes + ellipsis; Markdown-escaped; blank
    `///` separates paragraphs; tabs -> spaces; controls -> U+FFFD; placed directly
    above `let` / `let {pub}`), multi-clause signatures, and *clause k of n* at calls.
    In Lyren it shows [the type of each use](pattern_types.md), from what the
    checker found. S0 top-level names resolve outside parentheses (E15 uniqueness; local `let` comments
    never shown).
  - `textDocument/definition` jumps to the same declaration or dependent parameter
    binder (`null` for S0 locals).
  - `textDocument/references` and `textDocument/documentHighlight` return up to 4,096
    occurrences in one forward pass (top-level only in S0). For dependent
    names such as `xαω`, any letter selects the whole name. Ranges use
    UTF-16 columns, so this name spans three columns.
  - `textDocument/inlayHint` (opt-in via `initializationOptions.inlayHints: true`) shows
    `: <type>` (kind Type, left-padded, truncated at 40 bytes, up to 4,096 hints) on
    unannotated `let` declarations.
- **Limits & host.** Handles one request at a time; max 8 MiB frames, 8 KiB headers. See
  [native Linux host](native/) and [Editor setup](../editors/) (`lyr editor setup`).

## Imports

Ordinary S0 sources beginning with an import check via `lyr` as [one
file](../build/packages.md#one-file) (workspace/module resolved from `file:` URI; buffer
text used for the open file, saved disk files for imports/configs; configs evaluated
read-only). Errors outside the buffer attach to the first import (`base/base.lyr:5:28
error[E19] Unknown identifier`); hover/definition/references return `null` for imported
names.

For a dependent buffer beginning with an import, the editor checks the local
text for [missing prelude words](../compiler/dependent/modules.md). After the
terms pass, E67 points at the first use and names the import to add, such as
`let env.core.bool.(true)`. Snippets without imports keep the checker's
implicit prelude. The editor does not load other dependent files for this check.

In Lyren, imports join into [one unit](../build/commands.md#units). Errors in
direct imports attach to their import line (`app/greeting.lyr:3:17  error[N30] Expected
string, found u32`). Missing modules report `N31`.

The editor checks [which names are available at build time](../elaborate/stages.md).
For instance, in `| n -> comptime [n, n + 1, n + 2]` the first `n` in the array
gets `N30` if the function takes a runtime input. Replacing the array with
`[0, 1, 2]` clears the error. The editor does not evaluate the expression.
Use `lyr check` to see whether the build can compute its value.

Once the local document checks, the editor reports `N42` at the first use of
a missing word from each core module, in source order. For example,
`let answer : u32 := 42` needs `let env.core.num.(u32)`. Adding only
`let env.core.bool.(true)` leaves the error at `u32`. To add all missing
imports to a saved file, run [`lyr fix --write FILE`](../build/commands.md#missing-imports).

The [local tests](../../tests/compiler/lsp/next_warned.lyr) check the order and
positions as imports are added. When an import needs another file, the driver
checks the unit and reports `N42` for a missing core word in either file.
See `missing_imports` in the [import tests](../../tests/compiler/lsp/imports.lyr).

For a repeated import, N30 points to the second local name. The editor compares
the expanded module paths, so `env.core.num.(u32)` and `env.core.(num.(u32))`
bind the same name. A rename such as `n := u32` binds only `n`.

A source `textDocument/didSave` rechecks other open S0 and full documents
that may import that file, including through another module. The check uses
the saved dependencies and the importer's current buffer and version. A
changed diagnostic list is published even when the importer has no new edits.
A configuration save clears this tracking with the dialect cache. The next
open or accepted change checks the document under its new configuration.

## Sources in Lyren

Syntax errors report missing nodes (zero-width at preceding token end) and bad tokens
from [lyren/syntax/](../syntax/) ([bars editor
contract](../.x/spec/05-bars.md#editor-contract): `let f := | x -> x | y` -> `N2` at col
21; `| y` on new line -> `N2` + `N3`; `| y ->` -> `N3`). Complete trees run the
[checker](../elaborate/), mapping its first verdict (or each [ungrouped multi-step
arm](../syntax/ungrouped.md#arms-of-several-steps)) to the outermost node at the offset
(or `==`/`!=`). Recovered trees show syntax errors only.

For local data declarations the editor also checks [strict
positivity](../elaborate/recursion.md#strict-positivity-and-type-groups).
N30 distinguishes recursion in a function input from recursion through a
type parameter whose strict positivity is unknown. The latter names the
constructor when available. A field that owns its child can use `box`.

| Code | Severity | Meaning |
| --- | --- | --- |
| `N1`–`N13` | Error | Missing clause header, arrow (`=>` -> `N2`), body, operand, closing delimiter, `with`, arms, name, `:=` (`=` -> `N9`), value, quantity, comma, or semicolon |
| `N14` | Error | Missing `let` ([recovery](../syntax/README.md#recovery)); unexpected token (`:=`, `a = b = c` [nested path](../.x/spec/10-elaboration.md#binding-update-and-equality)); invalid [quantity](../.x/spec/04-typed-clauses.md#usage-annotations); bare arm update `\| 0 -> x := 1`; needless `;` ([ungrouped.md](../syntax/ungrouped.md)). A `for` loop, `n += 1` (`N4`) and inputs before `:=` (`N9`) get one message with the form to write, and no other error inside ([foreign_forms.lyr](foreign_forms.lyr)) |
| `N15` | Error | Invalid token: unsupported char (prints ASCII char or `U+XXXX`), reordering char (`\u{202E}` suggestion), unterminated string/char/hole (`Expected } to close the hole on its line` via [error_tokens.lyr](error_tokens.lyr)), malformed `"""` quotes or under-indented multiline line, fixed-width numeral suffix ([suffixes.lyr](suffixes.lyr)) |
| `N16`–`N20` | Error | `N16` missing `with` handler; `N17` bad [block indentation](../.x/spec/03-syntax.md#layout-of-sequences) / [bar at neither the inner nor the outer column behind `match` or `loop`](../syntax/ungrouped.md#clauses-behind-a-match); `N18` missing `(` before type constructors or multi-step arm/body; `N19` unnamed missing node; `N20` parser stopped |
| `N21`–`N28` | Error | [Parser limit](../syntax/README.md#limits-and-cost) (`20 + reason`; single error, no tree; otherwise up to 200 syntax errors) |
| `N29`, `N43` | Error | `N29` [operator notation](../elaborate/notation.md#what-the-errors-say); `N43` 161st closing module header ([modules.md](../elaborate/modules.md), parse reason 9) |
| `N30`–`N33` | Error / Hint / Warn | `N30` checker rejection; `N31` unsupported form or [untyped input](#an-input-without-a-type) (also missing stdlib module import like `option.map` -> `let env.std.option`); `N32` [checker limit](../elaborate/limits.md); `N33` no verdict / [audit replay mismatch](../audit/README.md) |
| `N42` | Error | [Missing core import](#imports) in a local document or an imported unit |
| `N44` | Warning | [Race arm that never starts](../elaborate/effects.md#race-arms-that-never-start), beside an accepted unit ([warned.lyr](warned.lyr)) |
| `N45` | Warning | [Effect that a signature names in vain](../elaborate/effects.md#effects-named-in-vain), beside an accepted unit ([warned.lyr](warned.lyr)) |

`N30` message priority:
1. [cut_arms.lyr](cut_arms.lyr) / [last_arms.lyr](last_arms.lyr) (multi-step arms cut by
   `;`), then [uneven.lyr](uneven.lyr) (clause arity mismatch, also for `N31`).
2. [verdicts.lyr](verdicts.lyr) & [operands.lyr](operands.lyr) (legacy/foreign forms,
   e.g. integer `/` -> `div`/`quot`).
3. [reasons.lyr](reasons.lyr) + [value_words.lyr](value_words.lyr),
   [imported.lyr](imported.lyr) (missing imports / module vs type name),
   [names.lyr](names.lyr) (missing fields), [operands.lyr](operands.lyr) (missing proofs
   / `=` -> `decide_bool`, with `=` grouped before `∧`/`∨`).
4. Default rule wording + [escapes.lyr](escapes.lyr) (surrogates, out-of-range scalars,
   `\xHH`, unknown `\q`). [next_step.lyr](next_step.lyr) appends `;` guidance for
   aligned call arguments; text-hole `N31` names the hole's type.

### An input without a type

When nothing determines an input's type, `N31` suggests concrete annotations via
[awaited.lyr](awaited.lyr) (grouping consecutive same-type inputs; defaulting
unconstrained types to `as in (n : u32)`) or full signatures via
[signatures.lyr](signatures.lyr) for recursive, multi-clause, or pattern-taking
functions ([awaited.md](../elaborate/awaited.md),
[transcript.txt](../../tests/elaboration/untyped/transcript.txt)).

### In the command

`lyr check` emits the same codes, placing missing closers at the opener (`This ( has no
) that closes it. Since times takes 2 inputs, write (times 2 3)` via
[inputs.lyr](inputs.lyr) for the first 12 single-decl non-function-returning calls;
suppresses missing `)` inside unterminated strings) and querying the [group
filter](../elaborate/README.md#recursive-groups) (e.g. `N31` for `let {friends}`). In
LSP, missing `)`/`]`/`}` attach `relatedInformation` pointing back to the opener when
client capability is enabled and document URI `<= 4,096` bytes.

N7 marks the start of a [clause missing its bar](../.x/spec/05-bars.md#leading-clause-bars),
even in a function, callback or match with just one clause. The `Insert |` action adds
the bar and a space before the first pattern. A declaration like `let step := u32 -> u32`
can also mean a type alias, so the diagnostic shows where to add `: type`.

### Types that a pattern leaves out

[pattern_types.lyr](pattern_types.lyr) (`lsp_types`) supplies inferred hover/inlay types
for unannotated pattern names and offers insertion code actions when [safety
checks](pattern_types.md) prove semantic preservation.

Definitions, references, highlights, and [semantic tokens](native/#semantic-tokens) use
[occurrences.lyr](occurrences.lyr) (survives type errors; stops on syntax errors; skips
[template](../elaborate/templates.lyr) words): locals/inputs/type letters jump to their
binder (per clause, including after [extractors](../elaborate/guards.md); signature
binders stay in the signature); declarations/constructors/pattern heads/operations jump
to declarations/imports (same-file module imports chain to declarations; `option.map` ->
`let env.std.option`); field/constructor labels jump to themselves (no refs/highlights);
prelude words, post-dot names, and continuation `k` return `null`. Clause-local return
types (`| (n : nat) : n = n -> refl`) resolve to clause inputs.

When an extractor fails, the generated fallback may
[discard its result](../elaborate/refused_owners.lyr) before the next clause.
[Name lookup](reread.lyr) follows that continuation only for a generated pattern
with an empty span. A match written inside a clause stays in that clause's scope.

- **Literal hover:**
  - *Strings:* UTF-8 byte & scalar counts + decoded literal (`raw`, multiline
    unindented, `bytes` as `\xHH` without scalar counts; capped at 4,096 bytes +
    ellipsis; [literal contents](../syntax/README.md#literal-contents)). On escapes:
    scalar/octet + decoded byte offset ([origins](../syntax/literals.md#origins);
    omitted in interpolated strings). Interpolated strings show `${…}` placeholders and
    text-only counts (capped at 4,096 bytes / 256 holes); inner literals hover
    individually.
  - *Chars:* `Scalar: U+XXXX, N bytes` + literal
    ([characters](../syntax/literals.md#characters); invalid chars return `null`).
  - *Numerals:* IEEE `binary16`/`32`/`64`/`128` hex bits +
    `exact`/`inexact`/`underflow`/`overflow`
    ([numerals.md](../syntax/numerals.md#ieee-bits); `null` over ~380 digits), plus
    fitting 8/16/32/64-bit unsigned/signed integers (`-128` includes adjacent `-`;
    [14-data.md](../.x/spec/14-data.md)).
- **Formatting, outline, folds, selections, code actions:**
  - Formatting invokes `fmt_next` (keeps broken declarations byte-for-byte; rejects
    parse limits and reordering chars).
  - `documentSymbol` (optional nested [outline](native/#document-symbols)), [call
    hierarchy](native/#call-hierarchy), `foldingRange` (multiline
    decls/strings/delimited groups + `>= 2`-line [comment runs](comment_folds.lyr); up
    to 4,096; [s0_folds.lyr](s0_folds.lyr) for S0), `selectionRange` (up to 64
    positions, growing through enclosing nodes; skips stray `:` in `:b`).
  - `codeAction` (filtered by [`context.only`](pattern_types.md#choosing-code-actions),
    up to 64 fixes): inserts missing `|`, `->`, `:=`, `,`, `;`, closers (`])`); fixes
    mismatched closers, `=` -> `:=`, step `,` -> `;` (`N13`), lone closers/trailing `;`,
    prefix quantities (`(0 x : a)` -> `(x @ 0 : a)`); string fixes (double `\`, `\uXXXX`
    -> `\u{XXXX}`, char `'\q'` -> `'q'`, close hole `}`, `"""abc"""` -> `"abc"`);
    invisible/confusable Unicode fixes (spaces
    U+00A0/U+1680/U+2000–U+200A/U+202F/U+205F/U+3000 -> ASCII space; bidi/zero-width
    U+061C/U+200B–U+200F/U+202A–U+202E/U+2060/U+2066–U+2069/U+FEFF -> delete; fullwidth
    U+FF01–U+FF5E -> ASCII; curly quotes U+201C/U+201D -> `"`).

## Bootstrap interface

The parser accepts [larger units](../syntax/README.md#limits-and-cost) than an editor
snapshot. B0 router limits: 512 KiB JSON (20,000 values/names, ~1,100 edits/notification), 256 KiB
UTF-8 snapshot (keeps message, [`codec.json`](../bootstrap/codec/README.md#json) rows,
and edit buffer within 2 MiB; a longer open or edit drops the document after a
`window/showMessage` warning and clears its diagnostics). So does a change that does not
fit the text that the server has, as one of a line that does not exist or in the middle
of a surrogate pair. Otherwise each later answer would be about another text than that
of the editor. A request that stops the router gets the error `-32603`.
Same-line edits scan 4 ASCII bytes at a time from nearer of line start or prior edit
(fits max batch on lines `<= 500` bytes). Built with [join.sh](../../.x/join.sh)
(`common.lyr`, `response.lyr`; Lyren [magnitude reader](numerals/numerals.lyr) up
to `2^31`, tested by `lyr test //editor:magnitude_spec`).

- **Filters:** router [server.lyr](server.lyr) ([shared packet reader](common.lyr),
  `message.lyr`, `position.lyr`, `snapshots.lyr`, [range projection](ranges/projection.lyr),
  `next.lyr`, `docs.lyr`, `hints.lyr` and
  [the standard JSON reader](../bootstrap/codec/json/json.lyr)). The book and corpus
  use [the arena reader](json.lyr). Both readers use the
  [Full number scanner](../std/encoding/json_numbers/json_numbers.lyr).
  The renderer [render.lyr](render.lyr) uses the [checker
  sources](../compiler/dependent/README.md#checker-source-order). Seven Lyren
  filters run alongside `lsp_server`: `lsp_parse` ([parse.files](../elaborate/parse.files)),
  `lsp_syntax` ([syntax.files](syntax.files)), `lsp_hover` ([hover.files](hover.files)),
  `lsp_names` ([occurrences.files](occurrences.files)), `lsp_types`
  ([pattern_types.files](pattern_types.files), checker request `M`), `lsp_check` and
  `lsp_settle` ([checker filters](../elaborate/README.md)), sharing
  [query.lyr](query.lyr).
- **Packet protocol:** LE u32 length + bytes; router takes `(state, phase, json)`
  (`phase 0` start, `phase 1` replay after reply `5 + URI` with 4-byte version +
  snapshot, `phase 255` parse error). Replies `0`/`1`/`2` update lifecycle; `initialize`
  returns `16 + flags` (`1` Markdown hover, `2` inlay hints, `4` Lyren, `8`
  related info, `16` client-chosen dialect, `32` nested symbols, `64` [semantic token
  deltas](native/#semantic-tokens) via op `27`).
- **Host operations:** `3`/`4` exit; `6`/`7`/`8` S0/config (`lyr lsp check`)/dependent
  snapshots; `29` dependent snapshot with imports (`lsp_parse` `I`, `next_groups` `P`,
  then `lsp_render` reads the rows after checking the terms). On the private
  host-to-renderer link, `136` and `157` add the previous versioned snapshot
  after the current one for [single-declaration proof edits](native/README.md);
  `9` drop snapshot (first sends any notification behind it); `10`/`17`
  format S0/full (`26`/`25` [range format](range_format.md)); `11` formatter error;
  `12`/`13` S0 (`lyr types`)/dependent cursor queries (u32 packing: bits 0–17 byte
  offset, 18 Markdown, 19–21 query 0–4, 22
  include decl; renderer writes TSV rows `<= 256 KiB` with origin/clause columns); `14`
  standalone suite; `15`/`18` Lyren snapshot (`lsp_parse` `I` -> `lsp_check` `C`
  -> `lsp_settle` `V` -> [group checks](native/README.md#resource-and-failure-behavior)
  when needed -> `lsp_syntax` `V`/`F`; bytes `2`/`3` bracket related info, byte
  `1` = URI); `16` Lyren queries (`S` symbols, `R` folds, `P` selection,
  `A`/`Q`/`E` code actions, `N` hints, `H` hover -> `lsp_hover`,
  `B`/`C`/`D`/`L`/`S`/`T`/`U`/`W`/`Y` -> `lsp_names`, `N`/untyped `H`/`A` -> `lsp_types`
  via [typed.lyr](native/typed.lyr); reuses diagnostic tree image except `Y`, [native
  host](native/README.md#resource-and-failure-behavior)); `22` clear dialect cache after
  `.config.lyr` save, `30` refresh [importers](#imports) after a source save.
