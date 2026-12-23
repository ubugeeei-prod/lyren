# Coda cookbook: memory, state tokens, effects, and concurrency

This file is part of the Coda Wire v1 cookbook. It gives complete examples of
allocation, access, copying, filling, state-token linearity, control-flow
joins, disjointness certificates, state splitting and merging, atomics,
fences, volatile and MMIO access, traps, and effect declarations. Every
example is a complete v1 module. The authoritative names, types, effects,
trap codes, and verifier codes are in
[MASTER-LEDGER.md](../MASTER-LEDGER.md). The memory rules are in
[memory-model.md](../03-memory-and-effects/memory-model.md), the state rules
in
[state-tokens-and-linearity.md](../03-memory-and-effects/state-tokens-and-linearity.md),
the instruction reference in
[instructions-memory.md](../03-memory-and-effects/instructions-memory.md),
and the concurrency and effect rules in
[effects-and-concurrency.md](../03-memory-and-effects/effects-and-concurrency.md).
The verifier rules are in
[static-verifier.md](../04-verification/static-verifier.md), and the execution
rules are in
[operational-semantics.md](../04-verification/operational-semantics.md).
The later sections add complete-v1 examples for threads, channels,
thread-local storage, async futures and cancellation, effect handlers and
continuations, recoverable failure, state regions, arena allocation, mutable
views, garbage collection, exceptions, unwinding, and the new runtime traps.

The examples use the compact spelling of the memory instruction reference:
the `alloc` size, `copy` and `fill` lengths, `fill` byte, and `cert_disjoint`
lengths are written as constants, for example `alloc ptr<2>, 4, align 4, kind
heap, state %s0`. A run-time value of the required type can be used in the
same position; the operand type is `i64` for sizes and lengths and `i8` for
the fill byte. The examples use compact whitespace in the target and memory
profile blocks; the reader accepts any trivia between tokens, and the
canonical writer emits the indented form of
[wire-format.md](../02-ir-v1/wire-format.md).

The text reader accepts comments. The examples use prose, not comments, to
name the state chain, the effects, and the traps. Comments are not part of the
module value; the canonical writer removes them.

## 1. The state and effect notation used below

A function with at least one state effect has exactly one `state` parameter
as its first parameter and exactly one `state` result as its last result. A
function with no state effect has no `state` parameter or result. The state
token is linear: every definition is used exactly once on every execution
path that continues. A branch passes the same token to every successor edge;
the edge uses are mutually exclusive, so the token is consumed once on each
path. A join receives the token through a block parameter and computes the
intersection of the incoming authority grant sets. A split creates two tokens
and partitions the `write`, `atomic`, `volatile`, and `mmio` grants by the
certified ranges, while `read` grants may be duplicated. A merge consumes two
tokens from a matching `state_split` or `state_split_sync` and produces one
whose authority is the union of
the two grant sets.

The effect set of a function is a superset of the state effects and control
effects of every instruction, call, and terminator in its body. An
instruction with a non-empty Traps column contributes `trap` in addition to
its state effects. A `trap` or `unreachable` terminator contributes `trap`; a
`diverge` terminator contributes `diverge`; a `fail` terminator contributes
`fail`; a `throw` or `resume_unwind` terminator contributes `throw`; a `call`
contributes the callee's effects. A declared effect set may contain effects that the body does not
exercise. The examples list the effects for each function and explain which
instruction requires each one.

The memory profile is checked separately from the declared effect set. A
function whose declared effect set does not cover an instruction or call is
V624 (`effect_signature_mismatch`). A volatile or MMIO attribute that is
invalid or that the profile, address space, or type does not allow is V618
(`invalid_volatile_mmio`). A module that uses an effect token other than
`volatile` and `mmio` that the profile does not allow is rejected with V625. A
missing required effect token is the same V624 coverage failure.

## 2. Allocation, store, load, and free

The following module allocates a four-byte heap object, stores 42, loads the
value back, and frees the allocation:

```text
module @memory_basic {
  features { "coda.v1.core", "coda.v1.memory" }
  target { triple "x86_64-unknown-linux-gnu" endian little pointer_width 64 features { "sse2" } address_spaces { address_space 0 generic 64 little, address_space 1 stack 64 little, address_space 2 heap 64 little, address_space 3 global 64 little, address_space 4 function 64 little, address_space 5 constant 64 little, address_space 6 thread_local 64 little, address_space 7 device 64 little } calling_conventions { coda, c, sysv64 } stack_alignment 16 max_alignment 64 object_format elf64 reloc_model static code_model small freestanding false dynamic_linking none dynamic_loader none symbol_versioning elf unwind_model itanium gc_model tracing debug_model dwarf feature_dispatch function }
  memory_profile @single_thread { model single_thread allow_atomics false allow_mmio false allow_volatile false thread_scope thread }
  fn @round_trip(%s0: state) -> (i32, state) cc c effects { alloc, write, read, free, trap } inline normal {
    ^entry(%s0: state):
      %p, %s1 = alloc ptr<2>, 4, align 4, kind heap, state %s0
      %v = const i32 42
      %s2 = store i32, %v, %p, align 4, state %s1
      %x, %s3 = load i32, %p, align 4, state %s2
      %s4 = free %p, state %s3
      return %x, %s4
  }
  export @round_trip
}
```

The state chain is `%s0 -> %s1 -> %s2 -> %s3 -> %s4`. Each state value is
defined once and used once. The `alloc` creates a fresh heap origin with an
empty initialized-byte set. The `store` writes exactly the four bytes of
`i32` and marks them initialized. The `load` reads those bytes, decodes the
`i32`, and yields 42. The `free` consumes the owner pointer, marks the origin
freed, and revokes its authority. The function declares `alloc`, `write`,
`read`, `free`, and `trap`; the `trap` effect is required because `alloc`,
`store`, `load`, and `free` each have a non-empty Traps column. The verifier
accepts the module. The reference interpreter returns `Return((42, state))`
and charges 7 work units: `alloc` costs `1 + ceil(4 / 64) = 2`, and the
`const`, `store`, `load`, `free`, and `return` each cost one.

The verifier discharges the access checks because the allocation size is a
positive constant, the alignment is a power of two, the store initializes
the bytes before the load, and the pointer is the owner. The module still
declares `trap` because the declared effect set is a contract, not a record
of the checks that remain after optimization. A different module with a
run-time size or an unknown pointer would keep the corresponding checks and
would still declare the same effects.

## 3. Copy and fill

The following module allocates two 16-byte heap objects, fills the first with
zero, copies it to the second with `overlap false`, loads the first word of
the destination, and frees both owners:

```text
module @copy_fill {
  features { "coda.v1.core", "coda.v1.memory" }
  target { triple "x86_64-unknown-linux-gnu" endian little pointer_width 64 features { "sse2" } address_spaces { address_space 0 generic 64 little, address_space 1 stack 64 little, address_space 2 heap 64 little, address_space 3 global 64 little, address_space 4 function 64 little, address_space 5 constant 64 little, address_space 6 thread_local 64 little, address_space 7 device 64 little } calling_conventions { coda, c, sysv64 } stack_alignment 16 max_alignment 64 object_format elf64 reloc_model static code_model small freestanding false dynamic_linking none dynamic_loader none symbol_versioning elf unwind_model itanium gc_model tracing debug_model dwarf feature_dispatch function }
  memory_profile @single_thread { model single_thread allow_atomics false allow_mmio false allow_volatile false thread_scope thread }
  fn @copy_fill(%s0: state) -> (i32, state) cc c effects { alloc, write, read, free, trap } inline normal {
    ^entry(%s0: state):
      %a, %s1 = alloc ptr<2>, 16, align 8, kind heap, state %s0
      %b, %s2 = alloc ptr<2>, 16, align 8, kind heap, state %s1
      %s3 = fill %a, 0, 16, align 1, state %s2
      %s4 = copy %b, %a, 16, align 8, overlap false, state %s3
      %v, %s5 = load i32, %b, align 4, state %s4
      %s6 = free %a, state %s5
      %s7 = free %b, state %s6
      return %v, %s7
  }
  export @copy_fill
}
```

