# Coda cookbook: basic v0 and v1 programs

This file is part of the Coda Wire v1 cookbook. It shows complete examples of
arithmetic, recursion, branches, loops, multiple results, direct and indirect
calls, switches, and traps in the Wire v0 and Wire v1 formats. Every example
is a complete module or a complete v0 JSON input. Every rule used here is
fixed by [MASTER-LEDGER.md](../MASTER-LEDGER.md), the Wire v1
files under `02-ir-v1`, the memory and effect files under
`03-memory-and-effects`, and the verification files under `04-verification`.
The v0 examples use the frozen JSON format of
`01-wire-v0/normative-v0.md`.
The later sections add the complete-v1 examples for SIMD lanes, wide
integers, `f128`, `fin`, dynamic linking, runtime feature dispatch, the
Mach-O, PE/COFF, board, and component target profiles, niche layouts,
fast-math, and core debug records.

The text form used below is the canonical text form of
[wire-format.md](../02-ir-v1/wire-format.md). The text reader accepts trivia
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
[static-verifier.md](../04-verification/static-verifier.md). A rejection is
not a trap. A module that verifies can still trap at run time.

A v0 reader run has the same acceptance/rejection distinction, but it prints
`P<reason>@<offset>` for a rejection. The v0 namespace P1-P9 and the v1
namespace V-codes are never mixed. A v1 reader in v1 mode rejects a v0 JSON
module; a v0 reader rejects a v1 text or binary module. Migration from v0 to
v1 is an explicit operation that supplies a target descriptor and a memory
profile; it is not a reader upgrade.

The reference interpreter of
[operational-semantics.md](../04-verification/operational-semantics.md)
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
`01-wire-v0/v0-to-v1-migration.md` maps each v0 instruction at index `i` to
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

## 5. Loops with block parameters

### 5.1 A pure loop

The `sum_to` function computes the sum of the integers from 1 through `n` for a nonnegative `i32`.
It uses a loop header with three block parameters: the bound, the counter,
and the accumulator.

```text
module @loop {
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
  fn @sum_to(%n: i32) -> (i32) cc c effects { } inline normal {
    ^entry(%n: i32):
      %zero = const i32 0
      jmp ^loop(%n, %zero)
    ^loop(%n_loop: i32, %i: i32, %acc: i32):
      %c = icmp sle i32 %n_loop, %i
      br %c, ^done(%acc), ^body(%n_loop, %i, %acc)
    ^body(%n_body: i32, %i_body: i32, %acc_body: i32):
      %one = const i32 1
      %i2 = add i32 %i_body, %one
      %acc2 = add i32 %acc_body, %i2
      jmp ^loop(%n_body, %i2, %acc2)
    ^done(%acc_done: i32):
      return %acc_done
  }
  export @sum_to
}
```

The verifier accepts the module. The entry block jumps to `^loop` with the
bound and the zero accumulator. The loop header compares the bound with the
counter and branches to `^done` or `^body`. The body increments the counter,
adds the new counter to the accumulator, and jumps back to `^loop` with the
updated values. The edge arguments are evaluated simultaneously: the back
edge reads `%n_body`, `%i2`, and `%acc2` before the successor parameters are
assigned. The function is pure and total. For `sum_to(5)`, the reference
interpreter returns 15.

The loop back edge is an ordinary edge. The entry block dominates `^loop`,
`^body`, and `^done`; `^loop` dominates `^body` and `^done`. The value names
are unique across the function. `%one` is defined in `^body` and used in
`^body`; it is not used in another block. The function has no state token, so
the loop carries only the three `i32` parameters.

### 5.2 A duplicate value name across blocks

The lead's canonical naming rule in MASTER-LEDGER section 2 is that local SSA
value names are function-wide unique across all blocks. The following
complete module is rejected because `%r` is defined in `^loop` and again in
`^body`:

```text
module @dup {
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
  fn @bad_dup(%n: i32) -> (i32) cc c effects { } inline normal {
    ^entry(%n: i32):
      %zero = const i32 0
      jmp ^loop(%n, %zero)
    ^loop(%n_loop: i32, %i: i32):
      %r = const i32 0
      %c = icmp sle i32 %n_loop, %i
      br %c, ^done(), ^body()
    ^body():
      %r = const i32 1
      jmp ^loop(%n_loop, %i)
    ^done():
      return %r
  }
  export @bad_dup
}
```

The verifier reports V408 (`duplicate_value_definition`) at the second `%r`
definition in `^body`. The value label `%r` is a definition in the function,
and a second definition is not allowed even in a different block. The correct
form renames the definition in `^body` or removes it if it is unused. If the
loop is intended to carry a value, the value must be a block parameter of
`^loop` and an argument on the back edge.

