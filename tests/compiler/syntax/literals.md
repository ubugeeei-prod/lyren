# Literal tests

Three programs of the [syntax tests](README.md) read string literals that
the parser lexed. [contents.lyr](contents.lyr) checks
[text.lyr](../../../lyren/syntax/text.lyr), which reads the contents of a
literal without holes, [fragments.lyr](fragments.lyr) checks
[the fragments](../../../lyren/syntax/literals.md#fragments) of
lyren/syntax/fragments.lyr, the text between the holes of a literal, and
[origins.lyr](origins.lyr) checks [the origins](../../../lyren/syntax/literals.md#origins)
of lyren/syntax/origins.lyr, the piece of source behind each byte of that
text. The [document runner](../document/runner.lyr) builds them from the
parser, the output buffer and [checks.lyr](checks.lyr), without the layout or
the observation.

## Contents

[contents.lyr](contents.lyr) reads the contents of 42 literals and 6 byte
literals with [text.lyr](../../../lyren/syntax/text.lyr). Ten use the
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
contents. A copy of text.lyr that kept the closing indentation fails R215.
Source bytes must be valid UTF-8: a stray `ff` in text, in a raw string
and in a byte literal, an overlong NUL, a sequence cut short by the
closing quote and an encoded surrogate in a multiline string have no
contents, while U+10FFFF written out keeps its four bytes. The lexer
ends such a literal early as an error token, so the program reads it as
written to the end of the source and checks text.lyr on its own. Every literal
without contents must leave the output empty, and `"ab\x41"` and
`"ab"` before `ff` check that after text. The main text.lyr, which copied
source bytes unchecked, fails `malformed`, and a copy that kept the text
before a failure fails `malformed` with `partial text`. Nine more hold
the escape rules of the source profile at their bounds: `\r` is a
carriage return, U+D7FF, U+E000 and the six digits of `\u{01F600}`
decode, while U+DFFF, U+110000, `\u{}`, an unclosed `\u{41` and `\u41`
have no contents. Copies of text.lyr without `\r` or without the bound
at U+10FFFF passed the 28 earlier literals and the drawn ones, the
second decoding U+110000 to the malformed `f4 90 80 80`, and fail
`carriage_return` and `past_max_escape`.
For `syntax_text`, the precomposed U+00E9 and e with U+0301 read as their
own bytes and the program requires the two contents to differ, since
strings are never normalized. Four long literals decode in constant call
depth: 30,000 of U+00E9 in 60,002 bytes, 1,000 multiline lines of four
kana and 4,000 of U+1F600 in a raw string repeat their pieces, and `ff`
after 2,000 of U+00E9 leaves no contents. The main text.lyr, whose step
for each scalar beyond ASCII called its loop again, traps on `wide`.

`contents_room` gives the decoder five free bytes for `abcdéef`. The
prefix ends with the first byte of U+00E9 and the full flag must be set.
An invalid escape after eight ordinary bytes must still reject the text.
Rounding the prefix down to a whole word fails `room`.

Four more hold blank lines to the lexer, which reads a line of spaces,
tabs and carriage returns alone as blank. Under a closing line of two
spaces, a line of a space, a carriage return and a space and one of two
spaces, a carriage return and two spaces both read empty, so the
literals read LF and `a`. A carriage return before `a` ends no line, so
`\ra` keeps it under the indentation, and a line of one space before
it has no contents. The main text.lyr, which read a carriage return as
text there, gave the first literal no contents and the second the
carriage return and two spaces, and failed `carriage_blank`.

Last, a ZX81 generator draws 1,000 literals, ordinary, raw, multiline and
byte literals in turn, of up to nine pieces. Each piece has a spelling
and the bytes it decodes to, written from the literal rules apart from
text.lyr: letters, a space, every text escape, `\u{e9}`, `\u{1F600}` and
`\u{10FFFF}`, U+00E9 and e with U+0301 written out and a lone `$`, and one
piece in eight that takes contents away as text: `ff`, `\x41`, which a
byte literal reads as `A`, `\q` and a hole. A raw string keeps every
spelling, refuses only `ff` and never draws an escaped quote, and a
multiline line of spaces alone is blank. The contents must equal the
decoded pieces, or be absent with the output empty. A copy of text.lyr
that skipped the byte after each UTF-8 scalar passed every case above
and failed on `raw "\'é\n\u{1F600}\'éa"`.

Then 1,000 multiline strings of one to three lines follow under a closing
line of zero or two spaces. Each line holds the closing indentation plus
up to two spaces, or one in eight a space less, then up to three pieces
other than the space, and ends in LF or, one in four, CRLF. Its contents
are the lines without the closing indentation, each with its own line
ending but the last, a line without pieces empty, and none when a
nonblank line falls short of the closing indentation. A copy of text.lyr
that read such a short line instead of refusing it passed every case
above and failed on a line of one space under a closing line of two. The runner compares
the summary with [contents.out](contents.out),
`contents: 42 literals and 6 byte literals, 10 of them rule cases, 4 long literals to 60002 bytes, one malformed, 1000 drawn, 686 with contents, 1000 multiline, 660 with contents`.

## Fragments

[fragments.lyr](fragments.lyr) renders the literal of each case from its
tree: each fragment in order, and between two of them the source of the
hole between `[` and `]`, so R220's `"x=${1 + 2}"` renders as `x=[1 + 2]`.
Every rendering was written from the literal rules of the
[source profile](../../../lyren/.x/spec/03-syntax.md) and
[chapter 14](../../../lyren/.x/spec/14-data.md#quotation-and-interpolation)
before the decoder ran. 23 cases parse completely.

- R220, R224, R221 and R212 from
  [their SYN.LIT cases](../../../lyren/.x/tests/syntax/literals/interpolation.lyr),
  escapes on both sides of holes, two adjacent holes, an escaped `\${`, a
  literal without holes, the empty one and the raw string of R214, whose
  `${x}` is text.
- Ten multiline strings: a rule title, `${id}: ${name}` over
  `law ${law}`, which renders `[id]: [name]`, LF, two spaces and
  `law [law]`, a blank line between two holes, CRLF lines, a hole that
  holds a multiline string of its own, after which ` b` goes on with its
  line, three spaces before a hole and two after it under a closing line
  of two, a hole alone on its line, tabs as the indentation, a raw
  multiline string, a carriage return before a hole, which ends no line
  and stays, and a blank line of a space, a carriage return and a space
  after a hole.
- Three fail where text rejects an escape and keep what rendered before:
  `"${x}\q"` fails its second fragment with `fragment_escape` at 5 and
  keeps `[x]`, `\x41` before a hole fails the first fragment at 2, and a
  surrogate escape after a hole in a multiline string fails at 11.

Five more give the bounds of one fragment by hand. The lexer ends the
literal of the first two early as an error token: a stray `ff` after a
hole fails with `fragment_malformed` at 6, and a line of one space under a
closing line of two fails with `fragment_indent` at its start, 11, after
the fragment wrote the line break before it. A hole within the bounds of
the whole literal fails with `fragment_hole` at its `$`, and bounds that
run backwards or past the literal with `fragment_bounds`. Each must leave
out as it was. An out of thirteen bytes holds its header and the `ab[x]`
of `"ab${x}cd"`, so the fragment after the hole fails with
`fragment_full` at 7 and leaves those five bytes.

`fragments_room` starts at offset nine. A word, an escaped newline and
two more bytes fit exactly. Reporting overflow on an exact fit fails
`fits`. A stray `ff` after eight ordinary bytes must still be reported at
offset nine, with the original prefix intact. Checking the full flag
before the error fails `late`.

A ZX81 generator then draws 1,000 literals, ordinary, raw and multiline
in turn, from pieces with a spelling and a rendering: letters, a space,
text escapes, U+00E9 written out and as `\u{e9}`, e with U+0301, a lone
`$`, and one piece in eight each a hole, `${x}` or `${f {a}}`, or an
escape that text rejects, `\q` or `\x41`. A raw string renders every
spelling as written and never draws an escaped quote. A multiline literal
has one to three lines under a closing line of two spaces, each with up
to two more spaces, which it keeps, up to three pieces and LF or, one in
four, CRLF, and a line of spaces alone renders empty. The rendering must
equal the pieces', or fail with `fragment_escape` at the first rejected
escape and keep the rendering up to the last hole before it. A literal
without holes is one fragment and must read as text.lyr reads it, with the
same bytes or none.

Last, three long literals render in one pass and constant call depth:
2,000 holes in a row, a hole then 10,000 U+00E9 in one fragment, and a
hole then one fragment of 3,000 lines. On Apple silicon the program takes
0.42 s. Copies of fragments.lyr that stripped the closing indentation after
a hole, read a line of spaces before a hole as blank, kept the framing
line break, kept the text of a failed fragment, kept the closing quote,
wrote LF for CRLF, read a carriage return before a hole as a line break
or missed a hole between the bounds fail `title`, `spaced`, `title`,
`byte_escape`, `R220`, `crlf`, `carriage` and `hole`. The runner compares
the summary with [fragments.out](fragments.out):

```text
fragments: 23 cases, 5 alone, 1 full, 1000 drawn, 752 rendered and 248 rejected, 755 without holes as text.lyr reads them, 2000 holes, 10000 scalars and 3000 lines
```

## Origins

[origins.lyr](origins.lyr) asks lyren/syntax/origins.lyr for the piece at every
source byte of a fragment and for the origin of every byte of its text. Each of
its 17 cases was written from the literal rules of the
[source profile](../../../lyren/.x/spec/03-syntax.md) and
[chapter 14](../../../lyren/.x/spec/14-data.md#quotation-and-interpolation)
before the walk ran, as the pieces of one fragment in order. A piece is its
span and the bytes that it writes, so R225's `"a\u{41}"` is `0-1/0 1-2/1 2-8/1
8-9/0`: the quote, `a`, the escape and the closing quote. The program also
requires the text that syntax_fragment writes, and that nothing answers past
the pieces, neither the byte after the text nor the source at the stop or
before the start.

- R225, scalars of two, four and three bytes from U+00E9 written out,
  `\u{1F600}` and `\u{20AC}`, every simple escape, R214's raw `\n${x}`, whose
  six bytes each write themselves, and R216's empty string.
- Multiline strings: R215, whose closing indentation writes nothing on each
  line while the relative indentation writes itself, CRLF lines with a blank
  one, whose line breaks write two bytes each, a blank line of three spaces,
  R218's four quotes around `a"""b` and a raw multiline string.
- The four fragments of a rule title, where the text after a hole goes on with
  its line and its line break writes itself, the empty fragment between two
  holes, and both sides of a hole that holds a multiline string, whose own
  fragment the case reads one hole deep.

Eight fragments that the decoder refuses, with their bounds given by hand, must
give the reason and the offset of syntax_fragment to both queries: an escape
after a hole, `\x41` before one, a surrogate after one in a multiline string, a
stray `ff` and a line short of the closing indentation, which the lexer ends
early, a hole inside the bounds and bounds that run backwards or past the
literal.

Five byte literals ask syntax_byte_origin and syntax_byte_piece, where `\xHH`
writes one octet: R208's `\x00\x7f\xff`, R207's `\u{1f600}`, which writes four,
and `a\xFF\n` list their pieces and octets, which syntax_byte_contents must write
too, and `\xf` with one digit and `\q` fail at their backslash for both queries
while syntax_byte_contents gives no octets.

A ZX81 generator then draws 500 literals, ordinary, raw and multiline in turn,
from the pieces of the fragments program and four more, `\u{1F600}`,
`\u{3042}`, U+3042 written out and a surrogate escape, which text rejects, and
it checks every fragment against the decoder: the pieces follow one another
from its start to its stop, each piece written alone by contents_scan of
text.lyr gives the bytes that syntax_fragment wrote where the piece says, each
of those bytes and each source byte of the piece leads back to it, and a
fragment that fails gives the reason and the offset of the decoder. Last, the
last scalar of 10,000 U+00E9 after a hole and that of the last of 3,000 lines
answer in constant call depth, and the framing line break after it writes
nothing. On Apple silicon the program takes 0.05 s. Copies of origins.lyr that
kept the framing line break, counted three bytes of UTF-8 as four, kept the
closing indentation or hid a failure behind origin_beyond fail `R215`,
`scalars`, `R215` and `late_escape`, one that counted two octets for `\xHH`
fails `R208`, and one that read `\xHH` in text fails `byte_escape`. The runner
compares the summary with [origins.out](origins.out):

```text
origins: 17 cases, 8 refusals, 5 byte literals, 500 drawn literals with 4490 pieces and 135 refused fragments, 10000 scalars and 3000 lines
```

## Characters

[chars.lyr](chars.lyr) reads [character literals](../../../lyren/syntax/literals.md#characters)
in a process of its own, built from the whole library, [characters.files](../../../lyren/syntax/characters.files)
and the settling checks that [holes.lyr](holes.lyr) uses. Its 16 located trees were written
from the rules before the parser ran: R194's `'😀'`, literals as arguments, a product with
both quotes and the backslash escaped, patterns, holes, where `'}'` and `'{'` leave the
braces alone, R201's `'ab'` and `''`, which are complete trees, and `raw 'a'`, an
application, since raw makes only a string raw. Seven recover: a literal left open by LF,
by CRLF and by the end of input, one whose backslash takes the closing quote, a malformed
byte and U+202E, each split into error tokens, and an open literal in a hole of a multiline
string, which keeps `(missing close@23)`. Each complete tree lays out at a fixed point, and
three layouts keep the bytes of a literal, also in a hole, and space it in an arm.

33 readings of `syntax_char` hold the scalars of the code points, not of a run: U+1F600 in
four bytes and as `\u{1F600}` and `\u{01F600}`, two- and three-byte UTF-8, U+10FFFF both
ways, NUL as `\0` and `\u{0}`, each quote, the backslash, the dollar sign and the control
escapes, and U+D7FF and U+E000 around the surrogates. R195, `\x41`, `\q`, U+110000, seven
digits and empty braces are escapes that a char refuses at the backslash, R201 and a base
with a combining acute hold two scalars, and `''` none. Eight crafted spans, which no token
of the lexer has, check malformed bytes, an escape that would take the closing quote and
spans without quotes. Then an encoder of its own writes every 97th scalar outside the
surrogates both as UTF-8 and as `\u{H}`, 11,465 scalars, and each must read back as itself.
A lexer whose holes ignored single quotes fails `hole`, a decoder that took five bits from a
continuation byte fails R194, one that took the first of two scalars fails R201, and a lexer
that read a literal past its line feed fails `unclosed`. On Apple silicon it takes 0.02 s.
The runner compares the summary with [chars.out](chars.out):

```text
chars: 16 trees, 3 layouts at a fixed point, 33 readings, 8 crafted spans, 11465 scalars both ways
```