The `fill` marks all 16 bytes of `%a` initialized and sets them to 0. The
`copy` checks both ranges, both alignments, the source's read authority, the
destination's write authority, and the source's initialization. The
`overlap false` literal means the ranges must not overlap; they are two
distinct origins, so the check passes. The copy writes the 16 bytes to `%b`
and marks them initialized. The `load` reads the first four bytes of `%b` and
returns 0. The two frees consume the two owners. The function declares
`alloc`, `write`, `read`, `free`, and `trap`. The verifier accepts the module.
The reference interpreter returns `Return((0, state))`. If the two ranges
overlapped, the `copy` would trap T21 before writing any byte; the verifier
would accept a module whose overlap is a run-time property, and would reject
a module where it can prove the overlap. A `copy` with `overlap true`
snapshots the source before writing, so overlapping ranges behave as a move
with a temporary snapshot.

## 4. Branch transfer and control-flow joins

### 4.1 Exclusive state transfer on a branch

The following function branches on an `i1` and passes the state token to both
successor edges. Each successor has a `state` block parameter and a pointer
parameter; each consumes its state in a load and returns the loaded value and
the successor state:

```text
module @branch_state {
  features { "coda.v1.core", "coda.v1.memory" }
  target { triple "x86_64-unknown-linux-gnu" endian little pointer_width 64 features { "sse2" } address_spaces { address_space 0 generic 64 little, address_space 1 stack 64 little, address_space 2 heap 64 little, address_space 3 global 64 little, address_space 4 function 64 little, address_space 5 constant 64 little, address_space 6 thread_local 64 little, address_space 7 device 64 little } calling_conventions { coda, c, sysv64 } stack_alignment 16 max_alignment 64 object_format elf64 reloc_model static code_model small freestanding false dynamic_linking none dynamic_loader none symbol_versioning elf unwind_model itanium gc_model tracing debug_model dwarf feature_dispatch function }
  memory_profile @single_thread { model single_thread allow_atomics false allow_mmio false allow_volatile false thread_scope thread }
  fn @branch_state(%s0: state, %c: i1, %p: ptr<2>) -> (i32, state) cc c effects { read, trap } inline normal {
    ^entry(%s0: state, %c: i1, %p: ptr<2>):
      br %c, ^then(%s0, %p), ^else(%s0, %p)
    ^then(%s_then: state, %p_then: ptr<2>):
      %x, %s1 = load i32, %p_then, align 4, state %s_then
      return %x, %s1
    ^else(%s_else: state, %p_else: ptr<2>):
      %y, %s2 = load i32, %p_else, align 4, state %s_else
      return %y, %s2
  }
  export @branch_state
}
```

The entry block passes `%s0` to both edges. The verifier treats the two edge
uses as mutually exclusive uses of one linear value; at run time only one
edge executes, so the token is not duplicated. Each successor consumes its
own state parameter exactly once. The function declares `read` and `trap`.
The verifier accepts the module. The runtime checks of the load remain
because `%p` is a parameter whose origin and bounds are not statically known.
If the `else` edge did not carry the state, the edge arity would not match the
successor's state parameter (V412), and a successor without a state parameter
would leave the state unused on that path (V605).

### 4.2 A join with permission intersection

The following function branches, loads a value in each branch, and joins the
two paths at `^join` with a block parameter for the value and a block
parameter for the state:

```text
module @join_state {
  features { "coda.v1.core", "coda.v1.memory" }
  target { triple "x86_64-unknown-linux-gnu" endian little pointer_width 64 features { "sse2" } address_spaces { address_space 0 generic 64 little, address_space 1 stack 64 little, address_space 2 heap 64 little, address_space 3 global 64 little, address_space 4 function 64 little, address_space 5 constant 64 little, address_space 6 thread_local 64 little, address_space 7 device 64 little } calling_conventions { coda, c, sysv64 } stack_alignment 16 max_alignment 64 object_format elf64 reloc_model static code_model small freestanding false dynamic_linking none dynamic_loader none symbol_versioning elf unwind_model itanium gc_model tracing debug_model dwarf feature_dispatch function }
  memory_profile @single_thread { model single_thread allow_atomics false allow_mmio false allow_volatile false thread_scope thread }
  fn @join_state(%s0: state, %c: i1, %p: ptr<2>) -> (i32, state) cc c effects { read, trap } inline normal {
    ^entry(%s0: state, %c: i1, %p: ptr<2>):
      br %c, ^left(%s0, %p), ^right(%s0, %p)
    ^left(%s_left: state, %p_left: ptr<2>):
      %x, %s1 = load i32, %p_left, align 4, state %s_left
      jmp ^join(%x, %s1)
    ^right(%s_right: state, %p_right: ptr<2>):
      %y, %s2 = load i32, %p_right, align 4, state %s_right
      jmp ^join(%y, %s2)
    ^join(%v: i32, %sj: state):
      %z = add i32 %v, 1
      return %z, %sj
  }
  export @join_state
}
```

The origin of `%p` is live on both edges, and both edges hold `read`
authority. The join's authority is the intersection of the two incoming
authority grant sets; it contains `read`. The join's state parameter `%sj` is
consumed by the return. The value `%v` is a block parameter; both edges
supply an `i32` argument. The function declares `read` and `trap`. The
verifier accepts the module. The reference interpreter takes one edge, loads
one value, adds 1, and returns.

A wrong join frees the pointer on one path and not on the other. The
following complete module is rejected:

```text
module @bad_join_state {
  features { "coda.v1.core", "coda.v1.memory" }
  target { triple "x86_64-unknown-linux-gnu" endian little pointer_width 64 features { "sse2" } address_spaces { address_space 0 generic 64 little, address_space 1 stack 64 little, address_space 2 heap 64 little, address_space 3 global 64 little, address_space 4 function 64 little, address_space 5 constant 64 little, address_space 6 thread_local 64 little, address_space 7 device 64 little } calling_conventions { coda, c, sysv64 } stack_alignment 16 max_alignment 64 object_format elf64 reloc_model static code_model small freestanding false dynamic_linking none dynamic_loader none symbol_versioning elf unwind_model itanium gc_model tracing debug_model dwarf feature_dispatch function }
  memory_profile @single_thread { model single_thread allow_atomics false allow_mmio false allow_volatile false thread_scope thread }
  fn @bad_join_state(%s0: state, %c: i1, %p: ptr<2>) -> (i32, state) cc c effects { read, free, trap } inline normal {
    ^entry(%s0: state, %c: i1, %p: ptr<2>):
      br %c, ^left(%s0, %p), ^right(%s0, %p)
    ^left(%s_left: state, %p_left: ptr<2>):
      %s1 = free %p_left, state %s_left
      jmp ^join(%s1)
    ^right(%s_right: state, %p_right: ptr<2>):
      jmp ^join(%s_right)
    ^join(%sj: state):
      %x, %s2 = load i32, %p, align 4, state %sj
      return %x, %s2
  }
  export @bad_join_state
}
```

At the join, the origin of `%p` is freed on the left path and live on the
right path. The join does not have write or read authority for the origin on
every path. The load is rejected with V613 (`invalid_origin`) at the load,
because the origin and liveness check precedes the permission check. The join
cannot assume that the right path's authority survives. The correct form is
the `@join_state` module above, which does not free the pointer before the
join.

## 5. Disjointness certificates and state splitting

### 5.1 `cert_disjoint`, `state_split`, and `state_merge`

The following module allocates two separate eight-byte objects, certifies
that the first four bytes of each are disjoint, splits the state, stores one
value in each certified range, merges the states, and frees both owners:

```text
module @split_cert {
  features { "coda.v1.core", "coda.v1.memory", "coda.v1.sync", "coda.v1.cert" }
  target { triple "x86_64-unknown-linux-gnu" endian little pointer_width 64 features { "sse2" } address_spaces { address_space 0 generic 64 little, address_space 1 stack 64 little, address_space 2 heap 64 little, address_space 3 global 64 little, address_space 4 function 64 little, address_space 5 constant 64 little, address_space 6 thread_local 64 little, address_space 7 device 64 little } calling_conventions { coda, c, sysv64 } stack_alignment 16 max_alignment 64 object_format elf64 reloc_model static code_model small freestanding false dynamic_linking none dynamic_loader none symbol_versioning elf unwind_model itanium gc_model tracing debug_model dwarf feature_dispatch function }
  memory_profile @release_acquire { model release_acquire allow_atomics false allow_mmio false allow_volatile false thread_scope process }
  fn @split_cert(%s0: state, %va: i32, %vb: i32) -> (i32, state) cc c effects { alloc, write, read, sync, free, trap } inline normal {
    ^entry(%s0: state, %va: i32, %vb: i32):
      %a, %s1 = alloc ptr<2>, 8, align 4, kind heap, state %s0
      %b, %s2 = alloc ptr<2>, 8, align 4, kind heap, state %s1
      %c = cert_disjoint %a, 4, %b, 4
      %sa, %sb = state_split %s2, %c
      %s3 = store i32, %va, %a, align 4, state %sa
      %s4 = store i32, %vb, %b, align 4, state %sb
      %sm = state_merge %s3, %s4
      %s5 = free %a, state %sm
      %s6 = free %b, state %s5
      %zero = const i32 0
      return %zero, %s6
  }
  export @split_cert
}
```

