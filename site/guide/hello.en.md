# A single byte

Print the letter L on a line of its own. The letter takes one byte and the line break takes another.

:::hint What changes if you replace "L" with "M"?
Find the line that chooses the letter and the line that adds the line break.
:::

```lyren
let env.core.(io.(println), text.(str))

let letter : str := "L"

let main :=
  | () -> println letter
               // ^?

```

:::play hello
Open in Playground
:::

## Run it {#section-1}

Press Run. Expect `L` followed by a line break. You can also open the program in Playground and run it there. Both use the full dialect of Lyren.

## Where the names come from {#names}

The first line brings in `println` from `env.core.io` and `str` from `env.core.text`. The line `let letter : str := "L"` gives the text `"L"` a name and states its type. Change the text to `"M"` and run again. The letter changes and the line break stays.

## Return values and output {#section-2}

Execution starts at `main`. Its one clause takes `()`, the unit value. To the right of the arrow, `println letter` writes the text and a line break, then returns `()`. You can read the [declaration of println](https://github.com/lyren-lang/lyren/blob/main/lyren/std/core/io.lyr) to see its input, result and effect.

## Try a change {#section-3}

Replace `println letter` with `()`. What reaches the screen? Then make the program print `Ly` on one line.

:::answer Check your answer
The result is still `()` and the output is empty. Restore `println letter` and change `"L"` to `"Ly"`.
:::

## Find the two bytes {#first-run}

Restore `"L"`. In ASCII, the number for L is 76. The line break has the number 10. Where did the second byte come from? Change the import from `io.(println)` to `io.(print, println)` and replace the call with `print letter`. Only the first byte remains.

## The missing newline {#missing-newline}

Both versions may look alike on screen. Keep both names in the import and replace the expression after the arrow with `(print letter; println "M")`. The semicolon puts the calls in order. You get `LM` on one line. Now change the first call to `println letter`. The M moves to the second line.

## Use a name twice {#two-writes}

Try `(print letter; println letter)`. Both calls read the same text and the output is `LL` followed by a line break. You can also put the value into a string twice with `println "${letter}${letter}"`. Change just the definition of `letter` and watch both positions change.

## Numbers and their digits {#decimal-digits}

Return to [the first program](#section-1). Change `"L"` to `"76"`. The two characters have byte values 55 and 54. ASCII assigns 48 to the digit 0, so the digit 7 is 48 plus 7. The output now takes three bytes including the newline.

## Check the type of the message {#byte-limit}

Remove the quotes from `"76"` and press Check in Playground. The declaration asks for a `str` and you have given it a number. Put the quotes back and check again.

## Workshop — check a seating plan with a second program {#hello-seating}

Give each seat a letter. Put a space between seats in the same row and a newline at the end of each row. This tiny venue has A and B in front and C behind them. Before you send the plan to the printer, check that the program receiving it can see two rows and three seats.

Open [count.lyr](/playground/?example=full/count) in another tab. Run
it with `input` set to `"one two\nthree\n"`. The result is `2 3 14`.
The columns count newlines, words and bytes, in that order. The first
line takes eight bytes including the space and newline. The second takes six.

## Write out the seats {#hello-seat-bytes}

In the original tab, use `"A B\nC"` for `letter` and keep `println letter`. The `\n` ends the first row and `println` ends the second. Sketch the seats on paper and draw a circle wherever a space or newline goes. Three letters and three circles give you six bytes.

To count the exact output, set `input` in the other tab to `"A B\nC\n"`.
Expect `2 3 6`. What if every seat needs a two-letter name? Keep the spaces
and you still have three words. Try `"AA BB\nCC\n"` to get `2 3 9`.

## Exercise — a wider aisle and the number of seats {#hello-aisle}

Put a second space between A and B. The inspector reports `2 3 7`. Find `place_of` in `count.lyr`. It classifies space, tab and newline as `gap`. The function `word_start` adds one only when a gap gives way to a word. However many spaces precede B, the counter adds just one seat when B arrives.

Now replace both spaces with a single comma, byte 44. You can still see two seats in `A,B`, yet the result is `2 2 6`. The comma belongs to the same class as the letters, so one word stretches from A through B. A change of separator needs agreement from the reader too.

## Exercise — make a different plan with the same totals {#hello-seat-check}

Return to the original six bytes. Can you move one seat to the back row while preserving the order of the letters and all three totals? What extra check should the printer perform?

Exchange the space and the `\n` to get `"A\nB C"`. The front row now reads `A` and the back row reads `B C`. The totals still read `2 3 6`. To check the number of seats per row, send each row separately, including its newline. The original plan gives `1 2 4` followed by `1 1 2`. After the move those results come in reverse order.

In [Functions and cases](/learn/functions/), a function chooses which text to print.

## Sources {#section-4}

:::sources
[Lyren · Output](https://github.com/lyren-lang/lyren/blob/main/lyren/.x/spec/30-execution.md#output) ·
[Playground](https://github.com/lyren-lang/lyren/blob/main/lyren/playground/README.md#programs-of-lyren)
:::
