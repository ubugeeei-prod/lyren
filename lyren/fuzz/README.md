# Fuzzing

`lyren fuzz TARGET [--seed N] [--runs M]` runs a toolchain filter on M
drawn sources, from seed N. By default it makes 100 runs from seed 0.
Seeds and counts have at most nine digits. It prints one tally:

```text
$ lyren fuzz lsp_parse --runs 64
fuzz lsp_parse: 64 runs from seed 0, 62 passed, 2 stopped at a limit
```

A run passes, stops at a documented limit or fails. The first failure
saves its source as `.work/fuzz/TARGET/SEED.lyr` in the current
directory, names the seed on stderr and exits 1:

```text
fuzz fmt_next: seed 7 failed, saved .work/fuzz/fmt_next/7.lyr
```

A seed alone reproduces its source, so `--seed 7 --runs 1` reruns that
case. Feed the saved file to the filter to debug it.

Each run is a child process, since one process keeps every run's
buffers and ran out after about 3,800 parses. A run that stops without a
verdict, on a signal for example, fails the command apart from a failed
run.

## Sources

[generate.lyr](generate.lyr) is the `fuzz_source` tool. It reads a decimal
seed and writes one next-dialect expression from the pieces that
[pieces.lyr](../../tests/compiler/syntax/pieces.lyr) uses. Operands alternate
with operators, postfixes and closers, prefixes include clause heads,
openers nest to depth 24 and one piece in sixteen is noise. Noise
includes trivia: comments, line breaks with and without indentation,
blank lines, CRLF, trailing spaces, tabs, an escaped string and a second
declaration. After an operand, one draw in sixteen is trivia on purpose.
One source in eight takes up to 512 pieces, which reaches the parser's
depth limit. Pieces join with or without a space. A 32-bit linear congruential generator draws
them, and the seed is multiplied by 2654435761 first so that neighboring
seeds start far apart. [command.lyr](command.lyr) makes the expression the
body of `let x :=` and runs the target.

## Package

[.config.lyr](.config.lyr) declares the generator as the binary
`fuzz_source`. It needs no other target, so a copy of this directory with
no workspace above it builds alone as a standalone package. There
`lyren build //package:fuzz_source` gives a program that draws the same
sources as the tool beside `lyren`. command.lyr is part of `lyren` itself, which
the workspace builds with its other commands, so it is not a target.

## Targets

Each target filter is the one `lyren` uses, installed beside it.

| Target | Passes | Stops at a limit |
| --- | --- | --- |
| `lsp_parse` | exits 0 with an `LTI4` tree image | exits nonzero with one `L` line, `L<reason>@<offset>` |
| `lsp_check` | the parse passes, and `lsp_check` and `lsp_settle` exit 0 with one verdict line | the parse stops at a limit |
| `fmt_next` | exits 0, and the layout lays out to itself | exits nonzero with one line that starts with the name of the limit, such as `Depth` |

Anything else fails: a trap without its line, a signal, a second line,
an image without its tag, or a layout that moves when formatted again.
A recovered tree passes the parser, and the checker's `unsupported`
verdicts pass too, since each is one verdict line.

On the tools of this revision, seeds 0 to 63 pass every target. The
[runner](../../tests/compiler/fuzz/runner.lyr) pins those tallies, the
refused arguments, `lyren help fuzz` and a failure. For the failure it puts
the generator beside a copy of `lyren` as `fmt_next`, which reads only
digits and traps without a word on any source.

## Not yet

- Shrinking a failing source.
- Mutating sources by coverage.
- Targets for C0 and the S0 dialect, whose grammar the pieces do not
  follow.