The verifier accepts the module. The two allocations create two
fresh origins. The `cert_disjoint` records the first origin, the second
origin, their generations, their address spaces, their offsets, and the two
lengths; the ranges `[0, 4)` and `[0, 4)` are in different origins and are
disjoint. The `state_split` consumes the state and the certificate and
produces two states that the verifier treats as concurrent. The certificate is
consumed in the same block as the split, with no state-consuming or
state-producing instruction between them, and the split has no runtime trap.
The two stores write the certified ranges. The `state_merge` consumes both
states and produces one state whose authority is the union of the two input
grant sets. The merge cannot mint authority. The two frees consume the
owners. The function declares `alloc`, `write`, `read`, `sync`, `free`, and
`trap`; the `sync` effect is required by the split and merge, and the `trap`
effect is required by the instructions' Traps columns. The `coda.v1.sync` and
`coda.v1.cert` features are required by the split, merge, and certificate.
The `release_acquire` memory profile permits synchronization; the
`single_thread` profile would reject the `sync` effect.


### 5.2 An invalid certificate

The following complete module allocates one 32-byte object and certifies two
overlapping ranges, `[0, 16)` and `[8, 24)`:

```text
module @bad_cert {
  features { "coda.v1.core", "coda.v1.memory", "coda.v1.sync", "coda.v1.cert" }
  target { triple "x86_64-unknown-linux-gnu" endian little pointer_width 64 features { "sse2" } address_spaces { address_space 0 generic 64 little, address_space 1 stack 64 little, address_space 2 heap 64 little, address_space 3 global 64 little, address_space 4 function 64 little, address_space 5 constant 64 little, address_space 6 thread_local 64 little, address_space 7 device 64 little } calling_conventions { coda, c, sysv64 } stack_alignment 16 max_alignment 64 object_format elf64 reloc_model static code_model small freestanding false dynamic_linking none dynamic_loader none symbol_versioning elf unwind_model itanium gc_model tracing debug_model dwarf feature_dispatch function }
  memory_profile @release_acquire { model release_acquire allow_atomics false allow_mmio false allow_volatile false thread_scope process }
  fn @bad_cert(%s0: state) -> (state) cc c effects { alloc, sync, trap } inline normal {
    ^entry(%s0: state):
      %a, %s1 = alloc ptr<2>, 32, align 8, kind heap, state %s0
      %eight = const i64 8
      %b = ptr_add ptr<2> %a, %eight
      %c = cert_disjoint %a, 16, %b, 16
      %sa, %sb = state_split %s1, %c
      %sm = state_merge %sa, %sb
      return %sm
  }
  export @bad_cert
}
```

The `cert_disjoint` ranges overlap: `%a` is at offset 0 with length 16, and
`%b` is at offset 8 with length 16. The verifier reports V622
(`invalid_disjointness_certificate`) at the certificate instruction. The
state split and merge are otherwise well formed; both split results are used
by the merge, and the merge result is returned. The function declares `alloc`,
`sync`, and `trap`; the `ptr_add` instruction can trap T2 or T4, so `trap` is
required. The corrected form is the `@split_cert` module, which uses two
separate allocations and two disjoint ranges.

## 6. Synchronization protocol splitting

The following module declares a mutex protocol and splits a state under it.
The load and store use the two resulting states; the merge restores one
state:

```text
module @sync_split {
  features { "coda.v1.core", "coda.v1.memory", "coda.v1.sync" }
  target { triple "x86_64-unknown-linux-gnu" endian little pointer_width 64 features { "sse2" } address_spaces { address_space 0 generic 64 little, address_space 1 stack 64 little, address_space 2 heap 64 little, address_space 3 global 64 little, address_space 4 function 64 little, address_space 5 constant 64 little, address_space 6 thread_local 64 little, address_space 7 device 64 little } calling_conventions { coda, c, sysv64 } stack_alignment 16 max_alignment 64 object_format elf64 reloc_model static code_model small freestanding false dynamic_linking none dynamic_loader none symbol_versioning elf unwind_model itanium gc_model tracing debug_model dwarf feature_dispatch function }
  memory_profile @release_acquire { model release_acquire allow_atomics false allow_mmio false allow_volatile false thread_scope process }
  sync @mutex { kind mutex ordering acq_rel scope process }
  fn @sync_split(%s0: state, %cell: ptr<2>) -> (i32, state) cc c effects { read, write, sync, trap } inline normal {
    ^entry(%s0: state, %cell: ptr<2>):
      %sa, %sb = state_split_sync %s0, @mutex
      %x, %s1 = load i32, %cell, align 4, state %sa
      %s2 = store i32, %x, %cell, align 4, state %sb
      %sm = state_merge %s1, %s2
      return %x, %sm
  }
  export @sync_split
}
```

The `state_split_sync` consumes the state and the sync symbol and produces two
states. The sync declaration has kind `mutex`, ordering `acq_rel`, and
scope `process`; the memory profile's `thread_scope` is `process`, so the
declaration's scope is within the profile. The function declares `sync`; the
split and merge have the `sync` effect. The load and store consume the two
split states and produce two states for the merge. The function declares
`read`, `write`, `sync`, and `trap`. The verifier accepts the declaration and
the profile and does not prove that the mutex implementation is correct. The
assumption is recorded in the module contract and the translation-validation
record. A protocol violation in a modeled protocol traps with T15; a run that
depends on an unmodeled protocol is `Inconclusive(unsupported_model)`.

A sync declaration whose scope exceeds the memory profile's `thread_scope` is
rejected with V623 (`invalid_sync_protocol`). For example, a `scope process`
declaration under a profile with `thread_scope thread` is invalid. A sync
declaration under a `single_thread` profile is also rejected because that
profile does not allow synchronization.

## 7. Atomics and fences

### 7.1 Atomic load, store, read-modify-write, and fence

The following module uses a `release_acquire` memory profile with atomics
enabled. It performs an atomic load, an atomic store, an atomic
read-modify-write, and a sequentially consistent fence:

```text
module @atomics {
  features { "coda.v1.core", "coda.v1.memory", "coda.v1.atomics" }
  target { triple "x86_64-unknown-linux-gnu" endian little pointer_width 64 features { "sse2" } address_spaces { address_space 0 generic 64 little, address_space 1 stack 64 little, address_space 2 heap 64 little, address_space 3 global 64 little, address_space 4 function 64 little, address_space 5 constant 64 little, address_space 6 thread_local 64 little, address_space 7 device 64 little } calling_conventions { coda, c, sysv64 } stack_alignment 16 max_alignment 64 object_format elf64 reloc_model static code_model small freestanding false dynamic_linking none dynamic_loader none symbol_versioning elf unwind_model itanium gc_model tracing debug_model dwarf feature_dispatch function }
  memory_profile @mt { model release_acquire allow_atomics true allow_mmio false allow_volatile false thread_scope process }
  fn @atomics(%s0: state, %p: ptr<2>) -> (i32, state) cc c effects { atomic, read, write, sync, trap } inline normal {
    ^entry(%s0: state, %p: ptr<2>):
      %v, %s1 = atomic_load i32, %p, acquire, align 4, state %s0
      %s2 = atomic_store i32, %v, %p, release, align 4, state %s1
      %one = const i32 1
      %old, %s3 = atomic_rmw add, i32, %one, %p, acq_rel, align 4, state %s2
      %s4 = fence seq_cst, state %s3
      return %old, %s4
  }
  export @atomics
}
```

