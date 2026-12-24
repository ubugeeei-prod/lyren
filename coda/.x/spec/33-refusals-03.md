# Coda cookbook: negative verifier examples · 3

[← 33-refusals-02](33-refusals-02.md) · [Contents](README.md) · [33-refusals-04 →](33-refusals-04.md)

[Extension proposal](contracts.md#extension-proposal) · “Wire v1” here denotes the proposed format · Part 3 of 6

### V622: invalid disjointness certificate

Invalid module:

```text
module @neg {
  features { "coda.v1.core", "coda.v1.memory", "coda.v1.sync", "coda.v1.cert" }
  target { triple "x86_64-unknown-linux-gnu" endian little pointer_width 64 features { "sse2" } address_spaces { address_space 0 generic 64 little, address_space 1 stack 64 little, address_space 2 heap 64 little, address_space 3 global 64 little, address_space 4 function 64 little, address_space 5 constant 64 little, address_space 6 thread_local 64 little, address_space 7 device 64 little } calling_conventions { coda, c, sysv64 } stack_alignment 16 max_alignment 64 object_format elf64 reloc_model static code_model small freestanding false dynamic_linking none dynamic_loader none symbol_versioning elf unwind_model itanium gc_model tracing debug_model dwarf feature_dispatch function }
  memory_profile @release_acquire { model release_acquire allow_atomics false allow_mmio false allow_volatile false thread_scope process }
  fn @f(%s: state) -> (state) cc c effects { alloc, sync, trap } inline normal {
    ^entry(%s: state):
      %a, %s1 = alloc ptr<2>, 32, align 8, kind heap, state %s
      %eight = const i64 8
      %b = ptr_add ptr<2> %a, %eight
      %c = cert_disjoint %a, 16, %b, 16
      %sa, %sb = state_split %s1, %c
      %sm = state_merge %sa, %sb
      return %sm
  }
}
```

Expected diagnostic: `V622@1167`. The verifier reports V622 at the certificate instruction. The ranges `[0, 16)` and `[8, 24)` of the same origin overlap, so the certificate does not prove disjointness.

Corrected module:

```text
module @neg {
  features { "coda.v1.core", "coda.v1.memory", "coda.v1.sync", "coda.v1.cert" }
  target { triple "x86_64-unknown-linux-gnu" endian little pointer_width 64 features { "sse2" } address_spaces { address_space 0 generic 64 little, address_space 1 stack 64 little, address_space 2 heap 64 little, address_space 3 global 64 little, address_space 4 function 64 little, address_space 5 constant 64 little, address_space 6 thread_local 64 little, address_space 7 device 64 little } calling_conventions { coda, c, sysv64 } stack_alignment 16 max_alignment 64 object_format elf64 reloc_model static code_model small freestanding false dynamic_linking none dynamic_loader none symbol_versioning elf unwind_model itanium gc_model tracing debug_model dwarf feature_dispatch function }
  memory_profile @release_acquire { model release_acquire allow_atomics false allow_mmio false allow_volatile false thread_scope process }
  fn @f(%s: state) -> (state) cc c effects { alloc, sync, trap } inline normal {
    ^entry(%s: state):
      %a, %s1 = alloc ptr<2>, 16, align 8, kind heap, state %s
      %b, %s2 = alloc ptr<2>, 16, align 8, kind heap, state %s1
      %c = cert_disjoint %a, 16, %b, 16
      %sa, %sb = state_split %s2, %c
      %sm = state_merge %sa, %sb
      return %sm
  }
}
```

The corrected module verifies. The corrected function allocates two distinct origins and certifies their first 16 bytes.

### V624: effect signature mismatch at a call

Invalid module:

```text
module @neg {
  features { "coda.v1.core", "coda.v1.memory" }
  target { triple "x86_64-unknown-linux-gnu" endian little pointer_width 64 features { "sse2" } address_spaces { address_space 0 generic 64 little, address_space 1 stack 64 little, address_space 2 heap 64 little, address_space 3 global 64 little, address_space 4 function 64 little, address_space 5 constant 64 little, address_space 6 thread_local 64 little, address_space 7 device 64 little } calling_conventions { coda, c, sysv64 } stack_alignment 16 max_alignment 64 object_format elf64 reloc_model static code_model small freestanding false dynamic_linking none dynamic_loader none symbol_versioning elf unwind_model itanium gc_model tracing debug_model dwarf feature_dispatch function }
  memory_profile @single_thread { model single_thread allow_atomics false allow_mmio false allow_volatile false thread_scope thread }
  fn @callee(%s: state, %p: ptr<2>, %v: i32) -> (state) cc c effects { write, trap } inline normal {
    ^entry(%s: state, %p: ptr<2>, %v: i32):
      %s1 = store i32, %v, %p, align 4, state %s
      return %s1
  }
  fn @caller(%s: state, %p: ptr<2>, %v: i32) -> (state) cc c effects { read, trap } inline normal {
    ^entry(%s: state, %p: ptr<2>, %v: i32):
      %s1 = call @callee(%s, %p, %v)
      return %s1
  }
}
```

Expected diagnostic: `V624@1259`. The verifier reports V624 at the call instruction. `@callee` has the `write` effect; `@caller` declares only `read` and `trap`. The call contributes `write`, which the caller does not cover. V624 is the effect-signature mismatch: the function's declared effect set does not cover an instruction or call. A function that omits a required `trap` token for an instruction with a non-empty Traps column is the same V624 condition. The profile check for a disallowed effect token other than `volatile` and `mmio` is V625; a disallowed `volatile` or `mmio` access is V618.

Corrected module:

```text
module @neg {
  features { "coda.v1.core", "coda.v1.memory" }
  target { triple "x86_64-unknown-linux-gnu" endian little pointer_width 64 features { "sse2" } address_spaces { address_space 0 generic 64 little, address_space 1 stack 64 little, address_space 2 heap 64 little, address_space 3 global 64 little, address_space 4 function 64 little, address_space 5 constant 64 little, address_space 6 thread_local 64 little, address_space 7 device 64 little } calling_conventions { coda, c, sysv64 } stack_alignment 16 max_alignment 64 object_format elf64 reloc_model static code_model small freestanding false dynamic_linking none dynamic_loader none symbol_versioning elf unwind_model itanium gc_model tracing debug_model dwarf feature_dispatch function }
  memory_profile @single_thread { model single_thread allow_atomics false allow_mmio false allow_volatile false thread_scope thread }
  fn @callee(%s: state, %p: ptr<2>, %v: i32) -> (state) cc c effects { write, trap } inline normal {
    ^entry(%s: state, %p: ptr<2>, %v: i32):
      %s1 = store i32, %v, %p, align 4, state %s
      return %s1
  }
  fn @caller(%s: state, %p: ptr<2>, %v: i32) -> (state) cc c effects { read, write, trap } inline normal {
    ^entry(%s: state, %p: ptr<2>, %v: i32):
      %s1 = call @callee(%s, %p, %v)
      return %s1
  }
}
```

The corrected module verifies. The corrected caller declares `write` in addition to `read` and `trap`.

### V625: effect not allowed by the memory or target profile

Invalid module:

```text
module @neg {
  features { "coda.v1.core", "coda.v1.memory", "coda.v1.atomics" }
  target { triple "x86_64-unknown-linux-gnu" endian little pointer_width 64 features { "sse2" } address_spaces { address_space 0 generic 64 little, address_space 1 stack 64 little, address_space 2 heap 64 little, address_space 3 global 64 little, address_space 4 function 64 little, address_space 5 constant 64 little, address_space 6 thread_local 64 little, address_space 7 device 64 little } calling_conventions { coda, c, sysv64 } stack_alignment 16 max_alignment 64 object_format elf64 reloc_model static code_model small freestanding false dynamic_linking none dynamic_loader none symbol_versioning elf unwind_model itanium gc_model tracing debug_model dwarf feature_dispatch function }
  memory_profile @single_thread { model single_thread allow_atomics false allow_mmio false allow_volatile false thread_scope thread }
  fn @f(%s: state, %p: ptr<2>) -> (i32, state) cc c effects { atomic, read, trap } inline normal {
    ^entry(%s: state, %p: ptr<2>):
      %v, %s1 = atomic_load i32, %p, acquire, align 4, state %s
      return %v, %s1
  }
}
```

Expected diagnostic: `V625@1057`. The verifier reports V625 at the `atomic_load` instruction. The `single_thread` profile sets `allow_atomics false`; the `atomic` effect is not allowed by the profile. The function declares `atomic`, so the effect-coverage check does not fail first. V625 covers an effect token other than `volatile` and `mmio` that the profile does not allow; a disallowed `volatile` or `mmio` access is V618. The stage 7 V625 check precedes the stage 8 V618 check.

Corrected module:

```text
module @neg {
  features { "coda.v1.core", "coda.v1.memory", "coda.v1.atomics" }
  target { triple "x86_64-unknown-linux-gnu" endian little pointer_width 64 features { "sse2" } address_spaces { address_space 0 generic 64 little, address_space 1 stack 64 little, address_space 2 heap 64 little, address_space 3 global 64 little, address_space 4 function 64 little, address_space 5 constant 64 little, address_space 6 thread_local 64 little, address_space 7 device 64 little } calling_conventions { coda, c, sysv64 } stack_alignment 16 max_alignment 64 object_format elf64 reloc_model static code_model small freestanding false dynamic_linking none dynamic_loader none symbol_versioning elf unwind_model itanium gc_model tracing debug_model dwarf feature_dispatch function }
  memory_profile @mt { model release_acquire allow_atomics true allow_mmio false allow_volatile false thread_scope process }
  fn @f(%s: state, %p: ptr<2>) -> (i32, state) cc c effects { atomic, read, trap } inline normal {
    ^entry(%s: state, %p: ptr<2>):
      %v, %s1 = atomic_load i32, %p, acquire, align 4, state %s
      return %v, %s1
  }
}
```

The corrected module verifies. The corrected memory profile permits atomics.

### V607: access address space not allowed

Invalid module:

```text
module @neg {
  features { "coda.v1.core", "coda.v1.memory" }
  target { triple "x86_64-unknown-linux-gnu" endian little pointer_width 64 features { "sse2" } address_spaces { address_space 0 generic 64 little, address_space 1 stack 64 little, address_space 2 heap 64 little, address_space 3 global 64 little, address_space 4 function 64 little, address_space 5 constant 64 little, address_space 6 thread_local 64 little, address_space 7 device 64 little } calling_conventions { coda, c, sysv64 } stack_alignment 16 max_alignment 64 object_format elf64 reloc_model static code_model small freestanding false dynamic_linking none dynamic_loader none symbol_versioning elf unwind_model itanium gc_model tracing debug_model dwarf feature_dispatch function }
  memory_profile @single_thread { model single_thread allow_atomics false allow_mmio false allow_volatile false thread_scope thread }
  fn @f(%s: state, %p: ptr<7>) -> (i32, state) cc c effects { read, trap } inline normal {
    ^entry(%s: state, %p: ptr<7>):
      %v, %s1 = load i32, %p, align 4, state %s
      return %v, %s1
  }
}
```

Expected diagnostic: `V607@1040`. The verifier reports V607 at the pointer operand. Address space 7 is declared, but the `single_thread` memory profile does not allow address space 7, so the access is rejected with V607. The load also lacks the `mmio` and `volatile` attributes; the V607 address-space check is the first failure because it precedes the V618 volatile and MMIO attribute check.

Corrected module:

```text
module @neg {
  features { "coda.v1.core", "coda.v1.memory" }
  target { triple "x86_64-unknown-linux-gnu" endian little pointer_width 64 features { "sse2" } address_spaces { address_space 0 generic 64 little, address_space 1 stack 64 little, address_space 2 heap 64 little, address_space 3 global 64 little, address_space 4 function 64 little, address_space 5 constant 64 little, address_space 6 thread_local 64 little, address_space 7 device 64 little } calling_conventions { coda, c, sysv64 } stack_alignment 16 max_alignment 64 object_format elf64 reloc_model static code_model small freestanding false dynamic_linking none dynamic_loader none symbol_versioning elf unwind_model itanium gc_model tracing debug_model dwarf feature_dispatch function }
  memory_profile @single_thread { model single_thread allow_atomics false allow_mmio false allow_volatile false thread_scope thread }
  fn @f(%s: state, %p: ptr<2>) -> (i32, state) cc c effects { read, trap } inline normal {
    ^entry(%s: state, %p: ptr<2>):
      %v, %s1 = load i32, %p, align 4, state %s
      return %v, %s1
  }
}
```

The corrected module verifies. The corrected function uses address space 2.

### V608: access alignment too small

Invalid module:

```text
module @neg {
  features { "coda.v1.core", "coda.v1.memory" }
  target { triple "x86_64-unknown-linux-gnu" endian little pointer_width 64 features { "sse2" } address_spaces { address_space 0 generic 64 little, address_space 1 stack 64 little, address_space 2 heap 64 little, address_space 3 global 64 little, address_space 4 function 64 little, address_space 5 constant 64 little, address_space 6 thread_local 64 little, address_space 7 device 64 little } calling_conventions { coda, c, sysv64 } stack_alignment 16 max_alignment 64 object_format elf64 reloc_model static code_model small freestanding false dynamic_linking none dynamic_loader none symbol_versioning elf unwind_model itanium gc_model tracing debug_model dwarf feature_dispatch function }
  memory_profile @single_thread { model single_thread allow_atomics false allow_mmio false allow_volatile false thread_scope thread }
  fn @f(%s: state, %p: ptr<2>) -> (i32, state) cc c effects { read, trap } inline normal {
    ^entry(%s: state, %p: ptr<2>):
      %v, %s1 = load i32, %p, align 1, state %s
      return %v, %s1
  }
}
```

Expected diagnostic: `V608@1044`. The verifier reports V608 at the alignment literal. The declared alignment 1 is less than the natural alignment 4 of `i32`.

Corrected module:

```text
module @neg {
  features { "coda.v1.core", "coda.v1.memory" }
  target { triple "x86_64-unknown-linux-gnu" endian little pointer_width 64 features { "sse2" } address_spaces { address_space 0 generic 64 little, address_space 1 stack 64 little, address_space 2 heap 64 little, address_space 3 global 64 little, address_space 4 function 64 little, address_space 5 constant 64 little, address_space 6 thread_local 64 little, address_space 7 device 64 little } calling_conventions { coda, c, sysv64 } stack_alignment 16 max_alignment 64 object_format elf64 reloc_model static code_model small freestanding false dynamic_linking none dynamic_loader none symbol_versioning elf unwind_model itanium gc_model tracing debug_model dwarf feature_dispatch function }
  memory_profile @single_thread { model single_thread allow_atomics false allow_mmio false allow_volatile false thread_scope thread }
  fn @f(%s: state, %p: ptr<2>) -> (i32, state) cc c effects { read, trap } inline normal {
    ^entry(%s: state, %p: ptr<2>):
      %v, %s1 = load i32, %p, align 4, state %s
      return %v, %s1
  }
}
```

The corrected module verifies. The corrected load uses alignment 4.

### V610: read of uninitialized bytes

Invalid module:

```text
module @neg {
  features { "coda.v1.core", "coda.v1.memory" }
  target { triple "x86_64-unknown-linux-gnu" endian little pointer_width 64 features { "sse2" } address_spaces { address_space 0 generic 64 little, address_space 1 stack 64 little, address_space 2 heap 64 little, address_space 3 global 64 little, address_space 4 function 64 little, address_space 5 constant 64 little, address_space 6 thread_local 64 little, address_space 7 device 64 little } calling_conventions { coda, c, sysv64 } stack_alignment 16 max_alignment 64 object_format elf64 reloc_model static code_model small freestanding false dynamic_linking none dynamic_loader none symbol_versioning elf unwind_model itanium gc_model tracing debug_model dwarf feature_dispatch function }
  memory_profile @single_thread { model single_thread allow_atomics false allow_mmio false allow_volatile false thread_scope thread }
  fn @f(%s: state) -> (i32, state) cc c effects { alloc, read, trap } inline normal {
    ^entry(%s: state):
      %p, %s1 = alloc ptr<2>, 4, align 4, kind heap, state %s
      %v, %s2 = load i32, %p, align 4, state %s1
      return %v, %s2
  }
}
```

Expected diagnostic: `V610@1075`. The verifier reports V610 at the load instruction. The allocation initializes no bytes and the load reads four bytes before any store.

Corrected module:

```text
module @neg {
  features { "coda.v1.core", "coda.v1.memory" }
  target { triple "x86_64-unknown-linux-gnu" endian little pointer_width 64 features { "sse2" } address_spaces { address_space 0 generic 64 little, address_space 1 stack 64 little, address_space 2 heap 64 little, address_space 3 global 64 little, address_space 4 function 64 little, address_space 5 constant 64 little, address_space 6 thread_local 64 little, address_space 7 device 64 little } calling_conventions { coda, c, sysv64 } stack_alignment 16 max_alignment 64 object_format elf64 reloc_model static code_model small freestanding false dynamic_linking none dynamic_loader none symbol_versioning elf unwind_model itanium gc_model tracing debug_model dwarf feature_dispatch function }
  memory_profile @single_thread { model single_thread allow_atomics false allow_mmio false allow_volatile false thread_scope thread }
  fn @f(%s: state) -> (i32, state) cc c effects { alloc, read, write, trap } inline normal {
    ^entry(%s: state):
      %p, %s1 = alloc ptr<2>, 4, align 4, kind heap, state %s
      %zero = const i32 0
      %s2 = store i32, %zero, %p, align 4, state %s1
      %v, %s3 = load i32, %p, align 4, state %s2
      return %v, %s3
  }
}
```

The corrected module verifies. The corrected function stores a value before the load.

### V611: access outside the live allocation

Invalid module:

```text
module @neg {
  features { "coda.v1.core", "coda.v1.memory" }
  target { triple "x86_64-unknown-linux-gnu" endian little pointer_width 64 features { "sse2" } address_spaces { address_space 0 generic 64 little, address_space 1 stack 64 little, address_space 2 heap 64 little, address_space 3 global 64 little, address_space 4 function 64 little, address_space 5 constant 64 little, address_space 6 thread_local 64 little, address_space 7 device 64 little } calling_conventions { coda, c, sysv64 } stack_alignment 16 max_alignment 64 object_format elf64 reloc_model static code_model small freestanding false dynamic_linking none dynamic_loader none symbol_versioning elf unwind_model itanium gc_model tracing debug_model dwarf feature_dispatch function }
  memory_profile @single_thread { model single_thread allow_atomics false allow_mmio false allow_volatile false thread_scope thread }
  fn @f(%s: state) -> (i8, state) cc c effects { alloc, read, trap } inline normal {
    ^entry(%s: state):
      %p, %s1 = alloc ptr<2>, 4, align 4, kind heap, state %s
      %four = const i64 4
      %q = ptr_add ptr<2> %p, %four
      %v, %s2 = load i8, %q, align 1, state %s1
      return %v, %s2
  }
}
```

Expected diagnostic: `V611@1145`. The verifier reports V611 at the pointer operand. `%q` is one past the four-byte allocation; a positive-width load at the one-past pointer is out of bounds.

Corrected module:

```text
module @neg {
  features { "coda.v1.core", "coda.v1.memory" }
  target { triple "x86_64-unknown-linux-gnu" endian little pointer_width 64 features { "sse2" } address_spaces { address_space 0 generic 64 little, address_space 1 stack 64 little, address_space 2 heap 64 little, address_space 3 global 64 little, address_space 4 function 64 little, address_space 5 constant 64 little, address_space 6 thread_local 64 little, address_space 7 device 64 little } calling_conventions { coda, c, sysv64 } stack_alignment 16 max_alignment 64 object_format elf64 reloc_model static code_model small freestanding false dynamic_linking none dynamic_loader none symbol_versioning elf unwind_model itanium gc_model tracing debug_model dwarf feature_dispatch function }
  memory_profile @single_thread { model single_thread allow_atomics false allow_mmio false allow_volatile false thread_scope thread }
  fn @f(%s: state) -> (i8, state) cc c effects { alloc, read, trap } inline normal {
    ^entry(%s: state):
      %p, %s1 = alloc ptr<2>, 4, align 4, kind heap, state %s
      %four = const i64 4
      %q = ptr_add ptr<2> %p, %four
      %v, %s2 = load i8, %p, align 1, state %s1
      return %v, %s2
  }
}
```

The corrected module verifies. The corrected load reads the first byte of the allocation.

### V612: write to a constant global

Invalid module:

```text
module @neg {
  features { "coda.v1.core", "coda.v1.memory" }
  target { triple "x86_64-unknown-linux-gnu" endian little pointer_width 64 features { "sse2" } address_spaces { address_space 0 generic 64 little, address_space 1 stack 64 little, address_space 2 heap 64 little, address_space 3 global 64 little, address_space 4 function 64 little, address_space 5 constant 64 little, address_space 6 thread_local 64 little, address_space 7 device 64 little } calling_conventions { coda, c, sysv64 } stack_alignment 16 max_alignment 64 object_format elf64 reloc_model static code_model small freestanding false dynamic_linking none dynamic_loader none symbol_versioning elf unwind_model itanium gc_model tracing debug_model dwarf feature_dispatch function }
  memory_profile @single_thread { model single_thread allow_atomics false allow_mmio false allow_volatile false thread_scope thread }
  global @g : i32 = const i32 0 align 4 linkage internal visibility default constant
  fn @f(%s: state, %v: i32) -> (state) cc c effects { write, trap } inline normal {
    ^entry(%s: state, %v: i32):
      %p = addr_of @g
      %s1 = store i32, %v, %p, align 4, state %s
      return %s1
  }
}
```

Expected diagnostic: `V612@1123`. The verifier reports V612 at the store instruction. `@g` is declared `constant`; the origin has read authority only and the store lacks write permission.

Corrected module:

```text
module @neg {
  features { "coda.v1.core", "coda.v1.memory" }
  target { triple "x86_64-unknown-linux-gnu" endian little pointer_width 64 features { "sse2" } address_spaces { address_space 0 generic 64 little, address_space 1 stack 64 little, address_space 2 heap 64 little, address_space 3 global 64 little, address_space 4 function 64 little, address_space 5 constant 64 little, address_space 6 thread_local 64 little, address_space 7 device 64 little } calling_conventions { coda, c, sysv64 } stack_alignment 16 max_alignment 64 object_format elf64 reloc_model static code_model small freestanding false dynamic_linking none dynamic_loader none symbol_versioning elf unwind_model itanium gc_model tracing debug_model dwarf feature_dispatch function }
  memory_profile @single_thread { model single_thread allow_atomics false allow_mmio false allow_volatile false thread_scope thread }
  global @g : i32 = const i32 0 align 4 linkage internal visibility default
  fn @f(%s: state, %v: i32) -> (state) cc c effects { write, trap } inline normal {
    ^entry(%s: state, %v: i32):
      %p = addr_of @g
      %s1 = store i32, %v, %p, align 4, state %s
      return %s1
  }
}
```

The corrected module verifies. The corrected global is mutable and the store has write authority.

### V613: null pointer dereference

Invalid module:

```text
module @neg {
  features { "coda.v1.core", "coda.v1.memory" }
  target { triple "x86_64-unknown-linux-gnu" endian little pointer_width 64 features { "sse2" } address_spaces { address_space 0 generic 64 little, address_space 1 stack 64 little, address_space 2 heap 64 little, address_space 3 global 64 little, address_space 4 function 64 little, address_space 5 constant 64 little, address_space 6 thread_local 64 little, address_space 7 device 64 little } calling_conventions { coda, c, sysv64 } stack_alignment 16 max_alignment 64 object_format elf64 reloc_model static code_model small freestanding false dynamic_linking none dynamic_loader none symbol_versioning elf unwind_model itanium gc_model tracing debug_model dwarf feature_dispatch function }
  memory_profile @single_thread { model single_thread allow_atomics false allow_mmio false allow_volatile false thread_scope thread }
  fn @f(%s: state) -> (i32, state) cc c effects { read, trap } inline normal {
    ^entry(%s: state):
      %n = const ptr<2> null
      %v, %s1 = load i32, %n, align 4, state %s
      return %v, %s1
  }
}
```

Expected diagnostic: `V613@1045`. The verifier reports V613 at the pointer operand. The pointer is the null constant and has no live origin; the verifier proves the invalid origin.

Corrected module:

```text
module @neg {
  features { "coda.v1.core", "coda.v1.memory" }
  target { triple "x86_64-unknown-linux-gnu" endian little pointer_width 64 features { "sse2" } address_spaces { address_space 0 generic 64 little, address_space 1 stack 64 little, address_space 2 heap 64 little, address_space 3 global 64 little, address_space 4 function 64 little, address_space 5 constant 64 little, address_space 6 thread_local 64 little, address_space 7 device 64 little } calling_conventions { coda, c, sysv64 } stack_alignment 16 max_alignment 64 object_format elf64 reloc_model static code_model small freestanding false dynamic_linking none dynamic_loader none symbol_versioning elf unwind_model itanium gc_model tracing debug_model dwarf feature_dispatch function }
  memory_profile @single_thread { model single_thread allow_atomics false allow_mmio false allow_volatile false thread_scope thread }
  fn @f(%s: state) -> (i32, state) cc c effects { alloc, read, write, trap } inline normal {
    ^entry(%s: state):
      %p, %s1 = alloc ptr<2>, 4, align 4, kind heap, state %s
      %zero = const i32 0
      %s2 = store i32, %zero, %p, align 4, state %s1
      %v, %s3 = load i32, %p, align 4, state %s2
      return %v, %s3
  }
}
```

The corrected module verifies. The corrected function allocates, initializes, and loads a valid origin.

### V614: double free

Invalid module:

```text
module @neg {
  features { "coda.v1.core", "coda.v1.memory" }
  target { triple "x86_64-unknown-linux-gnu" endian little pointer_width 64 features { "sse2" } address_spaces { address_space 0 generic 64 little, address_space 1 stack 64 little, address_space 2 heap 64 little, address_space 3 global 64 little, address_space 4 function 64 little, address_space 5 constant 64 little, address_space 6 thread_local 64 little, address_space 7 device 64 little } calling_conventions { coda, c, sysv64 } stack_alignment 16 max_alignment 64 object_format elf64 reloc_model static code_model small freestanding false dynamic_linking none dynamic_loader none symbol_versioning elf unwind_model itanium gc_model tracing debug_model dwarf feature_dispatch function }
  memory_profile @single_thread { model single_thread allow_atomics false allow_mmio false allow_volatile false thread_scope thread }
  fn @f(%s: state) -> (state) cc c effects { alloc, free, trap } inline normal {
    ^entry(%s: state):
      %p, %s1 = alloc ptr<2>, 4, align 4, kind heap, state %s
      %s2 = free %p, state %s1
      %s3 = free %p, state %s2
      return %s3
  }
}
```

Expected diagnostic: `V614@1097`. The verifier reports V614 at the second free instruction. The first free marks the origin freed; the second free targets the same origin, which is already freed.

Corrected module:

```text
module @neg {
  features { "coda.v1.core", "coda.v1.memory" }
  target { triple "x86_64-unknown-linux-gnu" endian little pointer_width 64 features { "sse2" } address_spaces { address_space 0 generic 64 little, address_space 1 stack 64 little, address_space 2 heap 64 little, address_space 3 global 64 little, address_space 4 function 64 little, address_space 5 constant 64 little, address_space 6 thread_local 64 little, address_space 7 device 64 little } calling_conventions { coda, c, sysv64 } stack_alignment 16 max_alignment 64 object_format elf64 reloc_model static code_model small freestanding false dynamic_linking none dynamic_loader none symbol_versioning elf unwind_model itanium gc_model tracing debug_model dwarf feature_dispatch function }
  memory_profile @single_thread { model single_thread allow_atomics false allow_mmio false allow_volatile false thread_scope thread }
  fn @f(%s: state) -> (state) cc c effects { alloc, free, trap } inline normal {
    ^entry(%s: state):
      %p, %s1 = alloc ptr<2>, 4, align 4, kind heap, state %s
      %s2 = free %p, state %s1
      return %s2
  }
}
```

The corrected module verifies. The corrected function frees the owner once.

### V618: volatile access not allowed by the profile

Invalid module:

```text
module @neg {
  features { "coda.v1.core", "coda.v1.memory" }
  target { triple "x86_64-unknown-linux-gnu" endian little pointer_width 64 features { "sse2" } address_spaces { address_space 0 generic 64 little, address_space 1 stack 64 little, address_space 2 heap 64 little, address_space 3 global 64 little, address_space 4 function 64 little, address_space 5 constant 64 little, address_space 6 thread_local 64 little, address_space 7 device 64 little } calling_conventions { coda, c, sysv64 } stack_alignment 16 max_alignment 64 object_format elf64 reloc_model static code_model small freestanding false dynamic_linking none dynamic_loader none symbol_versioning elf unwind_model itanium gc_model tracing debug_model dwarf feature_dispatch function }
  memory_profile @single_thread { model single_thread allow_atomics false allow_mmio false allow_volatile false thread_scope thread }
  fn @f(%s: state, %p: ptr<2>) -> (i32, state) cc c effects { read, volatile, trap } inline normal {
    ^entry(%s: state, %p: ptr<2>):
      %v, %s1 = load i32, %p, align 4, state %s, volatile
      return %v, %s1
  }
}
```

Expected diagnostic: `V618@1073`. The verifier reports V618 at the volatile attribute. The `single_thread` memory profile sets `allow_volatile false`; a volatile access is not allowed. The function declares the `volatile` effect, so effect coverage passes and the profile check is reached at stage 8. V618 is the volatile/MMIO attribute check, including a profile that does not allow the attribute; a disallowed effect token other than `volatile` and `mmio` is V625. The stage 7 V625 check does not apply to `volatile` or `mmio`.

Corrected module:

```text
module @neg {
  features { "coda.v1.core", "coda.v1.memory" }
  target { triple "x86_64-unknown-linux-gnu" endian little pointer_width 64 features { "sse2" } address_spaces { address_space 0 generic 64 little, address_space 1 stack 64 little, address_space 2 heap 64 little, address_space 3 global 64 little, address_space 4 function 64 little, address_space 5 constant 64 little, address_space 6 thread_local 64 little, address_space 7 device 64 little } calling_conventions { coda, c, sysv64 } stack_alignment 16 max_alignment 64 object_format elf64 reloc_model static code_model small freestanding false dynamic_linking none dynamic_loader none symbol_versioning elf unwind_model itanium gc_model tracing debug_model dwarf feature_dispatch function }
  memory_profile @single_thread { model single_thread allow_atomics false allow_mmio false allow_volatile false thread_scope thread }
  fn @f(%s: state, %p: ptr<2>) -> (i32, state) cc c effects { read, trap } inline normal {
    ^entry(%s: state, %p: ptr<2>):
      %v, %s1 = load i32, %p, align 4, state %s
      return %v, %s1
  }
}
```

The corrected module verifies. The corrected load removes the volatile attribute and the `volatile` effect.

### V619: invalid atomic ordering

Invalid module:

```text
module @neg {
  features { "coda.v1.core", "coda.v1.memory", "coda.v1.atomics" }
  target { triple "x86_64-unknown-linux-gnu" endian little pointer_width 64 features { "sse2" } address_spaces { address_space 0 generic 64 little, address_space 1 stack 64 little, address_space 2 heap 64 little, address_space 3 global 64 little, address_space 4 function 64 little, address_space 5 constant 64 little, address_space 6 thread_local 64 little, address_space 7 device 64 little } calling_conventions { coda, c, sysv64 } stack_alignment 16 max_alignment 64 object_format elf64 reloc_model static code_model small freestanding false dynamic_linking none dynamic_loader none symbol_versioning elf unwind_model itanium gc_model tracing debug_model dwarf feature_dispatch function }
  memory_profile @mt { model release_acquire allow_atomics true allow_mmio false allow_volatile false thread_scope process }
  fn @f(%s: state, %p: ptr<2>) -> (i32, state) cc c effects { atomic, read, trap } inline normal {
    ^entry(%s: state, %p: ptr<2>):
      %v, %s1 = atomic_load i32, %p, release, align 4, state %s
      return %v, %s1
  }
}
```

Expected diagnostic: `V619@1069`. The verifier reports V619 at the ordering literal. `release` is not allowed for `atomic_load`; the allowed orderings are `relaxed`, `acquire`, and `seq_cst`.

Corrected module:

```text
module @neg {
  features { "coda.v1.core", "coda.v1.memory", "coda.v1.atomics" }
  target { triple "x86_64-unknown-linux-gnu" endian little pointer_width 64 features { "sse2" } address_spaces { address_space 0 generic 64 little, address_space 1 stack 64 little, address_space 2 heap 64 little, address_space 3 global 64 little, address_space 4 function 64 little, address_space 5 constant 64 little, address_space 6 thread_local 64 little, address_space 7 device 64 little } calling_conventions { coda, c, sysv64 } stack_alignment 16 max_alignment 64 object_format elf64 reloc_model static code_model small freestanding false dynamic_linking none dynamic_loader none symbol_versioning elf unwind_model itanium gc_model tracing debug_model dwarf feature_dispatch function }
  memory_profile @mt { model release_acquire allow_atomics true allow_mmio false allow_volatile false thread_scope process }
  fn @f(%s: state, %p: ptr<2>) -> (i32, state) cc c effects { atomic, read, trap } inline normal {
    ^entry(%s: state, %p: ptr<2>):
      %v, %s1 = atomic_load i32, %p, acquire, align 4, state %s
      return %v, %s1
  }
}
```

The corrected module verifies. The corrected atomic load uses `acquire`.

### V116: unknown feature name

Invalid module:

```text
module @neg {
  features { "coda.v1.core", "coda.v1.experimental" }
  target { triple "x86_64-unknown-linux-gnu" endian little pointer_width 64 features { "sse2" } address_spaces { address_space 0 generic 64 little, address_space 1 stack 64 little, address_space 2 heap 64 little, address_space 3 global 64 little, address_space 4 function 64 little, address_space 5 constant 64 little, address_space 6 thread_local 64 little, address_space 7 device 64 little } calling_conventions { coda, c, sysv64 } stack_alignment 16 max_alignment 64 object_format elf64 reloc_model static code_model small freestanding false dynamic_linking none dynamic_loader none symbol_versioning elf unwind_model itanium gc_model tracing debug_model dwarf feature_dispatch function }
  memory_profile @single_thread { model single_thread allow_atomics false allow_mmio false allow_volatile false thread_scope thread }
  fn @f() -> () cc c effects { } inline normal {
    ^entry():
      return
  }
}
```

Expected diagnostic: `V116@44`. The verifier reports V116 at the feature name. `coda.v1.experimental` is not in the closed v1 feature set. `coda.v1.simd` is a closed v1 feature and is selected by its own feature flag; a module that uses a vector type or vector instruction without declaring `coda.v1.simd` is also rejected with V116.

Corrected module:

```text
module @neg {
  features { "coda.v1.core" }
  target { triple "x86_64-unknown-linux-gnu" endian little pointer_width 64 features { "sse2" } address_spaces { address_space 0 generic 64 little, address_space 1 stack 64 little, address_space 2 heap 64 little, address_space 3 global 64 little, address_space 4 function 64 little, address_space 5 constant 64 little, address_space 6 thread_local 64 little, address_space 7 device 64 little } calling_conventions { coda, c, sysv64 } stack_alignment 16 max_alignment 64 object_format elf64 reloc_model static code_model small freestanding false dynamic_linking none dynamic_loader none symbol_versioning elf unwind_model itanium gc_model tracing debug_model dwarf feature_dispatch function }
  memory_profile @single_thread { model single_thread allow_atomics false allow_mmio false allow_volatile false thread_scope thread }
  fn @f() -> () cc c effects { } inline normal {
    ^entry():
      return
  }
}
```

The corrected module verifies. The corrected module declares only `coda.v1.core`.

### V700: unknown target triple

Invalid module:

```text
module @neg {
  features { "coda.v1.core" }
  target { triple "riscv64-unknown-linux-gnu" endian little pointer_width 64 features { "sse2" } address_spaces { address_space 0 generic 64 little, address_space 1 stack 64 little, address_space 2 heap 64 little, address_space 3 global 64 little, address_space 4 function 64 little, address_space 5 constant 64 little, address_space 6 thread_local 64 little, address_space 7 device 64 little } calling_conventions { coda, c, sysv64 } stack_alignment 16 max_alignment 64 object_format elf64 reloc_model static code_model small freestanding false dynamic_linking none dynamic_loader none symbol_versioning none unwind_model itanium gc_model tracing debug_model dwarf feature_dispatch function }
  memory_profile @single_thread { model single_thread allow_atomics false allow_mmio false allow_volatile false thread_scope thread }
  fn @f() -> () cc c effects { } inline normal {
    ^entry():
      return
  }
}
```

Expected diagnostic: `V700@63`. The verifier reports V700 at the target triple. `riscv64-unknown-linux-gnu` is not in the closed v1 target set.

Corrected module:

```text
module @neg {
  features { "coda.v1.core" }
  target { triple "x86_64-unknown-linux-gnu" endian little pointer_width 64 features { "sse2" } address_spaces { address_space 0 generic 64 little, address_space 1 stack 64 little, address_space 2 heap 64 little, address_space 3 global 64 little, address_space 4 function 64 little, address_space 5 constant 64 little, address_space 6 thread_local 64 little, address_space 7 device 64 little } calling_conventions { coda, c, sysv64 } stack_alignment 16 max_alignment 64 object_format elf64 reloc_model static code_model small freestanding false dynamic_linking none dynamic_loader none symbol_versioning elf unwind_model itanium gc_model tracing debug_model dwarf feature_dispatch function }
  memory_profile @single_thread { model single_thread allow_atomics false allow_mmio false allow_volatile false thread_scope thread }
  fn @f() -> () cc c effects { } inline normal {
    ^entry():
      return
  }
}
```

The corrected module verifies. The corrected target uses `x86_64-unknown-linux-gnu`.

### V704: unsupported calling convention

Invalid module:

```text
module @neg {
  features { "coda.v1.core" }
  target { triple "x86_64-unknown-linux-gnu" endian little pointer_width 64 features { "sse2" } address_spaces { address_space 0 generic 64 little, address_space 1 stack 64 little, address_space 2 heap 64 little, address_space 3 global 64 little, address_space 4 function 64 little, address_space 5 constant 64 little, address_space 6 thread_local 64 little, address_space 7 device 64 little } calling_conventions { coda, c, sysv64 } stack_alignment 16 max_alignment 64 object_format elf64 reloc_model static code_model small freestanding false dynamic_linking none dynamic_loader none symbol_versioning elf unwind_model itanium gc_model tracing debug_model dwarf feature_dispatch function }
  memory_profile @single_thread { model single_thread allow_atomics false allow_mmio false allow_volatile false thread_scope thread }
  fn @f() -> () cc aapcs64 effects { } inline normal {
    ^entry():
      return
  }
}
```

Expected diagnostic: `V704@889`. The verifier reports V704 at the calling-convention name. The target descriptor supports `coda`, `c`, and `sysv64`; the function uses `cc aapcs64`, which is in the closed convention set but is not supported by this target.

Corrected module:

```text
module @neg {
  features { "coda.v1.core" }
  target { triple "x86_64-unknown-linux-gnu" endian little pointer_width 64 features { "sse2" } address_spaces { address_space 0 generic 64 little, address_space 1 stack 64 little, address_space 2 heap 64 little, address_space 3 global 64 little, address_space 4 function 64 little, address_space 5 constant 64 little, address_space 6 thread_local 64 little, address_space 7 device 64 little } calling_conventions { coda, c, sysv64 } stack_alignment 16 max_alignment 64 object_format elf64 reloc_model static code_model small freestanding false dynamic_linking none dynamic_loader none symbol_versioning elf unwind_model itanium gc_model tracing debug_model dwarf feature_dispatch function }
  memory_profile @single_thread { model single_thread allow_atomics false allow_mmio false allow_volatile false thread_scope thread }
  fn @f() -> () cc c effects { } inline normal {
    ^entry():
      return
  }
}
```

The corrected module verifies. The corrected target has the complete x86_64
profile, and the corrected function uses `cc c`.

### V708: invalid stack alignment

Invalid module:

```text
module @neg {
  features { "coda.v1.core" }
  target { triple "x86_64-unknown-linux-gnu" endian little pointer_width 64 features { "sse2" } address_spaces { address_space 0 generic 64 little, address_space 1 stack 64 little, address_space 2 heap 64 little, address_space 3 global 64 little, address_space 4 function 64 little, address_space 5 constant 64 little, address_space 6 thread_local 64 little, address_space 7 device 64 little } calling_conventions { coda, c, sysv64 } stack_alignment 32 max_alignment 64 object_format elf64 reloc_model static code_model small freestanding false dynamic_linking none dynamic_loader none symbol_versioning elf unwind_model itanium gc_model tracing debug_model dwarf feature_dispatch function }
  memory_profile @single_thread { model single_thread allow_atomics false allow_mmio false allow_volatile false thread_scope thread }
  fn @f() -> () cc c effects { } inline normal {
    ^entry():
      return
  }
}
```

Expected diagnostic: `V708@494`. The verifier reports V708 at the stack-alignment field. The stack alignment for every v1 target is 16; 32 is invalid.

Corrected module:

```text
module @neg {
  features { "coda.v1.core" }
  target { triple "x86_64-unknown-linux-gnu" endian little pointer_width 64 features { "sse2" } address_spaces { address_space 0 generic 64 little, address_space 1 stack 64 little, address_space 2 heap 64 little, address_space 3 global 64 little, address_space 4 function 64 little, address_space 5 constant 64 little, address_space 6 thread_local 64 little, address_space 7 device 64 little } calling_conventions { coda, c, sysv64 } stack_alignment 16 max_alignment 64 object_format elf64 reloc_model static code_model small freestanding false dynamic_linking none dynamic_loader none symbol_versioning elf unwind_model itanium gc_model tracing debug_model dwarf feature_dispatch function }
  memory_profile @single_thread { model single_thread allow_atomics false allow_mmio false allow_volatile false thread_scope thread }
  fn @f() -> () cc c effects { } inline normal {
    ^entry():
      return
  }
}
```

The corrected module verifies. The corrected target uses `stack_alignment 16`.
