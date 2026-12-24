# Coda cookbook: negative verifier examples · 5

[← 33-refusals-04](33-refusals-04.md) · [Contents](README.md) · [33-refusals-06 →](33-refusals-06.md)

[Extension proposal](contracts.md#extension-proposal) · “Wire v1” here denotes the proposed format · Part 5 of 6

## 6. V-codes for the complete v1 features

The complete v1 feature set adds the effect-row, handler, continuation,
failure, thread, channel, future, exception, GC, region, dynamic,
feature-dispatch, debug, SIMD, wide-integer, `f128`, `fin`, collection,
mutable-view, niche, and fast-math V-codes of V630 through V651, and the
target and ABI V-codes of V720 through V739. The examples in this section
isolate one violation each. The corrected module replaces the violating
construct with the form that the owning specification accepts.

### V630: invalid effect row

Invalid module:

```text
module @neg {
  features { "coda.v1.core", "coda.v1.effect_rows" }
  target { triple "x86_64-unknown-linux-gnu" endian little pointer_width 64 features { "sse2" } address_spaces { address_space 0 generic 64 little, address_space 1 stack 64 little, address_space 2 heap 64 little, address_space 3 global 64 little, address_space 4 function 64 little, address_space 5 constant 64 little, address_space 6 thread_local 64 little, address_space 7 device 64 little } calling_conventions { coda, c, sysv64 } stack_alignment 16 max_alignment 64 object_format elf64 reloc_model static code_model small freestanding false dynamic_linking none dynamic_loader none symbol_versioning elf unwind_model itanium gc_model tracing debug_model dwarf feature_dispatch function }
  memory_profile @single_thread { model single_thread allow_atomics false allow_mmio false allow_volatile false thread_scope thread }
  fn @f(%x: i32) -> (i32) cc coda effects { | e } inline normal {
    ^entry(%x: i32):
      return %x
  }
}
```

Expected diagnostic: `V630@939`. The verifier reports V630 at the row tail. The
row variable `e` is not bound by the function declaration, so the row is
malformed. The corrected module declares the empty row.

Corrected module:

```text
module @neg {
  features { "coda.v1.core", "coda.v1.effect_rows" }
  target { triple "x86_64-unknown-linux-gnu" endian little pointer_width 64 features { "sse2" } address_spaces { address_space 0 generic 64 little, address_space 1 stack 64 little, address_space 2 heap 64 little, address_space 3 global 64 little, address_space 4 function 64 little, address_space 5 constant 64 little, address_space 6 thread_local 64 little, address_space 7 device 64 little } calling_conventions { coda, c, sysv64 } stack_alignment 16 max_alignment 64 object_format elf64 reloc_model static code_model small freestanding false dynamic_linking none dynamic_loader none symbol_versioning elf unwind_model itanium gc_model tracing debug_model dwarf feature_dispatch function }
  memory_profile @single_thread { model single_thread allow_atomics false allow_mmio false allow_volatile false thread_scope thread }
  fn @f(%x: i32) -> (i32) cc coda effects { } inline normal {
    ^entry(%x: i32):
      return %x
  }
}
```

The corrected module verifies. The function has no effects and no state token.

### V633: invalid handler

Invalid module:

```text
module @neg {
  features { "coda.v1.core", "coda.v1.memory", "coda.v1.handlers", "coda.v1.effect_rows" }
  target { triple "x86_64-unknown-linux-gnu" endian little pointer_width 64 features { "sse2" } address_spaces { address_space 0 generic 64 little, address_space 1 stack 64 little, address_space 2 heap 64 little, address_space 3 global 64 little, address_space 4 function 64 little, address_space 5 constant 64 little, address_space 6 thread_local 64 little, address_space 7 device 64 little } calling_conventions { coda, c, sysv64 } stack_alignment 16 max_alignment 64 object_format elf64 reloc_model static code_model small freestanding false dynamic_linking none dynamic_loader none symbol_versioning elf unwind_model itanium gc_model tracing debug_model dwarf feature_dispatch function }
  memory_profile @single_thread { model single_thread allow_atomics false allow_mmio false allow_volatile false thread_scope thread }
  fn @f(%s: state, %h: handler<{ @clock.now }>) -> (handler_scope, state) cc coda effects { handler } inline normal {
    ^entry(%s: state, %h: handler<{ @clock.now }>):
      %scope, %s1 = handler_install %h, state %s
      return %scope, %s1
  }
  effect @clock.now {
    kind state
    token external
    params { }
    result i64
  }
}
```

Expected diagnostic: `V633@1121`. The verifier reports V633 at the handler
installation. The handled row `{ @clock.now }` is not a subset of the explicit
ambient row `{ handler }`, so the installation is malformed. The corrected
module adds `@clock.now` to the function row.

Corrected module:

```text
module @neg {
  features { "coda.v1.core", "coda.v1.memory", "coda.v1.handlers", "coda.v1.effect_rows" }
  target { triple "x86_64-unknown-linux-gnu" endian little pointer_width 64 features { "sse2" } address_spaces { address_space 0 generic 64 little, address_space 1 stack 64 little, address_space 2 heap 64 little, address_space 3 global 64 little, address_space 4 function 64 little, address_space 5 constant 64 little, address_space 6 thread_local 64 little, address_space 7 device 64 little } calling_conventions { coda, c, sysv64 } stack_alignment 16 max_alignment 64 object_format elf64 reloc_model static code_model small freestanding false dynamic_linking none dynamic_loader none symbol_versioning elf unwind_model itanium gc_model tracing debug_model dwarf feature_dispatch function }
  memory_profile @single_thread { model single_thread allow_atomics false allow_mmio false allow_volatile false thread_scope thread }
  fn @f(%s: state, %h: handler<{ @clock.now }>) -> (handler_scope, state) cc coda effects { handler, @clock.now } inline normal {
    ^entry(%s: state, %h: handler<{ @clock.now }>):
      %scope, %s1 = handler_install %h, state %s
      return %scope, %s1
  }
  effect @clock.now {
    kind state
    token external
    params { }
    result i64
  }
}
```

The corrected module verifies. The handler is installed and its scope is
returned to the caller.

### V634: invalid continuation

Invalid module:

```text
module @neg {
  features { "coda.v1.core", "coda.v1.memory", "coda.v1.handlers" }
  target { triple "x86_64-unknown-linux-gnu" endian little pointer_width 64 features { "sse2" } address_spaces { address_space 0 generic 64 little, address_space 1 stack 64 little, address_space 2 heap 64 little, address_space 3 global 64 little, address_space 4 function 64 little, address_space 5 constant 64 little, address_space 6 thread_local 64 little, address_space 7 device 64 little } calling_conventions { coda, c, sysv64 } stack_alignment 16 max_alignment 64 object_format elf64 reloc_model static code_model small freestanding false dynamic_linking none dynamic_loader none symbol_versioning elf unwind_model itanium gc_model tracing debug_model dwarf feature_dispatch function }
  memory_profile @single_thread { model single_thread allow_atomics false allow_mmio false allow_volatile false thread_scope thread }
  fn @f(%s: state, %c: cont<i32, i32>, %v: i32) -> (i32, state) cc coda effects { handler, trap } inline normal {
    ^entry(%s: state, %c: cont<i32, i32>, %v: i32):
      %r, %s1 = resume %c, %v, state %s
      %r2, %s2 = resume %c, %v, state %s1
      return %r2, %s2
  }
}
```

Expected diagnostic: `V634@1131`. The verifier reports V634 at the second
continuation use. A continuation is one-shot and is consumed by the first
`resume`. The corrected module resumes the continuation once.

Corrected module:

```text
module @neg {
  features { "coda.v1.core", "coda.v1.memory", "coda.v1.handlers" }
  target { triple "x86_64-unknown-linux-gnu" endian little pointer_width 64 features { "sse2" } address_spaces { address_space 0 generic 64 little, address_space 1 stack 64 little, address_space 2 heap 64 little, address_space 3 global 64 little, address_space 4 function 64 little, address_space 5 constant 64 little, address_space 6 thread_local 64 little, address_space 7 device 64 little } calling_conventions { coda, c, sysv64 } stack_alignment 16 max_alignment 64 object_format elf64 reloc_model static code_model small freestanding false dynamic_linking none dynamic_loader none symbol_versioning elf unwind_model itanium gc_model tracing debug_model dwarf feature_dispatch function }
  memory_profile @single_thread { model single_thread allow_atomics false allow_mmio false allow_volatile false thread_scope thread }
  fn @f(%s: state, %c: cont<i32, i32>, %v: i32) -> (i32, state) cc coda effects { handler, trap } inline normal {
    ^entry(%s: state, %c: cont<i32, i32>, %v: i32):
      %r, %s1 = resume %c, %v, state %s
      return %r, %s1
  }
}
```

The corrected module verifies. The continuation is consumed exactly once.

### V635: invalid fail handler

Invalid module:

```text
module @neg {
  features { "coda.v1.core", "coda.v1.fail", "coda.v1.effect_rows" }
  target { triple "x86_64-unknown-linux-gnu" endian little pointer_width 64 features { "sse2" } address_spaces { address_space 0 generic 64 little, address_space 1 stack 64 little, address_space 2 heap 64 little, address_space 3 global 64 little, address_space 4 function 64 little, address_space 5 constant 64 little, address_space 6 thread_local 64 little, address_space 7 device 64 little } calling_conventions { coda, c, sysv64 } stack_alignment 16 max_alignment 64 object_format elf64 reloc_model static code_model small freestanding false dynamic_linking none dynamic_loader none symbol_versioning elf unwind_model itanium gc_model tracing debug_model dwarf feature_dispatch function }
  memory_profile @single_thread { model single_thread allow_atomics false allow_mmio false allow_volatile false thread_scope thread }
  fn @callee(%x: i32) -> (i32) cc coda effects { fail<i32> } inline normal {
    ^entry(%x: i32):
      %z = const i32 0
      %neg = icmp slt i32 %x, %z
      br %neg, ^bad(), ^ok()
    ^ok():
      return %x
    ^bad():
      fail i32, %x
  }
  fn @bad_handler(%e: i64) -> (i32) cc coda effects { } inline normal {
    ^entry(%e: i64):
      %z = const i32 0
      return %z
  }
  fn @f(%x: i32) -> (i32) cc coda effects { } inline normal {
    ^entry(%x: i32):
      %r = try @callee(%x) catch @bad_handler
      return %r
  }
}
```

Expected diagnostic: `V635@1406`. The verifier reports V635 at the failure
handler. The callee raises `fail<i32>`, but the handler takes an `i64`
payload. The corrected handler takes an `i32` payload.

Corrected module:

```text
module @neg {
  features { "coda.v1.core", "coda.v1.fail", "coda.v1.effect_rows" }
  target { triple "x86_64-unknown-linux-gnu" endian little pointer_width 64 features { "sse2" } address_spaces { address_space 0 generic 64 little, address_space 1 stack 64 little, address_space 2 heap 64 little, address_space 3 global 64 little, address_space 4 function 64 little, address_space 5 constant 64 little, address_space 6 thread_local 64 little, address_space 7 device 64 little } calling_conventions { coda, c, sysv64 } stack_alignment 16 max_alignment 64 object_format elf64 reloc_model static code_model small freestanding false dynamic_linking none dynamic_loader none symbol_versioning elf unwind_model itanium gc_model tracing debug_model dwarf feature_dispatch function }
  memory_profile @single_thread { model single_thread allow_atomics false allow_mmio false allow_volatile false thread_scope thread }
  fn @callee(%x: i32) -> (i32) cc coda effects { fail<i32> } inline normal {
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
  fn @f(%x: i32) -> (i32) cc coda effects { } inline normal {
    ^entry(%x: i32):
      %r = try @callee(%x) catch @on_fail
      return %r
  }
}
```

The corrected module verifies. The `try` discharges `fail<i32>` and the
function row is empty.

### V636: invalid thread entry

Invalid module:

```text
module @neg {
  features { "coda.v1.core", "coda.v1.memory", "coda.v1.sync", "coda.v1.threads" }
  target { triple "x86_64-unknown-linux-gnu" endian little pointer_width 64 features { "sse2" } address_spaces { address_space 0 generic 64 little, address_space 1 stack 64 little, address_space 2 heap 64 little, address_space 3 global 64 little, address_space 4 function 64 little, address_space 5 constant 64 little, address_space 6 thread_local 64 little, address_space 7 device 64 little } calling_conventions { coda, c, sysv64 } stack_alignment 16 max_alignment 64 object_format elf64 reloc_model static code_model small freestanding false dynamic_linking none dynamic_loader none symbol_versioning elf unwind_model itanium gc_model tracing debug_model dwarf feature_dispatch function }
  memory_profile @mt { model release_acquire allow_atomics false allow_mmio false allow_volatile false thread_scope process }
  sync @mutex { kind mutex ordering acq_rel scope process }
  fn @worker(%x: i32) -> (i32) cc coda effects { } inline normal {
    ^entry(%x: i32):
      return %x
  }
  fn @f(%s0: state) -> (i32, state) cc c effects { alloc, sync, blocking, read, trap } inline normal {
    ^entry(%s0: state):
      %sp, %sc = state_split_sync %s0, @mutex
      %h, %sp1 = thread_spawn @worker(%sc), state %sp
      %r, %sp2 = thread_join %h, state %sp1
      return %r, %sp2
  }
}
```

Expected diagnostic: `V636@1273`. The verifier reports V636 at the thread spawn.
The child entry `@worker` has signature `(i32) -> (i32)`, but a thread entry
must take the child state, its arguments, and return a result and the state.
The corrected entry takes and returns the child state.

Corrected module:

```text
module @neg {
  features { "coda.v1.core", "coda.v1.memory", "coda.v1.sync", "coda.v1.threads" }
  target { triple "x86_64-unknown-linux-gnu" endian little pointer_width 64 features { "sse2" } address_spaces { address_space 0 generic 64 little, address_space 1 stack 64 little, address_space 2 heap 64 little, address_space 3 global 64 little, address_space 4 function 64 little, address_space 5 constant 64 little, address_space 6 thread_local 64 little, address_space 7 device 64 little } calling_conventions { coda, c, sysv64 } stack_alignment 16 max_alignment 64 object_format elf64 reloc_model static code_model small freestanding false dynamic_linking none dynamic_loader none symbol_versioning elf unwind_model itanium gc_model tracing debug_model dwarf feature_dispatch function }
  memory_profile @mt { model release_acquire allow_atomics false allow_mmio false allow_volatile false thread_scope process }
  sync @mutex { kind mutex ordering acq_rel scope process }
  fn @worker(%s: state) -> (i32, state) cc coda effects { read } inline normal {
    ^entry(%s: state):
      %z = const i32 0
      return %z, %s
  }
  fn @f(%s0: state) -> (i32, state) cc c effects { alloc, sync, blocking, read, trap } inline normal {
    ^entry(%s0: state):
      %sp, %sc = state_split_sync %s0, @mutex
      %h, %sp1 = thread_spawn @worker(%sc), state %sp
      %r, %sp2 = thread_join %h, state %sp1
      return %r, %sp2
  }
}
```

The corrected module verifies. The child state is created by
`state_split_sync`, passed to the child entry, and merged by `thread_join`.

### V637: invalid channel element

Invalid module:

```text
module @neg {
  features { "coda.v1.core", "coda.v1.memory", "coda.v1.channels" }
  target { triple "x86_64-unknown-linux-gnu" endian little pointer_width 64 features { "sse2" } address_spaces { address_space 0 generic 64 little, address_space 1 stack 64 little, address_space 2 heap 64 little, address_space 3 global 64 little, address_space 4 function 64 little, address_space 5 constant 64 little, address_space 6 thread_local 64 little, address_space 7 device 64 little } calling_conventions { coda, c, sysv64 } stack_alignment 16 max_alignment 64 object_format elf64 reloc_model static code_model small freestanding false dynamic_linking none dynamic_loader none symbol_versioning elf unwind_model itanium gc_model tracing debug_model dwarf feature_dispatch function }
  memory_profile @single_thread { model single_thread allow_atomics false allow_mmio false allow_volatile false thread_scope thread }
  fn @f(%c: channel<state>) -> () cc coda effects { } inline normal {
    ^entry(%c: channel<state>):
      return
  }
}
```

Expected diagnostic: `V637@920`. The verifier reports V637 at the channel type.
A channel element must be first-class and non-linear; `state` is linear. The
corrected module uses an `i32` element.

Corrected module:

```text
module @neg {
  features { "coda.v1.core", "coda.v1.memory", "coda.v1.channels" }
  target { triple "x86_64-unknown-linux-gnu" endian little pointer_width 64 features { "sse2" } address_spaces { address_space 0 generic 64 little, address_space 1 stack 64 little, address_space 2 heap 64 little, address_space 3 global 64 little, address_space 4 function 64 little, address_space 5 constant 64 little, address_space 6 thread_local 64 little, address_space 7 device 64 little } calling_conventions { coda, c, sysv64 } stack_alignment 16 max_alignment 64 object_format elf64 reloc_model static code_model small freestanding false dynamic_linking none dynamic_loader none symbol_versioning elf unwind_model itanium gc_model tracing debug_model dwarf feature_dispatch function }
  memory_profile @single_thread { model single_thread allow_atomics false allow_mmio false allow_volatile false thread_scope thread }
  fn @f(%c: channel<i32>) -> () cc coda effects { } inline normal {
    ^entry(%c: channel<i32>):
      return
  }
}
```

The corrected module verifies. The channel handle is non-linear and its
element is a first-class non-linear type.

### V639: invalid landing pad

Invalid module:

```text
module @neg {
  features { "coda.v1.core", "coda.v1.memory", "coda.v1.exceptions" }
  target { triple "x86_64-unknown-linux-gnu" endian little pointer_width 64 features { "sse2" } address_spaces { address_space 0 generic 64 little, address_space 1 stack 64 little, address_space 2 heap 64 little, address_space 3 global 64 little, address_space 4 function 64 little, address_space 5 constant 64 little, address_space 6 thread_local 64 little, address_space 7 device 64 little } calling_conventions { coda, c, sysv64 } stack_alignment 16 max_alignment 64 object_format elf64 reloc_model static code_model small freestanding false dynamic_linking none dynamic_loader none symbol_versioning elf unwind_model itanium gc_model tracing debug_model dwarf feature_dispatch function }
  memory_profile @single_thread { model single_thread allow_atomics false allow_mmio false allow_volatile false thread_scope thread }
  fn @f(%s: state) -> (i32, state) cc coda effects { read, trap } inline normal {
    ^entry(%s: state):
      %e, %s1 = landingpad, state %s
      %t = exception_tag %e
      return %t, %s1
  }
}
```

Expected diagnostic: `V639@1031`. The verifier reports V639 at the landing pad.
A `landingpad` is only the entry of a handler function or a function-level
`unwind ^pad` block; the entry block of a normal function is neither. The
corrected module removes the landing pad.

Corrected module:

```text
module @neg {
  features { "coda.v1.core", "coda.v1.memory", "coda.v1.exceptions" }
  target { triple "x86_64-unknown-linux-gnu" endian little pointer_width 64 features { "sse2" } address_spaces { address_space 0 generic 64 little, address_space 1 stack 64 little, address_space 2 heap 64 little, address_space 3 global 64 little, address_space 4 function 64 little, address_space 5 constant 64 little, address_space 6 thread_local 64 little, address_space 7 device 64 little } calling_conventions { coda, c, sysv64 } stack_alignment 16 max_alignment 64 object_format elf64 reloc_model static code_model small freestanding false dynamic_linking none dynamic_loader none symbol_versioning elf unwind_model itanium gc_model tracing debug_model dwarf feature_dispatch function }
  memory_profile @single_thread { model single_thread allow_atomics false allow_mmio false allow_volatile false thread_scope thread }
  fn @f(%s: state) -> (i32, state) cc coda effects { read, trap } inline normal {
    ^entry(%s: state):
      %z = const i32 0
      return %z, %s
  }
}
```

The corrected module verifies. The function declares `read` and `trap` as a
superset of its body, which contains only `const` and `return`.

### V640: missing GC barrier

Invalid module:

```text
module @neg {
  features { "coda.v1.core", "coda.v1.memory", "coda.v1.gc" }
  target { triple "x86_64-unknown-linux-gnu" endian little pointer_width 64 features { "sse2" } address_spaces { address_space 0 generic 64 little, address_space 1 stack 64 little, address_space 2 heap 64 little, address_space 3 global 64 little, address_space 4 function 64 little, address_space 5 constant 64 little, address_space 6 thread_local 64 little, address_space 7 device 64 little } calling_conventions { coda, c, sysv64 } stack_alignment 16 max_alignment 64 object_format elf64 reloc_model static code_model small freestanding false dynamic_linking none dynamic_loader none symbol_versioning elf unwind_model itanium gc_model tracing debug_model dwarf feature_dispatch function }
  memory_profile @single_thread { model single_thread allow_atomics false allow_mmio false allow_volatile false thread_scope thread }
  fn @f(%s0: state) -> (state) cc coda effects { alloc, gc, write, trap } inline normal {
    ^entry(%s0: state):
      %g, %s1 = gc_alloc gc<2>, 8, align 8, state %s0
      %child, %s2 = gc_alloc gc<2>, 4, align 4, state %s1
      %s3 = store gc<2>, %child, %g, align 8, state %s2
      return %s3
  }
}
```

Expected diagnostic: `V640@1140`. The verifier reports V640 at the store. A store
of a GC reference into a GC origin requires a `gc_barrier` in the same block
with no intervening safepoint. The corrected module adds the barrier.

Corrected module:

```text
module @neg {
  features { "coda.v1.core", "coda.v1.memory", "coda.v1.gc" }
  target { triple "x86_64-unknown-linux-gnu" endian little pointer_width 64 features { "sse2" } address_spaces { address_space 0 generic 64 little, address_space 1 stack 64 little, address_space 2 heap 64 little, address_space 3 global 64 little, address_space 4 function 64 little, address_space 5 constant 64 little, address_space 6 thread_local 64 little, address_space 7 device 64 little } calling_conventions { coda, c, sysv64 } stack_alignment 16 max_alignment 64 object_format elf64 reloc_model static code_model small freestanding false dynamic_linking none dynamic_loader none symbol_versioning elf unwind_model itanium gc_model tracing debug_model dwarf feature_dispatch function }
  memory_profile @single_thread { model single_thread allow_atomics false allow_mmio false allow_volatile false thread_scope thread }
  fn @f(%s0: state) -> (state) cc coda effects { alloc, gc, write, trap } inline normal {
    ^entry(%s0: state):
      %g, %s1 = gc_alloc gc<2>, 8, align 8, state %s0
      %child, %s2 = gc_alloc gc<2>, 4, align 4, state %s1
      %s3 = store gc<2>, %child, %g, align 8, state %s2
      %s4 = gc_barrier %g, %child, state %s3
      return %s4
  }
}
```

The corrected module verifies. The barrier records the edge for the collector.

### V643: invalid feature dispatch

Invalid module:

```text
module @neg {
  features { "coda.v1.core", "coda.v1.fnptr", "coda.v1.feature_dispatch" }
  target { triple "x86_64-unknown-linux-gnu" endian little pointer_width 64 features { "sse2" } address_spaces { address_space 0 generic 64 little, address_space 1 stack 64 little, address_space 2 heap 64 little, address_space 3 global 64 little, address_space 4 function 64 little, address_space 5 constant 64 little, address_space 6 thread_local 64 little, address_space 7 device 64 little } calling_conventions { coda, c, sysv64 } stack_alignment 16 max_alignment 64 object_format elf64 reloc_model static code_model small freestanding false dynamic_linking none dynamic_loader none symbol_versioning elf unwind_model itanium gc_model tracing debug_model dwarf feature_dispatch function }
  memory_profile @single_thread { model single_thread allow_atomics false allow_mmio false allow_volatile false thread_scope thread }
  fn @v(%x: i32) -> (i32) cc coda effects { } inline normal {
    ^entry(%x: i32):
      return %x
  }
  dispatch @d : fn<cc coda, effects { }, (i32) -> (i32)> {
    variant @v priority 0
  }
}
```

Expected diagnostic: `V643@1020`. The verifier reports V643 at the dispatch
declaration. Every dispatch variant must reference a function with a
`requires` attribute. The corrected module adds `requires { "sse2" }` to the
variant.

Corrected module:

```text
module @neg {
  features { "coda.v1.core", "coda.v1.fnptr", "coda.v1.feature_dispatch" }
  target { triple "x86_64-unknown-linux-gnu" endian little pointer_width 64 features { "sse2" } address_spaces { address_space 0 generic 64 little, address_space 1 stack 64 little, address_space 2 heap 64 little, address_space 3 global 64 little, address_space 4 function 64 little, address_space 5 constant 64 little, address_space 6 thread_local 64 little, address_space 7 device 64 little } calling_conventions { coda, c, sysv64 } stack_alignment 16 max_alignment 64 object_format elf64 reloc_model static code_model small freestanding false dynamic_linking none dynamic_loader none symbol_versioning elf unwind_model itanium gc_model tracing debug_model dwarf feature_dispatch function }
  memory_profile @single_thread { model single_thread allow_atomics false allow_mmio false allow_volatile false thread_scope thread }
  fn @v(%x: i32) -> (i32) cc coda effects { } requires { "sse2" } inline normal {
    ^entry(%x: i32):
      return %x
  }
  dispatch @d : fn<cc coda, effects { }, (i32) -> (i32)> {
    variant @v priority 0
  }
}
```

The corrected module verifies. The variant carries the required target feature.

### V645: invalid SIMD type

Invalid module:

```text
module @neg {
  features { "coda.v1.core", "coda.v1.simd" }
  target { triple "x86_64-unknown-linux-gnu" endian little pointer_width 64 features { "sse2" } address_spaces { address_space 0 generic 64 little, address_space 1 stack 64 little, address_space 2 heap 64 little, address_space 3 global 64 little, address_space 4 function 64 little, address_space 5 constant 64 little, address_space 6 thread_local 64 little, address_space 7 device 64 little } calling_conventions { coda, c, sysv64 } stack_alignment 16 max_alignment 64 object_format elf64 reloc_model static code_model small freestanding false dynamic_linking none dynamic_loader none symbol_versioning elf unwind_model itanium gc_model tracing debug_model dwarf feature_dispatch function }
  memory_profile @single_thread { model single_thread allow_atomics false allow_mmio false allow_volatile false thread_scope thread }
  type @bad = vector<i32, 0>
}
```

Expected diagnostic: `V645@900`. The verifier reports V645 at the vector type.
A vector lane count is in 1 through 65535 and the total vector bit width is at
most 65536; lane count 0 is invalid. The corrected type has four lanes.

Corrected module:

```text
module @neg {
  features { "coda.v1.core", "coda.v1.simd" }
  target { triple "x86_64-unknown-linux-gnu" endian little pointer_width 64 features { "sse2" } address_spaces { address_space 0 generic 64 little, address_space 1 stack 64 little, address_space 2 heap 64 little, address_space 3 global 64 little, address_space 4 function 64 little, address_space 5 constant 64 little, address_space 6 thread_local 64 little, address_space 7 device 64 little } calling_conventions { coda, c, sysv64 } stack_alignment 16 max_alignment 64 object_format elf64 reloc_model static code_model small freestanding false dynamic_linking none dynamic_loader none symbol_versioning elf unwind_model itanium gc_model tracing debug_model dwarf feature_dispatch function }
  memory_profile @single_thread { model single_thread allow_atomics false allow_mmio false allow_volatile false thread_scope thread }
  type @ok = vector<i32, 4>
}
```

The corrected module verifies. The vector has four `i32` lanes and a total
width of 128 bits, which the baseline `sse2` target feature covers.

### Remaining V630 through V651 and V720 through V739

The following table completes the complete-v1 V-code coverage. Each entry
names the invalid construct and the expected diagnostic. V720 through V727
are the effects, concurrency, and verifier codes of the complete v1 feature
set; V728 through V739 are the target and ABI codes. A module with one of
these violations is rejected before lowering.

| Code | Name | Invalid construct or condition | Expected diagnostic |
| --- | --- | --- | --- |
| V630 | `invalid_effect_row` | A row variable is not bound by the function or type, or a declared operation is malformed. | `V630` |
| V631 | `effect_row_mismatch` | The declared row does not cover an instruction, call, handler, or `fail`/`throw` contribution. | `V631` |
| V632 | `invalid_allowance` | An instantiation violates a row variable allowance, for example `e <= { read, write }` instantiated with `{ alloc }`. | `V632` |
| V633 | `invalid_handler` | The handled row is not a subset of the explicit ambient row. | `V633` |
| V634 | `invalid_continuation` | A continuation is used twice, is not consumed, or escapes its handler. | `V634` |
| V635 | `invalid_fail` | A `fail`, `try`, `alloc_try`, or failure handler is malformed. | `V635` |
| V636 | `invalid_thread` | A thread instruction, handle, entry signature, ownership transfer, or detached-safety condition is invalid. | `V636` |
| V637 | `invalid_channel` | A channel type or channel operation is invalid, including a linear element type. | `V637` |
| V638 | `invalid_future` | A future or task instruction, handle, suspension, linear capture, or row binding is invalid. | `V638` |
| V639 | `invalid_exception` | An exception declaration, `throw`, catch, landing pad, or unwind is invalid. | `V639` |
| V640 | `invalid_gc` | A GC reference, root, barrier, or collection is invalid, including a missing barrier. | `V640` |
| V641 | `invalid_region` | A region declaration, token, effect, or authority is invalid. | `V641` |
| V642 | `invalid_dynamic` | A dynamic import, export, loader operation, or symbol is invalid. | `V642` |
| V643 | `invalid_feature_dispatch` | A `feature_test`, `requires` attribute, or dispatch table is invalid. | `V643` |
| V644 | `invalid_debug_record` | A core debug record is malformed or would alter execution semantics. | `V644` |
| V645 | `invalid_simd_type` | A vector or mask type, lane count, lane width, lane operation, shuffle index, reduction order, or unaligned attribute is invalid. | `V645` |
| V646 | `invalid_wide_integer` | An `int<N>` or `uint<N>` width, layout, arithmetic, shift, conversion, or overflow form is invalid. | `V646` |
| V647 | `invalid_f128` | An `f128` type, literal, operation, conversion, or target support is invalid. | `V647` |
| V648 | `invalid_fin_range` | A `fin<N>` range, bound, layout, operation, or conversion is invalid. | `V648` |
| V649 | `invalid_collection_or_view` | A slice, `vec`, tuple, or mutable-view layout, element type, length, ownership, or writeability is invalid. | `V649` |
| V650 | `invalid_niche_layout` | A niche layout or attribute is invalid or inconsistent with the target. | `V650` |
| V651 | `invalid_fastmath` | A fast-math attribute is invalid, attached to a non-float operation, or not allowed by the feature set. | `V651` |
| V720 | `unsupported_thread_model` | The target or environment cannot support the declared thread model. | `V720` |
| V721 | `invalid_dynamic_linkage` | A dynamic import, export, relocation, or loader declaration is invalid. | `V721` |
| V722 | `unsupported_dynamic_linking` | The target cannot support dynamic linking, for example a descriptor with `dynamic_linking none` and a dynamic declaration. | `V722` |
| V723 | `unsupported_gc` | The target cannot support garbage-collected references. | `V723` |
| V724 | `unsupported_exceptions` | The target cannot support exception unwinding. | `V724` |
| V725 | `unsupported_feature_dispatch` | The target cannot support runtime feature detection, for example `feature_dispatch none` with a `feature_test`. | `V725` |
| V726 | `invalid_unwind_abi` | The unwinding ABI or exception table is inconsistent with the target. | `V726` |
| V727 | `invalid_thread_abi` | The thread entry or thread ABI is inconsistent with the target. | `V727` |
| V728 | `gc_boundary_violation` | A GC reference, root, barrier, stack map, or safepoint is invalid at a foreign boundary. | `V728` |
| V729 | `unwind_boundary_violation` | An exception crosses a `nounwind` boundary or the unwind metadata is invalid. | `V729` |
| V730 | `component_abi_violation` | A WIT world, Canonical ABI, borrow scope, handle, or component export is invalid. | `V730` |
| V731 | `debug_metadata_violation` | A debug section changes the loadable image or is inconsistent. | `V731` |
| V732 | `feature_mix_violation` | A link mixes feature variants without a guard or dispatch edge. | `V732` |
| V733 | `dynamic_symbol_violation` | A dynamic symbol, import, export, interposition, or version is invalid. | `V733` |
| V734 | `board_vector_violation` | A board vector table, startup, or interrupt handler is invalid. | `V734` |
| V735 | `abi_extension_mismatch` | An ABI extension record is missing, malformed, or mismatched. | `V735` |
| V736 | `invalid_debug_model` | The debug model or debug section is inconsistent with the target. | `V736` |
| V737 | `invalid_board_profile` | A board block is missing, malformed, or inconsistent. | `V737` |
| V738 | `invalid_component_identity` | A component block or WIT world is invalid. | `V738` |
| V739 | `invalid_symbol_versioning` | The symbol-versioning model or version is invalid. | `V739` |

The complete v1 V-code set is closed. An unknown V-code is not emitted, and a
module that uses a feature without its flag is rejected with V116 rather than
with a feature-specific V6xx code. The V6xx codes check the construct after
the feature is declared; the V7xx codes check the target and ABI capability.

### V722: unsupported dynamic linking

Invalid module:

```text
module @neg {
  features { "coda.v1.core", "coda.v1.fnptr", "coda.v1.dynamic" }
  target { triple "x86_64-unknown-linux-gnu" endian little pointer_width 64 features { "sse2" } address_spaces { address_space 0 generic 64 little, address_space 1 stack 64 little, address_space 2 heap 64 little, address_space 3 global 64 little, address_space 4 function 64 little, address_space 5 constant 64 little, address_space 6 thread_local 64 little, address_space 7 device 64 little } calling_conventions { coda, c, sysv64 } stack_alignment 16 max_alignment 64 object_format elf64 reloc_model static code_model small freestanding false dynamic_linking none dynamic_loader none symbol_versioning elf unwind_model itanium gc_model tracing debug_model dwarf feature_dispatch function }
  memory_profile @single_thread { model single_thread allow_atomics false allow_mmio false allow_volatile false thread_scope thread }
  fn @f() -> () cc c effects { } inline normal {
    ^entry():
      return
  }
  dynamic_import @puts : fn<cc c, effects { external }, (i32) -> (i32)> from "libc.so.6" as "puts"
}
```

Expected diagnostic: `V722@988`. The verifier reports V722 at the dynamic import.
The target descriptor selects `dynamic_linking none`, so the target cannot
support the dynamic declaration. The corrected descriptor selects the dynamic
relocation model, ELF dynamic linking, and ELF symbol versioning.

Corrected module:

```text
module @neg {
  features { "coda.v1.core", "coda.v1.fnptr", "coda.v1.dynamic" }
  target { triple "x86_64-unknown-linux-gnu" endian little pointer_width 64 features { "sse2" } address_spaces { address_space 0 generic 64 little, address_space 1 stack 64 little, address_space 2 heap 64 little, address_space 3 global 64 little, address_space 4 function 64 little, address_space 5 constant 64 little, address_space 6 thread_local 64 little, address_space 7 device 64 little } calling_conventions { coda, c, sysv64 } stack_alignment 16 max_alignment 64 object_format elf64 reloc_model dynamic code_model small freestanding false dynamic_linking both dynamic_loader elf symbol_versioning elf unwind_model itanium gc_model tracing debug_model dwarf feature_dispatch function }
  memory_profile @single_thread { model single_thread allow_atomics false allow_mmio false allow_volatile false thread_scope thread }
  fn @f() -> () cc c effects { } inline normal {
    ^entry():
      return
  }
  dynamic_import @puts : fn<cc c, effects { external }, (i32) -> (i32)> from "libc.so.6" as "puts"
}
```

The corrected module verifies. The target descriptor and the dynamic import
are consistent.

### V725: unsupported feature dispatch

Invalid module:

```text
module @neg {
  features { "coda.v1.core", "coda.v1.feature_dispatch" }
  target { triple "x86_64-unknown-linux-gnu" endian little pointer_width 64 features { "sse2" } address_spaces { address_space 0 generic 64 little, address_space 1 stack 64 little, address_space 2 heap 64 little, address_space 3 global 64 little, address_space 4 function 64 little, address_space 5 constant 64 little, address_space 6 thread_local 64 little, address_space 7 device 64 little } calling_conventions { coda, c, sysv64 } stack_alignment 16 max_alignment 64 object_format elf64 reloc_model static code_model small freestanding false dynamic_linking none dynamic_loader none symbol_versioning elf unwind_model itanium gc_model tracing debug_model dwarf feature_dispatch none }
  memory_profile @single_thread { model single_thread allow_atomics false allow_mmio false allow_volatile false thread_scope thread }
  fn @f() -> (i32) cc c effects { } inline normal {
    ^entry():
      %b = feature_test "sse2"
      %r = zext i1 i32 %b
      return %r
  }
}
```

Expected diagnostic: `V725@971`. The verifier reports V725 at the `feature_test`.
The target descriptor selects `feature_dispatch none`, so the target cannot
support runtime feature detection. The corrected descriptor selects
`feature_dispatch function`.

Corrected module:

```text
module @neg {
  features { "coda.v1.core", "coda.v1.feature_dispatch" }
  target { triple "x86_64-unknown-linux-gnu" endian little pointer_width 64 features { "sse2" } address_spaces { address_space 0 generic 64 little, address_space 1 stack 64 little, address_space 2 heap 64 little, address_space 3 global 64 little, address_space 4 function 64 little, address_space 5 constant 64 little, address_space 6 thread_local 64 little, address_space 7 device 64 little } calling_conventions { coda, c, sysv64 } stack_alignment 16 max_alignment 64 object_format elf64 reloc_model static code_model small freestanding false dynamic_linking none dynamic_loader none symbol_versioning elf unwind_model itanium gc_model tracing debug_model dwarf feature_dispatch function }
  memory_profile @single_thread { model single_thread allow_atomics false allow_mmio false allow_volatile false thread_scope thread }
  fn @f() -> (i32) cc c effects { } inline normal {
    ^entry():
      %b = feature_test "sse2"
      %r = zext i1 i32 %b
      return %r
  }
}
```

The corrected module verifies. `feature_test` is pure and has no trap.
