# Passes of the formatters

The [formatter guide](README.md) gives the rules. This page tells how the
alignment finds the columns of both dialects, and what `lyren fmt --next` costs.

## One pass for both dialects

[lines.lyr](lines.lyr) reads the layout as text and describes each line.
[table.lyr](table.lyr) finds the words that stand in columns,
[labels.lyr](labels.lyr) the labels and [align.lyr](align.lyr) the operators, and
the pass only adds spaces before an operator, between words and before labels. S0
has strings on one line, which the pass reads itself. In the next dialect only the
lexer knows where a string ends, so [next.lyr](next.lyr) puts a byte 255 before
and after each one. UTF-8 never holds that byte. The pass takes all that stands
between two of them for one word, never changes it, and does not write the marks.
A string that goes on over more lines ends the list of its first line. Each token
of a declaration that did not parse stands between two marks as well, with the
spaces before it, so the declaration keeps its bytes. A byte 254 at the end of a
line says that a step or an element starts on the next one, since a
[block](../syntax/README.md#blocks) leaves out the signs that would show it.

## Time and size

On Apple silicon the packaged filter took 0.095 s for
[lexer.lyr](../syntax/lexer.lyr), 22,657 bytes, and 0.23 s for it joined with
expressions.lyr and numerals.lyr into 58,533 bytes, whose 59,726-byte layout
formats to itself. Without the width pass these took 0.081 s and 0.20 s, and the
layout kept 9 lines over 88 columns instead of none. Its trimmed unit is about
156,000 of the 1,310,719 bytes that the [wide
compiler](../bootstrap/c0/core/README.md#units-with-more-tokens) reads, since
the trim drops the spaces that separate no two tokens. The alignment pass, the
modules of `std` that it imports and the third reading of the layout that it
needs are 56,000 of them. With it lexer.lyr, now 24,606 bytes, takes 0.059 s of
processor time instead of 0.040 s, and 60,005 bytes of local bindings 0.18 s
instead of 0.11 s. Measured as each
landed, the width pass took 7,204 bytes, the record rule 2,250, the local groups
1,049, the step budget 1,009, wide columns in the layout 350, the clause inputs
1,829, the groups inside patterns 771 and the lines that open a multiline string
1,130, which also took lexer.lyr and expressions.lyr, 43,304 bytes, from 0.185 s
to 0.19 s. Omitting 3,000 groups from 1,000 declarations in 28 KB took 0.30 s
instead of 0.24 s, the second parse included, and a source without such a group
costs no second parse. Moving multiline strings took 420 bytes and no token, as
the change also reused the lexer's line ends and byte search and compared new and
raw as packed words. Its second read and write took lexer.lyr and
expressions.lyr, 43,207 bytes, from 0.21 s to 0.26 s, and 2,800 strings in
61,633 bytes take 0.17 s. The unit binds about 44,500 of 327,678 tokens, its
process prefix included. The syntax library, which every next-dialect filter
starts with, takes most of them, so a change there changes this count too.
Measure it as the bound unit's tokens, `trim` output plus the 68 of the process
prefix, before adding to any of these sources.
