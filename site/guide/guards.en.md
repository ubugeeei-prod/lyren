# Ordered guards

Read one byte and decide whether it is an ASCII digit. The order of the guards lets you test one boundary at a time.

:::hint Which branch handles empty input?
The end of the stream is 4294967295. Look for the branch that handles it before comparing byte values.
:::

```lyren
let main :=
  | () -> (
    let _ := write (classify (read 0));
                 // ^?
    write 10
  )

let classify :=
  | (b : u32) : u32 -> match b with
    | 4294967295          -> 45
    | _ when b < 48       -> 63
    | _ when b < 58       -> 68
    | _                   -> 63

```

:::play guards
Open in Playground
:::

## Run it {#section-1}

Set standard input to `7`. Expect `D` followed by a line break.

## Trace the first match {#section-2}

The character `7` is byte 55. It skips the first two arms, satisfies `55 < 58` and produces 68, the code for D. At that point the earlier guard has already ruled out everything below 48.

When input ends, `read 0` returns 4294967295. This sentinel lies outside the byte range. The first arm maps it to a hyphen. Never send the sentinel directly to `write`.

## Try a change {#section-3}

Try `/`, `0`, `9` and `:` separately. Now swap the two guarded lines and try `/` again.

:::answer Check your answer
The original answers are `?`, `D`, `D` and `?`. The slash has value 47, so the swapped test `47 < 58` accepts it too early. Restore the lower bound first.
:::

## Sources {#section-4}

:::sources
[S0 · Guards](https://github.com/ubugeeei-prod/lyren/blob/main/lyren/.x/spec/s0/README.md#guarded-literals-in-revision-6) ·
[S0 · I/O](https://github.com/ubugeeei-prod/lyren/blob/main/lyren/.x/spec/s0/README.md#evaluation)
:::
