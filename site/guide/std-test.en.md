# Tests

This page tests a function that writes `2 apples`, shows the report for a wrong answer and lets the computer choose the inputs.

Run [the first suite](/playground/?example=full/plural),
[one failing case](/playground/?example=full/boxes) and
[a test that expects a refusal](/playground/?example=full/refuse) in the
Playground. Run shows the report on standard output. The final
`lyr: Test failed.` line comes from the command line driver.
Try [the incomplete suite](/playground/?example=full/gaps) too. It passes
even though it never tries one apple. Use the CLI below to see coverage.

## Write a test {#write}

Save this as `plural.lyr`.

```lyren full
let env.core.(
  effect.(fail),
  failure.(oom),
  mem.(alloc),
  num.(u32),
  text.(str, string),
)
let env.std.testing.(expect, it, suite)

let main :=
  | () -> with suite
    with it "leaves one thing alone"
      expect (plural 1 "apple") "1 apple"
    with it "adds an s to several things"
      expect (plural 2 "apple") "2 apples"
      expect (plural 0 "apple") "0 apples"

let plural : u32 -> str -> string / alloc, fail oom :=
  | 1 word -> "1 ${word}"
  | n word -> "${n} ${word}s"
```

```sh
lyr test plural.lyr
```

```text
ok leaves one thing alone
ok adds an s to several things
2 passed
```

`suite` runs the cases below it. `it` gives a case its title, and `expect` compares what the function gives with what you want. Both are texts. Write another value into a text, such as `"${n}"`.

## Read the report {#wrong}

This program has one more case.

```lyren full
let env.core.(
  effect.(fail),
  failure.(oom),
  mem.(alloc),
  num.(u32),
  text.(str, string),
)
let env.std.testing.(expect, it, suite)

let main :=
  | () -> with suite
    with it "leaves one thing alone"
      expect (plural 1 "apple") "1 apple"
    with it "adds an s to several things"
      expect (plural 2 "apple") "2 apples"
      expect (plural 0 "apple") "0 apples"
    with it "knows words that end in x"
      expect (plural 2 "box") "2 boxes"

let plural : u32 -> str -> string / alloc, fail oom :=
  | 1 word -> "1 ${word}"
  | n word -> "${n} ${word}s"
```

```sh
lyr test boxes.lyr
```

```text
ok leaves one thing alone
ok adds an s to several things
FAIL knows words that end in x
  expected 2 boxes, found 2 boxs
2 passed, 1 failed
lyr: Test failed.
```

The report shows both texts, and the other cases still run. The command exits with status 1, so a script or a CI job stops there.

To repair the case, import `let env.std.text`. Between the singular and
general clauses of `plural`, insert
`| n word when text.ends "x" word -> "${n} ${word}es"`.
Run again to see `3 passed`. Keeping the singular clause first ensures
that one box is still `1 box`.

## Test a failure {#failure}

A function with `fail` in its type can end without an answer. `attempt` makes a [result](/learn/std-option/) of that, and the test looks at its reason.

```lyren full
let env.core.(
  arith.(div),
  effect.(attempt, fail),
  failure.(oom),
  mem.(alloc),
  num.(u32),
  result.(err, ok),
  text.(string),
)
let env.std.testing.(expect, it, suite)

let main :=
  | () -> with suite
    with it "shares ten apples"
      expect (told 5) "2 for each"
    with it "refuses to share with nobody"
      expect (told 0) "nobody is here"

let told : u32 -> string / alloc, fail oom :=
  | people -> match with (attempt string) (share 10 people) with
    | ok each    -> "${each} for each"
    | err reason -> reason

let share : u32 -> u32 -> u32 / fail string :=
  | _ 0           -> fail "nobody is here"
  | apples people -> div apples people
```

```text
ok shares ten apples
ok refuses to share with nobody
2 passed
```

## Try random inputs {#random}

`each 1000` runs a check a thousand times. `up_to` draws the numbers for it.

```lyren full
let env.core.(
  arith.(div),
  effect.(fail),
  failure.(oom),
  mem.(alloc),
  num.(u64),
)
let env.std.(testing.(it, missed, suite), testing.sample.(draw, each, up_to))

let main :=
  | () -> with suite
    with it "the middle of two numbers lies between them"
      each 1000 between

let between : () -> () / draw, missed, alloc, fail oom :=
  | () ->
    let a := up_to greatest
    let b := a + up_to (greatest - a)
    match middle a b with
      | n when a ≤ n ∧ n ≤ b -> ()
      | n -> missed ("${n}", "one from ${a} to ${b}")

let greatest : u64 := 0xffffffffffffffff

let middle : u64 -> u64 -> u64 :=
  | a b -> div (a + b) 2
```

