# Coda cookbook: basic v0 and v1 programs · 3

[← 30-examples-02](30-examples-02.md) · [Contents](README.md) · [30-examples-04 →](30-examples-04.md)

[Extension proposal](contracts.md#extension-proposal) · “Wire v1” here denotes the proposed format · Part 3 of 4

## 9. Traps and divergence

### 9.1 A complete trap module

The following module contains an explicit trap, a division that can trap at
run time, an `unreachable` terminator, and a `diverge` terminator:

```text
module @trap {
  features { "coda.v1.core" }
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
  fn @fail() -> () cc c effects { trap } inline normal {
    ^entry():
      trap T1
  }
  fn @safe_div(%a: i32, %b: i32) -> (i32) cc c effects { trap } inline normal {
    ^entry(%a: i32, %b: i32):
      %q = sdiv i32 %a, %b
      return %q
  }
  fn @never() -> () cc c effects { trap } inline normal {
    ^entry():
      unreachable
  }
  fn @spin() -> () cc c effects { diverge } inline normal {
    ^entry():
      diverge
  }
  export @fail
  export @safe_div
  export @never
  export @spin
}
```

The functions have no state effect, so they have no state token and their
terminators have no `state` operand. The trap code T1 is in the closed set
T0-T38. The functions declare the effects of their terminators. The verifier
accepts the module. The reference interpreter returns `Trap(T1)` for `@fail`.

### 9.2 A runtime trap from division

The `safe_div` function divides two `i32` values. The division instruction
can trap at run time even though the module verifies. It has no state token.
It declares `trap` because `sdiv` has trap codes T1 and T2.

The verifier accepts the module; it does not decide whether the divisor is
zero. For `safe_div(7, 2)` the interpreter returns 3. For `safe_div(1, 0)` it
returns `Trap(T1)` before producing a result. For
`safe_div(-2147483648, -1)` it returns `Trap(T2)`. A trap occurs before any
mutation caused by the trapping instruction; in this function the division
has no memory mutation.

### 9.3 `unreachable` and `diverge`

`unreachable` always traps T0 and declares `trap`; it is a checked trap, not
an optimizer assumption. `diverge` never returns and does not trap; the
function declares `diverge`. A bounded interpreter that reaches `diverge`
does not return; when a declared fuel budget is exhausted it reports the
run-contract trap `Trap(T20)`, and a run stopped by the interpreter's own
engine limit reports `Inconclusive(reason)`. The bounded outcome is
inconclusive for mathematical divergence, and the interpreter never reports
`Diverge`. The verifier accepts both functions: each has one block, one
terminator, no state token, and a declared effect set covering its
terminator.

## 10. The v0 and v1 comparison table

| Aspect | Wire v0 | Wire v1 |
| --- | --- | --- |
| Encoding | JSON, one module object | Canonical text or canonical binary; JSON is not a v1 encoding |
| Version | `version: 0` | Major 1, minor 0, required feature flags |
| Values | One `i32` result per function; value numbers `args + i` | Typed SSA values; multiple results are a signature-level list |
| Control flow | One block; no branch, loop, or trap instruction | Explicit CFG; block parameters; `br`, `jmp`, `switch`, `return`, `trap`, `unreachable`, `diverge`, tail calls |
| Calls | `["call", name, arguments]` with checked arity | `call` and `call_indirect` with typed signatures, effects, traps, and optional state |
| Effects | None | Closed effect set with state and control effects |
| Memory | None | Explicit state token, origins, permissions, initialized bytes, provenance |
| Diagnostics | P1-P9 with raw JSON byte offsets | V-codes with text or binary byte offsets |
| Limits | 819,200 input bytes, 10,000 functions, 10,000 instructions per function, 128 arguments | 64 MiB module, 65,536 functions, 1,000,000 instructions per function, 1,024 parameters and results |
| Verification | Closed JSON schema and earlier-operand checks | Full type, CFG, SSA, dominance, effect, state, memory, target, and limit checks |
| Execution | Frozen scalar semantics with fuel | Reference interpreter with fuel, traps, memory, state, atomics, and external trace |

The v0 and v1 namespaces are disjoint. A v0 rejection is never reported with
a V-code, and a v1 rejection is never reported with a P-code. A v1 reader
that exposes a v0 compatibility mode must tag the result as v0 and must use
the v0 reader, the v0 limits, and the P-code namespace for that input.

## 11. A verification checklist for basic v1 programs

1. The module has exactly one features declaration, one target descriptor,
   and one memory profile, in the canonical order.
2. Every identifier matches `[a-z][a-z_0-9]{0,95}` and is at most 96 bytes.
3. Every local SSA value name is unique across the whole function, not just
   within one block.
4. The first block is the entry block; it has no predecessors. Every block
   has exactly one terminator, and the terminator is the last item.
5. Every edge supplies exactly the number and types of arguments required by
   the successor block parameters. The entry block parameters match the
   function parameters in count, order, and type.
6. Every use is dominated by its definition, or is a block parameter of the
   using block. A use before its definition in the same block is V409; a
   cross-block use without dominance is V410.
7. Every instruction's opcode, operand count, operand types, result types,
   attributes, and literals are legal.
8. The function's declared effect set covers every instruction and call. A
   trapping instruction contributes `trap`; a `diverge` terminator or a call
   to a diverging function contributes `diverge`.
9. A function with a state effect has exactly one `state` parameter first
   and exactly one `state` result last. A state value is used exactly once
   on every continuing path.
10. A state-pure function has no state parameter or result. A pure function
    has no effects. A total function has neither `trap` nor `diverge`.

## 12. SIMD lane operations

The following module uses the `coda.v1.simd` feature. It builds two
`vector<i32, 4>` values with `v_splat`, adds them lane by lane, compares them
with `v_gt`, selects lanes with `v_select`, extracts lane 2 with
`v_lane_extract`, and reduces the selected vector with `v_reduce add`. The
target descriptor declares the baseline `sse2` feature, which covers 128-bit
vector operations on x86-64. The vector arithmetic is strict lane-by-lane
arithmetic; the module does not use the fast-math attribute.

```text
module @simd_lanes {
  features { "coda.v1.core", "coda.v1.memory", "coda.v1.simd" }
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
  fn @lane_math(%x: i32, %y: i32) -> (i32) cc c effects { } inline normal {
    ^entry(%x: i32, %y: i32):
      %vx = v_splat vector<i32, 4> %x
      %vy = v_splat vector<i32, 4> %y
      %sum = v_add vector<i32, 4> %vx, %vy
      %mask = v_gt vector<i32, 4> %sum, %vx
      %picked = v_select vector<i32, 4> %mask, %sum, %vx
      %lane = v_lane_extract vector<i32, 4> %picked, 2
      %total = v_reduce add i32 %picked
      %result = add i32 %lane, %total
      return %result
  }
  fn @lane_store(%s0: state, %p: ptr<2>, %x: i32) -> (i32, state) cc c effects { write, read, trap } inline normal {
    ^entry(%s0: state, %p: ptr<2>, %x: i32):
      %v = v_splat vector<i32, 4> %x
      %s1 = v_store vector<i32, 4>, %v, %p, state %s0
      %w, %s2 = v_load vector<i32, 4>, %p, state %s1
      %r = v_reduce add i32 %w
      return %r, %s2
  }
  export @lane_math
}
```

The verifier accepts the module. `@lane_math` is pure and total: all vector
value instructions and the integer `add` have empty effect sets, so the
function declares no effects and has no state token. For `lane_math(1, 2)`,
each lane of `%vx` is 1, each lane of `%vy` is 2, each lane of `%sum` is 3,
each lane of `%mask` is true, each lane of `%picked` is 3, lane 2 is 3, and
the reduction is 12; the function returns 15. `@lane_store` uses `v_store` and
`v_load` with a state token; the `v_store` contributes `write`, the `v_load`
contributes `read`, and the vector memory instructions contribute `trap` from
their T4, T5, T6, T7, T8, and T9 guards. The module declares `coda.v1.memory`
because `@lane_store` uses `ptr<2>` and a state token. A vector value with an
`i1` lane is rejected with V301; a vector with lane count 0 is rejected with
V645; a vector instruction that uses a required target feature absent from the
descriptor is V711 unless the function carries `requires` for that feature.

## 13. Wide integers, f128, and fin

The following module uses the `coda.v1.wideint`, `coda.v1.f128`, and
`coda.v1.fin` features. The exported functions have scalar signatures; the
wide, binary128, and range values remain internal and do not cross the
external ABI boundary. The module does not declare a binding record, so it
does not export a function whose signature uses those types.

```text
module @numeric_v1 {
  features { "coda.v1.core", "coda.v1.wideint", "coda.v1.f128", "coda.v1.fin" }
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
  fn @wide_double(%x: i32) -> (i32) cc c effects { } inline normal {
    ^entry(%x: i32):
      %w = trunc i32 int<24> %x
      %d = add int<24> %w, %w
      %r = sext int<24> i32 %d
      return %r
  }
  fn @f128_double(%x: i32) -> (i32) cc c effects { trap } inline normal {
    ^entry(%x: i32):
      %f = sitofp i32 f128 %x
      %d = fadd f128 %f, %f
      %r = fptosi f128 i32 %d
      return %r
  }
  fn @fin_inc(%x: i32) -> (i32) cc c effects { trap } inline normal {
    ^entry(%x: i32):
      %u = trunc i32 uint<4> %x
      %f = range_from_int fin<10> %u
      %one_u = const uint<4> 1
      %one = range_from_int fin<10> %one_u
      %r = add fin<10> %f, %one
      %o = range_to_int fin<10> %r
      %z = zext uint<4> i32 %o
      return %z
  }
  fn @range_clamp(%x: i32) -> (i32) cc c effects { trap } inline normal {
    ^entry(%x: i32):
      %r = range_from_int range<i32, 0, 9> %x
      %o = range_to_int range<i32, 0, 9> %r
      return %o
  }
  export @wide_double
  export @f128_double
  export @fin_inc
  export @range_clamp
}
```

The verifier accepts the module. `@wide_double` uses `int<24>`, whose layout
is `ceil(24 / 8) = 3` bytes and whose alignment is the largest power of two
dividing the size, capped at the target maximum. The `trunc` and `sext`
conversions are total, and the `add` wraps modulo `2^24`; the function is pure
and total. `@f128_double` uses `sitofp i32 f128`, `fadd f128`, and
`fptosi f128 i32`; the final conversion traps T13 when the value is NaN,
infinite, or outside the `i32` range, so the function declares `trap`.
`@fin_inc` converts through `uint<4>`, the base width of `fin<10>`;
`range_from_int` traps T38 outside `[0, 10)`, and the checked `add` traps T38
when the result leaves the range. `@range_clamp` shows the `range<i32, 0, 9>`
form with the same checked conversion. A `const` literal outside the range is
V505, an `int<N>` width outside 1 through 65535 is V508 or V646, and a
`fin<N>` bound of 0 is V505 or V648. An exported function whose signature
uses one of these types requires the target descriptor's ABI capability and a
binding record; otherwise it is rejected with V705.

## 14. Dynamic linking and runtime feature dispatch

The following module uses the `coda.v1.dynamic` and `coda.v1.feature_dispatch`
features. It declares a dynamic import, loads and resolves a symbol, and
returns through `dynamic_unload`. It also defines two feature variants and a
`dispatch` declaration that selects the first variant whose required target
feature is present at run time. The target descriptor uses the dynamic
relocation model, ELF dynamic linking, ELF symbol versioning, and per-function
feature dispatch.

```text
module @dynamic_dispatch {
  features { "coda.v1.core", "coda.v1.memory", "coda.v1.fnptr", "coda.v1.dynamic", "coda.v1.feature_dispatch" }
  target {
    triple "x86_64-unknown-linux-gnu"
    endian little
    pointer_width 64
    features { "avx2", "sse2" }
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
    reloc_model dynamic
    code_model small
    freestanding false
    dynamic_linking both
    dynamic_loader elf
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
  fn @avx2_kernel(%x: i32) -> (i32) cc coda effects { } requires { "avx2" } inline normal {
    ^entry(%x: i32):
      %one = const i32 1
      %r = add i32 %x, %one
      return %r
  }
  fn @portable_kernel(%x: i32) -> (i32) cc coda effects { } requires { "sse2" } inline normal {
    ^entry(%x: i32):
      %r = add i32 %x, %x
      return %r
  }
  fn @run_kernel(%x: i32) -> (i32) cc c effects { trap } inline normal {
    ^entry(%x: i32):
      %r = call @kernel(%x)
      return %r
  }
  fn @has_avx2() -> (i32) cc c effects { } inline normal {
    ^entry():
      %b = feature_test "avx2"
      %r = zext i1 i32 %b
      return %r
  }
  fn @resolve_puts(%s0: state) -> (i32, state) cc c effects { dynamic, external, trap } inline normal {
    ^entry(%s0: state):
      %h, %s1 = dynamic_load "libc.so.6", state %s0
      %p, %s2 = dynamic_resolve %h, "puts", state %s1
      %s3 = dynamic_unload %h, state %s2
      %z = const i32 0
      return %z, %s3
  }
  export @run_kernel
  export @has_avx2
  export @resolve_puts
  dynamic_import @puts : fn<cc c, effects { external }, (i32) -> (i32)> from "libc.so.6" as "puts"
  dispatch @kernel : fn<cc coda, effects { }, (i32) -> (i32)> {
    variant @avx2_kernel priority 0
    variant @portable_kernel priority 1
  }
}
```

The verifier accepts the module. `@avx2_kernel` and `@portable_kernel` have
the same function type as the dispatch declaration and each carries a
`requires` attribute. The dispatch selects the first variant whose required
feature set is satisfied by the runtime feature mask; a dispatch with no
matching variant traps T33. `@run_kernel` declares `trap` because the call to
the dispatch can trap T33. `@has_avx2` calls the pure `feature_test` and
widens its `i1` result to `i32`; it has no effects. `@resolve_puts` has the
state effects `dynamic` and `external`, the control effect `trap`, and the
state token; `dynamic_load`, `dynamic_resolve`, and `dynamic_unload` trap T32,
and `dynamic_load` can also trap T18. The dynamic import type requires
`coda.v1.fnptr`; the dispatch declaration also requires it. A dynamic import
with a `cc coda` type is V705, a target with `dynamic_linking none` that uses a
dynamic declaration is V722, and a dispatch variant without a `requires`
attribute is V643.
