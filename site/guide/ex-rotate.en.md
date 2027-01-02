# Rotate letters

Move each lowercase ASCII letter forward three places. After `z`, start again at `a`.

:::hint Will both letters in Zz move?
Only character codes from 97 through 122 reach the expression with `mod`.
:::

```lyren
let env.core.(
  arith.(mod),
  effect.(fail),
  failure.(oom),
  mem.(alloc, arena, mut, ref),
  num.(u32),
)

let env.std.(io.(print), text.builder, text.builder.(builder), text.utf8)

let main :=
  | () -> (
    let room   := arena 4294967295;
    let start  := builder.empty_in room;
    let result := utf8.fold (rotate 3) start "xyz! Zoo\n";
    print (builder.text (ref result))
  )

let rotate : u32 -> builder -> u32 -> builder / alloc, fail oom :=
  | shift before code -> (
    let out := mut before;
    builder.add_char (turn code shift) out;
    out
  )

let turn : u32 -> u32 -> u32 :=
  | code _     when code < 97  -> code
  | code shift when code < 123 -> 97 + mod (code - 97 + mod shift 26) 26
  | code _ -> code

```

:::play ex-rotate
Open in Playground
:::

## Run it {#section-1}

Run with `"xyz! Zoo\n"` in `main`. You get `abc! Zrr` and a newline. The punctuation, space and capital letter stay in place.

## Wrap at the end {#section-2}

`utf8.fold` passes one Unicode scalar at a time to `rotate`. The builder collects the results. Try adding `é` to the string. Its code is 233, so it passes through unchanged.

Subtracting 97 puts `x` at position 23. Adding 3 gives 26. The remainder after division by 26 is zero, so adding 97 takes you back to `a`.

Reduce the shift modulo 26 before adding it to the position. Try `rotate 4294967295` on `"az"`. This shift moves each letter 21 places, giving `vu`. Adding the full shift to the position of `z` would overflow a `u32`.

## Undo the rotation {#section-3}

Replace the string with `"abc! Zrr\n"` and change `rotate 3` to `rotate 23`. Predict the first three letters.

:::answer Check your answer
The result is `xyz! Zoo` and a newline. The two shifts add up to 26, one complete trip through the alphabet.
:::

## Sources {#section-4}

:::sources
[env.std.text.utf8](https://github.com/lyren-lang/lyren/blob/main/lyren/std/text.md#characters)
:::
