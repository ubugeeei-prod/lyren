# Values that wait for their readers

[Coda graphs](README.md#optimize-a-module)

The lowerers keep the order of a block. A block that first loads sixteen numbers and then adds
them up needs sixteen registers in that order, and a few if each load stands in front of its
addition. `near_x64` and `near_a64` find the other order
([lifetimes.lyr](lifetimes.lyr)) and write it ([reordered.lyr](reordered.lyr)). They come last
in the lists for these processors, since everything before them may change how many values
there are. The first one counts with 13 registers for words and 14 for floats, and the second
one with 25 and 20.

## The order

- What acts keeps its order: stores, calls, output, charges, and also divisions and checks.
- Everything else comes as late as possible. An instruction brings along what it reads and
  what is not there yet. The operand that needs more registers comes first, as in the
  numbering of Sethi and Ullman.
- At the end come the values that only the next blocks read, in their old order. So a comparison
  that the switch reads stays right in front of it.

An instruction never goes up past one that acts. Going down is invisible for what only
computes a word. A load can trap, and it can read what a store changes. So in front of
everything that acts, all loads that stood there come first. It still goes past divisions and
checks: if one of both traps, the program does, and nobody saw anything in between.

## When it pays

[lifetimes.lyr](lifetimes.lyr) goes through a block in both orders and counts the values that
wait. Literals do not count. One that other blocks read as well counts through the whole
block. The new order is taken only if fewer values are beyond the registers at its worst place,
so a block that fits stays as it is, and a second run finds nothing.

The first block starts with zero reads outstanding for every value.
Other passes use the same space. In
[reader_counts](../../tests/compiler/coda/graph/modules/reader_counts.coda),
`gather` records a bound in `checked`. Those bytes must never count as
reads in `sum`. The ten sums and the address fit in the thirteen word
registers of `near_x64`, so it keeps the order with or without `gather`.
After each pressure estimate the operand walk resets every count it used.

Blocks with more than 512 instructions stay as they are, and so do modules with threads. Some
instructions need their neighbor, as the lowerer makes one of both: the upper half of a product,
a comparison that gives the carry of a sum, and vectors that share a register of 256 bits. A
block with any of these keeps its order.

## Measurements

The four loops of [#10956](https://github.com/lyren-lang/lyren/issues/10956) had 84 references
to the frame on x86-64 and have none now. On an Apple M2 Max, which has more registers, the same
program takes 4.03 billion instructions in place of 4.40, and as many cycles as before. Of the
40 programs in [.x/bench/coverage](../../.x/bench/coverage/README.md), ten change on x86-64 and
have 7,741 references in place of 7,820. None has more.

[crowded_sums.coda](../../tests/compiler/coda/graph/modules/crowded_sums.coda) has a block that
changes, one with a division, and three that have to stay: with a store and with output behind
the loads, and with a carry.