```sh
lyr test middle.lyr
```

```text
FAIL the middle of two numbers lies between them
  sample 1 of 1000 drew 1, 18446744073709551614
  expected one from 1 to 18446744073709551615, found 0
0 passed, 1 failed
lyr: Test failed.
```

The sum `a + b` can be too large for a `u64`. The report shows a small example of the mistake. With `a + div (b - a) 2` the test passes.

## Check the endpoints explicitly {#endpoints}

Keep the 1,000 draws in `middle.lyr` for the CLI. A passing run can exceed
the Playground’s trace limit. In [Check integer limits](/playground/?example=full/midpoint),
compare exact answers instead. Save the following as `midpoint.lyr` to run
the same cases with `lyr test midpoint.lyr`.

```lyren full
let env.core.(arith.(div), num.(u64))
let env.std.testing.(expect, it, suite)

let main :=
  | () -> with suite
    with it "rounds toward the smaller endpoint"
      expect "${middle 0 1}" "0"
      expect "${middle 2 8}" "5"
    with it "spans the range of a u64"
      expect "${middle 0 greatest}" "9223372036854775807"
      expect "${middle 1 greatest}" "9223372036854775808"
    with it "keeps adjacent or equal endpoints in range"
      expect "${middle (greatest - 1) greatest}" "18446744073709551614"
      expect "${middle greatest greatest}" "18446744073709551615"

let greatest : u64 := 0xffffffffffffffff

let middle : u64 -> u64 -> u64 :=
  | a b -> a + div (b - a) 2
```

The inputs satisfy `a ≤ b`. The distance `b - a` fits, and adding half
that distance to `a` cannot take the answer past `b`. Change the last line
back to `| a b -> div (a + b) 2`. With `1` and the largest `u64` the sum
wraps to zero. The first case still passes, and the other two fail.

## Find what no test runs {#coverage}

This program tests only one of the two lines of `plural`.

```lyren full
let env.core.(
  effect.(fail),
  failure.(oom),
  mem.(alloc),
  num.(u32),
  text.(str, string),
)
let env.std.testing.(expect, it, suite)

let main :=
  | () -> with suite
    with it "adds an s to several things"
      expect (plural 2 "apple") "2 apples"

let plural : u32 -> str -> string / alloc, fail oom :=
  | 1 word -> "1 ${word}"
  | n word -> "${n} ${word}s"
```

```sh
lyr test --coverage gaps.lyr
```

```text
ok adds an s to several things
1 passed
missed branch plural gaps.lyr:16:3
file 1 of 2 gaps.lyr
functions 1 of 1 (100%)
branches 1 of 2 (50%)
```

`missed branch` names the line and the column that no case has reached. `lyr test --mutate` goes further: it changes the program a little and tells you which changes no test notices.

## Functions for tests {#functions}

| Name | Type | What it does |
| --- | --- | --- |
| `testing.suite` | `(() -> () / (ended, e)) -> exit / log, alloc, fail oom, e` | Runs the cases and prints the report |
| `testing.it` | `string -> (() -> () / (missed, note, e)) -> () / log, alloc, ended, e` | One case with its title |
| `testing.expect` | `string -> string -> () / missed` | Compares two texts |
| `sample.each` | `u32 -> (() -> () / (missed, note, draw, e)) -> () / missed, note, alloc, diverge, fail oom, e` | Runs a check with the given number of random inputs |
| `sample.up_to` | `u64 -> u64 / draw` | A number from 0 to a limit |
| `sample.between` | `i64 -> i64 -> i64 / draw` | A number between two limits |
| `sample.flag` | `() -> bool / draw` | `true` or `false` |
| `sample.index` | `u32 -> u32 / draw` | A position within the given number of items |
| `sample.text` | `u32 -> string / draw, alloc, fail oom, diverge` | A text of at most the given number of characters |

:::sources
[env.std.testing](https://github.com/lyren-lang/lyren/blob/main/lyren/std/testing.md) · [env.std.testing.sample](https://github.com/lyren-lang/lyren/blob/main/lyren/std/sample.md)
:::