The `atomic_load` uses `acquire`, which is allowed for a load. The
`atomic_store` uses `release`, which is allowed for a store. The `atomic_rmw`
uses `acq_rel`, which is allowed for a read-modify-write. The `fence` uses
`seq_cst`, which is allowed for a fence. The function declares `atomic`,
`read`, `write`, `sync`, and `trap`; the fence contributes `atomic` and
`sync`, the atomic operations contribute `atomic`, `read`, and `write`, and
the instructions' Traps columns contribute `trap`. The `allow_atomics` flag
is true, and the `thread_scope` is `process`. The verifier accepts the
module. The reference interpreter executes the atomic operations under its
single-threaded model and records atomic events; the program order is the
token order. A module that depends on interthread visibility under this
profile is `Inconclusive(unsupported_model)` in the reference interpreter.

### 7.2 Invalid atomic ordering, type, and operation

An `atomic_load` with `release` is rejected with V619
(`invalid_atomic_ordering`) at the ordering literal. The allowed load
orderings are `relaxed`, `acquire`, and `seq_cst`.

An `atomic_load` of `f32` is rejected with V620 (`invalid_atomic_type`) at
the type. The atomic type set for `atomic_load`, `atomic_store`, and
`cmpxchg` is `i8`, `i16`, `i32`, `i64`, `i128`, and `ptr<AS>`.

An `atomic_rmw` with `min` on `ptr<2>` is rejected with V621
(`invalid_atomic_operation`) at the operation. The integer operations apply
to `i8` through `i128`; `xchg` also applies to `ptr<AS>`.

A `cmpxchg` whose success ordering is `relaxed` and whose failure ordering is
`acquire` is rejected with V619: the failure ordering must not be stronger
than the success ordering. The valid pairs are:

| Success | Valid failure |
| --- | --- |
| `relaxed` | `relaxed` |
| `acquire` | `relaxed`, `acquire` |
| `release` | `relaxed` |
| `acq_rel` | `relaxed`, `acquire` |
| `seq_cst` | `relaxed`, `acquire`, `seq_cst` |

A module with an `atomic_load` under a `single_thread` memory profile is
rejected with V625 when the function declares the `atomic` effect; that
profile has no interthread visibility and does not allow the `atomic` effect.
If the function omits `atomic`, the effect-coverage check reports V624 first.
The `single_thread` profile requires `allow_atomics false`, `allow_mmio
false`, `allow_volatile false`, and `thread_scope thread`.

## 8. Volatile and MMIO access

The following module uses the `device` memory profile and address space 7.
The load and store carry both the `volatile` and `mmio` attributes:

```text
module @device_access {
  features { "coda.v1.core", "coda.v1.memory" }
  target { triple "x86_64-unknown-linux-gnu" endian little pointer_width 64 features { "sse2" } address_spaces { address_space 0 generic 64 little, address_space 1 stack 64 little, address_space 2 heap 64 little, address_space 3 global 64 little, address_space 4 function 64 little, address_space 5 constant 64 little, address_space 6 thread_local 64 little, address_space 7 device 64 little } calling_conventions { coda, c, sysv64 } stack_alignment 16 max_alignment 64 object_format elf64 reloc_model static code_model small freestanding false dynamic_linking none dynamic_loader none symbol_versioning elf unwind_model itanium gc_model tracing debug_model dwarf feature_dispatch function }
  memory_profile @dev { model device allow_atomics false allow_mmio true allow_volatile true thread_scope device }
  fn @device_access(%s0: state, %p: ptr<7>) -> (i32, state) cc c effects { read, write, volatile, mmio, trap } inline normal {
    ^entry(%s0: state, %p: ptr<7>):
      %v, %s1 = load i32, %p, align 4, state %s0, volatile, mmio
      %s2 = store i32, %v, %p, align 4, state %s1, volatile, mmio
      return %v, %s2
  }
  export @device_access
}
```

The access requires address space 7, the `mmio` authority, the `allow_mmio`
flag, the `allow_volatile` flag, a target device contract, and the `mmio`
effect. The function declares `read`, `write`, `volatile`, `mmio`, and
`trap`. The verifier checks the attributes and the profile and accepts the
module. The reference interpreter records an `mmio_load` event and an
`mmio_store` event in the external trace. A device register is not lowered
to a RAM atomic.

An access in address space 7 that lacks both the `mmio` and `volatile`
attributes is rejected with V607 (`invalid_address_space_access`) when the
memory profile does not allow address space 7; the `single_thread` profile is
such a profile. When the profile allows address space 7 (the `device` profile
with `allow_mmio true`), the same access is rejected with V618
(`invalid_volatile_mmio`). An `mmio` access in an address space other than 7 is
rejected with V618 (`invalid_volatile_mmio`) when the address space is allowed
for the operation; if the address space itself is not allowed, the stage 8 V607
check is the first failure. A volatile access under a `single_thread` profile
is rejected with V618 (`invalid_volatile_mmio`) because that profile sets
`allow_volatile false`. A volatile access does not add a happens-before edge,
does not grant atomicity, and does not grant synchronization.

## 9. Traps, state, and the boundary between static and dynamic checks

### 9.1 A trap that consumes the state

The following function has a state token and traps with T8:

```text
module @trap_state {
  features { "coda.v1.core", "coda.v1.memory" }
  target { triple "x86_64-unknown-linux-gnu" endian little pointer_width 64 features { "sse2" } address_spaces { address_space 0 generic 64 little, address_space 1 stack 64 little, address_space 2 heap 64 little, address_space 3 global 64 little, address_space 4 function 64 little, address_space 5 constant 64 little, address_space 6 thread_local 64 little, address_space 7 device 64 little } calling_conventions { coda, c, sysv64 } stack_alignment 16 max_alignment 64 object_format elf64 reloc_model static code_model small freestanding false dynamic_linking none dynamic_loader none symbol_versioning elf unwind_model itanium gc_model tracing debug_model dwarf feature_dispatch function }
  memory_profile @single_thread { model single_thread allow_atomics false allow_mmio false allow_volatile false thread_scope thread }
  fn @trap_state(%s0: state) -> (i32, state) cc c effects { read, trap } inline normal {
    ^entry(%s0: state):
      %c = const i1 0
      br %c, ^ok(%s0), ^bad(%s0)
    ^ok(%s_ok: state):
      %z = const i32 0
      return %z, %s_ok
    ^bad(%s_bad: state):
      trap T8, state %s_bad
  }
  export @trap_state
}
```

The function has a state token, so the `trap` terminator has a `state`
operand. The `trap` consumes the state and terminates the run. The function
declares `trap`; the `br` is total, and the `const` is total. The function
also declares `read` although the body does not read memory; the declared
effect set is a superset. The verifier accepts the module. The reference
interpreter evaluates `%c` to 0, takes `^bad`, and returns `Trap(T8)`. The
state is not returned to the caller.

A `trap` in a state-pure function has no `state` operand. A `trap` with a
`state` operand in a state-pure function is rejected with V601
(`unexpected_state_operand`). A `trap` without a `state` operand in a
stateful function is rejected with V600 (`missing_state_operand`).

### 9.2 A trap before mutation

A `copy` with `overlap false` whose source and destination ranges overlap
traps with T21 before writing any destination byte. The guards run in order:
null checks, origin and liveness checks, bounds checks of both ranges,
alignment checks, permission checks, the source initialization check, and the
overlap check. The overlap check fails before the first byte is written. The
run ends with `Trap(T21)` and the trace collected before the copy. The
verifier accepts the module when the overlap is a run-time property of the
pointer values; it rejects the module with V622 when it can prove the overlap.

### 9.3 A verifier rejection versus a run-time trap

A module with an uninitialized load can be rejected statically with V610 when
the verifier proves that the read reaches an uninitialized byte. The same
operation can be accepted and then trap with T7 at run time when the
initialization fact is not statically known. A double free can be rejected
with V614 when the verifier proves that the origin is already freed; an
accepted module can trap with T10 at run time. A null dereference can be
rejected with V613 when the verifier proves the pointer is null; an accepted
module can trap with T9 at run time. A verifier rejection has no execution
trace, no fuel charge, and no trap code. A run-time trap is an observable
termination of an accepted module.

## 10. Effect declarations and coverage

The following function declares more effects than its body uses:

