# B0 to WebAssembly

Join one entry file, [wasm1.lyr](wasm1.lyr) or [wasi1.lyr](wasi1.lyr), with the
modules that it imports and compile the unit with C0. The
result consumes one [B0 image](../../../bootstrap/b0/) from standard input and
writes a WebAssembly binary. It supports programs with one MiB of
[memory](../../../bootstrap/b0/README.md#memory) and rejects an image that
asks for more. Check the process status before using the output. The reader
validates all records before emission,
including unreachable instructions. The limit is 65,536 instructions. A
longer image ends with exit 1 after the line `image limit`.
[lower.lyr](lower.lyr) holds the validation and the lowering both targets share,
and [templates.lyr](templates.lyr) the function bodies that every module has. Each
entry file holds its target's types, imports, memory and exports, its
Read and Write bodies and its generator, so neither emitter carries the
other target's code. What a module may take of its host and give to it is
decided by the [boundary modules](abi/README.md).

On Linux x86-64, run these commands from the repository root. Check each command before continuing.

```
set -e
work=$(mktemp -d)
seed=lyren/bootstrap/b0/mlir/linux0.static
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
branch target is the shortest signed LEB of the B0 operand, and a direct
call's function index the shortest unsigned LEB, so each body's size
follows its operand.

C0 reads every local through a 31-record word load and writes it through
a 61-record word store, both placed after the entry Jump and both
running straight to their Return. A record that starts either exact
sequence lowers to one function that does the whole helper: it pops its
operands, makes the checks of the helper's records, stores or pushes the
word, then returns to the saved address. It traps on an empty operand
stack, a peak of three operands above it, a byte at or past 1 MiB, a
stored offset above 255 or a Return without an address. The store
reloads both frame bytes before each byte it writes, so a store that
changes them moves its next byte, as the records do. The records after
the first keep their own functions for any other entry.

C0 enters every frame with six records on byte 0: Const 0, Dup, Load,
Const 1, Add and Store. It leaves with Sub in place of Add and then
returns, seven records. A record that starts either sequence lowers to
one function that checks the peak of three operands and stores the new
frame byte through the octet check. The enter then moves the program
counter past its other five records, and the leave returns through the
saved address. Entering past frame 255 or leaving frame 0 traps, as the
Store would. A leave without its Return runs record by record.

A Call whose target starts either helper pushes its return address and
calls that helper's function directly, so the helper's first record
needs no dispatch of its own. A Call of any other record stays an
ordinary Call. The emitter decides each record's function once, before
it sizes the code: one pass finds where a helper or step starts, which
only a Const can, and a second gives each Call its target's choice.

C0 pushes the local's offset with a Const just before every such Call.
That Const's function does the whole call: it passes its operand to
shared function 9 for the load or 10 for the store, which makes the
helper's checks and one more for the return address the Call would
save, reads or writes the word without pushing the offset or the
address, and moves the program counter past the Call. The load traps
when the word's first or last byte lies at or past 1 MiB, after the
same wrapping addition as the records. Only a direct entry reaches the
Call then, so it stays an ordinary Call, whose target still runs the
helper as one function, and a Call with no such Const keeps its direct
call. A Const that starts a helper or step keeps that body. The WASI
adapters follow as functions 11 and 12.

Such a function sets global 3 to the number of its further records: 30,
60, 5 or 6, 31 or 61 after a direct call, or 32 or 62 for a whole call.
The run loop charges them in one step, and too little fuel traps as the
first unpaid record would. Halt sets global 3 to 1. A local read or
write costs one dispatch instead of 33 or 63, and a frame with its
Return costs two instead of 13. Stack slots above the top and memory
after a trap are not part of the result.

The templates of the shared functions, both helpers, both frame steps
and both direct calls are packed four bytes to a word in
[templates.lyr](templates.lyr). C0 compiles each literal byte to about five
instructions, and the installed tools and the playground's backend module
both pay for them.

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
For an engine-level check, use the [C0 core](../../../bootstrap/c0/core/) files.
Lower `compiler.b0`, run that module with [the core sources](../../../bootstrap/c0/core/), LF and `b0_entry.lyr`
as input, and compare the output bytes to `compiler.b0`. Use an engine supporting at least 65,547 defined and
imported functions when testing the largest valid B0 image.
