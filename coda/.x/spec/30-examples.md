# Coda cookbook: basic v0 and v1 programs

[← 29-migration](29-migration.md) · [Contents](README.md) · [30-examples-02 →](30-examples-02.md)

[Extension proposal](contracts.md#extension-proposal) · “Wire v1” here denotes the proposed format · Part 1 of 4

This chapter continues in the following files.

- [30 · 5. Loops with block parameters](30-examples-02.md)
- [30 · 9. Traps and divergence](30-examples-03.md)
- [30 · 15. Target profiles for Mach-O, PE/COFF, board, and component](30-examples-04.md)

This file is part of the Coda Wire v1 cookbook. It shows complete examples of
arithmetic, recursion, branches, loops, multiple results, direct and indirect
calls, switches, and traps in the Wire v0 and Wire v1 formats. Every example
is a complete module or a complete v0 JSON input. Every rule used here is
fixed by [`36-registry.md`](36-registry.md), the Wire v1
files under [IR](02-modules.md), the memory and effect files under
[memory and effects](09-memory.md), and the verification files under [verification](13-execution.md).
The v0 examples use the frozen JSON format of
`28-wire-v0.md`.
The later sections add the complete-v1 examples for SIMD lanes, wide
integers, `f128`, `fin`, dynamic linking, runtime feature dispatch, the
Mach-O, PE/COFF, board, and component target profiles, niche layouts,
fast-math, and core debug records.

The text form used below is the canonical text form of
[`17-wire.md`](17-wire.md). The text reader accepts trivia
between tokens, and comments start with `//` and end at LF. The canonical
writer emits no comments and uses two spaces of indentation per nested block.
The examples use the canonical declaration order: features, target, memory
profile, type aliases, sync declarations, globals, imports, functions, and
exports.

## 1. How to read the results

A v1 verifier run has three outcomes:

- acceptance: no output on standard output or standard error, exit status 0;
- rejection: exactly one line `V<code>@<offset>` on standard error, exit
  status 1;
- internal failure: a diagnostic that does not start with `V`, exit status 2.

The offset is a zero-based byte offset into the exact input buffer. The
verifier stops at the first failure in the ten-stage check order of
[`14-verifier.md`](14-verifier.md). A rejection is
not a trap. A module that verifies can still trap at run time.

A v0 reader run has the same acceptance/rejection distinction, but it prints
`P<reason>@<offset>` for a rejection. The v0 namespace P1-P9 and the v1
namespace V-codes are never mixed. A v1 reader in v1 mode rejects a v0 JSON
module; a v0 reader rejects a v1 text or binary module. Migration from v0 to
v1 is an explicit operation that supplies a target descriptor and a memory
profile; it is not a reader upgrade.

The reference interpreter of
[`13-execution.md`](13-execution.md)
executes only an accepted module. It charges one work unit per instruction
or terminator, plus `1 + ceil(length / 8)` for `copy` and `fill`, and
`1 + ceil(size / 64)` for `alloc`. Entry setup costs zero. A trap is reported
as `Trap(code)` and retains the trace and memory changes that occurred before
the trapping instruction. A declared fuel or stack budget exhausted is the
run-contract trap T20 or T19 and is inconclusive for mathematical divergence;
a host stack exhaustion or engine limit is `Inconclusive(reason)`. A bounded
interpreter never reports `Diverge`.

The examples use `cc c` for exported functions. On `x86_64-unknown-linux-gnu`
the `c` convention resolves to `sysv64`; on a Wasm target it resolves to
`wasm`. The target descriptor declares the complete profile of the selected
target: for `x86_64-unknown-linux-gnu`, the baseline feature `sse2`, address
spaces 0, 1, 2, 3, 4, 5, 6, and 7, and calling conventions `coda`, `c`, and
`sysv64`. Functions have no linkage or visibility field. A function with
`cc coda` is module-internal; an exported function is external with default
visibility and uses an external calling convention such as `c`. Exporting a
`cc coda` function is rejected with V705. A pure function has no effects and
no state token; a state-pure function may trap, diverge, fail, or throw but
has no state token; a total function has none of `trap`, `diverge`, `fail`, or
`throw` in its effect set.
T19 and T20 are run-contract traps and are not function effect tokens.

## 2. Arithmetic in v0 and v1

### 2.1 Complete v0 module

The v0 module `double` takes one `i32`, adds it to itself, and returns the
result. The v0 JSON form is:

```json
{"version":0,"exports":["double"],"functions":[{"name":"double","args":1,"body":[["add",0,0]],"ret":1}]}
```

The function has one argument, value 0. Instruction 0 is `["add",0,0]` and
defines value `args + i = 1`. The `ret` field selects value 1. The v0 reader
accepts the module: `add` is in the closed v0 instruction set, both operands
are earlier values, the arity is 1, the export resolves to a declaration,
and the name satisfies `[a-z][a-z_0-9]{0,95}`. The v0 interpreter called with
argument 4 returns 8. The run uses one transition for `add` and one for the
end-of-block return, so the work count is 2.

### 2.2 Complete v1 module

The equivalent v1 module is:

```text
module @arith_v1 {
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
  fn @double(%x: i32) -> (i32) cc c effects { } inline normal {
    ^entry(%x: i32):
      %r = add i32 %x, %x
      return %r
  }
  export @double
}
```

The v1 module has one target descriptor, one memory profile, one type-free
function, and one export. The function has one block, the entry block, with
one parameter matching the function parameter. The block ends with exactly
one terminator, `return`. The value `%r` is defined once in the function and
used once by the return. The function has no state effect, no state token,
and no trap; the effect set is empty. The v1 verifier accepts the module:
the target is in the closed set, its descriptor has the complete x86_64
profile (`sse2`, address spaces 0, 1, 2, 3, 4, 5, 6, and 7, and calling conventions
`coda`, `c`, `sysv64`), the memory profile is `single_thread`, the
instruction is `add` on two `i32` values, and the export names a defined
function with `cc c`. The reference interpreter returns `Return((8))` for
argument 4 and charges 2 work units: one for `add` and one for `return`.

### 2.3 The v0/v1 contrast

The v0 function has one block, one `i32` result, earlier-operand numbering,
and no effect or trap column. The v1 function has typed SSA, an explicit
entry block and block parameter, a named SSA result, an explicit effect set,
and an explicit terminator. The v0 `ret` index becomes a v1 `return`
terminator. The v0 value number `args + i` becomes a named SSA value in the
migrated module; the migration in
`29-migration.md` maps each v0 instruction at index `i` to
the v1 value `%i`. The v0 function `double` has no call, so its migrated
effect set is empty. The v1 module here is written directly in v1; it is
not required to be a migrated v0 module.

A v0 reader that sees the v1 text begins with `module`, which is not a JSON
object, and fails with P1 at the first byte. A v1 reader that sees the v0
JSON begins with `{`, which is neither the v1 magic nor the v1 text header,
and rejects it with V100 for binary input or V103 for text input. Neither
reader silently converts the other format.

## 3. Recursion

### 3.1 The v1 factorial

The following function computes `n!` for a signed `i32` argument and returns
1 for `n <= 1`:

```text
module @recursion {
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
  fn @fact(%n: i32) -> (i32) cc c effects { } inline normal {
    ^entry(%n: i32):
      %one = const i32 1
      %le = icmp sle i32 %n, %one
      br %le, ^base(), ^rec(%n)
    ^base():
      return %one
    ^rec(%n_rec: i32):
      %m = sub i32 %n_rec, %one
      %f = call @fact(%m)
      %r = mul i32 %n_rec, %f
      return %r
  }
  export @fact
}
```

The entry block dominates `^base` and `^rec`. `%one` is defined in the entry
block and used in `^base` and `^rec`; both uses are dominated. `%n` is the
entry block parameter and is passed to `^rec` as an edge argument. `%n_rec`
is the block parameter of `^rec`; it is a new definition, not a use of `%n`.
The branch condition `%le` is `i1`. The edges have arity 0 for `^base` and 1
for `^rec`, matching their parameter lists. The recursive `call @fact(%m)`
uses the callee's signature and effects. The function declares no effects:
`const`, `icmp`, `br`, `sub`, `call`, `mul`, and `return` have no state
effect, no trap, and no divergence for the declared types. The call to a
function with empty effects contributes no control effect. The verifier
accepts the module.

For `n = 5`, the reference interpreter returns 120. It charges one unit for
each transition. The four recursive levels `5`, `4`, `3`, and `2` each execute
`const`, `icmp`, `br`, `sub`, `call`, `mul`, and `return` (7 units), and the
base case `1` executes `const`, `icmp`, `br`, and `return` (4 units). The
total is `4 * 7 + 4 = 32` work units. The function is pure and total: its
effect set is empty, it has no `trap` or `diverge` effect, and it terminates
for every `i32` input. A run contract can still stop its execution with T19
or T20; those run-contract traps are outside the function effect set.

### 3.2 Why v0 cannot express this function

Wire v0 has only `const`, `add`, `sub`, `mul`, and `call`; it has no branch
and no conditional. A v0 function that computes a factorial can only call
itself unconditionally. The complete v0 module

```json
{"version":0,"exports":["fact"],"functions":[{"name":"fact","args":1,"body":[["const",1],["sub",0,1],["call","fact",2]],"ret":3}]}
```

is accepted by the v0 reader: the recursive call has arity 1, the operand
indices are earlier values, and the name is valid. The v0 verifier does not
check termination. The v0 interpreter runs until its fuel or stack budget is
exhausted and reports an inconclusive result. v0 has no T-code; `Trap(T20)`
is the v1 reference interpreter's run-contract trap for fuel exhaustion, not
a v0 outcome. It cannot return a factorial because there is no base case and
no way to select a return value conditionally.

The v1 function above uses a branch and a recursive call with a base case.
The v1 verifier checks the CFG, the dominance of `%one`, the edge arity and
types, the call signature, and the effect set. It does not decide whether
the recursion terminates; the function's termination is a property of its
control flow and its input domain, not a verifier obligation.

## 4. Branches and block parameters

### 4.1 A diamond with a join

The `max` function returns the larger of two signed `i32` values. It uses a
conditional branch and two successor blocks with one parameter each:

```text
module @branch {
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
  fn @max(%a: i32, %b: i32) -> (i32) cc c effects { } inline normal {
    ^entry(%a: i32, %b: i32):
      %c = icmp sgt i32 %a, %b
      br %c, ^then(%a), ^else(%b)
    ^then(%x: i32):
      return %x
    ^else(%y: i32):
      return %y
  }
  export @max
}
```

The verifier accepts the module. The entry block dominates both successors.
`%a` and `%b` are passed as edge arguments; the successors receive them as
block parameters `%x` and `%y`. The value names are unique across the whole
function: `%a`, `%b`, `%c`, `%x`, and `%y` each appear as a definition once.
The branch condition is `i1`. Each edge has one argument and each successor
has one `i32` parameter. The function is pure and total. For `max(3, 7)`, the
reference interpreter evaluates `%c` to 0, takes `^else`, and returns 7; the
work count is 3 (`icmp`, `br`, `return`).

### 4.2 An invalid join without a block parameter

The following complete module is rejected because `^join` uses `%lv`, which
is defined in `^left` and does not dominate `^join`:

```text
module @bad_join {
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
  fn @bad_join(%c: i1) -> (i32) cc c effects { } inline normal {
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
  export @bad_join
}
```

The verifier reports V410 (`dominance_violation`) at the use of `%lv` in
`^join`. The definition is in `^left`; a path from the entry reaches `^join`
through `^right` without passing through `^left`, so `^left` does not dominate
`^join`. The correct form adds a block parameter to `^join` and passes `%lv`
and `%rv` on the two edges:

```text
module @join_module {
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
  fn @join(%c: i1) -> (i32) cc c effects { } inline normal {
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
  export @join
}
```

The corrected module verifies. `^join` has one `i32` parameter; both edges
supply one `i32` argument. The value `%jv` is a block parameter of `^join`
and is available throughout the block. The edge arguments are evaluated
simultaneously before the successor parameter is assigned.