```text
module @effect_superset {
  features { "coda.v1.core", "coda.v1.memory" }
  target { triple "x86_64-unknown-linux-gnu" endian little pointer_width 64 features { "sse2" } address_spaces { address_space 0 generic 64 little, address_space 1 stack 64 little, address_space 2 heap 64 little, address_space 3 global 64 little, address_space 4 function 64 little, address_space 5 constant 64 little, address_space 6 thread_local 64 little, address_space 7 device 64 little } calling_conventions { coda, c, sysv64 } stack_alignment 16 max_alignment 64 object_format elf64 reloc_model static code_model small freestanding false dynamic_linking none dynamic_loader none symbol_versioning elf unwind_model itanium gc_model tracing debug_model dwarf feature_dispatch function }
  memory_profile @single_thread { model single_thread allow_atomics false allow_mmio false allow_volatile false thread_scope thread }
  fn @effect_superset(%s0: state, %p: ptr<2>, %v: i32) -> (state) cc c effects { read, write, trap } inline normal {
    ^entry(%s0: state, %p: ptr<2>, %v: i32):
      %s1 = store i32, %v, %p, align 4, state %s0
      return %s1
  }
  export @effect_superset
}
```

which requires `write` and contributes `trap`. The function also declares
`read`, which the body does not use. The declared effect set is a superset of
the body's effects, which is allowed. The verifier accepts the
module. A function that omits `write` is rejected with V624
(`effect_signature_mismatch`) at the instruction. Omitting a required `trap`
token for an instruction with a non-empty Traps column is the same V624
condition. A function that calls a callee with an effect not covered by the
caller is rejected with V624 (`effect_signature_mismatch`) at the call. A
profile check for an effect token other than `volatile` and `mmio` is V625; a
profile check for a `volatile` or `mmio` attribute is V618.

A state-pure function has no state parameter and no state result. It may
declare `trap`, `diverge`, `fail`, or `throw`; it cannot contain a state
effect or call a function with a state effect. A pure function has no effects
at all. A total function has none of `trap`, `diverge`, `fail`, or `throw` in
its effect set. T19 and T20 are
run-contract traps and are outside the function effect set, so a total
function can still be stopped by them. These categories are determined by
the declared effect set, not by a sample execution.

## 11. State, effects, and traps for the core memory examples

The `Traps that can fire` column is the union of the `Traps` column of every
instruction and terminator in the function. It is a syntactic union of the
declared trap sets, not a claim that every listed trap is reachable on every
path. The `State effects` and `Control effects` columns are the declared
effect sets of the function.
The examples in sections 12 through 16 state their own effects and trap
outcomes in their accompanying analysis.

| Example | State in | State out | State effects | Control effects | Traps that can fire |
| --- | --- | --- | --- | --- | --- |
| `@round_trip` | `%s0` | `%s4` | `alloc`, `write`, `read`, `free` | `trap` | T2, T4, T5, T6, T7, T8, T9, T10, T11, T12, T13, T16, T18 |
| `@copy_fill` | `%s0` | `%s7` | `alloc`, `write`, `read`, `free` | `trap` | T2, T4, T5, T6, T7, T8, T9, T10, T11, T12, T13, T16, T18, T21 |
| `@branch_state` | `%s0` | `%s1` or `%s2` | `read` | `trap` | T4, T5, T6, T7, T8, T9, T12, T13, T16 |
| `@join_state` | `%s0` | `%sj` | `read` | `trap` | T4, T5, T6, T7, T8, T9, T12, T13, T16 |
| `@bad_join_state` | `%s0` | `%s2` | `read`, `free` | `trap` | T4, T5, T6, T7, T8, T9, T10, T11, T12, T13, T16 |
| `@split_cert` | `%s0` | `%s6` | `alloc`, `write`, `read`, `sync`, `free` | `trap` | T2, T4, T5, T6, T8, T9, T10, T11, T13, T15, T16, T18 |
| `@bad_cert` | `%s0` | `%sm` | `alloc`, `sync` | `trap` | T2, T4, T6, T15, T18 |
| `@sync_split` | `%s0` | `%sm` | `read`, `write`, `sync` | `trap` | T4, T5, T6, T7, T8, T9, T12, T13, T15, T16 |
| `@atomics` | `%s0` | `%s4` | `atomic`, `read`, `write`, `sync` | `trap` | T4, T5, T6, T8, T9, T14 |
| `@device_access` | `%s0` | `%s2` | `read`, `write`, `volatile`, `mmio` | `trap` | T4, T5, T6, T7, T8, T9, T12, T13, T16 |
| `@trap_state` | `%s0` | `%s_ok` (ok path) or none (trap path) | `read` | `trap` | T8 |
| `@effect_superset` | `%s0` | `%s1` | `read`, `write` | `trap` | T4, T5, T6, T8, T9, T12, T13, T16 |

The `State effects` and `Control effects` columns are the declared effect
sets. The declared set may be a superset of the effects that the body's
instructions contribute, but it may not be a subset. The verifier's memory
analysis rejects a module when it proves a trap on a reachable path. A trap
that depends on run-time values is left to the interpreter. The state token
is consumed by every instruction in the table that has a state effect and by
the terminators `return`, `trap`, `unreachable`, and `diverge`. A branch
passes the state to every successor edge; a join receives it through a block
parameter. A `cert` is consumed only by `state_split` and may not be stored,
placed in an aggregate, returned, or passed to a call. T19 and T20 are
run-contract traps; they are not function effect tokens and are not listed in
the `Traps` column of an instruction.

## 12. Threads, channels, and thread-local storage

The following module uses `coda.v1.threads`, `coda.v1.channels`, and
`coda.v1.tls`. The target descriptor declares address space 6, and the memory
profile is `release_acquire` with a process thread scope. The module declares
a mutex protocol for the state split that creates the child state. The
`thread_spawn` instruction consumes the child state and the parent state and
returns a linear `thread<R, i32>` handle; `thread_join` consumes the handle
and merges the child state back into the parent state.

```text
module @threads_channels_tls {
  features { "coda.v1.core", "coda.v1.memory", "coda.v1.sync", "coda.v1.threads", "coda.v1.channels", "coda.v1.tls" }
  target { triple "x86_64-unknown-linux-gnu" endian little pointer_width 64 features { "sse2" } address_spaces { address_space 0 generic 64 little, address_space 1 stack 64 little, address_space 2 heap 64 little, address_space 3 global 64 little, address_space 4 function 64 little, address_space 5 constant 64 little, address_space 6 thread_local 64 little, address_space 7 device 64 little } calling_conventions { coda, c, sysv64 } stack_alignment 16 max_alignment 64 object_format elf64 reloc_model static code_model small freestanding false dynamic_linking none dynamic_loader none symbol_versioning elf unwind_model itanium gc_model tracing debug_model dwarf feature_dispatch function }
  memory_profile @mt { model release_acquire allow_atomics false allow_mmio false allow_volatile false thread_scope process }
  sync @mutex { kind mutex ordering acq_rel scope process }
  fn @worker(%s: state) -> (i32, state) cc coda effects { read } inline normal {
    ^entry(%s: state):
      %z = const i32 0
      return %z, %s
  }
  fn @spawn_worker(%s0: state) -> (i32, state) cc c effects { alloc, sync, blocking, read, trap } inline normal {
    ^entry(%s0: state):
      %sp, %sc = state_split_sync %s0, @mutex
      %h, %sp1 = thread_spawn @worker(%sc), state %sp
      %r, %sp2 = thread_join %h, state %sp1
      return %r, %sp2
  }
  fn @channel_roundtrip(%s0: state, %v: i32) -> (i32, state) cc c effects { alloc, sync, blocking, trap } inline normal {
    ^entry(%s0: state, %v: i32):
      %c, %s1 = channel_new 1, state %s0
      %s2 = channel_send %c, %v, state %s1
      %cr, %s3 = channel_recv %c, state %s2
      %got = enum_payload channel_result<i32> %cr, @value
      %s4 = channel_close %c, state %s3
      return %got, %s4
  }
  fn @send_closed(%s0: state, %v: i32) -> (state) cc c effects { alloc, sync, blocking, trap } inline normal {
    ^entry(%s0: state, %v: i32):
      %c, %s1 = channel_new 1, state %s0
      %s2 = channel_close %c, state %s1
      %s3 = channel_send %c, %v, state %s2
      return %s3
  }
  fn @bump_tls(%s0: state, %v: i32) -> (i32, state) cc c effects { read, write, trap } inline normal {
    ^entry(%s0: state, %v: i32):
      %p, %s1 = tls_get @counter, state %s0
      %s2 = store i32, %v, %p, align 4, state %s1
      %x, %s3 = load i32, %p, align 4, state %s2
      return %x, %s3
  }
  export @spawn_worker
  export @channel_roundtrip
  export @send_closed
  export @bump_tls
  thread_local @counter : i32 = const i32 0
}
```

