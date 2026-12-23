# Coda cookbook: Lyren source to Coda IR to Wasm and x86_64

This file is part of the Coda Wire v1 cookbook. It follows one small Lyren
function through elaboration, evidence erasure, Coda IR v1 verification,
ABI lowering, Wasm lowering, and x86_64 lowering. Every listing is complete
at its stage: the Lyren declaration, the complete Coda module, the complete
Wasm function and module fields, the complete x86_64 function, the
verification result, the effect and trap analysis, the ABI signatures, and
the execution results.

The Lyren contract is in
[32-toolchain.md](../../../../lyren/.x/spec/32-toolchain.md), especially the
"Lowering and Coda" section. The Lyren evidence and usage rules are in
[10-elaboration.md](../../../../lyren/.x/spec/10-elaboration.md) and
[21-resources.md](../../../../lyren/.x/spec/21-resources.md). The Coda rules are
in [MASTER-LEDGER.md](../MASTER-LEDGER.md), the Wire v1 files under
`02-ir-v1`, the memory and effect files under `03-memory-and-effects`, the
verification files under `04-verification`, and the target files under
`05-targets-and-abi`.

The Coda function is intentionally small so that every stage can be read
without a tool. The example still contains the three facts that matter for a
real lowering:

1. a Lyren ownership obligation for a local mutable place, lowered into a
   Coda stack allocation with automatic lifetime;
2. a Lyren proof binder with explicit zero runtime use, erased before the
   Coda module is built;
3. a Coda state token that orders the read and write effects and is erased
   from the physical ABI at the external boundary.

## 1. The Lyren source

The source declaration is:

```lr
let bump :=
  | (delta : u32) {h @ 0 : delta < 100} : u32 -> (
    let cell = mut 0;
    cell = cell + delta;
    cell
  )
```

The declaration has one explicit parameter `delta` of type `u32` and one
implicit proof binder `{h @ 0 : delta < 100}`. The quantity annotation `@ 0`
is an explicit zero runtime-use bound: the caller supplies the proof at the
source level, the proof is checked before erasure, and the runtime call has
no proof argument. The body introduces a local mutable place `cell`
initialized to `0`, updates it with `cell + delta`, and returns the final
value of `cell`.

The source-level checks are:

- **Typing and usage.** `delta` is a `u32`; `0` and the result of `cell +
  delta` are `u32`; the final `cell` reads the place after it has been
  initialized. The place is written only through its exclusive access.
- **Proof.** The implicit binder `h` is an inhabitant of the proposition
  `delta < 100`. The body does not use `h` at runtime; the proof is a
  caller-side obligation that discharges the domain restriction. The proof is
  not a runtime value and is not a Coda certificate.
- **Ownership and destruction.** The local place `cell` is owned by the
  function's frame. It is initialized before the first read, used exactly
  once on each path, and dropped at the end of the scope. The function
  returns a copy of the final value, not the place itself.
- **Effects and erasure.** The source has no external effect; the arithmetic
  and the local mutation are internal. The evidence `h` is irrelevant to the
  retained computation, so it is erased. The local mutable place is retained
  as a runtime value because the update is observable in the returned
  result. The erasure preserves the strict evaluation order of the
  initializer, the update, and the final read.

The source-level interface records the erased proof binder and the retained
parameter. A caller that supplies a proof that does not hold is rejected by
the Lyren checker. A caller that supplies a valid proof sees the runtime
signature `(delta : u32) -> u32`. The proof is not part of the runtime
signature and is not part of the C ABI.

## 2. The erased runtime function

After elaboration and evidence erasure, the retained function is:

```lr
let bump :=
  | (delta : u32) : u32 -> (
    let cell = mut 0;
    cell = cell + delta;
    cell
  )
```

