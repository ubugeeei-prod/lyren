# Options and results

An `option` holds a value or nothing. A `result` holds a value or the reason why there is none. This page builds a small clock with both, one step at a time.

In the Playground, [split a time](/playground/?example=full/parts), [supply a default](/playground/?example=full/default),
[read the hour](/playground/?example=full/hour) and [combine the steps](/playground/?example=full/clock).
Then [repair the missing case](/playground/?example=full/forgotten) at the end of the chapter.

## Cut a text {#option}

Save this as `parts.lyr`.

```lyren full
let env.core.(
  effect.(fail),
  failure.(oom),
  mem.(alloc),
  option.(none, some),
  text.(str, string),
)
let env.std.(io.(println), text)

let main :=
  | () ->
    println (parts "7:30")
    println (parts "7")

let parts : str -> string / alloc, fail oom :=
  | time -> match text.cut ":" time with
    | some (hour, minute) -> "hour ${hour}, minute ${minute}"
    | none                -> "no colon in ${time}"
```

```sh
lyr run parts.lyr
```

```text
hour 7, minute 30
no colon in 7
value ()
```

`text.cut ":" time` cuts a text at its first colon. For `7:30` it gives `some ("7", "30")`, and for `7` it gives `none`. The `match` has a line for each of them. The last line, `value ()`, shows the return value of `main`.

## Use a default {#default}

A time without minutes is on the hour. `option.or_value` takes the pair to use in that case:

```lyren full
let env.core.(
  effect.(fail),
  failure.(oom),
  mem.(alloc),
  text.(str, string),
)
let env.std.(io.(println), option, text)

let main :=
  | () ->
    println (parts "7:30")
    println (parts "7")

let parts : str -> string / alloc, fail oom :=
  | time ->
    let (hour, minute) := text.cut ":" time |> option.or_value (time, "0")
    "hour ${hour}, minute ${minute}"
```

```text
hour 7, minute 30
hour 7, minute 0
```

If the option holds a pair, `option.or_value` gives that one. If it holds nothing, the answer is `(time, "0")`.

## Read a number {#result}

`parse.natural 23` reads a number from 0 to 23. It gives a `result`, so the program can say what is wrong with `7x`:

```lyren full
let env.core.(
  effect.(fail),
  failure.(oom),
  mem.(alloc),
  result.(err, ok),
  text.(str, string),
)
let env.std.(io.(println), parse)

let main :=
  | () ->
    println (told "7")
    println (told "7x")
    println (told "24")

let told : str -> string / alloc, fail oom :=
  | hour -> match parse.natural 23 hour with
    | ok n     -> "${hour} o'clock is minute ${n * 60} of the day"
    | err what -> "${hour} ${parse.message what}"
```

```text
7 o'clock is minute 420 of the day
7x has no digit at offset 1
24 is too large
```

`ok` holds the number and `err` holds the problem. `parse.message` puts the problem into words.

## Join the steps {#steps}

The clock needs an hour and a minute, and each of them can be wrong. A `match` inside a `match` would work, but `?` is shorter:

```lyren full
let env.core.(
  effect.(attempt, fail),
  failure.(oom),
  mem.(alloc),
  num.(u64),
  result.(err, ok),
  text.(str, string),
)
let env.std.(io.(println), option, parse, parse.(problem), text)

let main :=
  | () ->
    println (told "7:30")
    println (told "7")
    println (told "7:3o")
    println (told "7:90")

let told : str -> string / alloc, fail oom :=
  | time -> match with (attempt problem) (minutes time) with
    | ok passed -> "${time} is minute ${passed} of the day"
    | err what  -> "${time} ${parse.message what}"

let minutes : str -> u64 / fail problem :=
  | time ->
    let (hour, minute) := text.cut ":" time |> option.or_value (time, "0")
    (parse.natural 23 hour)? * 60 + (parse.natural 59 minute)?
```

```text
7:30 is minute 450 of the day
7 is minute 420 of the day
7:3o has no digit at offset 1
7:90 is too large
```

`(parse.natural 23 hour)?` takes the number out. If there is a problem instead, `minutes` ends there and hands it on. That is what `/ fail problem` in its type says. `attempt problem` turns the outcome back into a `result`, so `told` handles a bad hour and a bad minute in one place.

## A missing case {#forget}

Delete the line that starts with `| err what`, save the file as `forgotten.lyr` and check it.

```sh
lyr check forgotten.lyr
```

```text
forgotten.lyr:19:13  error[N30] Some values match nothing here, such as err _. Add | err _ -> and its result
  |   | time -> match with (attempt problem) (minutes time) with
  |             ^
```

The checker finds the missing case before the program runs. Restore the `err what` arm
from `clock.lyr` alongside `ok passed`. Run again. The last input,
`7:90`, now produces `7:90 is too large`.

## Functions for options {#options}

The option is the last input, so each function can follow `|>`.

| Name | Type | What it does |
| --- | --- | --- |
| `option.or_value` | `a -> option a -> a` | The value, or this one |
| `option.map` | `(a -> b / e) -> option a -> option b / e` | Changes the value |
| `option.and_then` | `(a -> option b / e) -> option a -> option b / e` | Continues with a step that may itself find nothing |
| `option.filter` | `(ref a -> bool / e) -> option a -> option a / e` | Keeps the value only if it passes a test |
| `option.or_else` | `(() -> option a / e) -> option a -> option a / e` | Looks elsewhere if there is no value |
| `option.flatten` | `option (option a) -> option a` | Combines two nested options into one |
| `option.fold` | `b -> (a -> b / e) -> option a -> b / e` | One answer for `none`, one for `some` |

## Functions for results {#results}

| Name | Type | What it does |
| --- | --- | --- |
| `result.or_value` | `a -> result a c -> a` | The value, or this one |
| `result.map` | `(a -> b / e) -> result a c -> result b c / e` | Changes the value |
| `result.map_err` | `(c -> d / e) -> result a c -> result a d / e` | Changes the reason |
| `result.and_then` | `(a -> result b c / e) -> result a c -> result b c / e` | Continues with a step that may itself fail |
| `result.or_else` | `(c -> result a d / e) -> result a c -> result a d / e` | Tries something else after a failure |
| `result.from_option` | `c -> option a -> result a c` | Attaches a reason to a missing value |
| `result.to_option` | `result a c -> option a` | Drops the reason |
| `result.fold` | `(a -> b / e) -> (c -> b / e) -> result a c -> b / e` | One answer for `ok`, one for `err` |

`/ e` stands for the effects of the function that you pass in. `option.map` with a function that prints also prints.

:::sources
[env.std.option](https://github.com/lyren-lang/lyren/blob/main/lyren/std/option.lyr) · [env.std.result](https://github.com/lyren-lang/lyren/blob/main/lyren/std/result.lyr) · [Numbers from texts](https://github.com/lyren-lang/lyren/blob/main/lyren/std/parse.md)
:::
