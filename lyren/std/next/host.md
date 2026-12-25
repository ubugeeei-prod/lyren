# The host

`env.std.host` asks the machine that runs the program, and the type of each
function says so. A function whose type has no row can use none of them, so a
library that lays out text cannot read a file or write one behind the back of its
caller.

| Function | Type | What it does |
| --- | --- | --- |
| `argument i` | `option string / io` | The argument `i` of the program, from zero |
| `read_input ()` | `result (option bytes) io_error / io` | The next bytes of the standard input, or `none` at its end |
| `read_file path` | `result bytes io_error / fs.read` | All bytes of a file |
| `write_file path data`, `write_text path text` | `result () io_error / fs.write` | The bytes or the text become the whole file |
| `write_output data`, `write_error data` | `result () io_error / io` | Writes bytes to the output or to the error stream |
| `print text`, `print_error text` | `result () io_error / io` | The same for a text, without a line break of its own |
| `run command` | `result u8 io_error / process` | Runs a program to its end and gives its status |
| `now ()` | `u64 / clock` | Nanoseconds of a clock that never goes back, for the difference of two times |
| `random_bytes n` | `result bytes io_error / random` | `n` bytes that nobody can guess |
| `reason cause` | `string` | What to say about an `io_error` |

An `io_error` is `missing`, `denied`, `taken`, `directory`, `no_directory`, `occupied`,
`no_text`, `full`, `closed` or `failed`. [`env.std.fs`](fs.md) has the rest of what a
program does with files, directories and links, and gives the same errors. An `exit` is `success` or `failure n`, and a `main` that gives one leaves with that
status, see [chapter 30](../../.x/spec/30-execution.md#program-entry).

[cat.lyr](../../../tests/next/host/cat.lyr) copies the files that its arguments name to
the output, or its input without any:

```text
$ lyren build --next lyren/std/next/host.lyr tests/next/host/cat.lyr --out cat
$ ./cat notes.txt absent.txt
some notes
cat: absent.txt: there is no such file
$ echo $?
1
```

A `command` starts with the path of a program and takes its arguments one by one.
The program has the streams of this one and an empty environment:

```lyren
let listed : string -> result u8 io_error / process :=
  | dir -> program "/bin/ls" |> with_argument "-l" |> with_argument dir |> run
```

[timed.lyr](../../../tests/next/host/timed.lyr) runs a program and writes to a file how
long it took, so its `main` says `clock, diverge, fs.write, io, process`.
[tidy.lyr](../../../tests/next/host/tidy.lyr) lays out a text and writes it to a file
without saying so, which is an effect error.

`lyren exec --next --native lyren/std/next/host.lyr tests/next/host/cat.lyr -- notes.txt`
builds it and runs it at once. The evaluator asks no host, so `lyren exec --next`
stops at the first operation unless `--host` names a
[recorded run](../../interpret/record.md) with the answers. What a program reads stays in its
memory until it ends, [6 MiB in all](../../generate/program.md#operations-of-the-host).

The functions rest on the [operations of the host](../../elaborate/host.md), which
speak of an error as the number that the system gives it.