The proof binder `{h @ 0 : delta < 100}` is gone. The local place `cell` is
retained. The source-level type `u32` is a 32-bit unsigned value; Coda has
`i32` as a 32-bit two's-complement bit pattern. The frontend maps `u32` to
`i32` and records the unsigned interpretation at the source boundary. Coda
integer arithmetic is defined on bit patterns; `add` wraps modulo 2^32, which
is the source `u32` addition behavior. The erased proof is the caller's
obligation that the mathematical sum fits the source domain; Coda does not
receive the proof and does not insert an overflow check.

The erased function is the input to the Coda lowering. The lowering is not a
Coda pass; it is the frontend adapter that converts the retained Lyren values
and cleanup paths into Coda IR. The adapter preserves the source evaluation
order: initialize `cell`, read `cell` and `delta`, add, write `cell`, read
`cell`, return. The adapter does not introduce a Coda certificate or a Coda
trap for the erased proof.

## 3. The complete Coda IR v1 module

The x86_64 module is:

```text
module @bump_module {
  features { "coda.v1.core", "coda.v1.memory" }
  target {
    triple "x86_64-unknown-linux-gnu"
    endian little
    pointer_width 64
    features { "sse2" }
    address_spaces {
      address_space 0 generic 64 little,
      address_space 1 stack 64 little,
      address_space 2 heap 64 little,
      address_space 3 global 64 little,
      address_space 4 function 64 little,
      address_space 5 constant 64 little,
      address_space 6 thread_local 64 little,
      address_space 7 device 64 little
    }
    calling_conventions { coda, c, sysv64 }
    stack_alignment 16
    max_alignment 64
    object_format elf64
    reloc_model static
    code_model small
    freestanding false
    dynamic_linking none
    dynamic_loader none
    symbol_versioning elf
    unwind_model itanium
    gc_model tracing
    debug_model dwarf
    feature_dispatch function
  }
  memory_profile @single_thread {
    model single_thread
    allow_atomics false
    allow_mmio false
    allow_volatile false
    thread_scope thread
  }
  fn @bump(%s: state, %delta: i32) -> (i32, state) cc c effects { alloc, read, write, trap } inline normal {
    ^entry(%s: state, %delta: i32):
      %p, %s1 = alloc ptr<1>, 4, align 4, kind stack, state %s
      %zero = const i32 0
      %s2 = store i32, %zero, %p, align 4, state %s1
      %v, %s3 = load i32, %p, align 4, state %s2
      %sum = add i32 %v, %delta
      %s4 = store i32, %sum, %p, align 4, state %s3
      %r, %s5 = load i32, %p, align 4, state %s4
      return %r, %s5
  }
  export @bump
}
```

The module has one target descriptor, one memory profile, one function, and
one export. The function has one block, the entry block, with two parameters
matching the Coda signature. The block ends with exactly one terminator,
`return`. The function has a state parameter first and a state result last,
which is the Coda state convention for a function with state effects. The
value names `%s`, `%delta`, `%p`, `%zero`, `%v`, `%sum`, `%r`, `%s1`, `%s2`,
`%s3`, `%s4`, and `%s5` are unique across the function.

The instruction sequence is the direct lowering of the erased Lyren
function:

- `alloc ptr<1>, 4, align 4, kind stack, state %s` creates a fresh stack
  origin in address space 1. The allocation is the lowered local place
  `cell`. Its lifetime ends at the function return. The `state` operand is
  the incoming token `%s`; the results are the pointer `%p` and the new token
  `%s1`.
- `%zero = const i32 0` is the initial value of the place.
- `%s2 = store i32, %zero, %p, align 4, state %s1` initializes the four bytes
  of the place and marks them initialized.
- `%v, %s3 = load i32, %p, align 4, state %s2` reads the place for the
  update.
- `%sum = add i32 %v, %delta` computes the new value. The addition is
  wrapping; the erased proof is the source-level obligation that the
  mathematical sum fits the source domain.
- `%s4 = store i32, %sum, %p, align 4, state %s3` writes the new value.
- `%r, %s5 = load i32, %p, align 4, state %s4` reads the final value for the
  return.
- `return %r, %s5` returns the value and the final state. The stack origin is
  released by the return; there is no explicit `free`.

