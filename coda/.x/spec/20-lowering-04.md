# Lowering pipeline · 4

[← 20-lowering-03](20-lowering-03.md) · [Contents](README.md) · [21-wasm →](21-wasm.md)

[Extension proposal](contracts.md#extension-proposal) · “Wire v1” here denotes the proposed format · Part 4 of 4

## 15. Worked examples

### 15.1 x86-64: stack allocation, store, load, return

The verified Wire v1 function is:

```text
fn @stack_example(%s: state) -> (i32, state)
  cc coda effects { alloc, read, write, trap } inline normal {
  ^entry(%s: state):
    %p, %s1 = alloc ptr<1>, i64 4, align 4, stack, %s
    %v = const i32 7
    %s2 = store i32, %v, %p, align 4, %s1
    %x, %s3 = load i32, %p, align 4, %s2
    return %x, %s3
}
```

**Stage 0.** The module verifies. The `alloc` has a positive size, a power-of-two
alignment, the `stack` kind, and a `ptr<1>` result. The `store` and `load` use
the same origin. The state token is used once on the single path. The effect
set contains `alloc`, `read`, `write`, and `trap`; the `trap` effect is present
because the `alloc`, `store`, and `load` instructions have non-empty Traps
columns.

**Stage 1.** The stack allocation becomes a 4-byte frame slot aligned to 4.
The store and load have statically discharged checks: the origin is the
fresh stack allocation, the range is `[0, 4)`, the alignment is 4, the
permission is read and write, and the store initializes the bytes before the
load. No guard block is emitted. The constant is an `i32` 7. The LIR keeps the
state token.

**Stage 2.** The function uses `cc coda`; it is internal. The state parameter
and state result are erased. The physical signature is `() -> i32`. No
aggregate, no hidden result pointer, no stack argument area.

**Stage 3.** On x86-64 the selection is `MOV32mi` for the store and `MOV32rm`
for the load. The frame slot is not yet placed. The machine IR is:

```text
v0 = frame_slot 4, align 4
MOV32mi v0, 7
v1 = MOV32rm v0
RET v1
```

The store writes exactly four bytes. The load reads exactly four bytes. No
trap is emitted because every check is discharged. The result is in the
integer result lane.

**Stage 4.** The result value `v1` is assigned to `EAX`; `v0` is a frame slot,
not a register. No spill is needed. The witness records the single boundary
and the assignment `v1 -> EAX`. The stack alignment is 16.

**Stage 5.** The frame is:

| Offset from `RBP` | Size | Alignment | Purpose |
| ---: | ---: | ---: | --- |
| `-4` | 4 | 4 | stack allocation slot |
| `-16` | 12 | 8 | alignment padding to 16 |

The prologue saves `RBP`, sets `RBP` to `RSP`, and subtracts 16 from `RSP`.
The epilogue restores `RSP` from `RBP` and pops `RBP`. The frame size is 16.
No callee-saved register is used. No stack probe is needed. The outgoing
argument area is zero.

**Stage 6.** There are no calls. The call sequence is empty. The entry stub is
not emitted because the function is internal.

**Stage 7.** The function has no external symbol and no fixup. The code is
emitted in `.text`. The symbol is local. No relocation is emitted.

**Stage 8.** The emission writes the function bytes. The code artifact is
kind 5. The proof records are kind 3. The source map, if present, is kind 6 and
is unchanged.

### 15.2 x86-64: checked load with guard blocks

The verified function is:

```text
fn @load_param(%s: state, %p: ptr<0>) -> (i32, state)
  cc coda effects { read, trap } inline normal {
  ^entry(%s: state, %p: ptr<0>):
    %v, %s1 = load i32, %p, align 4, %s
    return %v, %s1
}
```

**Stage 0.** The module verifies. The `load` may trap; the function declares
`read` and `trap`. The pointer's origin and bounds are not statically known
from the signature.

**Stage 1.** The load's check chain is:

| Order | Check | Condition | Trap |
| ---: | --- | --- | --- |
| 1 | null | `%p == null` | T9 |
| 2 | live origin | the origin is live | T8 |
| 3 | bounds | `offset + 4 <= allocation size` | T4 |
| 4 | alignment | `%p mod 4 == 0` | T5 |
| 5 | permission | the origin has read permission | T6 |
| 6 | initialization | the four bytes are initialized | T7 |
| 7 | decoding | the four bytes are a valid `i32` | none |
| 8 | device | not a volatile or MMIO access | T16 |

The null and alignment checks are emitted as arithmetic guards. The origin,
bounds, permission, and initialization checks use the target profile's
checked-memory representation. The guard chain precedes the load. A failed
guard traps with its code before the load; the state token is consumed by the
trap block and continues on the successful path. The `i32` load has no
decoding trap because every 32-bit pattern is valid. The load is followed by
the return.

**Stage 2.** The state parameter and state result are erased. The physical
signature is `(ptr<0>) -> i32`. The pointer is passed in `RDI`. The result is
returned in `EAX`.

**Stage 3.** The selection emits the guard chain and `MOV32rm`. The guard
chain has one block per undischarged check. The trap blocks are shared per
function and code. The load is a single four-byte read. The sequence simulates
the source transition; the stutter measure is the number of guard instructions
before the load. No guard writes memory.

**Stage 4.** The pointer and the loaded value are assigned to `RDI` and `EAX`.
No spill is needed. The witness records the boundary before the load and the
boundary after it.

**Stage 5.** The frame has no local slots. The prologue and epilogue are the
minimal frame for the target. The stack is 16-byte aligned at the guard
blocks. The trap blocks do not require a frame restore because they terminate
the execution.

**Stage 6.** No call is present. The trap blocks emit the target trap sequence
with the fixed code.

**Stage 7.** The function has a local symbol and no relocation. The trap
blocks are in `.text`.

**Stage 8.** The code is emitted. The source map maps the load instruction and
the guard blocks to the Wire offsets of the original `load`. The proof record
names the discharged checks and the emitted checks.

### 15.3 Wasm32: two scalar results

The verified function is:

```text
fn @pair(%a: i32, %b: i32) -> (i32, i32)
  cc wasm effects { } inline normal {
  ^entry(%a: i32, %b: i32):
    %c = const i32 1
    %x = add i32 %a, %b
    %y = add i32 %a, %c
    return %x, %y
}
```

**Stage 0.** The module verifies. The target is `wasm32-unknown-unknown` with
`multi-value` in the target features. The function is exported with `cc wasm`.

**Stage 1.** The function is already legal. No checks and no traps. The
constant and the two additions are legal Wasm operations.

**Stage 2.** The physical signature is `(i32, i32) -> (i32, i32)`. The result
list has two scalar results and no aggregate, so the results are returned
directly. The target feature `multi-value` is required and declared.

**Stage 3.** The selection emits `i32.const 1`, `i32.add` twice, and `return`
with two values. The stutter measure is finite. The pattern requires
`multi-value`; the feature is present.

**Stage 4.** The allocator assigns the two parameters and the two results to
Wasm locals. No spill is needed. The witness records the locals.

**Stage 5.** The frame is empty; Wasm has no hardware stack. The linear-memory
stack pointer is unchanged.

**Stage 6.** There are no calls. The export `pair` is emitted with the physical
signature.

**Stage 7.** Wasm indices are resolved: the function index, the type index, and
the export index. No relocation is emitted.

**Stage 8.** The type, function, export, and code sections are emitted. The
Wasm validator accepts the module. The source map, if present, is kind 6. If
`multi-value` were absent, stage 2 would reject the function with V705.

### 15.4 Register-allocation witness example

For a function with a value `v2` that is live across a call, the witness
contains the following records:

```text
function @f
target x86_64-unknown-linux-gnu
boundary entry: v1 -> RDI, v2 -> RSI
boundary before call: v2 live -> spill slot 0 (8 bytes, align 8)
call: clobbers RAX, RCX, RDX, RSI, RDI, R8, R9, R10, R11, XMM0..XMM15
boundary after call: reload v2 -> R10
boundary exit: v3 -> RAX
```

The allocator chose a spill instead of a callee-saved register because the
cost model estimated the spill traffic as cheaper. The witness records the
spill slot's size, alignment, and frame offset. The validator recomputes the
liveness, checks that `v2` is not live in a caller-saved register across the
call, checks that the spill slot is initialized before the reload, and checks
that the reload does not change the value or the trap behavior.

### 15.5 Frame layout example

An x86-64 function that uses `RBX` and `R12`, has two 8-byte spill slots, and
makes a call with 24 bytes of stack arguments has the following frame:

| Offset from `RBP` | Size | Alignment | Purpose |
| ---: | ---: | ---: | --- |
| `-8` | 8 | 8 | saved `RBX` |
| `-16` | 8 | 8 | saved `R12` |
| `-24` | 8 | 8 | spill slot 0 |
| `-32` | 8 | 8 | spill slot 1 |
| `-56` | 24 | 8 | outgoing stack arguments |
| `-64` | 8 | 8 | alignment padding to 16 |

The frame size is 64 bytes. The prologue saves `RBP`, sets `RBP`, subtracts
64 from `RSP`, and saves `RBX` and `R12` in their slots. The epilogue restores
`RBX` and `R12`, restores `RSP` from `RBP`, and pops `RBP`. The stack is
16-byte aligned before the call. The callee-saved registers are restored on
every return path. No stack probe is needed because the frame is below 4,096
bytes.

## 16. Invariants and failure policy

The following invariants hold for every accepted module and every emitted
artifact:

1. Verification precedes legalization, and a rejected module is never lowered.
2. Legalization preserves values, traps, effects, memory ordering, origins,
   divergence, and resource contracts. Every undischarged check is an explicit
   guard in the fixed order of section 4.2.
3. Calling-convention lowering erases the state and certificate lanes and
   assigns every physical location according to the target convention.
4. Instruction selection simulates every source transition with a decreasing
   stutter measure and preserves traps, effects, memory ordering, and
   divergence.
5. Register allocation produces a witness that maps every live value at every
   boundary to a register or an initialized spill. Spill and reload traffic
   preserves the value and the origin.
6. Stack-frame construction produces a 16-byte-aligned frame with disjoint
   slots on the 64-bit and Wasm targets and an 8-byte-aligned frame on the
   board, with callee-saved saves and restores, the outgoing argument area,
   stack probes, and the stack limit check. The frame has the GC stack maps
   and exception metadata required by the target and is within the resource
   contract.
7. Call sequences satisfy the ABI, the stack alignment, the parallel-move
   rules, the indirect-call checks, the dynamic call sequences, the exception
   landing pads, the GC safepoints, the feature dispatch entries, and the
   tail-call rules. An ineligible tail call is lowered to a normal call and
   recorded; a pending owned-span, `vec`, handler, cont<A,B>, GC root, or
   other cleanup is not left in a tail position.
8. Relocation resolves every fixup or records a valid relocation. A static
   model emits no dynamic relocation, PLT, GOT, interpreter, or shared object;
   a dynamic model emits the target's dynamic sections, symbols, versions,
   relocations, and loader data.
9. Emission produces canonical bytes, contains only reachable code and data,
   and embeds no proof term, certificate, compiler state, or package index.
   Debug sections are non-allocatable and do not change the loadable image.
   The source map is a separate artifact.
10. Every stage has a proof record and an independent validation. A required
    stage that fails or exhausts its budget blocks publication. A failed update
    preserves the published module, counters, cache, and model.
11. The target feature set, the target descriptor, the memory profile, and the
    module feature set are part of the identity and of every cache key. The
    same inputs produce byte-identical output on every run and every host.
12. Debug and source-map artifacts are separate from the executable. The
    source map binds the target and module digests. The wire-to-code record is
    evidence in kind 3 and is not a debug artifact in the executable. Debug
    sections are non-allocatable and do not change the loadable image.
13. The internal ABI version is 1 and the target descriptor digest is recorded
    in the 42-byte ABI version record of every ET_REL object, ET_EXEC image,
    ET_DYN image, ELF32 object, raw flash image, Wasm module, component,
    Mach-O object or executable, and PE/COFF object or executable. The ABI
    extension flags and records are present and consistent. A linker or host
    rejects a core mismatch with V718 and an extension mismatch with V735.
    A module has one target feature variant per dispatch entry; modules with
    different feature sets are not merged unless every cross-feature call is
    guarded or dispatched, and an unguarded link is rejected with V732.
14. Every exception, GC, dynamic, debug, component, board, and feature
    dispatch obligation of `abi-and-calling-convention.md` is preserved by the
    lowering stages and recorded in the proof record.
