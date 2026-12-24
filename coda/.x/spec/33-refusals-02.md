# Coda cookbook: negative verifier examples · 2

[← 33-refusals](33-refusals.md) · [Contents](README.md) · [33-refusals-03 →](33-refusals-03.md)

[Extension proposal](contracts.md#extension-proposal) · “Wire v1” here denotes the proposed format · Part 2 of 6

## 3. Wire v1 V-code examples

Each v1 example is a complete module. The target descriptor, feature set,
memory profile, function signature, entry block, and terminator structure
are valid except for the named violation. The corrected module is complete
and is accepted by the v1 verifier. The expected diagnostic is the first
failure in the v1 check order. The offset is the first byte of the token
that establishes the failure in the exact text shown.

### V300: unknown type constructor

Invalid module:

```text
module @neg {
  features { "coda.v1.core" }
  target { triple "x86_64-unknown-linux-gnu" endian little pointer_width 64 features { "sse2" } address_spaces { address_space 0 generic 64 little, address_space 1 stack 64 little, address_space 2 heap 64 little, address_space 3 global 64 little, address_space 4 function 64 little, address_space 5 constant 64 little, address_space 6 thread_local 64 little, address_space 7 device 64 little } calling_conventions { coda, c, sysv64 } stack_alignment 16 max_alignment 64 object_format elf64 reloc_model static code_model small freestanding false dynamic_linking none dynamic_loader none symbol_versioning elf unwind_model itanium gc_model tracing debug_model dwarf feature_dispatch function }
  memory_profile @single_thread { model single_thread allow_atomics false allow_mmio false allow_volatile false thread_scope thread }
  type @bad = tensor 4 i32
}
```

Expected diagnostic: `V300@884`. The verifier reports V300 at the type token. `tensor` is not a type constructor in the closed v1 type set. `vector<T, N>` is a v1 type selected by `coda.v1.simd`; a module that uses a vector without that feature is rejected with V116, not V300.

Corrected module:

```text
module @neg {
  features { "coda.v1.core" }
  target { triple "x86_64-unknown-linux-gnu" endian little pointer_width 64 features { "sse2" } address_spaces { address_space 0 generic 64 little, address_space 1 stack 64 little, address_space 2 heap 64 little, address_space 3 global 64 little, address_space 4 function 64 little, address_space 5 constant 64 little, address_space 6 thread_local 64 little, address_space 7 device 64 little } calling_conventions { coda, c, sysv64 } stack_alignment 16 max_alignment 64 object_format elf64 reloc_model static code_model small freestanding false dynamic_linking none dynamic_loader none symbol_versioning elf unwind_model itanium gc_model tracing debug_model dwarf feature_dispatch function }
  memory_profile @single_thread { model single_thread allow_atomics false allow_mmio false allow_volatile false thread_scope thread }
  type @bad = array 4 i32
}
```

The corrected module verifies. The corrected type uses the closed `array` constructor.

### V302: array length out of range

Invalid module:

```text
module @neg {
  features { "coda.v1.core" }
  target { triple "x86_64-unknown-linux-gnu" endian little pointer_width 64 features { "sse2" } address_spaces { address_space 0 generic 64 little, address_space 1 stack 64 little, address_space 2 heap 64 little, address_space 3 global 64 little, address_space 4 function 64 little, address_space 5 constant 64 little, address_space 6 thread_local 64 little, address_space 7 device 64 little } calling_conventions { coda, c, sysv64 } stack_alignment 16 max_alignment 64 object_format elf64 reloc_model static code_model small freestanding false dynamic_linking none dynamic_loader none symbol_versioning elf unwind_model itanium gc_model tracing debug_model dwarf feature_dispatch function }
  memory_profile @single_thread { model single_thread allow_atomics false allow_mmio false allow_volatile false thread_scope thread }
  type @bad = array 4294967296 i32
}
```

Expected diagnostic: `V302@890`. The verifier reports V302 at the array length. The array length is an unsigned 32-bit integer; 4294967296 exceeds the maximum 4294967295.

Corrected module:

```text
module @neg {
  features { "coda.v1.core" }
  target { triple "x86_64-unknown-linux-gnu" endian little pointer_width 64 features { "sse2" } address_spaces { address_space 0 generic 64 little, address_space 1 stack 64 little, address_space 2 heap 64 little, address_space 3 global 64 little, address_space 4 function 64 little, address_space 5 constant 64 little, address_space 6 thread_local 64 little, address_space 7 device 64 little } calling_conventions { coda, c, sysv64 } stack_alignment 16 max_alignment 64 object_format elf64 reloc_model static code_model small freestanding false dynamic_linking none dynamic_loader none symbol_versioning elf unwind_model itanium gc_model tracing debug_model dwarf feature_dispatch function }
  memory_profile @single_thread { model single_thread allow_atomics false allow_mmio false allow_volatile false thread_scope thread }
  type @bad = array 4 i32
}
```

The corrected module verifies. The corrected length 4 is in range.

### V310: linear state in an aggregate

Invalid module:

```text
module @neg {
  features { "coda.v1.core", "coda.v1.memory" }
  target { triple "x86_64-unknown-linux-gnu" endian little pointer_width 64 features { "sse2" } address_spaces { address_space 0 generic 64 little, address_space 1 stack 64 little, address_space 2 heap 64 little, address_space 3 global 64 little, address_space 4 function 64 little, address_space 5 constant 64 little, address_space 6 thread_local 64 little, address_space 7 device 64 little } calling_conventions { coda, c, sysv64 } stack_alignment 16 max_alignment 64 object_format elf64 reloc_model static code_model small freestanding false dynamic_linking none dynamic_loader none symbol_versioning elf unwind_model itanium gc_model tracing debug_model dwarf feature_dispatch function }
  memory_profile @single_thread { model single_thread allow_atomics false allow_mmio false allow_volatile false thread_scope thread }
  type @bad = struct { @s: state }
}
```

Expected diagnostic: `V310@915`. The verifier reports V310 at the type placement. `state` is a linear type and may not be a struct field; the corresponding V629 code also applies to the placement.

Corrected module:

```text
module @neg {
  features { "coda.v1.core" }
  target { triple "x86_64-unknown-linux-gnu" endian little pointer_width 64 features { "sse2" } address_spaces { address_space 0 generic 64 little, address_space 1 stack 64 little, address_space 2 heap 64 little, address_space 3 global 64 little, address_space 4 function 64 little, address_space 5 constant 64 little, address_space 6 thread_local 64 little, address_space 7 device 64 little } calling_conventions { coda, c, sysv64 } stack_alignment 16 max_alignment 64 object_format elf64 reloc_model static code_model small freestanding false dynamic_linking none dynamic_loader none symbol_versioning elf unwind_model itanium gc_model tracing debug_model dwarf feature_dispatch function }
  memory_profile @single_thread { model single_thread allow_atomics false allow_mmio false allow_volatile false thread_scope thread }
  type @bad = struct { @s: i32 }
}
```

The corrected module verifies. The corrected struct uses `i32`, which is a first-class field type.

### V314: unit parameter

Invalid module:

```text
module @neg {
  features { "coda.v1.core" }
  target { triple "x86_64-unknown-linux-gnu" endian little pointer_width 64 features { "sse2" } address_spaces { address_space 0 generic 64 little, address_space 1 stack 64 little, address_space 2 heap 64 little, address_space 3 global 64 little, address_space 4 function 64 little, address_space 5 constant 64 little, address_space 6 thread_local 64 little, address_space 7 device 64 little } calling_conventions { coda, c, sysv64 } stack_alignment 16 max_alignment 64 object_format elf64 reloc_model static code_model small freestanding false dynamic_linking none dynamic_loader none symbol_versioning elf unwind_model itanium gc_model tracing debug_model dwarf feature_dispatch function }
  memory_profile @single_thread { model single_thread allow_atomics false allow_mmio false allow_volatile false thread_scope thread }
  fn @f(%x: unit) -> (i32) cc c effects { } inline normal {
    ^entry(%x: unit):
      %z = const i32 0
      return %z
  }
}
```

Expected diagnostic: `V314@882`. The verifier reports V314 at the parameter type. `unit` is not a valid function parameter type.

Corrected module:

```text
module @neg {
  features { "coda.v1.core" }
  target { triple "x86_64-unknown-linux-gnu" endian little pointer_width 64 features { "sse2" } address_spaces { address_space 0 generic 64 little, address_space 1 stack 64 little, address_space 2 heap 64 little, address_space 3 global 64 little, address_space 4 function 64 little, address_space 5 constant 64 little, address_space 6 thread_local 64 little, address_space 7 device 64 little } calling_conventions { coda, c, sysv64 } stack_alignment 16 max_alignment 64 object_format elf64 reloc_model static code_model small freestanding false dynamic_linking none dynamic_loader none symbol_versioning elf unwind_model itanium gc_model tracing debug_model dwarf feature_dispatch function }
  memory_profile @single_thread { model single_thread allow_atomics false allow_mmio false allow_volatile false thread_scope thread }
  fn @f(%x: i32) -> (i32) cc c effects { } inline normal {
    ^entry(%x: i32):
      %z = const i32 0
      return %z
  }
}
```

The corrected module verifies. The corrected function uses `i32` in the signature and the entry block.

### V316: state effect without a state token

Invalid module:

```text
module @neg {
  features { "coda.v1.core", "coda.v1.memory" }
  target { triple "x86_64-unknown-linux-gnu" endian little pointer_width 64 features { "sse2" } address_spaces { address_space 0 generic 64 little, address_space 1 stack 64 little, address_space 2 heap 64 little, address_space 3 global 64 little, address_space 4 function 64 little, address_space 5 constant 64 little, address_space 6 thread_local 64 little, address_space 7 device 64 little } calling_conventions { coda, c, sysv64 } stack_alignment 16 max_alignment 64 object_format elf64 reloc_model static code_model small freestanding false dynamic_linking none dynamic_loader none symbol_versioning elf unwind_model itanium gc_model tracing debug_model dwarf feature_dispatch function }
  memory_profile @single_thread { model single_thread allow_atomics false allow_mmio false allow_volatile false thread_scope thread }
  fn @f(%x: i32) -> (i32) cc c effects { read } inline normal {
    ^entry(%x: i32):
      return %x
  }
}
```

Expected diagnostic: `V316@929`. The verifier reports V316 at the effect token. A function with a state effect must have a `state` parameter first and a `state` result last; the signature has neither.

Corrected module:

```text
module @neg {
  features { "coda.v1.core", "coda.v1.memory" }
  target { triple "x86_64-unknown-linux-gnu" endian little pointer_width 64 features { "sse2" } address_spaces { address_space 0 generic 64 little, address_space 1 stack 64 little, address_space 2 heap 64 little, address_space 3 global 64 little, address_space 4 function 64 little, address_space 5 constant 64 little, address_space 6 thread_local 64 little, address_space 7 device 64 little } calling_conventions { coda, c, sysv64 } stack_alignment 16 max_alignment 64 object_format elf64 reloc_model static code_model small freestanding false dynamic_linking none dynamic_loader none symbol_versioning elf unwind_model itanium gc_model tracing debug_model dwarf feature_dispatch function }
  memory_profile @single_thread { model single_thread allow_atomics false allow_mmio false allow_volatile false thread_scope thread }
  fn @f(%x: i32) -> (i32) cc c effects { } inline normal {
    ^entry(%x: i32):
      return %x
  }
}
```

The corrected module verifies. The corrected function declares no state effect and has no state token.

### V318: invalid trap code

Invalid module:

```text
module @neg {
  features { "coda.v1.core" }
  target { triple "x86_64-unknown-linux-gnu" endian little pointer_width 64 features { "sse2" } address_spaces { address_space 0 generic 64 little, address_space 1 stack 64 little, address_space 2 heap 64 little, address_space 3 global 64 little, address_space 4 function 64 little, address_space 5 constant 64 little, address_space 6 thread_local 64 little, address_space 7 device 64 little } calling_conventions { coda, c, sysv64 } stack_alignment 16 max_alignment 64 object_format elf64 reloc_model static code_model small freestanding false dynamic_linking none dynamic_loader none symbol_versioning elf unwind_model itanium gc_model tracing debug_model dwarf feature_dispatch function }
  memory_profile @single_thread { model single_thread allow_atomics false allow_mmio false allow_volatile false thread_scope thread }
  fn @f() -> () cc c effects { trap } inline normal {
    ^entry():
      trap T99
  }
}
```

Expected diagnostic: `V318@949`. The verifier reports V318 at the trap code. Trap codes are the closed set T0 through T38, including the target-specific codes declared by the target descriptor; T99 is not in the set.

Corrected module:

```text
module @neg {
  features { "coda.v1.core" }
  target { triple "x86_64-unknown-linux-gnu" endian little pointer_width 64 features { "sse2" } address_spaces { address_space 0 generic 64 little, address_space 1 stack 64 little, address_space 2 heap 64 little, address_space 3 global 64 little, address_space 4 function 64 little, address_space 5 constant 64 little, address_space 6 thread_local 64 little, address_space 7 device 64 little } calling_conventions { coda, c, sysv64 } stack_alignment 16 max_alignment 64 object_format elf64 reloc_model static code_model small freestanding false dynamic_linking none dynamic_loader none symbol_versioning elf unwind_model itanium gc_model tracing debug_model dwarf feature_dispatch function }
  memory_profile @single_thread { model single_thread allow_atomics false allow_mmio false allow_volatile false thread_scope thread }
  fn @f() -> () cc c effects { trap } inline normal {
    ^entry():
      trap T1
  }
}
```

The corrected module verifies. The corrected terminator uses T1.

### V408: duplicate value name across blocks

Invalid module:

```text
module @neg {
  features { "coda.v1.core" }
  target { triple "x86_64-unknown-linux-gnu" endian little pointer_width 64 features { "sse2" } address_spaces { address_space 0 generic 64 little, address_space 1 stack 64 little, address_space 2 heap 64 little, address_space 3 global 64 little, address_space 4 function 64 little, address_space 5 constant 64 little, address_space 6 thread_local 64 little, address_space 7 device 64 little } calling_conventions { coda, c, sysv64 } stack_alignment 16 max_alignment 64 object_format elf64 reloc_model static code_model small freestanding false dynamic_linking none dynamic_loader none symbol_versioning elf unwind_model itanium gc_model tracing debug_model dwarf feature_dispatch function }
  memory_profile @single_thread { model single_thread allow_atomics false allow_mmio false allow_volatile false thread_scope thread }
  fn @f(%c: i1) -> (i32) cc c effects { } inline normal {
    ^entry(%c: i1):
      br %c, ^left(), ^right()
    ^left():
      %r = const i32 1
      return %r
    ^right():
      %r = const i32 2
      return %r
  }
}
```

Expected diagnostic: `V408@1051`. The verifier reports V408 at the second definition of `%r`. Local SSA value names are unique across the whole function. `%r` is defined in `^left` and again in `^right`; the second definition is a duplicate.

Corrected module:

```text
module @neg {
  features { "coda.v1.core" }
  target { triple "x86_64-unknown-linux-gnu" endian little pointer_width 64 features { "sse2" } address_spaces { address_space 0 generic 64 little, address_space 1 stack 64 little, address_space 2 heap 64 little, address_space 3 global 64 little, address_space 4 function 64 little, address_space 5 constant 64 little, address_space 6 thread_local 64 little, address_space 7 device 64 little } calling_conventions { coda, c, sysv64 } stack_alignment 16 max_alignment 64 object_format elf64 reloc_model static code_model small freestanding false dynamic_linking none dynamic_loader none symbol_versioning elf unwind_model itanium gc_model tracing debug_model dwarf feature_dispatch function }
  memory_profile @single_thread { model single_thread allow_atomics false allow_mmio false allow_volatile false thread_scope thread }
  fn @f(%c: i1) -> (i32) cc c effects { } inline normal {
    ^entry(%c: i1):
      br %c, ^left(), ^right()
    ^left():
      %l = const i32 1
      return %l
    ^right():
      %r = const i32 2
      return %r
  }
}
```

The corrected module verifies. The corrected function uses distinct names `%l` and `%r`.

### V410: dominance violation

Invalid module:

```text
module @neg {
  features { "coda.v1.core" }
  target { triple "x86_64-unknown-linux-gnu" endian little pointer_width 64 features { "sse2" } address_spaces { address_space 0 generic 64 little, address_space 1 stack 64 little, address_space 2 heap 64 little, address_space 3 global 64 little, address_space 4 function 64 little, address_space 5 constant 64 little, address_space 6 thread_local 64 little, address_space 7 device 64 little } calling_conventions { coda, c, sysv64 } stack_alignment 16 max_alignment 64 object_format elf64 reloc_model static code_model small freestanding false dynamic_linking none dynamic_loader none symbol_versioning elf unwind_model itanium gc_model tracing debug_model dwarf feature_dispatch function }
  memory_profile @single_thread { model single_thread allow_atomics false allow_mmio false allow_volatile false thread_scope thread }
  fn @f(%c: i1) -> (i32) cc c effects { } inline normal {
    ^entry(%c: i1):
      br %c, ^left(), ^right()
    ^left():
      %lv = const i32 1
      jmp ^join()
    ^right():
      %rv = const i32 2
      jmp ^join()
    ^join():
      return %lv
  }
}
```

Expected diagnostic: `V410@1116`. The verifier reports V410 at the use of `%lv`. `%lv` is defined in `^left`, which does not dominate `^join`: a path from the entry reaches `^join` through `^right` without passing through `^left`.

Corrected module:

```text
module @neg {
  features { "coda.v1.core" }
  target { triple "x86_64-unknown-linux-gnu" endian little pointer_width 64 features { "sse2" } address_spaces { address_space 0 generic 64 little, address_space 1 stack 64 little, address_space 2 heap 64 little, address_space 3 global 64 little, address_space 4 function 64 little, address_space 5 constant 64 little, address_space 6 thread_local 64 little, address_space 7 device 64 little } calling_conventions { coda, c, sysv64 } stack_alignment 16 max_alignment 64 object_format elf64 reloc_model static code_model small freestanding false dynamic_linking none dynamic_loader none symbol_versioning elf unwind_model itanium gc_model tracing debug_model dwarf feature_dispatch function }
  memory_profile @single_thread { model single_thread allow_atomics false allow_mmio false allow_volatile false thread_scope thread }
  fn @f(%c: i1) -> (i32) cc c effects { } inline normal {
    ^entry(%c: i1):
      br %c, ^left(), ^right()
    ^left():
      %lv = const i32 1
      jmp ^join(%lv)
    ^right():
      %rv = const i32 2
      jmp ^join(%rv)
    ^join(%jv: i32):
      return %jv
  }
}
```

The corrected module verifies. The corrected join has an `i32` block parameter and both edges pass an argument.

### V412: edge arity mismatch

Invalid module:

```text
module @neg {
  features { "coda.v1.core" }
  target { triple "x86_64-unknown-linux-gnu" endian little pointer_width 64 features { "sse2" } address_spaces { address_space 0 generic 64 little, address_space 1 stack 64 little, address_space 2 heap 64 little, address_space 3 global 64 little, address_space 4 function 64 little, address_space 5 constant 64 little, address_space 6 thread_local 64 little, address_space 7 device 64 little } calling_conventions { coda, c, sysv64 } stack_alignment 16 max_alignment 64 object_format elf64 reloc_model static code_model small freestanding false dynamic_linking none dynamic_loader none symbol_versioning elf unwind_model itanium gc_model tracing debug_model dwarf feature_dispatch function }
  memory_profile @single_thread { model single_thread allow_atomics false allow_mmio false allow_volatile false thread_scope thread }
  fn @f(%x: i32) -> (i32) cc c effects { } inline normal {
    ^entry(%x: i32):
      jmp ^target()
    ^target(%v: i32):
      return %v
  }
}
```

Expected diagnostic: `V412@967`. The verifier reports V412 at the edge argument list. The edge has zero arguments and `^target` has one `i32` parameter.

Corrected module:

```text
module @neg {
  features { "coda.v1.core" }
  target { triple "x86_64-unknown-linux-gnu" endian little pointer_width 64 features { "sse2" } address_spaces { address_space 0 generic 64 little, address_space 1 stack 64 little, address_space 2 heap 64 little, address_space 3 global 64 little, address_space 4 function 64 little, address_space 5 constant 64 little, address_space 6 thread_local 64 little, address_space 7 device 64 little } calling_conventions { coda, c, sysv64 } stack_alignment 16 max_alignment 64 object_format elf64 reloc_model static code_model small freestanding false dynamic_linking none dynamic_loader none symbol_versioning elf unwind_model itanium gc_model tracing debug_model dwarf feature_dispatch function }
  memory_profile @single_thread { model single_thread allow_atomics false allow_mmio false allow_volatile false thread_scope thread }
  fn @f(%x: i32) -> (i32) cc c effects { } inline normal {
    ^entry(%x: i32):
      jmp ^target(%x)
    ^target(%v: i32):
      return %v
  }
}
```

The corrected module verifies. The corrected edge supplies `%x`.

### V403: block without a terminator

Invalid module:

```text
module @neg {
  features { "coda.v1.core" }
  target { triple "x86_64-unknown-linux-gnu" endian little pointer_width 64 features { "sse2" } address_spaces { address_space 0 generic 64 little, address_space 1 stack 64 little, address_space 2 heap 64 little, address_space 3 global 64 little, address_space 4 function 64 little, address_space 5 constant 64 little, address_space 6 thread_local 64 little, address_space 7 device 64 little } calling_conventions { coda, c, sysv64 } stack_alignment 16 max_alignment 64 object_format elf64 reloc_model static code_model small freestanding false dynamic_linking none dynamic_loader none symbol_versioning elf unwind_model itanium gc_model tracing debug_model dwarf feature_dispatch function }
  memory_profile @single_thread { model single_thread allow_atomics false allow_mmio false allow_volatile false thread_scope thread }
  fn @f(%x: i32) -> (i32) cc c effects { } inline normal {
    ^entry(%x: i32):
      %r = const i32 0
    ^next():
      return %x
  }
}
```

Expected diagnostic: `V403@977`. The verifier reports V403 at the block close. `^entry` has an instruction but no terminator. The block close is the start of the next block label.

Corrected module:

```text
module @neg {
  features { "coda.v1.core" }
  target { triple "x86_64-unknown-linux-gnu" endian little pointer_width 64 features { "sse2" } address_spaces { address_space 0 generic 64 little, address_space 1 stack 64 little, address_space 2 heap 64 little, address_space 3 global 64 little, address_space 4 function 64 little, address_space 5 constant 64 little, address_space 6 thread_local 64 little, address_space 7 device 64 little } calling_conventions { coda, c, sysv64 } stack_alignment 16 max_alignment 64 object_format elf64 reloc_model static code_model small freestanding false dynamic_linking none dynamic_loader none symbol_versioning elf unwind_model itanium gc_model tracing debug_model dwarf feature_dispatch function }
  memory_profile @single_thread { model single_thread allow_atomics false allow_mmio false allow_volatile false thread_scope thread }
  fn @f(%x: i32) -> (i32) cc c effects { } inline normal {
    ^entry(%x: i32):
      %r = const i32 0
      jmp ^next()
    ^next():
      return %x
  }
}
```

The corrected module verifies. The corrected entry block jumps to `^next`, and every block ends with one terminator.

### V418: switch without a default

Invalid module:

```text
module @neg {
  features { "coda.v1.core" }
  target { triple "x86_64-unknown-linux-gnu" endian little pointer_width 64 features { "sse2" } address_spaces { address_space 0 generic 64 little, address_space 1 stack 64 little, address_space 2 heap 64 little, address_space 3 global 64 little, address_space 4 function 64 little, address_space 5 constant 64 little, address_space 6 thread_local 64 little, address_space 7 device 64 little } calling_conventions { coda, c, sysv64 } stack_alignment 16 max_alignment 64 object_format elf64 reloc_model static code_model small freestanding false dynamic_linking none dynamic_loader none symbol_versioning elf unwind_model itanium gc_model tracing debug_model dwarf feature_dispatch function }
  memory_profile @single_thread { model single_thread allow_atomics false allow_mmio false allow_volatile false thread_scope thread }
  fn @f(%tag: i32) -> (i32) cc c effects { } inline normal {
    ^entry(%tag: i32):
      switch i32 %tag, case 0 ^zero()
    ^zero():
      %z = const i32 10
      return %z
  }
}
```

Expected diagnostic: `V418@960`. The verifier reports V418 at the `switch` token. A switch requires a default edge.

Corrected module:

```text
module @neg {
  features { "coda.v1.core" }
  target { triple "x86_64-unknown-linux-gnu" endian little pointer_width 64 features { "sse2" } address_spaces { address_space 0 generic 64 little, address_space 1 stack 64 little, address_space 2 heap 64 little, address_space 3 global 64 little, address_space 4 function 64 little, address_space 5 constant 64 little, address_space 6 thread_local 64 little, address_space 7 device 64 little } calling_conventions { coda, c, sysv64 } stack_alignment 16 max_alignment 64 object_format elf64 reloc_model static code_model small freestanding false dynamic_linking none dynamic_loader none symbol_versioning elf unwind_model itanium gc_model tracing debug_model dwarf feature_dispatch function }
  memory_profile @single_thread { model single_thread allow_atomics false allow_mmio false allow_volatile false thread_scope thread }
  fn @f(%tag: i32) -> (i32) cc c effects { } inline normal {
    ^entry(%tag: i32):
      switch i32 %tag, default ^other(), case 0 ^zero()
    ^zero():
      %z = const i32 10
      return %z
    ^other():
      %q = const i32 30
      return %q
  }
}
```

The corrected module verifies. The corrected switch adds a default edge and an `^other` block.

### V600: missing state operand

Invalid module:

```text
module @neg {
  features { "coda.v1.core", "coda.v1.memory" }
  target { triple "x86_64-unknown-linux-gnu" endian little pointer_width 64 features { "sse2" } address_spaces { address_space 0 generic 64 little, address_space 1 stack 64 little, address_space 2 heap 64 little, address_space 3 global 64 little, address_space 4 function 64 little, address_space 5 constant 64 little, address_space 6 thread_local 64 little, address_space 7 device 64 little } calling_conventions { coda, c, sysv64 } stack_alignment 16 max_alignment 64 object_format elf64 reloc_model static code_model small freestanding false dynamic_linking none dynamic_loader none symbol_versioning elf unwind_model itanium gc_model tracing debug_model dwarf feature_dispatch function }
  memory_profile @single_thread { model single_thread allow_atomics false allow_mmio false allow_volatile false thread_scope thread }
  fn @f(%s: state, %p: ptr<2>) -> (i32, state) cc c effects { read, trap } inline normal {
    ^entry(%s: state, %p: ptr<2>):
      %v, %s1 = load i32, %p, align 4
      return %v, %s
  }
}
```

Expected diagnostic: `V600@1030`. The verifier reports V600 at the load instruction. The function has a state token and the `load` has a state effect, but the instruction has no `state` operand.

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

The corrected module verifies. The corrected load consumes `%s` and produces `%s1`; the return returns `%s1`.

### V601: unexpected state operand

Invalid module:

```text
module @neg {
  features { "coda.v1.core", "coda.v1.memory" }
  target { triple "x86_64-unknown-linux-gnu" endian little pointer_width 64 features { "sse2" } address_spaces { address_space 0 generic 64 little, address_space 1 stack 64 little, address_space 2 heap 64 little, address_space 3 global 64 little, address_space 4 function 64 little, address_space 5 constant 64 little, address_space 6 thread_local 64 little, address_space 7 device 64 little } calling_conventions { coda, c, sysv64 } stack_alignment 16 max_alignment 64 object_format elf64 reloc_model static code_model small freestanding false dynamic_linking none dynamic_loader none symbol_versioning elf unwind_model itanium gc_model tracing debug_model dwarf feature_dispatch function }
  memory_profile @single_thread { model single_thread allow_atomics false allow_mmio false allow_volatile false thread_scope thread }
  fn @f(%x: i32) -> (i32) cc c effects { trap } inline normal {
    ^entry(%x: i32):
      return %x
    ^dead(%s: state):
      trap T1, state %s
  }
}
```

Expected diagnostic: `V601@1026`. The verifier reports V601 at the state operand. The function has no state effects and no state token, so the `state %s` operand on the trap is unexpected.

Corrected module:

```text
module @neg {
  features { "coda.v1.core" }
  target { triple "x86_64-unknown-linux-gnu" endian little pointer_width 64 features { "sse2" } address_spaces { address_space 0 generic 64 little, address_space 1 stack 64 little, address_space 2 heap 64 little, address_space 3 global 64 little, address_space 4 function 64 little, address_space 5 constant 64 little, address_space 6 thread_local 64 little, address_space 7 device 64 little } calling_conventions { coda, c, sysv64 } stack_alignment 16 max_alignment 64 object_format elf64 reloc_model static code_model small freestanding false dynamic_linking none dynamic_loader none symbol_versioning elf unwind_model itanium gc_model tracing debug_model dwarf feature_dispatch function }
  memory_profile @single_thread { model single_thread allow_atomics false allow_mmio false allow_volatile false thread_scope thread }
  fn @f(%x: i32) -> (i32) cc c effects { trap } inline normal {
    ^entry(%x: i32):
      return %x
    ^dead():
      trap T1
  }
}
```

The corrected module verifies. The corrected trap has no state operand and the unreachable block has no state parameter.

### V602: state operand has the wrong type

Invalid module:

```text
module @neg {
  features { "coda.v1.core", "coda.v1.memory" }
  target { triple "x86_64-unknown-linux-gnu" endian little pointer_width 64 features { "sse2" } address_spaces { address_space 0 generic 64 little, address_space 1 stack 64 little, address_space 2 heap 64 little, address_space 3 global 64 little, address_space 4 function 64 little, address_space 5 constant 64 little, address_space 6 thread_local 64 little, address_space 7 device 64 little } calling_conventions { coda, c, sysv64 } stack_alignment 16 max_alignment 64 object_format elf64 reloc_model static code_model small freestanding false dynamic_linking none dynamic_loader none symbol_versioning elf unwind_model itanium gc_model tracing debug_model dwarf feature_dispatch function }
  memory_profile @single_thread { model single_thread allow_atomics false allow_mmio false allow_volatile false thread_scope thread }
  fn @f(%s: state, %p: ptr<2>, %x: i32) -> (i32, state) cc c effects { read, trap } inline normal {
    ^entry(%s: state, %p: ptr<2>, %x: i32):
      %v, %s1 = load i32, %p, align 4, state %x
      return %v, %s
  }
}
```

Expected diagnostic: `V602@1071`. The verifier reports V602 at the state operand. The load state operand `%x` has type `i32`, not `state`.

Corrected module:

```text
module @neg {
  features { "coda.v1.core", "coda.v1.memory" }
  target { triple "x86_64-unknown-linux-gnu" endian little pointer_width 64 features { "sse2" } address_spaces { address_space 0 generic 64 little, address_space 1 stack 64 little, address_space 2 heap 64 little, address_space 3 global 64 little, address_space 4 function 64 little, address_space 5 constant 64 little, address_space 6 thread_local 64 little, address_space 7 device 64 little } calling_conventions { coda, c, sysv64 } stack_alignment 16 max_alignment 64 object_format elf64 reloc_model static code_model small freestanding false dynamic_linking none dynamic_loader none symbol_versioning elf unwind_model itanium gc_model tracing debug_model dwarf feature_dispatch function }
  memory_profile @single_thread { model single_thread allow_atomics false allow_mmio false allow_volatile false thread_scope thread }
  fn @f(%s: state, %p: ptr<2>, %x: i32) -> (i32, state) cc c effects { read, trap } inline normal {
    ^entry(%s: state, %p: ptr<2>, %x: i32):
      %v, %s1 = load i32, %p, align 4, state %s
      return %v, %s1
  }
}
```

The corrected module verifies. The corrected load uses the state parameter `%s` and returns the state result `%s1`.

### V604: state used twice on one path

Invalid module:

```text
module @neg {
  features { "coda.v1.core", "coda.v1.memory" }
  target { triple "x86_64-unknown-linux-gnu" endian little pointer_width 64 features { "sse2" } address_spaces { address_space 0 generic 64 little, address_space 1 stack 64 little, address_space 2 heap 64 little, address_space 3 global 64 little, address_space 4 function 64 little, address_space 5 constant 64 little, address_space 6 thread_local 64 little, address_space 7 device 64 little } calling_conventions { coda, c, sysv64 } stack_alignment 16 max_alignment 64 object_format elf64 reloc_model static code_model small freestanding false dynamic_linking none dynamic_loader none symbol_versioning elf unwind_model itanium gc_model tracing debug_model dwarf feature_dispatch function }
  memory_profile @single_thread { model single_thread allow_atomics false allow_mmio false allow_volatile false thread_scope thread }
  fn @f(%s: state, %p: ptr<2>, %q: ptr<2>) -> (i32, state) cc c effects { read, trap } inline normal {
    ^entry(%s: state, %p: ptr<2>, %q: ptr<2>):
      %v1, %s1 = load i32, %p, align 4, state %s
      %v2, %s2 = load i32, %q, align 4, state %s
      return %v2, %s2
  }
}
```

Expected diagnostic: `V604@1127`. The verifier reports V604 at the second use of `%s`. The first load consumes `%s` and produces `%s1`; the second load uses `%s` again.

Corrected module:

```text
module @neg {
  features { "coda.v1.core", "coda.v1.memory" }
  target { triple "x86_64-unknown-linux-gnu" endian little pointer_width 64 features { "sse2" } address_spaces { address_space 0 generic 64 little, address_space 1 stack 64 little, address_space 2 heap 64 little, address_space 3 global 64 little, address_space 4 function 64 little, address_space 5 constant 64 little, address_space 6 thread_local 64 little, address_space 7 device 64 little } calling_conventions { coda, c, sysv64 } stack_alignment 16 max_alignment 64 object_format elf64 reloc_model static code_model small freestanding false dynamic_linking none dynamic_loader none symbol_versioning elf unwind_model itanium gc_model tracing debug_model dwarf feature_dispatch function }
  memory_profile @single_thread { model single_thread allow_atomics false allow_mmio false allow_volatile false thread_scope thread }
  fn @f(%s: state, %p: ptr<2>, %q: ptr<2>) -> (i32, state) cc c effects { read, trap } inline normal {
    ^entry(%s: state, %p: ptr<2>, %q: ptr<2>):
      %v1, %s1 = load i32, %p, align 4, state %s
      %v2, %s2 = load i32, %q, align 4, state %s1
      return %v2, %s2
  }
}
```

The corrected module verifies. The corrected second load uses `%s1`.

### V605: state not consumed on a path

Invalid module:

```text
module @neg {
  features { "coda.v1.core", "coda.v1.memory" }
  target { triple "x86_64-unknown-linux-gnu" endian little pointer_width 64 features { "sse2" } address_spaces { address_space 0 generic 64 little, address_space 1 stack 64 little, address_space 2 heap 64 little, address_space 3 global 64 little, address_space 4 function 64 little, address_space 5 constant 64 little, address_space 6 thread_local 64 little, address_space 7 device 64 little } calling_conventions { coda, c, sysv64 } stack_alignment 16 max_alignment 64 object_format elf64 reloc_model static code_model small freestanding false dynamic_linking none dynamic_loader none symbol_versioning elf unwind_model itanium gc_model tracing debug_model dwarf feature_dispatch function }
  memory_profile @single_thread { model single_thread allow_atomics false allow_mmio false allow_volatile false thread_scope thread }
  fn @f(%s: state) -> (i32, state) cc c effects { read } inline normal {
    ^entry(%s: state):
      %x = const i32 0
      return %x, %s
    ^dead(%sa: state, %sb: state):
      %y = const i32 1
      return %y, %sa
  }
}
```

Expected diagnostic: `V605@1091`. The verifier reports V605 at the return terminator. The `^dead` block has two state parameters; the return consumes `%sa` but reaches the terminator without consuming `%sb`.

Corrected module:

```text
module @neg {
  features { "coda.v1.core", "coda.v1.memory" }
  target { triple "x86_64-unknown-linux-gnu" endian little pointer_width 64 features { "sse2" } address_spaces { address_space 0 generic 64 little, address_space 1 stack 64 little, address_space 2 heap 64 little, address_space 3 global 64 little, address_space 4 function 64 little, address_space 5 constant 64 little, address_space 6 thread_local 64 little, address_space 7 device 64 little } calling_conventions { coda, c, sysv64 } stack_alignment 16 max_alignment 64 object_format elf64 reloc_model static code_model small freestanding false dynamic_linking none dynamic_loader none symbol_versioning elf unwind_model itanium gc_model tracing debug_model dwarf feature_dispatch function }
  memory_profile @single_thread { model single_thread allow_atomics false allow_mmio false allow_volatile false thread_scope thread }
  fn @f(%s: state) -> (i32, state) cc c effects { read } inline normal {
    ^entry(%s: state):
      %x = const i32 0
      return %x, %s
    ^dead(%sa: state):
      %y = const i32 1
      return %y, %sa
  }
}
```

The corrected module verifies. The corrected block has one state parameter `%sa`, which the return consumes.
