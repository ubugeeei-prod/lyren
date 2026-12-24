# Lowering pipeline · 2

[← 20-lowering](20-lowering.md) · [Contents](README.md) · [20-lowering-03 →](20-lowering-03.md)

[Extension proposal](contracts.md#extension-proposal) · “Wire v1” here denotes the proposed format · Part 2 of 4

## 6. Stage 3: instruction selection

**Input.** Call-lowered LIR, the target descriptor, the target feature set,
the pattern table, the cost model, and the optimization profile.

**Output.** Machine IR. Machine IR contains target instructions, virtual
registers, explicit definitions and uses, flag definitions and uses, memory
operands, basic block labels, call and return instructions, and fixups. Each
machine instruction carries the LIR source position, the wire offset, the
required feature set, and the trap code if it can trap.

**Preconditions.** Calling-convention lowering succeeded. Every LIR operation
has at least one legal target pattern. The target's trap and ordering rules
are known. The register constraints of the ABI are known. The pattern table
is complete for the closed v1 instruction set.

**Postconditions.** Each selected target sequence simulates the source
transition, or a finite sequence with a decreasing stutter measure. Traps are
preserved with the same code and the same position in the observable event
order. Effects, state use, memory ordering, volatile and device events, and
divergence are preserved. No memory access is added beyond the source access
and the internal stack or spill access. The ABI and register constraints are
satisfied. Every virtual register is defined once. Every flag use is dominated
by its definition. Every selected instruction's required features are declared.
Unsupported target semantics are rejected with V706.

**Failure policy.** Instruction selection is a required stage. A candidate
pattern that fails validation is rejected and the next candidate is tried; if
no candidate validates, the stage fails and publication is blocked. A
recognized target feature that is not implemented and is required by a
selected pattern is rejected with V706. A module that uses a feature not
declared is rejected with V711. A budget exhaustion blocks publication.

### 6.1 Simulation relation

The simulation relation `R-value-equivalence-v1` relates a source LIR state
and a machine state. At every source instruction boundary, each live source
SSA value is represented by a virtual register, a memory temporary, or a
spill slot in the machine state. The relation maps the machine's memory to the
source's origins up to a lifetime-preserving injection; the machine's stack and
spill slots are internal and are not part of the source's observable memory.
Flags are auxiliary state: they are not source values, and a machine sequence
must define or kill every flag it uses before a use.

A selected sequence may take more than one machine step for one source
transition. The stutter measure is the number of remaining machine
instructions in the selected sequence. Each machine step decreases the
measure, and the sequence ends at the next source boundary. A sequence may not
stutter indefinitely. A sequence that cannot be decomposed into a finite
decreasing measure is rejected.

The simulation obligations are:

1. **Values.** Every source result is represented by the machine result at the
   next source boundary. Every source operand is read from the machine state
   that represents it. Narrow values are narrowed or extended according to the
   source type.
2. **Traps.** If the source transition can trap with code C, the machine
   sequence traps with C at the corresponding position in the observable event
   order. If the source transition cannot trap, the machine sequence does not
   trap, except for the resource traps T19 and T20 admitted by the resource
   contract.
3. **Effects.** Every source effect occurs in the same order. A volatile or
   MMIO access is not merged, reordered, or removed. A fence or atomic
   ordering is preserved. A trace, dynamic call, GC barrier, GC safepoint,
   exception throw, catch, or cleanup, and external event is preserved.
4. **Memory.** The source access and the machine access cover the same bytes
   with the same alignment and the same permission. The machine does not add a
   memory access beyond the source access and the internal stack or spill
   access. The internal stack or spill access is not observable by the source
   program.
5. **Divergence.** A source execution that diverges has a machine execution
   that diverges. A source execution that terminates does not become divergent
   unless the machine exhausts a resource contract.
6. **Features.** Every machine instruction's required feature set is a subset
   of the target feature set. A feature variant body uses only features in its
   variant feature set, and a feature check does not license a feature outside
   the checked variant.
7. **ABI.** The machine sequence satisfies the register constraints, the stack
   alignment, the callee-saved contract, and the argument and result locations
   of the calling convention, including vector, wide, view, collection, GC,
   exception, dynamic, and dispatch values.

### 6.2 Selection patterns

The pattern table is a deterministic list. Each entry has a pattern identity,
the source opcode and operand types, the target sequence, the required target
features, the side conditions, the trap map, the stutter measure, the proof
rule, and the checker revision. The following entries show the pattern form
and the obligations for the instruction groups that define traps, features,
and ordering.

| Source operation | x86-64 pattern | AArch64 pattern | Wasm32 pattern | Requirements and traps |
| --- | --- | --- | --- | --- |
| `add`, `sub`, `mul` (wrapping) | `add`, `sub`, `imul` | `add`, `sub`, `mul` | `i32` or `i64` add, sub, mul | No trap. |
| `udiv`, `urem` | `xor` + `div` with zero check | compare + `udiv` with zero check | `i32.div_u`, `i32.rem_u` with zero check | T1. |
| `sdiv`, `srem` | checks + `idiv` | checks + `sdiv` | checks + `i32.div_s`, `i32.rem_s` | T1, T2. |
| `shl`, `lshr`, `ashr` | shift + range check | shift + range check | shift + range check | T3. |
| `icmp` | `cmp` + `setcc` | `cmp` + `cset` | `i32.eq`, `i32.lt_s`, `i32.lt_u` | No trap. |
| `fcmp` | `ucomis` + `setcc` | `fcmp` + `cset` | `f32` or `f64` comparison | No trap; NaN predicates. |
| `select` scalar | `cmov` | `csel` | `select` | No trap. |
| `select` aggregate | branch + copy | branch + copy | branch + copy | No inactive load. |
| `load` checked | guards + `mov` | guards + `ldr` | guards + `i32.load` or `i64.load` | T4, T5, T6, T7, T8, T9, T13, T16. |
| `store` checked | guards + `mov` | guards + `str` | guards + `i32.store` or `i64.store` | T4, T5, T6, T8, T9, T13, T16. |
| `copy` | guards + `rep movs` or loop | guards + loop | guards + `memory.copy` or loop | T4, T5, T6, T7, T8, T9, T21. |
| `fill` | guards + `rep stos` or loop | guards + loop | guards + `memory.fill` or loop | T4, T5, T6, T8, T9. |
| `atomic_load`, `atomic_store` | `mov` with ordering | `ldar`, `stlr`, or `ldxr`/`stxr` | `i32.atomic.load`, `i32.atomic.store` | T4, T5, T6, T8, T9, T14; `threads` on Wasm. |
| `atomic_rmw` | `lock` operation or `lock cmpxchg` loop | LSE or load-linked/store-conditional | `i32.atomic.rmw` | T4, T5, T6, T8, T9, T14; `cx16` for `i128` on x86-64; `threads` on Wasm. |
| `cmpxchg` | `lock cmpxchg` | `cas` or loop | `i32.atomic.rmw.cmpxchg` | T4, T5, T6, T8, T9, T14. |
| `fence` | `mfence` or `lfence`/`sfence` | `dmb` | `atomic.fence` | No trap. |
| `fadd`, `fsub`, `fmul`, `fdiv` | `addss`/`addsd`, and the matching operations | `fadd`, `fsub`, `fmul`, `fdiv` | `f32` or `f64` operations | Baseline features. |
| `fma` | `vfmadd` or private helper | `fmadd` | exact software sequence | `fma` and `avx` enable the hardware sequence on x86-64; AArch64 baseline; Wasm32 exact software. |
| `f16` arithmetic | software sequence | `fadd`/`fmul` and the matching half-precision operations | software sequence | `fp16` on AArch64; software on x86-64 and Wasm32. |
| `frem` | exact helper | exact helper | exact helper | No libc. |
| `fptoui`, `fptosi` | convert + range check | convert + range check | software + range check | T13. |
| `ptr_add`, `ptr_sub` | `lea` or `add` | `add` | `i32.add` | T2, T4. |
| `enum_payload` | tag compare + branch | tag compare + branch | tag compare + branch | T12. |
| `br` | `jcc`, `jmp` | `b.cond`, `b` | `br_if`, `br` | No trap. |
| `switch` | jump table or branch tree | jump table or branch tree | `br_table` | No trap. |
| `call` | `call` | `bl` | `call` | Callee effects and traps. |
| `call_indirect` | `call` after null check | `blr` after null check | `call_indirect` with table type check | T8, T13. |
| `tailcall` | restore frame + `jmp` | restore frame + `b` | `return_call` with `tail-call`, else V706 | No stack growth. |
| `trap` | target trap sequence | target trap sequence | `unreachable` | Same code. |
| `diverge` | nonreturning loop | nonreturning loop | `loop` with `br` to itself | No return. |
| vector lane operations | SSE/AVX/AVX-512 sequence | NEON/SVE sequence | `v128` sequence with `simd128` | Feature per pattern; exact lane semantics. |
| vector load/store, unaligned | vector move or split lanes | NEON/SVE load or store | `v128.load`/`store` or split | T4, T5, T6, T8, T9; alignment mode recorded. |
| vector reduction, shuffle | horizontal sequence | NEON/SVE sequence | `v128` sequence | Feature per pattern; deterministic. |
| wide integer arithmetic | lane sequence | lane sequence | `i64` lane sequence | Exact modulo semantics; T1, T2, T3. |
| `f128` arithmetic | software sequence | software sequence | software sequence | Exact binary128 rounding. |
| `fin` range check | compare and branch | compare and branch | compare and branch | T38 on out-of-range. |
| `slice`/`span` access | pointer and length guards | pointer and length guards | offset and length guards | T4, T5, T6, T8, T9; T21 for overlap. |
| GC store, root, barrier | barrier sequence | barrier sequence | barrier sequence | T30 on missing barrier; GC effect. |
| GC safepoint | call or inline check | call or inline check | call or inline check | Stack map; T30 on root violation. |
| `throw`, `catch`, `landingpad` | unwind call and landing pad | unwind call and landing pad | Wasm tag and `try_table` | T29 on `nounwind` violation. |
| dynamic call | PLT/GOT sequence | PLT/GOT sequence | module import | T32 on unresolved dynamic symbol; Mach-O uses stub/lazy pointer and PE uses IAT. |
| feature check and dispatch | mask test and table branch | mask test and table branch | mask test and table branch | T33 on no matching variant. |

The pattern table may select a shorter sequence when the target features
allow it. The selection is deterministic and uses the cost model of section
13. A pattern that introduces a trap where the source has none is rejected
unless the trap is T19 or T20 admitted by the resource contract. A pattern
that removes a source trap is rejected unless the trap is proven unreachable
by the verifier. A pattern that changes the order of volatile, MMIO, atomic,
trace, or external events is rejected.

### 6.3 Traps and flags

Every trap code T0 through T38 is represented in the target. A target trap is
materialized as a trap block that records the code and terminates the
execution. The trap block is shared per function and code when it is
semantically identical; sharing must not change the observable order. A trap
occurs before any mutation caused by the trapping instruction. A store that
checks bounds, alignment, permission, and encodability traps before the first
byte is written. A `copy` with `overlap false` traps before the first byte is
copied. A conversion traps before the result is used.

Flags are target state, not source values. A machine instruction that defines
flags records a flag definition; a machine instruction that uses flags records
a flag use. The register allocator treats flags as a register class with fixed
definitions. A flag value that is live across a call is not preserved unless
the target ABI preserves it; the selector must not create such a live range.
The selector must not assume that a flag survives an instruction that clobbers
it.

## 7. Stage 4: register allocation

**Input.** Machine IR, the target register file and register classes, the ABI
constraints, the target feature set, the liveness facts, the resource
contracts, and the budgets.

**Output.** Allocated machine IR and a register-allocation witness. The
allocated machine IR replaces every virtual register with a physical register
or a spill slot. The witness maps every live SSA value at every boundary to a
register or an initialized spill. The witness is evidence; it is stored in
artifact section kind 3 and is not part of the executable.

**Preconditions.** Instruction selection succeeded. The machine IR is
SSA-shaped with explicit definitions and uses. The liveness facts are computed
from the CFG, the block parameters, the call clobbers, and the trap edges. The
target register file, register classes, and fixed constraints are known. The
stack alignment and callee-saved sets are known. The resource contract is
known.

**Postconditions.** Every live SSA value at every boundary is mapped to a
register or an initialized spill. No two interfering values share a register.
Every definition dominates its uses. A value live across a call is in a
callee-saved register or is spilled before the call and reloaded after it. A
value in a caller-saved register is not live across a call. The fixed
argument, result, stack-pointer, frame-pointer, and link registers are
respected. The stack alignment is preserved. The callee-saved contract is
preserved. The frame size is within the resource contract. Spill and reload
traffic preserves the value and does not change observable memory. State and
certificate values are not spilled as ordinary data; they are erased before
this stage, and any remaining state or certificate value is a compiler error.
The trap behavior is preserved. The witness covers every boundary.

**Failure policy.** Register allocation is a required stage. A witness that
fails validation blocks publication. A budget exhaustion (`max_iterations 32`,
`max_registers_per_class 256`, `max_spill_slots 65536`) blocks publication. A
value that cannot be assigned because every register is clobbered and no
spill slot is available is a failure, not a silent drop.

### 7.1 Register classes and fixed constraints

The v1 register classes are:

- **Integer class**: general-purpose registers and the function-reference
  register on Wasm as a table index. The stack pointer and the frame pointer
  are reserved and are not allocatable.
- **Float class**: floating-point registers. On Wasm the float class is the
  `f32` and `f64` local types.
- **Vector class**: vector registers on x86-64, AArch64, and the board with
  `vfp`; `v128` locals on Wasm. A vector value wider than one vector register
  occupies consecutive vector registers or a vector temporary. A mask value
  uses the integer class when its width is at most 64 bits and the aggregate
  class otherwise.
- **Flag class**: condition flags. Flags are not allocatable; they have fixed
  definitions and uses.
- **Local class**: Wasm locals. Wasm has no physical register file; the
  allocator assigns virtual values to locals and spills to the linear-memory
  stack.

Fixed constraints include the argument registers, the result registers, the
hidden result pointer register, the stack pointer, the frame pointer, the link
register, the `X8` indirect result register of `aapcs64`, and the `RCX` shadow
space and hidden result pointer of `win64`. AArch64 reserves `X16` and `X17`
as scratch registers for veneers and helper sequences, `X18` as the platform
register, and `X30` while it holds the link register; none of these is
allocatable for a live value. x86-64 reserves `RSP` and the frame pointer
`RBP`; `R10` and `R11` are available between calls but are argument lanes at
a call boundary. A value that must be in a fixed register is precolored. A
move from a fixed register to another register is inserted at the boundary
and is checked for parallel-move cycles.

The allocator also records every live GC reference in the stack map of the
function. A GC reference that is live across a safepoint is assigned a
location that the stack map can describe: a register, a stack slot, a spill
slot, or a hidden result buffer. A GC reference is never allocated to a
register that the target does not preserve across a call unless the stack map
records the spill. An exception reference and a cont<A,B> handle are
allocated like ordinary pointer values, but they are not spilled across a
`nounwind` boundary. A feature variant's body is allocated independently; the
dispatch table itself is read-only data and is not allocated to registers.

The callee-saved set is the target set of
`abi-and-calling-convention.md` section 4.3. The allocator may use a
callee-saved register for a value that is live across a call; the frame stage
saves and restores the register. The allocator may use a caller-saved register
for a value that is not live across a call. A value that is live across a call
and is not in a callee-saved register is spilled before the call and reloaded
after it.

### 7.2 Live ranges and boundaries

A boundary is a point at which the witness records the location of every live
value. The boundaries are: the entry of a block, the exit of a block, each
instruction before and after it, each call site before and after the call,
each trap site before the trap, and each parallel edge move before and after
the move. A value is live at a boundary if it has a definition that dominates
the boundary and a use reachable from the boundary without an intervening
redefinition.

The witness records for each boundary the set of live values and their
locations. A value that is dead at a boundary is not recorded. A value that is
defined by the instruction at a boundary is recorded after the instruction. A
value that is used by the instruction is recorded before the instruction. A
block parameter is recorded at the block entry and at each predecessor's edge
move. The parallel edge move is simultaneous: all edge operands are read
before any successor parameter is written. The allocator checks that the
simultaneous move does not lose a value and does not clobber a register before
its last use. A move cycle is resolved with a scratch register or a spill slot
of the appropriate class; the resolution is recorded in the witness.

### 7.3 Register-allocation witness

The witness is a deterministic record. It contains:

| Field | Meaning |
| --- | --- |
| `function` | Function identity and signature. |
| `target` | Target identity digest and register file. |
| `mir_digest` | Digest of the machine IR before allocation. |
| `boundaries` | Ordered list of boundaries with the live values at each boundary. |
| `assignments` | For each live value at each boundary, a register or a spill slot. |
| `spill_slots` | Spill slot identifier, size, alignment, and frame offset. |
| `fixed_constraints` | Precolored values and the fixed register or slot. |
| `call_clobbers` | Caller-saved registers clobbered by each call. |
| `callee_saved` | Callee-saved registers used by the function and saved by the frame. |
| `stack_alignment` | Required alignment and the alignment at each call site. |
| `iterations` | Number of allocation iterations used. |
| `budget_used` | Budget fields consumed. |
| `checker_revision` | Verifier and validator revision. |

The witness satisfies the obligations O-REG-1 through O-REG-7 of
`translation-validation.md`:

1. **O-REG-1**: every live value at every boundary maps to a register or an
   initialized spill.
2. **O-REG-2**: simultaneous moves are checked; no value is lost and no
   register is clobbered before its last use.
3. **O-REG-3**: stack alignment and callee-save rules hold.
4. **O-REG-4**: the frame size is within the resource bound.
5. **O-REG-5**: spill and reload traffic preserves the value and does not
   change observable memory.
6. **O-REG-6**: state and certificate values are preserved as values and are
   not spilled as ordinary data unless the target explicitly permits it. In
   v1 they are erased before allocation.
7. **O-REG-7**: the trap behavior is preserved.

The witness is independently validated. The validator recomputes the liveness
facts from the machine IR, checks every assignment, checks every interference
edge, checks every call clobber, checks every callee-saved save and restore,
and checks every spill and reload. A witness that relies on an optimizer
assertion, a sample, or an untrusted hint is rejected.

### 7.4 Spill and reload

A spill slot is allocated for a value that cannot stay in a register. The slot
size is the maximum of 8 bytes and the value's representation size; the
alignment is the maximum of 8 bytes and the value's alignment. `i128` uses 16
bytes and 16-byte alignment. `f16`, `f32`, `f64`, `i1`, `i8`, `i16`, `i32`,
and pointers use an 8-byte slot. An aggregate value is represented by its
memory temporary pointer; a spilled aggregate spills the pointer in an 8-byte
slot, not the aggregate bytes. A spill slot is in the function's stack frame
and is not observable by the source program.

A vector spill uses the vector's full size and alignment, capped by the
target's maximum alignment; a 128-bit vector uses 16 bytes, a 256-bit vector
uses 32 bytes, and a 512-bit vector uses 64 bytes. A wide integer up to 128
bits uses two 8-byte slots; a wider wide integer is represented by its
temporary pointer and spills the pointer. An `f128` uses 16 bytes and 16-byte
alignment on x86-64, AArch64, and Wasm and a 16-byte temporary pointer on the
board. A view class value spills its words in consecutive slots. A GC
reference spill is recorded in the stack map; the spill slot is a GC root
while the reference is live. An exception reference or cont<A,B> handle
spills like a pointer and is recorded in the stack map or the exception
metadata as required.

A spill is emitted after the value's definition and before the first point at
which the register is needed for another value. A reload is emitted before a
use that is not covered by the current register assignment. The spill and
reload instructions must not trap, must not change the value, must not change
the memory ordering, and must not access memory outside the stack frame. A
spill of a pointer preserves the pointer's origin in the translation-validation
record; the runtime bits are stored and loaded, and the verifier's origin
metadata is not written to memory. A spill of a NaN preserves the bit pattern.
A spill of an `i1` preserves 0 or 1. A spill slot is initialized before its
first read; an uninitialized spill is a compiler error.

The allocator minimizes spill traffic with the cost model. A value that is
live across a call prefers a callee-saved register. A value that is used once
after a call may be spilled and reloaded rather than moved to a callee-saved
register when the cost model says the spill is cheaper. The cost model uses
`copy_bytes`, `code_bytes`, `estimated_cycles`, and `work_units`; it does not
use elapsed compilation time. The spill decision is recorded in the witness
and is deterministic.

## 8. Stage 5: stack-frame construction

**Input.** Allocated machine IR, the frame constraints, the stack alignment,
the callee-saved set, the outgoing argument area requirements, the resource
contract, and the target profile.

**Output.** Framed machine IR and a frame layout record. The framed machine IR
contains the prologue, the epilogue, the stack slots, the callee-saved saves
and restores, the outgoing argument area, the stack probes when required, and
the stack limit check. The frame layout record gives every slot's offset,
size, alignment, and purpose.

**Preconditions.** Register allocation succeeded. Every spill slot is known.
The maximum outgoing argument area is known from the call sites. The maximum
stack argument size is known from the calling convention. The target's stack
growth direction, frame pointer rule, and stack limit rule are known. The
resource contract is known.

**Postconditions.** The frame is 16-byte aligned on the 64-bit and Wasm
targets and 8-byte aligned on the board. Every slot is within the frame and
does not overlap another slot. The callee-saved registers used by
the function are saved and restored before every return, including the
tail-call return and the trap path. The stack pointer is restored on every
return path. The outgoing argument area is large enough for every call site
and is 16-byte aligned. The hidden result buffer, aggregate temporaries,
spill slots, local stack allocations, and dynamic stack allocation area are
present. The frame size is within `max_stack_bytes`. The prologue and epilogue
preserve the ABI. A stack overflow traps with T19. The frame layout record is
complete and deterministic. On the board the frame is 8-byte aligned and the
startup stack is the board stack top. Every GC safepoint has a stack map that
describes every live GC reference in the frame. Every exception-capable
function has the frame description and landing-pad metadata required by the
target's unwind model. Every feature variant has its own frame and dispatch
entry. Every dynamic call has its relocation fixup.

**Failure policy.** A frame that exceeds `max_stack_bytes` is rejected with
V815 or a resource-contract failure. A required resource contract that is not
met blocks publication. A dynamic stack allocation that cannot be checked
against the stack limit is rejected with V706. A stack probe that the target
requires and that the backend cannot emit is rejected with V706.

### 8.1 Frame layout

The frame layout is built in the following order. Offsets are relative to the
frame pointer on x86-64 and AArch64, and relative to the stack pointer on
Wasm32. The target's stack grows down on the native targets and down in the
Wasm linear memory.

1. **Incoming stack arguments.** The caller's stack argument area is at
   positive offsets from the frame pointer. The callee reads it but does not
   free it.
2. **Return address.** On x86-64 the return address is at the top of the
   incoming frame. On AArch64 the link register is saved in a slot when the
   function calls another function.
3. **Saved frame pointer.** The previous frame pointer is saved in the
   prologue when a frame pointer is used. v1 uses a frame pointer on the
   native targets and a global frame pointer on Wasm32.
4. **Saved callee-saved registers.** Each callee-saved register used by the
   function has one slot, aligned to the register size.
5. **Local slots.** Local slots hold aggregate temporaries, enum temporaries,
   array temporaries, and `alloc` with kind `stack` whose size is statically
   known. Each slot is aligned to the type's alignment. A zero-sized local
   occupies no slot.
6. **Dynamic stack allocation area.** An `alloc` with kind `stack` whose size
   is dynamic reserves a runtime-sized area below the fixed frame. The size is
   rounded up to 16 bytes. The stack pointer is adjusted by the rounded size
   and checked against the stack limit; a violation traps with T19.
7. **Spill slots.** Each spill slot has the size and alignment of section
   7.4. The slots are ordered by allocation order for determinism.
8. **Outgoing argument area.** The area is the maximum over all call sites of
   the stack argument size, the hidden result pointer if it is passed on the
   stack, the shadow space on `win64`, and the alignment padding. The area is
   16-byte aligned.
9. **Alignment padding.** The total frame size is rounded up to 16 bytes.

The frame pointer is at the top of the frame. On x86-64 the prologue saves the
previous frame pointer, sets the new frame pointer, subtracts the frame size
from the stack pointer, and saves the callee-saved registers. On AArch64 the
prologue saves the frame pointer and the link register, subtracts the frame
size, and saves the callee-saved registers. On Wasm32 the prologue saves the
current stack pointer in the frame, adjusts the global stack pointer, and
stores the saved pointer. The epilogue reverses the prologue and restores the
stack pointer. A function with multiple returns uses one epilogue or a
per-return epilogue with the same restore sequence; the choice is
deterministic.

A frame larger than 4,096 bytes emits a stack probe sequence that touches each
page in order before any access to the frame. A target that provides a stack
limit check uses the check; a hosted target uses the probe and the limit
check. A freestanding target uses the board stack bounds. A probe must not
change the observable event order and must not trap with a code other than
T19.

### 8.2 Resource contract and stack bytes

The frame layout record reports the static frame size, the dynamic stack
allocation high-water mark, the outgoing argument area, the spill slots, and
the stack alignment. The `max_stack_bytes` resource contract is checked
against the high-water mark after register allocation and after frame
construction. A static frame that exceeds the bound is rejected. A dynamic
allocation whose high-water mark cannot be bounded statically requires a
runtime stack check; if the check is not emitted, the resource contract is
not met and publication is blocked. The resource checker does not use elapsed
time or a sample; it uses the frame record and the allocation record.

The prologue checks the stack limit when the function has a dynamic stack
allocation, an unbounded call graph, or a resource contract with
`max_stack_bytes`. The check compares the new stack pointer with the target's
stack limit and traps with T19 before the frame is written. A frame larger
than 4,096 bytes emits a stack probe that touches each page before the frame
is used.

## 9. Stage 6: call-sequence materialization

**Input.** Framed machine IR, the target ABI, the calling conventions, the
callee-saved contract, the stack alignment, and the call sites.

**Output.** Machine code with call sequences and fixups. The output contains
argument moves, hidden result pointer setup, aggregate temporary setup, stack
argument copies, callee-saved save and restore, parallel moves, indirect-call
checks, tail-call jumps, callback pair setup, status output pointer setup,
owned-span release setup, and entry stubs. The output records, for each call
site, whether a tail-call terminator was emitted as a tail call or lowered to
a normal call.

**Preconditions.** The frame is built. The ABI assignment is known. The call
sites are known. The callee-saved contract is known. The stack alignment is
known. The target supports the required call, indirect-call, and tail-call
operations.

**Postconditions.** Every call passes its arguments in the physical locations
of its convention. Every result is received in its physical location. The
hidden result pointer is passed in the correct position. The stack is
16-byte aligned at every call. The callee-saved registers are preserved. The
argument moves do not clobber a live value. A parallel move cycle is resolved
without losing a value. An indirect call checks the function reference for
null and, on Wasm, for the table type. A tail call restores the frame and
jumps; it does not grow the stack. An eligible tail call is emitted as a true
tail call; a tail call with aggregate temporaries, a hidden result buffer in
the caller's frame, or pending cleanup is not tail-position eligible and is
lowered to a normal call followed by a return with the same result list. The
lowering records the choice. A callback is passed as a function reference and
a context pointer, with the context first. A status function receives the
output pointer as its final parameter. An owned span passes the pointer,
length, context, and release function; a pending owned-span release is not
left in a tail position. The entry stub calls `coda_entry` and exits with the
returned status. The state token is compile-time and is not passed to the
stub. A dynamic call uses the target's PLT, stub, IAT, or module import and
records the dynamic symbol version. An exception call records the landing pad
and unwind metadata; a `nounwind` boundary is checked. A GC safepoint records
the stack map and emits the collector check. A feature dispatch call selects
the matching variant and records the feature check. The Mach-O `_main`
wrapper, the PE entry stub, the board startup, and the component WIT entry
are emitted when required.

**Failure policy.** A call sequence that cannot satisfy the ABI, the stack
alignment, or the parallel-move constraints is rejected with V706. A tail call
that is ineligible under `abi-and-calling-convention.md` section 4.6 is
lowered to a normal call, not rejected. A target that has no tail-call
instruction at all rejects the terminator with V706. An indirect call on a
target without the required table or signature check is rejected with V706. A
required fixup that cannot be represented is deferred to stage 7 and rejected
there if it cannot be resolved. A dynamic symbol that cannot be resolved is a
load-time error or V733. An exception crossing a `nounwind` boundary is
rejected with V729. A GC reference that is live across a call without a stack
map entry is rejected with V728. A feature variant with no matching dispatch
entry traps with T33, and an unguarded cross-feature link is rejected with
V732.

### 9.1 Parallel moves and clobbers

Argument assignment is a parallel move: all sources are read before any
destination is written. The lowering checks the move graph for cycles. A cycle
is resolved with a scratch register of the correct class or with a spill slot.
The scratch register must not be an argument or result register that is live.
The resolution is recorded in the call sequence record. A move from a
callee-saved register to a caller-saved argument register does not clobber the
callee-saved register. A move that writes a caller-saved register that is live
across the call is a compiler error; the allocator should have spilled or
moved that value. The call sequence must not rely on a flag value that the
call clobbers.

### 9.2 Calls, tail calls, and indirect calls

A direct call uses the target's call instruction. The callee is identified by
its symbol or its module-local function identity. A direct call to an import
uses the import's symbol and convention. A call to a function with state
effects has no physical state argument or result; the state token is erased.
A call to a function with an aggregate result uses the hidden result pointer
of the convention. A call to a function with a status result receives the
status in the result register and the output pointer in the final parameter.

An indirect call uses the function reference's convention and signature. The
null check traps with T8 before the call. On Wasm, the table type check traps
with T13. The call sequence must not fabricate a function reference from an
integer or a data pointer. A tail call restores the caller's frame, moves the
arguments, and jumps to the callee. The tail call's argument moves must not
overwrite the caller's frame while the callee still needs it. The tail call
does not return to the caller; it returns to the caller's caller. A tail call
to an import uses the import's symbol and convention. A tail call on Wasm32 is
emitted as `return_call` when the `tail-call` feature is declared and is
rejected with V706 when the feature is absent. A tail call on the board uses
the AAPCS32 branch and frame rules. A tail call that carries an aggregate
temporary, a hidden result buffer in the caller's frame, a vector or view
temporary, a pending owned-span, `vec`, handler, cont<A,B>, GC-root, or
other cleanup is not emitted as a tail call: the sequence is a normal call
followed by a return, and the call sequence record marks it lowered.
Ownership of an owned span or `vec` transfers only on the successful `return`
edge, not on a `tailcall` terminator.

### 9.3 Entry stubs and boundary wrappers

The entry stub for a native target calls `coda_entry` with the physical
signature of section 9 of `target-descriptor.md` and exits with the returned
status. The state token is compile-time and is not passed to the stub. The
entry stub does not call libc, does not run constructors, and does not
initialize a runtime. The Wasm `core32` profile exports `coda_entry` directly. The
`wasi_preview1` profile emits a `_start` wrapper that calls `coda_entry` and
returns from `_start`; a nonzero status is passed to `proc_exit` when the
module imports it, and otherwise the wrapper traps. The component profile is
emitted by the v1 backend with a WIT entry and canonical lift/lower wrappers.
The Mach-O executable emits a `_main` wrapper that calls `_coda_entry` and
returns its status. The PE image emits an entry stub that calls `coda_entry`
and `ExitProcess`. The board image places the Coda reset handler named by
`board.startup` at the reset vector; its generated prologue sets `SP`, copies
the data image, and zeroes BSS, its body runs the Coda handler, and its
generated epilogue calls `coda_entry` and halts with the status. A boundary
wrapper for a status function, an
owned span, a callback, or a slice is a binding-level artifact; the core
lowering emits the physical signature and the binding layer generates the
matching declaration and layout assertions from the binding record of
`abi-and-calling-convention.md` section 8.4. The generated declaration
preserves writeability: a read-only slice or span becomes a const-qualified
pointer and a writeable view becomes a non-const pointer.
