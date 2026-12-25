# Formatters

`lyren fmt FILE` lays out S0 source and `lyren fmt --next FILE` lays out
next-dialect source. Both print to stdout and leave the file alone. The
dialect never comes from the contents of the file: S0 stays the default,
and only `--next` before the file selects the next dialect.
`lyren fmt --blocks FILE` lays out S0 source and writes its sequences in
[blocks](blocks.md). A `--next` after the file, no file or another argument fails with
`Expected lyren fmt [--next|--blocks] [--write|--check] FILE.` rather than laying
out S0. A FILE that does not exist fails before any filter runs, with status 1,
nothing on stdout and its path on stderr. An empty file formats to nothing.

```text
$ lyren fmt --next sample.lyr
let combine :=
  | x y -> (x | y)
$ lyren fmt --next missing.lyr
lyren: Missing source file missing.lyr
```

Neither formatter writes a character that [reorders the text around
it](../.x/spec/03-syntax.md#tokens-and-source-spans), not even where the source has
one. It refuses the source with the error of `lyren check` and leaves the file alone:

```text
$ lyren fmt --next --write a.lyr
a.lyr:1:13  error[N15] U+202E reorders the text around it. Write \u{202E} in a string
  | let a:=1 // ?
  |             ^
```

[reordering.lyr](reordering.lyr) looks at each byte that a formatter reads.

A directory or a file without read permission gives
`lyren: Cannot read source file` and its path.

`--write` and `--check` stand behind `--next` or `--blocks` and take any number
of files. Both print the path of each file that is laid out otherwise, one on a line.
`--write` then lays it out in place and exits 0. `--check` changes nothing and
exits 1 if it printed a path, so a script can ask before a commit:

```text
$ lyren fmt --next --check sample.lyr other.lyr
sample.lyr
$ lyren fmt --next --write sample.lyr other.lyr
sample.lyr
```

Several files are laid out at the same time, one group of eight for each
processor, but the paths come in the order of the arguments. `--write` changes
the files after the last of them is laid out. The first file that cannot be read
or that a filter gives up on ends the command with status 1. The files before it
are done, and none behind it changes.

Each command runs a filter installed beside `lyren`. The
[workspace builder](../../.x/workspace.lyr) lists `fmt` with the shared
filters and builds `fmt_next` beside the editor's next-dialect filters.
[The formatter tests](../../tests/compiler/fmt/) run both through `lyren`.

## S0

[fmt.lyr](fmt.lyr) is a standalone Lyren program. It imports
[steps.lyr](../compiler/steps.lyr) and the modules of the [alignment
pass](#one-pass-for-both-dialects), and all of them import modules of the
[standard library](../std/README.md#modules), which `.x/join.sh` puts in front of
them. A [boot](../../.x/checks.md) builds it. The
resulting `workspace-tools/fmt` filter takes a source file on stdin and writes
the formatted bytes to stdout.

It changes spacing between top-level declarations and around sum constructors.
A declaration has one blank line before it. An import after another, with
or without a scope, stays on the line below it unless a line parts them, so
related imports form a group, as in
[7.out](../../tests/compiler/tooling/layout/7.out). A list of imported names
keeps its lines while they fit in 88 columns. Otherwise its names
[fill lines](#names-of-an-import) again, as in
[11.out](../../tests/compiler/tooling/layout/11.out).
A typed clause starts on its own line with a two-space indent. When the
first clause leaves the line of its `let`, the later lines of the
declaration move two spaces in with it, up to a line that starts a
sibling clause: a bar outside parentheses while no match is open there.
A comment right before the next declaration stays at the margin. So
`let body := | (index : u32) -> (` keeps its locals one level inside the
clause, as [bodies.in](../../tests/compiler/fmt/bodies.in) shows. A
leading comment block stays with its declaration. Each inline match arm
starts on a fresh line. The steps of a [block](../.x/spec/s0/blocks.md) keep
their columns, so a `let` among them is no declaration, as
[9.out](../../tests/compiler/tooling/layout/9.out) shows. A comment on a line of
its own, as far right as the steps above it, stays with them too. Only
[--blocks](blocks.md) turns a sequence into a block. Before the pass writes,
[steps.lyr](../compiler/README.md#steps-of-a-block) reads the steps of every block at
the old and at the new columns, as C0 does. If the layout would change one, the file
stays as it is, like [10.out](../../tests/compiler/tooling/layout/10.out).
Operators of related lines [line up](#alignment). Local bindings keep
their layout otherwise. The pass preserves LF and CRLF inputs and skips
unterminated quotes, unbalanced parentheses, input that is not UTF-8 and
sources larger than 65,535 bytes. It only checks lexical boundaries. Other
invalid S0 programs may still receive whitespace edits.

The [line document library](../document/) maintains versioned snapshots,
maps UTF-16 edit ranges and reuses parsed lines. Its conservative formatter
handles plain bindings while preserving incomplete lines. The
[native edit matrices](../document/tests/) cover 936 insertions
and 1,104 range replacements.

## Alignment

After the layout, both formatters put the operators of related lines in one
column, as [6.out](../../tests/compiler/tooling/layout/6.out) and
[aligned.out](../../tests/compiler/fmt/aligned.out) show:

```
workspace (
  members  := no_members |> add_package "app" "app",
  tools    := no_tools,
  profiles := no_profiles |> add_profile dev,
)
```

- **Labels** on consecutive lines align their `:=`, or their `:` in a type.
- **Local bindings** of one name each align their `:=`, `let _` included, or the
  `:` of the types that they write. A blank line, a comment or a pattern ends the
  list, and so does a line with a type below one without. The steps of a
  [block](../syntax/README.md#blocks) align like those in parentheses.
- **Written types** of such labels and bindings also align the `:=` behind them. A
  line without a value ends that list, but not the one of the `:`.
- **Declarations** whose values start on their own lines align their `:=`.
  Blank lines may separate them, and a comment or any other declaration ends
  the list.
- **Arms** of one match, and the clauses of one function, align their `->`.
- **Bars without an arrow**, before the constructors of a sum or the steps of a
  test, align what follows the name there. A constructor without a payload ends no
  list, and the `:` of a result type right behind the name stays in its place.
- A value that goes on over more lines ends its list after that line.

A type and a value then stand in columns like the fields of a struct in Go:

```
let {public} setup := new (
  plan     : plan,
  children : u32        := 2,
  deadline : limit      := unlimited,
  data     : lock.state := lock.whole,
)

let shape := (
  | empty
  | circle    u32
  | rectangle (u32, u32)
)
```

Only lines that read as a table align. A new column starts at a line that

- would make the headers of its column differ by more than 16 columns, or by
  more than 4 when the body of one of its arms or the value of one of its
  declarations follows on more lines,
- would push a line of its column past 88 columns, or
- is an arm without `->` on the line of its bar.

A character takes one column, also an emoji. One that East Asian Width marks
wide or fullwidth, such as kana, Han, Hangul or a fullwidth form, takes two, so
`| ユーザー -> 1` lines up with `| id       -> 2`. The marks U+0300 to U+036F,
U+3099, U+309A and U+FE20 to U+FE2F take none, since they join the letter before
them: `é` takes one column in both of its spellings. The
[width rule](../../.x/lint/code_width.lyr) reads only the first byte of a
character and counts two columns from U+3000 on.

A last arm `| _` with its body on the same line joins the guards above it
however long they are. An operator alone in its column follows one space.

### Columns

Neighboring lines of one list that read as a table also align their words:

```
workspace (
  profiles := repository_profiles dev,
  tasks    := repository_tasks    dev,
)
```

The operator splits a line into a header and a value, and each part of an
arm may form a table. Values form one only when they end on their own lines.
Two parts belong together when they

- differ only in their names, numbers and strings, and in the comma or the
  semicolon behind them, which the last line of a list may lack,
- have at least one of these in common, apart from `_` and `when`, and
- start with the same word, with names that share what stands before an
  underscore, or both with a parenthesis. What follows a name behind bars without
  an arrow need not.

The words of a column differ by at most 8 columns in width, or by 4 in a
table of two lines. The last word of a line needs no room for a neighbor, so
its width does not count. A line that would pass 88 columns starts another
table. Words outside a table are one space apart.

The steps of a sequence and the elements of a list have no operator. In the next
dialect their words align by the same rules:

```
let laws := [
  agree sums     (left 0)  (right 0),
  agree products (left 10) (right 20),
]
```

In S0, `lyren fmt` keeps the spaces between the words of such a line, so a table
that somebody wrote by hand stays. Only [labels](#rows-of-one-shape) have columns.

### Rows of one shape

Rows that start with the same words also have their labels in columns, as in
[12.out](../../tests/compiler/tooling/layout/12.out) and
[labels.out](../../tests/compiler/fmt/labels.out):

```
task (name := "smoke",     action := example,                 after := [stage]),
task (name := "bootstrap", action := test "//bootstrap:spec", after := [stage]),
task (name := "std_tests", after := std_suites),
```

A row is an element of a list, a step of a sequence, the payload of a constructor
or the value behind an operator. It stands on one line, and the first group in it
that starts with a label has two labels or more. Rows on consecutive lines share a
column when they have the same indentation, start with the same words and the same
label, as `task (name`, and have the same labels before the column. The label in the
column may differ, so a row can leave a field out, but then no other column follows.
Blank lines may separate declarations.

What stands behind the group has a column too, like `to_be` in
`expect (area (width := 2, height := 30)) to_be 60`. A row starts columns of its own
where a label would move by more than 16 columns or a line would pass 88, without
the comment behind it. At most seven columns follow the first label, and all other
words of a row stand one space apart. S0 keeps two tokens without a space together,
so a label right behind its comma starts no column there. Arguments without labels,
as in `cell 10 "b"`, follow the rules for [words](#columns).

### One pass for both dialects

One [pass](passes.md#one-pass-for-both-dialects) over the text of the layout adds
the spaces in both dialects. Text that lays out to 256 KiB or more, or to 8,192
lines or more, is written without this step. So is a layout of the next dialect
that alignment would take past the 65,535 bytes that `lyren fmt --next` reads, and
one with a zero byte in a comment or a byte 254 or 255 in a declaration that did
not parse.

## Next dialect

The `fmt_next` filter is the [syntax library](../syntax/), without the
tree printer of observe.lyr, followed by the width pass of
[width.lyr](width.lyr) and by [next.lyr](next.lyr). These files have no modules
yet and form one. [memory.lyr](memory.lyr) stands in front of them and imports
the [alignment pass](#alignment). It also asks for two MiB, which hold the text
and the lines of that pass beside the arena of the syntax library, and give the
filter the instructions that a source at the token limit takes. The filter
parses the source and writes its [layout](../syntax/README.md#layout), which changes
only whitespace between tokens and prints the [symbols](#symbols) in place
of their ASCII spellings, once the [clause inputs](#clause-inputs)
are spelled by application. Comments, literals and arrows
keep their bytes, but the lines of a
[multiline string](#multiline-strings) move with the line that opens
it, which keeps its value. A sequence keeps its spelling: signs stay, and a
[block](../syntax/README.md#blocks) stays a block. The text parses to the same
tree, and a second pass prints it unchanged. A blank line after a comment stays, so
[lyren docs](../build/docs.md) finds the same documented declarations
before and after formatting.

The filter keeps related locals grouped, as
[the language chapter](../.x/spec/02-language.md#source-and-formatting)
asks. After the first element of a sequence, an element whose source
has a blank line before it, ahead of any comment, keeps one blank line
there, and any number of blank lines become one. Every other blank line
inside a declaration goes, as in the layout. So in
[locals.in](../../tests/compiler/fmt/locals.in)

```text
let total :=
  | (x : u32) -> (
    let a := x + 1;
    let b := a * 2;

    let c := a + b;

    // The result.
    c
  )
```

keeps both of its groups and the comment with `c`. Only these blank
lines, the one after a comment and the groups of
[imports](#imports-in-a-group) make a layout depend on the line breaks of
its source.

The formatter never rewrites text that it could not parse. A top-level
declaration with a missing or error node comes back byte for byte, with
the whitespace and comments before it, and with the rest of the file when
it is the last one. The complete declarations around it are laid out,
exit 0. So in [recovered.in](../../tests/compiler/fmt/recovered.in)

```text
let combine:=| x y->(x|y)

let mask :=
  | x -> match x with
    | 0 -> 0
    | n ->
let label := | 0 -> "zero"
```

only `combine` and `label` change while `mask` awaits its last arm:

```text
let combine :=
  | x y -> (x | y)

let mask :=
  | x -> match x with
    | 0 -> 0
    | n ->

let label :=
  | 0 -> "zero"
```

None of the rules below touches a broken declaration: its clause inputs,
multiline strings, records, groups of locals and wide lines stay as
written. A file whose only declaration is broken comes back unchanged, and
so does a recovered expression, which has no declaration to bound the
uncertain region. An S0 declaration written with `=` does not parse as
the next dialect and stays as written. S0 revision 7 code that also parses
as the next dialect is laid out by its rules, since `--next` asks for
them. A [limit](../syntax/README.md#limits-and-cost) stops
the filter before it writes any layout. `lyren` then prints one line and
exits with status 1:

```text
$ lyren fmt --next deep.lyr
lyren: Next-dialect depth limit at byte 16
```

The parser limit is `source`, `token`, `node`, `depth`, `repair`, `step`
or `height`, and the offset is where the parse stopped. A source of
65,536 bytes stops at byte 65,535. A layout may take as many bytes as a
source, so every layout can be formatted, parsed and checked again. One
that would take more fails with `Next-dialect layout exceeds 65535
bytes`, even when its source is short: indentation can make a layout
much longer than its source. Alignment never fails this way, since a layout
that fits only without it comes without it.

[Time and size](passes.md#time-and-size) tells what the filter costs.

### Imports in a group

An import after another stays on the line below it unless a line parts them,
so related imports form a group, as `lyren fmt` keeps them without `--next`.
Everywhere else a declaration has one blank line before it: an import after
a blank line, a comment or any other declaration, and whatever follows the
imports. So in [imports.in](../../tests/compiler/fmt/imports.in)

```text
let env.demo.points
let env.demo.arcs let env.demo.curves
let origin := 0
```

becomes

```text
let env.demo.points
let env.demo.arcs
let env.demo.curves

let origin := 0
```

An import has no value. The header `let env.module := env.demo.plane` has
one, so it always stands alone, and so does an import that did not parse.

### Names of an import

The names of an import stay on the line of its path while that line keeps
within 88 columns. Otherwise they fill lines one level in, whatever line breaks
the source has, and the closing parenthesis starts a line. So in
[imports.in](../../tests/compiler/fmt/imports.in)

```text
let env.demo.tools.(action, b0, backend, build, darwin_arm64, forbid, group, lint, lint_rule, linux_x64, llvm_ir, member,)
```

becomes

```text
let env.demo.tools.(
  action, b0, backend, build, darwin_arm64, forbid, group, lint, lint_rule, linux_x64,
  llvm_ir, member,
)
```

- A name goes on a line if it still fits there with its comma.
- A renamed name such as `left := right` counts as one name, and so does a list
  in the list such as `num.(u32, u64)`. A list that is too long for a line of
  its own breaks in the same way and shares its lines with no other name.
- A comment keeps its place and ends its line. A list that holds one breaks at
  any width.

Every other selection of names, such as `player.(position, health)`, takes the
same form. `lyren fmt` without `--next` fills a list only if one of its lines
passes 88 columns, and S0 has no list in a list.

### Clause inputs

[04-typed-clauses.md](../.x/spec/04-typed-clauses.md#canonical-input-spelling)
spells the inputs of a clause the way an application spells its
arguments, so the formatter omits a group in parentheses that holds one
name and nothing else, as an input of a clause: a declaration's clause,
a match arm or a callback. In
[inputs.in](../../tests/compiler/fmt/inputs.in)
`let first : u8 -> u8 -> u8 := | (x) (y) -> x` becomes

```text
let first : u8 -> u8 -> u8 :=
  | x y -> x
```

and `| some (x) -> x` in a match becomes `| some x -> x`. Inside an
input the same holds for a component of a product, the pattern of an
annotation and the value of a labeled component, so `((x) : u8, y)`,
`(left := (x), right := y)` and `cons (x, (rest))` become `(x : u8, y)`,
`(left := x, right := y)` and `cons (x, rest)`, and for the one pattern
of a local binding, so `let (v) := w;` becomes `let v := w;`. The header
of a clause reads each input as one atom, a binding each pattern and a
group each component as an expression, so a name parses where its group
did and the tree stays the same without those groups. Everything else
keeps its group: a product such as `(x, y)` or `(x,)`, the unit `()`,
an annotation such as `(x : u8)`, `(x y : u8)` or `(x @ 1)`, the binders
of a shared annotation such as `((x) y : u8)`, a group that holds a group
such as `((x))`, braces, a literal, a quantifier glyph, a group with a
comment inside, a group in an expression such as `f (x)` or
`f ((p), q)`, a local binding of several patterns such as
`let (f) x := w;`, where only the first names what it defines, and the
payload of a constructor. Names are never resolved, so `(none)` and
`(_)` lose their groups like `(x)`. One name keeps its group, `(raw)`:
the lexer reads `raw` and a quote after it on the same line as one raw
string, so `| (raw) "x" -> 0` would turn two inputs into one.

The filter turns the two parentheses and the gaps inside them into spaces,
which keeps every offset, and parses the source again before it lays out the
tree. A line break in such a group goes with them. Without the parentheses the
name behind it could start a step of a [block](../syntax/README.md#blocks). The
widths and the aligned arrows therefore count the layout's own text, and
a second pass finds nothing left to omit. A source without such a group
is parsed once.

### Symbols

[The source profile](../.x/spec/03-syntax.md#tokens-and-source-spans)
gives seven tokens a mathematical symbol and an ASCII input spelling, and
the layout prints the symbol: `∀` for `forall`, `∃` for `exist`, `≤` for
`<=`, `≥` for `>=`, `∧` for `&&`, `∨` for `||` and `¬` for `!`. An arrow
keeps the spelling it has, `->` or `→`. So in
[symbols.in](../../tests/compiler/fmt/symbols.in)
`let same : forall (a : type) -> a -> a := | x -> x` becomes

```text
let same : ∀ (a : type) -> a -> a :=
  | x -> x
```

A comment keeps its bytes and so does a string, also the expressions in
its holes. A symbol takes one column. It can take a byte more than its
ASCII spelling, so a layout may pass 65,535 bytes where its source does
not, and that stops the filter. The S0 formatter leaves every spelling as
it is.

### Multiline strings

[03-syntax.md](../.x/spec/03-syntax.md#literals) removes the indentation
of a multiline string's closing line from every other nonblank line, so
moving all of its lines together keeps its value. The filter does that
whenever the line that opens one moves: the closing quotes go one level
past the indentation of that line, and every other nonblank line keeps
its place relative to them. In
[strings.in](../../tests/compiler/fmt/strings.in) a record field

```text
let case := (
      id := "X.001",
      source := raw """
        | (x) -> z
        """,
)
```

becomes

```text
let case := (
  id     := "X.001",
  source := raw """
    | (x) -> z
    """,
)
```

and a string on a body that moves to its own line moves in with it. The
closing indentation may hold tabs: spaces take its place on every line
that has it. A blank line, which becomes empty in the value, keeps its
bytes. A multiline string inside a hole moves with the string that holds
it, while one inside a hole of an ordinary string keeps every byte, since
that string has no closing line of its own. Two strings on one line,
the second opening where the first closes, both go one level past the
line that opens the first. The placement reads only the layout and the
string's own bytes, never the source's line breaks or indentation, so a
second pass finds every string in place. When this was written, 2,027
of the 2,030 representative sources that the formatter tests read
already placed their strings this way.

The filter writes the layout first, reads it as source again and writes
it a second time with the strings moved. A layout that the move takes
past 65,535 bytes fails like any other, with no partial text.

### Line width

The layout of lyren/syntax never breaks a line for its width. Between
deciding that layout and writing it, the filter visits the tree outside
in and breaks each line that passes 88 columns where the tree offers a
break. It counts columns as the [alignment](#alignment) after it does, two
for a wide character such as kana or Han, as in
[columns.in](../../tests/compiler/fmt/columns.in). A trailing comment
does not count, as in the [width rule](../../.x/lint/code_width.lyr). A
line ends wherever the layout writes a break, also before a string that
follows the name `raw`, which the layout keeps on a line of its own.

- The type of a declaration leaves the line of the name once the line
  passes the limit up to the `:=`, or up to a value of one token. It
  starts the next line one level in.
- A type that does not fit there either breaks after its arrows, one level
  further in. Each quantifier starts a line and ends it with its arrow,
  unless all that follows fits on the line, and the other steps fill
  lines. The binders of a quantifier that is too long fill lines one more
  level in.
- A value starts the line after its `:=` once the line passes the limit
  before a group opens that could break. A function type as a value breaks
  like the type of a declaration.
- A clause header that passes the limit fills its line pattern by
  pattern, then with the result type and the guard. The item that would
  end past the limit starts a continuation line one level past the bar,
  unless it is the first after the bar. The last line keeps the arrow,
  and the opening delimiter of a body that is a group. The lines inside
  the body move one level in, below the line that now introduces them.
- A clause whose arrow's line still passes the limit moves its body to
  the next line, one level past that line, and the lines inside the body
  move one level in with it. A body that is a group stays on the arrow's
  line and breaks like any other group.
- A group that stays on its line breaks once that line passes the limit.
  Its content, or each component of a product, starts a line one level
  past the line that opened it, and the closing delimiter starts a line
  at that line's level. Inner groups break in turn while their lines
  still pass the limit. Only the [names of an import](#names-of-an-import)
  share lines.
- The value behind a `:=` breaks before a group in front of it. A pattern
  such as `(first, second)` and a type such as `(list route, list name)` stay
  whole unless the line passes the limit without them. The scope of a
  declaration, such as `{public}`, never breaks.
- A multiline string breaks no line of its own. The line that opens one
  ends at its first line break and the line that closes one starts after
  its last, where its [closing quotes](#multiline-strings) will be, and
  each passes the limit on its own, as in
  [strings.in](../../tests/compiler/fmt/strings.in).

For example, [wide.in](../../tests/compiler/fmt/wide.in) holds

```text
let hangs := | (value : u32) -> combine value (value + 1) (value + 2) (value + 3) (value + 4) value1
let record := | () -> (port := 8080, retries := default_retry_count, timeout := default_timeout_in_milliseconds,)
let boundary := | (count : u32) (format : integer) (x y : u32) (expected : (u32, u32, u32, u32)) : u32 -> match check_divisor y with | zero_divisor -> mismatch format x y | nonzero evidence -> count + 1
let euclidean : ∀ (v u : level) (a : type v) (r : a -> a -> type u) -> symmetric v u a r -> transitive v u a r -> ∀ (x y z : a) -> r x y -> r x z -> r y z := | v u a r s t x y z p q -> t y x z (s x y p) q
let ill_typed_branch : infer (choose (bit true, number 2, bit false)) = no_result := refl
let combined := combine first_value second_value third_value fourth_value fifth_value sixth_value sum
```

among other declarations, and `lyren fmt --next` prints them as

```text
let hangs :=
  | (value : u32) ->
    combine value (value + 1) (value + 2) (value + 3) (value + 4) value1

let record :=
  | () -> (
    port    := 8080,
    retries := default_retry_count,
    timeout := default_timeout_in_milliseconds,
  )

let boundary :=
  | (count : u32) (format : integer) (x y : u32) (expected : (u32, u32, u32, u32))
    : u32 -> match check_divisor y with
      | zero_divisor     -> mismatch format x y
      | nonzero evidence -> count + 1

let euclidean :
  ∀ (v u : level) (a : type v) (r : a -> a -> type u) ->
    symmetric v u a r -> transitive v u a r ->
    ∀ (x y z : a) -> r x y -> r x z -> r y z :=
  | v u a r s t x y z p q -> t y x z (s x y p) q

let ill_typed_branch :
  infer (choose (bit true, number 2, bit false)) = no_result := refl

let combined :=
  combine first_value second_value third_value fourth_value fifth_value sixth_value sum
```

A single pattern, result type or guard longer than the limit keeps its
line. So does an expression without a group in a clause or a local binding.

The pass reads at most 65,536 token steps per source. Each line it
measures, each header it fills and each body it moves pays for the
tokens it read, and once the steps run out the remaining lines keep the
layout's breaks. A source of 58 KB from the syntax library takes fewer
than half of them, while 5,000 groups of `(a)` on one line used to make
each break measure most of the line again until the filter ran out of
fuel and printed nothing.

The decisions read only the tree, the tokens and the comments, never
the whitespace of the source, so the result is still a fixed point and
a line break inside a step still never changes it. The signs that a
[block](../syntax/README.md#blocks) leaves out take no column, as in
[blocks.in](../../tests/compiler/fmt/blocks.in).

### Records

Like the constructors of a sum, the fields of a record that a top-level
declaration spells start a line each, whatever its width. A record here
is a group of two or more labeled components, each a field with its
type, as in `port : u32`, or a field with a value or a default, as in
`retries : u32 := 3`, either the whole value or the one argument of
`new`. [records.in](../../tests/compiler/fmt/records.in) holds
`let settings := new (port : u32, retries : u32 := 3,)`, which
`lyren fmt --next` prints as

```text
let settings := new (
  port    : u32,
  retries : u32 := 3,
)
```

A singleton such as `(port := 80,)`, a positional product such as
`new (bytes, u32)`, a product that mixes both, the argument of any
function but `new` and a record inside an expression keep the line rules
above. Representative sources write their records this way: with the
rule, 486 of them already equal their layout instead of 449.