The state chain is `%s -> %s1 -> %s2 -> %s3 -> %s4 -> %s5`. Each token is
consumed once and produced once. The stack origin is live from the `alloc`
to the return. The pointer `%p` is the owner of the stack origin and has read
and write authority. The state token carries the authority grant set and the
initialized-byte set. The function's effect set is `{ alloc, read, write,
trap }`: `alloc` is required by `alloc`, `read` by the two loads, `write` by
the two stores, and `trap` by the Traps columns of `alloc`, `store`, and
`load`. The `add` is total and contributes no effect.

## 4. Verification

The v1 verifier accepts the module. It prints no bytes and exits with status
0. The verifier's checks are:

1. The container is a text module; the features, target, memory profile, and
   function are in the canonical declaration order.
2. The target is `x86_64-unknown-linux-gnu`; the endian is little; the
   pointer width is 64; the target descriptor has the baseline feature `sse2`
   and the complete x86_64 address-space and calling-convention sets; the
   object format is ELF64; the relocation model is static; the code model is
   small; the stack alignment is 16 and the maximum alignment is 64; the
   calling conventions `coda`, `c`, and `sysv64` are supported. The descriptor
   declares no dynamic linking, the Itanium unwind model, the tracing GC
   model, the DWARF debug model, and per-function feature dispatch.
3. Address spaces 0, 1, 2, 3, 4, 5, 6, and 7 are declared, which is the
   complete x86_64 profile. Address space 1 (stack) is declared with a 64-bit
   pointer and little endian; address space 6 is the thread-local space of the
   profile and is not used by this module. The allocation in address space 1
   is allowed by the target.
4. The memory profile is `single_thread`; it allows allocation, read, and
   write, and it does not allow atomics, MMIO, or volatile access. The
   function does not use those effects.
5. The function signature has the state parameter first and the state result
   last. The entry block parameters match the function parameters in count,
   order, and type.
6. The entry block has no predecessors; the block has exactly one terminator;
   the terminator is `return`.
7. The value names are unique across the function. The uses of `%s`, `%s1`,
   `%s2`, `%s3`, `%s4`, `%s5`, `%p`, `%zero`, `%v`, `%sum`, and `%r` are
   dominated by their definitions.
8. The `alloc` has a positive constant size, a power-of-two alignment, the
   `stack` kind, and a declared address space. The store and load have a
   memory-storable type, a pointer in a declared address space, an alignment
   at least the natural alignment of `i32`, and a state operand of type
   `state`.
9. The state token is used exactly once on the single path. The `alloc`
   produces `%s1`, the first store consumes `%s1` and produces `%s2`, the
   first load consumes `%s2` and produces `%s3`, the second store consumes
   `%s3` and produces `%s4`, the second load consumes `%s4` and produces
   `%s5`, and the return consumes `%s5`. No state is duplicated or dropped.
10. The function's effect set covers every instruction. The `alloc` requires
    `alloc`; the stores require `write`; the loads require `read`; the
    Traps columns of `alloc`, `store`, and `load` require `trap`.

The verifier's definite-violation analysis discharges the stack allocation's
size, alignment, and address-space checks and the accesses' origin, bounds,
alignment, permission, and initialization checks. The function still
declares `trap` because the declared effect set is a contract; the backend
may omit the checks that the verifier proved, but the effect declaration
remains a superset of the body's effects. The verifier does not execute the
module, does not run fuel, and does not decide whether the erased proof
holds. The proof is a Lyren obligation, not a Coda obligation.

## 5. The ABI and the physical signature

The Coda signature is `(state, i32) -> (i32, state)` with `cc c` and effects
`{ alloc, read, write, trap }`. The `c` convention resolves to `sysv64` on
`x86_64-unknown-linux-gnu`. The physical ABI signature is obtained by removing
every `state` lane:

| Layer | Signature or mapping |
| --- | --- |
| Lyren source | `(delta : u32) {h @ 0 : delta < 100} -> u32` |
| Lyren erased | `(delta : u32) -> u32` |
| Coda signature | `(state, i32) -> (i32, state)` |
| Physical ABI | `(i32) -> i32` |
| x86_64 System V | `delta` in `EDI`, result in `EAX` |
| Wasm | `(param i32) (result i32)` |
| C binding | `uint32_t bump(uint32_t delta)` with the recorded effects |

The state parameter and state result have no memory representation and are
not passed to the caller. The physical function has one `i32` argument and
one `i32` result. The `u32` source type maps to the Coda `i32` bit pattern;
the binding records the unsigned interpretation. The function has no
aggregate parameter or result, so there is no hidden result buffer and no
aggregate pointer. The function has no `i128`, `f16`, or enum in its
signature. The export `@bump` is a defined function with `cc c`; the C symbol
is `bump`. The export's binding records the effects `alloc`, `read`, `write`,
and `trap`. The function has no variable-length parameter or result, so the
binding record has no writeability field to fix; if a slice or span were
present, the binding record would fix address, length, owner, writeability,
and release function, and a read-only view would be generated with a
const-qualified pointer. A C caller does not receive a state token; the C caller must
respect the recorded effects and the trap contract. The erased proof `h` is
not part of the C ABI; a C caller that wants the source contract must ensure
`delta < 100` itself. If it does not, the Coda function still has the defined
wrapping behavior of `add i32`.

The internal `coda` convention is separate. The module declares `coda`, `c`,
and `sysv64`; the function uses `c` because it is exported. An exported
function is external with default visibility; functions have no linkage or
visibility field. An internal helper would use `coda` and would not be
exported. A pass may not change one convention into the other without a
verified compatible wrapper. The translation-validation record names the
entry signature, the calling convention, and the parameter and result order.

## 6. The pass pipeline and the proof record

The v1 pass pipeline is closed: `verify`, `fold-constants`,
`simplify-arithmetic`, `dce`, `load-elimination`, `block-fusion`, `inline`,
`reachability`, `instruction-selection`, `register-allocation`, and
`layout-optimization`. The `verify` pass accepts the module. The
`fold-constants` pass has no candidate that changes the function: `%zero` is
already a constant, and the `add` operands are not both constants.
`simplify-arithmetic` has no identity that applies. `dce` cannot remove the
loads or stores because they have effects and the values are used.
`load-elimination` could replace the first load with `%zero` and the second
load with `%sum` only if the origin, range, state, and observability
conditions are met; the state token sequence and the stack origin are local,
but the transformation must preserve the state-token use and the trap
behavior. `block-fusion` has no edge to fuse. `inline` has no call.
`reachability` cannot remove the entry block or the exported function.
`instruction-selection` selects the x86_64 instructions.
`register-allocation` maps the live SSA values to registers or initialized
spills.
`layout-optimization` chooses the frame and the final code layout. The
default profile marks `verify`, `instruction-selection`, and
`register-allocation` as required; the other passes are optional.

The proof record for the `instruction-selection` rewrite is stored in an
artifact section of kind 3 (evidence), not in the executable. A readable
rendering of the record is:

```text
record_version     1
record_id          0x7d31a5c9e2b48f610d4a7c3e9b2f8d61a4c7e0b9d3f2a6c8e1b4d7f9a2c5e8b0  (content hash)
pass_id            instruction-selection
pass_version       1
checker_revision   coda-checker 1
module_identity    module @bump_module, target x86_64-unknown-linux-gnu,
                   memory_profile single_thread, features {coda.v1.core,
                   coda.v1.memory}
