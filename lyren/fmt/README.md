# Formatters

`lyr fmt FILE` formats source to stdout without modifying `FILE`. The formatter
uses Lyren unless the [package](../build/commands.md#dialects) selects S0.
Use `--dialect s0` before `FILE` for a loose bootstrap source. `lyr fmt --blocks FILE` formats S0 sequences as
[blocks](blocks.md). [Markdown](markdown.md) files have their Lyren blocks formatted.

- Misplaced options, missing files, or extra file arguments fail with an argument error;
  a missing `FILE` exits 1 with nothing on stdout and `lyr: Missing source file <path>`
  on stderr; unreadable files or directories report `lyr: Cannot read source file
  <path>`. Empty files format to nothing.
- Neither formatter emits [bidirectional reordering
  characters](../.x/spec/03-syntax.md#tokens-and-source-spans):
  [reordering.lyr](reordering.lyr) inspects every input byte and rejects with
  `error[N15]` (e.g. `a.lyr:1:13  error[N15] U+202E reorders the text around it. Write
  \u{202E} in a string`), leaving files untouched. If the S0 filter stops, `lyr` names
  the file and discards partial output. Run `lyr test //formatter:spec` to
  check all 12 controls and the bytes just outside each [range](spec.lyr).
- `--write` and `--check` follow `--dialect` or `--blocks`, accept any number of files
  across both dialects, and print each path whose layout differs (one per line).
  `--write` rewrites in place (exit 0); `--check` modifies nothing (exit 1 if any path
  differed).
- With no files, `--write` and `--check` scan the whole workspace: all `.lyr` and `.md`
  files tracked or untracked by Git from the root down (or all files outside `.work`
  when not in a Git checkout or ignored), skipping paths listed in [root
  `verbatim`](../std/build/README.md). `.work/fmt.key` caches Git object hashes of
  passing files (invalidated on formatter, config, or file-list change); the repository
  `layout` task runs this check.
- The driver [batches files](batches.md) in argument order and retries individually if a
  filter stops or echoes a batch.

### Programs in raw texts

The workspace root can register embedded raw-text programs by path and label:

```lyren
let env.std.build.(full, raw_text, workspace)

let {pub} root := workspace (
  embedded := [raw_text (path := "tests/cases", label := "source", dialect := full)],
)
```

`lyr fmt` formats each `source := raw """` under `tests/cases` after the file itself,
treating the closing quotes' column as column 0 so lines stay within the file's 88
columns. It preserves raw bytes when:
- the line above the label is `// verbatim`,
- the formatter hits a limit or a line lies left of the closing quotes (silent),
- any formatted line still exceeds 88 columns (silent).

Broken declarations keep their bytes as in normal files. Line references in [conformance
cases](../.x/tests/README.md) (such as `at := (line := 4, text := "x")`) must be updated
manually. `--dialect` skips raw texts.

## S0

[fmt.lyr](fmt.lyr) is a standalone Lyren filter importing
[steps.lyr](../compiler/steps.lyr), the [alignment pass](#one-pass-for-both-dialects),
and [stdlib modules](../std/README.md#modules) joined via `.x/join.sh` during
[boot](../../.x/checks.md). `workspace-tools/fmt` reads stdin and writes stdout; like
`fmt_next`, byte `252` starts a batch where each source begins with its width (`88` for
S0) and ends with byte `255` (also terminating each output).

- **Layout rules.** Inserts one blank line before top-level declarations; adjacent
  imports (with or without scope) stay grouped unless separated by a blank line
  ([7.out](../../tests/compiler/tooling/layout/7.out)). Import name lists keep existing
  breaks while `<= 88` columns, else [refill lines](#names-of-an-import)
  ([11.out](../../tests/compiler/tooling/layout/11.out)). Typed clauses start on a new
  line indented 2 spaces; moving the first clause off the `let` line indents subsequent
  lines by 2 spaces up to a sibling clause (`|` outside parentheses with no open match)
  while comments before the next declaration stay at margin
  ([bodies.in](../../tests/compiler/fmt/bodies.in)). Leading comment blocks stay with
  their declaration; inline match arms move to fresh lines.
- **Blocks and safety.** [Block](../.x/spec/s0/blocks.md) steps and aligned standalone
  comments keep their columns so inner `let`s are not treated as top-level declarations
  ([9.out](../../tests/compiler/tooling/layout/9.out)); only [--blocks](blocks.md)
  converts sequences to blocks. Before writing,
  [steps.lyr](../compiler/README.md#steps-of-a-block) compares block steps at old vs new
  columns as C0 does and leaves the file unchanged on any mismatch
  ([10.out](../../tests/compiler/tooling/layout/10.out)).
- **Scanning and skips.** Gaps are scanned once for next token and source column (only
  spaces from file start or after LF count; tab/CR stops indentation counting until next
  LF; inline words/strings keep blocks/groups intact while tracking what can open a
  block; inline signs can end a step). Related lines [align operators](#alignment);
  other local bindings keep their layout. Preserves LF/CRLF; skips unterminated quotes,
  unbalanced parentheses, non-UTF-8 input, and files `> 65,535` bytes (checks lexical
  boundaries only, so other invalid S0 may still get whitespace edits).
- **Document library.** [lyren/document/](../document/) keeps versioned snapshots, maps
  UTF-16 edit ranges, reuses parsed lines, and conservatively formats plain bindings
  while preserving incomplete lines ([native edit matrices](../document/tests/): 936
  insertions, 1,104 range replacements).

## Alignment

Both formatters align operators across consecutive related lines
([6.out](../../tests/compiler/tooling/layout/6.out),
[aligned.out](../../tests/compiler/fmt/aligned.out)):

```
workspace (
  members  := no_members |> add_package "app" "app",
  tools    := no_tools,
  profiles := no_profiles |> add_profile dev,
)
```

| Construct | Aligned operator / start | Group breakers |
| --- | --- | --- |
| Consecutive labels | `:=` or `:` in types | Multiline value (ends after that line) |
| Single-name local bindings (incl. `let _`, in parens or [blocks](../syntax/README.md#blocks)) | `:=` or `:` | Blank line, comment, pattern, typed line below untyped |
| Written types on labels/bindings | Also aligns `:=` after types | Line without value (breaks `:=` group, not `:`) |
| Declarations with values on their own lines | `:=` (blank lines allowed) | Comment or other declaration |
| Arms of one `match`, clauses of one function | `->` | Arm without `->` on its bar line |
| Arrowless bars (sum constructors, test steps) | Payload after name (keeps `:` right behind name) | Payloadless constructor does not break |

A new column starts if headers would differ by `> 16` columns (or `> 4` when an arm body
or declaration value spans multiple lines), if any line would exceed 88 columns, or on
an arm without `->` on its bar line. A final single-line `| _` joins guards above it
regardless of width; a lone operator takes one space.

Width rules: 1 column per character (including emoji); 2 columns for East Asian Width
wide/fullwidth (kana, Han, Hangul, fullwidth forms, e.g. `| ユーザー -> 1` aligns with `| id
-> 2`); 0 columns for combining marks U+0300–U+036F, U+3099–U+309A, and U+FE20–U+FE2F
(`é` is 1 column in both spellings). Note [code_width.lyr](../../.x/lint/core/code_width.lyr)
checks only the first byte and counts 2 columns from U+3000 on.

### Columns

Neighboring lines of a table also align words within headers and single-line values
(split at the operator), or in Lyren sequence steps and list elements:

```
let laws := [
  agree sums     (left 0)  (right 0),
  agree products (left 10) (right 20),
]
```

Two parts align when they differ only in names, numbers, strings, and optional trailing
`,`/`;`, share at least one of those tokens (other than `_` and `when`), and begin with
the same word, the same prefix before `_`, or both with `(` (arrowless bar payloads
exempt from the start rule). Column words differ by `<= 8` columns (`<= 4` in a two-line
table); the last word's width is ignored; exceeding 88 columns starts a new table;
non-table words use one space. In S0, `lyr fmt` preserves manual spacing on operatorless
lines and aligns only [labels](#rows-of-one-shape).

### Rows of one shape

Single-line list elements, sequence steps, constructor payloads, or post-operator values
whose first labeled group has `>= 2` labels align their labels
([12.out](../../tests/compiler/tooling/layout/12.out),
[labels.out](../../tests/compiler/fmt/labels.out)):

```
task (name := "smoke",     action := example,                 after := [stage]),
task (name := "bootstrap", action := test "//bootstrap:spec", after := [stage]),
task (name := "std_tests", after := std_suites),
```

Consecutive rows (blank lines allowed between declarations) share columns when they
match indentation, leading words, first label, and preceding labels; a differing label
ends further columns on that row. Tokens trailing the group also get a column (e.g.
`to_be`). A new group starts if a label shifts `> 16` columns or the line (excluding
trailing comment) exceeds 88 columns; up to 7 columns follow the first label, with
single spaces elsewhere. S0 keeps adjacent unspaced tokens joined, so a label directly
after `,` starts no column. Unlabeled arguments follow [Columns](#columns).

### One pass for both dialects

A single [alignment pass](passes.md#one-pass-for-both-dialects) adds spaces in both
dialects. It is skipped when formatted output is `>= 256 KiB` or `>= 8,192` lines, when
Lyren alignment would exceed `lyr fmt`'s 524,287-byte cap, or when a comment
contains byte `0` or an unparsed declaration contains byte `254` or `255`.

## Lyren

`fmt_next` joins [memory.lyr](memory.lyr) (importing [alignment](#alignment) and
allocating 7 MiB), [lyren/syntax/](../syntax/) (excluding `observe.lyr`),
[width.lyr](width.lyr), [operators.lyr](operators.lyr), and [next.lyr](next.lyr). Batch
protocol: byte `252`, then per-source column-width byte, source, and byte `255` (also
ending each layout); the driver batches [raw texts](#programs-in-raw-texts) in groups of
16 and falls back to single runs on limit errors.

- **Idempotent layout.** Emits the [syntax layout](../syntax/README.md#layout) changing
  only inter-token whitespace, replacing ASCII [symbols](#symbols), normalizing [clause
  inputs](#clause-inputs), shifting [multiline strings](#multiline-strings), and
  lowering [handler scopes](#handler-scopes). Comments, literals, arrows, and
  sequence/block spellings stay intact; blank lines after comments remain so [lyr
  docs](../build/docs.md) finds the same documented declarations.
- **Local groups.** Following [chapter
  2](../.x/spec/02-language.md#source-and-formatting), after the first sequence element,
  any blank line(s) before an element (ahead of its comment) collapse to one blank line;
  all other blank lines inside declarations are removed
  ([locals.in](../../tests/compiler/fmt/locals.in)). Only these, post-comment blank
  lines, and [import groups](#imports-in-a-group) depend on source line breaks.
- **Error recovery.** Top-level declarations containing missing or error nodes are
  returned byte-for-byte (with preceding whitespace/comments, and trailing text if last)
  while valid sibling declarations format normally with exit 0
  ([recovered.in](../../tests/compiler/fmt/recovered.in)). An indented `let` behind a
  broken declaration counts as its local one, as after a first line without its `:=`,
  and keeps its bytes too. No rule below touches broken
  declarations, single-broken-declaration files, recovered bare expressions, or
  `=`-style S0 declarations (the Lyren formatter also handles S0 revision 7
  sources that use valid Lyren syntax).
- **Limits.** Parser limits (`source`, `token`, `node`, `depth`, `repair`, `step`,
  `height`) abort with exit 1 and one message (`lyr: deep.lyr: Depth limit at byte 16`;
  a 524,288-byte source stops at byte 524,287). Layouts exceeding 524,287 bytes fail
  with `The layout exceeds 524287 bytes` (alignment backs off rather than triggering
  this). See [time and size](passes.md#time-and-size).

### Imports in a group

Consecutive value-less imports stay on adjacent lines unless separated by a blank line;
all other declarations get one blank line before them
([imports.in](../../tests/compiler/fmt/imports.in)). Module headers (`let env.module :=
env.demo.plane`) and unparsed imports always stand alone.

### Imports that become one

[gather.lyr](gather.lyr) merges consecutive imports in one group that share scope and
first two path segments into [one list
import](../.x/spec/17-library.md#lists-of-imports), then re-parses and formats:

```text
let env.core.(
  effect.(diverge, fail),
  num.(u32),
  option.(none, option, some),
)
```

- Up to 2 sublists stay on one line if `<= 88` columns (`let env.core.(num.(u32),
  option.(none, some))`); otherwise each sublist takes a line, bare names refill lines,
  and a trailing comma ends the last entry.
- Source order is preserved; duplicate modules merge names; imports with inline/trailing
  comments stay unmerged.
- Bare module imports (`let env.demo.health`) merge only under `env.core`, `env.std`,
  and `env.deps` (module-only namespaces), because a list behind `env.demo` names
  declarations of that module.

### Names of an import

The dependent dialect can import a name spelled `when`. The [layout
reader](import_names.lyr) treats it as a name in an import list, so the group
and width rules below apply. A clause guard keeps its ordinary meaning.

Import lists (and other selections like `player.(position, health)`) stay on one line
while `<= 88` columns; otherwise names pack one level in with a closing `)` on its own
line ([imports.in](../../tests/compiler/fmt/imports.in)). On one line an import has no
comma behind its last name, and a comma there breaks no line. Each name fits if it fits with
its comma; renames (`left := right`) count as one name; nested lists (`num.(u32, u64)`)
take their own line and break the same way; comments stay in place, end their line, and
force breaking at any width. S0 only refills lists when an existing line exceeds 88
columns and has no nested lists.

The bootstrap formatter reads whitespace and comments through
[spacing/gaps.lyr](spacing/gaps.lyr). The [import pass](spacing/imports.lyr)
reads the source and returns one edit at a time. [The caller](fmt.lyr)
owns the separate edit buffer. This keeps the input read-only across the
[module boundary](../modules/README.md#the-border). Check the
[long imports](../../tests/compiler/tooling/layout/11.in) against their
[expected layout](../../tests/compiler/tooling/layout/11.out) and format
the result again to check that comments and renames stay in place.

### Commas at the end of a list

A product, a list in brackets and a selection have no comma behind the last element on one
line, and a comma there on several ([commas.in](../../tests/compiler/fmt/commas.in)). So the
commas and the line breaks of the source make no difference:

```lyren
let env.core.(num.(nat), universe.(type))

let pair : type 0 := (
  | both (nat, nat)
)

let record := (
  first  := 1,
  second := 2,
)
```

- The comma takes no column when a line is measured.
- A product of one, such as `(1,)` or `(core := core,)`, keeps its comma, which makes it a
  product. So does the index of `row[i,]`.
- Nothing stands behind a spread at the end, as in `(first := 1, ..rest)`.
- On one line a comma with a comment next to it stays.

[commas.lyr](commas.lyr) gives such a comma no width before the layout reads the tokens, and
shows it again where the closing sign starts a line. If the source has none there, the
formatter adds it and lays the source out once more. A file that is formatted already takes
one pass.

### Handler scopes

A `with` scope that is a step, binding value, clause body, or match arm formats as an
indented block without parentheses:

```text
with alloc scratch
  let a := box 1
  let b := box 2
  count a b
```

Scopes inside larger expressions (arguments, tuple components, operands, match subjects,
or single-line single-clause callbacks like `each (| x -> with (keep 0) (f x)) xs`) keep
both pairs of parentheses. The body keeps parentheses if it is a product, type, or
clause list; ends with `;`; has a step starting with a continuation sign (e.g. `-`); or
ends in arms/clauses before a `|`. The handler keeps parentheses if it is not a
single-line call `<= 76` columns or if the body kept parentheses (`with (attempt oom)
(box 1;)`). [lowering.lyr](lowering.lyr) gives those parentheses zero width so the tree
is unchanged.

### Clause inputs

The formatter keeps the [leading bar](../.x/spec/05-bars.md) on every
clause, including a single match arm or callback. Only a clause introduces
a body at its arrow. Arrows in a grouped type follow the [width rules](width.md).

Per [canonical input spelling](../.x/spec/04-typed-clauses.md#canonical-input-spelling),
redundant parentheses around a single bare name are dropped in clause inputs, match
arms, callbacks, product components/annotations/labeled values inside inputs, and
single-pattern local bindings (`| (x) (y) -> x` -> `| x y -> x`, `| some (x) -> x` -> `|
some x -> x`, `let (v) := w;` -> `let v := w;`;
[inputs.in](../../tests/compiler/fmt/inputs.in)).

Kept unchanged: products (`(x, y)`, `(x,)`), `()`, annotations (`(x : u8)`, `(x y :
u8)`, `(x @ 1)`), shared-annotation binders (`((x) y : u8)`), nested groups (`((x))`),
braces, literals, quantifier glyphs, groups containing comments, expression groups (`f
(x)`, `f ((p), q)`), multi-pattern `let` bindings (`let (f) x := w;`), constructor
payloads, and `(raw)` (since `raw` + `"` on one line lexes as a raw string). Names are
unresolved, so `(none)` and `(_)` drop parens like `(x)`. Implementation: replaces the
parens and inner gaps with spaces (preserving offsets) and re-parses once when such
groups exist.

### Symbols

Per [tokens and source spans](../.x/spec/03-syntax.md#tokens-and-source-spans),
`fmt_next` replaces seven ASCII tokens with their 1-column symbols: `forall` -> `∀`,
`exist` -> `∃`, `<=` -> `≤`, `>=` -> `≥`, `&&` -> `∧`, `||` -> `∨`, `!` -> `¬`
([symbols.in](../../tests/compiler/fmt/symbols.in)). Arrows keep `->` or `→`; comments
and strings (including interpolation holes) keep original bytes. Because UTF-8 symbols
can add bytes, a layout may cross 524,287 bytes and fail. S0 leaves all spellings
unchanged.

### Multiline strings

Per [03-syntax.md](../.x/spec/03-syntax.md#literals), closing-line indentation is
stripped from nonblank lines, so shifting all lines together preserves value. Whenever
an opening line moves, `fmt_next` places closing quotes one level past that line's
indentation and shifts nonblank lines relatively
([strings.in](../../tests/compiler/fmt/strings.in)):

```text
let case := (
  id     := "X.001",
  source := raw """
    | (x) -> z
    """,
)
```

Tabs in closing indentation become spaces on matching lines; blank lines keep their
bytes; multiline strings inside a multiline hole move with the outer string, whereas
those inside an ordinary string's hole keep their bytes; consecutive strings sharing a
line (second opening where first closes) both indent one level past the first opening
line. Placement depends only on the layout and string bytes (2,027 of 2,030
representative test sources already matched when written). Implemented via a second
format pass; exceeding 524,287 bytes fails cleanly.

### Line width

Before writing, lines exceeding 88 columns break at tree-offered break points; see
[width.md](width.md).

### Records

Top-level record declarations (groups of `>= 2` labeled fields like `port : u32` or
`retries : u32 := 3`, either directly or as the sole argument of `new`) place each field
on its own line regardless of width ([records.in](../../tests/compiler/fmt/records.in)):

```text
let settings := new (
  port    : u32,
  retries : u32 := 3,
)
```

Singletons (`(port := 80,)`), positional products (`new (bytes, u32)`), mixed products,
calls other than `new`, and records inside expressions use normal line rules. With this
rule, 486 (up from 449) representative sources already match their layout.
