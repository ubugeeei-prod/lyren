# B0 to WebAssembly

Join one entry file, [wasm1.lyr](wasm1.lyr), [wasi1.lyr](wasi1.lyr),
[poll.lyr](poll.lyr) or [worker.lyr](worker.lyr), with the
modules that it imports and compile the unit with C0. The
result consumes one [B0 image](../../../bootstrap/b0/) from standard input and
writes a WebAssembly binary. It supports programs with one MiB of
[memory](../../../bootstrap/b0/README.md#memory) and rejects an image that
asks for more. Check the process status before using the output. The reader
validates all records before emission,
including unreachable instructions. The limit is 81,920 instructions, although `lyr build` stops at 65,536. A
longer image ends with exit 1 after the line `image limit`.
[lower.lyr](lower.lyr) holds the validation and the lowering all targets share,
and [templates.lyr](templates.lyr) the function bodies that every module has. Each
entry file holds its target's types, imports, memory and exports, its
Read and Write bodies and its generator. What a module may take of its host and give to it is
decided by the [boundary modules](abi/README.md).

On Linux x86-64, run these commands from the repository root. Check each command before continuing.

```
set -e
work=$(mktemp -d)
seed=lyren/bootstrap/b0/native/linux0.static
"$seed" < lyren/bootstrap/c0/core/compiler.b0 > "$work/c0"
chmod 700 "$work/c0"
bash .x/join.sh lyren/compiler/backends/wasm/wasm1.lyr > "$work/lower.lyr"
"$work/c0" < "$work/lower.lyr" > "$work/lower.b0"
"$seed" < "$work/lower.b0" > "$work/lower"
chmod 700 "$work/lower"
"$work/c0" < lyren/compiler/examples/tree.lyr > "$work/tree.b0"
"$work/lower" < "$work/tree.b0" > "$work/tree.wasm"
```

## WebAssembly 1.0 host contract

| Binding | Direction | Signature | Behavior |
| --- | --- | --- | --- |
| env.read | import | () → i32 | Return a byte or −1 at EOF |
| env.write | import | (i32) → () | Accept one byte |
| run | export | () → () | Execute once from PC 0 |

Instantiate a fresh module per invocation. A successful run of the tree
example writes the byte 65. The host supplies both imports even when the
program never reads input. No WASI imports are used. A second invocation,
reentry from an import, or invalid execution raises a WebAssembly trap.
The module exposes only byte I/O. Halt discards any remaining operands.

## Poll module

[`lyr build --wasm-poll`](../../../build/web/poll.md) goes through
[Coda](../../../../coda/graph/poll.md). This emitter makes modules for
direct file reads, units Coda refuses and Worker builds where a task
[can leave the parent](../../../build/web/workers.md#which-tasks-leave-the-parent).
Their B0 image requires
[runtime_poll.lyr](../../../generate/runtime_poll.lyr).
Read begins a private command. Write sends the command's bytes or passes
ordinary output to the host. A timer suspends at an instruction boundary.
The exported `poll(i32) -> i32` preserves the program counter, both stacks
and, by default, the remaining fuel across waits. See the
[host contract](../../../build/web/poll.md#host-contract).

The [worker ABI](../../../build/web/workers.md#supply-a-host) replaces
`env.wait` with `env.control` and exports private memory and three globals.
The host copies these at operation 3. Both stacked emitters share the
dispatcher in [templates.lyr](templates.lyr). When a [Promise
import](../../../build/web/promises.md) needs this fallback without
workers, the CLI prefixes the B0 image with `I` for `wasm_worker`.
This selects the same control import and exports only `poll`, as in
[Coda](../../../../coda/graph/poll.md#promise-callbacks). The prefix
stays outside the Wasm module.

For [long-running loops](../../../build/web/poll.md#long-running-loops),
`env.control` can return 1 on a suspension (operation 1, 4 or 10).
The final Write has already spent its fuel. It restores global 6 to
five billion, clears the reply and returns to the dispatcher, which
hands the next ticket to the host. No guest instruction runs between
the refill and that return. The dispatcher traps before issuing a
nonpositive ticket, even if the host keeps renewing fuel.

For each nonempty import name, text or byte argument,
[send_bytes](../../../generate/poll_promises.lyr) sends private command 253
with the length and a zero word. The next B0 Writes each call
`env.control(15, byte, 0)` until that count reaches zero. Ordinary output
then goes to `env.write` again. An empty argument needs only its terminator.

For a nonempty byte or text reply, [copy_reply](../../../generate/poll_promises.lyr)
sends private command 254 with the request ID and byte count once. Each
following B0 Read asks `env.control(19, id, index)` for one byte. The
[emitter](worker.lyr) checks the byte and advances the index. The final
Read restores the normal command protocol. Empty replies skip this step.

Both loops move four little-endian words at a time, then whole words and
any trailing bytes. Each B0 Read or Write still costs fuel. The
[stream copy test](../../../../tests/compiler/wasm/poll/write.test.mjs)
checks all eight MiB within one poll run using 4096-byte chunks.

## WASI Preview 1 command

Join `wasi1.lyr` instead of `wasm1.lyr` above. The core module exports
`_start: () → ()` and `memory`. It imports only `fd_read` and `fd_write`
from `wasi_snapshot_preview1`, both with four i32 parameters and one i32
errno result. Run a fresh instance with a Preview 1 command host.

B0 reads one byte from descriptor 0 and writes one byte to descriptor 1.
A zero-length read yields the B0 EOF sentinel. Nonzero errno, invalid
counts and short writes trap. Halt returns from `_start`. The host has
access to exported memory and must be trusted. The last page stores
the single-byte iovec at 0x108000, the count at 0x108008 and the byte
at 0x10800c, above both stacks.

For Preview 2 or 3, use this core command as input to a compatible
component adapter and packager. This backend emits no component or WIT
metadata. Component compatibility requires separate validation.

## Translation and checks

Each B0 instruction becomes a Wasm function in a private table. The run
loop advances the program counter before dispatch. Jumps set the next
index and calls push return indices to a separate stack. There is no
runtime B0 decoder. This design trades function count and indirect-call
overhead for simple lowering of arbitrary control flow. A constant or
branch target is the shortest signed LEB of the B0 operand, so each body's
size follows its operand.

C0 calls four helpers of its [runtime][convention] at every use of a frame. They
follow the entry Jump, and each runs straight to its Return. A call of one is a
single function here.

| Shared function | Helper | Records | It stands for |
| --- | --- | --- | --- |
| 9 | Load a slot | 34 | A Const, the offset, and the Call |
| 10 | Store in a slot | 58 | A Const, the offset, and the Call |
| 11 | Move the frame pointer | 20 | A Const, the distance, and the Call |
| 12 | Check an index | 50 | The Call |

The emitter compares the records with the patterns in
[templates.lyr](templates.lyr) and decides each record's function once, before it
sizes the code. A first pass finds where a helper starts. The second one looks at
each Const just before a Call of the first three, and at each Call of the last.
The function of that Const passes its operand to the shared function, which does
the work of the helper and moves the program counter past the Call. Another entry
can still reach the Call, which stays an ordinary one, and the records of the
helper keep their own functions.

A shared function ends as its records would. It traps without an operand, at the
peak of the operand stack and without room for a return address. The pointer
must stay within its two bytes, and the index below the length. A check of an
index counts only if its Zero leads to a load past the memory. The offset of a
slot has to be from 16 to 65,535. Then the slot lies in the memory, because the
pointer is below 65,536, and apart from the word at 12, where the store leaves
its word as well. Any other offset runs record by record. The check leaves the
index in the word at 4. The WASI adapters follow as functions 13 and 14.

Such a function sets global 3 to the number of its further records: 35, 59, 21 or
50. The run loop charges them in one step, and too little fuel traps as the
first unpaid record would. Halt sets global 3 to 1. Stack slots above the top and
memory after a trap are not part of the result.

The templates of the shared functions and the patterns are packed four bytes to
a word. C0 compiles each literal byte to about five instructions, and the
installed tools and the playground's backend module both pay for them.

The initial 17-page memory holds 1 MiB of user bytes followed by
two stacks of 4,096 words. WASI commands permit growth up to 32 pages for the component adapter. B0 access remains bounded to the first MiB. The budget is five billion B0 instructions.
Host I/O wait time is outside the budget.

The [Wasm tests](../../../../tests/compiler/wasm/) exercise binary
framing, LEB boundaries, the Preview 1 bindings, the signed address bound and pre-emission
rejection. They also run Call and Return programs, including both
4,096-entry stacks and a C0-compiled program, natively and as both
modules in a reference engine, and require the same status and output.
Engine runs with a few units of fuel check every charge above. Cases 17
and 20 fill the table to its maximum size.
For an engine-level check, lower `compiler.b0`, run that module with the
[files of C0](../../../bootstrap/c0/core.files) and `b0_entry.lyr`, joined with
[join.sh](../../../../.x/join.sh), as input, and compare the output bytes to `compiler.b0`. Use an engine supporting at least 65,549 defined and
imported functions when testing the largest valid B0 image.

[convention]: ../../../bootstrap/c0/core/calling-convention.md
