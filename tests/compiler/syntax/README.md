# Next-dialect syntax tests

These programs test the [syntax library](../../../lyren/syntax/) against
the [clause boundary rules](../../../lyren/.x/spec/05-bars.md). The
[document runner](../document/runner.lr) builds and runs them in the
Linux bootstrap job. Each program starts with the eight library sources
in their documented order, then [checks.lr](checks.lr).

| Program | Additional sources | Standard input |
| --- | --- | --- |
| Replay | [rewrite.lr](rewrite.lr), [breaks.lr](breaks.lr), [rename.lr](rename.lr), [rows.lr](rows.lr), [bars.lr](bars.lr), without the layout | [bars.jsonl](../../../lyren/.x/tests/bars.jsonl) |
| Layouts | [rewrite.lr](rewrite.lr), [trees.lr](trees.lr), [format.lr](format.lr), [rows.lr](rows.lr), [layouts.lr](layouts.lr) | [bars.jsonl](../../../lyren/.x/tests/bars.jsonl) |
| Relaid | [rewrite.lr](rewrite.lr), [trees.lr](trees.lr), [format.lr](format.lr), [rows.lr](rows.lr), [breaks.lr](breaks.lr), [relaid.lr](relaid.lr) | [bars.jsonl](../../../lyren/.x/tests/bars.jsonl) |
| Equality | [rewrite.lr](rewrite.lr), [trees.lr](trees.lr), [rows.lr](rows.lr), [elaboration.lr](elaboration.lr), without the layout | [cases.jsonl](../../elaboration/cases.jsonl) |
| Handlers | [rewrite.lr](rewrite.lr), [trees.lr](trees.lr), [rows.lr](rows.lr), [breaks.lr](breaks.lr), [steady.lr](steady.lr), [handlers.lr](handlers.lr), without the layout | [handlers.jsonl](../../../lyren/.x/tests/placement/handlers.jsonl) |
| Settled | [rewrite.lr](rewrite.lr), [trees.lr](trees.lr), [format.lr](format.lr), [rows.lr](rows.lr), [settled.lr](settled.lr) | [cases.jsonl](../../elaboration/cases.jsonl), then [handlers.jsonl](../../../lyren/.x/tests/placement/handlers.jsonl) |
| Scopes | [rewrite.lr](rewrite.lr), [trees.lr](trees.lr), [format.lr](format.lr), [breaks.lr](breaks.lr), [steady.lr](steady.lr), [scopes.lr](scopes.lr) | None |
| Limits | [limits.lr](limits.lr) | One byte per run, `n`, `s` or `t` |
| Drawn | [drawn.lr](drawn.lr), without the observation | None |
| Sources | [trees.lr](trees.lr), [format.lr](format.lr), [sources.lr](sources.lr) | None |
| Aligned | [rewrite.lr](rewrite.lr), [trees.lr](trees.lr), [format.lr](format.lr), [aligned.lr](aligned.lr) | The [dependent fixtures](../../dependent/), each followed by NUL |
| Tokens | [tokens.lr](tokens.lr), without the layout or the observation | None |
| Contents | [text.lr](../../../lyren/syntax/text.lr), [contents.lr](contents.lr), without the layout or the observation | None |
| Bits | [rewrite.lr](rewrite.lr), [rows.lr](rows.lr), [numerals.lr](../../../lyren/syntax/numerals.lr), [bits.lr](bits.lr), after the arena, the lexer and the output buffer alone | [bits.jsonl](../../../lyren/.x/tests/bits.jsonl) |
| Agreement | [numerals.lr](../../../lyren/syntax/numerals.lr), [agree.lr](agree.lr), after the arena, the lexer and the output buffer alone | None |
| Decimals | [numerals.lr](../../../lyren/syntax/numerals.lr), [decimals.lr](decimals.lr), after the arena, the lexer and the output buffer alone | None |
| Lexical | [trees.lr](trees.lr), [format.lr](format.lr), [lexical.lr](lexical.lr) | None |
| Brackets | [trees.lr](trees.lr), [format.lr](format.lr), [brackets.lr](brackets.lr) | None |
| Holes | [trees.lr](trees.lr), [format.lr](format.lr), [holes.lr](holes.lr) | None |
| Corpora | [rewrite.lr](rewrite.lr), [trees.lr](trees.lr), [format.lr](format.lr), [rows.lr](rows.lr), [corpora.lr](corpora.lr) | One of five [elaboration corpora](../../elaboration/) per run |

The runner also builds the [filter](../../../lyren/syntax/main.lr) from
the library. Through it, it checks a tree, a layout, a recovered source
that comes back unchanged and a depth failure.

## Replay

The replay decodes the id, source and status of each row. It looks up a
tree written from the rules before the parser ran, and the parser never
sees an id. A parse row needs a complete tree. A recover row needs a
recovered tree whose missing nodes sit at the expected offsets, as in
`(missing body@6)` after `| x ->`.

Each source is then rewritten five ways outside its literals and
comments. Every tree must stay the same apart from those offsets.

