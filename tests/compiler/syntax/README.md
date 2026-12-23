# Next-dialect syntax tests

These programs test the [syntax library](../../../lyren/syntax/) against
the [clause boundary rules](../../../lyren/.x/spec/05-bars.md). The
[document runner](../document/runner.lr) builds and runs them in the
Linux bootstrap job. Each program starts with the eight library sources
in their documented order, then [checks.lr](checks.lr).

[units.md](units.md) lists the sources and standard input of every
program, how its unit stays within C0's input limit and how to build and
run it on Apple silicon.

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
pins, and format to itself, as [laid.lr](laid.lr) checks. It prints
`layouts: 21 bars rows, 16 at a fixed point`.

[relaid.lr](relaid.lr) rewrites each complete row in another process.
The line break and LF rewrites must give the same bytes, and the CRLF
rewrite the same layout with CRLF. The comment rewrite must keep the tree
and reach a fixed point after one pass. It prints
`relaid: 16 bars layouts under four rewrites`. A copy whose layout
ignores CRLF fails on the `plain` row.

## Equality

The trees that [binding, update and equality](../../../lyren/.x/spec/10-elaboration.md#binding-update-and-equality)
asks the lossless tree to keep are the
[SYN.BIND cases](../../../lyren/.x/tests/syntax/bindings/), which the
conformance runner compares: paths in values, signatures and results, a
product of paths, a singleton field, updates, a simultaneous update, an
argument by name and a rename in a selection. Three of them are syntax
errors in that section and must stay recovered: `true = true = true`,
`(x := 1)` and `(x := (1, 2))`. A case whose elaboration fails for another
reason, such as an update without write permission, parses completely.

The [identity cases](../../../lyren/.x/tests/types/identity/origins.lr)
keep the other rows, whose elaboration stays pending. [corpora.lr](corpora.lr)
lays out their 6 next-dialect sources, each of which must parse completely
and lay out at a fixed point with the same tree:
`corpora: 6 next rows settle, 0 rejected at parse`.
It prints no tree: [laid.lr](laid.lr) compares the layout's parse with the
source's as [kept.lr](kept.lr) does for the bars layouts, so a layout that
glues a name to the token after it fails TYP.IDENT.003 with `tree
changed`; one that writes `"a b"` for `"a  b"` fails with `a string changed`.
kept.lr reads levels and arrow columns from the text alone, outside
holes, as layout rules give them: one closing a group a level deeper fails
`shared_cell`, one with bars beside their `with` fails usage `branches`,
and one that pads no arrow fails `relation_guard`. Those two rows are now
TYP.TERM.008 and PRF.REL.001, laid out by the corpora below.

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

[scopes.lr](scopes.lr) reads eighteen neighbors of the rows with the
same check, without the layout, in a process of its own, and
[aligned.lr](aligned.lr) pins the layouts of the complete ones: the
chapter's `let x := with f a;` and
`let x := with escape;` callbacks, `with f (a);`, which the grouped
argument turns into a scope, a selected handler, a scope as an operand,
a match subject and a clause body, then six broken scopes. Those keep a
missing handler or body, or an error for an atom after the body, and a
postfix `f with h (x)` still expects clauses. Six read a postfix `with`
and the callback bindings: `each xs with` and two clauses, the
constructors of `new u8 with | () -> 3 | (n : u8) -> n`, a match subject
that `with` still ends, `(let _ := with alloc r; sample ())`, and
`new u8 with` and `(let x := with; x)`, which keep a missing arms and a
missing value. The runner checks `scopes: 18 handler neighbors`.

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
signature, a malformed byte and a snowman, each one error token.
[scopes.lr](scopes.lr) reads the postfix `with` cases. Two more read
constructor results beside
[constructors.lr](#constructors), whose unit has little room left: the
circle of [the higher inductive types](../../../lyren/.x/spec/09-types.md)
and D53 with the path type `=` of
[binding and equality](../../../lyren/.x/spec/10-elaboration.md#binding-update-and-equality),
`( | base | loop : base = base )`, and a `cons` with an implicit
`{n : nat}` before its payload. The parser before constructor results
failed the circle. Every complete case also lays out at a fixed point.
The runner checks the summary line, `sources: 25 cases`.

[aligned.lr](aligned.lr) runs in a process of its own. Nine layouts pin
arrow alignment, sums and callbacks: three typed
clauses aligned like a table, guarded arms aligned with the guard, a
single clause, a header broken by a comment and a header one byte past
88, which stay unaligned, the `option` declaration of the
[language chapter](../../../lyren/.x/spec/02-language.md), one constructor
per line, headers aligned by scalars with `α` and `→` kept, and the
constructor clauses of a `new` declaration, one level below it, and a
block that a `with` binding scopes over. Seven more lay out the
[brackets](#brackets) forms, ten the [rows of effects](#effects), nine
the complete handler neighbors of scopes.lr, `new u8 with` among the
first nine, and three the [constructor results](#constructors). The
book's console record, a product, stays on its line, its `read_text` joins its
signature on the line of its `let`, and a callback in a hole keeps its bytes,
which kept.lr's levels skip. It prints no tree: each layout must also keep its
source's tree, as [laid.lr](laid.lr) checks, and a copy of the layout that
glues a name to the next token fails `table` with `tree changed`. The runner
checks `aligned: 39 layouts at a fixed point`.

[fixtures.lr](fixtures.lr) reads the 11 top-level fixtures in
[tests/dependent](../../dependent/) in a third process. Each must parse
completely, lay out to the same tree and format to itself, and a broken
source appended to them fails it. The runner checks the summary line,
`fixtures: 11 files at a fixed point`.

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

Fourteen read multiline strings and `""`. The bytes of R215, R217 and
R218 from [their cases](../../../lyren/.x/tests/syntax/literals/quotes.lr) are one string each, the last
with the interior run of `syntax_quotes`. So are a longer run and a run
followed by a letter inside, a short blank line, a closing run before
`)`, tabs as indentation and CRLF line breaks. A nonblank line with less
indentation than the closing line, `syntax_indent`, or with a tab where
the closing line has spaces makes the literal one error token. An
unclosed literal is one error token up to the end of input, including a
declaration after it, and a run of three on one line is one error token.
A quote inside a line is text, so in a line `x"""""` the run after the
first quote closes nothing. A lexer that ended the line at that quote,
as an ordinary string ends, read the run as a closing line and failed.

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
identifiers, so it is one error token between two names. Five more
hold the same rule for other default ignorables: a zero width space or
joiner and a soft hyphen between letters, and the variation selector
U+FE0F after one, which XID_Continue admits, are one error token each,
and so is the Hangul filler U+3164, which XID_Start admits. A lexer that
took the Hangul compatibility jamo into names failed `hangul_filler`. Four read a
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
while `0x1f` is one number. In `1. x` the point without digits stays a
dot, and R193's `0..10`, like `1.5..2`, ends its number before the two
dots, which are one token. Eight more read hex numerals: R189's `0x1.8p+1` and `0xAbP-4` are
one number each, and `0x1e+1` is the number `0x1e`, a plus and 1, since
`e` is a hex digit. `0X1f`, a bare `0x`, `0x1p-` before its minus and
`0x1fu8` are one error token each, and in `0x1.x` the point stays a dot.
The main lexer read `0x1f` as one error token and failed `hex`.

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
byte failed `escape_scalar`. Eight more hold every bound of the
well-formed sequences in the Unicode standard: `f4 90 80 80`, past
U+10FFFF, the overlong `e0 9f bf` and `f0 8f bf bf` and a lead `f5` end
an error token after the lead, and so does `f0 9f 98` cut by the quote,
while U+0800 and U+10000, the smallest scalars of three and four bytes,
stay in their string, and `f4 90 80 80` in a comment is an error token
per byte. A lexer without the check past U+10FFFF passed all 99 earlier
cases and the random draws but fails `past_max`, and one without the
check of overlong four-byte forms fails `overlong_four`.

Six more hold edges. A closing run followed by a comma, a bracket or a
semicolon still closes its multiline string, the last Greek letter
U+03CE starts a name and the last combining mark U+036F continues one,
and a backslash at the end of input leaves one error token that ends
there. A lexer that took no comma after a run made the rest of the input
one error token and failed `run_comma`, and one whose escape stepped
over the end of input read past it and failed `escape_at_end` at the
token limit.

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
tokens: 120 cases, 8000 holes and 15000 lines in one literal, 10000 unclosed, 1 edit, 2000 random
```

[contents.lr](contents.lr) reads the contents of 38 literals and 6 byte
literals with [text.lr](../../../lyren/syntax/text.lr). Ten use the
bytes of rule cases and the text or hex that
[their SYN.LIT cases](../../../lyren/.x/tests/syntax/literals/) expect: R214 and R219 keep the
backslashes of raw strings (`syntax_raw`), R215, R217 and R218 lose the
framing and the closing indentation of multiline strings and keep the
interior run of `syntax_quotes`, R216 is empty, and the `"\q"` of
R222, an unknown escape, has no contents. As byte literals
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
before a failure fails `malformed` with `partial text`. Nine more hold
the escape rules of the source profile at their bounds: `\r` is a
carriage return, U+D7FF, U+E000 and the six digits of `\u{01F600}`
decode, while U+DFFF, U+110000, `\u{}`, an unclosed `\u{41` and `\u41`
have no contents. Copies of text.lr without `\r` or without the bound
at U+10FFFF passed the 28 earlier literals and the drawn ones, the
second decoding U+110000 to the malformed `f4 90 80 80`, and fail
`carriage_return` and `past_max_escape`.
For `syntax_text`, the precomposed U+00E9 and e with U+0301 read as their
own bytes and the program requires the two contents to differ, since
strings are never normalized. Four long literals decode in constant call
depth: 30,000 of U+00E9 in 60,002 bytes, 1,000 multiline lines of four
kana and 4,000 of U+1F600 in a raw string repeat their pieces, and `ff`
after 2,000 of U+00E9 leaves no contents. The main text.lr, whose step
for each scalar beyond ASCII called its loop again, traps on `wide`.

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
above and failed on a line of one space under a closing line of two. The runner checks
`contents: 38 literals and 6 byte literals, 10 of them rule cases, 4 long literals to 60002 bytes, one malformed, 1000 drawn, 686 with contents, 1000 multiline, 660 with contents`.

[bits.lr](bits.lr), [agree.lr](agree.lr) and [decimals.lr](decimals.lr)
check the values of numerals; [numerals.md](numerals.md) describes them.

[lexical.lr](lexical.lr) lays out those lexical forms in a process of its own.
`let s := "${"a"}" // kept` must lay out to itself: a lexer that split the holes
made the layout put spaces into the literal. A multiline string keeps its
indentation when the layout joins it to its line, and a clause header that holds
one keeps the arrows of its list unaligned. Two take CRLF from the line breaks
between tokens alone: LF code around a raw string that holds CRLF stays LF, and
CRLF code around a string of LF lines stays CRLF. Three layouts align `| é -> 1`
with `| bb -> 2`: the precomposed U+00E9, e and U+0301 from `syntax_grapheme`, and
か with the combining U+3099, each one grapheme. Both spellings of é take one
column and pad by one space, while か takes two and its mark none. Two align quoted
headers: U+303F, the ambiguous U+3248 and e with U+FE20 take one column, their wide
neighbors two. Two keep a byte order mark first, before `let x := 1` and before a
comment. Two keep `1.25e-2` and `2.5E+10` as spelled. Seven place a dot or `?`:
after a multiline string `?` and `. n` keep the space its closing quotes need,
`x.0 . 1` lays out as `x.0 .1` and `0x1 . f` keeps both, as `.f` is a projection,
while `x.0.size`, `1.f` and `"a"?` close up. Five keep a string after the name
`raw` on a line of its own, an argument as in `(app raw "x")`, also in a group and
in a header, which stays unaligned, while `raw "x"` stays raw and `raw x` joins its
line. Before a line-starting close five comments stay one level in, in a sequence,
a sum and brackets, and keep a bar's line or the margin at the end. Three break a
group holding a comment, a call, a pair and the groups around a nested one, while
`(y)` stays. Two give each projection element of a broken sequence or brackets its
own line, and `map .name (.a)` stays. Seven count the levels of a group, a match or
a callback's bars from a line that a comment or a string after `raw` continued, and
an element after a comment or a callback on its own line keeps its level. Eight check a
single pipe, aligned chains, projection stages, clauses, postfix grouping, comments and
CRLF. Last, e and U+0301 make 3 bytes, 2 scalars and 1 grapheme. The runner checks
`lexical: 54 layouts at a fixed point, a grapheme of 2 scalars`.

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
index. `u8 3` still applies `u8`, while the superseded `(0 x : nat)` of
[TYP.USAGE.013](../../../lyren/.x/tests/types/usage/rejections.lr) keeps
`(error 0 x)`, since a number takes no arguments, and the whole
`frame_length` declaration of the [design notes](../../../lyren/.x/spec/00-design.md),
written with `:=`, parses completely. Eight read
spreads from rule 16: `(..base, y := 2)` from [R169](../../../lyren/.x/tests/types/products/spreads.lr#L10),
`(..p, 0)` from [R171](../../../lyren/.x/tests/types/products/spreads.lr#L37),
`buf (..x, data := [1, 2, 3])` from [R178](../../../lyren/.x/tests/types/products/spreads.lr#L137) and
named arguments `f {..defaults, size := 4}` complete, while a lone
`(..a)` misses its comma, `(..a; b)` and `[..xs, 1]` keep the dots as an
error, and `(.., a)` misses the spread operand. Every complete case also
lays out at a fixed point. The runner checks the summary line,
`brackets: 29 cases at a fixed point`.

[operators.lr](operators.lr) pins 12 more in a process of its own. Three
read rule 15: `(request ()?; finish x)` from
[INF.USE.011](../../../lyren/.x/tests/inference/usage/contracts.lr) tries `request ()`,
`-f x?? + g y? * 2` puts each `?` inside the prefix and the operators,
and a lone `?` is an error. Shifts bind between `&` and `+`, and a
spaced `a < < b` is a chain whose middle operand is missing. Four read
comparison chains: `0 < mark 3 < mark 5`
from [R229](../../../lyren/.x/tests/syntax/operators/precedence.lr#L12) shares `mark 3` between two links, a
chain of `<`, `<=` and `==` sits under `&&`, `(a < b) < c` stays one
comparison of a group, and `a < b <` keeps a missing operand in its last
link. Three read `**`: `a ** b ** c` from [R232](../../../lyren/.x/tests/syntax/operators/precedence.lr#L56)
nests to the right, `2 * x ** 2 + y * z` binds it tightest, and a spaced
`a * * b` stays two multiplications with a missing operand. The runner
checks `operators: 12 cases at a fixed point`.

[aligned.lr](aligned.lr) pins seven layouts of these forms in its own
process: `visit [7,8] f` keeps the space before its
argument, `ref xs[ 0 ]` keeps the index against `xs`, a sequence of a
literal binding and an index breaks like any sequence,
`request () ?` loses the space before its `?`, `frame_length` aligns
the arrows of its two clauses, the guard `0<x<10` spaces its chain, and
`( .. base ,y:=2 )` keeps the dots against `base`.

## Holes

[holes.lr](holes.lr) pins 21 located trees written from rule 17 of the
[syntax library](../../../lyren/syntax/README.md), in a process of its
own. The rule cases come from [lyren/.x/tests](../../../lyren/.x/tests/): R220 renders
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

Copies of the library that read strings as leaves, laid out a clause list in a hole
or let a match in a hole break its group each failed one of these checks. The
runner checks `holes: 21 cases, 2 layouts at a fixed point`. The step budget and
the token limit of holes run with the other [limits](#limits) in their own process.

[edits.lr](edits.lr) follows `syntax_edit` at the tree level, without the
layout. It deletes the inner closing brace of `let s := "${f {x}}"`,
which leaves the hole open, so the literal is one error token while
`let g := 2` on the next line keeps its declaration. It deletes the inner
brace of `f {a := g {b := 1}}`, whose braces keep `(missing close@27)`,
and the parenthesis of `"${f (x)}"`, which recovers inside the hole.
Restored on the same arena, each source must give the node table of its
clean parse byte for byte, spans included. A copy of arena.lr whose reset
kept the repair count failed the restored parse, and one that kept the
node cursor failed the parse. The runner checks
`edits: 3 inner closers deleted, recovered and restored`.

## Constructors

[constructors.lr](constructors.lr) pins 18 located trees written from
rules 3 and 9 of the [syntax library](../../../lyren/syntax/README.md), in
a process of its own. The indexed family of
[the language chapter](../../../lyren/.x/spec/02-language.md) and D04
states `nil : ilist a 0` and `cons (a, ilist a n) : ilist a (succ n)`:
on one line, as the whole declaration from the book with its signature,
with a result on only some constructors and split on its indices. A
union result must be grouped, a guard keeps its infix bar, an arrow ends
a result, and a match arm with a result and no arrow leaves the next bar
a sibling. Six cases must recover: a result after a bare bar, a later
one, a bare arrow, a stray arrow before another constructor, a missing
result type and a trailing bar. Every complete case lays out at a fixed
point. In [aligned.lr](aligned.lr) two written layouts keep each result
on the line of its constructor, and a third aligns the arrows of the
family split on its indices. The same file built from the parser before
this rule fails the indexed case, and a copy of clauses.lr that counted
no repair for a missing name fails the first unnamed case.
[Limits](#limits) checks the repair limit of unnamed constructors. The
runner checks `constructors: 18 cases at a fixed point`.

## Effects

[effects.lr](effects.lr) pins 16 located trees from rule 18 of the
[syntax library](../../../lyren/syntax/README.md): the row of
[21-resources](../../../lyren/.x/spec/21-resources.md), one effect, rows in
a clause, a local binding, a callback and a constructor, a row ended by
an arrow, and the console record and a pair, whose commas separate
components. The book's `read_text` with a body, its row on a line of its
own, is one declaration. A value, a guard, a trailing comma, a bar, a
row without its first effect and one whose arrow lacks its type recover,
and 8,188 effects stay one node at the token limit. The program prints
trees without the layout: [aligned.lr](aligned.lr) pins layouts of the
complete forms, the declaration's on several lines. Rows are parsed
only, and the checker reports them unsupported. The parser before this
rule fails `spec`, a copy that reads rows in every mode fails `console`
and one without rows in results fails `result`. The runner checks
`effects: 16 cases, 8188 effects in one row`.

## Corpora

[corpora.lr](corpora.lr) reads the [case reader](../../../lyren/.x/runner/cases.lr)'s requests for the [usage](../../../lyren/.x/tests/types/usage/), [erasure](../../../lyren/.x/tests/types/erasure/),
[rank](../../../lyren/.x/tests/inference/rank/), [runtime index](../../../lyren/.x/tests/types/indices/), [binding](../../../lyren/.x/tests/syntax/bindings/), [relation](../../../lyren/.x/tests/evidence/relations/),
[name](../../../lyren/.x/tests/inference/names/), [term](../../../lyren/.x/tests/types/terms/), [identity](../../../lyren/.x/tests/types/identity/), [usage inference](../../../lyren/.x/tests/inference/usage/)
and [view](../../../lyren/.x/tests/inference/views/) shards, one run per process to stay within a native program's memory.
Their outcomes belong to elaboration, so the program claims only the
syntax. A source rejected at parse must recover and never lay out, as
TYP.USAGE.012 to 014 do. Every other one must parse completely and lay
out at a fixed point with the same tree, whatever its elaboration
outcome, including the brackets of `bound`, `once` and `many`, the `?` of
`failed` and `cleanup`, and the `α` and `→` of INF.NAME.002. Like
settled.lr it compares trees with [laid.lr](laid.lr) and prints none,
and the same faulty layout fails TYP.USAGE.007, once `binder_ordinary`.
The runner checks one line per input. Erasure adds three client modules,
the rank and runtime index shards share an input, and so do the binding,
relation, name and term shards, then the identity, usage inference and view shards:

```text
corpora: 16 next rows settle, 3 rejected at parse
corpora: 22 next rows settle, 0 rejected at parse
corpora: 22 next rows settle, 0 rejected at parse
corpora: 50 next rows settle, 3 rejected at parse
corpora: 6 next rows settle, 0 rejected at parse
corpora: 22 next rows settle, 0 rejected at parse
corpora: 22 next rows settle, 0 rejected at parse
```

## Limits

Each limit accepts its last valid input, then fails one step past it with
its own reason and no tree or text. The same arena then parses `x | y`
again, and the same buffer lays it out. Every accepted tree is printed
and laid out, so the deepest inputs exercise the recursion of both passes.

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
| `s` | `( \| : t \| : t ... )` | 1,024 missing constructor names | Repairs |
| `s` | Layout of `(x; ...; yz)` in a 1,032-byte buffer | 1,024 bytes of text | Layout |
| `t` | `(x, x, ...)` | 16,384 tokens | Tokens |
| `h` | `"${(x, x, ...)}"`, whose hole's tokens count while it is read | 8,188 commas | Tokens |

In `h`, four holes of 30 additions between two names also take more steps
than the 80 that the four tokens of the main table allow, so the parse
completes only while the tokens of each hole stay in the step budget. A
copy of arena.lr that left the hole tokens out of the budget rejects that
source. Each mode runs in its own process, within the roughly 1.1 s that
a native program may run: on Apple silicon `h` takes 0.54 s.

## Drawn sources

[drawn.lr](drawn.lr) parses 1,000 sources that no case lists. A fixed ZX81
generator alternates operands with operators, postfixes, openers, closers and
separators, joins pieces with or without a space, makes one in sixteen noise,
such as `let` or a stray `)`, and has the prefixes `|x->`, `|->` and `x//c`
with its line break, the operator `with|x->` and the opener `with(h)(`; every
twentieth round nests 12 to 19 groups around `x`. Each parse keeps:

- it ends without a step failure, and a failure is a nesting limit that
  leaves no tree, after which the same arena parses `x`;
- the repair count equals the missing and error nodes;
- a recovered tree is never laid out;
- a complete tree lays out to text that changes only whitespace, so the
  other bytes, comments among them, come back in order;
- that text parses to the same nodes in the same order, apart from their
  spans, lays out to itself and keeps kept.lr's levels.

The noise holds `//c` and `///d`, each with its line break. A multiline
string, `.0` and `raw` with its line break meet what the layout keeps
apart: a layout without those rules fails the last rule on `""".0`, `0 .0`
or `raw` before `"""`, and one spacing an index on `__ [0]`. A copy whose
missing nodes count no repair fails the second on `9<(..with(h)( "s")`,
one dropping every comment the fourth on `[! _ ]<=x//c`, one closing a
group a level deeper the last on `[ | x -> (`, and the layouts before
#1319 and #1336 the last on `x //c` before `xs && [` and on `raw` before
`"s" with`. The loop allocates nothing, since the arena fills most of the
native heap, and 1,000 rounds leave room in the native fuel: 1,500 finish.
A digit joined to a name, as `0x` or `9xs`, is one error token. The runner checks
`drawn: 1000 sources, 379 complete and laid out, 591 recovered, 30 at the depth limit`.
It prints no tree, so its unit leaves out observe.lr and takes the
parser, the output buffer and the layout: 77,883 of C0's 81,919 bytes.