The verifier accepts the module. `@worker` has the child entry signature
`(state) -> (i32, state)` and declares `read`; `@spawn_worker` splits the
parent state with `state_split_sync`, spawns the child with the child state,
and joins the handle. `thread_spawn` contributes `sync` and `alloc`,
`thread_join` contributes `sync`, `blocking`, the child's `read`, and the
child's control effects, and the instructions trap T15, T18, and T24. The
function declares `alloc`, `sync`, `blocking`, `read`, and `trap`.
`@channel_roundtrip` creates a capacity-1 channel, sends one value, receives
it as `channel_result<i32>`, extracts the `@value` payload with `enum_payload`,
and closes the channel. The blocking send and receive contribute `blocking`,
and `channel_new` contributes `alloc`; the function declares `alloc`, `sync`,
`blocking`, and `trap`. `@send_closed` closes the channel before sending; the
module verifies, and the send traps T25 at run time. `@bump_tls` obtains the
current thread's `ptr<6>` with `tls_get`, stores and loads the thread-local
cell, and declares `read`, `write`, and `trap`. A linear value cannot be a
channel element (V637); a thread entry whose signature is not the child
state, its arguments, and a state result is V636; a cross-thread use of a
thread-private origin is V636; and a module that uses a thread or channel
instruction without the corresponding feature is V116.

## 13. Async, futures, and cancellation

The following module uses `coda.v1.async`. The future body suspends once and
returns its argument; `future_new` captures the non-linear argument and does
not run the body, `future_waker` creates a non-linear waker, `future_poll`
polls the body and returns the future and state, and `future_cancel` consumes
the future and runs its cleanup. The memory profile is `single_thread`, which
permits cooperative async tasks because they do not require interthread
visibility.

```text
module @async_future {
  features { "coda.v1.core", "coda.v1.memory", "coda.v1.async" }
  target { triple "x86_64-unknown-linux-gnu" endian little pointer_width 64 features { "sse2" } address_spaces { address_space 0 generic 64 little, address_space 1 stack 64 little, address_space 2 heap 64 little, address_space 3 global 64 little, address_space 4 function 64 little, address_space 5 constant 64 little, address_space 6 thread_local 64 little, address_space 7 device 64 little } calling_conventions { coda, c, sysv64 } stack_alignment 16 max_alignment 64 object_format elf64 reloc_model static code_model small freestanding false dynamic_linking none dynamic_loader none symbol_versioning elf unwind_model itanium gc_model tracing debug_model dwarf feature_dispatch function }
  memory_profile @single_thread { model single_thread allow_atomics false allow_mmio false allow_volatile false thread_scope thread }
  fn @future_body(%s: state, %x: i32) -> (i32, state) cc coda effects { async } inline normal {
    ^entry(%s: state, %x: i32):
      %s1 = suspend, state %s
      return %x, %s1
  }
  fn @run_future(%s0: state, %x: i32) -> (i32, state) cc c effects { alloc, async, trap } inline normal {
    ^entry(%s0: state, %x: i32):
      %f, %s1 = future_new @future_body(%x), state %s0
      %w, %s2 = future_waker %f, state %s1
      %p, %f2, %s3 = future_poll %f, %w, state %s2
      %ok, %s4 = future_cancel %f2, state %s3
      %r = zext i1 i32 %ok
      return %r, %s4
  }
  fn @take_pending(%s0: state, %x: i32) -> (i32, state) cc c effects { alloc, async, trap } inline normal {
    ^entry(%s0: state, %x: i32):
      %f, %s1 = future_new @future_body(%x), state %s0
      %v, %s2 = future_take %f, state %s1
      return %v, %s2
  }
  export @run_future
  export @take_pending
}
```

The verifier accepts the module. `@future_body` has the body signature
`(state, i32) -> (i32, state)` and the `async` row; `suspend` consumes and
produces the state and contributes `async`. `future_new` contributes `alloc`,
`async`, and `trap`; `future_waker` contributes `async`; `future_poll`
contributes `async` plus the body row; `future_cancel` contributes `async`
plus the cleanup row and `trap`. `@run_future` declares `alloc`, `async`, and
`trap`. `@take_pending` calls `future_take` on a future whose body has not run;
the module verifies, and the take traps T26 at run time. A linear value live
across `suspend` other than the state is V638; a future body that captures a
linear value is V638; and a resource contract whose `max_suspensions` is
exceeded traps T34 at run time. A module that uses a future or task type
without `coda.v1.async` is V116.

## 14. Effect handlers, continuations, and recoverable failure

The first module uses `coda.v1.handlers` and `coda.v1.effect_rows`. It declares
the `@clock.now` operation with token image `external`, performs the operation
under a function row that contains the operation item, installs and removes a
`handler<{ @clock.now }>`, and uses one-shot continuations with `resume` and
`abort`.

```text
module @effect_handlers {
  features { "coda.v1.core", "coda.v1.memory", "coda.v1.handlers", "coda.v1.effect_rows" }
  target { triple "x86_64-unknown-linux-gnu" endian little pointer_width 64 features { "sse2" } address_spaces { address_space 0 generic 64 little, address_space 1 stack 64 little, address_space 2 heap 64 little, address_space 3 global 64 little, address_space 4 function 64 little, address_space 5 constant 64 little, address_space 6 thread_local 64 little, address_space 7 device 64 little } calling_conventions { coda, c, sysv64 } stack_alignment 16 max_alignment 64 object_format elf64 reloc_model static code_model small freestanding false dynamic_linking none dynamic_loader none symbol_versioning elf unwind_model itanium gc_model tracing debug_model dwarf feature_dispatch function }
  memory_profile @single_thread { model single_thread allow_atomics false allow_mmio false allow_volatile false thread_scope thread }
  fn @stamp(%s: state) -> (i64, state) cc coda effects { external, handler, @clock.now, trap } inline normal {
    ^entry(%s: state):
      %t, %s1 = perform @clock.now(), state %s
      return %t, %s1
  }
  fn @install_clock(%s: state, %h: handler<{ @clock.now }>) -> (handler_scope, state) cc coda effects { handler, @clock.now } inline normal {
    ^entry(%s: state, %h: handler<{ @clock.now }>):
      %scope, %s1 = handler_install %h, state %s
      return %scope, %s1
  }
  fn @remove_scope(%s: state, %scope: handler_scope) -> (state) cc coda effects { handler } inline normal {
    ^entry(%s: state, %scope: handler_scope):
      %s1 = handler_remove %scope, state %s
      return %s1
  }
  fn @install_and_remove(%s: state, %h: handler<{ @clock.now }>) -> (state) cc coda effects { handler, @clock.now } inline normal {
    ^entry(%s: state, %h: handler<{ @clock.now }>):
      %scope, %s1 = handler_install %h, state %s
      %s2 = handler_remove %scope, state %s1
      return %s2
  }
  fn @resume_cont(%s: state, %c: cont<i64, i64>, %v: i64) -> (i64, state) cc coda effects { handler, trap } inline normal {
    ^entry(%s: state, %c: cont<i64, i64>, %v: i64):
      %r, %s1 = resume %c, %v, state %s
      return %r, %s1
  }
  fn @abort_cont(%s: state, %c: cont<i64, i64>, %v: i64) -> (i64, state) cc coda effects { handler, trap } inline normal {
    ^entry(%s: state, %c: cont<i64, i64>, %v: i64):
      %r, %s1 = abort %c, %v, state %s
      return %r, %s1
  }
  fn @run_stamp(%s: state) -> (i64, state) cc c effects { external, handler, @clock.now, trap } inline normal {
    ^entry(%s: state):
      %t, %s1 = call @stamp(%s)
      return %t, %s1
  }
  export @run_stamp
  effect @clock.now {
    kind state
    token external
    params { }
    result i64
  }
}
```

The verifier accepts the module. `@stamp` performs `@clock.now`; the
`perform` instruction contributes the operation item `@clock.now`, the
`handler` token, and `trap`, and the operation item has token image
`external`. `@install_clock` and `@install_and_remove` install a handler whose
closed row `{ @clock.now }` is an explicit item of the ambient row;
`handler_install` consumes the linear handler and returns a linear
`handler_scope`, and `handler_remove` consumes the scope and runs cleanup.
`@resume_cont` and `@abort_cont` consume the linear one-shot continuation
exactly once. A handler clause that returns without consuming its continuation
is V634; a second use of a continuation is V634; a handler row that is not a
subset of the explicit ambient row is V633; and a `perform` with no installed
handler traps T28 at run time.

