# The host

`env.std.host` asks the machine that runs the program, and the type of each
function says so. A function whose type has no row can use none of them, so a
library that lays out text cannot read a file or write one behind the back of its
caller.

| Function | Type | What it does |
| --- | --- | --- |
| `argument i` | `option string / io` | The argument `i` of the program, from zero |
| `read_input ()` | `result (option bytes) io_error / io` | The next bytes of the standard input, or `none` at its end |
| `gather_input data` | `result () io_error / io, state, alloc, fail oom, diverge` | Puts the rest of the standard input into a `mut (vector u8)`, behind what it holds |
| `read_file path` | `result bytes io_error / fs.read` | All bytes of a file |
| `write_file path data`, `write_text path text` | `result () io_error / fs.write` | The bytes or the text become the whole file |
| `write_output data`, `write_error data` | `result () io_error / io` | Writes bytes to the output or to the error stream |
| `print text`, `print_error text` | `result () io_error / io` | The same for a text, without a line break of its own |
| `run command` | `result u8 io_error / process` | Runs a program to its end and gives its status |
| `output command` | `result finished io_error / process` | The same, but takes what the program writes to its output, as `text` beside its `status` |
| `variable name` | `result (option string) io_error / process` | A variable of the environment, or `none` if it is not set. It runs `printenv` |
| `now ()` | `u64 / clock` | Nanoseconds of a clock that never goes back, for the difference of two times |
| `random_bytes n` | `result bytes io_error / random` | `n` bytes that nobody can guess |
| `reason cause` | `string` | What to say about an `io_error` |

An `io_error` is `missing`, `denied`, `taken`, `directory`, `no_directory`, `occupied`,
`no_text`, `full`, `closed`, `refused` or `failed`. [`env.std.fs`](fs.md) has the rest of what a
program does with files, directories and links, and gives the same errors. An `exit` is `success` or `failure n`, and a `main` that gives one leaves with that
status, see [chapter 30](../../.x/spec/30-execution.md#program-entry).

[cat.lyr](../../../tests/next/host/cat.lyr) copies the files that its arguments name to
the output, or its input without any:

```text
$ lyr build tests/next/host/cat.lyr --out cat
$ ./cat notes.txt absent.txt
some notes
cat: absent.txt: there is no such file
$ echo $?
1
```

[languages.lyr](../../../.x/languages/languages.lyr) reads all its input with
`gather_input` before it looks at the first record.

A `command` starts with the path of a program and takes its arguments one by one.
The program has the streams of this one. Its environment is empty unless
`with_environment` passes that of this program on:

```lyren
let listed : string -> result u8 io_error / process :=
  | dir -> program "/bin/ls" |> with_argument "-l" |> with_argument dir |> run
```

`tool` is for a name as a shell takes it, which `/usr/bin/env` finds in `PATH`. It
passes the environment on, and a name that is nowhere ends with the status 127. So this
gives the names that git knows, one on each line:

```lyren
let tracked : () -> result string io_error / process :=
  | () -> match tool "git" |> with_argument "ls-files" |> output with
    | ok ended  -> ok ended.text
    | err cause -> err cause
```

More of these functions change a command before it runs:

| Function | What the program gets |
| --- | --- |
| `with_environment` | The environment of this program |
| `with_variable name value` | One more variable |
| `in_directory path` | Another working directory. The path of the program counts from there too |
| `with_input text` | The text as its whole input, instead of the input of this program |
| `with_input_from path` | A file as its input, as `<` of a shell gives it |
| `with_output_to path` | A file for its output, which is new or loses what it held, as with `>` |

```lyren
let sorted : string -> result finished io_error / process :=
  | text -> tool "sort" |> with_variable "LC_ALL" "C" |> with_input text |> output
```

A variable, a directory and `tool` go through `/usr/bin/env`. So a program that is not
there is no `missing` then, but the status 127, and a directory that is not there gives
another status from 125 on. `env` reads a word with `=` as a variable, so a name of a
variable or a program that has one is an error and starts nothing.
[fed.lyr](../../../tests/next/host/fed.lyr) and
[named.lyr](../../../tests/next/host/named.lyr) show them all.

The two with a path open the file before the program starts. If the input, or the
directory of the output, is not there, that is `missing` and nothing runs. What goes to a file need not be a text, and `output` then
has an empty `text`. If two of them name an input or an output, the last one counts.
[filed.lyr](../../../tests/next/host/filed.lyr) shows it.

`run` and `output` hold up the whole program until the other one ends.
[`env.std.process`](process.md) has both for tasks, so that several programs run at the
same time, and also pipes and a limit on the time.

`output` waits until every process that holds the output has closed it. A text that is
no UTF-8 is `no_text`, and what is taken counts for the memory of the program.
[captured.lyr](../../../tests/next/host/captured.lyr) shows the answers.

[timed.lyr](../../../tests/next/host/timed.lyr) runs a program and writes to a file how
long it took, so its `main` says `clock, diverge, fs.write, io, process`.
[tidy.lyr](../../../tests/next/host/tidy.lyr) lays out a text and writes it to a file
without saying so, which is an effect error.

`lyr exec --native tests/next/host/cat.lyr -- notes.txt`
builds it and runs it at once. The evaluator asks no host, so `lyr exec`
stops at the first operation unless `--host` names a
[recorded run](../../interpret/record.md) with the answers. What a program reads stays in its
memory until it ends, [6 MiB in all](../../generate/program.md#operations-of-the-host).

The functions rest on the [operations of the host](../../elaborate/host.md), which
speak of an error as the number that the system gives it.
