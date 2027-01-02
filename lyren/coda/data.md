# Static texts in Coda modules

[data.lyr](data.lyr) keeps one record for each different text: its length and its
bytes, aligned to 4. It writes them as the F0 [start data](../../coda/graph/data.md) of
the module.

## Finding a record

Between the declaration and Wire traversals, the 8,192 words of the
[DFS table](frame_graph.lyr) index the records by a
[hash of the decoded bytes](../syntax/arena.lyr). The first traversal
clears its rows on return. The second clears them on entry. Each probe
advances one slot farther than the last, comparing lengths and bytes
at occupied slots. After 32 probes, scan the pool. Slots stay occupied
throughout lowering, so the same string always reaches the same record,
even if the index fills up. A new record always goes at the end.

## Where the records stand

Library and World modes prefix the records with the initial bump cursor at
address `0`. The bump heap starts behind them.

Program mode has no bump heap. The records start at `4160`, behind the error
buffer, and stand in front of the request header and the frames. The addresses
of those go into the first function already. So [`fr_count_texts`](frame_scan.lyr)
adds up the records of all literals before that, also of those that nothing
reaches. It goes through the node records and not down the tree, so a new place
for a literal, as the default of a field, needs no line there. A walk that misses
one would let its text take the room that the escapes of another literal leave,
and the verdict would depend on that one.

In Library mode the same count tells whether the frames have to stand behind the
texts.

## Constants that are known

A loan of a constant with an array in it reads the start data if each byte is known before the
program runs (I15). [sure_bytes.lyr](sure_bytes.lyr) finds that out from the source:

- numerals of integers and floats, `true` and `false`
- the name of another such constant
- `+`, `-`, `*`, `&`, `|` and `^` on integers up to 64 bits, which wrap at the width of the type
- arrays, records and products of these in any nesting, and defaults of fields that are left out

[tables.lyr](tables.lyr) puts the bytes there as the layout of the type has them, with zeros
between the fields. A loan gives the address of an array, and each scalar of a record as it
is. So no loop asks whether somebody has filled a place, and nothing in it writes: the
passes can read the pointer and the length of a vec in front of it.

Any other constant still gets a [place](constants.lyr) that the first loan fills: one with a
call, a text or a sum, a default that reads an earlier field, a type with a destructor, a
packed layout, or an alignment above 8. A shader has no start data, so there all of them do.

## Tables of a library

The bump heap of a library starts behind its texts, so more data there would leave less
of the heap. Its [tables](tables.lyr) have a second segment instead, behind the
[places](constants.lyr) of the other constants. The scan adds up their room before the
frames get their address. The first loan of a table puts its bytes at the end of the pool,
where they wait for the end of the module. A table that nothing lends takes room in memory
but none in the file. If texts and tables together could overflow the pool, a table gets a
place that a run fills.

## Bytes without a length

Only a `string` needs its length in front of its bytes. The value of a `str` has the length
beside it, and so has the call that prints a text. In Program mode their bytes stand between the
records without one, and `data_intern_bytes` puts as few of them there as it can:

- They can lie inside of any text, or start in the last one and go on behind it. The search
  goes over the last 8,192 bytes, and the index finds texts that stand farther away.
- The place of the text before is tried first. So `"0"`, `"00"` and `"0000"` in the arms of a
  `match` all start at one address, and the program only chooses a length. For that they may
  add up to eight bytes to the end, although they stand somewhere else already.
- The memory of a program starts with zeros, so those at the end are not in the file.

## Text patterns

