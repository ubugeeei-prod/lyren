# Samples

[Standard library modules](modules.md)

With `env.std.testing.sample` a [test](testing.md) draws its inputs and says what holds
for all of them. For a small set of inputs, [try every row](#every-row). For a
larger one, `each` draws samples and looks for a smaller example of a miss.
No type needs a function for it.

```text
$ cat middle.lyr
let env.std.(testing.(it, missed, suite), testing.sample.(draw, each, up_to))

let greatest : u64 := 0xffffffffffffffff

let middle : u64 -> u64 -> u64 :=
  | a b -> (a + b) >> 1

let between : () -> () / draw, missed :=
  | () -> (
    let a := up_to greatest;
    let b := a + up_to (greatest - a);
    match middle a b with
      | n when a ≤ n ∧ n ≤ b -> ()
      | n -> missed ("${n}", "one from ${a} to ${b}")
  )

let main :=
  | () -> with suite
    with it "the middle of two numbers lies between them"
      each 1000 between
$ lyr test middle.lyr
FAIL the middle of two numbers lies between them
  sample 1 of 1000 drew 1, 18446744073709551614
  expected one from 1 to 18446744073709551615, found 0
0 passed, 1 failed
lyr: Test failed.
```

The sum has no room in 64 bits. With `a + ((b - a) >> 1)` the test passes.

| Function | What it does |
| --- | --- |
| `each count body` | Runs the body on so many samples, and shows the smallest one that missed something |
| `seeded seed count body` | The same with other samples. `each` has the seed 0 |
| `exhaustive limit body` | Tries every row in order, reporting the first miss or an unfinished search |
| `draw most one` | A number from 0 to `most`. When both inputs are positive, it is 0 once in `one` draws |

| A draw | Its values | The simplest one |
| --- | --- | --- |
| `up_to most` | From 0 to `most`, an `u64` | 0 |
| `between first last` | From `first` to `last`, an `i64` | The one nearest to zero |
| `index count` | A place below `count`, for `xs[index (vec.len xs)]`. Without any it is 0 | 0 |
| `flag ()` | `true` or `false` | `false` |
| `character ()` | The number of a character of Unicode, most often a letter or another one of ASCII | 97, an `a` |
| `text most` | A `string` of at most so many of these characters | `""` |
| `repeat most act` | Runs `act ()` at most so many times, often about half as many | No run |
| `fill most item xs` | Puts at most so many items behind those of a vec, each from `item ()` | None |

A function that draws is a generator, so there is no type of generators to learn. It has
`draw` in its row, and `match`, a loop and other functions work in it as anywhere else.
`repeat` fills whatever its function puts things into, here the text of a query:

```lyren
let env.core.(
  effect.(diverge, fail, state),
  failure.(oom),
  mem.(alloc, mut),
  text.(string),
)
let env.std.(testing.sample.(draw, index, repeat, text), text.builder)

// Some pairs of a name and a number, as tea=3&milk=12&
let query : mut {r} builder.builder -> () / draw, alloc, fail oom, state r, diverge :=
  | b -> repeat 5 (
    | () -> (
      let pair := "${text 8}=${index 100}&";
      builder.add (string.view pair) b
    )
  )
```

A program that also uses [env.std.text](text.md) imports `testing.sample` and writes
`sample.text 8`.

- **A sample is a row of numbers.** `each` keeps what it answered to `draw`. After a miss it
  runs the body again and answers from a row with some numbers left out or with one of
  them smaller, and zeros behind the end. Each answer is still at most `most`, so a
  smaller sample is one that the body could have drawn, also where one draw depends on
  another. The report names the row, then what the body [notes](testing.md), then what it
  missed.
- **Nested samples.** Each call keeps its own seed and row. In
  [nested.lyr](../../tests/stdlib/testing/nested.lyr) a second test runs between
  two draws. The outer test still draws `1, 0, 3` and shrinks it to `1, 0, 2`.
  Only its note reaches the report.
- **What gets smaller.** Up to eight numbers in a row go at once, and a search finds how
  small each one can be with the others as they are. Where that helps no more, a number
  gets smaller [together with a later one](#two-numbers-at-once).
  In [cuts.lyr](../../tests/stdlib/testing/cuts.lyr)
  leaving out the last two draws of `0, 1, 3` misses nothing. Leaving out the
  first two gives `3` and the body stops after one draw. After 5,000 runs
  the smallest row so far stands. The [remaining budget](testing/sample.lyr)
  starts at 5,000. Its type requires each write to take exactly one from a
  positive balance. The search still has to make that write for each attempt.
- **Which numbers come.** One in eight draws gives 0, 1, `most` or the number before it.
  Three in eight have any count of digits, each as often, and the rest are spread evenly.
  With `most` below 16 the unweighted draws are spread evenly. With a positive
  weight, a draw that misses zero chooses from 1 to `most`. A bound of zero
  always gives zero.
- **The same each time.** A program draws the same samples in each run and on each
  machine, so a test that passed goes on to pass until the program changes.
  Even a [draw that can only give zero](../../tests/stdlib/testing/weights.lyr)
  takes one step in the sequence. Give
  `seeded` a number from [the system](random/README.md) for others. The report of a
  miss names that seed, as in `sample 12 of 1000 with seed 7`, and `seeded 7` in the test
  brings the sample back.
- **A body starts afresh.** What it keeps from one run to the next, in a place or in a
  [state](handlers.md) around `each`, may let a smaller row pass or miss by chance. If the
  smallest row misses nothing in the last run, the report says so.
- **Storage.** Take an arena within the body, so that each sample gives its storage back.
  `each` has one of its own for its rows. A row that has no room there goes on with zeros.
- **Failures.** Only what is missed counts. A failure that the body does not answer with
  `attempt` leaves the program, and nothing looks for a smaller sample.
- **Output.** Whatever the body does happens in each run, so a `log` in it writes a line
  for every sample. `note` waits for the report.
- **No proof.** That 1,000 samples passed says nothing about the next one. A
  [proof](../.x/spec/09-types.md#propositions-and-equality) does.

[division.lyr](../../tests/stdlib/testing/division.lyr) tests [large integers](big.md),
[samples.lyr](../../tests/stdlib/testing/samples.lyr) tests [base64](encoding.md),
the [heap](heap.md) and the [deque](deque.md), and
[ranges.lyr](../../tests/stdlib/testing/ranges.lyr) tests the draws.
[smaller.lyr](../../tests/stdlib/testing/smaller.lyr) misses something in each case,
and the [transcript](../../tests/stdlib/testing/transcript.txt) shows the smallest samples.
[draws.lyr](../../tests/stdlib/testing/draws.lyr) tests `repeat` and `text`.

## Two numbers at once

Two numbers may have to be equal or to give a sum. Then neither can get smaller alone:
the test above misses something with 2⁶³ and 0, but not with 2⁶³ - 1 and 0. So the
search makes a number smaller and tries three things with a later one:

| The later number | Finds | From | To |
| --- | --- | --- | --- |
| Goes up as far as its draw allows | A sum that has to be large, as in the test above | 2⁶³, 0 | 1, 2⁶⁴ - 2 |
| Goes up by as much as the first one goes down | A certain sum, here 50 | 12, 38 | 0, 50 |
| Goes down by as much | Equal numbers, here above 9, or a certain distance | 30, 30 | 10, 10 |

The later one gets as small as it can be in the next round. A row that comes first in the
order of rows is not always the one with the smaller numbers.
[pairs.lyr](../../tests/stdlib/testing/pairs.lyr) runs these bodies with `exhaustive`,
too, and its first row that misses something is the one that `each` ends with.

- The later number is one of the eight behind the first one. Equal numbers with more
  between them stay as they are.
- Two numbers stay, too, if one has to change faster than the other. In the same test
  22 is twice 11, and 20 and 10 would come first.

## Every row

Use the same body with `exhaustive` as with `each`. The
[deque test](../../tests/stdlib/testing/samples.lyr) samples long runs against
a vec and checks all runs of up to four steps. Each step can push or pop
at either end. With the empty run, that gives 1 + 4 + 16 + 64 + 256 = 341 rows.

```lyren part
with it "a deque has the items of a vec"
  each 1000 (| () -> rows 60)
with it "all deque runs of up to four steps"
  exhaustive 341 (| () -> rows 5)
```

The first draw picks a length below 60 or 5. Each later draw tries its answers
from zero up to its bound, finishing all the rows behind one answer before the
next. The bound and the number of draws can depend on earlier answers. For
example, drawing `a` with `index 3` and then drawing `index (a + 1)` gives
`0,0`, `1,0`, `1,1`, `2,0`, `2,1` and `2,2`. Weights affect sampling only.

The [heap test](../../tests/stdlib/testing/heap.lyr) uses two counters to
predict what the next pop gives, even after pushing a key twice. A step
pushes zero, pushes one or pops. With up to four steps that gives 121 rows.
The same body runs for 32 steps under a fixed seed.

The [order test](../../tests/stdlib/testing/orders.lyr) counts the rows
under each earlier answer to predict the position of the current row. It
also starts a second search between two draws. The
[tally test](../../tests/stdlib/testing/tally.lyr) uses a branch that
depends on the data. A witness can always be added, but only a non-empty
group can lose one. For each of four neighbouring classes and three kinds
of witness, each starting count is zero, one or two. All 27 triples allow
an addition and 18 allow a removal. All 540 edits must give the same
four counts as a fresh tally.

- The limit counts rows. If even one remains, the case fails. A body without
  draws has one row and needs a limit of at least one.
- The first miss stops the search. The report runs that row once more with
  notes, without shrinking it. Only this replay is outside the limit.
- Give each run fresh state. A changed bound or fewer draws on a repeated
  prefix fails the case. Other changes of state can go undetected.
- The handler keeps the current row and its bounds in a private arena. If
  they do not fit, it answers zero for remaining draws and fails the case
  when the body returns. Each run must terminate on its own.

See the [laws](../.x/spec/46-library-laws.md#samples-that-a-test-draws) and
the [failure reports](../../tests/stdlib/testing/transcript.txt).

## Not yet

- The evaluator reaches a [limit](../interpret/README.md) after some thousand samples and
  ends with N36. `lyr test` runs a native program.
- The checker can answer N31 where `repeat` gets a function that runs another one, and that
  one came in as an input with effects of its own. So `fill` has its own loop.
- A miss does not stop the case, so a body that goes on after one may show several lines.
