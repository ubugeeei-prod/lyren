# Functions and cases

Choose a mark for each Boolean value. A function chooses the text and its caller decides where the line ends.

:::hint Which symbol comes first?
Follow `signal true` to the clause whose pattern matches `true`. Which call adds a newline?
:::

```lyren
let env.core.(
  bool.(bool, false, true),
  io.(print, println),
  text.(str),
)

let main :=
  | () -> (
    print (signal true);
        // ^?
    println (signal false)
  )

let signal : bool -> str :=
  | true  -> "+"
  | false -> "-"

```

:::play functions
Open in Playground
:::

## Run it {#section-1}

Expect `+-` followed by a line break. As in [the first lesson](/learn/hello/), `println` adds the line break. Here `print` leaves the line open for the second mark.

## Read a clause from the pattern {#section-2}

The signature `bool -> str` says that `signal` takes a Boolean and returns text. Each line beginning with a bar is a clause. The pattern before the arrow tells you which input selects that clause.

The call `signal true` returns `"+"`. The outer call to `print` writes that text. Then `signal false` returns `"-"` and `println` writes it and ends the line.

## Try a change {#section-3}

Pass `false` to both calls. Then replace the first argument with `1` and press Check in Playground. Is a number a Boolean?

:::answer Check your answer
Two false inputs give `--`. The checker rejects `signal 1` with N30 because the argument must be a `bool`. Restore `true` before continuing.
:::

## Substitute one call at a time {#substitute}

Replace `print (signal true)` with `print "+"`. Compare the first character. Now replace `println (signal false)` with `println "-"`. The two calls to `signal` are gone and the output stays the same.

Restore both calls and change only the result of the first clause to `"A"`. The output becomes `A-`. Which line determines the second character?

## Read a nested call from the inside out {#call-types}

Try `print (signal (43 < 45))`. The comparison gives `true`, the matching clause returns `"+"` and the outer call prints it. Reverse the numbers and the first character becomes `-`.

Shorten the expression to `print (43 < 45)`. Check now reports a type error. The comparison gives a Boolean where `print` needs text. Putting `signal` back supplies that conversion.

## The order of clauses and their results {#clause-order}

Restore the program and move the entire `false` clause above the `true` clause. The first call now matches the second line. Only one pattern matches `true`, so the output stays `+-`.

Now exchange just the strings after the arrows. The first call still finds `true`, but that line returns `"-"`. The second finds `false` and returns `"+"`. You get `-+`.

## Track down an extra plus sign {#extra-mark}

In the original program insert `print "+";` before the first call in `main`. You get `++-`. Which call should you change if you want one mark per input even when both inputs change?

Remove the fixed mark and leave the two calls that use `signal`. Try the same test with two false inputs. A stray fixed plus would give `+--`.

## Exercise — use a result twice {#predict}

Replace the body inside the parentheses of `main` with `let mark := signal false; print mark; println mark`. How many calls to `signal` happen? How many marks appear?

Binding `mark` evaluates `signal` once. Both output calls read the result, so you see `--` before the newline.

## Workshop — label a message from its body or its length {#functions-preview}

Build an inbox preview. Some messages have arrived in full. For others, only the length has arrived. Label an empty message `zero` and one with data `some bytes`. If a label changes as soon as the body arrives, a reader might think the contents have changed. How can both forms of input produce the same label?

Open [clauses.lyr](/playground/?example=full/clauses) and run it.
The first line says `zero`, the second says `some bytes`. Each call to
`println` adds a newline. Look at the two ways to build a `message`.

## Choose a clause by constructor and a label by length {#functions-domain}

In `body "lyren"`, the constructor `body` carries the text. The pattern
`body text` gives it a name. Then `str.len text` counts its five bytes.
The call `label 5` skips the pattern 0 and reaches the wildcard.

Try `println (describe (length 5))` in place of the second call. The
`length` arm already has the number, so it can call `label` directly.
Both paths produce the same second line.

## Give a single byte its own label {#functions-singular}

Insert `| 1 -> "one byte"` before the wildcard in `label`. Try
`body "X"` and `length 1` as the two arguments to `describe`. Both lines
now say `one byte`. You changed the wording in one place.

A body containing a single space gets the same label as `"X"`. If a
message made entirely of spaces should count as empty, when could you
decide that? A preview with only a length may have to wait for the text.

## Exercise — receive the digit zero {#functions-zero-text}

Keep the new clause and pass `body "0"` and `length 0` to `describe`.
Which labels appear? What happens if you remove the wildcard from `label`?

The digit occupies one byte. The supplied length is zero. The labels
are `one byte` and `zero`. Removing the wildcard gives `N30` because
`label` also needs an answer for 2 and all other lengths.

[Next](/learn/guards/), choose a mark for the first byte with ordered guards.

## Sources {#section-4}

:::sources
[Lyren · Output](https://github.com/lyren-lang/lyren/blob/main/lyren/.x/spec/30-execution.md#output) ·
[Message labels](https://github.com/lyren-lang/lyren/blob/main/site/guide/examples/std/clauses.lyr)
:::