A [pattern with holes](../.x/spec/14-data.md#text-patterns) reaches the filter as a chain
of splits, one for each literal between two holes. [text_rt.lyr](text_rt.lyr) lowers each
to a call that answers where the literal stands: at the start, at the end, or at its first
place. A first place is searched for with the border table of the literal, which lies in
the start data, so no byte of the subject is read twice. The pieces are two words each and
copy nothing.

## Texts that a program joins

In Program mode a text with holes comes from the request heap, as a box does, see
[joined_texts.lyr](joined_texts.lyr). A `string` moves and never copies, so it has one owner,
and the [drops](drops.lyr) give its block back: at the end of a scope, on a failure that
leaves it, where a new text takes its place, and behind the text of a hole such as `${n}`.

A literal is a `string` too and lies in the start data in front of that heap. The drop
compares the address with both ends of the heap and lets a literal stand. A program that
joins no text keeps no such drops. In a program that is [built apart](split/README.md)
each object keeps them, since it may hold texts that another object joins.

- [text_parts.lyr](text_parts.lyr) knows all parts of a text before it asks for the room, so
  each byte is written once. A text in a hole, as in `"[${"${a}:${b}"}]"`, adds its parts to
  those of the outer one, and the digits of a number of at most 64 bits go to
  [their place](text_digits.lyr) as well, as do the one to four bytes of a
  [character](text_letters.lyr). A local that names a text for one later text only
  [moves there](text_locals.lyr). Both need that nothing but reads runs in between, so a
  refused room is the only thing that can come later. In a program with an arena each text
  keeps its own request, as the arena counts them.
- The lengths add up in 64 bits, since a `str` can be a view of octets that are longer than
  any text.
- A `ref string`, a `str` and the octets of `str.bytes` count as loans of the text. A call
  in tail position that gets one is an ordinary call if the text ends in this function.
  In a program that names `str.from_utf8` a `str` is a loan as well, as its octets can
  lie in an array of the frame.
- A constant without a place, as `"a ${u32 1}"` with a name, is a new text at each use, so
  each use ends its own. The text of a constant with a place stays.
- A text has at most 2^27 - 4 bytes, as the greatest block of the heap holds it. A longer
  one, a full heap and a full [provider](providers.md#a-request) are the failure `oom`,
  which a program can catch. `rt_text_ask` answers 0 for each. The digits of a float, a
  rational or a number of more than 64 bits in a hole have a block of their own until the
  text is complete, and no room for them is
  the same `oom`. A heap without room for a text from the host, for the digits that
  `debug` prints or in code without a place for the failure still ends the program with
  `Not completed: the text space is full` and status 3.
  `lyr build --generator MIB` takes the generator, whose texts can be longer.
- [Interpolation](strings.lyr) reserves one pair of words per hole before evaluating
  the holes from left to right. Each pair gives the address and length of the bytes.
  The length sum starts with the literal parts. Before another group of 62 holes
  the filter caps the sum at 2^26, already too large for the allocator. Even 62
  more parts of that size keep the sum below 2^32. The final allocation checks
  the last group. [Suite 75](../../tests/compiler/coda/next/entry_refusals.lyr)
  checks both a 4 MiB result and a request that would wrap to zero.
- [128-bit holes](long_decimal.lyr) share a decimal formatter. A numeral
  without a width can be as small as -2^127 or as large as 2^128 - 1.
  Each step divides the high word by ten, then carries the remainder
  through the two 32-bit halves of the low word. Count the digits first
  so that one block holds exactly the text, including any minus sign.
  [The two paths](../../tests/compiler/coda/next/long_programs.txt) of
  `joined_decimal` check that the digits go back even if a later hole fails.
- [Floating holes](float_text.lyr) share 2,352 bytes per function for three
  scaled integers and keep 25 bytes per hole until the string is built.
  A function with a hole of an `f128` has 34,800 bytes for them and 44 for
  that hole.
  [Scaling](float_scale.lyr) writes the value and its rounding boundaries
  in base ten. [Selection](float_cut.lyr) retains the shortest prefix
  whose truncation or successor falls in the interval.
  [Layout](float_layout.lyr) places the point or exponent.
  [Exact decimal literals](exact_holes.lyr) supply static bytes directly.
- A text that starts with the last use of another one, as `"${made}, ${n}"`, takes the
  block of `made` if the lengths of both ask for a block of the same size. Otherwise the
  bytes move to a block of at least twice the size, and that of `made` goes back. So a loop
  that adds to a text copies each byte a constant number of times.
  [text_growth.lyr](text_growth.lyr) asks for this only if the frame owns `made` and no
  other use of the name can run before or behind this one, except `str.len` of its view
  and a hole that copies its bytes before. This holds for a function that waits, for a
  text that a closure took, if the closure ends with its call, and for a future of a
  `join` or `race` that has the last use. That future takes the text along. A literal with
  bytes in front of the first hole gets a new block. The longer text pays its provider as
  any other does. A refusal leaves `made` with its owner, whose end drops it.
- `made := "${made}, ${n}"` for a `mut` place does the same with the block of the place, see
  [place_growth.lyr](place_growth.lyr). The checker lets no loan of the old text live on
  behind the write. A later hole whose text may be a part of the old one gives the new
  text a block of its own.

A library and World mode keep joined texts in the bump heap.
