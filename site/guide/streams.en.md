# A stream of bytes

Transform a whole input one byte at a time. Keep a counter and let the next call take over the work.

:::hint What happens at each dot?
Byte 46 means a dot and 35 means #. Predict the output by replacing only the dots in the input.
:::

```lyren
let main :=
  | () -> scan 0
       // ^?

let scan :=
  | (count : u32) : u32 -> (
    let b := read 0;
    match b with
      | 4294967295 -> count
      | _ -> (
        let _ := write (pulse b);
        scan (count + 1)
      )
  )

let pulse :=
  | (b : u32) : u32 -> match b with
    | 46 -> 35
    | _  -> b

```

:::play streams
Open in Playground
:::

## Run it {#section-1}

Enter `A..B.` followed by a line break. Expect `A##B#` followed by a line break.

## What survives a recursive call? {#section-2}

Each call reads exactly once. A full stop, byte 46, becomes a hash, byte 35. Every other byte passes through. The input's own line break passes through too.

At end of input the function returns the count. In the other branch `scan (count + 1)` is the last operation. S0 can release this call's frame before entering the next one. Returning `1 + scan count` would leave an addition waiting in every frame.

## Try a change {#section-3}

Supply `A..B.` with a line break. Add a clause that converts an uppercase B to a lowercase b. Which part of the program should change?

:::answer Check your answer
Put `| 66 -> 98` before the wildcard in `pulse`. You get `A##b#`. The scan loop and its end-of-input handling stay the same.
:::

## Trace a recursive call on paper {#trace}

Try `A.` without a newline. The first call, `scan 0`, reads 65 and writes `A` unchanged. Then `scan 1` reads 46 and writes 35, the byte for `#`. Finally `scan 2` reaches EOF and returns 2.

The output is `A#`. The 2 counts processed bytes and stays out of the output. Starting with empty input returns 0 on the first call without writing anything.

## Count reads for a Japanese character {#utf8}

Enter `あ.`. UTF-8 encodes `あ` as three bytes, 227, 129 and 130. None equals 46, so they pass through in order. Only the final dot changes. The screen shows `あ#`.

Without a trailing newline there are four reads of data and one final read for EOF. Reversing every byte to reverse the characters would break that three-byte sequence.

## Sources {#section-4}

:::sources
[S0 · Nested calls](https://github.com/ubugeeei-prod/lyren/blob/main/lyren/.x/spec/s0/README.md#nested-calls) ·
[Uppercase](https://github.com/ubugeeei-prod/lyren/blob/main/lyren/playground/examples/uppercase.lyr)
:::
