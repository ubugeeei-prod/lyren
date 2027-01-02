# Fuzzing

`lyr fuzz TARGET [--seed N] [--runs M]` runs a part of the toolchain on M
drawn sources, from seed N. By default it makes 100 runs from seed 0.
Seeds and counts have at most nine digits. It prints one tally:

```text
$ lyr fuzz lsp_parse --runs 64
fuzz lsp_parse: 64 runs from seed 0, 63 passed, 1 stopped at a limit
```

A run passes, stops at a documented limit or fails. The first failure
saves its source, [made smaller](#smaller-sources), as
`.work/fuzz/TARGET/SEED.lyr` in the current directory, names the seed on
stderr and exits 1:

```text
fuzz fmt_next: seed 7 failed, saved .work/fuzz/fmt_next/7.lyr
```

A seed alone reproduces the drawn source, so `--seed 7 --runs 1` reruns that
case. Feed the saved file to the filter to debug it. For `native`, run it with
`lyr exec` and see [below](#native-programs) for the other side.

Each run is a child process, since one process keeps every run's
buffers and ran out after about 3,800 parses. A run that stops without a
verdict, on a signal for example, fails the command apart from a failed
run.

## Sources

[expressions/main.lyr](expressions/main.lyr) is the `fuzz_source` tool. It reads a decimal
seed and writes one Lyren expression from the pieces that
[pieces.lyr](../../tests/compiler/syntax/pieces.lyr) uses. Operands alternate
with operators, postfixes and closers, prefixes include clause heads,
openers nest to depth 24 and one piece in sixteen is noise. Noise
includes trivia: comments, line breaks with and without indentation,
blank lines, CRLF, trailing spaces, tabs, an escaped string and a second
declaration. After an operand, one draw in sixteen is trivia on purpose.
One source in eight takes up to 512 pieces, which reaches the parser's
depth limit. Pieces join with or without a space. A 32-bit linear congruential generator draws
them, and the seed is multiplied by 2654435761 first so that neighboring
seeds start far apart. [the command](../cli/fuzz.lyr) makes the expression the
body of `let x :=` and runs the target.

## Smaller sources

Before a failing source of a filter is saved, `lyr fuzz` cuts pieces out of
it: pieces of half its length first and single bytes last. A cut stays as
long as the run still fails, perhaps in another way than before, so rerun the
seed if the saved source does not show what the drawn one did. A cut can
split a character. Each try is one more run of the target.

## Programs

[program.lyr](program.lyr) with [its forms](program/forms.lyr),
[ownership cases](program/owners.lyr), [failure cases](program/attempts.lyr)
and [declarations](program/preamble.lyr) is
the `fuzz_program` tool, the generator of `native`. It draws programs that own
boxes: three steps of six statements, run in a loop that carries one box from
step to step. The statements make, give back, lend, change and consume boxes
through functions, closures, closures in record fields, partial and
over-application, pipes, calls inside calls, tail calls that swap or replace
owners, `box.init`, options, results, tuples and records that hold a box, arrays,
sums, cells, `mut` places, arenas of up to 6 slots and vecs of boxes. Some
statements move a box in one arm of a match only, and some fail inside
`attempt` while they hold one, also where no value comes back, as in an argument
or an index. Log lines show the order in which the two sides ran.

Each statement is drawn from what its step can reach, so that the checker
accepts it, and from a seed of its own. Some forms are not drawn:

- An operand is mostly an atom: the turn, a small number or an earlier result.
- A box holds a `u32`, except in one form that boxes a pair or another box and
  ends it at once.
- `next_coda` does not take closures that capture a box, closures whose type
  has `alloc` or `fail`, returned closures that capture, or partial
  applications that own or borrow what they were given.

## Native programs

[the native runner](../cli/fuzz_native.lyr) runs a program with `lyr exec` and as a native
program through `next_coda`, the passes and the lowerer of the host, and
compares the status and stdout. It asks these filters itself, since `lyr
build` has no option for the memory of this way. A unit that `lyr build` would
hand to the generator counts as unsupported.

The program has two pages of memory. Two things make a wrong drop visible:

- Behind each statement it makes two new boxes and mixes both into its result,
  so a block that was given back twice gives a wrong number.
- `main` holds arrays in boxes while the loop runs, and 320 bytes of the heap
  are left, so a box that is lost in one turn of six ends a run of 300 turns
  with `oom`. The evaluator has no such limit.

`next_coda` starts the heap behind the frames and behind the room of every
string literal of the source. So the log lines of all statements are literals of
one function, `say`, which every program has in full. The target reads where the
heap starts from the module. If that is not where the program was drawn for, it
draws the program once more for that start, and the generator fills the room
down to 320 bytes, so a change of the frames or the texts needs no change here.
Past 1 KiB more than usual the ballast cannot make up for it, and the target
fails with a line that gives the start: then the ballast in
[program.lyr](program.lyr) has to shrink.

The evaluator has to give a value: a drawn program catches all that it can fail
with but `oom`, so another end of an accepted program is a failure by itself.
The native program gets 5 seconds of processor time. That limit is processor
time only, so a program that sleeps in the system still hangs the run. A run
that is killed leaves its files in `.work/fuzz/native`.

A failing program is made smaller first: each statement that it fails without
in the same way is left out, and it runs three turns if that is enough. Its
source and both answers go to stderr. The report also counts the programs that
`lyr check` refuses and those that a side does not take, so that a target that
skips everything is noticed:

```text
$ lyr fuzz native --runs 64
fuzz native: 64 runs from seed 0, 64 passed, 0 stopped at a limit, 0 refused, 0 unsupported
```

## Package

[.config.lyr](.config.lyr) declares both generators. The packer builds
them directly after installing the standard modules. The CLI runs them
as filters. To build the same tools in a copy of this directory with no
workspace above it, run `lyr build //package:fuzz_source` and
`lyr build //package:fuzz_program`.

The [program writer](program/writer.lyr) tracks live boxes and values by
statement number. Each statement starts a new random sequence determined
by its position and the seed. Skipping a statement leaves the random draws
of later statements unchanged. The set of available owners can still differ.

## Targets

Each target filter is the one `lyr` uses, installed beside it.

| Target | Passes | Stops at a limit |
| --- | --- | --- |
| `lsp_parse` | exits 0 with an `LTI7` tree image | exits nonzero with one `L` line, `L<reason>@<offset>` |
| `lsp_check` | the parse passes, and `lsp_check` and `lsp_settle` exit 0 with one verdict line | the parse stops at a limit |
| `fmt_next` | exits 0, and the layout lays out to itself | exits nonzero with one line that starts with the name of the limit, such as `Depth` |
| `native` | the evaluator gives a value, and the native program gives the same stdout and status | the evaluator or `lyr check` ends with status 3 |

Anything else fails: a trap without its line, a signal, a second line,
an image without its tag, or a layout that moves when formatted again.
A recovered tree passes the parser, and the checker's `unsupported`
and `rejected` verdicts pass too, since each is one verdict line.

On the tools of this revision, seeds 0 to 63 pass every target, `native`
without a skipped program. The
[runner](../../tests/compiler/fuzz/runner.lyr) pins those tallies, the
refused arguments, `lyr help fuzz` and a failure. For the failure it puts
a script beside a copy of `lyr` as `fmt_next`, which fails without a word on
any source with a `=`, and expects the saved source to be that one byte.

## Not yet

- Holding a smaller source of a filter to the same failure.
- Programs of `native` with generics, several modules or workers, boxes of types
  other than `u32`, pairs and boxes, and closures that capture an owner.
- Mutating sources by coverage.
- Targets for C0 and the S0 dialect, whose grammar the pieces do not
  follow.
