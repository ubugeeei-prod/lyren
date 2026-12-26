# Checking rendered HTML

[`std.doc.markup`](.config.lyr) exports [`lint_markup`](markup.lyr#L14)
for checking a complete generated page. It returns
`(0, 0)` on success or a rule number and zero-based UTF-8 byte offset.
[`markup_message`](markup.lyr#L22) gives the corresponding diagnostic.
Run `bash site/build.sh` from the repository root to run the
[native tests after rendering](../../../site/tools/ssg.lyr#L20).

## Why the checks hold

The following argument assumes valid UTF-8, sufficient arena space and
offsets that fit in a machine word. The [site test](../../../site/tests/markup.lyr#L12)
reads at most 131,072 bytes per page and fails on a larger file.

1. **Progress.** At entry to [`scan`](markup.lyr#L44), the cursor lies between
   zero and the page length `n` inclusive. Text consumes at least its first byte.
   A recognized tag, comment or declaration consumes its terminator.
   [`attributes`](markup.lyr#L170) consumes a nonempty name on every recursive
   step. [`raw_end`](markup.lyr#L155) skips at least two bytes per failed
   closing candidate. Missing terminators yield an error or leave an open
   element at EOF. Each return to the scanner strictly decreases `n - i`.
2. **Balance.** The stack initially holds no elements. [`opening`](markup.lyr#L91)
   pushes one frame except for void elements and self-closing foreign
   elements. [`closing`](markup.lyr#L73) can pop only a matching top frame.
   By induction the stack contains exactly the unmatched openings, in
   reverse order. Success requires an empty stack at EOF.
3. **IDs.** Each opening prepends one node. [`index`](markup.lyr#L276)
   reverses the selected nodes again, retaining every ID and label in
   source order. Hence [`duplicate`](markup.lyr#L352) can stop at the
   current offset after comparing every earlier ID. [`targets`](markup.lyr#L430)
   advances by one nonempty token per step and searches the complete index.
   Every accepted reference resolves uniquely, including forward references.
4. **Locations.** Offsets refer to the original buffer, including `n` for
   EOF and zero for missing page structure. [`location`](../../../site/tests/markup.lyr#L251)
   increments the one-based line at LF and counts non-continuation bytes
   since the last LF. Columns therefore count Unicode scalars. Semantic
   checks visit elements in reverse opening order.

## Evidence and limits

[`sequences`](../../../site/tests/markup.lyr#L98) enumerates all 341 words
of length zero through four over the opening and closing tags of `b` and
`i`. Its independent list contains exactly 11 balanced words, comprising
one empty word, two pairs, four concatenations and four nestings.
[`prefixes`](../../../site/tests/markup.lyr#L127) rejects all 62 proper
prefixes of a complete document and checks each reported offset against
the prefix length. [Fixtures](../../../site/tests/markup.lyr#L28) cover
every rule, including a Japanese column check.

These are bounded tests and a source-level argument. The checker expects
explicit closing tags and compares literal ID bytes. It omits HTML error
recovery, entity and URL decoding, computed CSS and browser focus behavior.
Accessible names use static text, labels and selected attributes. Browser
tests still need to exercise the rendered controls. The ID index uses a
linear search, so many distinct IDs can require quadratic comparisons.
