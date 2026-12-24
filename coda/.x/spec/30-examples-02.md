# Coda cookbook: basic v0 and v1 programs · 2

[← 30-examples](30-examples.md) · [Contents](README.md) · [30-examples-03 →](30-examples-03.md)

[Extension proposal](contracts.md#extension-proposal) · “Wire v1” here denotes the proposed format · Part 2 of 4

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