The second module uses `coda.v1.fail` and `coda.v1.effect_rows`. It shows the
`fail<T>` terminator, the `try` handler that discharges `fail<i32>`, and the
fallible `alloc_try` instruction. The `with attempt` source construct lowers to
this `try` form over an outlined function; a source failure is never lowered
to a trap.

```text
module @recoverable_failure {
  features { "coda.v1.core", "coda.v1.memory", "coda.v1.fail", "coda.v1.effect_rows" }
  target { triple "x86_64-unknown-linux-gnu" endian little pointer_width 64 features { "sse2" } address_spaces { address_space 0 generic 64 little, address_space 1 stack 64 little, address_space 2 heap 64 little, address_space 3 global 64 little, address_space 4 function 64 little, address_space 5 constant 64 little, address_space 6 thread_local 64 little, address_space 7 device 64 little } calling_conventions { coda, c, sysv64 } stack_alignment 16 max_alignment 64 object_format elf64 reloc_model static code_model small freestanding false dynamic_linking none dynamic_loader none symbol_versioning elf unwind_model itanium gc_model tracing debug_model dwarf feature_dispatch function }
  memory_profile @single_thread { model single_thread allow_atomics false allow_mmio false allow_volatile false thread_scope thread }
  fn @parse(%x: i32) -> (i32) cc coda effects { fail<i32> } inline normal {
    ^entry(%x: i32):
      %z = const i32 0
      %neg = icmp slt i32 %x, %z
      br %neg, ^bad(), ^ok()
    ^ok():
      return %x
    ^bad():
      fail i32, %x
  }
  fn @on_fail(%e: i32) -> (i32) cc coda effects { } inline normal {
    ^entry(%e: i32):
      %z = const i32 0
      return %z
  }
  fn @recover(%x: i32) -> (i32) cc c effects { } inline normal {
    ^entry(%x: i32):
      %r = try @parse(%x) catch @on_fail
      return %r
  }
  fn @alloc_or_fail(%s0: state) -> (ptr<2>, state) cc coda effects { alloc, fail<i32>, trap } inline normal {
    ^entry(%s0: state):
      %p, %ok, %s1 = alloc_try ptr<2>, 4, align 4, kind heap, state %s0
      %zero = const i1 0
      %failed = icmp eq i1 %ok, %zero
      br %failed, ^oom(%s1), ^done(%s1)
    ^oom(%s_oom: state):
      %code = const i32 1
      fail i32, %code, state %s_oom
    ^done(%s_done: state):
      return %p, %s_done
  }
  export @recover
}
```

The verifier accepts the module. `@parse` has the control row `{ fail<i32> }`
and no state token; `@bad` executes `fail i32, %x` without a state operand
because the function is state-pure. `@on_fail` is the state-pure handler
`(i32) -> (i32)`. The `try` instruction calls `@parse`, discharges its
`fail<i32>`, and contributes the handler row `{ }`; `@recover` therefore has
an empty row. `@alloc_or_fail` uses `alloc_try`, checks the success flag, and
raises `fail i32` on the failure path; it declares `alloc`, `fail<i32>`, and
`trap` because `alloc_try` can still trap T2, T4, or T6. A malformed failure
handler is V635; a `fail` payload type mismatch is V635; an uncaught failure is
an uncaught failure outcome, not a T-code; and a source failure is never
lowered to a trap.

## 15. State regions, arena allocation, and mutable views

The following module uses `coda.v1.state_regions`, `coda.v1.arena`,
`coda.v1.collections`, and `coda.v1.mutable_views`. The region declaration and
the `region_create` and `region_join` instructions partition and restore the
global state. The arena allocation uses the `arena` kind. The mutable view
converts a `mut slice<i32>` to a read-only `slice<i32>` with `view_read`. The
module also declares the implied `coda.v1.effect_rows` feature for the
parameterized region effect and `coda.v1.memory` for pointers and state.

```text
module @regions_arena_views {
  features { "coda.v1.core", "coda.v1.memory", "coda.v1.effect_rows", "coda.v1.state_regions", "coda.v1.arena", "coda.v1.collections", "coda.v1.mutable_views" }
  target { triple "x86_64-unknown-linux-gnu" endian little pointer_width 64 features { "sse2" } address_spaces { address_space 0 generic 64 little, address_space 1 stack 64 little, address_space 2 heap 64 little, address_space 3 global 64 little, address_space 4 function 64 little, address_space 5 constant 64 little, address_space 6 thread_local 64 little, address_space 7 device 64 little } calling_conventions { coda, c, sysv64 } stack_alignment 16 max_alignment 64 object_format elf64 reloc_model static code_model small freestanding false dynamic_linking none dynamic_loader none symbol_versioning elf unwind_model itanium gc_model tracing debug_model dwarf feature_dispatch function }
  memory_profile @single_thread { model single_thread allow_atomics false allow_mmio false allow_volatile false thread_scope thread }
  fn @region_roundtrip(%s0: state, %p: ptr<2>, %len: i64) -> (i32, state) cc c effects { region, read, trap } inline normal {
    ^entry(%s0: state, %p: ptr<2>, %len: i64):
      %r0, %s1 = region_create @r, %p, %len, state %s0
      %x, %r1 = load i32, %p, align 4, state %r0
      %s2 = region_join %r1, state %s1
      return %x, %s2
  }
  fn @arena_cell(%s0: state, %v: i32) -> (i32, state) cc c effects { alloc, write, read, free, trap } inline normal {
    ^entry(%s0: state, %v: i32):
      %p, %s1 = alloc ptr<2>, 16, align 8, kind arena, state %s0
      %s2 = store i32, %v, %p, align 4, state %s1
      %x, %s3 = load i32, %p, align 4, state %s2
      %s4 = free %p, state %s3
      return %x, %s4
  }
  fn @mut_view(%s0: state, %v: i32) -> (i32, state) cc c effects { alloc, write, read, free, trap } inline normal {
    ^entry(%s0: state, %v: i32):
      %vec, %s1 = vec_new vec<i32>, 4, state %s0
      %start = const i64 0
      %len = const i64 4
      %ms = vec_slice_mut vec<i32> %vec, %start, %len
      %s2 = slice_store i32, %ms, %start, %v, state %s1
      %ro = view_read slice<i32> %ms
      %x, %s3 = slice_load i32, %ro, %start, state %s2
      %s4 = vec_release vec<i32>, %vec, state %s3
      return %x, %s4
  }
  export @region_roundtrip
  export @arena_cell
  export @mut_view
  region @r
}
```

The complete module verifies. `@region_roundtrip` creates a region token for
the range `[%p, %p + %len)`, loads through the region token, and returns the
region grants to the global state with `region_join`. `region_create`
contributes `region` and traps T4 and T8; the load contributes `read` and
`trap`; `region_join` contributes `region` and traps T15. `@arena_cell`
allocates with kind `arena`, stores and loads one `i32`, and frees the owner;
the module declares `coda.v1.arena`. `@mut_view` creates a `vec<i32>`,
produces a `mut slice<i32>` with `vec_slice_mut`, stores through the mutable
view, converts it to a read-only `slice<i32>` with `view_read`, loads through
the read-only view, and releases the vector. A store through a read-only view
is V612; a linear element type in a view or collection is V629; a malformed
view or collection layout is V649; and a `mut slice<T>` or `mut span` without
`coda.v1.mutable_views` is V116.

## 16. Garbage collection and exceptions

The following module uses `coda.v1.gc`. It allocates two GC-managed objects,
stores the child reference into the parent object, records the edge with
`gc_barrier`, reaches a safepoint, and requests a collection. The target
descriptor uses the tracing GC model.

