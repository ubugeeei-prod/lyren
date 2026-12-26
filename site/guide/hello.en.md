# A single byte

Make the S0 compiler write the letter L. The two numbers in this program have very different jobs.

:::hint What if you change 76 to 77?
M follows L in ASCII. Change just the first number, then run the code. Does the line break stay?
:::

```lyren
let main :=
  | () -> (
    let _ := write 76;
          // ^?
    write 10
  )

```

:::play hello
Open in Playground
:::

## Run it {#section-1}

Leave standard input empty. Expect `L` followed by a line break.

## Return values and output {#section-2}

The `()` on the left is the unit input of `main`. The arrow leads to a sequence. Its first step writes one byte. In ASCII, 76 stands for the capital letter L.

`write` also returns the byte it wrote. The pattern `_` discards that result, and the semicolon advances to the next step. Byte 10 starts a new line. The runtime discards the final result of `main`.

## Try a change {#section-3}

Replace `write 76` with just `76`. Predict what will stay on the screen. Then make the program print `Ly` on one line.

:::answer Check your answer
Only the line break survives. Restore `write 76` and insert `let _ := write 121;` before the last expression. The lowercase y has byte value 121.
:::

## Find three values on the screen {#first-run}

Open the example in Playground and run it unchanged. Find the `L` in the output, the `76` in the source and the `10` returned by the final expression. That third value never appears as a printed number.

`write 76` sends one byte. To display the number `76`, send the characters `7` and `6` in order. Replace the first binding with `let _ := write 55;` and insert `let _ := write 54;` immediately after it. Keep the final newline and run again.

## Find the output limit {#byte-limit}

Temporarily replace the last expression with `write 256`. The value fits in an S0 `u32`, but one output byte can only hold 0 through 255. The expression has the right type and still traps at runtime. Restore `write 10` and check that the program finishes again.

In [Functions and cases](/learn/functions/), a function chooses which byte to send.

## Sources {#section-4}

:::sources
[S0 · Evaluation](https://github.com/ubugeeei-prod/lyren/blob/main/lyren/.x/spec/s0/README.md#evaluation) ·
[Playground](https://github.com/ubugeeei-prod/lyren/blob/main/lyren/playground/README.md#supported-dialect)
:::
