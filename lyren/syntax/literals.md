# Literal contents, fragments, origins and characters

Four files of the [syntax library](README.md) read the text of a literal from
its token span. [characters.lyr](characters.lyr) reads the scalar of a
[character literal](#characters) and the escapes of every text. After it,
[text.lyr](text.lyr) reads the contents of a string literal without holes,
[fragments.lyr](fragments.lyr), after both, the text between the holes of a string, and
[origins.lyr](origins.lyr), after fragments.lyr, the [piece of source](#origins) that
wrote each byte of that text. None needs more than [arena.lyr](arena.lyr),
[scalars.lyr](scalars/scalars.lyr) and [reorder.lyr](reorder.lyr), so a unit that holds
a tree image but no parser can append them.
[The literal tests](../../tests/compiler/syntax/literals.md) check all of them.

The rules of characters.lyr are in a [module of Lyren](scalars/characters.lyr), which
counts places in the bytes instead of offsets in the source. Name
[characters.files](characters.files) in a unit to take both.

## Contents

`syntax_contents b out start end` in [text.lyr](text.lyr) writes the
contents of the string token from `start` to `end` into `out`, after its
eight-byte header, and returns whether the literal has contents there.

- An ordinary string decodes `\\`, `\"`, `\'`, `\$`, `\n`, `\r`, `\t`,
  `\0` and `\u{H}` with one to six digits naming a scalar outside the
  surrogates, written as UTF-8.
- A multiline string loses its opening line break, the line break before
  its closing line and the closing line's indentation from each nonblank
  line. A blank line, which holds only spaces, tabs and carriage returns
  as the lexer reads it, becomes empty, and the other line endings, CRLF
  included, stay. So R215 reads `a`, LF, two spaces and `b`.
- A raw string keeps every byte between its quotes, so R214 reads
  `\n${x}`.
- A literal with a hole has no contents here, and neither has one with
  another escape, `\xHH` among them, which only a byte literal may hold.
- Every source byte must belong to valid UTF-8, raw strings and byte
  literals included, since a `str` borrows valid UTF-8 and the
  [data chapter](../.x/spec/14-data.md) validates the whole sequence
  before a text view. A stray `ff`, an overlong form, an encoded
  surrogate or a sequence cut short by the closing quote is malformed
  source and gives no contents, while an escape writes any octet.

A literal without contents leaves `out` empty, never the text before the
failure.

`syntax_byte_contents` reads the string after the name `bytes` the same
way and also takes `\xHH`, two hex digits, as one octet. A scalar escape
there is UTF-8 too, so R203 reads `ff`, R208 `00 7f ff` and R207 the four
bytes of U+1F600.

## Fragments

The holes of a literal split its text into fragments, which
[chapter 14](../.x/spec/14-data.md#quotation-and-interpolation) keeps in
order with their separators. A literal with k holes has k + 1 fragments,
some of them empty. The tree keeps each hole as a child of its string,
spanning `${` to just after its closing brace, so a fragment runs from
the start of the literal or the end of a hole to the start of the next
hole or the end of the literal. `syntax_fragment b out start end from
stop` in [fragments.lyr](fragments.lyr) appends the text of the fragment
from `from` to `stop` of the string token from `start` to `end` to `out`.

```lyren
let env.core.effect.(fail)
let env.core.failure.(oom)
let env.core.mem.(alloc)
let env.core.text.(str, string)

let title : str -> str -> str -> string / alloc, fail oom :=
  | id name law -> """
    ${id}: ${name}
      law ${law}
    """

let main :=
  | () -> title "R220" "Holes" "A hole renders its value."
```

Here the four fragments read empty, `: `, LF with two spaces and `law `,
and empty again. A literal with holes makes a new `string`, as chapter 14
says, so `title` gives one, and with `bytes` the checker refuses it. The
[reference evaluator](../interpret/) renders each hole between the
fragments, so this run gives
`"R220: Holes\n  law A hole renders its value."`, and the checker rejects
the unit if `title` takes `220` in place of its first text.

- A fragment decodes by the rules of the contents above. In a multiline
  string, every line that starts in the fragment loses the closing
  indentation, a blank line reads empty, interior line breaks stay and
  the framing ones go. A line that holds a hole is never blank, so it
  must start with the closing indentation, and the text after a hole goes
  on with its line, also after a hole that holds a multiline string.
- `out` keeps its write position in its first word and is flagged in its
  second once the text no longer fits, as for the contents, and the
  fragment goes after what `out` already holds. So a writer can render
  each hole into the same bounded buffer between two fragments, without
  an intermediate owned string.
- The result is `fragment_decoded` and `stop`, or the reason and the
  offset of the first failure, with `out` as it was: `fragment_malformed`
  at a byte outside valid UTF-8, `fragment_escape` at the backslash of an
  escape that text rejects, `fragment_indent` at the start of a line short
  of the closing indentation and `fragment_hole` at a `${` between the
  bounds. `fragment_full` at `from` says that `out` cannot hold the text
  and `fragment_bounds` at `from` that the bounds leave the literal. So
  `"${x}\q"` fails its second fragment with `fragment_escape` at 5, where
  text.lyr only says that the literal has no contents.
- A raw string has no holes, so its one fragment is the whole literal.
- The same scan checks contents and fragments. It validates each run of
  unchanged UTF-8 up to an escape, a failure or the line end. Between
  those points the input and output advance by the same number of bytes.
  The decoder copies the part that fits in words and then single bytes,
  updating the cursor once per run. Even after filling the buffer it
  keeps checking the source, so a later source error takes precedence.
  The scan and the copy each recur only into themselves. A fragment of
  10,000 U+00E9 or 3,000 lines still decodes in constant call depth.

The [reference evaluator](../interpret/) and the [generator](../generate/)
decode fragments. The [Lyren checker](../elaborate/) types each hole and
checks the escapes between the holes itself, so `"${1}\q"` is a literal
error at its backslash there too.

## Origins

[Chapter 14](../.x/spec/14-data.md#quotation-and-interpolation) retains source
spans through decoding, and R225 recovers the original tokens after it.
[origins.lyr](origins.lyr) says which piece of the source of a fragment wrote
a byte of its text, and which piece holds a byte of that source. A piece is a
scalar written as it is, an escape, or a line break that a multiline string
keeps, each of which writes its bytes, or source that writes nothing: the
opening quotes with `raw` before them or the line break after a run, the
closing indentation at the start of a line, the spaces of a blank line, the
framing line break and the closing quote or line. The pieces of a fragment
follow one another without a gap from its start to its stop.

`syntax_origin b start end from stop k` answers for byte `k` of the text of the
fragment and `syntax_piece b start end from stop p` for the source byte at `p`,
both with the bounds of `syntax_fragment`. Each gives a reason and a
`literal_piece`: the span from `at` to `next`, the offset `first` in the text of
the first byte that the piece writes and the `count` of those bytes.

| Reason | Piece |
| --- | --- |
| `fragment_decoded` | the piece that holds the byte or the place |
| `origin_beyond` | none does: the empty piece at `stop`, with the length of the text as `first` |
| a reason of `syntax_fragment` | the fragment fails: the empty piece where it fails |

So R225's `"a\u{41}"` writes `aA`, and its byte 1 comes from the escape from 2
to 8, which writes one byte from offset 1 on. Each source byte of the escape
leads back to that piece, and the quote at 0 is a piece that writes nothing. In
R215's multiline string, which reads `a`, LF, two spaces and `b`, the two spaces
before `a` write nothing as the closing indentation, the line feed after `a`
writes byte 1, and the two spaces after the indentation of the next line write
bytes 2 and 3.

`syntax_byte_origin b start end k` and `syntax_byte_piece b start end p` answer
the same for the byte literal from `start` to `end`, the string after the name
`bytes`, as `syntax_byte_contents` reads it. A byte literal has no holes, so the
whole literal is its one fragment, and `\xHH` is a piece that writes one octet.
So the octet 2 of R208's `bytes "\x00\x7f\xff"` comes from its `\xff`, and the
`\u{1f600}` of R207 writes four.

- Offsets in the text count from the first byte of the fragment. A literal
  without holes has one fragment, so there they are offsets of its contents.
- Each query walks the whole fragment by the rules of the decoder, one step
  per piece, and recurs only into itself, so a fragment of 10,000 U+00E9 or of
  3,000 lines answers in constant call depth. A fragment that fails anywhere
  has no pieces, as it has no text, and gives the reason and offset of
  `syntax_fragment`, also for a place before the failure.
- An answer allocates nothing. A sum with a payload of several words would
  take an arena record for each answer, which an S0 program keeps until it
  ends, so the piece is a wrapper of four words and the reason a number.

The [editor's hover](../lsp/README.md#sources-in-lyren) asks
`syntax_piece`, or `syntax_byte_piece` in a byte literal, for the piece under
the cursor and shows an escape with the scalar or octet that it writes and, in
a literal without holes, the bytes of the contents that it takes, over the
range of the escape alone.

## Characters

A character literal is one token from a single quote to the next one on its
line that no backslash escapes, and a leaf of its own in the tree, spelled as
written. It has no holes, so `'$'` is a dollar sign, and in a hole a single
quote opens such a literal, so the brace of `'}'` closes no hole. The lexer
does not count the scalars between the quotes: `'ab'` and `''` are complete
tokens, which only the decoder refuses. A line break or the end of input before
the closing quote leaves the literal open, one error token up to there, and a
byte outside valid UTF-8 or a character that reorders text splits it into
error tokens, as for an ordinary string. Both keep the declaration on the next
line.

`syntax_char b start end` in [characters.lyr](characters.lyr) reads the token from `start`
to `end` and gives a `char_reading` with a number. A char holds one Unicode
scalar, [chapter 14](../.x/spec/14-data.md#text-representations) says, written
as it is or with an escape of an ordinary string:

| Reading | Number | Example |
| --- | --- | --- |
| `char_scalar` | the scalar | `'😀'` and `'\u{1F600}'` give 128512, `'\''` 39 |
| `char_escape` | the backslash | R195's `'\u{d800}'`, `'\x41'`, which only a byte literal holds, `'\q'` |
| `char_several` | the second scalar | R201's `'ab'`, and `e` before a combining acute, one grapheme of two scalars |
| `char_empty` | the closing quote | `''` |
| `char_malformed` | the byte | a byte outside valid UTF-8, which only a span that no token has holds |
| `char_unquoted` | `start` | a span that two quotes do not frame |

`syntax_escape b i` reads the escape whose backslash is at `i`, one of the eight simple
ones or `\u{H}`, and gives the offset behind it with its scalar, or two zeros. The
contents, origins and checks of a string ask it too, so they all take the same escapes.

The first scalar that fails decides, so in `'a\q'` the decoder stops at the
second scalar before it reads the escape. The checker gives the literal the type
`char` and refuses one without a scalar, see [characters](../elaborate/characters.md).
The [editor's hover](../lsp/README.md#sources-in-lyren) shows the
scalar of a `char_scalar` reading and nothing for the others.