## 6. Multiple results

The `divmod` function returns a quotient and a remainder. The caller binds
two SSA values from one call and adds them.

```text
module @multi {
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
  fn @divmod(%a: i32, %b: i32) -> (i32, i32) cc c effects { trap } inline normal {
    ^entry(%a: i32, %b: i32):
      %q = sdiv i32 %a, %b
      %r = srem i32 %a, %b
      return %q, %r
  }
  fn @caller(%a: i32, %b: i32) -> (i32) cc c effects { trap } inline normal {
    ^entry(%a: i32, %b: i32):
      %q, %r = call @divmod(%a, %b)
      %sum = add i32 %q, %r
      return %sum
  }
  export @divmod
  export @caller
}
```

The function `@divmod` has two results in signature order. The `sdiv` and
`srem` instructions can trap T1 (divisor zero) and T2 (signed overflow), so
the function declares `trap`. The caller calls `@divmod`, binds `%q` and `%r`
in result order, and adds them. The call contributes the callee's `trap`
effect; the caller declares `trap`. The function `@caller` has one result.
The verifier accepts the module. For `caller(17, 5)`, the reference
interpreter returns 5 (`3 + 2`). For `caller(1, 0)`, it traps with T1 before
returning.

A complete module with a wrong caller that binds only one result is rejected:

```text
module @bad_multi {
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
  fn @divmod(%a: i32, %b: i32) -> (i32, i32) cc c effects { trap } inline normal {
    ^entry(%a: i32, %b: i32):
      %q = sdiv i32 %a, %b
      %r = srem i32 %a, %b
      return %q, %r
  }
  fn @bad_caller(%a: i32, %b: i32) -> (i32) cc c effects { trap } inline normal {
    ^entry(%a: i32, %b: i32):
      %q = call @divmod(%a, %b)
      return %q
  }
  export @bad_caller
}
```

The call produces two results but the result list has one value. The verifier
reports V503 (`invalid_result_type`) at the call, because the result-binding
check precedes the call-signature check. The correct form binds both results,
as in the module above.

## 7. Direct calls, function references, and indirect calls

### 7.1 A direct call and a function reference

The following module defines `add_one`, takes its address with `addr_of`,
and calls the function reference with `call_indirect`. The module requires
the `coda.v1.fnptr` feature.

```text
module @indirect {
  features { "coda.v1.core", "coda.v1.fnptr" }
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
  fn @add_one(%x: i32) -> (i32) cc c effects { } inline normal {
    ^entry(%x: i32):
      %one = const i32 1
      %r = add i32 %x, %one
      return %r
  }
  fn @dispatch(%x: i32) -> (i32) cc c effects { trap } inline normal {
    ^entry(%x: i32):
      %f = addr_of @add_one
      %r = call_indirect %f(%x)
      return %r
  }
  export @add_one
  export @dispatch
}
```

The `addr_of @add_one` instruction produces a value of type
`fn<cc c, effects { }, (i32) -> (i32)>`. The `call_indirect` consumes that
function reference and one `i32` argument. The instruction can trap T8
(invalid function pointer) and T13 (signature mismatch), so `@dispatch`
declares `trap`. The callee `@add_one` has no effects. The verifier checks
that the function reference type matches the call arguments and result and
accepts the module. For `dispatch(4)`, the reference interpreter calls
`add_one(4)`, returns 5, and charges 6 work units: `addr_of`, `call_indirect`,
the callee's `const` and `add`, the callee's `return`, and the caller's
`return` are each one transition.

### 7.2 An invalid indirect call

A complete module with a function reference of a different signature is
rejected at the indirect call:

```text
module @bad_indirect {
  features { "coda.v1.core", "coda.v1.fnptr" }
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
  fn @add_two(%x: i32, %y: i32) -> (i32) cc c effects { } inline normal {
    ^entry(%x: i32, %y: i32):
      %r = add i32 %x, %y
      return %r
  }
  fn @bad_dispatch(%x: i32) -> (i32) cc c effects { trap } inline normal {
    ^entry(%x: i32):
      %f = addr_of @add_two
      %r = call_indirect %f(%x)
      return %r
  }
  export @bad_dispatch
}
```

The function reference type is `fn<cc c, effects { }, (i32, i32) -> (i32)>`,
but the call supplies one argument. The verifier reports V515
(`invalid_indirect_call`) at the indirect call. The correct form uses
`@add_one` or supplies the second argument.

