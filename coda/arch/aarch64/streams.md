# Stream cursors on AArch64

[Machine code](README.md#memory-and-streams) · [Emitter](streams.lyr)

Each buffer keeps a cursor and an end. Read the two slots independently
with `ldur` and advance just the cursor with `stur`. Consecutive byte
operations now store and load the same eight bytes at the same address.
The old loop wrote the unchanged end and loaded the pair again.

The four slots have byte offsets −32, −24, −16 and −8 from x28. The
signed nine-bit immediate holds the bottom six bits of the slot number
followed by three zero bits. A refill still replaces both input slots,
and EOF clears both. A write that fills the buffer still publishes the
cursor before calling the flush routine. Keep the end comparison even
when the buffer occupies a whole page. It needs no assumption about the
alignment of the mapping.

## Checks

The [processor model](../../../tests/compiler/coda/machine/memory.lyr)
decodes the signed offset and checks alignment before the access.
[Suite 64](../../../tests/compiler/coda/machine/README.md#programs)
feeds the program seven bytes at a time and accepts five at a time.
In the two [cursor mutations](../../../tests/compiler/coda/machine/wrong_programs.txt)
the mirror loses its output. Reading the cursor as the end discards each
refill. Omitting the store keeps overwriting the first byte.

## Parse filter

On an M2 Max, use the same optimized `lsp_parse` graph for both
`aarch64_macos` emitters at `4bf93d59ed`, changing only the cursor code.
The graph used the parse sources through #9678, lowered with the packed
#9344 tools and `wide all`. Send an I request (one byte, then the
source), and compare the complete output and exit status each time.

Median paired change over 31 alternating pairs after two warm-up pairs,
including startup and capturing the output. The first three cases use
the [syntax limit generator](../../../.x/bench/syntax_limits.md).

| Source | Time before → after (ms) | Time | Cycles | Retired instructions |
| --- | ---: | ---: | ---: | ---: |
| under | 26.41 → 23.29 | −11.9% | −13.5% | +0.7% |
| fit | 26.32 → 23.39 | −11.5% | −13.6% | +0.7% |
| fit padded to 524,287 bytes | 29.60 → 24.92 | −15.7% | −17.8% | +0.9% |
| lyren/std/num/f64_bytes.lyr | 7.63 → 7.23 | −4.7% | −7.8% | +0.5% |
| lyren/std/text.lyr | 7.62 → 7.41 | −2.6% | −7.9% | +0.6% |
| lyren/syntax/lexer.lyr | 6.16 → 5.94 | −3.2% | −8.1% | +0.5% |

Median peak footprint was unchanged. Each byte routine adds one
instruction. A separate echo loop over 1 MiB took 2.9% less time but
retired 6.3% more instructions. Around 16 KiB its elapsed changes
ranged from −0.5% to +0.9%. These measurements cover emitted programs
on this machine. They do not measure the time to build the emitter.

## Four charged writes of one word

The parse filter writes a word low byte first. After register assignment,
one group has four five-instruction sequences. Each extracts a byte,
subtracts a charge from x27, branches to exhaustion on borrow, moves the
byte into x15 and calls output. [Word output](word_output.lyr) checks
every instruction and both branch targets in each sequence. It searches
only the body of one completed block, before the terminator and the
literal pool. The charges must be positive and their sum must fit in one
unshifted immediate. Threaded modules keep the ordinary calls.

Only the first extraction moves. A jump there enters the
[cursor checks](cursors.lyr) appended behind the body. Fallthrough
from the original body skips the addition. If four bytes would reach
or pass the buffer end, or the budget would run out, the original
extraction and all four charged writes run in order. That includes the
flush on the last byte of a full buffer. A failed subtraction changes
only x17, so exhaustion can still expose a prefix of one to three bytes.

Otherwise, one possibly unaligned 32-bit store writes the little-endian
word inside the private buffer. The first three extractions must use
the same temporary, distinct from the source. Replay the third and
fourth extractions and the final move into x15 to reproduce their live
results. Resume after the fourth call. Each eligible group adds 72 bytes.

[Suite 64](../../../tests/compiler/coda/machine/programs.txt) writes
`ABCD`, spends exactly the remaining four units at an unaligned cursor
before a fifth charge, and exhausts halfway through the word. The two
[mutations](../../../tests/compiler/coda/machine/wrong_programs.txt)
omit the aggregate debit or charge only one unit. Both expose excess
output. The memory bounds mutation names the trap in access.lyr so
it still edits that comparison when another B.HS is emitted earlier.

Using the parse graph and protocol above, compare emitters at
`f584f1de98` (including the cursor change) with and without word
output. Each run checked the full result and status. The object grew
from 544,054 to 544,414 bytes for five groups. Median peak footprint
did not change in any case. Over 31 alternating pairs on the M2 Max
after two warm-up pairs, the median paired changes were as follows.

| Source | Time before → after (ms) | Time | Cycles | Retired instructions |
| --- | ---: | ---: | ---: | ---: |
| under | 23.77 → 22.99 | −2.6% | −4.0% | −4.8% |
| fit | 23.84 → 23.12 | −3.5% | −4.1% | −4.8% |
| fit padded to 524,287 bytes | 25.31 → 24.21 | −4.2% | −5.4% | −5.7% |
| lyren/std/num/f64_bytes.lyr | 7.49 → 7.34 | −1.9% | −2.2% | −3.3% |
| lyren/std/text.lyr | 7.52 → 7.48 | −0.4% | −2.0% | −3.5% |
| lyren/syntax/lexer.lyr | 6.05 → 5.99 | −0.6% | −1.7% | −3.4% |
