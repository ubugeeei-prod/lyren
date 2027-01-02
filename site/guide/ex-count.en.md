# Count lines

Count each line that ends with a line feed (LF), including empty lines.

:::hint Look between the colors
There are two consecutive line feeds after `red`. How many times does the arm for 10 run there?
:::

```lyren
let env.core.(
  bool.(bool, false, true),
  mem.(ref),
  num.(u8),
  text.(str),
)

let env.std.(io.(println), slice)

let main :=
  | () -> (
    let input := str.bytes "red\n\nblue\n";
    println "${slice.count line_feed input}"
  )

let line_feed : ref u8 -> bool :=
  | 10 -> true
  | _  -> false

```

:::play ex-count
Open in Playground
:::

## Run it {#section-1}

Run the program with `"red\n\nblue\n"`. Each `\n` stands for one line feed. The output is `3` followed by a newline.

## Count the matching bytes {#section-2}

`str.bytes` gives a view of the UTF-8 bytes. The function `line_feed` returns `true` only for byte 10. `slice.count` counts the bytes that pass this test. Try twelve copies of `\n`. The interpolation in `println` writes the count as two digits, `12`.

## Leave the last line open {#section-3}

Remove only the final `\n` from the string. Then replace the string with `""`. What does each run print?

:::answer Check your answer
The first run prints `2` and a newline. Both LFs after `red` still count. The empty string has no bytes to test, so the second run prints `0` and a newline.
:::

## Sources {#section-4}

:::sources
[env.std.slice](https://github.com/lyren-lang/lyren/blob/main/lyren/std/slice.md)
:::
