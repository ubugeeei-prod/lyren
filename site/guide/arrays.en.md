# Index an array

Look up the number of days in a month. Two functions read the same array and both produce 28 in the recorded run. Work out which position each reads before deciding which function belongs in a calendar.

## Number the positions {#days}

Open [arrays.lyr](https://github.com/lyren-lang/lyren/blob/main/lyren/compiler/examples/next/arrays.lyr) and copy the table below `main`. Write a position above each number, starting with 0.

```lyren
let env.core.(
  array.(array),
  num.(u8, u32),
  option.(none, option, some),
)

let env.std.io.(println)

let days : array u8 12 := [31, 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31]
```

Read `array u8 12` as twelve elements of type `u8`. The length belongs to the type. Removing the last 31 while keeping the declaration would leave the literal one element short. The last position is 11, even though the length is 12.

January occupies position 0 and February occupies position 1. Check your numbering against the two consecutive entries of 31 in July and August. They belong at 6 and 7. This table always assigns February 28 days. It takes no year as input.

## Keep the requested position with a guard {#guard}

Copy the last function. Start with 1 and trace only the clause whose guard succeeds.

```lyren
let in_month : u32 -> option u8 :=
  | m when m < 12 -> some days[m]
  | _             -> none
```

The input `m` is unsigned, so it cannot be negative. The guard establishes the other half of the bound. In this clause `m` is at most 11. The read yields 28 and `some` wraps it, giving `some 28`.

Now try 12. The guard fails and the wildcard clause returns `none` without reading the array. Using `m ≤ 12` would admit the first position past the end. The [array rules](https://github.com/lyren-lang/lyren/blob/main/lyren/elaborate/arrays.md) also explain why a signed index needs evidence that it is at least zero.

## Change the position with a mask {#mask}

Insert the other lookup above the guarded one. Write 9 as 1001 in binary and line up the mask 0111 underneath.

```lyren
let in_some_month : u32 -> u8 :=
  | n -> days[n & 7]
```

Bitwise AND keeps only the low three bits. The result is 0001, so this call reads February. Every possible result of the mask lies between 0 and 7. That makes the read safe and also makes the last four positions unreachable.

Compare the guarded call on 9. It keeps position 9 and gives `some 31` for October. Both reads stay inside the table. Only one preserves the month you asked for.

## Separate the message from the return value {#program}

[Compare both lookups](/playground/?example=full/arrays). Put this entry point below the imports and above the table. Trace each lookup independently.

```lyren
let main :=
  | () ->
    println "${in_some_month 9}"
    match in_month 1 with
      | some n -> n
      | none   -> 0
```

Run `lyr run --interpret lyren/compiler/examples/next/arrays.lyr` from the repository root with the local toolchain ready. In the [transcript](https://github.com/lyren-lang/lyren/blob/main/lyren/compiler/examples/next/transcript.txt#L54-L57), `28` comes from logging the masked lookup on 9. The evaluator prints `value 28` because the guarded lookup on 1 gives `some 28` and the match extracts its number.

In your copy, change only `in_month 1` to `in_month 12`. The message stays 28 and the return value becomes 0. The match in `main` supplies that zero. No entry in the table contains it.

## Exercise — find a misleading test {#test}

Try 7 and 8 with both functions. Which input exposes the changed position if you compare only the day counts?

For 8, the mask gives 0. January and September have 31 and 30 days, so the answers differ. For 7 both lookups select August and give 31 days. Now compare every input from 0 through 7. For each input the mask leaves the position unchanged, so tests confined to the first eight months miss the problem.

## Exercise — repair an unchecked read {#bounds}

In [the rejected version](https://github.com/lyren-lang/lyren/blob/main/lyren/compiler/examples/next/reject/arrays.lyr), the only caller passes 1. Why does `lyr check lyren/compiler/examples/next/reject/arrays.lyr` still report [N30](https://github.com/lyren-lang/lyren/blob/main/lyren/compiler/examples/next/transcript.txt#L58-L62)?

The function promises a byte for every `u32` and reads `days[m]` directly. Nothing in its body excludes 12. Restore the guard, change the return type to `option u8` and return `none` outside the range. Update the caller to handle both cases as above. The diagnostic also suggests `/ fail bounds` for a different contract where a run-time check may fail. Choose the option when the caller should decide what a missing month means.
