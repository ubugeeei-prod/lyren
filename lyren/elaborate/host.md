# Operations of the host

What the [checker](README.md) makes of a declaration that has a type and no value,
as [chapter 28](../.x/spec/28-computation.md#operations) describes it.

```lyren
let take_file : string -> result bytes u32 / fs.read

let load : string -> result bytes u32 / fs.read :=
  | path -> take_file path
```

The machine that runs the program answers `take_file`. A call has the effect
`fs.read`, so `load` has to name it. A type without the row is an effect error
at its colon, as [EFF.HOST.002](../.x/tests/effects/host/operations.lyr) shows.

| Operation | Type | Answer |
| --- | --- | --- |
| `argument` | `u32 -> option string / io` | An argument of the program, counted from zero |
| `take_input` | `() -> result (option bytes) u32 / io` | The next bytes of the standard input, or `none` at its end |
| `take_file` | `string -> result bytes u32 / fs.read` | All bytes of a file |
| `give_bytes` | `u32 -> bytes -> result () u32 / io` | Writes the bytes to a stream: 1 is the output, 2 the error stream |
| `give_text` | `u32 -> string -> result () u32 / io` | The same for a text |

- An `err` holds the number that the system gives the error.
- The name chooses the operation, in whatever module it stands. The declaration
  must have the type and the effect of the table. So a program may declare an
  operation itself, but it cannot say that reading a file does something less.
- Any other name without a value is `unsupported effects`. An operation of the unit
  needs a handler, and no form of a handler is checked yet.

`main` may request all of them, since the host stands behind it, as
[chapter 30](../.x/spec/30-execution.md#program-entry) says. `check_entry` of
[host.lyr](host.lyr) refuses a `main` whose row has `unsafe`, see
[EFF.HOST.011](../.x/tests/effects/host/operations.lyr).

## Where they run

A [native program](../generate/program.md) asks the system. The
[evaluator](../interpret/) has no answers yet, so it stops at the operation with
`unsupported`, and so does the generated program of a test.

| | In a native program |
| --- | --- |
| An argument that is no UTF-8 | The program ends with status 1 and `An argument is not text`, since a `string` holds text |
| The input | Comes in pieces of at most 64 KiB |
| A path with a NUL | `err 22`, without asking the system, which would open the file of the part before it |
| A stream other than 1 and 2 | `err 9` |
| Order | An entry of `log` is written out before an operation writes |
| Room | All texts and bytes that a program builds or reads share 6 MiB, and it says that the text space is full after that |

## How it works

[operations.lyr](operations.lyr) of the parse filter gives such a declaration the
value that a program could write if the operation were a word of the prelude:

```text
let take_file : string -> result bytes u32 / fs.read :=
  | path -> TAKE_FILE path
```

`TAKE_FILE` stands for a name that no source can spell. Its fact is the code of the
operation, as the code of `log` is 12. [host.lyr](host.lyr) gives that word its type, so
the ordinary rules compare it with the signature. A declaration is an ordinary
function then: a program names it, passes it and calls it with a part of its inputs.

In a native program such a call is one of `host_argument`, `host_input`, `host_file`
and `host_give` of [program_host.lyr](../generate/program_host.lyr), see
[host.lyr](../generate/host.lyr) of the generator.

To add an operation, give it a name in `install_operations`, a code in
`asked_operation` of [tree.lyr](tree.lyr), a type in `operation_type` and a function
of the runtime in `operation_function`.
