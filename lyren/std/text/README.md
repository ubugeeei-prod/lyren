# Text

This package is `//std/text`. Its library `utf8` finds the longest valid
prefix of a region. Its library `text` borrows and slices checked text.
The [modules](#modules) below them work on every region of bytes and have
no target yet.

## Borrowed text

[text.lyr](text.lyr) implements text.from_utf8 and text.slice of
[43-operations.md](../../.x/spec/43-operations.md#storage-text-and-services)
over a region, after utf8.lyr. `from_utf8 region` returns `text_ok` with a
`text_view` of the whole region, or `utf8_error` with the offset where
`utf8_valid_prefix` stops, the first invalid sequence's leading byte.
`text_slice from to text` returns `text_sliced` with the byte range
[from, to) of the same region, or `boundary_error` with the first
offending index: `to` past the end, `from` after `to`, then either end
inside a scalar. Since the view holds checked text, a boundary is an end
of the text or a byte other than a continuation byte, and slicing never
rescans or copies. Cutting the two bytes `c3 a9` at byte one reports 1,
the operations_utf row, which the [std suite](../spec.lyr) checks with ten
adjacent cases. text.chars is the traversal `text_chars` in
[chars.lyr](../iter/chars.lyr), which yields the scalars of a
view as words without copying. text.graphemes is not provided.

## Modules

A module takes a text as `bytes` and an index as a count of bytes from its
start. What it answers with is a new text or an index, never a view.

| Module | Holds |
| --- | --- |
| [text.copy](copy.lyr) | New texts: `slice`, `take`, `drop`, `append`, `concat`, `join`, `replace`, `repeat`, `filled`. Parts of a region: `into`, `part_into`, `fill`. |
| [text.find](find.lyr) | The place of a part: `first`, `next`, `last`, `after`, `count`. The end of a run: `until`, `past`, `line_end`. |
| [text.split](split.lyr) | The parts of a text: `once`, `by`, `lines`, `fields`, `trim`, `trim_start`, `trim_end` |
| [text.list](list.lyr) | Lists of texts: `length`, `reversed` |
| [text.ascii](ascii.lyr) | The classes of `ctype.h`: `is`, `run`, `run_back`, `to_lower`, `to_upper` |
| [text.utf16](utf16.lyr) | The units of UTF-16: `encode`, `decode`, and `units` and `place_of` for an index into UTF-8 |

`find.after "let " text at` is the test for a prefix: `found` has the index
after it. `find.until " \t" text at` stops at the first byte that is one of
the listed ones, and `find.past " \t" text at` at the first that is none of
them. Both answer with the end of the text if there is no such byte.
`ascii.run ascii.name text at` ends the name that starts at an index.

`copy.into region text at` puts a text into a region and answers with the
index after it. A pipe carries the index from one part to the next.

```lyren
let env.std.num.digits

let env.std.text.copy

let assignment :=
  | (region : bytes) (value : u32) : u32 -> copy.into region "x = " 0
    |> digits.put_decimal region value
    |> copy.into region ";"
```

`split.by`, `split.lines` and `split.fields` copy every part. A program that
only looks for the parts keeps the text whole and goes from index to index
with `text.find`.
