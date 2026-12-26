# Functions and cases

Encode two Boolean values as visible marks. Each clause covers one possible input.

:::hint Which symbol comes first?
Start with `signal true`. Follow the matching clause and see which character the byte 43 prints.
:::

```lyren
let main :=
  | () -> (
    let _ := write (signal true);
                 // ^?
    let _ := write (signal false);
    write 10
  )

let signal :=
  | (true  : bool) : u32 -> 43
  | (false : bool) : u32 -> 45

```

:::play functions
Open in Playground
:::

## Run it {#section-1}

Leave standard input empty. Expect `+-` followed by a line break.

## Read a clause from the pattern {#section-2}

The first argument in `signal true` selects the first clause. It returns the byte for `+`. A second call selects the clause for `false` and returns the byte for `-`.

The first colon tells you that the pattern belongs to `bool`. The second gives the result type `u32`. The function gets a name with `:=`, just like the local bindings in `main`.

## Try a change {#section-3}

Change both calls to pass `false`. Then replace the first argument with `1` and run Check. Is that a Boolean?

:::answer Check your answer
Two false inputs give `--`. Check reports E55. A decimal literal such as `1` has type `u32` in S0. There is no implicit conversion to `bool`. Use a comparison such as `signal (1 = 1)` instead.
:::

## Substitute one call at a time {#substitute}

Replace only the expression inside the parentheses of `write (signal true)` with `43`. Run again and compare the first character. Substitute `45` for `signal false` too. The program now looks like the first lesson.

Restore both calls and change only the result of the `true` clause in `signal` to `65`. The output becomes `A-`. You changed how a character is chosen while leaving both output operations alone.

## Exercise — use a result twice {#predict}

Insert `let mark := signal false;` before the first write. Replace each of the first two bindings with `let _ := write mark;`. How many calls to `signal` happen? How many marks appear?

Binding `mark` evaluates `signal` once. Two writes use that result, so you see `--` before the newline. [Next](/learn/guards/), use input to make the choice.

## Sources {#section-4}

:::sources
[S0 · Source](https://github.com/ubugeeei-prod/lyren/blob/main/lyren/.x/spec/s0/README.md#source) ·
[S0 · Evaluation](https://github.com/ubugeeei-prod/lyren/blob/main/lyren/.x/spec/s0/README.md#evaluation)
:::
