# Programs of a user

The [generator](README.md) writes two kinds of programs. That of a test prints
each request, drop and heap count. This page describes the other one, which
[lyr build](../build/next.md#native-programs) makes. It
prints what `lyr exec` prints: each log entry on a line, spelled as a
value's text is, and then `value` with main's value.

Request `P` asks for it. The entry ends with that value and then the program:

```lyren
let main :=
  | (_ : u32) -> (
    let m := machine_new 0;
    let (outcome, result) := lr_main m;
    let _ := report_word m outcome result;
    machine_end m outcome
  )
```

If `main` gives an `exit` as [chapter 30](../.x/spec/30-execution.md#program-entry)
has it, the program prints no value. The entry ends with
`machine_exit m outcome result` then, and the status is the one that `main` says.

Join [program.lyr](program.lyr), [program_host.lyr](program_host.lyr),
[program_loop.lyr](program_loop.lyr), [program_ring.lyr](program_ring.lyr),
[program_net.lyr](program_net.lyr),
[program_files.lyr](program_files.lyr), [program_tree.lyr](program_tree.lyr),
`process.lyr`, `host_process.lyr`, `report_process.lyr`, `file_process.lyr`,
`signal_process.lyr`, `poll_process.lyr`, `queue_process.lyr`, `ring_process.lyr`,
`socket_process.lyr` and `tree_process.lyr` of the
[native backends](../compiler/backends/native/), runtime.lyr,
runtime_integers.lyr, runtime_quotients.lyr, runtime_elements.lyr, runtime_vectors.lyr,
runtime_utf8.lyr,
the files of [floats.files](floats.files) if the first
line of the program says `with floats`, those of [workers.files](workers.files) if it
ends in `workers`, and the program, and build a
[process image](../build/native/README.md#write-another-trusted-host) from
them. The line `let env.memory := 15` of program.lyr must come first. The program asks for
[more](../build/native/README.md#more-than-15-mib) with the constant `host_memory`.

The second line of the program is `// It asks the host.` if a function that main reaches
calls an [operation of the host](../elaborate/host.md), waits for a time or has tasks on
other workers. A program without this line writes its log and the line that says how it
ended, and touches nothing else. A [mutation test](../test/mutation.md#the-full-dialect)
starts only such programs.

Its status says how it ended, as that of `lyr exec` does:

| Status | Standard error | The program |
| --- | --- | --- |
| 0 | | completed, or gave the exit `success` |
| n | | gave the exit `failure n` |
| 1 | `main failed with oom`, `main failed with zero_divisor` or the value that it fails with, as in `main failed with "too large"` | main failed |
| 1 | `The output could not be written` | lost its output |
| 1 | `A task ended on its worker without a result`, behind the line about its fuel | lost a [worker](turns.md#tasks-on-other-workers) |
| 1 | `An argument is not text` | asked for an argument that is no UTF-8 |
| 1 | `Broken rule: use of a cell that is not live` | broke a rule of the machine, which only a mistake of the generator does |
| 3 | `Not completed: the text space is full` | reached a limit |

Output waits in 64 KiB. Each log entry sends it out, so a program that stops
later has shown its entries, and so does its end.

A slot serves again once it is dropped. `slot_drop` only puts it on a list,
and the request that takes it from there puts what it owned on the list and gives back
the blocks of its fields. So a drop takes the same short time for a leaf and for a long
list and needs no nested calls.
Slot h is the 16 bytes at `16 * h`. A constructor without a payload is the number 2^31 + t
for its tag t, and that place wraps to the one of slot t. So the first 256 are no slots but
hold their own numbers as tags, and `slot_tag` is one load for either kind of value.
An arena counts every request and gets no slot back, as
[chapter 25](../.x/spec/25-placement.md) lets a bump arena do and as in a
test. The heap serves as long as a slot is left and fails with `oom` then.

The machine of a program has 256 MiB, or what [`--memory`](../build/next.md#native-programs)
says, and touches only what it uses, so a small program takes 1.6 MB of a Mac. The byte behind request `P` of the generator says the size as a
power of two in bytes, from 24 for 16 MiB to 30 for 1,024. [room.lyr](room.lyr) writes the
places that depend on it into the program as numbers, so another size costs no
instruction.

A program that runs tasks on [other workers](turns.md#tasks-on-other-workers) has 15 MiB,
and its slots and cells are those of 16. Each worker copies the whole memory, and the
process of such a program takes no larger one.

| | 16 MiB | 256 MiB | 1,024 MiB |
| --- | --- | --- | --- |
| Slots, and as many built texts | 262,144 | 4,194,304 | 16,777,216 |
| Cells | 65,536 | 1,048,576 | 4,194,304 |
| Room for texts and blocks | 9 MB | 158 MB | 636 MB |

Each program has 256 providers. The bytes of the texts take their room from one end and
from the other the blocks of [arrays](arrays.md), of [vectors](vectors.md#runtime), of
[handlers](../elaborate/handlers.md#in-native-code) and of fields that do not fit in a
slot. So each of the two may take what the other leaves. A full table is a limit, but a
heap without slots is `oom`, which an `attempt` handles.

One limit of B0 stays whatever the memory. The
[frames of all calls](../.x/spec/s0/nested-calls.md) share 64,512 bytes, so about
1,900 calls of a small function may wait for one another. A generated function
with a step that waits for a call first asks how many more calls can nest, and with
less than 20 the program ends with `Not completed: the call stack is full`. The
runtime nests 15 to write out a log entry. A tail call takes no frame, see
[lowering](lowering.md), so a function whose only calls are such ones, as most
loops are, takes a single frame and counts nothing.

A program that comes [through Coda](#through-coda) runs as long as it likes. One that
`link` makes has the fuel of B0, five billion instructions for each MiB. After 1,280
billion a program with 256 MiB says `Out of fuel` and has status 1. These are the
instructions of a stack machine that reads a word from its bytes, so a loop through a
vector can take them in some seconds.

## Operations of the host

[program_host.lyr](program_host.lyr), [program_files.lyr](program_files.lyr) and
[program_tree.lyr](program_tree.lyr) answer the
[operations of the host](../elaborate/host.md). What it reads goes straight behind
the built texts, and the text or the bytes that the program gets are a record of it.
What it writes is written from there without a copy, so `cat` moves each byte once.
Nothing gives this room back: a program that reads more than 158 MB in all, less what its
arrays take, ends with
`Not completed: the text space is full`. The system reads a path and the words of a
command from bytes of their own, for which 355,000 bytes are left. Each call takes
the length of its path and 16 bytes from them, `take_facts` 144 more and `take_link`
256 more. A copy and the removal of a tree go through the free end of the built texts and
take nothing there.

A program is started as `host_run` does it: a child process gets the streams and
calls `host_exec`, or `host_command` to pass the environment on. A pipe between the two
closes when that succeeds and carries the error if not, so an error is no status. An input for the program lies in a
`host_memfd` before the program starts. Random bytes come from `/dev/urandom`.

## Packaged tools

The [workspace builder](../../.x/workspace.lyr) puts what makes a program next
to `lyr`, in `workspace-tools`:

| File | What it is |
| --- | --- |
| `next_run` | the evaluator, whose request `K` writes the [values at build time](../interpret/stages.md) into the image. A unit without `comptime` needs no such step |
| `next_collect`, `next_generate` | the collect filter and the generator |
| `next_runtime` | the files that such a program joins, in front of what the generator wrote |
| `next_floats` | the runtime of floating numbers, between the two if the program asks for it |
| `next_workers` | what a program needs for [other workers](turns.md#tasks-on-other-workers), behind that one if the program asks for it |
| `bind`, `link` | the [binder](../compiler/backends/native/process_entry.lyr) with the [wide limits](../bootstrap/c0/core/README.md#units-with-more-tokens) and the process linker |

The [conformance shards](../../tests/compiler/document/shards.lyr) build both
filters from the same lists. The
[tests of these programs](../../tests/compiler/program/) run the packaged files
themselves:

```bash
t=$(dirname "$(cat .work/boot-path)")/workspace-tools work=$(mktemp -d)
printf I | cat - unit.lyr | "$t/lsp_parse" > "$work/image"
printf K | cat - "$work/image" | "$t/next_run" > "$work/plain"
"$t/next_collect" < "$work/plain" > "$work/table"
printf C | cat - "$work/image" | "$t/lsp_check" > "$work/known"
printf E | cat - "$work/known" "$work/image" | "$t/lsp_settle" >> "$work/table"
printf 'P\034' | cat - "$work/plain" "$work/table" | "$t/next_generate" > "$work/text"
runtime=("$t/next_runtime")
if head -n 1 "$work/text" | grep -q 'with floats'; then runtime+=("$t/next_floats"); fi
if head -n 1 "$work/text" | grep -q 'workers$'; then runtime+=("$t/next_workers"); fi
awk 1 "${runtime[@]}" "$work/text" | "$t/bind" | "$t/link" > "$work/program"
chmod 700 "$work/program" && "$work/program"
```

On Linux `link` writes the executable. On a Mac it writes an object, which the
system linker takes with the options that
[native_darwin.md](../build/native_darwin.md#build-lyr) shows.

### Through Coda

On Linux `lyr build` gives what `bind` made to the passes of [Coda](../../coda/README.md)
instead of `link`. In place of the last line but one that is:

```bash
awk 1 "${runtime[@]}" "$work/text" | "$t/bind" > "$work/bound"
printf F | cat - "$work/bound" | "$t/lift" > "$work/module"
{ echo all; cat "$work/module"; } | "$t/optimize" | "$t/x64_linux" > "$work/program"
```

The `F` asks the lifter for a module that [counts no
units](../../coda/lift/README.md#programs-of-c0-as-modules). The program does the same, has
about a third of the bytes and is
[2.2 to 5.8 times as fast](../../.x/bench/performance.md#generated-programs-through-coda--2026-12-25).
A program that calls more of the system than to write and to end, such as one that reads a
file or its arguments, has no module. The [lifter](../../coda/lift/README.md#processes)
says so with `unsupported import N`, and `link` makes that program. A large unit can also
be too much for a pass, with `unsupported size`, and takes the same way. So does a program
with [other workers](turns.md#tasks-on-other-workers), whose table of imports is longer
than the lifter reads. If one of the filters has an error, `link` makes the program too,
and the build [says so](../build/next.md#native-programs). The report of the
build does not tell the two apart, since `through Coda` stands for a unit that needs
neither S0 nor B0. The size does. On a Mac all of them go to `link`, whose lowerer has
none of these two actions yet.

## Speed

CPU time on an Apple M5 Pro, the least of 20 to 60 runs, without the 2 ms of a
process that prints a numeral. The evaluator is `next_run` alone, and it stops
at 31 [nested evaluations](../interpret/README.md#limits-and-cost):

| Program | Evaluator | Native |
| --- | --- | --- |
| `fib 10`, 177 calls | 5.6 ms | 0.1 ms |
| `fib 32`, 7,049,155 calls | stops | 125 ms |
| a tree of 255 nodes, built and folded | 15 ms | 0.3 ms |
| a tree of 131,071 nodes | stops | 79 ms |
| `mix 12`, a loop on `u64` | 0.9 ms | below 0.1 ms |
| `mix 10000000` | stops | 566 ms |
| `turn 50000000`, a loop on `u32` | stops | 402 ms |

So a call takes 18 ns instead of 32 µs, 3 ns of them for the count of the
frames, a node 0.6 µs instead of 59 µs and a round of `mix` 57 ns instead of
78 µs. The same text in S0 takes 64 ms for `fib 32` and 225 ms for
`turn 50000000`. An S0 function gives its value alone. A generated one gives a
status beside it, which each step that waits for a call checks, and all of them
pass the machine on. The programs are these, and `sum` folds the tree that
functions such as `grow_2` double:

```lyren
let fib : u32 -> u32 / diverge :=
  | (n : u32) -> match n with
    | 0 -> 0
    | 1 -> 1
    | _ -> fib (n - 1) + fib (n - 2)

let mix : u32 -> u64 -> u64 / diverge :=
  | (n : u32) (x : u64) -> match n with
    | 0 -> x
    | _ -> mix (n - 1) (x * 6364136223846793005 + 1442695040888963407)

let turn : u32 -> u32 -> u32 / diverge :=
  | (n : u32) (x : u32) -> match n with
    | 0 -> x
    | _ -> turn (n - 1) (x * 1664525 + 1013904223)

let grow_2 :=
  | (n : u32) -> node (grow_1 n, grow_1 (n + 2))
```

`lyr build` takes 0.16 to 0.19 s of CPU for such a program and 0.03 s
for one that has not changed, against 0.04 to 0.06 s of `lyr exec`. The
programs have 67 to 117 KB on a Mac and 9 to 21 KB on Linux [through
Coda](#through-coda). To go that way takes 7 to 15 ms more.
