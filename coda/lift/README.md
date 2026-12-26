# Programs of C0 as modules

C0 compiles S0 to a [B0 image](../../lyren/bootstrap/b0/README.md). The lifter
reads such an image and writes the program as a module of
[Wire v1](../graph/README.md). So every tool of this repository can run in the
interpreter of Coda, go through its passes and become a
[program for a processor](../arch/README.md), and C0 stays as it is.

```sh
lyr build //coda/lift:lift --profile release
lyr build //coda/graph:evaluate --profile release
lyr build //coda/graph:verify --profile dev
P=.work/release/coda
"$P+lift/lift" < .work/dev/coda+graph/verify.b0 > verify.json
{ echo '600000/1000000000 main'; cat verify.json coda/examples/sum.json; } \
  | "$P+graph/evaluate"
```

This runs the verifier in the interpreter, on an example. It prints `return`,
since the example is valid, and `spent` with the number of records that the
image runs.

An `F` in front of the image asks for a module that counts no units. It has no `spend`,
so nothing ends it for lack of them. `lyr build` asks for
[a program of the full dialect](../../lyren/generate/program.md#through-coda) so, since
[Lyren gives none a budget](../.x/spec/memory.md#11-budgets).

## What becomes of an image

An image of C0 starts with 246 records: a trap, seven routines and the entry.
They are always the same, but for the two around the call of `main`, which
depend on its type. The functions of the program follow. The module has a
function `main` for the entry, `alloc` for the routine that takes memory, and
`fN` for the function whose first record is N.

| In the image | In the module |
| --- | --- |
| A slot of a frame, a word on the stack | The value itself, without any instruction |
| A place where several ways meet | A block. Its inputs are the words of the stack that are not the same on all ways |
| A jump back to the start of the function | An edge back to a block, so a loop |
| A jump to another function, behind the end of the frame | `tail` |
| A call of a function that never returns, also as the last one of a function that can | `call`, and the block ends with `trap` |
| A branch to the trap | `check` |
| The index of `get` or `put` | `lt_u` with the size, `check`, `add`, and then `load8` or `store8` |
| The index p of `get4` or `put4` | p + 3 as an `i64`, `lt_u` with the size, `check`, `add`, and then `load32` or `store32` |
| The sum of sixteen digits that programs of S0 write for [the bits that two words share](../../lyren/std/num/bits.lyr), 351 records | `and` |
| A byte that is stored or written | A `check` that it is less than 256 before it |
| A word of a sum or a list in the arena | `load32` or `store32` |
| The two bytes at address 0 that count the free bytes for frames | A room of 64,512 bytes, with `enter N` and `leave N` for a frame of N bytes, and `room` where `slack ()` reads them |
| The units that the records take | One `spend` for each segment, or nothing behind an `F` |

No function of an image says how many words it gives back. The lifter follows its records
to the end. If each way there calls a function for which that is not known either, none
of these functions ever returns, and they have no results.

A segment is a piece of code that runs as a whole unless it traps. It begins
with a function or a block, behind a call and behind a byte that was read or
written.

## Processes

The image of a program that calls the system has a
[table](../../lyren/compiler/backends/native/process_table.lyr) in front, with the first
record of each import. An import has a body that traps, and a linker puts its own code
there. The lifter writes a function for the two that a module can do:

| Import | In the module |
| --- | --- |
| 4, `process_exit` | `stop` |
| 8, `host_write` | Two checks that the bytes are inside of the value, and `send` |

It looks through all calls first and refuses a program that uses another import. One that
only has it in the table is fine, as each generated program has all of them there.
[lyr build](../../lyren/generate/program.md#through-coda) sends such a program to the
process linker.

Only the image of a process can have more memory than 15 MiB. The last byte of its header
is then the power of two of its bytes, from 24 for 16 MiB to 30 for 1 GiB.

## What stays the same

A program that halts writes the same as a module, and spends the same units. If
it traps, the module traps with the same output. It has paid for the whole
segment by then, so it may have spent more. If the units do not suffice, both
run out, and the module does not start a segment that it cannot pay. The
[segment generator](../../lyren/compiler/backends/native/linux_segments.lyr) for
Linux charges in the same way.

The image has four properties that the lifter takes for granted, since C0 sees
to them:

- No `bytes` value has an address below 65,536. The frames are there, and the
  module does not write them. An image that computes such an address itself
  reads something else there as a module.
- No `bytes` value has more bytes than the memory. For the index of a word the
  image looks at p + 3, or at p if that wraps. A size close to 2^32 could be above
  such a p, where the sum of 64 bits says no.
- A function reads a slot only after it has written it. The lifter refuses a
  slot that has no value on some way.
- The words on the stack fit. B0 traps above 4,096 of them, over all open
  calls, and the module has no such limit. C0 makes a frame larger for each
  word that waits while the function calls another, so the
  [frames run out first](../../lyren/bootstrap/c0/core/calling-convention.md).

## Answers

| Answer | Meaning |
| --- | --- |
| `malformed image` | The header is wrong, a record is cut off or unknown, or a branch leaves the image |
| `unsupported import N` | The program calls import N, which no module can do. This is the first line |
| `unsupported record N` | C0 does not write record N there, or the lifter does not follow it, such as the 1,025th word of a function on the stack, or the 129th where two ways meet. For N = 0 the first 246 records are not the ones that it knows |
| `unsupported size` | More than 458,752 records, which C0 never writes, or 4,000 functions, or a function with more than 4,000 joins, 4,095 blocks, 16,000 segments or 60,000 values. Also a table of more than 42 imports |

Each of these is the last line, and the tool ends with status 1. A part of the
module can stand before it.

## Files

| File | Contents |
| --- | --- |
| [lift_main.lyr](lift_main.lyr) | The tool, and the functions `main` and `alloc` |
| [image.lyr](image.lyr) | Reads an image and checks its records |
| [imports.lyr](imports.lyr) | The table in front of a process, and what its imports become |
| [runtime.lyr](runtime.lyr) | The 246 records of C0 and what a call of each routine costs |
| [functions.lyr](functions.lyr) | Finds the functions, their inputs and their results |
| [body.lyr](body.lyr) | Walks through a function, once to find joins and segments, and once to write |
| [joins.lyr](joins.lyr) | The places where ways meet |
| [values.lyr](values.lyr) | What stands in the slots and on the stack |
| [out.lyr](out.lyr) | The text of the module |
| [refusal.lyr](refusal.lyr) | The answers that give no module |
| [room.lyr](room.lyr) | Where all of this lies in memory |

[Suite 62](../../tests/compiler/coda/lift/README.md) runs programs as images and
as modules.
