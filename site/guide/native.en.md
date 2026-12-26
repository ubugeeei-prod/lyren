# Borrowed slices

Use the full dialect on your machine to read a two-byte length. A single guard tells the checker exactly which positions are safe to read.

## A two-byte header {#section-1}

The caller lends part of an array. The type `ref (slice u8)` lets the function read that view. Its result `option u16` distinguishes a valid length of zero from a header that is too short to decode.

```lyren
let length : ref (slice u8) -> option u16 :=
 // ^?
  | xs when 2 ≤ slice.len xs -> some ((u16 xs[0] << 8) | u16 xs[1])
  | _                        -> none
```

For the bytes `[1, 44, 7, 9]`, the first two positions are available. Shift 1 left eight places and combine it with 44 to get 300. That is the length declared by the header. This function says nothing about whether 300 bytes of payload actually follow.

## Locate the failed proof {#section-2}

After booting the toolchain, run these commands at the repository root. The first file calls the function twice, once with four bytes and once with only the first byte. The second file is deliberately invalid.

```sh
lyr=$(cat .work/boot-path)
"$lyr" exec lyren/compiler/examples/next/frames.lyr
"$lyr" check lyren/compiler/examples/next/reject/frames.lyr
```

The second version weakens the guard to `1 ≤ slice.len xs`. A one-byte slice makes the guard true, but has no index 1. N30 points at the second read. With the stronger guard the compiler can omit both individual bounds checks. The browser’s S0 dialect still checks accesses at run time.

## Build the smallest counterexample {#counterexample}

Try an empty slice, `[1]` and `[1, 0]` on paper. The function needs indices 0 and 1. With no bytes neither is available. With one byte only index 0 is available. With two bytes the function can finally return 256.

The one-byte slice alone exposes the weaker guard. Even that guard rejects the empty slice, which makes empty input a poor test for this particular mistake.

## Exercise — validate the payload {#payload}

Both `[0, 2, 7, 9]` and `[0, 3, 7, 9]` have readable headers and two payload bytes. Only the first has enough bytes to satisfy its declared length.

First establish that the header fits. Then subtract two from the total length and compare the remainder with the declaration. This order avoids unsigned underflow on short input.

## Sources {#section-3}

:::sources
[frames.lyr](https://github.com/ubugeeei-prod/lyren/blob/main/lyren/compiler/examples/next/frames.lyr) ·
[N30](https://github.com/ubugeeei-prod/lyren/blob/main/lyren/compiler/examples/next/reject/frames.lyr) ·
[Transcript](https://github.com/ubugeeei-prod/lyren/blob/main/lyren/compiler/examples/next/transcript.txt) ·
[Full dialect](https://github.com/ubugeeei-prod/lyren/blob/main/lyren/build/next.md)
:::
