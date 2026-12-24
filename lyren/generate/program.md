# Programs of a user

The [generator](README.md) writes two kinds of programs. That of a test prints
each request, drop and heap count. This page describes the other one. It
prints what `lyren exec --next` prints: each log entry on a line, spelled as a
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

Join [program.lyr](program.lyr), `process.lyr` and `host_process.lyr` of the
[native backends](../compiler/backends/native/), runtime.lyr,
runtime_integers.lyr and the program, and build a
[process image](../build/native/README.md#write-another-trusted-host) from
them. The line `let env.memory := 15` of program.lyr must come first.

Its status says how it ended, as that of `lyren exec --next` does:

| Status | Standard error | The program |
| --- | --- | --- |
| 0 | | completed |
| 1 | `main failed with oom` or `main failed with zero_divisor` | main failed |
| 1 | `The output could not be written` | lost its output |
| 1 | `Broken rule: use of a cell that is not live` | broke a rule of the machine, which only a mistake of the generator does |
| 3 | `Not completed: the text space is full` | reached a limit |

Output waits in 64 KiB. Each log entry sends it out, so a program that stops
later has shown its entries, and so does its end.

A slot serves again once it is dropped. `slot_drop` only puts it on a list,
and the request that takes it from there drops what it owned. So a drop takes
the same short time for a leaf and for a long list and needs no nested calls.
An arena counts every request and gets no slot back, as
[chapter 25](../.x/spec/25-placement.md) lets a bump arena do and as in a
test. The heap serves as long as a slot is left and fails with `oom` then.

The machine takes 15 MiB, the most that a program may ask for, and touches
only what it uses. It holds 262,144 slots, 262,144 built texts with 8 MiB of
bytes, 65,536 cells and 256 providers. A full table is a limit, but a heap
without slots is `oom`, which an `attempt` handles. Two limits of B0 stay
whatever the memory: 255 nested calls, beyond which the program stops with
status 1 and no word, and 75 billion instructions of fuel, after which it
says `Out of fuel`. A tail call takes no frame, see
[lowering](lowering.md).

## Packaged tools

The [workspace builder](../../.x/workspace.lyr) puts what makes a program next
to `lyren`, in `workspace-tools`:

| File | What it is |
| --- | --- |
| `next_collect`, `next_generate` | the collect filter and the generator |
| `next_runtime` | the files that such a program joins, in front of what the generator wrote |
| `bind`, `link` | the [binder](../compiler/backends/native/process_entry.lyr) with the [wide limits](../bootstrap/c0/core/README.md#units-with-more-tokens) and the process linker |

The [conformance shards](../../tests/compiler/document/shards.lyr) build both
filters from the same lists. The
[tests of these programs](../../tests/compiler/program/) run the packaged files
themselves:

```bash
t=$(dirname "$(cat .work/boot-path)")/workspace-tools work=$(mktemp -d)
printf I | cat - unit.lyr | "$t/lsp_parse" > "$work/image"
"$t/next_collect" < "$work/image" > "$work/table"
printf P | cat - "$work/image" "$work/table" | "$t/next_generate" |
  cat "$t/next_runtime" - | "$t/bind" | "$t/link" > "$work/program"
chmod 700 "$work/program" && "$work/program"
```

On Linux `link` writes the executable. On a Mac it writes an object, which the
system linker takes with the options that
[native_darwin.md](../build/native_darwin.md#build-lyren) shows.