1. A line break before every token, using the token table of the parse.
2. Every space becomes LF.
3. Every space becomes CRLF.
4. Every space becomes a line comment `// | x -> y` on its own line.
5. Every name gains `_renamed`, compared by shape with names as `#`.

All 21 rows must appear exactly once.

## Layout

[layouts.lr](layouts.lr) formats each row in a process of its own. A
recover row must not be laid out. Each of the 16 parse rows must match a
layout written from the layout rules, as in the `resume` row:

```text
match a with
  | x -> (
    match b with
      | y -> 0
  )
  | z -> 1
```

The layout must parse to the tree of the row's source, which the replay
pins, and format to itself. It prints
`layouts: 21 bars rows, 16 at a fixed point`.

[relaid.lr](relaid.lr) rewrites each complete row in another process.
The line break and LF rewrites must give the same bytes, and the CRLF
rewrite the same layout with CRLF. The comment rewrite must keep the tree
and reach a fixed point after one pass. It prints
`relaid: 16 bars layouts under four rewrites`. A copy whose layout
ignores CRLF fails on the `plain` row.

The two halves ran in one program until the library grew: the replay,
the layouts and the helpers they share reached 81,526 of C0's 81,919
input bytes after trimming. Each program now carries only what it uses.
The replay compares trees, so it leaves out the layout and
[format.lr](format.lr), and only it takes [rename.lr](rename.lr), the
renaming that the other rewrites in [rewrite.lr](rewrite.lr) do not
need: 69,766 bytes. format.lr needs nothing from rewrite.lr, so lexical
and brackets, which rewrite no source, take 72,077 and 75,585, and the
tokens program, without the layout, 65,424.

The library kept growing, and by 8762ccca the handlers program took
81,996 bytes and equality 81,907. The rewrites that move line breaks
now live in [breaks.lr](breaks.lr), which only the replay, the layout
rewrites and the handler programs take, and the twelve handler neighbors run in a
process of their own. At that revision handlers takes 78,978, scopes
75,715, equality 79,106, sources 78,822, corpora 75,730 and layouts
79,581. By a54764dd the layouts program had grown to 81,665 again, so
its rewrites moved to relaid.lr: layouts takes 79,389 and relaid 79,574.

By 6ec12647 the lexer had grown and drawn took 81,789, equality 81,568,
handlers 81,440 and sources 81,284. The output buffer now lives in
output.lr, so drawn, which prints no tree, leaves out observe.lr. The
equality and handler rows compare trees without the layout, from
[trees.lr](trees.lr), and [settled.lr](settled.lr) lays their rows out in
a process of its own. sources.lr keeps its trees, and its layouts and
whole sources moved to [aligned.lr](aligned.lr). Then drawn takes 74,651,
equality 68,380, handlers 68,253, settled 78,427, sources 78,243, aligned
77,635, scopes 78,229, layouts 79,773 and relaid 79,958. Reading holes
then added 1,650 bytes to every unit with the parser: at 82ce7a08 drawn
takes 76,148, settled 80,093, holes 80,215, scopes 79,895, brackets
81,144, layouts 81,439 and relaid 81,624, so layouts, relaid and
brackets come next.
Measure the trimmed unit of each program before the library grows.

## Equality

