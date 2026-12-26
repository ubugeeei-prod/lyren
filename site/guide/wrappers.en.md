# Distinct types

A pitch and a volume can both be 65. Give them distinct types so passing a volume to a pitch function becomes a compiler error.

:::hint Can you swap the two 65s?
Try replacing `play note` with `play loud`. The type names let the compiler catch a mix-up between equal numbers.
:::

```lyren
let pitch := new u32

let volume := new u32

let main :=
  | () -> (
    let note := pitch 65;
     // ^?
    let loud := volume 65;
    let _    := play note;
    let _    := level loud;
    write 10
  )

let play :=
  | (pitch n : pitch) : u32 -> write n

let level :=
  | (volume n : volume) : u32 -> match n with
    | _ when n < 64 -> write 45
    | _             -> write 43

```

:::play wrappers
Open in Playground
:::

## Run it {#section-1}

Leave standard input empty. Expect `A+` followed by a line break.

## Introduce and remove a wrapper {#section-2}

The declaration `let pitch := new u32` introduces a distinct type. The expression `pitch 65` constructs a value. The pattern `pitch n` binds the number inside it to `n`.

The two functions use their numbers differently. `play` writes its byte as a letter. `level` writes a sign based on a threshold. The compiler can check the distinction even when the numbers are equal.

## Try a change {#section-3}

Pass `loud` to `play` and check the program. Then undo that edit and lower only the volume to 63.

:::answer Check your answer
The wrong wrapper triggers E11. With the original call and volume 63 the result is `A-`. A wrapper separates roles. It still admits any `u32`, including numbers too large for a byte.
:::

## Test the threshold in the output {#boundary}

Keep `note` at 65 and change only `loud` to 63, 64 and 65 in turn. Expect `A-`, `A+` and `A+`. The guard `n < 64` excludes 64 itself, so the sign changes between 63 and 64.

Now hold the volume at 64 and try `pitch 66`. Only the first character changes to `B`. You can identify which value controls each character.

## What does the type guarantee? {#limits}

The expression `pitch 256` keeps pitch and volume distinct. It still reaches `write 256` inside `play` and traps. A wrapper around `u32` separates roles while preserving the underlying range.

For external data, check `n < 256` before constructing a pitch and decide what to return on failure. [Partial input](/learn/packets/) shows how to give failure its own result.

## Sources {#section-4}

:::sources
[S0 · Types](https://github.com/ubugeeei-prod/lyren/blob/main/lyren/.x/spec/s0/README.md) ·
[Typed identifiers](https://github.com/ubugeeei-prod/lyren/blob/main/lyren/playground/examples/identifiers.lyr)
:::