input              fn @bump, signature (state, i32) -> (i32, state),
                   body 0x4a9c1f7e3b8d2a6c9e0f4b7d1a3c5e8f2b6d9a0c4e7f1b3d5a8c2e6f9b0d4a7c, ir 1.0, spans 0x2b10d4e7a9c1f3b6d8e0a2c5f7b9d1e4a6c8f0b3d5e7a9c2f4b6d8e0a1c3f5b7
output             fn @bump, physical signature (i32) -> i32,
                   body 0x8e77b2d5f9a1c4e7b0d3f6a8c2e5b9d1f4a7c0e3b6d9f2a5c8e1b4d7f0a3c6e9b, ir 1.0, spans 0x2b10d4e7a9c1f3b6d8e0a2c5f7b9d1e4a6c8f0b3d5e7a9c2f4b6d8e0a1c3f5b7
rule               isel.x86_64.stack.scalar.v1, params {size 4, align 4}
side_conditions    sc1: the stack allocation is a 4-byte frame slot,
                   status proved
                   sc2: the store and load checks are discharged by the
                   verifier, status proved
                   sc3: the state token is erased from the physical
                   signature, status proved
relation           R-value-equivalence-v1, origin injection identity,
                   stutter measure zero
resource_bound     no resource contract, frame 16 bytes, stack alignment 16
assumptions        target ptr64 little, profile single_thread, features
                   {coda.v1.core, coda.v1.memory}
