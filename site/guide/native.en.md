# Borrowed slices

Use the full dialect on your machine to read a two-byte length. A single guard tells the checker exactly which positions are safe to read.

## A two-byte header {#section-1}

The caller lends part of an array. The type `ref (slice u8)` lets the function read that view. Its result `option u16` distinguishes a valid length of zero from a header that is too short to decode.

```lyren
let env.core.(
  array.(slice),
  mem.(ref),
  num.(u8, u16),
  option.(none, option, some),
)

let length : ref (slice u8) -> option u16 :=
 // ^?
  | xs when 2 ≤ slice.len xs -> some ((u16 xs[0] << 8) | u16 xs[1])
  | _                        -> none
```

For the bytes `[1, 44, 7, 9]`, the first two positions are available. Shift 1 left eight places and combine it with 44 to get 300. That is the length declared by the header. This function says nothing about whether 300 bytes of payload actually follow.

## Move the start of the view {#offset}

Find the two calls to `told` in [frames.lyr](https://github.com/lyren-lang/lyren/blob/main/lyren/compiler/examples/next/frames.lyr). The range `packet[0..4]` includes position 0 and stops just before 4. The second call lends `packet[0..1]`. The array still holds four bytes, but the view contains only the first byte, 1. The guard fails, `length` returns `none` and `told` chooses the short-packet message.

Predict the result for `packet[2..4]`. The [slice rules](https://github.com/lyren-lang/lyren/blob/main/lyren/elaborate/slices.md) give a length of `4 - 2`. Inside the function, `xs[0]` now names `packet[2]` and `xs[1]` names `packet[3]`. The result is `some 1801` because 7 times 256 plus 9 is 1801. Using `xs[2]` to reach the 7 would count the offset twice and go past the view.

## Detect a reversed header {#byte-order}

In the [decoder](#section-1), widen the first byte to `u16` before shifting. This gives its eight bits room to occupy the high half of the result. The second byte occupies the low half. The two sets of bits do not overlap, so the bitwise OR gives the same number as addition here.

If you see 11265 where you expected 300, divide by 256. The quotient is 44 and the remainder is 1. The decoder treated 44 as the high byte. To isolate this mistake, compare `[0, 1]` and `[1, 0]`. They should give 1 and 256 respectively. A test with `[1, 1]` gives 257 in either order and hides the mistake.

## Locate the failed proof {#section-2}

After booting the toolchain, run these commands at the repository root. The first file calls the function twice, once with four bytes and once with only the first byte. The second file is deliberately invalid.

```sh
lyr=$(cat .work/boot-path)
"$lyr" run lyren/compiler/examples/next/frames.lyr
"$lyr" check lyren/compiler/examples/next/reject/frames.lyr
```

The second version weakens the guard to `1 ≤ slice.len xs`. A one-byte slice makes the guard true, but has no index 1. N30 points at the second read. With the stronger guard the compiler can omit both individual bounds checks. The browser’s S0 dialect still checks accesses at run time.

## Build the smallest counterexample {#counterexample}

Try an empty slice, `[1]` and `[1, 0]` on paper. The function needs indices 0 and 1. With no bytes neither is available. With one byte only index 0 is available. With two bytes the function can finally return 256.

The one-byte slice alone exposes the weaker guard. Even that guard rejects the empty slice, which makes empty input a poor test for this particular mistake.

## Exercise — validate the payload {#payload}

Both `[0, 2, 7, 9]` and `[0, 3, 7, 9]` have readable headers and two payload bytes. Only the first has enough bytes to satisfy its declared length.

First establish that the header fits. Then subtract two from the total length and compare the remainder with the declaration. This order avoids unsigned underflow on short input.

## Decide where the next frame begins {#remainder}

Try `[0, 1, 7, 0, 0]` in the [payload exercise](#payload). The declaration is 1 and there are three bytes after the header. Compare `u32 n` with `slice.len xs - 2` to keep both counts in the wider type. Requiring equality would reject this input. That is appropriate if the buffer must contain exactly one frame.

For a stream, accept a declaration at most as large as the remainder. Consume two header bytes and one payload byte, leaving `[0, 0]` at offset 3. This second header gives `some 0`. Advance by two even for an empty payload. Advancing only by the payload length would keep reading that same header forever.

## Workshop — audit a calendar lookup {#calendar-audit}

A booking form needs to display the number of days in the selected month. The [calendar example](https://github.com/lyren-lang/lyren/blob/main/lyren/compiler/examples/next/arrays.lyr) has two functions that read the same table. January has index 0, February has index 1 and the table covers a non-leap year. Count from the start of the table and write down what to expect for October. The value at index 9 is 31.

Yet the [transcript](https://github.com/lyren-lang/lyren/blob/main/lyren/compiler/examples/next/transcript.txt) shows `28`, `value 28` and `[0]` after `arrays.lyr`. The first 28 comes from logging `in_some_month 9`. The next is the value that `main` extracts from the `some 28` returned by `in_month 1`. The final zero records the exit status. How did two different month indices yield the same value?

## List the months a mask can reach {#calendar-mask}

The index in `in_some_month` is `n & 7`. Line up 9 and 7 in binary as `1001` and `0111`. Keeping only the bits set in both leaves `0001`, so this call reads February too. For any `u32`, only the low three bits survive. The index lies between 0 and 7 inclusive.

Every one of those positions is readable in an `array u8 12`. The cost is that September through December are unreachable. This mask is useful for cycling through eight slots. A booking form needs to preserve the selected month.

## Separate the table bounds from the available choices {#calendar-window}

The function `in_month` keeps the original index when `m < 12` holds. With 9 it gives `some 31` and with 12 it gives `none`. In the [example without the guard](https://github.com/lyren-lang/lyren/blob/main/lyren/compiler/examples/next/reject/arrays.lyr), the only call is `in_month 1`. The definition still gets N30 at `days[m]` because the argument type also admits values of 12 and above.

Now sketch a form that offers only October through December. Give a function borrowing `days[9..12]` the zero-based position of the choice on screen. Its upper bound is the length of the view, 3. Reusing the condition from the full table would admit a fourth choice that the form never offered.

## Exercise — pick a month that exposes the wrong lookup {#calendar-probe}

Suppose the program accidentally uses the position on screen as an index from the start of the year. Which of the three months can expose the mistake through the displayed day count alone?

Pick November. Position 1 in the view maps to index 10 in the table, giving 30 days. Looking up index 1 directly in the table gives February's 28. At the ends, October and January both have 31 days, as do December and March. Tests of only the first and last choices would miss the mistake.

## Zero-cost abstraction and type-aware optimization {#cost}

A hand-written parser needs one decision about short input, two loads, a shift and a bitwise OR. Does using a safe slice add a bounds check to each load? This gives us a specific cost to look for.

The type tells us that each element occupies one byte. The guard establishes that the length is at least two on this branch. Both index zero and index one are therefore in range. The two per-load checks disappear. The original branch remains because the parser needs to distinguish short input.

For another example, use [a compile-time table](https://github.com/lyren-lang/lyren/blob/main/lyren/compiler/examples/next/tables.lyr). With `comptime`, the four Gray codes survive as the values 0, 1, 3 and 2. The build pays for computing the table.

## Check a finite model {#model}

Consider a buffer that holds three bytes. Its state is the number of bytes present, initially zero. Receive one byte if there is room. Consume two if the guard permits it. The safety property says that every consumption has two bytes available.

The [model checker used on the homepage](https://github.com/lyren-lang/lyren/blob/main/site/core/header_model.lyr) records occupancies zero through three in bits zero through three. Bit four records a short read. Try every enabled action from each known state until no new bit appears. This finite model fixes both the capacity and the operations.

With a threshold of two, we discover states zero, one, two and three. Consumption takes two back to zero and three back to one. The final mask is 15. Change the threshold to one and a single arrival followed by a read violates the property. Bit four adds 16, giving 31. [Switch the guard on the homepage](/#idea) to compare the two results computed at build time.

Exercise: can a threshold of three cause a short read? No. The mask is still 15. Yet if the sender stops after two bytes, the receiver can wait forever. The property we checked says nothing about progress.

## Try a whole batch at a time {#batches}

Open [Header model](/playground/?example=full/header_model) in the Playground.
Each call to `check` gives the capacity, the bytes that must arrive together
and the minimum number of bytes before a read. A read still consumes two.
The first three calls reproduce the homepage masks.

| Call | Mask | Waiting | Stuck |
| --- | --- | --- | --- |
| `check 3 1 1` | 31 | 0 | 0 |
| `check 3 1 2` | 15 | 0 | 0 |
| `check 3 1 3` | 15 | 4 | 0 |
| `check 3 2 3` | 5 | 4 | 4 |
| `check 4 3 2` | 31 | 0 | 0 |

Each column is a set of occupancies. A value of 4 means bit 2 alone is
set. In `waiting`, a complete header is present but the guard prevents a
read. In `stuck`, neither action is possible. For `3 1 3`, another byte
can arrive when two are present. For `3 2 3`, two more bytes would take
the occupancy to four. The next batch cannot fit and the read cannot start.

Only `mask` includes the short-read flag. The flag is the bit just above
the capacity. With capacity four it has value 32, so 31 in the last row
means all five occupancies are reachable without a short read. Follow
`0 → 3 → 1 → 4 → 2` to see why a read can make another arrival possible.

Change the fourth call to `check 3 2 2`. The mask stays 5 and both other
columns become zero. Try batch sizes from 1 to the capacity. A `u32` has
room for occupancies 0 through 30 and one flag.

## Prove a fact for every chunk size {#theorem}

Some questions need no new run for a different capacity. In [bounds.lyr](https://github.com/lyren-lang/lyren/blob/main/lyren/compiler/examples/dependent/bounds.lyr), `in_chunk` takes evidence for `i < stop` and `stop ≤ size` and derives `i < size`. The example instantiates the theorem at 1, 3 and 5. Its proof works for arbitrary natural numbers.

This proves an index bound. Arrival order and overall parser correctness remain separate questions. The homepage computes its masks in S0. The editable model and the slice example run in the full dialect. The theorem goes to the dependent checker.

## Sources {#section-3}

:::sources
[frames.lyr](https://github.com/lyren-lang/lyren/blob/main/lyren/compiler/examples/next/frames.lyr) ·
[N30](https://github.com/lyren-lang/lyren/blob/main/lyren/compiler/examples/next/reject/frames.lyr) ·
[Transcript](https://github.com/lyren-lang/lyren/blob/main/lyren/compiler/examples/next/transcript.txt) ·
[Full dialect](https://github.com/lyren-lang/lyren/blob/main/lyren/build/commands.md)
:::
