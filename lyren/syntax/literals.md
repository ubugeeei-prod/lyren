# Literal contents and fragments

Two files of the [syntax library](README.md) read the text of a string
literal from its token span. [text.lyr](text.lyr) reads the contents of a
literal without holes, and [fragments.lyr](fragments.lyr), after text.lyr,
the text between the holes of one. Neither needs more than
[arena.lyr](arena.lyr), so a unit that holds a tree image but no parser can
append them. [The literal tests](../../tests/compiler/syntax/literals.md)
check both.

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
let title :=
  | (id : str) (name : str) (law : str) -> """
    ${id}: ${name}
      law ${law}
    """

let main :=
  | () -> title "R220" "Holes" "A hole renders its value."
```

Here the four fragments read empty, `: `, LF with two spaces and `law `,
and empty again. The [reference evaluator](../interpret/) renders each
hole between them, so this run gives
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
- Each loop calls only itself and reads each byte once, so a fragment of
  10,000 U+00E9 or 3,000 lines decodes in constant call depth.

No consumer reads fragments yet: the
[next-dialect checker](../elaborate/) types each hole and checks the
escapes between the holes itself, so `"${1}\q"` is a literal error at
its backslash there too, and the
[reference evaluator](../interpret/) logs a string's source bytes.