obligations        ob1: the selected sequence simulates each source
                   transition, verdict accepted
                   ob2: no trap is added or removed, verdict accepted
                   ob3: the effects and state order are preserved, verdict
                   accepted
                   ob4: the entry ABI is preserved, verdict accepted
                   ob5: no memory access is added beyond the source access,
                   verdict accepted
validation         coda-validator 1, verdict accepted, evidence 0x9c42e7a1b4d8f0c3e6a9b2d5f7c1e4a8b0d3f6c9e2a5b8d1f4c7e0a3b6d9f2c5e8
coverage           fn @bump block ^entry instructions 0 through 7
                   replaced; no unchanged instruction in the function
provenance         query isel/body/0x4a9c1f7e3b8d2a6c9e0f4b7d1a3c5e8f2b6d9a0c4e7f1b3d5a8c2e6f9b0d4a7c, cache key 0x61d0b3e6f9a2c5d8e1b4f7a0c3e6d9f2a5b8c1e4d7f0a3b6c9e2d5f8a1b4c7e0d3
status             accepted
```

The validator is independent of the pass. It reads the source module, the
target module, the proof record, the target descriptor, the memory profile,
and the feature set. It recomputes the obligations from both bodies. It does
not trust the pass's verdict. It checks the entry ABI, the return values, the
externally observable memory, the traps, the calls, the volatile and device
events, the external trace, the divergence, the origins, the resource
contracts, and the debug spans. A missing obligation, a side condition
without evidence, an unknown rule, or a mismatched checker revision is a
rejection. A rejected optional rewrite retains the last checked body; a
failed required validation blocks publication. The proof record is a claim
and a set of references; the validator's recomputation is the evidence.

## 7. Wasm lowering

### 7.1 The Wasm Coda module

The same function body is used with the Wasm target descriptor:

```text
module @bump_wasm {
  features { "coda.v1.core", "coda.v1.memory" }
  target {
    triple "wasm32-unknown-unknown"
    endian little
    pointer_width 32
    features { "mutable-globals" }
    address_spaces {
      address_space 0 generic 32 little,
      address_space 1 stack 32 little,
      address_space 2 heap 32 little,
      address_space 3 global 32 little,
      address_space 4 function 32 little,
      address_space 5 constant 32 little,
      address_space 6 thread_local 32 little
    }
    calling_conventions { coda, c, wasm }
    stack_alignment 16
    max_alignment 16
    object_format wasm
    reloc_model static
    code_model small
    freestanding false
    dynamic_linking none
    dynamic_loader none
    symbol_versioning wasm
    unwind_model wasm_eh
    gc_model tracing
    debug_model wasm_name
    feature_dispatch function
    wasm_profile core32
  }
  memory_profile @single_thread {
    model single_thread
    allow_atomics false
    allow_mmio false
    allow_volatile false
    thread_scope thread
  }
  fn @bump(%s: state, %delta: i32) -> (i32, state) cc c effects { alloc, read, write, trap } inline normal {
    ^entry(%s: state, %delta: i32):
      %p, %s1 = alloc ptr<1>, 4, align 4, kind stack, state %s
      %zero = const i32 0
      %s2 = store i32, %zero, %p, align 4, state %s1
      %v, %s3 = load i32, %p, align 4, state %s2
      %sum = add i32 %v, %delta
      %s4 = store i32, %sum, %p, align 4, state %s3
      %r, %s5 = load i32, %p, align 4, state %s4
      return %r, %s5
  }
  export @bump
}
```

The Wasm target declares address spaces 0 through 6. Address space 1 is the
stack; the `alloc ptr<1>` is legal. The target feature `mutable-globals` is
required because the backend uses a mutable Wasm global for the Coda stack
pointer. The `wasm_profile core32` selects the Core32 profile. The `c`
convention resolves to `wasm`. The module's features are `coda.v1.core` and
`coda.v1.memory`; the function uses allocation and memory access. The memory
profile is `single_thread`. The verifier accepts the module with the same
state, effect, and trap analysis as the x86_64 module. The physical signature
is `(i32) -> i32`.

### 7.2 The Wasm function

The backend erases the state parameter and state result, lowers the stack
allocation to a frame in the Coda stack region, and lowers the stores and
loads to `i32.store` and `i32.load`. The complete function in WebAssembly
text form, with the module fields it uses, is:

```wat
(module
  (type $bump_type (func (param i32) (result i32)))
  (memory (export "memory") 14)
  (global $coda_stack_pointer (mut i32) (i32.const 0xc9040))
  (func $bump (type $bump_type) (param $delta i32) (result i32)
    (local $p i32)
    (local $v i32)
    (local.set $p (i32.sub (global.get $coda_stack_pointer) (i32.const 16)))
    (global.set $coda_stack_pointer (local.get $p))
    (i32.store (local.get $p) (i32.const 0))
    (local.set $v (i32.load (local.get $p)))
    (i32.store (local.get $p)
      (i32.add (local.get $v) (local.get $delta)))
    (local.set $v (i32.load (local.get $p)))
    (global.set $coda_stack_pointer
      (i32.add (global.get $coda_stack_pointer) (i32.const 16)))
    (local.get $v))
  (export "bump" (func $bump)))
