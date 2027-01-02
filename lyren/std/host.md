# The host

`env.std.host` asks the machine that runs the program, and the type of each
function says so. A function whose type has no row can use none of them, so a
library that lays out text cannot read a file or write one behind the back of its
caller.

| Function | Type | What it does |
| --- | --- | --- |
| `argument i` | `option string / io` | The argument `i` of the program, from zero |
| `arguments ()` | `list string / alloc, fail oom, io` | All arguments in their order |
| `read_input_into most data` | `result u32 io_error / alloc, fail oom, io, state` | Puts the next bytes of the standard input, at most `most` or 262,144, behind those of `data`, a `mut (vec u8)`. The answer is how many came, and 0 is the end. The vec first makes room for `most` more bytes, or for 262,144 if that is less. If its provider refuses that, the function fails with `oom` and has taken nothing |
| `gather_input data` | `result () io_error / io, state, alloc, fail oom, diverge` | Puts the rest of the standard input into a `mut (vec u8)`, behind what it holds |
| `input.read_into most data` of `env.std.host.input` | `result u32 io_error / alloc, async, fail oom, io, state` | The same as `read_input_into` for a task, whose others go on until there is some input. A read that is given up has taken nothing, so the next one gets the bytes. A component has it only if the line of its build ends in [`through Coda`](../build/wasm.md#lyren). One that goes through the generator gets `failed` from each such read. See [hears.lyr](../../tests/compiler/wasm/commands/hears.lyr) |
| `write_output data`, `write_error data` | `result () io_error / io` | Writes bytes to the output or to the error stream |
| `print text`, `print_error text` | `result () io_error / io` | The same for a text, without a line break of its own |
| `warn text` | `() / io` | A line on the error stream. It says nothing if that is closed |
| `variable name` | `result (option string) io_error / process` | A variable of the environment, or `none` if it is not set. An empty value is `some ""` |
| `now ()` | `u64 / clock` | Nanoseconds of a clock that never goes back, for the difference of two times |
| `random_bytes_into n data` | `result () io_error / alloc, fail oom, random, state` | Puts `n` bytes that nobody can guess behind those of `data`, a `mut (vec u8)` |
| `reason cause` | `string` | What to say about an `io_error` |

On Linux `variable` reads `/proc/self/environ` and starts no program. macOS has no such
file, so it runs `/usr/bin/printenv` there, whatever `PATH` says.
A [WASI command](../build/wasm.md#lyren)
reads only the environment its host supplied. Pass a name with
`wasmtime run --env NAME=value`. A name with a zero byte or an equals sign
gives an error on every profile.

The `poll` of macOS does not tell the end of a named pipe. So while a task waits for one in
`input.read_into`, the program asks every 10 ms. One that goes through the generator does
not ask, so its task waits on.

The machine keeps 355,000 bytes for the arguments that a program has asked for, and each
takes 16 more than its length. A program that needs more stops, so names of many
files belong in its input.

An `io_error` is `missing`, `denied`, `taken`, `directory`, `no_directory`, `occupied`,
`no_text`, `full`, `closed`, `refused`, `unknown` or `failed`. [`env.std.fs`](fs/README.md) has all that a
program does with files, directories and links, and gives the same errors. An `exit` is `success` or `failure n`, and a `main` that gives one leaves with that
status, see [chapter 30](../.x/spec/30-execution.md#program-entry).

[cat.lyr](../../tests/stdlib/host/cat.lyr) copies the files that its arguments name to
the output, or its input without any:

```text
$ lyr build tests/stdlib/host/cat.lyr --out cat
$ ./cat notes.txt absent.txt
some notes
cat: absent.txt: there is no such file
$ echo $?
1
```

[languages.lyr](../../.x/languages/languages.lyr) reads all its input with
`gather_input` before it looks at the first record.

What a program reads goes behind the bytes of a vec that it owns, so the memory ends
with the vec, or serves the next piece if the program clears it.
[gathered.lyr](../../tests/stdlib/host/gathered.lyr) shows each way.
[`env.std.text.scan`](scan.md) cuts the input into lines or words while it comes.

[`env.std.process`](process.md) runs a `command`, and `process.output` gives what it wrote as
`finished`. A `command` starts with the path of a program and takes its arguments one by one.
The program has the streams of this one. Its environment is empty unless
`with_environment` passes that of this program on:

```lyren
let env.core.(
  effect.(fail),
  failure.(oom),
  mem.(alloc, ref),
  num.(u8),
  result.(result),
  task.(async),
  text.(string),
)
let env.std.(host.(io_error, program, with_argument), process)

let listed : ref string -> result u8 io_error / async, process, alloc, fail oom :=
  | dir ->
    program "/bin/ls"
      |> with_argument "-l"
      |> with_argument dir
      |> process.run
```

`tool` is for a name as a shell takes it, which `/usr/bin/env` finds in `PATH`. It
passes the environment on, and a name that is nowhere ends with the status 127. So this
gives the names that git knows, one on each line:

```lyren
let env.core.(
  effect.(fail),
  failure.(oom),
  mem.(alloc),
  result.(err, ok, result),
  task.(async),
  text.(string),
)
let env.std.(host.(io_error, tool, with_argument), process)

let tracked : () -> result string io_error / async, process, alloc, fail oom :=
  | () -> (
    let listing := tool "git" |> with_argument "ls-files";
    match process.output listing with
      | ok ended  -> ok ended.text
      | err cause -> err cause
  )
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
| `with_error_taken` | Nothing new, but its errors come back in the field `error` of `finished` instead of going to the error stream of this program |

```lyren
let env.core.(
  effect.(fail),
  failure.(oom),
  mem.(alloc, ref),
  result.(result),
  task.(async),
  text.(string),
)
let env.std.(host.(finished, io_error, tool, with_input, with_variable), process)

let sorted : ref string -> result finished io_error / async, process, alloc, fail oom :=
  | text ->
    tool "sort"
      |> with_variable "LC_ALL" "C"
      |> with_input text
      |> process.output
```

With `with_error_taken` a program can say why another one failed:

```lyren
let env.core.(effect.(log), result.(err, ok))
let env.std.(host.(program, reason, with_argument, with_error_taken), process)

let main :=
  | () -> (
    let listing :=
      program "/bin/ls"
        |> with_argument "/absent"
        |> with_error_taken;
    match process.output listing with
      | ok ended when ended.status = 0 -> log ended.text
      | ok ended  -> log "ls failed: ${ended.error}"
      | err cause -> log (reason cause)
  )
```

Errors that are no UTF-8 give `no_text`, as the output does. Without `with_error_taken`
nobody reads them, and `error` is empty. `process.output`, `process.within` and the last
program of `process.pipe_output` give them. `process.run`, `process.pipe` and the earlier
programs of a pipe have no place for them, so such a command is an error there and does
not start. The other programs of that pipe do. [errors.lyr](../../tests/stdlib/process/errors.lyr) shows them all.

A variable, a directory and `tool` go through `/usr/bin/env`. So a program that is not
there is no `missing` then, but the status 127, and a directory that is not there gives
another status from 125 on. `env` reads a word with `=` as a variable, so a name of a
variable or a program that has one is an error and starts nothing.
[fed.lyr](../../tests/stdlib/host/fed.lyr) and
[named.lyr](../../tests/stdlib/host/named.lyr) show them all.

The two with a path open the file before the program starts. If the input, or the
directory of the output, is not there, that is `missing` and nothing runs. What goes to a file need not be a text, and `process.output` then
has an empty `text`. If two of them name an input or an output, the last one counts.
[filed.lyr](../../tests/stdlib/process/filed.lyr) shows it.

`process.output` waits until the last writer of the
[completion pipe](../generate/turns.md#programs-beside-the-tasks) has closed it and the
program itself has ended. A text that is
no UTF-8 is `no_text`, and what is taken counts for the memory of the program.
[captured.lyr](../../tests/stdlib/host/captured.lyr) shows the answers.

[timed.lyr](../../tests/stdlib/host/timed.lyr) runs a program and writes to a file how
long it took, so its `main` says `async, clock, diverge, fs.write, io, process`.
[tidy.lyr](../../tests/stdlib/host/tidy.lyr) lays out a text and writes it to a file
without saying so, which is an effect error.

`lyr run tests/stdlib/host/cat.lyr -- notes.txt` builds the program and passes
`notes.txt` as its first argument. With `lyr run --interpret`, evaluation
stops at the first host operation. To supply the answers from a
[recorded run](../interpret/record.md), use
`lyr run --host tests/stdlib/host/cat.run tests/stdlib/host/cat.lyr` instead.

The functions rest on the [operations of the host](../elaborate/host.md), which
speak of an error as the number that the system gives it.
