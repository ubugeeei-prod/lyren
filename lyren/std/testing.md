# Tests

[Standard library modules](modules.md)

A test is a program that `lyr test FILE` compiles and runs. `suite` runs its cases,
reports each on a line and gives the
[status](../.x/spec/30-execution.md#program-entry) of the program, so a wrong case is
a failed command. No word of the language belongs to it: `expect` and `it` are functions
that ask with an [operation](../.x/spec/28-computation.md#operations-of-a-program),
and `suite` answers.

```text
$ cat steps.lyr
// How many steps a number takes to one, and what a suite says about it.
let env.core.(
  arith.(div, mod),
  effect.(diverge),
  num.(u32, u64),
)
let env.std.testing.(expect, it, suite)

let steps : u64 -> u32 / diverge :=
  | n -> count n 0

let count : u64 -> u32 -> u32 / diverge :=
  | 1 done -> done
  | n done -> match mod n 2 with
    | 0 -> count (div n 2)   (done + 1)
    | _ -> count (3 * n + 1) (done + 1)

let main :=
  | () -> with suite
    with it "one is there already"
      expect "${steps 1}" "0"
    with it "goes up before it comes down"
      expect "${steps 6}"  "8"
      expect "${steps 27}" "111"
$ lyr test steps.lyr
ok one is there already
ok goes up before it comes down
2 passed
```

| Function | What it does |
| --- | --- |
| `expect found wanted` | Compares two texts. A text shows most values, as `"${n}"` |
| `with it title` | A case with the expectations of its block |
| `with suite` | The report over the cases of its block, and the `exit` for `main`: a failure if a case was wrong or if there was none |
| `missed (found, wanted)` | The operation behind `expect` when the texts differ |
| `note line` | The operation that says something about the case. The report has it only if something was missed |
| `ended right` | The operation at the end of a case |

- **Everything runs.** A case goes on after something was missed, and so does the suite
  after a wrong case. Below `FAIL` and the title stands a line for each expectation that
  was missed, as `expected 5, found 4`.
- **The types tell.** A function that expects something has `missed` in its row, so one
  that a suite uses in several cases writes `/ missed`. `main` has nobody who answers, so
  a case outside of `suite` is an error of the checker and not a test that never ran.
  `note` is such a word of a row, too.
- **Notes explain.** `note "for ${n}"` says with which values a loop or a
  [sample](sample.md) got to a wrong expectation. Those before the first miss stand
  below the title and those after it where they come. A case that is right shows none.
- **Many inputs.** [env.std.testing.sample](sample.md) can look for a small failing
  sample or [try every row](sample.md#every-row) within a limit.
- **Other effects pass.** A case may ask a [state](handlers.md) that is open around it or
  within it, and the operations of the host. A failure that no case answers with
  `attempt` leaves the program, which names it and ends there with status 1.
- **Other reports.** `missed` and `ended` are open to every program, so a handler of its own
  can write the report in another form. [marks.lyr](../../tests/stdlib/testing/marks.lyr)
  gives a mark for each case.
- **Cost.** `suite` keeps two numbers and `it` one. An expectation builds its two texts.

[wrong.lyr](../../tests/stdlib/testing/wrong.lyr) has a wrong case between two right
ones, [none.lyr](../../tests/stdlib/testing/none.lyr) has no case, and
[effects.lyr](../../tests/stdlib/testing/effects.lyr) has a state and a failure. The
[transcript](../../tests/stdlib/testing/transcript.txt) shows what they print.

`lyr test --coverage` shows which [branches](../test/coverage.md#lyren) of
the code under test no case takes, and `lyr test --mutate` which
[changes](../test/mutation.md#lyren) of it no case notices. The coverage is that
of the native program, so a case can read files and wait for tasks. The changes run in the
evaluator. One that comes to a limit there gets a native program.

## Not yet

- `LYREN_TEST_CASE` and `--profile`, which `lyr test` has for
  [suites in S0](../test/README.md), are errors for a suite of this module.
- About 30 cases fit in one function of a native program, see its
  [limits](../generate/limits.md). Put more into functions of their own, which `suite`
  calls one after the other.
- A failed `expect` reports the two texts without a source position. For
  example, [wrong.lyr](../../tests/stdlib/testing/wrong.lyr) calls `expect`
  directly and inside `agree`. Both failures appear under `FAIL wraps`.
  Positions in coverage and mutation reports identify branches and changes
  in the code under test.
