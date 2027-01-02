# Wire extension contracts

[Base execution](semantics.md) · [Pending scenarios](../tests/extensions.md)

[Flat memory and calls](https://github.com/lyren-lang/lyren/issues/3092)
and [numeric, worker and stack profiles](https://github.com/lyren-lang/lyren/issues/3093)
extend the base additively. These are requirements for each reader.
Base modules keep their grammar and observations. Infer required support
from the complete graph before execution. Reject unknown fields and
operations even in dead code. Report a target limitation separately
from malformed input. Include required profiles in artifact identity.
F1 and P2 are independent. Flat F3 needs F0. No profile implies owned
memory, pointer niches or SIMD. The package has [vectors](../../graph/vectors.md) without a
settled profile.

## F0

The [graph package](../../graph/README.md#actions) reads, verifies and runs the six actions
below, and its compilers for WebAssembly and WASI translate them. Each
[lowerer](../../machine/README.md#ranges-of-the-memory) has them as well, but the one for the
Cortex-M3 needs [narrow](../../graph/halves.md) to write `load64` and `store64` with
narrower accesses first. The tools of the package have [`data`](../../graph/data.md), up
to a limit of each that reports no verdict. So do
[all programs](../../system/README.md#start-data), also those for a board. The reader, the verifier and the passes have
[`imports`](../../graph/imports.md), whose page also names the
[start services](../../graph/imports.md#services-of-the-process). Programs for Linux on
all six processors [bind](../../system/README.md#imports) those with the origins `linux`
and `start`, programs for macOS bind those with the origin `start`, and programs for
Linux on all six processors and for macOS leave those with
the origin `c` to [a linker](../../system/README.md#functions-of-c), without a callback. The compiler for WebAssembly calls those from `"wasm"`, with the
[rules of an instance](../../graph/imports.md#in-webassembly), and the compiler for WASI
calls those from `"wasm"` (WASI Preview 1) and binds those from `"start"`. The interpreter
answers `inconclusive import`, and each compiler and lowerer `unsupported imports` for an
origin that it does not take.

Each reader takes up to 65536 pages, and so do the compiler for WebAssembly and all lowerers for
Linux and macOS. The compiler for WASI declines 65536 as `unsupported memory` if the module
reads, writes or imports argument start services (`argc`, `arg_size`, `arg_copy`), since the
exchange with the host has a page of its own. A lowerer for a board declines what the board
does not have. The interpreter has room for 214 pages and reports no verdict on a larger memory.

Use 1 through 65536 fixed pages of 65536 bytes for a declared memory.
An initial backend may admit only 16384. Wasm32 subtracts all private
pages from 65536 before testing capacity. Extend unsigned i32 addresses
and lengths before adding in at least 64 bits. Test end <= capacity,
including for zero length. Never narrow the exclusive end.

When present, data is a nonempty array of [address, hex] pairs in
increasing order with disjoint ranges in declared memory. Hex strings
contain nonempty lowercase octet pairs, at most 16777216 decoded bytes
in total. Validate every segment before instantiation. Start from zeros
and apply data once. Relocations and internal imports belong to the
linker. Resolve them to final offsets and definitions before validation.

Use the base address and store operand order. load16 zero extends to i32,
store16 takes the low half of i32. load64 and store64 use i64. Ordinary
accesses permit unaligned little-endian words. copy(dst,src,n) behaves
as if it snapshots the source. fill(dst,value,n) repeats the low octet.
All operands here are i32. Check all ranges before the first write.
A bounds trap changes no byte. This grants no cross-thread atomicity.

An optional nonempty imports list declares unique function names in the
ordinary function namespace. Its parts in order are name, origin, inputs,
results, reach and an optional stack. Use exact boundary types and at most one scalar result,
or for a symbol of C the [parts of one record](host.md#31-types-at-the-boundary).
Resolve all imports before starting. Bind `linux n` to the selected
Linux syscall ABI with up to six integer inputs and a signed i64 result,
`c "symbol"` to a declared target C symbol, `wasm "module" "name"` to a
typed Wasm import including WASI Preview 1, and `start service` to
an explicitly provided process service. Darwin uses declared platform
stubs or C symbols. Never introduce implicit libc linkage. `!args` permits
only declared argument ranges during the call with no callback. Require
`!memory` for any other access and for retention: it permits all of the flat
memory, during the call and after it, with no callback. Require `!all` for
possible callbacks or unknown reach. A stack of 1 to 2147483647 bytes is a
promise of a C symbol alone: it and all that it calls take no more of the
stack on which it runs. A target with a checked stack refuses a C symbol
without it, and a program that cannot get the largest one stops before its
first call. With `!args` an unannotated integer
grants no range. Audit these promises at the boundary.

A process receives a fresh instance. Start services expose argc, indexed
argument byte lengths and checked byte copies without trailing NUL.
Invalid indices or destinations trap before copying. Process exit consumes
i32, exposes its low eight bits on POSIX and never resumes. A library
keeps one instance per load including across callback reentry. C exports
use target C adapters with matching signatures. Every external entry
starts with fresh logical room. Bound reentry separately. A trap stops
the instance and precludes further entry.

## P2

`fn(inputs) → results` is a non-null internal function signature.
`&@name` names a resolved function. `(r)(a)` takes that reference
and matching inputs, tail_ref also requires the caller's result list.
Validate signature equality before lowering. No integer casts or unchecked
table slots. Keep the environment a separate argument. Use typed Wasm
tables with checked dispatch or native code addresses. A C callback uses
an explicit ABI thunk with a proven lifetime. Never export an internal
address as a C function pointer.

The reader, the verifier, the interpreter and the passes have these
[references](../../graph/references.md). A `ref` to an import and an export that takes or
gives a reference are invalid. The compilers for
[WebAssembly and WASI](../../graph/references.md#in-webassembly) translate them with a table,
and the lowerers for all processors but the [Cortex-M3](../../graph/references.md#on-a-processor)
with code addresses. The lowerer for the Cortex-M3 answers `unsupported type` or
`unsupported instruction`.

## F1

The reader, the verifier, the interpreter and the passes have [these
floats](../../graph/floats.md). So have the compilers for
[WebAssembly and WASI](../../graph/floats.md#in-webassembly) and the lowerers
for all processors but the [Cortex-M3](../../arch/thumbv7m/README.md#floats), which has no
instruction for floats. That lowerer answers `unsupported type` or `unsupported
instruction`.

Use binary32 and binary64 with gradual underflow. Round floating-point
results to nearest, ties to even. Round add, subtract, multiply, divide
and square root once at result width. No contraction or reassociation.
Arithmetic NaNs become 7fc00000 or 7ff8000000000000. Loads, stores and
reinterpretation preserve every bit.
Signed zeros compare equal. Unordered comparisons are false except
inequality. Convert integers directly at destination precision.

The only conversions from a float to an integer are `to_u` (unsigned)
and `to_s` (signed). Both round toward zero and take no rounding mode.
They trap on a nonfinite input or if the rounded integer falls outside
the destination range. Thus `to_u` gives 0 for −0.75 and traps for −1.

For other directions the front end rounds to an integral float first.
In [Lyren](../../../lyren/.x/spec/15-numeric.md) this step applies to
`floor`, `ceil` and `nearest` (ties to even). `trunc` already rounds
toward zero. For a fallible conversion, check finiteness and the range
of the rounded value and branch on failure before issuing `to_u` or `to_s`.
For example, `floor` rounds −0.75 to −1, outside the unsigned range.

On x64 use scalar SSE2, on AArch64 scalar FP and on RISC-V the matching
F or D extension when available. Establish the rounding and subnormal
mode and restore foreign state at boundaries. Wasm and native backends
must normalize NaN results explicitly when hardware permits alternatives.
Use a verified equivalent or decline unsupported targets.

## Flat F3

Spawn a typed entry with transferred arguments and shared instance memory.
Success publishes preceding actions to the worker and returns one join
handle. Failure starts no work. Join consumes the handle once and acquires
all completed worker actions. Retain storage through every join, including
cancellation. Serialize stream events. Give each worker its own room.

Apply [the memory model](../../../lyren/.x/spec/22-memory.md) to all
threads including host callbacks. Check bounds and natural alignment
before atomic access at widths 8, 16, 32 or 64. Loads allow relaxed,
acquire or seq_cst. Stores allow relaxed, release or seq_cst. Exchange,
integer add/subtract, bitwise and/or/xor, signed and unsigned minimum
and maximum, and strong compare-exchange allow all five orders including
acq_rel. Compare the low bits at the access width with the specified
signedness. Even when the old value wins, the operation is a read-modify-write. Return the previous word,
plus success for compare-exchange. Arithmetic wraps at access width.
Failure is a load, never release or acq_rel, and no stronger than the
load part of success. Fences forbid relaxed. Preserve modification
order and synchronization across lowering. The interpreter stops with
`race N` on a detected race, including conflicting unordered atomic
accesses that overlap only in part. This is a separate outcome from a
trap or verifier refusal. Compilers need no race detector and must obey
the [host rules](host.md#4-threads). Never speculate a new conflicting access.

[Flat volatile access](types.md#22-device-mappings) names a mapping, a
constant byte offset and an unsigned dynamic `i32` offset. Check the whole
range without wrapping. Refuse a forbidden width, direction or invalid
constant offset. A dynamic bounds or alignment violation traps before
access. Preserve exactly one ordered device access at the requested
width. It supplies no synchronization. After checking the address, an
interpreter without a [reply of the device](../../graph/wire.md#in-the-interpreter)
answers `inconclusive`. A target without the mapping refuses the profile.

The [atomic forms](../../graph/atomics.md) and fences work on flat memory,
including signed and unsigned minimum and maximum. See
[threads](../../graph/threads.md) for interpreter and target support.
Handles remain checked `i32` values. The verifier, the interpreter, the
passes and the tools for the text know [volatile access](../../graph/wire.md#device-mappings).
Of the targets only the [board](../../graph/wire.md#on-a-board) has mappings, with
accesses of up to 32 bits. These decisions continue [#3537](https://github.com/lyren-lang/lyren/issues/3537).

## M2

Preserve [charge observations](semantics.md#charges), including modular
leave. For each worker prove a bound on simultaneous physical frames
after register allocation. Include alignment, spills, outgoing arguments,
runtime calls and bounded uncharged paths. A charged cycle must reserve
before growth and keep its charge until unwind. Use a conservative maximum
bytes per outstanding charge plus fixed overhead, or a tighter checked
bound. Tail transfers reuse storage. Unbalanced credits, zero-cost
cycles and callbacks need an independent bound or a checked explicit
stack. Otherwise decline the lowering before launch. Reserve the bound
plus separate guard space and probe as required. A failed enter must
trap before physical growth. No admitted depth may touch the guard.

[Programs for Linux and macOS](../../machine/README.md#the-bound-of-the-stack) do this for
modules that state a `room`. The stack of any other module, and of every module on a board, is
the checked explicit stack from above: the code compares each frame with its end before it
grows, or a frame that does not fit faults below it. The caller of the lowerer can
[state its size](../../machine/README.md#the-size-of-the-stack). Functions for C still have
one of a fixed size.
