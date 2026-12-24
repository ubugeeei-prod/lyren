# Coda cookbook: negative verifier examples · 4

[← 33-refusals-03](33-refusals-03.md) · [Contents](README.md) · [33-refusals-05 →](33-refusals-05.md)

[Extension proposal](contracts.md#extension-proposal) · “Wire v1” here denotes the proposed format · Part 4 of 6

### V712: freestanding target descriptor field

Invalid module:

```text
module @neg {
  features { "coda.v1.core" }
  target { triple "x86_64-unknown-none" endian little pointer_width 64 features { "sse2" } address_spaces { address_space 0 generic 64 little, address_space 1 stack 64 little, address_space 2 heap 64 little, address_space 3 global 64 little, address_space 4 function 64 little, address_space 5 constant 64 little, address_space 7 device 64 little } calling_conventions { coda, c, sysv64 } stack_alignment 16 max_alignment 64 object_format elf64 reloc_model static code_model small freestanding false dynamic_linking none dynamic_loader none symbol_versioning none unwind_model board gc_model manual debug_model dwarf feature_dispatch function }
  memory_profile @single_thread { model single_thread allow_atomics false allow_mmio false allow_volatile false thread_scope thread }
  fn @f() -> () cc c effects { } inline normal {
    ^entry():
      return
  }
}
```

Expected diagnostic: `V712@538`. The verifier reports V712 at the freestanding field. `x86_64-unknown-none` is a freestanding target; the target descriptor must set `freestanding true`. A descriptor field mismatch is V712; V710 is reserved for a module contract violation such as an import in a freestanding module.

Corrected module:

```text
module @neg {
  features { "coda.v1.core" }
  target { triple "x86_64-unknown-none" endian little pointer_width 64 features { "sse2" } address_spaces { address_space 0 generic 64 little, address_space 1 stack 64 little, address_space 2 heap 64 little, address_space 3 global 64 little, address_space 4 function 64 little, address_space 5 constant 64 little, address_space 7 device 64 little } calling_conventions { coda, c, sysv64 } stack_alignment 16 max_alignment 64 object_format elf64 reloc_model static code_model small freestanding true dynamic_linking none dynamic_loader none symbol_versioning none unwind_model board gc_model manual debug_model dwarf feature_dispatch function }
  memory_profile @single_thread { model single_thread allow_atomics false allow_mmio false allow_volatile false thread_scope thread }
  fn @f() -> () cc c effects { } inline normal {
    ^entry():
      return
  }
}
```

The corrected module verifies. The corrected target sets `freestanding true`.

### V812: type nesting depth exceeded

Invalid module:

```text
module @neg {
  features { "coda.v1.core" }
  target { triple "x86_64-unknown-linux-gnu" endian little pointer_width 64 features { "sse2" } address_spaces { address_space 0 generic 64 little, address_space 1 stack 64 little, address_space 2 heap 64 little, address_space 3 global 64 little, address_space 4 function 64 little, address_space 5 constant 64 little, address_space 6 thread_local 64 little, address_space 7 device 64 little } calling_conventions { coda, c, sysv64 } stack_alignment 16 max_alignment 64 object_format elf64 reloc_model static code_model small freestanding false dynamic_linking none dynamic_loader none symbol_versioning elf unwind_model itanium gc_model tracing debug_model dwarf feature_dispatch function }
  memory_profile @single_thread { model single_thread allow_atomics false allow_mmio false allow_volatile false thread_scope thread }
  type @deep = struct { @a: struct { @a: struct { @a: struct { @a: struct { @a: struct { @a: struct { @a: struct { @a: struct { @a: struct { @a: struct { @a: struct { @a: struct { @a: struct { @a: struct { @a: struct { @a: struct { @a: struct { @a: struct { @a: struct { @a: struct { @a: struct { @a: struct { @a: struct { @a: struct { @a: struct { @a: struct { @a: struct { @a: struct { @a: struct { @a: struct { @a: struct { @a: struct { @a: struct { @a: struct { @a: struct { @a: struct { @a: struct { @a: struct { @a: struct { @a: struct { @a: struct { @a: struct { @a: struct { @a: struct { @a: struct { @a: struct { @a: struct { @a: struct { @a: struct { @a: struct { @a: struct { @a: struct { @a: struct { @a: struct { @a: struct { @a: struct { @a: struct { @a: struct { @a: struct { @a: struct { @a: struct { @a: struct { @a: struct { @a: i32 } } } } } } } } } } } } } } } } } } } } } } } } } } } } } } } } } } } } } } } } } } } } } } } } } } } } } } } } } } } } } } } }
}
```

Expected diagnostic: `V812@1717`. The verifier reports V812 at the 65th nesting level. The type nesting depth is 65 (64 nested structs around `i32`), above the limit 64.

Corrected module:

```text
module @neg {
  features { "coda.v1.core" }
  target { triple "x86_64-unknown-linux-gnu" endian little pointer_width 64 features { "sse2" } address_spaces { address_space 0 generic 64 little, address_space 1 stack 64 little, address_space 2 heap 64 little, address_space 3 global 64 little, address_space 4 function 64 little, address_space 5 constant 64 little, address_space 6 thread_local 64 little, address_space 7 device 64 little } calling_conventions { coda, c, sysv64 } stack_alignment 16 max_alignment 64 object_format elf64 reloc_model static code_model small freestanding false dynamic_linking none dynamic_loader none symbol_versioning elf unwind_model itanium gc_model tracing debug_model dwarf feature_dispatch function }
  memory_profile @single_thread { model single_thread allow_atomics false allow_mmio false allow_volatile false thread_scope thread }
  type @deep = struct { @a: struct { @a: struct { @a: struct { @a: struct { @a: struct { @a: struct { @a: struct { @a: struct { @a: struct { @a: struct { @a: struct { @a: struct { @a: struct { @a: struct { @a: struct { @a: struct { @a: struct { @a: struct { @a: struct { @a: struct { @a: struct { @a: struct { @a: struct { @a: struct { @a: struct { @a: struct { @a: struct { @a: struct { @a: struct { @a: struct { @a: struct { @a: struct { @a: struct { @a: struct { @a: struct { @a: struct { @a: struct { @a: struct { @a: struct { @a: struct { @a: struct { @a: struct { @a: struct { @a: struct { @a: struct { @a: struct { @a: struct { @a: struct { @a: struct { @a: struct { @a: struct { @a: struct { @a: struct { @a: struct { @a: struct { @a: struct { @a: struct { @a: struct { @a: struct { @a: struct { @a: struct { @a: struct { @a: i32 } } } } } } } } } } } } } } } } } } } } } } } } } } } } } } } } } } } } } } } } } } } } } } } } } } } } } } } } } } } } } } }
}
```

The corrected module verifies. The corrected type has 63 nested structs and depth 64.

### V815: resource contract exceeded

Invalid module:

```text
module @neg {
  features { "coda.v1.core", "coda.v1.memory" }
  target { triple "x86_64-unknown-linux-gnu" endian little pointer_width 64 features { "sse2" } address_spaces { address_space 0 generic 64 little, address_space 1 stack 64 little, address_space 2 heap 64 little, address_space 3 global 64 little, address_space 4 function 64 little, address_space 5 constant 64 little, address_space 6 thread_local 64 little, address_space 7 device 64 little } calling_conventions { coda, c, sysv64 } stack_alignment 16 max_alignment 64 object_format elf64 reloc_model static code_model small freestanding false dynamic_linking none dynamic_loader none symbol_versioning elf unwind_model itanium gc_model tracing debug_model dwarf feature_dispatch function }
  memory_profile @single_thread { model single_thread allow_atomics false allow_mmio false allow_volatile false thread_scope thread }
  fn @f(%s: state) -> (ptr<2>, state) cc c effects { alloc, trap } inline normal resource { max_alloc_calls 0 } {
    ^entry(%s: state):
      %p, %s1 = alloc ptr<2>, 4, align 4, kind heap, state %s
      return %p, %s1
  }
}
```

Expected diagnostic: `V815@980`. The verifier reports V815 at the `max_alloc_calls` token. The function executes one `alloc`, but the resource contract sets `max_alloc_calls 0`.

Corrected module:

```text
module @neg {
  features { "coda.v1.core", "coda.v1.memory" }
  target { triple "x86_64-unknown-linux-gnu" endian little pointer_width 64 features { "sse2" } address_spaces { address_space 0 generic 64 little, address_space 1 stack 64 little, address_space 2 heap 64 little, address_space 3 global 64 little, address_space 4 function 64 little, address_space 5 constant 64 little, address_space 6 thread_local 64 little, address_space 7 device 64 little } calling_conventions { coda, c, sysv64 } stack_alignment 16 max_alignment 64 object_format elf64 reloc_model static code_model small freestanding false dynamic_linking none dynamic_loader none symbol_versioning elf unwind_model itanium gc_model tracing debug_model dwarf feature_dispatch function }
  memory_profile @single_thread { model single_thread allow_atomics false allow_mmio false allow_volatile false thread_scope thread }
  fn @f(%s: state) -> (ptr<2>, state) cc c effects { alloc, trap } inline normal resource { max_alloc_calls 1 } {
    ^entry(%s: state):
      %p, %s1 = alloc ptr<2>, 4, align 4, kind heap, state %s
      return %p, %s1
  }
}
```

The corrected module verifies. The corrected contract sets `max_alloc_calls 1`.

### V201: identifier too long

Invalid module:

```text
module @neg {
  features { "coda.v1.core" }
  target { triple "x86_64-unknown-linux-gnu" endian little pointer_width 64 features { "sse2" } address_spaces { address_space 0 generic 64 little, address_space 1 stack 64 little, address_space 2 heap 64 little, address_space 3 global 64 little, address_space 4 function 64 little, address_space 5 constant 64 little, address_space 6 thread_local 64 little, address_space 7 device 64 little } calling_conventions { coda, c, sysv64 } stack_alignment 16 max_alignment 64 object_format elf64 reloc_model static code_model small freestanding false dynamic_linking none dynamic_loader none symbol_versioning elf unwind_model itanium gc_model tracing debug_model dwarf feature_dispatch function }
  memory_profile @single_thread { model single_thread allow_atomics false allow_mmio false allow_volatile false thread_scope thread }
  fn @aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa() -> () cc c effects { } inline normal {
    ^entry():
      return
  }
}
```

Expected diagnostic: `V201@972`. The verifier reports V201 at the 97th byte of the function name. The function name has 97 bytes; the maximum identifier length is 96 bytes.

Corrected module:

```text
module @neg {
  features { "coda.v1.core" }
  target { triple "x86_64-unknown-linux-gnu" endian little pointer_width 64 features { "sse2" } address_spaces { address_space 0 generic 64 little, address_space 1 stack 64 little, address_space 2 heap 64 little, address_space 3 global 64 little, address_space 4 function 64 little, address_space 5 constant 64 little, address_space 6 thread_local 64 little, address_space 7 device 64 little } calling_conventions { coda, c, sysv64 } stack_alignment 16 max_alignment 64 object_format elf64 reloc_model static code_model small freestanding false dynamic_linking none dynamic_loader none symbol_versioning elf unwind_model itanium gc_model tracing debug_model dwarf feature_dispatch function }
  memory_profile @single_thread { model single_thread allow_atomics false allow_mmio false allow_volatile false thread_scope thread }
  fn @aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa() -> () cc c effects { } inline normal {
    ^entry():
      return
  }
}
```

The corrected module verifies. The corrected name has 96 bytes.

## 4. Limits and the V8xx namespace

The hard limits are normative and deterministic. A module that exceeds a
limit is rejected with the corresponding V8xx code; a hard limit without a
more specific code in the table is V815 (`resource_limit_exceeded`). An
implementation may impose a lower local limit, but it must reject with a
V8xx code and must not silently truncate or reinterpret the input. The table
lists the limit, the code, and the report point.

| Limit | Value | Code and report point |
| --- | ---: | --- |
| Encoded or decoded module size | 67,108,864 bytes | V117 at offset 67,108,864 when the next byte would be ingested. |
| Types per module | 65,536 | V800 at the 65,537th type. |
| Functions per module | 65,536 | V801 at the 65,537th function. |
| Globals per module | 65,536 | V802 at the 65,537th global. |
| Sync declarations per module | 65,536 | V815 at the count field or the 65,537th declaration. |
| Imports per module | 65,536 | V803 at the 65,537th import. |
| Exports per module | 65,536 | V804 at the 65,537th export. |
| Blocks per function | 65,536 | V805 at the 65,537th block. |
| Instructions per function | 1,000,000 | V806 at the 1,000,001st function instruction. |
| Instructions per module | 16,777,216 | V806 at the 16,777,217th module instruction. |
| Block parameters per block | 1,024 | V807 at the 1,025th parameter. |
| Function parameters | 1,024 | V808 at the 1,025th parameter. |
| Function results | 1,024 | V809 at the 1,025th result. |
| Struct fields per struct | 4,096 | V810 at the 4,097th field. |
| Enum variants per enum | 4,096 | V811 at the 4,097th variant. |
| Type nesting depth | 64 | V812 at the 65th level. |
| Identifier bytes | 96 | V201 at the 97th byte. |
| String or constant data bytes | 16,777,216 | V816 at the length field. |
| Address spaces | 256 (0..255) | V815 at the count field. V306 is reported only when an address space used by a type or instruction is not declared. |
| Target features | 1,024 | V815 at the count field. |
| Module features | 30 (closed set) | V116 at the unknown feature name. |
| Effect tokens | 20 (closed set) | V316 at the unknown token. |
| Calling conventions | 7 (closed set) | V315 at an unknown convention; V704 at a convention the target does not support. |
| Effect declarations per module | 65,536 | V815 at the count field or the 65,537th declaration. |
| Region declarations per module | 65,536 | V815 at the count field or the 65,537th declaration. |
| Exception declarations per module | 65,536 | V815 at the count field or the 65,537th declaration. |
| Thread-local declarations per module | 65,536 | V815 at the count field or the 65,537th declaration. |
| Dynamic imports per module | 65,536 | V815 at the count field or the 65,537th import. |
| Dynamic exports per module | 65,536 | V815 at the count field or the 65,537th export. |
| Dispatch declarations per module | 65,536 | V815 at the count field or the 65,537th declaration. |
| Dispatch variants per dispatch | 1,024 | V815 at the 1,025th variant. |
| Effect row items per row | 1,024 | V630 or V815 at the row. |
| Effect row variables per function or type | 64 | V630 or V815 at the row binder. |
| Effect declaration parameters | 1,024 | V815 at the 1,025th parameter. |
| Effect declaration type parameters | 64 | V815 at the 65th type parameter. |
| Vector lanes per vector or mask | 65,535 | V815 at the 65,536th lane. |
| Vector total bits | 65,536 | V815 at the vector type. |
| Arbitrary-width integer width | 65,535 bits | V508 or V815 at the width. |
| `fin` bound | `u64` (1 through `2^64 - 1`) | V505 at the bound. |
| Debug records per module | 16,777,216 | V815 at the 16,777,217th record. |
| Sections per container | 4,096 | V118 at the section-count field. |
| Array length | 4,294,967,295 (u32) | V302 at the length token. |

V819 (`module_limit_exceeded`) is reserved for a module-wide limit that has
no more specific V8xx code; v1 does not emit V819 for the limits in this
table. V306 (`invalid_address_space`) is reported only when an address space
used by a type or instruction is not declared, not when the declared
address-space count exceeds its limit. V813 (`value_or_offset_overflow`) is
reported when a value, offset, or count overflows its representation, not when
a declared limit is exceeded. An instruction-specific limit is V817 at the
instruction.

The count-limit inputs are constructed by repeating the relevant object
until the limit is exceeded. The V812 example above uses a type of depth 65
built from 64 nested structs around `i32`; the V201 example uses a 97-byte
function name; the V302 example uses an array length of 4,294,967,296. These
three limit inputs are compact enough to show in full. The count limits for
types, functions, globals, sync declarations, imports, exports, blocks,
instructions, parameters, results, fields, variants, address spaces, target
features, effect, region, exception, thread-local, dynamic, dispatch, and
debug records, and sections are reached by the same construction and are
reported at the first object that exceeds the limit or at the length or count
field that declares the excess. A string or constant data object above 16,777,216
bytes is V816 at its length field; an identifier above 96 bytes is V201, not
V816. A V816 input is constructed by declaring a string or constant data value
of 16,777,217 bytes; the value is not shown in full because it exceeds the
16,777,216-byte limit.

## 5. Reading a V-code diagnostic

The first failure in the check order is the only diagnostic. A module with
several independent violations reports the code of the earliest stage, not
the code of the violation that a reader might notice first. For example, a
function with a missing state result (V316 at the signature) and a body
error (V604 at a second state use) reports V316, because the signature is
checked in stage 3 and the state linearity in stage 7. A function with a
return that omits the state result reports V419 (stage 6) before the
path-analysis code V605 (stage 7). The examples above isolate one violation
so that the named code is the first failure.

A v1 diagnostic is not a trap and has no T-code. A module that the verifier
rejects is not executed. A module that the verifier accepts can still trap
at run time with a T-code; for example, a `sdiv` with a run-time divisor of
zero is accepted and traps T1, and a `copy` with `overlap false` whose
ranges overlap at run time is accepted and traps T21. The verifier rejects
a module when it can prove a violation; the interpreter checks the remaining
guards and reports the trap code before any mutation caused by the trapping
instruction.

The v0 P-code namespace is separate. A v0 module is verified by the v0
reader with P-codes and executed by the v0 scalar interpreter; a v1 module
is verified by the v1 verifier with V-codes and executed by the v1 reference
interpreter. The two paths do not share a diagnostic namespace and do not
silently convert between them.
