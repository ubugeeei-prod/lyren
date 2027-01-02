# Token tests

One program of the [syntax tests](README.md) checks the token table of
[lexer.lyr](../../../lyren/syntax/lexer.lyr).

## Packed trivia

`tokens_spaces` in [tokens.lyr](tokens.lyr) reuses one arena. Four spaces
can be skipped together, including before a comment. A final slash in a
shorter input must stay a single token, and three final spaces end at the
sentinel. A word load may include old bytes beyond it. The punctuation
tests also present one word with two different input lengths ([#4949](https://github.com/lyren-lang/lyren/issues/4949)).

## Cases

[tokens.lyr](tokens.lyr) and the tables of [token_cases.lyr](token_cases.lyr)
list the token table, each kind with its byte span, for 195 sources written from the
[source profile](../../../lyren/.x/spec/03-syntax.md). Malformed UTF-8
gives one error token per byte: a lone `ff` between two names, as in
`syntax_invalid` of [the source profile](README.md#scenarios-of-the-source-profile),
a sequence cut short by the end, an overlong form and a surrogate.
U+202E between two letters is one error token, so no name contains it,
and a combining acute stays in its name. `→` and `->` are the same token.

The cases for decimal digits cover two, three and four bytes, a digit at
the start, a digit after an ASCII numeral and a superscript. The
[table test](composed.lyr) compares the non-ASCII digits with the category
and identifier properties of [Unicode](../../../lyren/bootstrap/text/unicode/).

The rest read holes in strings. `"a${"b${1}"}"` from `syntax_nested` and
`"x=${1 + 2}"` are one string each. Braces nest in a hole, `\$` keeps
`${` as text, and a brace outside a hole is text. A hole left open, a
line comment in a hole, a line break in a hole and an embedded string
that consumes the closing brace each make the literal one error token.
Two literals with holes in one application stay two tokens.

## Multiline and raw strings

Fourteen read multiline strings and `""`. The bytes of R215, R217 and
R218 from [their cases](../../../lyren/.x/tests/syntax/literals/quotes.lyr) are one string each, the last
with the interior run of `syntax_quotes`. So are a longer run and a run
followed by a letter inside, a short blank line, a closing run before
`)`, tabs as indentation and CRLF line breaks. A nonblank line with less
indentation than the closing line, `syntax_indent`, or with a tab where
the closing line has spaces makes the literal one error token. An
unclosed literal is one error token up to the end of input, including a
declaration after it, and a run of three on one line is one error token.
After two matching spaces, a tab before CRLF in place of the third space
still leaves a blank line in `blank_tail`. A letter behind that tab in
`tab_tail` makes the prefix compulsory. A short run of two quotes can
stand just before a hole, the same two opening bytes in raw text or a
malformed byte that splits the token.
A blank behind the opening run is no line break, so in `open_blank` that
run and the one that would close it stay an error token each. The run that
closes such a run before a line break opens nothing either: in `inline_line`,
`inline_crlf` and `inline_raw` the next line keeps its tokens, where the lexer
that opened every run before a line break made it part of one error token up to
the end of input. Alone on its line, a run closes one of its width that only a
blank kept from opening, so the next line keeps its tokens in `open_blank_line`
and, after a tab and CRLF, in `open_blank_raw`. A run with fewer quotes alone on its
line is text of what that run would have opened, so in `open_blank_wide` the line of
three quotes under four and a blank opens nothing, the four below still close the
four above, and `g` keeps its token, where the lexer before opened a string at the
three that took the rest of the input. Runs pair by width and from the
start of their line, so in `inline_widths` a run of three after one of four
still opens a string, and in `inline_pair` the run after a pair does. A run in a
hole pairs with none outside it, so `inline_hole` keeps its string token.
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
around it. `\${` stays text. A hole open at the end of its line leaves the
literal one string token to its closing line, so `let g := 2` after it
lexes as before. A raw multiline string reads `${` as text. The last two
cases hide the closing brace of such a hole behind a line comment, before
LF and before CRLF, and the hole stays open at the break in the same way.
The lexer that failed a hole at its comment ended the literal there.
Three more read names in holes: `raw` before a quote in a hole makes a
raw string, whose backslash then escapes nothing and whose `${` is text,
while `braw "x"` is a name and an ordinary string. Six more check where
that name ends. In `αraw` and `𪜀９raw` the suffix belongs to the name,
and in `2raw` to a malformed number. A space or `@` before `raw` lets it
open a raw string. An open hole leaves the next declaration intact.
In `hole_divide`, spaces, tabs and a single slash leave the quoted brace
inside the hole. In `hole_signs`, `//` right after `+` hides the closing
brace and quote up to CRLF. The next line still begins with `let`.

## Characters and names

Six cases check where the lexer resumes after lowercase ASCII. The second,
third or fourth byte can start another kind of name character, including a
digit after \`let\` or a combining mark. A malformed fourth byte instead makes
its own error token. Short names stop at spaces and at the end of input.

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

Five cover unified Han names. U+2A700 starts a name and U+30000 followed by
U+33479 is one name. U+2B81E in a gap and U+3347A past the last assigned letter
each form one error token, as does the compatibility ideograph U+2F800.
[composed.lyr](composed.lyr) checks every position in planes two and three
against the pinned Unicode tables. It also checks the start and continuation
properties from U+0080 through U+02FF. U+00B7 is the only scalar in that range
that can continue a name without starting one.

## Numbers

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

## Malformed UTF-8

Six read malformed UTF-8 in literals. A stray `ff` in text, in a raw
string, in a hole and in a multiline string ends an error token right
after it, so no string token holds a byte that no `str` may hold, and
the literal reads on to its end, which one more error token reaches, so
`"a<ff>b"` is `error 0 3, error 3 5`. `e2 82` cut short by the closing
quote leaves `82` an error token of its own. U+00E9 and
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
diagnoses like any other byte outside UTF-8. In `// c<ff>d` the byte is
one error token and the comment reads on, so `d` stays in it, as it would
without the byte. `é` and U+1F600 stay in a comment.
`e2 82` cut short by the end and the overlong `c0 80` in a `///` comment
are an error token per byte, and the CRLF after them is trivia again. A
quote after the error stays in the comment too. In a hole the literal's
error token ends right after the malformed byte, as after any other in a
hole, and the rest of the literal is one more. The main lexer kept each
of these bytes in its comment and fails `comment_malformed`, and the one
that lexed the rest of the line as code after the byte read `d` as a
name and the quote as an open string.

Four more split literals at such bytes, after the cases of line comments
in holes. The rest of a multiline string after the byte stays in the
literal, so its closing line closes it and `let g := 2` after it lexes
as without the byte, also when the byte sits in a string in a hole. Two
bytes in one string make three error tokens, and a byte that ends an
open string leaves no empty token. The lexer before the split lexed the
rest of each literal as code, whose closing run then swallowed the
declaration. A lexer that kept the kind of the last piece fails
`text_malformed`, and one that added an empty last piece fails
`open_malformed`.

## Long and edited sources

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

## Random sources

Last, [tokens_random.lyr](tokens_random.lyr) draws 2,000 sources of 1 to 63
bytes from bytes that open and close literals, holes, comments, numbers and
UTF-8 sequences, with the raw prefix, `e` and `-`, the single quotes of
character literals, U+202E, a combining acute, a byte order mark and `ff`
among them. A fixed ZX81 generator draws them, so
every run lexes the same sources. The oracle is the shape of the table, not a
second lexer: each token starts where the last one ended or after spaces,
tabs, line breaks, line comments or a leading byte order mark, every token but
the end spans at least one byte, and the end token closes the table at the
source length. Every string token, every character literal and every comment
between two tokens must be well-formed UTF-8, checked by the table of
well-formed sequences in the Unicode standard rather than the lexer's
arithmetic; since the draw picks single bytes, most multibyte sequences arrive
cut. A character literal must also start and end with a single quote, so a
lexer whose literal stopped before its closing quote fails the oracle, which
the draws before the quotes joined the alphabet let pass. None may reach a limit. The
main lexer, which left malformed bytes in comments, fails the comment check. Only an
error token may stand where a comment has not ended, before LF or CR, and the comment
reads on after it, so the lexer that went on as code there fails the oracle too. A
lexer that took `$` for trivia fails the oracle too, and so would one that
looped on an empty token or overran the source. The well-formedness check
found that an escape took the byte after a backslash unchecked, so `"\<ff>"`
stayed a string. The loop writes its messages only when a check fails, because
every string literal allocates when it is evaluated and 775 rounds of three
messages used up the native arena.

Nine more hold characters that reorder text, which the source profile keeps out of
every source. One stands in a comment, a string, a raw string, a multiline string, the
string in a hole and behind a backslash, and ends an error token there as a malformed
byte does. `reordering_each` has all twelve in one string, `reordering_beside` the
characters next to them, which stay text, and `reordering_escaped` the escape. The
lexer without the rule read each string as one token.

The last two read on in a comment past what no source may hold. Three quotes after
U+202E in a comment open no multiline string, so `let g := 2` on the next line
keeps its tokens, where the lexer that went on as code after the character made
the rest of the input one error token. In a hole a comment with `ff` hides the rest
of its line, so the hole is open at the line break and the literal's last error
token ends there, where that lexer closed the hole at the brace and read the name
after the literal as code.

The packed comment cases put CR, LF, a malformed byte and U+202E at
successive offsets in the four-byte read. A control case ends exactly
at the word boundary. Another keeps an embedded NUL inside the comment
and checks the first token after CRLF.

The packed string cases place a closing quote, escape, interpolation
and malformed byte at each successive lane after a complete word.
In raw text a backslash and an open interpolation marker stay literal.
A quote still ends the string before the next name.

Six more place a point, exponent, name suffix or end of input
at and between four-digit boundaries. In a hexadecimal fraction
either case of A through F stays a digit. After P the exponent
uses decimal digits. A name suffix stays in the error token.

## Readers of the name and number scanner

The token suite uses the source header in [arena.lyr](../../../lyren/syntax/arena.lyr).
The CLI, Playground and [case runner](../document/shards.lyr) also compile
[names.lyr](../../../lyren/syntax/names.lyr), but their source starts at byte
zero. [links.lyr](../../../lyren/cli/links.lyr) supplies that base, length
and byte access. The rules in [scalars.lyr](../../../lyren/syntax/scalars/scalars.lyr)
take places in the bytes. Only names.lyr and reorder.lyr add the base, so a new
function there must resolve in both layouts.

After editing the scanner, run this from the root in Bash on Apple
silicon with a working local boot. It compiles the current sources using
the installed CLI file list. If the [driver inputs](../../../.x/workspace.lyr)
have changed since that boot, rebuild first to refresh the list.

```bash
(
set -eo pipefail
boot=$(dirname "$(cat .work/boot-path)")
work=$(mktemp -d .work/lexer.XXXXXXXX)
mkdir "$work/lowered"
check_reader() {
  local name=$1 compiler=$2
  shift 2
  bash .x/join.sh --tools "$boot/workspace-tools" --lowered "$work/lowered" \
    "$@" > "$work/$name.lyr"
  "$compiler" < "$work/$name.lyr" > "$work/$name.b0" ||
    {
      echo "See $work/$name.lyr" >&2
      head -c 80 "$work/$name.b0" >&2
      return 1
    }
}
awk '$1 != "full" && !/[.]s0$/' "$boot/unit_files/lyr" > "$work/cli.files"
check_reader cli "$boot/bind" "$work/cli.files"
check_reader playground "$boot/bind" lyren/playground/unit.files
check_reader imports "$boot/bind" lyren/playground/imports.files
check_reader cases "$boot/bind" lyren/build/native/records.lyr lyren/.x/runner/unit.files
check_reader editor "$boot/workspace-tools/c0_wide" lyren/lsp/syntax.files
check_reader parser "$boot/workspace-tools/c0_wide" lyren/elaborate/parse.files
)
```

Success is silent. On a refusal, inspect the named source and its
`.b0` output under `.work/lexer.*`. For an unknown name, check the
definitions available in the failing unit before rerunning the
[boot](../../../.agents/skills/lyren-workspace/SKILL.md). Run the token
suite separately to check spans and recovery.

## Replay

The program needs no layout or tree printer, so it is built from the
parser, the output buffer and [checks.lyr](checks.lyr) alone. One byte on
standard input selects a half: `c` runs the cases, the edit and the
random draws in 0.35 s, and `s` the three long literals in 0.62 s. In one
process they took 0.98 s of the native fuel of about 1.1 s, which left
the lexer little room to grow before the program trapped silently. Any
other byte fails. The runner compares the summary lines of the halves
with [tokens.out](tokens.out):

```text
tokens: 195 cases, 1 edit, 2000 random
tokens: 8000 holes and 15000 lines in one literal, 10000 unclosed
```