The [elaboration corpus](../../elaboration/cases.jsonl) checks whole
elaboration, which stays pending. [elaboration.lr](elaboration.lr)
claims only what [binding, update and equality](../../../lyren/.x/spec/10-elaboration.md#binding-update-and-equality)
asks the lossless tree to keep. It pins located trees for all 18
`syntax_` rows: paths in values, signatures and results, a product of
paths, a singleton field, updates, a simultaneous update, an argument by
name, selections and a rename in a selection. Three of them are syntax
errors in that section and must stay recovered: `true = true = true`,
`(x := 1)` and `(x := (1, 2))`. A row whose elaboration fails for another
reason, such as an update without write permission, must parse
completely.

Each of the other 49 next-dialect rows, `greek` with its `α` and `→`
included, must parse completely too, whatever its elaboration outcome.
The runner checks the summary line, `elaboration: 18 syntax rows, 3
rejected as syntax, 49 more next rows parse`.

The program compares trees only, so its unit holds no layout.
[settled.lr](settled.lr) reads the same corpus in another process. Every
next-dialect row that parses completely must lay out at a fixed point
with the same tree, and a recovered one must never be laid out:
`settled: 64 rows at a fixed point, 3 recovered and never laid out`.

## Handlers

[handlers.lr](handlers.lr) replays the
[handler targets](../../../lyren/.x/tests/placement/handlers.jsonl) of
[construction in place](../../../lyren/.x/spec/25-placement.md) against
trees written from the
[handler rules](../../../lyren/.x/spec/28-computation.md#handler-values).
The only syntax error among them is `missing_body`, `with (alloc r)`,
which must recover with `(missing body@14)`. The other nine rows must
parse completely, including `not_handler` and `escape_handler`, which a
checker rejects for their types. Each complete row must keep its tree
when every space or token boundary becomes a line break, which
[steady.lr](steady.lr) checks without the layout, and settled.lr lays the
rows out: `settled: 9 rows at a fixed point, 1 recovered and never laid
out`. A row there keeps its source under `expr`. For example, `existing` reads
`(let x := with (alloc s) (leaf 42); with (alloc r) (x))` as a binding
that names a scope, then a second scope:

```text
(group (seq (let (x) (scope (group (app alloc s)) (group (app leaf 42))))
  (scope (group (app alloc r)) (group x))))
```

The runner checks the summary line, `handlers: 10 rows, 1 recovered`.

[scopes.lr](scopes.lr) reads twelve neighbors of the rows with the same
check, and lays each complete one out at a fixed point, in a process of
its own: the chapter's `let x := with f a;` and
`let x := with escape;` callbacks, `with f (a);`, which the grouped
argument turns into a scope, a selected handler, a scope as an operand,
a match subject and a clause body, then six broken scopes. Those keep a
missing handler or body, or an error for an atom after the body, and a
postfix `f with h (x)` still expects clauses. The runner checks
`scopes: 12 handler neighbors`.

## Sources

[sources.lr](sources.lr) pins 13 located trees for usage annotations and
local bindings: a usage per name in a group, a usage name and a
parenthesized one, a literal other than 0 or 1, a missing quantity, `@`
after a number, one or two bindings, a product pattern and three broken
bindings. `let f := (a;` followed by `let g := 0` must close the group
before `let g` and keep `g` a declaration. Four more cases read leading
bars in a group: two sums, a callback whose first header meets an arrow
and `(| x | y -> 1)`, a sum that keeps `-> 1` as an error. Six cases read
the reserved glyphs and names beyond ASCII: `→` and `∨` in sibling
clauses, `∀` as `forall`, `¬`, `∧` and `≤` by precedence, a Greek
signature, a malformed byte and a snowman, each one error token. Four
read a postfix `with`: `each xs with` and two clauses, the constructors
of `new u8 with | () -> 3 | (n : u8) -> n`, a match subject that `with`
still ends, and `new u8 with` alone, which keeps `(missing arms@11)`.
Every complete case also lays out at a fixed point. The runner checks the
summary line, `sources: 29 cases`.

[aligned.lr](aligned.lr) runs in a process of its own. Nine layouts pin
arrow alignment, sums and callbacks: three typed
clauses aligned like a table, guarded arms aligned with the guard, a
single clause, a header broken by a comment and a header one byte past
88, which stay unaligned, the `option` declaration of the
[language chapter](../../../lyren/.x/spec/02-language.md), one constructor
per line, headers aligned by scalars with `α` and `→` kept, and the
constructor clauses of a `new` declaration, one level below it, and a
block that a `with` binding scopes over.

It then reads the 11 top-level fixtures in
[tests/dependent](../../dependent/). Each must parse completely, lay out
to the same tree and format to itself. The runner checks the summary
line, `aligned: 9 layouts, 11 files at a fixed point`.

## Tokens

[tokens.lr](tokens.lr) lists the token table, each kind with its byte
span, for 90 sources written from the
[source profile](../../../lyren/.x/spec/03-syntax.md). Malformed UTF-8
gives one error token per byte: a lone `ff` between two names, as in
`syntax_invalid` of [syntax.jsonl](../../../lyren/.x/tests/syntax.jsonl),
a sequence cut short by the end, an overlong form and a surrogate.
U+202E between two letters is one error token, so no name contains it,
and a combining acute stays in its name. `→` and `->` are the same token.

The rest read holes in strings. `"a${"b${1}"}"` from `syntax_nested` and
`"x=${1 + 2}"` are one string each. Braces nest in a hole, `\$` keeps
`${` as text, and a brace outside a hole is text. A hole left open, a
line comment in a hole, a line break in a hole and an embedded string
that consumes the closing brace each make the literal one error token.
Two literals with holes in one application stay two tokens.

Thirteen read multiline strings and `""`. The bytes of R215, R217 and
R218 from [the rule cases](../../cases/) are one string each, the last
with the interior run of `syntax_quotes`. So are a longer run and a run
followed by a letter inside, a short blank line, a closing run before
`)`, tabs as indentation and CRLF line breaks. A nonblank line with less
indentation than the closing line, `syntax_indent`, or with a tab where
the closing line has spaces makes the literal one error token. An
unclosed literal is one error token up to the end of input, including a
declaration after it, and a run of three on one line is one error token.

Nine read raw strings for `syntax_raw`. The bytes of R214, `raw "\n${x}"`,
and of R219, `raw "\d+"`, are one string each, prefix included. In
`raw "a\" x` the backslash escapes nothing, so the string ends at the
second quote. Spaces and a tab may separate `raw` from its quote, and a
multiline string can be raw. A raw string open at the end of input is an
error token. `raw x`, `raws "x"` and `raw` before a quote on the next
line keep `raw` or `raws` a name.

Five read holes in multiline strings. A hole holding a string is one
token with its literal, and a multiline string embedded in a hole closes
itself, so its closing line followed by `}` does not close the string
around it. `\${` stays text. A hole open at the end of its line makes the
literal one error token up to that line break, and the closing run after
it is an error of its own. A raw multiline string reads `${` as text.
Three more read names in holes: `raw` before a quote in a hole makes a
raw string, whose backslash then escapes nothing and whose `${` is text,
while `braw "x"` is a name and an ordinary string.

One case puts U+034F, the combining grapheme joiner, between two
letters. It is a default ignorable, which the profile keeps out of
identifiers, so it is one error token between two names. Four read a
byte order mark: at the start it is trivia, so `let` starts at byte 3
and a source of only the mark has just the end token there. After a name
it is one error token, and its first two bytes alone are two. The last
four read Japanese names: `ユーザー` with its prolonged sound mark, `人々`
with its iteration mark and か followed by the combining U+3099 are one
name each, while U+30A0 after ア is punctuation and one error token.
Three more follow the XID tables of the Unicode database: the spacing
sound marks U+309B after か and U+309C before `x` are one error token
each, since NFKC splits either into a space and a combining mark, while
the iteration mark U+309D after か stays in its name. The main lexer took
both sound marks into names and fails `sound_mark`. Four more read `Ґа`
from the Cyrillic supplement, `ết` from Latin Extended Additional and
`Άλ` with an accented Greek capital as one name each, while the Greek
tonos U+0384, a symbol, is an error token.

Eleven read numbers after
[the data chapter](../../../lyren/.x/spec/14-data.md). `1.25e-2` from
R191, `1E5` and `2.5E+10` are one number each, exponent and sign
included. A name byte right after a number joins it in one error token,
so the suffix of `42u32` from R190 never reads as `u32` applied to 42.
A mark without digits is a suffix, so `1e` is one error token and `1e-`
an error token before `-`. `1p2`, `1_000` and `1é` are suffixed too,
and `0x1f` is one error token, since hex has no reading here yet. In
`1. x` the point without digits stays a dot.

Six read malformed UTF-8 in literals. A stray `ff` in text, in a raw
string, in a hole and in a multiline string ends an error token right
after it, so no string token holds a byte that no `str` may hold, and
what follows lexes again, as after a line break. `e2 82` cut short by
the closing quote leaves `82` an error token of its own. U+00E9 and
U+10FFFF written out stay in their string. The main lexer, which took
any byte above 127 into a string, fails `text_malformed`. Three more put
a backslash before such a byte: an escaped U+00E9 stays a string, whose
escape a later stage rejects, while an escaped `ff`, in text and in a
multiline string, ends an error token. A lexer whose escape took one
byte failed `escape_scalar`.

Six read malformed UTF-8 in line comments, which the source profile
diagnoses like any other byte outside UTF-8. In `// c<ff>d` the comment
ends before `ff`, which is one error token, and `d` lexes as code, as
after a malformed byte in a literal. `é` and U+1F600 stay in a comment.
`e2 82` cut short by the end and the overlong `c0 80` in a `///` comment
are an error token per byte, and the CRLF after them is trivia again. A
quote after the error opens a string, so the rest of the line never
hides in the comment. In a hole the literal's error token ends before
the malformed byte, which is an error of its own. The main lexer kept
each of these bytes in its comment and fails `comment_malformed`.

One literal with 8,000 holes in a row stays one token, so the lexer
leaves each hole before the next, and so does one multiline string of
15,000 lines. In 10,000 lines of `a """`, each of which opens a string
that no line closes, the first run starts one error token that ends the
input, so no line is read twice.

The edit case follows `syntax_edit`. In `let s := "${f {x}}"` and
`let g := 2` on the next line, deleting the brace that closes `{x}` leaves
the hole open, so the closing quote starts an embedded string and the
literal becomes one error token up to the end of its line. The second
declaration keeps every token one byte earlier. Restoring the brace on
the same arena gives the tokens of the clean parse again.

Last, 2,000 sources of 1 to 63 bytes are drawn from bytes that open and
close literals, holes, comments, numbers and UTF-8 sequences, with the raw
prefix, `e` and `-`, U+202E, a combining acute, a byte order mark and `ff`
among them. A fixed
ZX81 generator draws them, so every run lexes the same sources. The
oracle is the shape of the table, not a second lexer: each token starts
where the last one ended or after spaces, tabs, line breaks, line comments
or a leading byte order mark, every token but the end spans at least one
byte, and the end token closes the table at the source length. Every
string token and every comment between two tokens must be well-formed
UTF-8, checked by the table of well-formed sequences in the Unicode
standard rather than the lexer's arithmetic; since the draw picks single
bytes, most multibyte sequences arrive cut. None may reach a limit. The
main lexer, which left malformed bytes in comments, fails the comment
check. A lexer that took `$` for trivia fails the oracle too, and so
would one that looped on an empty token or overran the source. The well-formedness check found that an escape took the byte
after a backslash unchecked, so `"\<ff>"` stayed a string. The loop writes
its messages only when a check fails, because every string literal
allocates when it is evaluated and 775 rounds of three messages used up
the native arena.

The program needs no layout, so it is built from the parser, the
observation and [checks.lr](checks.lr) alone. The runner checks its
summary line:

```text
tokens: 90 cases, 8000 holes and 15000 lines in one literal, 10000 unclosed, 1 edit, 2000 random
```

[contents.lr](contents.lr) reads the contents of 28 literals and 6 byte
literals with [text.lr](../../../lyren/syntax/text.lr). Nine use the
bytes of rule cases and the text or hex that
[cases.jsonl](../../cases.jsonl) expects: R214 and R219 keep the
backslashes of raw strings (`syntax_raw`), R215, R217 and R218 lose the
framing and the closing indentation of multiline strings and keep the
interior run of `syntax_quotes`, and R216 is empty. As byte literals
R203 reads `ff`, R208 `00 7f ff` and R207 the UTF-8 of U+1F600. The
others decode every text escape, NUL twice, U+00E9 and U+10FFFF, a CRLF
and a blank line in multiline strings, a raw multiline string, an empty
one and an escape inside one, and `\xFF` in a byte literal. `\x41` in
text, a surrogate, seven digits, a hole and `\xf` with one digit have no
contents. A copy of text.lr that kept the closing indentation fails R215.
Source bytes must be valid UTF-8: a stray `ff` in text, in a raw string
and in a byte literal, an overlong NUL, a sequence cut short by the
closing quote and an encoded surrogate in a multiline string have no
contents, while U+10FFFF written out keeps its four bytes. The lexer
ends such a literal early as an error token, so the program reads it as
written to the end of the source and checks text.lr on its own. Every literal
without contents must leave the output empty, and `"ab\x41"` and
`"ab"` before `ff` check that after text. The main text.lr, which copied
source bytes unchecked, fails `malformed`, and a copy that kept the text
before a failure fails `malformed` with `partial text`.
For `syntax_text`, the precomposed U+00E9 and e with U+0301 read as their
own bytes and the program requires the two contents to differ, since
strings are never normalized.

Last, a ZX81 generator draws 1,000 literals, ordinary, raw, multiline and
byte literals in turn, of up to nine pieces. Each piece has a spelling
and the bytes it decodes to, written from the literal rules apart from
text.lr: letters, a space, every text escape, `\u{e9}`, `\u{1F600}` and
`\u{10FFFF}`, U+00E9 and e with U+0301 written out and a lone `$`, and one
piece in eight that takes contents away as text: `ff`, `\x41`, which a
byte literal reads as `A`, `\q` and a hole. A raw string keeps every
spelling, refuses only `ff` and never draws an escaped quote, and a
multiline line of spaces alone is blank. The contents must equal the
decoded pieces, or be absent with the output empty. A copy of text.lr
that skipped the byte after each UTF-8 scalar passed every case above
and failed on `raw "\'é\n\u{1F600}\'éa"`.

Then 1,000 multiline strings of one to three lines follow under a closing
line of zero or two spaces. Each line holds the closing indentation plus
up to two spaces, or one in eight a space less, then up to three pieces
other than the space, and ends in LF or, one in four, CRLF. Its contents
are the lines without the closing indentation, each with its own line
ending but the last, a line without pieces empty, and none when a
nonblank line falls short of the closing indentation. A copy of text.lr
that read such a short line instead of refusing it passed every case
above and failed on a line of one space under a closing line of two. The
runner checks
`contents: 28 literals and 6 byte literals, 9 of them rule cases, 1000 drawn, 686 with contents, 1000 multiline, 660 with contents`.

[bits.lr](bits.lr) replays the 11
[literal vectors](../../../lyren/.x/tests/bits.jsonl) through
[numerals.lr](../../../lyren/syntax/numerals.lr). It reads each row's
width, literal and expected hex, and uses the id only to name a failure.
Then 12 more cases cover a binary16 tie that rounds to infinity, 1 in
binary64, exponents up and down with both signs, a zero, and five
numerals without bits: an
exponent past the bound, `1.2.3`, a bare `1e`, width 24 and `1e-380` in
binary128, past the precision. Each of those must leave the output
empty, and binary128 `0.1` after them must still read
`3ffb999999999999999999999999999a`. A copy of numerals.lr that rounded
ties away from zero failed `bits_tie` with `3f800001`, and one that
wrote two hex digits before refusing `1e-380` failed `precision`. Each
case also names its flags: the tie to infinity overflows inexactly and
binary128 `0.1` is inexact.

Nine more read the flags of binary32 values near the subnormal range.
`numeric_tiny` of [numeric.jsonl](../../../lyren/.x/tests/numeric.jsonl),
2^-149 written exactly, raises no flag, while `1e-45`, which rounds to
it, underflows inexactly and `1e39` overflows. 2^-126 and the largest
subnormal are exact. The rest test tininess after rounding, and their
decimals are spelled from m and k as m·5^k followed by `E-k`, so no long
literal can carry a typo. 2^-126 - 2^-152 and the tie 2^-126 - 2^-151
round to 2^-126 even with an unbounded exponent and are only inexact,
2^-126 - 3·2^-152 reaches 2^-126 only through the subnormal step, twice
as wide, and underflows, and 2^-126 - 5·2^-152 rounds down and
underflows. Copies of numerals.lr that tested tininess before rounding,
never called a normal result tiny, raised underflow for an exact
subnormal or counted the three-quarter tie as tiny failed
`rounds_normal`, `tiny_normal`, `numeric_tiny` and `tie_normal`.

Two oracles of the program's own then compute binary32 bits and flags
with u32 arithmetic, apart from numerals.lr. 2^-k for k from 1 to 151,
spelled `0.` and 5^k padded to k digits, is exact down to the smallest
subnormal 2^-149, ties to the even zero at 2^-150 and rounds to zero at
2^-151, both underflowing. 1,000 integers from the ZX81 generator are
any u32, one in [2^24, 2^25), where every odd one is a tie, or one below
2^24, which is exact; the oracle rounds each to 24 significant bits, ties
to even, and calls it inexact when a bit below them is set. All 1,183
conversions run in one set of `numeral_work` integers. A copy whose byte
spans lost their two spare bytes failed `bits_half` with `1fff`. The
runner checks
`bits: 11 literal vectors and 21 cases, binary16 to binary128, 151 powers of one half, 1000 integers and their flags`.

[agree.lr](agree.lr) holds the lexer and numerals.lr to one numeral
grammar, since each reads it on its own: the lexer ends a number token,
numerals.lr reads its value. A ZX81 generator draws 2,000 sources of up
to five bytes from `0`, `1`, `2`, a point, `e`, `E`, both signs, `x`, `p`,
an underscore and a space, so every exponent stays within the bound of
380. Each number token must have binary64 bits, and each error token that
starts with a digit, such as `1e`, `0x1` or `1_0`, none. A lexer that kept
a bare `e` in its number failed on `0e`. The runner checks
`agree: 2000 drawn sources, 308 number tokens with bits, 217 suffixed numerals without`.

[decimals.lr](decimals.lr) reads numerals into the fixed decimal form
`decimal p s` through `numeral_decimal`. Its 25 cases begin with
`numeric_decimal` of [numeric.jsonl](../../../lyren/.x/tests/numeric.jsonl):
9.995 at `decimal 3 2` rounds to the even 1000 and overflows, so nothing
is written. Around it, 9.985 and 9.975 both round to the even 998, 9.994
to 999 and 9.99 is exact; -9.995 overflows and -9.99 gives -999.
`0.005`, `-0.004` and `-0` give `0` without a minus, `0.015` rounds to 2,
`1000` overflows at three digits although it is exact, and exponents
scale both ways. 38 nines and `0.1` at `decimal 38 38` fill the widest
form, `1e38` overflows it, and `1e-380` rounds to 0. p 0, p 39, s above
p, `1.2.3` and a bare `1e` give no coefficient, and `2.5` after them
rounds to 2. Then a ZX81 generator draws 1,000 numerals of up to six
digits with up to three after the point, a sign, p up to 6 and s up to
p, and an oracle of u32 arithmetic, apart from numerals.lr, rounds each
to even and calls it overflowed at 10^p. Copies of numerals.lr that
truncated, admitted 10^p itself, wrote `-0` or sized the division by n
alone, which read `1e-380` as 2, failed `numeric_decimal` twice,
`unsigned_zero` and `tiny`. The runner checks
`decimals: 25 cases, 1000 drawn, 421 past their precision`.

[lexical.lr](lexical.lr) lays out those lexical forms in a process of its
own. `let s := "${"a"}" // kept` must lay out to itself: a lexer that
split the holes made the layout put spaces into the literal. A multiline
string keeps its indentation when the layout joins it to its line, and a
clause header that holds one keeps the arrows of its list unaligned.
Three layouts align `| é -> 1` with `| bb -> 2`: with the precomposed
U+00E9, with e and U+0301 from `syntax_grapheme`, and with か and the
combining U+3099. Each pads its header by one space, since each is one
grapheme. Two keep a leading byte order mark as the first bytes of the
layout, before `let x := 1` and before a comment that starts the source.
Two keep the spelling of `1.25e-2` and `2.5E+10` while spacing the
code around them. Last, for `syntax_grapheme`, e and U+0301 is one name
of 3 bytes, 2 scalars, which the program counts as the bytes that
continue none, and 1 grapheme by the layout's count. The runner checks
`lexical: 10 layouts at a fixed point, a grapheme of 2 scalars`.

## Brackets

[brackets.lr](brackets.lr) pins 18 located trees written from rule 14 of
the [syntax library](../../../lyren/syntax/README.md). `xs[i]` indexes,
while `xs [i]` and `xs // c` before `[i]` apply `xs` to brackets. The
spellings come from the language chapters and the
[rule corpus](../../cases/): `ref xs[0]`, `swap (mut xs[1]) ys`,
`visit [7, 8] consume_once`, an empty `[]`, `utf8.decode [195]`, the pair
`(3, [7, 5, 12])`, `m[i][j]`, `a.b[i].c`, a group and a name indexed
under `+`, and the `xs[0]` reads of `frame_length` without its shift.
Brackets in clause headers are atoms. Four broken inputs keep a missing
close inside an index, an unclosed literal and a literal closed by `)`,
and `let xs[0] := 1` misses its `:=`, since a declaration name takes no
index. Three more read rule 15: `(request ()?; finish x)` from
[usage.jsonl](../../elaboration/usage.jsonl) tries `request ()`,
`-f x?? + g y? * 2` puts each `?` inside the prefix and the operators,
and a lone `?` is an error. `u8 3` still applies `u8`, while the
superseded `(0 x : nat)` of `binder_prefix` in
[binders.jsonl](../../elaboration/binders.jsonl) keeps `(error 0 x)`,
since a number takes no arguments. Shifts bind between `&` and `+`, a
spaced `a < < b` is a chain whose middle operand is missing, and the whole
`frame_length` declaration of the
[design notes](../../../lyren/.x/spec/00-design.md), written with `:=`,
parses completely. Four read comparison chains: `0 < mark 3 < mark 5`
from [R229](../../cases/R229.lr) shares `mark 3` between two links, a
chain of `<`, `<=` and `==` sits under `&&`, `(a < b) < c` stays one
comparison of a group, and `a < b <` keeps a missing operand in its last
link. Three read `**`: `a ** b ** c` from [R232](../../cases/R232.lr)
nests to the right, `2 * x ** 2 + y * z` binds it tightest, and a spaced
`a * * b` stays two multiplications with a missing operand. Eight read
spreads from rule 16: `(..base, y := 2)` from [R169](../../cases/R169.lr),
`(..p, 0)` from [R171](../../cases/R171.lr),
`buf (..x, data := [1, 2, 3])` from [R178](../../cases/R178.lr) and
named arguments `f {..defaults, size := 4}` complete, while a lone
`(..a)` misses its comma, `(..a; b)` and `[..xs, 1]` keep the dots as an
error, and `(.., a)` misses the spread operand.

Seven layouts follow: `visit [7,8] f` keeps the space before its
argument, `ref xs[ 0 ]` keeps the index against `xs`, a sequence of a
literal binding and an index breaks like any sequence,
`request () ?` loses the space before its `?`, `frame_length` aligns
the arrows of its two clauses, the guard `0<x<10` spaces its chain, and
`( .. base ,y:=2 )` keeps the dots against `base`.
The runner checks the summary line,
`brackets: 41 cases, 7 layouts at a fixed point`.

## Holes

[holes.lr](holes.lr) pins 21 located trees written from rule 17 of the
[syntax library](../../../lyren/syntax/README.md), in a process of its
own. The rule cases come from [tests/cases](../../cases/): R220 renders
`(+ 1 2)` in a hole, R212 a pipeline, R221 nests a literal with a hole of
its own, as `syntax_nested` of
[syntax.jsonl](../../../lyren/.x/tests/syntax.jsonl) asks, R224 has two
holes, R265 applies `inner` in one and R269 keeps text around it. The raw
string of R214 and a string without holes stay leaves. `\${` stays text,
and a hole can hold braces, a match with literals and holes of its own, a
clause list and a multiline string's line. Eight broken holes must
recover: a missing operand after `+`, a lone `)`, an empty hole, `let`,
junk after an application, a clause whose arrow is missing, an empty hole
in a multiline string and a hole the lexer cannot close, which stays one
error token. None of them may be laid out. Every complete case lays out
at a fixed point, and two layouts keep the bytes of a hole and keep a
match in a hole from breaking the group around it.

Two bounds follow. Four holes of 30 additions between two names take more
steps than the 80 that the four tokens of the main table allow, so the
parse completes only while the tokens of each hole stay in the step
budget. A product of 8,188 commas in a hole fits the token limit and
8,189 fail with reason 2, after which the arena parses `"${x}"` again.
Copies of the library that left the hole tokens out of the budget, read
strings as leaves, laid out a clause list in a hole or let a match in a
hole break its group each failed one of these checks. The runner checks
`holes: 21 cases, 2 layouts, a shared step budget and the token limit`.

## Corpora

[corpora.lr](corpora.lr) reads every next-dialect row of the binder,
erasure, rank, usage and view corpora in
[tests/elaboration](../../elaboration/), one corpus per process so each
run stays within a native program's memory. Their outcomes belong to
elaboration, so the program claims only the syntax. A row whose
expectation names the parse phase must recover and never lay out, as
`binder_missing`, `binder_twice` and `binder_prefix` do. Every other row
must parse completely and lay out at a fixed point with the same tree,
whatever its elaboration outcome, including the brackets of `bound`,
`once` and `many` and the `?` of `failed` and `cleanup`. The runner
checks one line per corpus:

```text
corpora: 16 next rows settle, 3 rejected at parse
corpora: 20 next rows settle, 0 rejected at parse
corpora: 14 next rows settle, 0 rejected at parse
corpora: 22 next rows settle, 0 rejected at parse
corpora: 22 next rows settle, 0 rejected at parse
```

## Limits

Each limit accepts its last valid input, then fails one step past it with
its own reason and no tree. The same arena then parses `x | y` again.
Every accepted tree is printed and laid out, so the deepest inputs also
exercise the recursion of both passes.

| Mode | Case | Last accepted | Reason past it |
| --- | --- | --- | --- |
| `n` | Nested parentheses | 15 | Depth |
| `n` | Nested callbacks `(\| x -> ...)` | 10 | Depth |
| `n` | Nested matches | 15 | Depth |
| `n` | All nine operator levels in parentheses | 10 | Depth |
| `n` | Function type arrows | 30 | Depth |
| `n` | Powers `x ** x ** ...`, which nest to the right | 30 | Depth |
| `n` | Nested holes `"${"${x}"}"`, each read as an expression | 15 | Depth |
| `n` | Nested holes in multiline strings | 15 | Depth |
| `n` | `x + x + ...` | 62 operators | Height |
| `n` | Nested scopes `with h (...)` | 15 | Depth |
| `n` | Nested brackets | 15 | Depth |
| `n` | Nested spreads `(..(..x,),)` | 15 | Depth |
| `n` | Indices `x[0][0]...` | 61 | Height |
| `n` | Handlers `(let x := with ...; x)` | 20 | Height, and depth at 64 |
| `s` | Source bytes | 65,535 | Source |
| `s` | `f $ $ ...` | 1,024 error tokens | Repairs |
| `t` | `(x, x, ...)` | 16,384 tokens | Tokens |

## Drawn sources

[drawn.lr](drawn.lr) parses 1,000 sources that no case lists. A fixed
ZX81 generator alternates operands with operators, postfixes, openers,
closers and separators, joins pieces with or without a space and makes
one piece in sixteen noise, such as `let`, `:=`, `..` or a stray `)`.
The prefixes include the clause heads `|x->` and `|->`, and the openers
the handler scope `with(h)(`, so clauses and scopes nest inside
expressions. Every twentieth round nests 12 to 19 groups around `x`
instead. Every parse must keep these:

- it ends without a step failure, and a failure is a nesting limit that
  leaves no tree, after which the same arena parses `x`;
- the repair count equals the missing and error nodes;
- a recovered tree is never laid out;
- a complete tree lays out to text that changes only whitespace, so the
  other bytes, comments among them, come back in order;
- that text parses to the same nodes in the same order, apart from their
  spans, and lays out to itself.

The noise includes a line comment `//c` and a documentation comment
`///d`, each with its line break. A copy whose layout puts a space
before an index fails the last rule on
`0 |> xs |> 0? -> 0 - _ - true - true == x _ [0]`, a copy whose missing
nodes count no repair fails the second on
`9<(..with(h)( "s") <=( |x->x))`, and a copy whose layout drops every
comment fails the fourth on `f ^ 9 <=0 -> ///d` and `y < x`, although
its trees and fixed points hold. The loop allocates nothing, since the
arena fills most of the native heap, and 1,000 rounds leave room in the
native fuel: 1,500 finish. A digit joined to a name, as `0y` or `9xs`, is
a numeric suffix and one error token, so the four sources that hold one
recover instead of reading two arguments. The runner checks
`drawn: 1000 sources, 418 complete and laid out, 552 recovered, 30 at the depth limit`.
The program prints no tree, so its unit leaves out observe.lr and takes
the parser, the output buffer and the layout: 74,651 of C0's 81,919
bytes at 6ec12647, where it took 81,789 with the observation.

## Run on Apple silicon

Build each program like any C0 unit. Every program is over C0's 81,919
source bytes, so trim it with
[bind_input.lr](../../../lyren/build/native/bind_input.lr) first, as the
runner's `trim` step does:

```text
cat lyren/syntax/{arena,lexer,expressions,groups,clauses,output,observe}.lr \
  tests/compiler/syntax/{checks,rewrite,breaks,rename,rows,bars}.lr > bars.lr
trim < bars.lr > trimmed.lr
c0 < trimmed.lr > bars.b0
lower < bars.b0 > bars.o
ld -arch arm64 -platform_version macos 13.0 13.0 \
  -syslibroot "$sdk" -lSystem -o bars bars.o
./bars < lyren/.x/tests/bars.jsonl
```

It prints `bars: 21 rows, 5 rewrites each`. The other programs take the
sources the table at the top lists, in that order. C0 rejects a trimmed
unit over its limit with `E1@81919`, so measure the trimmed size of each
program before adding to the library or the shared helpers. A native
build of the line or width lint reads one file on standard input, as in
`lint < tests/compiler/syntax/drawn.lr`. It ignores a path argument, so a
silent run with a path but empty input proves nothing.
On Apple silicon the replay took 0.15 s, the equality replay 0.23 s and
the handlers replay 0.07 s.
The limit modes took 0.02 s, 0.07 s and 0.58 s, the last about half of
the native instruction budget.