```

The module has one function type `(i32) -> i32`, one memory of 14 pages, one
mutable `i32` global for the Coda stack pointer, one function, and two
exports: `memory` and `bump`. The memory layout is the one in
`05-targets-and-abi/backend-wasm.md`, computed from this module: the runtime
block occupies `0x00000000` through `0x00000fff`; the module has no globals or
constant data, so static data is empty at `0x00001000`; the checked-memory
state starts at `0x00001000` and occupies 753,728 bytes (`0xb8040` bytes). The
module has no resource contract, so the default capacities apply: the 64-byte
`coda_mem_state` block, 4,096 allocation records at 40 bytes each (163,840
bytes), 4,096 provenance entries at 16 bytes each (65,536 bytes), and a
524,288-byte initialization bitmap (the 512 KiB default plus zero bytes of
global storage). The Coda stack is the 65,536-byte region from `0x000b9040`
through `0x000c903f`, and the heap begins at `0x000c9040`. The stack pointer
starts at `0x000c9040` and grows downward. The initial memory size is 14
pages, the smallest page count that contains the runtime block, static data,
checked-memory state, the Coda stack, and one page of heap (`0x000d9040`
bytes). The function subtracts 16 bytes (the frame is 16-byte aligned and
holds the 4-byte stack allocation), stores the new pointer, uses the first
four bytes for the local place, and restores the stack pointer before
returning. The frame is static and the function is a leaf; the backend does
not emit a stack-limit check.
The verifier proved the allocation's bounds, alignment, permission, and
initialization, so the backend does not emit the null, origin, bounds,
alignment, permission, or initialization guards for the loads and stores. The
state token is erased; the program order of the Wasm instructions is the
effect order. The function declares `trap` as a superset, but no trap sequence
is emitted for this function. The module therefore does not export a
`coda_trap_code` global and does not need the `mutable-globals` feature for a
trap global; the feature is present because the stack pointer is a mutable
global.

The Wasm binary module has the following sections in the fixed order: the
type section with the one function type, the function section with type index
0, the memory section with the 14-page minimum, the global section with the
mutable stack-pointer global, the export section with `memory` and `bump`,
and the code section with the function body. The data section is absent
because the module has no initialized globals or constant data. The table
section is absent because the module has no function references or indirect
calls. The module has no imports. The `mutable-globals` target feature is
declared in the target descriptor and is part of the module identity.

## 8. x86_64 lowering

The x86_64 backend lowers the stack allocation to a frame slot, selects the
integer instructions, assigns the result to `EAX`, and emits the ELF64
function. The complete function is:

```asm
        .text
        .globl bump
        .type bump, @function