## 8. Switches

The `classify` function switches on an `i32` tag and returns a constant for
each case. The switch has a required default edge and unique case values.

```text
module @switch {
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
  fn @classify(%tag: i32) -> (i32) cc c effects { } inline normal {
    ^entry(%tag: i32):
      switch i32 %tag, default ^other(), case 0 ^zero(), case 1 ^one()
    ^zero():
      %z = const i32 10
      return %z
    ^one():
      %o = const i32 20
      return %o
    ^other():
      %q = const i32 30
      return %q
  }
  export @classify
}
```

The switch selector is `i32`, the case literals 0 and 1 fit the selector
type, the case values are unique, and the default edge is present. The
canonical writer emits the cases in ascending unsigned order; the example
writes default first and then cases, which the text reader accepts. The
verifier accepts the module. The reference interpreter returns 10 for 0, 20
for 1, and 30 for every other value.

A complete module with a switch without a default is rejected:

```text
module @bad_switch_module {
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
  fn @bad_switch(%tag: i32) -> (i32) cc c effects { } inline normal {
    ^entry(%tag: i32):
      switch i32 %tag, case 0 ^zero()
    ^zero():
      %z = const i32 10
      return %z
  }
  export @bad_switch
}
```

The verifier reports V418 (`missing_switch_default`) at the switch token. The
correct form adds a default edge. A duplicate case value is rejected with
V417 at the second case value; a non-integer selector is rejected with V416
at the selector.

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

## 15. Target profiles for Mach-O, PE/COFF, board, and component

The complete v1 target set includes Mach-O, PE/COFF, the Thumb board profile,
and the Wasm Component profile. Each module below has the complete descriptor
fields required by
[target-descriptor.md](../05-targets-and-abi/target-descriptor.md), including
the address-space set, alignment, object format, relocation model, dynamic
linking, unwinding, GC, debug, and feature-dispatch fields. Each module
declares the feature flags its constructs require.

The Mach-O profile uses `macho64`, the System V C ABI, Itanium unwinding,
traced GC metadata, and DWARF debug information:

```text
module @macho_target {
  features { "coda.v1.core" }
  target {
    triple "x86_64-apple-darwin"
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
    object_format macho64
    reloc_model static
    code_model small
    freestanding false
    dynamic_linking none
    dynamic_loader none
    symbol_versioning macho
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
  fn @identity(%x: i32) -> (i32) cc c effects { } inline normal {
    ^entry(%x: i32):
      return %x
  }
  export @identity
}
```

The PE/COFF profile uses `coff64`, the `win64` C ABI, SEH unwinding, and
CodeView debug information:

```text
module @pe_target {
  features { "coda.v1.core" }
  target {
    triple "x86_64-pc-windows-msvc"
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
    calling_conventions { coda, c, win64 }
    stack_alignment 16
    max_alignment 64
    object_format coff64
    reloc_model static
    code_model small
    freestanding false
    dynamic_linking none
    dynamic_loader none
    symbol_versioning pe
    unwind_model seh
    gc_model tracing
    debug_model codeview
    feature_dispatch function
  }
  memory_profile @single_thread {
    model single_thread
    allow_atomics false
    allow_mmio false
    allow_volatile false
    thread_scope thread
  }
  fn @identity(%x: i32) -> (i32) cc c effects { } inline normal {
    ^entry(%x: i32):
      return %x
  }
  export @identity
}
```

The board profile uses `elf32`, `aapcs32`, the board unwind model, the manual
GC model, and a board block with the flash and RAM memory map. The module
declares `coda.v1.board`, defines the startup symbol named by the board block,
and exports `coda_entry`. The startup function has the required `() -> ()`
physical signature; its state token is erased from the physical ABI:

```text
module @board_target {
  features { "coda.v1.core", "coda.v1.memory", "coda.v1.board" }
  target {
    triple "thumbv7m-unknown-none-eabi"
    endian little
    pointer_width 32
    features { "thumb2" }
    address_spaces {
      address_space 0 generic 32 little,
      address_space 1 stack 32 little,
      address_space 2 heap 32 little,
      address_space 3 global 32 little,
      address_space 4 function 32 little,
      address_space 5 constant 32 little,
      address_space 7 device 32 little
    }
    calling_conventions { coda, c, aapcs32 }
    stack_alignment 8
    max_alignment 8
    object_format elf32
    reloc_model static
    code_model small
    freestanding true
    dynamic_linking none
    dynamic_loader none
    symbol_versioning none
    unwind_model board
    gc_model manual
    debug_model dwarf
    feature_dispatch function
    board {
      flash_base 0x08000000
      flash_size 0x00100000
      ram_base 0x20000000
      ram_size 0x00020000
      stack_top 0x20020000
      vector_table 0x08000000
      startup coda_startup
      interrupts 16
      output raw_flash
    }
  }
  memory_profile @single_thread {
    model single_thread
    allow_atomics false
    allow_mmio false
    allow_volatile false
    thread_scope thread
  }
  fn @coda_startup(%s: state) -> (state) cc aapcs32 effects { external, trap } inline normal {
    ^entry(%s: state):
      return %s
  }
  fn @coda_entry() -> (i32) cc aapcs32 effects { } inline normal {
    ^entry():
      %z = const i32 0
      return %z
  }
  export @coda_entry
}
```

