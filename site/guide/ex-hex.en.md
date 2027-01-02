# Print hex digits

Print two hexadecimal digits for every input byte. Even a line break becomes visible.

:::hint Why two digits for a newline?
A line feed has value 10. Divide by 16 and keep both the quotient and the remainder, even when one is zero.
:::

```lyren
let env.core.(
  arith.(div, mod),
  effect.(fail, log),
  failure.(oom),
  mem.(alloc, ref),
  num.(u8),
  text.(str),
)

let env.std.(encoding.hex, io.(print, println), slice)

let main :=
  | () -> (
    let input := str.bytes "Ok\n";
    slice.each (emit hex.upper) input;
    println ""
  )

let emit : hex.letters -> ref u8 -> () / log, alloc, fail oom :=
  | style b -> (
    print "${hex.digit style (div b 16)}";
    print "${hex.digit style (mod b 16)}"
  )

```

:::play ex-hex
Open in Playground
:::

## Run it {#section-1}

Keep the `\n` in `"Ok\n"`. The output is `4F6B0A` followed by one newline. The final `0A` represents the input newline. The call to `println ""` in `main` ends the output line.

## Split a byte into two digits {#section-2}

The byte for `O` is 79. Dividing by 16 gives 4 with 15 left over. `div` gives the quotient and `mod` gives the remainder. With `hex.upper`, the two calls to `hex.digit` turn 4 and 15 into `4` and `F`.

## Switch to lowercase {#section-3}

Change `hex.upper` to `hex.lower`. Run again with the same input, then remove just the input newline.

:::answer Check your answer
You get `4f6b0a` with the input newline and `4f6b` without it. Both outputs end with a newline. Only digits with values 10 through 15 change case.
:::

## Sources {#section-4}

:::sources
[env.std.encoding.hex](https://github.com/lyren-lang/lyren/blob/main/lyren/std/encoding.md#hexadecimal-digits)
:::
