# Terminals

[Standard library modules](modules.md)

`env.std.terminal` says whether a stream of the program is a terminal, and how large that
is. So a program can leave colors out of a file and fit a table to the window.
[Chapter 19](../.x/spec/19-services.md#terminals-behind-the-streams) has the rules.

```lyren
let env.core.option.(none, some)
let env.std.terminal

let colored :=
  | () -> terminal.is_terminal terminal.output

let width :=
  | () -> match terminal.size terminal.output with
    | some cells -> cells.columns
    | none       -> 80
```

[streams.lyr](../../tests/stdlib/terminal/streams.lyr) is a whole program.

| Function | What it gives |
| --- | --- |
| `is_terminal stream` | Whether `input`, `output` or `error` is a terminal |
| `size stream` | Its `rows` and `columns`, or `none` |

- **Ask for the stream that you write to.** In `tool | less` the output is a pipe, and the
  input and the error stream are still the terminal.
- **A terminal can have no size.** A new pseudo-terminal has 0 rows and 0 columns until
  someone sets them. `size` gives `none` then, and `is_terminal` is `true`.
- **The size is that of the call.** Nothing tells the program of a new one, so ask again
  before you draw.
- **Neither function fails.** A closed stream is no terminal.
- Colors stay a decision of the program. These functions read no variable such as `NO_COLOR`.

| Where | Answer |
| --- | --- |
| Linux on x86-64 and aarch64, macOS | That of the system |
| WebAssembly with WASI, Windows | `false` and `none`, so the program still builds |
| A test or a [recorded run](../interpret/record.md) | A line for each call, such as `take_terminal 1 = some (24, 80)` or `take_terminal 1 = none`, see [given.run](../../tests/stdlib/terminal/given.run) |

## How it works

Both functions ask for one [operation of the host](../elaborate/host.md), `take_terminal`.
On Linux and macOS a stream for which the `ioctl` request `TIOCGWINSZ` succeeds is a
terminal. An error gives `false` and `none`.