bump:
        pushq   %rbp
        movq    %rsp, %rbp
        subq    $16, %rsp
        movl    $0, -4(%rbp)
        movl    -4(%rbp), %eax
        addl    %edi, %eax
        movl    %eax, -4(%rbp)
        movl    -4(%rbp), %eax
        addq    $16, %rsp
        popq    %rbp
        ret
        .size bump, .-bump
```

The frame slot `-4(%rbp)` is the 4-byte stack allocation aligned to 4. The
frame is 16 bytes: the slot at `-4` and padding from `-16` to `-5` to satisfy
the 16-byte stack alignment. The prologue saves `RBP`, sets `RBP` to `RSP`,
and subtracts 16. The epilogue adds 16, restores `RBP`, and returns. The
function uses no callee-saved register other than `RBP`. The argument `delta`
arrives in `EDI`; the result is in `EAX`. The store of `0`, the load, the
addition, the second store, and the final load are the selected instructions.
The state token is erased; the machine instruction order is the effect order.
The verifier discharged the allocation and access checks, so no guard block
and no trap sink is emitted. The function has no call, no relocation, and no
fixup. The symbol `bump` is global and has type `STT_FUNC`; the code is in
`.text`. The proof record and the source map are artifact sections, not
executable bytes.

The machine IR before register allocation is:

```text
v0 = frame_slot 4, align 4
MOV32mi v0, 0
v1 = MOV32rm v0
v2 = ADD32rr v1, %delta
MOV32mr v0, v2
v3 = MOV32rm v0
RET v3
```

The register-allocation witness maps `%delta` to the incoming `EDI`, the
loaded values `v1` and `v3` to `EAX`, and the sum `v2` to `EAX` after the
addition. The frame slot `v0` remains in memory. No value is spilled. The
stack alignment is 16 at the call boundary; the function makes no call. The
resource contract is absent; the frame size is 16 bytes, within the default
stack limit. The target descriptor's `stack_alignment` is 16 and its
`max_alignment` is 64; the frame layout satisfies them.

## 9. Results

The results for the three stages are:

| Stage | Result for `delta = 41` | Result for `delta = 99` | Result for `delta = 100` |
| --- | --- | --- | --- |
| Coda reference interpreter | `Return((41, state))` | `Return((99, state))` | `Return((100, state))` |
| Wasm | returns 41 | returns 99 | returns 100 |
| x86_64 | returns 41 | returns 99 | returns 100 |

The Coda verifier accepts the module for every input. The reference
interpreter returns the state token as the last result of the internal
function; the external ABI erases it, so the C caller sees only the `i32`
result. The stack origin is invalidated at the return. The final memory has
no live origin from this function. The trace is empty because the function
has no trace, external call, atomic, volatile, or MMIO event.

The `delta = 100` row is the trust-boundary case. The Lyren source's proof
binder `{h @ 0 : delta < 100}` is a caller-side obligation. The source checker
rejects a call with a proof that does not hold. After erasure, the Coda
function has no proof parameter and no overflow check; `add i32` is defined
for every bit pattern. The Coda verifier accepts the module, and the
interpreter returns 100. A C caller that wants the source contract must
ensure `delta < 100` itself. The proof is not a Coda certificate; the Coda
`cert` type is reserved for a disjointness certificate consumed by
`state_split`, not for a general proposition.

The work count of the Coda reference interpreter for `delta = 41` is 9:
`alloc` costs `1 + ceil(4 / 64) = 2`, and the `const`, first store, first
load, `add`, second store, second load, and `return` each cost one. The
entry setup costs zero. The Wasm and x86_64 executions do not have a
reference-interpreter fuel count; their observable result is the returned
value and the absence of a trap.

## 10. Lyren ownership, evidence erasure, and the Coda state token

The correspondence between the Lyren obligations and the Coda runtime
contract is:

| Lyren source fact | Lyren check | Coda residual | Where it appears |
| --- | --- | --- | --- |
| `delta : u32` | Type and usage check; unsigned interpretation | `%delta: i32` bit pattern | Function parameter |
| `{h @ 0 : delta < 100}` | Proof checked before erasure; explicit zero runtime use | No parameter, no check, no certificate | Erased before the Coda module |
| `let cell = mut 0` | Local place initialization and ownership | `alloc ptr<1>, 4, kind stack` and `store 0` | Entry block |
| `cell = cell + delta` | Exclusive write through the place | `load`, `add`, `store` with the state token | Entry block |
| final `cell` | Read of an initialized place | `load` and `return` | Entry block |
| scope exit | Local place dropped; no escape | Stack origin invalidated at `return`; no `free` | Function return |
| no external effect | Source effect check | `alloc`, `read`, `write`, `trap` in the Coda effect set | Function signature |

The Lyren ownership judgment is erased as a source-level proof, but its
runtime consequence is retained as the Coda stack origin and the state token.
The stack origin's lifetime is the function's dynamic extent; the state token
orders the initialization, the update, and the final read; the verifier checks
that the pointer is the owner, that the bytes are initialized before the
read, and that the state is used exactly once. The Coda verifier does not
check a Lyren borrow proof, and the Lyren checker does not check the Coda
state linearity. The frontend adapter is the boundary: it must preserve the
retained values, the evaluation order, the failure behavior, and the cleanup
path.

The state token is not an ownership token. It orders effects on a path and
carries the authority grant set, the initialized-byte set, the liveness facts, and
the provenance facts. The Lyren ownership obligation is discharged in the
frontend; the Coda state token enforces the runtime residual. The Coda
certificate token is also not an ownership token; it proves that two byte
ranges are disjoint and is consumed by `state_split`. The example has no
certificate because the function has no concurrent access and no split. The
example has no `free` because the local place is a stack allocation whose
lifetime ends at the function return; a `free` of a stack allocation is
rejected by the verifier with V615.

## 11. Checklist for an end-to-end lowering

1. Elaborate and check the Lyren names, types, evidence, usage, effects, and
   lifetime obligations before erasure.
2. Erase the proof binders with explicit zero runtime use. Keep the retained
   runtime values and the evaluation order. Do not erase an observable
   computation or a cleanup path.
3. Lower the retained local places, values, and cleanup paths into Coda IR.
   The Coda module must be independently verifiable without the Lyren proof
   terms.
4. Verify the Coda module. The function signature, state convention, CFG, SSA
   dominance, instruction types, effects, state linearity, and memory access
   rules must all hold.
5. Lower the ABI. Remove the state and certificate lanes from the physical
   signature; preserve the entry signature, the calling convention, the
   parameter and result order, and the exported symbol.
6. Lower the target code. Erase the state token, emit the target instructions,
   and emit only the checks that the verifier did not prove.
7. Validate the translation. The proof record names the input, the output,
   the rule, the side conditions, the simulation relation, the checker
   revision, the resource bounds, the assumptions, the obligations, and the
   coverage. The validator recomputes the obligations from both bodies.
8. Publish only a verified module with every required pass validated, every
   proof record independently checked, the resource contracts met after
   lowering and register allocation, the ABI preserved, and the artifact
   sections in the canonical order. The proof records and source maps remain
   outside the executable.
