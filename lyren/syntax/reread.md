# Reading a changed source again

[reread.lyr](reread.lyr) parses a source with the tree of its text before an edit at hand.
A declaration that the edit leaves alone keeps its nodes, and the parser reads the
others. The tree is the one of a reading from scratch, node for node.

`lyr reparse OLD NEW` shows which is which. Here NEW gives `⊖` the associativity `right`:

```text
$ lyr reparse grammar_left.lyr grammar_right.lyr
grammar_right.lyr:6  kept  ⊖
grammar_right.lyr:8  kept  ⊗
grammar_right.lyr:10  kept  less
grammar_right.lyr:13  kept  joined
grammar_right.lyr:16  read  rest
grammar_right.lyr:19  kept  number
grammar_right.lyr:22  kept  main
6 of 7 declarations kept
```

Only `rest := | () -> 9 ⊖ 4 ⊖ 2` can have another tree now. These are the units of
[left](../../tests/elaboration/rules/syntax/grammar_left.lyr) and
[right](../../tests/elaboration/rules/syntax/grammar_right.lyr).

## What keeps its tree

The edit goes from the first byte that differs to the last one, so a source with two
edits is read again between them. A declaration outside of it keeps its nodes if

1. **it has the same tokens.** A quote or a parenthesis in the edit can take in text far
   behind it, and an edit can make a glyph an operator. The next token has to be a `let`
   or the end of the source in both.
2. **its operators have the same grammar.** Each group of operators in the declaration
   has the same associativity and the same order to the other groups there and to the
   operators of the language. A group that the declaration does not use may change.
3. **it had no error.** What the parser made up to go on is not kept. If the unit broke a
   [rule of operators](../elaborate/notation.md#what-the-errors-say), no declaration with
   one of its own operators is.
4. **the line that it starts on is outside of the edit too**, since a string in it may
   depend on its column.

The tokens of the new source are all made anew, since [blocks](README.md#blocks) and
[operators](fixity.lyr) need to see the whole unit.

## Checks

The filter `lsp_parse` answers request `R`, see
[rereading.lyr](../elaborate/rereading.lyr). It reads each new source from scratch as well
and compares every node, so `lyr reparse` exits with 1 if a tree ever differs.
[rereads.lyr](../../tests/compiler/syntax/rereads.lyr) does the same for 600 drawn edits
and the way back from each.

No other command has a tree from before: each parse is a process of its own, and it takes
about a millisecond for 20 KB.

### Finding an edit

The prefix and suffix walks compare complete four-byte words within the
shorter text, excluding the prefix from the suffix budget. A differing
word leaves at most three equal bytes in the direction of the walk.
[Request R](../elaborate/rereading.lyr) also reads the old source through
the counted frame reader and copies the new one a word at a time for the
independent parse. Both operations finish with individual bytes.

On an M2 Max, compare the optimized parse filter at `5639efdf80` with
these changes. Take [fit](../../.x/bench/syntax_limits.md) without padding,
then repeat with the old source padded to 524,286 bytes. Insert one LF
at the start of the line containing the middle byte. Send R, the old
length in four little-endian bytes, the old bytes and the new bytes.
Compare the entire reply including the final `+`.

Over 25 alternating pairs following two warm-up pairs, the median paired
elapsed change including startup was −0.8% without padding and −3.3% at
the byte limit. Retired instructions fell 1.4% and 4.5%. The same edit
on `std/num/f64_bytes.lyr` took 2.2% less time and on
`examples/editor/tests.lyr` took 0.2% more. Median peak footprint was
unchanged. These results cover R, which also parses from scratch.