```text
module @gc_module {
  features { "coda.v1.core", "coda.v1.memory", "coda.v1.gc" }
  target { triple "x86_64-unknown-linux-gnu" endian little pointer_width 64 features { "sse2" } address_spaces { address_space 0 generic 64 little, address_space 1 stack 64 little, address_space 2 heap 64 little, address_space 3 global 64 little, address_space 4 function 64 little, address_space 5 constant 64 little, address_space 6 thread_local 64 little, address_space 7 device 64 little } calling_conventions { coda, c, sysv64 } stack_alignment 16 max_alignment 64 object_format elf64 reloc_model static code_model small freestanding false dynamic_linking none dynamic_loader none symbol_versioning elf unwind_model itanium gc_model tracing debug_model dwarf feature_dispatch function }
  memory_profile @single_thread { model single_thread allow_atomics false allow_mmio false allow_volatile false thread_scope thread }
  fn @gc_store(%s0: state) -> (i32, state) cc c effects { alloc, gc, write, trap } inline normal {
    ^entry(%s0: state):
      %g, %s1 = gc_alloc gc<2>, 8, align 8, state %s0
      %child, %s2 = gc_alloc gc<2>, 4, align 4, state %s1
      %s3 = store gc<2>, %child, %g, align 8, state %s2
      %s4 = gc_barrier %g, %child, state %s3
      %s5 = gc_safepoint, state %s4
      %s6 = gc_collect, state %s5
      %z = const i32 0
      return %z, %s6
  }
  export @gc_store
}
```

The verifier accepts the module. `gc_alloc` creates a GC-managed origin with
the `alloc` and `gc` effects and traps T2, T4, T6, and T18. The store of the
GC reference into the GC origin is followed by `gc_barrier` in the same block
with no intervening safepoint; the barrier contributes `gc` and traps T30 on a
non-GC origin. `gc_safepoint` and `gc_collect` contribute `gc` and have no
trap. The function declares `alloc`, `gc`, `write`, and `trap`. A missing
barrier is V640; a `free` of a GC origin is V615; a `ptrtoint` or `inttoptr`
on a GC reference is V617; and a target that cannot support GC is V723.

The following module uses `coda.v1.exceptions`. It declares an exception tag,
throws a payload, catches it with `try_exc`, and also shows a function-level
unwind pad with `landingpad` and `exception_payload`. The target descriptor
uses the Itanium unwind model.

```text
module @exception_module {
  features { "coda.v1.core", "coda.v1.memory", "coda.v1.exceptions", "coda.v1.effect_rows" }
  target { triple "x86_64-unknown-linux-gnu" endian little pointer_width 64 features { "sse2" } address_spaces { address_space 0 generic 64 little, address_space 1 stack 64 little, address_space 2 heap 64 little, address_space 3 global 64 little, address_space 4 function 64 little, address_space 5 constant 64 little, address_space 6 thread_local 64 little, address_space 7 device 64 little } calling_conventions { coda, c, sysv64 } stack_alignment 16 max_alignment 64 object_format elf64 reloc_model static code_model small freestanding false dynamic_linking none dynamic_loader none symbol_versioning elf unwind_model itanium gc_model tracing debug_model dwarf feature_dispatch function }
  memory_profile @single_thread { model single_thread allow_atomics false allow_mmio false allow_volatile false thread_scope thread }
  fn @may_throw(%x: i32) -> (i32) cc coda effects { throw<i32> } inline normal {
    ^entry(%x: i32):
      %z = const i32 0
      %neg = icmp slt i32 %x, %z
      br %neg, ^bad(), ^ok()
    ^ok():
      return %x
    ^bad():
      throw @parse_failed, %x
  }
  fn @catch_parse(%e: exception) -> (i32) cc coda effects { trap } inline normal {
    ^entry(%e: exception):
      %v = exception_payload i32, %e
      return %v
  }
  fn @recover_exc(%x: i32) -> (i32) cc c effects { trap } inline normal {
    ^entry(%x: i32):
      %r = try_exc @may_throw(%x) catch @catch_parse
      return %r
  }
  fn @may_throw_state(%s: state, %x: i32) -> (i32, state) cc coda effects { read, throw<i32> } inline normal {
    ^entry(%s: state, %x: i32):
      %z = const i32 0
      %neg = icmp slt i32 %x, %z
      br %neg, ^bad(%s), ^ok(%s)
    ^ok(%s_ok: state):
      return %x, %s_ok
    ^bad(%s_bad: state):
      throw @parse_failed, %x, state %s_bad
  }
  fn @with_pad(%s: state, %x: i32) -> (i32, state) cc c effects { read, throw<i32>, trap } unwind ^pad inline normal {
    ^entry(%s: state, %x: i32):
      %r, %s1 = call @may_throw_state(%s, %x)
      return %r, %s1
    ^pad(%s_pad: state):
      %e, %s2 = landingpad, state %s_pad
      %v = exception_payload i32, %e
      return %v, %s2
  }
  export @recover_exc
  export @with_pad
  exception @parse_failed : i32
}
```

The verifier accepts the module. `@may_throw` is state-pure with the control
row `{ throw<i32> }`; `@catch_parse` is the state-pure handler
`(exception) -> (i32)` and declares `trap` because `exception_payload` traps
T29 on a tag or payload mismatch. `@recover_exc` calls `try_exc`, which
discharges the callee's `throw<i32>` and contributes the handler row `{ trap }`.
`@with_pad` declares `unwind ^pad`; the pad block is entered only by unwinding,
starts with `landingpad`, extracts the payload, and returns normally. The
function declares `read`, `throw<i32>`, and `trap`. A trap is terminal and
cannot be caught; an exception unwinds and can be caught; an uncaught
exception is an uncaught exception outcome, not a T-code. A malformed
exception declaration, handler, landing pad, or unwind is V639; a target that
cannot support unwinding is V724; and a function with a `landingpad` that is
not the entry of a handler or an unwind pad is V639.

## 17. Runtime traps for the complete v1 features

The verifier rejects a statically provable violation with the corresponding
V-code. An accepted module can still reach a runtime guard; the table names a
module or function in this cookbook and the dynamic condition that reaches the
guard. T24 through T35 are the complete-v1 trap codes of the effects and
concurrency specification; T36 through T38 are the target-specific codes of
the target and ABI specification. A trap is terminal and is not a verifier
rejection.

| Trap | Name | Example and dynamic condition | Expected outcome |
| --- | --- | --- | --- |
| T24 | `thread_error` | A `thread_join`, `thread_await`, `thread_race`, or `thread_detach` observes a thread handle invalidated at run time; a statically invalid handle is V636. | `Trap(T24)` |
| T25 | `channel_error` | `@send_closed` in section 12 sends on a closed channel. | `Trap(T25)` |
| T26 | `future_error` | `@take_pending` in section 13 takes a future whose body has not completed. | `Trap(T26)` |
| T27 | `continuation_error` | A `resume` or `abort` uses a continuation after its handler is removed; a provable escape is V634. | `Trap(T27)` |
| T28 | `unhandled_operation` | `@stamp` in section 14 performs `@clock.now` with no installed handler. | `Trap(T28)` |
| T29 | `exception_error` | `exception_payload` observes a tag or payload type that does not match the requested type; a provable mismatch is V639. | `Trap(T29)` |
| T30 | `invalid_gc_operation` | `gc_barrier` records an edge on a non-GC origin; a provable case is V640. | `Trap(T30)` |
| T31 | `invalid_region` | A region token is used outside its region or with authority it does not hold; a provable case is V641. | `Trap(T31)` |
| T32 | `dynamic_link_error` | `@resolve_puts` in section 14 cannot load the library or resolve the symbol. | `Trap(T32)` |
| T33 | `feature_unavailable` | A dispatch in section 14 has no variant whose required feature is present; a malformed dispatch is V643. | `Trap(T33)` |
| T34 | `suspension_limit` | A resource contract with a finite `max_suspensions` bound is exceeded by a `suspend` execution. | `Trap(T34)` |
| T35 | `operation_limit` | A resource contract with a finite `max_ops` bound is exceeded by an effect operation. | `Trap(T35)` |
| T36 | `board_fault` | The board module in section 15 of the basics cookbook accesses an invalid vector-table, startup, interrupt, or memory-map entry. | `Trap(T36)` |
| T37 | `component_abi_violation` | The component module in section 15 of the basics cookbook violates a Canonical ABI lift, lower, borrow, or handle rule. | `Trap(T37)` |
| T38 | `range_violation` | A `fin` value, checked `f128` conversion, or wide-integer conversion is out of range. T13 is the separate code for an out-of-range or NaN numeric conversion and an unencodable load, store, or call-boundary value. | `Trap(T38)` |

The `single_thread` memory profile permits cooperative async tasks, effect
handlers, recoverable failure, state regions, garbage collection, exceptions,
dynamic linking, runtime feature dispatch, and thread-local storage for its
one thread. It rejects `thread_spawn`, channel operations, and every
instruction with the `sync`, `atomic`, `volatile`, or `mmio` effect with V625.
A data race is an invalid execution, not a trap and not a T-code.
