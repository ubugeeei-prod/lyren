# Text

This package is `//std/text`. Its library `utf8` finds the longest valid
prefix of a region. Its library `text` borrows and slices checked text.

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
