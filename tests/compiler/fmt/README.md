# Formatter tests

[runner.lyr](runner.lyr) runs `lyren fmt` the way a user does, with the
driver and filters of the package. The Linux bootstrap job stages it
from the [workspace fixtures](../../../lyren/build/tests/workspace.lyr).
Each expected layout was written from the
[layout rules](../../../lyren/syntax/README.md#layout), the
[width rules](../../../lyren/fmt/README.md#line-width) and the
[record rule](../../../lyren/fmt/README.md#records) before the
formatter ran.

The input of a fixture ends in `.in`, its layout in `.out`. The input is not
laid out and may pass 88 columns, so it is no `.lyr` source of the tree.

| Check | Input | Expected |
| --- | --- | --- |
| Sample | [sample.in](sample.in), its layout and a CRLF copy | [sample.out](sample.out), the same again, and CRLF |
| Width | [wide.in](wide.in), its layout and a CRLF copy | [wide.out](wide.out), the same again, and CRLF |
| Records | [records.in](records.in), its layout and a CRLF copy | [records.out](records.out), the same again, and CRLF |
| Locals | [locals.in](locals.in), its layout and a CRLF copy | [locals.out](locals.out), the same again, and CRLF |
| Blocks | [blocks.in](blocks.in), its layout and a CRLF copy | [blocks.out](blocks.out), the same again, and CRLF |
| Columns | [columns.in](columns.in), its layout and a CRLF copy | [columns.out](columns.out), the same again, and CRLF |
| Constructors | [constructors.in](constructors.in), its layout and a CRLF copy | [constructors.out](constructors.out), the same again, and CRLF |
| Inputs | [inputs.in](inputs.in), its layout and a CRLF copy | [inputs.out](inputs.out), the same again, and CRLF |
| Strings | [strings.in](strings.in), its layout and a CRLF copy | [strings.out](strings.out), the same again, and CRLF |
| Expressions | [expressions.in](expressions.in), its layout and a CRLF copy | [expressions.out](expressions.out), the same again, and CRLF |
| Symbols | [symbols.in](symbols.in), its layout and a CRLF copy | [symbols.out](symbols.out), the same again, and CRLF |
| Imports | [imports.in](imports.in), its layout and a CRLF copy | [imports.out](imports.out), the same again, and CRLF |
| Alignment | [aligned.in](aligned.in), its layout and a CRLF copy | [aligned.out](aligned.out), the same again, and CRLF |
| Labels | [labels.in](labels.in), its layout and a CRLF copy | [labels.out](labels.out), the same again, and CRLF |
| Tabbed string | A multiline string whose closing line indents with a tab, then its layout | Spaces in place of the tab, the same again |
| Attachment | [attached.in](attached.in) and its layout | [attached.out](attached.out), the same again, and the same `lyren docs` page for both |
| Recovery | [recovered.in](recovered.in), its layout, and units with a broken group, a stray `)` and a broken last declaration | [recovered.out](recovered.out) and written layouts, the same again: each broken declaration as written, the others laid out, exit 0 |
| Kept | A unit of one broken declaration, three broken expressions and an S0 fixture | Every byte unchanged, exit 0 |
| Source limit | 65,536 and then 65,535 spaces | `lyren: Next-dialect source limit at byte 65535`, then the spaces |
| Depth limit | 20 nested groups | `lyren: Next-dialect depth limit at byte 16` |
| Layout limit | 2,099 elements of a sequence in 14 groups, 16 then 17 of them `ab;` | A 65,535-byte layout that formats to itself, then `lyren: Next-dialect layout exceeds 65535 bytes` |
| Moved string limit | A top-level multiline string of 16,379 and then 16,380 lines at the margin | A 65,535-byte layout that formats to itself, then `lyren: Next-dialect layout exceeds 65535 bytes` |
| Aligned layout limit | Two declarations and a comment whose layout takes 65,535 bytes aligned, then 65,536, and the two with 8,191 and then 8,192 lines | The aligned layout, then the layout without alignment, each the same again |
| Marks of the alignment | The two declarations with a zero byte in a comment, then with a byte 254 and a byte 255 in a broken declaration | The layout without alignment, the same again |
| Crowded line | `let x := f` and 5,459 groups `(a)` on one line, two tokens below the limit | A layout within the filter's fuel and the width pass's step budget that formats to itself |
| Dialect | [sample.in](sample.in) without `--next`, and `lyren help fmt` | [sample.s0](sample.s0), the layout by the rules of S0, and the usage |
| Arguments | `--next` after the file, no file, an extra argument, `--next` with `--blocks` | `lyren: Expected lyren fmt [--next\|--blocks] [--write\|--check] FILE.` |
| Missing file | A path that does not exist, with and without `--next`, then an empty file | `lyren: Missing source file PATH`, then nothing |
| S0 | The first seven [S0 layout fixtures](../tooling/layout/) without `--next` | Their `.out` files |
| S0 bodies | [bodies.in](bodies.in), its layout and a CRLF copy, without `--next` | [bodies.out](bodies.out), the same again, and CRLF |
| S0 blocks | [sequences.in](sequences.in), its layout and a CRLF copy, with `--blocks`, then the layout without it | [sequences.out](sequences.out), the same again, and CRLF. C0 gives one image for both files |
| S0 comment run | 20,000 comment lines before a declaration, after one whose first clause leaves its line, without `--next` | A layout within fuel that formats to itself |

A limit or a refused argument exits with status 1, prints nothing on
stdout and one line on stderr, and the next run succeeds.

The recovery fixture puts six broken declarations between complete ones:
an arm without a body, a group left open after two inputs in parentheses,
a multiline string out of place and a line past 88 columns, a stray `)`, a
multiline string in place of a name, and an S0 binding with `=` that ends the
file. Each keeps its bytes and the comments and spaces before it, while the
clause inputs, the record, the wide line and the multiline strings of the
complete ones change. A filter that moved every multiline string would move the
one in `open`. One that did not count the signs that the block of `counted`
leaves out would move the string behind it and keep the one in `moved`.

The width fixture writes each declaration on one line. A clause of
exactly 88 columns stays, and one of 89 moves its body. A body that is
a match takes its arms one level in with it. A list whose first arm
would pass 88 columns aligned stays without alignment.
A group body breaks one component per line, nested groups break in
turn, and a callback argument moves with its body. Long headers
continue before a pattern, with a group body one level further in,
and before the result type, with the arms of a match. A header that
continues and still leaves no room moves its body below it, while one
pattern longer than the limit keeps its line. In `explained` a comment puts the
arrow on a line of its own, and its body moves as well. A string of 76 two-byte
graphemes and a code line that only a trailing comment pushes past 88
stay, and so does a chain of additions with no group to break. A string
keeps every byte, so an application whose only group lies in the hole of
a string stays on its line too; a copy of the filter that visited the
expressions in holes broke that line after the string. On main before
the width pass, six of these lines took 89 to 121 columns, and before
header continuation three headers took 91 to 107. The last two end in
the name `raw`, whose string the layout writes on the next line: at 79
columns the line stays, and at 89 its group breaks. A width pass that
counted the string on the line of `raw` broke the first one too.

The record fixture breaks a record type after `new`, a record value with
a signature, written over three lines, and one without a trailing
comma, and a record field that still passes 88 columns breaks its own
group. A record that the layout already breaks keeps its layout. A
singleton, a positional product, a mixed one, a record as the argument
of another function and one inside a clause body stay on their line.

The locals fixture puts blank lines after an opening parenthesis,
three between two groups of bindings, one before a comment, one before
a closing parenthesis, between clauses and between the fields of a
record. Only the two inside sequences, between groups and before the
comment, stay, as one blank line each. A sequence inside the hole of a
string before a blank line and a closing parenthesis keeps none: a
filter that looked into the hole kept a blank line there.

The blocks fixture spells sequences by their
[columns](../../../lyren/syntax/README.md#blocks). A sign that a block leaves
out takes no column: the header of `fits`, two steps and the `:=` of `bound`
end at exactly 88 columns with one behind them and stay, while the same
lines with 89 columns break. The steps of `past` move one level in with the
body, and so does the comment behind the last step of an arm. The one pattern
of `huge` passes the limit, and the comment at the end of its block stays with
the steps. Blank lines between steps stay as in a group, multiline strings
move with their steps, and a record and a callback on a stage of a pipeline
hold blocks. A filter that gave the signs a space, moved only the lines that a
token of the source starts, or broke such a group like one in parentheses
failed here.

The columns fixture aligns a kana name of eight columns, a Hangul name
of six and `id` by display width, moves the body of a clause whose
string of 34 Han and kana takes 68 columns past the limit, and keeps a
line of 80 ASCII characters. A layout that counted one column per
grapheme padded `id` by four spaces too few and the Hangul name by one
too few, and kept the long string on its line. `é` takes one column as one
character and as e with U+0301, and か with U+3099 takes two. U+303F, U+3248 and
e with U+FE20 take one column, and U+303E, U+3250, U+FE19 and U+FE30 beside them
two.

The alignment fixture puts what the [alignment rules](../../../lyren/fmt/README.md#alignment)
look for where only the tokens tell what it is: bindings, bars and arrows
inside a multiline string, a string with holes that hold quotes and braces, a
raw string that ends in a backslash and a multiline string in a hole. Labels,
locals, declarations, arms and columns of calls around them align, records in
braces and in parentheses, names in kana, Han and Greek, a name with a
combining mark, and headers with `≤`, `∧` and `¬`. A comment ends a list of
labels but not one of arms, and a declaration with a type or one that did not
parse ends a list. In `setup`, `limits` and `greeted` the values behind written
types have a column of their own, which ends at a line without a value, behind a
value of more lines and at a type more than 16 columns wider. The last row of
`colors` has no comma and that of `chosen` a semicolon of its own, and both stand
in the columns of their tables. The last words in `report` differ much in width and
end no table. In `fits` the alignment takes a line to exactly 88 columns, and
`passes`, one column longer, stays as it is. The payloads of `shape` have a column
of their own, where a name far wider than the others ends the list. `none` in
`term` has no payload, so the type of its result stays behind the name. The calls
of `drawn`, the elements of `laws` and the steps of `shown` align their words, as
neighbors that call the same function do. A comment, another call and a string of
more lines end their tables.

The labels fixture puts the [labels](../../../lyren/fmt/README.md#rows-of-one-shape)
of rows in columns. The rows of `tasks` leave a field out. A call of another name,
an element without labels and a comment line end the columns of `targets`, and a
long comment behind a row does not. A label moves by 16 columns in `near` and would
move by 17 in `far`. The rows of `fits` take 88 columns, and those of `over`, one
column longer, stay as they are. Steps, values behind an operator, across blank
lines, behind a written type and in arms are rows as well. So are the records of
`marks` and `results` without a word in front, unless they start with another label,
and the payloads of `figure` behind different names. In `areas` the words behind the
group have a column, but not beside a row with one more label. Strings that hold a
comma, `:=` or kana stand in `inner` and `words`, beside records in a record. In
`sizes` a row without the second label ends the column of the third one.

The constructors fixture holds sums whose constructors state their
result, which the parser reads since dfc5ccd7: the indexed `ilist` with
an implicit binder, the path constructor of the circle and `tm` with
its comments. Each constructor starts its own line, a payload that
passes the limit breaks one component per line with its result after
the closing parenthesis, and a typed clause in a group stays a clause.
A parser that took the result for a clause recovered the whole file,
which then came back unchanged. Constructors with labeled payloads stay
on their lines, one that passes 88 columns breaks a field per line like
any group, the arms that match them align unless one is much wider, and a sum
inside a clause body puts each constructor on its own line too.

The inputs fixture holds the clause heads of
[04-typed-clauses.md](../../../lyren/.x/spec/04-typed-clauses.md#canonical-input-spelling),
`| (x) (y) -> x` and `| (x, y) -> x` among them. A group of one name
gives way to the name in a declaration's clause, before a result type
and a guard, after braces and an annotated input, in match arms and in a
callback, and inside an input as a component of a product, the pattern
of an annotation, a labeled value and a component of a constructor's
product, and as the one pattern of a local binding. Products, the
singleton, the unit, annotations, usages, the binders of a shared
annotation, a group that holds a group, braces, a literal, a quantifier
glyph, `(raw)` before a string, which would make one raw string of
both, a group with a comment inside, `f (x)` and `f ((p), q)` in a
body, a local binding of several patterns, a clause in the hole of a
string and a constructor's payload keep their groups. Without its eight
groups `boundary` takes exactly 88 columns and stays on its line, while
`past` takes 89 and moves its body, so the width pass measures the text
it writes. The filter before this rule kept every group, and with them
`boundary` passed the limit. `spaced` writes `( x ) ( y )`, so the
respaced variants of the fixture put line breaks inside its groups: a
filter that took a line break there for a comment kept the groups of a
variant, and a second pass then removed them.
The line breaks in the groups of `crossed` go with the parentheses. A filter that
kept them wrote `y` as a step of the block around it, which broke the declaration.

The symbols fixture spells each symbol of the source profile in ASCII,
beside the arrow, a comment, strings, the hole of a string, names that
start with `forall` and a declaration that did not parse, which all keep
their bytes. With its four symbols `boundary` takes exactly 88 columns,
while its ASCII spelling takes 91, and `past` takes 89 and moves its body,
so the width pass measures the text it writes.

The imports fixture groups imports, and it fills lines with the
[names](../../../lyren/fmt/README.md#names-of-an-import) of each list that
passes 88 columns. `tools` and `tasks` hold the same names, on one line and on
six, so a layout that kept line breaks of the source would tell them apart.
`fits` takes 88 columns and stays, and `wider` takes 89. The comma of the last
name on a line ends at column 88 in `edge` and would end at 89 in `over`, and
`last` ends its line at 88 without one. The comment of `noted` does not count,
and a name longer than a line stands alone in `alone`. A renamed name and a
nested list stay whole while they fit on a line. Comments stand behind a name,
on lines of their own, behind the opening parenthesis and in a nested list.

The strings fixture holds multiline strings of
[03-syntax.md](../../../lyren/.x/spec/03-syntax.md#literals), whose
lines move together with the line that opens them, so that the closing
quotes sit one level past it. A line that opens one with `(raw """` at
exactly 88 columns stays, and one at 89 moves its body to the next line;
a line that closes one takes 88 where its quotes move to and stays, or
89 and breaks its group. A record field moves from column 6 to 2, and
its string's lines, a blank one aside, four columns out with it. A clause in
the hole of a multiline string keeps the group of its input, a multiline
string in a hole moves with the string that holds it, one in a hole of
an ordinary string keeps every byte, and four quotes enclose three. The
filter before this check measured a line from the last line feed of a
multiline string, so the line that opened it went unmeasured and `opens`
kept 89 columns. A filter that moved the strings but measured a closing
line where it was read kept `passes` on one line, then broke it in the
second pass. The runner also formats a string whose closing line indents
with a tab, which spaces replace on every line that has it, and a string
of 16,379 lines at the margin, whose move takes its layout to exactly
65,535 bytes: it formats to itself, and one more line fails with
`lyren: Next-dialect layout exceeds 65535 bytes`.

The expressions fixture holds next-dialect forms whose tree a space
changes, as [the syntax rules](../../../lyren/syntax/README.md) read
them: `map .name p` applies `map` to a projection while `p.name x`
applies a selection, `m [2]` passes a bracket argument while `m[0][1]`
indexes, and `r?` tries the whole application before it. Spreads,
comparison chains, shifts and powers, handler scopes, callback bindings,
a postfix callback, `new` with its constructors and effect rows follow,
then four that pass 88 columns: a spread record that breaks one
component per line, an effect row whose signature group breaks, an
index chain that moves its body, and a postfix callback whose arm stays
under its `with`. The conformance corpus spells these forms only inside
raw strings, which the formatter never lays out, so this fixture is the
one that puts them through the layout, the checker and the respaced
variants. A layout that joins `map .name` into `map.name`, or `m [2]`
into `m[2]`, fails the checker with `tree changed`.

The S0 bodies fixture goes through `lyren fmt` without `--next`. Each
declaration starts its first clause on its `let` line, as the curry
tests do, and continues on later lines: a sibling clause, a group body, a
body on the next line, a match whose arms follow, a group body before a
sibling clause, and a match with inline arms after a comment, then a
comment before the next declaration. The later lines move two spaces in
with the clause, the sibling clauses and that comment keep their places,
and the inline arms land one level past their match. The S0 formatter
before this left those lines where they were, so the arms of a match on
the let line read like sibling clauses and a body closed at the margin.

The sequences fixture goes through `lyren fmt --blocks`. It is a whole program, so
that C0 can compare the two spellings. Its functions hold a group in each place that
[blocks.md](../../../lyren/fmt/blocks.md) names: those that become blocks, and those
that keep their parentheses because an argument, a tuple, an operator, a later arm, a
lone match or a lone numeral needs them. `noted` has a comment at each side of the
signs that go, and `main` starts with steps that share a line or stand at other
columns.

## Representative sources

The runner also formats every tracked `.lyr` file below `lyren/.x/tests`,
`lyren/.x/spec`, `lyren/syntax`, `lyren/fmt`, `tests/dependent`, this
directory with its `.in` files, which thus take the respaced variants below
too, the `cases` directory of each suite in `tests/compiler`, such as the guard,
default and recursion cases, the accepted and rejected typed clauses of
[tests/compiler/clauses](../clauses/), as
[04-typed-clauses.md](../../../lyren/.x/spec/04-typed-clauses.md) asks, and
every example of [tests/cases](../../cases/), whichever dialect each one
keeps. [corpus.lyr](corpus.lyr) lists them. A second `lyren fmt --next` over
each result must print it unchanged. [check.lyr](check.lyr), built after the
syntax library, then judges the first result without the layout pass:

- The formatted text must parse to the same tree before name resolution,
  with every missing and error node, except that a group holding one atom
  may give way to the atom, as a clause input does. A complete source
  must stay complete.
- Every byte other than whitespace between tokens must survive in order,
  so no token, glyph, comment or literal changes. The checker reads the
  tokens and comments with the lexer. The lines of a multiline string may
  move together: it compares each nonblank line after a line feed without
  the indentation that the least indented of them has, which the lexer
  found to be the closing line's, so the value and the indentation of
  each line relative to the others stay. A comment may only change its
  line break between LF and CRLF. Only parentheses may go, two for each
  group that gave way.
- In a unit, each declaration with a missing or error node must keep
  every byte from the end of the one before it to its own end, or to the
  end of the file for the last one.
- A recovered expression must come back byte for byte.
- [Alignment](../../../lyren/fmt/README.md#alignment) takes no line past 88
  columns. Two spaces between two tokens of a line are its work, so a line of
  ASCII code in a complete layout that has them must end at column 88 or before.

The checker keeps the parse arena, its input, both trees, the kept bytes
of the source and the broken declarations in one 983,040-byte arena, so sources over 24 KiB
only take the second pass. It once read strings and comments with the
scanner of [rewrite.lyr](../syntax/rewrite.lyr), which ends a string at
its line break: the closing quotes of R215, a multiline string at the
end of its file, then opened a string that took the layout's final line
break as one of its bytes, and the indentation inside a multiline string
went unchecked. Before the corpus the runner gives the checker two
controls: R215's string with the final line break of its layout, which
must be laid out, and a layout that adds a space inside a comment, which
must fail. Three more controls follow: `| (x) -> x // (c)` laid out
without the group of its input must pass, the same layout without a
parenthesis of the comment too must fail, and `| (x y) -> x` laid out
without its group must fail with `tree changed`. A multiline string whose
lines all move four columns out must pass, while one that moves a single
line, or only its closing quotes, changes its value and must fail. The
checker before the strings moved reported `tree changed` for the layout
of the strings fixture. For recovery, `let g:=1` above `let f := (a` may
become `let g := 1`, but a space inside the group or a blank line before
`let f` must fail with `a broken declaration changed`, and `(a` alone may
not change at all. For symbols, `a && !b` may become `a ∧ ¬b` and never
`a ∨ !b`, and `&&` in a comment stays. For widths, an arm of 87 columns may
stand above an arm with a longer pattern, but not with both arrows in one
column, which would take it to 89.
The runner prints the tally. When this was written it read
`fmt: sources at a fixed point, 1216 laid out, 110 recovered, 0 kept, 1 over 24 KiB`.
The recovered sources declare with `=`, as S0 and older drafts do, which
the next dialect does not parse, and their other declarations are laid
out. No source of the corpus is a recovered expression. S0 revision 7 sources, such as the syntax
library itself, parse as the next dialect and lay out like it.

## Respaced variants

[variants.lyr](variants.lyr) formats each of these sources once more after
[respace.lyr](respace.lyr) rewrites the spaces between its tokens, as the
next-dialect lexer reads them, outside comments. Literals of every form,
multiline strings and strings with holes included, keep their bytes. The
sources take six rewrites in turn:

| Rewrite | Each space between tokens becomes | The layout must also |
| --- | --- | --- |
| `n` | A line break | |
| `r` | CRLF | |
| `t` | A tab, if the gap has no line break before it | Equal the source's |
| `b` | A line break and one space more than its line starts with, if the space is the whole gap between two tokens of a step | Equal the source's |
| `m` | Itself, while every name gains `_renamed` | |
| `c` | A line comment on a line of its own | |

The comments land between tokens inside groups, headers and clauses,
where the sources themselves rarely have one. The renamed operands make
more lines pass 88 columns, so the width pass breaks more of them, and
[05-bars.md](../../../lyren/.x/spec/05-bars.md#editor-contract) asks
that renaming operands keep their association. Sources over 24 KiB,
which respace.lyr does not hold, have no variant.

Each variant must either lay out at a fixed point that check.lyr accepts
or be refused at the source or the layout limit. A variant keeps the
tokens of a source that formats, so no other limit applies. The checker
skips a variant whose path, text and layout would exceed its 80 KiB
input. A tab between two tokens of a line is whitespace like a space, and
by the layout rules a line break inside a step never changes a layout, so
a `t` or `b` variant must also get the verdict of its source and, once
laid out, exactly the source's layout. Neither touches the columns that a
[block](../../../lyren/syntax/README.md#blocks) reads: only spaces indent its
lines, a token behind `->` or `:=` would open one on a line of its own, and
a bar there would look for its clause list, so these gaps stay.

A recovered variant keeps its own spaces in the broken declarations, so
only its verdict must match.

When this was written the tally read `fmt: variants at a fixed point, 1212
laid out, 110 recovered, 0 kept, 1 too large to check, 3 refused at a
limit`. Each of
these faults passes every other check here and fails on a variant:

- A layout that keeps a token on the line of the comment before it fails
  on a `c` variant with `formatted text recovered`.
- A lexer that does not take a tab for whitespace fails on a `t` variant.
- A layout that keeps a line break between two tokens from the source
  fails on a `b` variant.

## Run on Apple silicon

Build a [package](../../../lyren/build/native_darwin.md#workspace-integration),
then build check.lyr and respace.lyr each after the `lyren/syntax`
sources, like any C0 unit. The runner's `main` assembles both with
the Linux filter, so replace it with one that takes their paths as the
third and fourth arguments. On Apple silicon both scans over 547 sources
took 64 s, mostly in process start-up, over 1,287 sources 1:56 and over
2,190 sources 2:46. A
source starts `lyren` twice in the first scan and the checker once, and in
the second a `t` or `b` variant starts both one more time. Each `lyren`
starts its filter.

The runner's arena is never freed and its fuel is one budget, so each
scan runs in a child of the runner and forks a child of its own for each
source, which judges it and exits with its verdict. When both scans kept
every source in the runner itself, the corpus of 1,124 laid-out sources
stopped the runner without a word in the second scan, and with one child
per scan two variants scans in one process stopped the same way. At 2,230 sources
the list of the paths and what a scan keeps for each child filled the one MiB of the
runner again, and the last sources of the second scan failed without a word: a new
process had no room for its arguments. So each runner of the workspace suite now has
the four MiB of [memory.lyr](../memory.lyr). At the end of a pass, and where a child
failed, the runner asks for 512 KiB and names the full memory if it gets none.

Each scan keeps up to four of those children running at once. Child n
saves its layouts through the scratch files of lane n mod 4, and the scan
counts the verdict of child n − 4 before it forks child n, so no two
running children share a file and the tally is the same as one child at
a time. A forked child also shares the runner's record file and its
offset, so each child first takes a fresh copy of the records as its own.
On Apple silicon both scans over 1,308 sources took 62 s one child at a
time and 23 to 27 s with four.