The Wasm Component profile uses `wasm`, `wasm_eh`, `wasm_name`, and the
component block that pins the WIT world, world version, world digest, and
Canonical ABI revision. The module declares `coda.v1.component` and uses a
component target without `coda_entry`; the WIT world defines the entry.

```text
module @component_target {
  features { "coda.v1.core", "coda.v1.component" }
  target {
    triple "wasm32-component"
    endian little
    pointer_width 32
    features { "exception-handling", "multi-value", "simd128", "threads" }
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
    symbol_versioning component
    unwind_model wasm_eh
    gc_model tracing
    debug_model wasm_name
    feature_dispatch function
    wasm_profile component
    component {
      world "lyren:example/process@1.0.0"
      world_version "1.0.0"
      world_digest "sha256:0123456789abcdef0123456789abcdef0123456789abcdef0123456789abcdef"
      canonical_abi "0.2.0"
    }
  }
  memory_profile @single_thread {
    model single_thread
    allow_atomics false
    allow_mmio false
    allow_volatile false
    thread_scope thread
  }
  fn @identity(%x: i32) -> (i32) cc coda effects { } inline normal {
    ^entry(%x: i32):
      return %x
  }
}
```

## 16. Niche layouts, fast-math, and core debug

The following module uses `coda.v1.niche`, `coda.v1.fastmath`, and
`coda.v1.debug`, together with `coda.v1.fin` and `coda.v1.wideint` for the
niche payload. The niche enum uses `fin<10>`, whose representation has
invalid bit patterns, as the payload type. The fast-math attribute is attached
to a floating-point addition. The core debug record names a function, a
block, a file, a line, and a column; it has no effect token, no instruction,
and no trap.

```text
module @niche_fastmath_debug {
  features { "coda.v1.core", "coda.v1.wideint", "coda.v1.fin", "coda.v1.niche", "coda.v1.fastmath", "coda.v1.debug" }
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
  fn @niche_roundtrip(%x: i32) -> (i32) cc c effects { trap } inline normal {
    ^entry(%x: i32):
      %u = trunc i32 uint<4> %x
      %f = range_from_int fin<10> %u
      %e = enum_make enum niche { @zero: unit, @value: fin<10> } @value, %f
      %tag = enum_tag enum niche { @zero: unit, @value: fin<10> } %e
      %v = enum_payload enum niche { @zero: unit, @value: fin<10> } %e, @value
      %o = range_to_int fin<10> %v
      %r = zext uint<4> i32 %o
      %sum = add i32 %r, %tag
      return %sum
  }
  fn @fast_sum(%a: f32, %b: f32) -> (f32) cc c effects { } inline normal {
    ^entry(%a: f32, %b: f32):
      %r = fadd f32 %a, %b fast { nnan }
      return %r
  }
  fn @debug_identity(%x: i32) -> (i32) cc c effects { } inline normal {
    ^entry(%x: i32):
      return %x
  }
  export @niche_roundtrip
  export @fast_sum
  export @debug_identity
  debug @debug_identity ^entry "example.coda" 12 5
}
```

The verifier accepts the module. `@niche_roundtrip` constructs a niche enum
value with `enum_make`, reads the tag with `enum_tag`, extracts the payload
with `enum_payload`, and converts the `fin<10>` payload back to `uint<4>` and
then to `i32`. `enum_tag` and `enum_payload` trap T12 on an invalid niche
representation or a wrong variant; `range_from_int` traps T38 outside
`[0, 10)`. The function declares `trap`. `@fast_sum` attaches
`fast { nnan }` to `fadd f32`; the attribute permits the named
relaxations for that instruction, and the function has no effects. A
fast-math attribute on an integer instruction is rejected with V504; a
malformed niche layout is V650; and a malformed core debug record is V644.
The debug record does not consume the state, does not change trap order, and
does not change the effect set.
