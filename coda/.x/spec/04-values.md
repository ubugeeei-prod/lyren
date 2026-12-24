# CFG, SSA, dominance, and block parameters

[← 03-types-04](03-types-04.md) · [Contents](README.md) · [04-values-02 →](04-values-02.md)

[Extension proposal](contracts.md#extension-proposal) · “Wire v1” here denotes the proposed format · Part 1 of 4

This chapter continues in the following files.

- [04 · 4. Dominance and reachability](04-values-02.md)
- [04 · 7. Terminators and exits](04-values-03.md)
- [04 · 11. Complete examples](04-values-04.md)

Status: normative Wire v1 control-flow and SSA specification. This file is part
of [IR](02-modules.md). The authoritative names, types, instructions, effects, trap
codes, targets, limits, and verifier error codes are in
[`36-registry.md`](36-registry.md). The text and binary grammar is in
[`17-wire.md`](17-wire.md); the type system and layout are in
[`03-types.md`](03-types.md). The instruction semantics are in the
instruction reference files of this directory and in
[memory and effects](09-memory.md).

Wire v1 uses typed SSA values, an explicit control-flow graph, typed block
parameters, and explicit terminal edges. There are no phi nodes. Every basic
block ends with exactly one terminator. Every value is defined once and is
used under the dominance rules of this file. All blocks are verified, including
blocks that are unreachable from the entry. A verifier rejection precedes
execution, optimization, and publication.

Some examples in this file show a fragment of a function body. A fragment is
valid when it can be placed in a function whose parameter list, result list,
effect set, and calling convention match the fragment. A fragment that uses a
value not defined in the fragment assumes that value is a function parameter of
the enclosing function. A complete example states the enclosing function.

## 1. Module, function, and body

### 1.1 Intuition

A module is the unit of verification. It declares one target descriptor, one
memory profile, and a set of types, sync declarations, globals, imports,
functions, and exports. Only a function has a body and a control-flow graph. A
global has a static origin and a constant initializer; an import has a signature
and no body; a type alias and a sync declaration have no executable body. A
function body is a list of basic blocks. The first block is the entry block.
Execution starts at the entry block with the function arguments.

### 1.2 Formal rules

A module contains exactly one target descriptor and exactly one memory profile.
It may contain type aliases, sync declarations, globals, imports, functions, and
exports. The module-level declaration order in the text form is features,
target, memory profile, type aliases, sync declarations, globals, imports,
functions, and exports. A module symbol is a function, global, type alias, sync
declaration, import, or memory profile. A module symbol is unique in the module
symbol namespace; a collision is rejected with V202. A duplicate function name
is rejected with V205; a duplicate global name with V206; a duplicate import
name with V207; a duplicate export name with V208; a duplicate type alias with
V204; a duplicate sync declaration with V217. An export name forms a separate
export namespace and may equal a module symbol name.

A function declaration has a name, an ordered parameter list, an ordered result
list, a calling convention, an effect set, an inline kind, an optional resource
contract, and a body. The body is one or more basic blocks. The first block is
the entry block. A function with no blocks is rejected with V400. The canonical
encoding has exactly one entry; a function with more than one entry is rejected
with V401. The entry block has no predecessors; an edge that targets the entry
block is rejected with V402. The entry block's parameter count, order, and types
must match the function's parameter list; a mismatch is rejected with V414.

If the function has at least one state effect, its first parameter must be
`state` and its last result must be `state`. If the function has no state
effect, it must have no `state` parameter and no `state` result. A violation is
rejected with V316. A function parameter or result that is `unit`, `never`, or
`multi` is rejected with V314. A function parameter or result that is `state` or
`cert` is allowed subject to the state convention and linearity rules.

A function result list is ordered. A function with result list `(i32, i32)`
returns two values. A function with result list `(i32, state)` returns an `i32`
and a `state`, with the state last. A function with an empty result list returns
no values. The `return` terminator supplies values that match the result list in
count, order, and type; a mismatch is rejected with V419.

### 1.3 Examples

A valid module with one function and one export:

```
module @demo {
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
      address_space 7 device 64 little
    }
    calling_conventions { coda, c, sysv64 }
    stack_alignment 16
    max_alignment 16
    object_format elf64
    reloc_model static
    code_model small
    freestanding false
  }
  memory_profile @single_thread {
    model single_thread
    allow_atomics false
    allow_mmio false
    allow_volatile false
    thread_scope thread
  }
  fn @main(%x: i32) -> (i32) cc c effects { } inline normal {
    ^entry(%x: i32):
      %r = const i32 42
      return %r
  }
  export @main
}
```

The module has one target, one memory profile, one function, and one export. The
function has one block, the entry block, and one terminator, `return`. The
exported function uses the external `c` convention; an export with `cc coda`
would be rejected with V705. The target descriptor declares the full address
space set of the `x86_64-unknown-linux-gnu` profile, the `coda`, `c`, and
`sysv64` calling conventions, and the baseline `sse2` feature.

An invalid function with no blocks:

```
fn @empty() -> () cc coda effects { } inline normal {
}
```

The function body has no block. It is rejected with V400.

An invalid function whose entry block does not match the function parameters:

```
fn @bad_params(%x: i32) -> (i32) cc coda effects { } inline normal {
  ^entry(%y: i64):
    %r = const i32 0
    return %r
}
```

The function parameter is `i32` and the entry block parameter is `i64`. The
entry block parameter list does not match the function parameter list. It is
rejected with V414.

An invalid function with a state effect but no state token:

```
fn @bad_state(%x: i32) -> (i32) cc coda effects { read } inline normal {
  ^entry(%x: i32):
    return %x
}
```

The function declares the state effect `read` but has no `state` parameter and
no `state` result. It is rejected with V316.

A valid function with a state token and multiple results:

```
fn @stateful(%s: state, %x: i32) -> (i32, i32, state) cc coda effects { read } inline normal {
  ^entry(%s: state, %x: i32):
    %one = const i32 1
    %r = add i32 %x, %one
    return %r, %x, %s
}
```

The state parameter is first and the state result is last. The function returns
three values. The `return` terminator supplies three values in the same order.
The declared effect set contains `read`, and the function has a state token. No
instruction in the body has a trap, so `trap` is not required.

## 2. Basic blocks and block parameters

### 2.1 Intuition

A basic block is a labeled sequence of instructions followed by one terminator.
A block has parameters, just as a function has parameters. The parameters are
SSA values defined at block entry. Every incoming edge supplies one argument per
block parameter. The arguments are evaluated simultaneously before any successor
parameter is assigned. Block parameters make control-flow joins explicit and
avoid the predecessor-order matching of phi nodes.

### 2.2 Formal rules

A basic block has a label, a parameter list, an instruction list, and a
terminator. The label is an identifier and is unique in the function; a
duplicate label is rejected with V405. A block parameter is a value label and a
type. A block parameter type must be a value type; `unit`, `never`, and `multi`
are rejected with V312 or V314. A block parameter may be `state` or `cert`. A
block parameter label is a local value definition; value labels are unique
within the function, and a duplicate value definition is rejected with V408. A
block parameter label and a block label are in separate namespaces.

A block has zero or more instructions and exactly one terminator. The terminator
is the last item. A block with no terminator is rejected with V403. A block with
more than one terminator is rejected with V404. The instruction list may be
empty. A block parameter is defined at block entry and dominates every
instruction in the block. The entry block's parameters are the function
parameters; the entry block has exactly the function's parameter count, order,
and types. A non-entry block's parameters are supplied by each incoming edge.
A block with no predecessors and a parameter list is allowed; the block is
unreachable, and its parameters have no runtime arguments.

An edge to a block must supply exactly as many arguments as the block has
parameters; a mismatch is rejected with V412. Each argument type must equal the
corresponding parameter type; a mismatch is rejected with V413. The arguments
are evaluated in the predecessor block and are uses of values available there.
The successor block's parameters are definitions, not uses in the predecessor.

### 2.3 Examples

A valid block with parameters:

```
^loop(%s: state, %i: i32, %acc: i32):
  %c = icmp ult i32 %i, %n
  br %c, ^body(%s, %i, %acc), ^done(%s, %acc)
```

The block `^loop` has three parameters: a `state`, an `i32` (written `i32`), and
an `i32`. The branch supplies three arguments to `^body` and two arguments to
`^done`. The arguments match the target parameter lists by position and type.

A block with a duplicate value label:

```
^entry(%x: i32):
  %x = const i32 0
  return %x
```

The block parameter `%x` and the instruction result `%x` are both definitions of
the same value label in the same function. This is a duplicate value
definition, rejected with V408.

A block with a duplicate label:

```
^entry(%x: i32):
  jmp ^next()
^next():
  return %x
^next():
  return %x
```

The function has two blocks with the label `^next`. The duplicate block label is
rejected with V405.

A block with a parameter type that is not a value type:

```
^entry(%u: unit):
  return
```

A block parameter may not be `unit`. The declaration is rejected with V312 or
V314.

## 3. SSA definitions and uses

### 3.1 Intuition

A definition creates a value. A use reads a value. The definitions of a function
are the function parameters (the entry block parameters), the block parameters
of non-entry blocks, and the instruction results. A definition is written once.
A use must be able to see a definition: either the definition precedes the use
in the same block, or the definition's block dominates the use's block. A value
defined in a block that does not dominate the use is not available. A
cross-block use in an entry-unreachable region requires an explicit block
parameter.

### 3.2 Formal rules

The definitions of a function are:

- the function parameters, which are the entry block parameters, in signature
  order;
- the block parameters of each non-entry block, in parameter order;
- the results of each instruction, in result order;
- the results of a multi-result instruction, in result order.

A function parameter is defined at function entry and dominates every reachable
block. A block parameter is defined at block entry and dominates the block and
every block dominated by it. An instruction result is defined at the instruction
and dominates the following instructions in the same block and the blocks
dominated by the block.

The uses of a value are:

- an operand of an instruction;
- an operand of a terminator;
- an argument of an edge;
- an argument of a call or call_indirect;
- an argument of a tailcall or tailcall_indirect;
- an argument of a return;
- the optional state operand of trap, unreachable, or diverge.

A definition alone is not a use. A block parameter that is never used and is
never passed to an edge is a definition without a use; the linearity rules may
reject it for `state` or `cert`, and the SSA rules alone do not require every
definition to be used.

The use rules are:

1. A use must refer to a definition. An operand that refers to no definition is
   rejected with V407.
2. A value label must be defined once in the function. A duplicate definition is
   rejected with V408.
3. A use in the same block must follow the definition. A use before the
   definition in the same block is rejected with V409.
4. A cross-block use in a reachable block is valid when the definition's block
   strictly dominates the use's block. A use that is not dominated is rejected
   with V410.
5. A cross-block use in an entry-unreachable block is valid only when the value
   is a block parameter of the using block. A cross-block use that lacks a block
   parameter is rejected with V411.
6. A block parameter of the using block is a definition at block entry and is
   available throughout the block.

The value labels are unique within the function. A value label may be an
identifier or a canonical decimal numeral. A block label is an identifier. A
value label and a block label are separate namespaces. A function parameter
label in the function signature is a readability aid; the entry block parameter
label is the SSA definition. The canonical text writer emits the entry block
label in the signature.

### 3.3 Examples

A valid same-block use:

```
^entry(%x: i32):
  %one = const i32 1
  %r = add i32 %x, %one
  return %r
```

`%one` is defined before `%r` uses it. `%x` is a block parameter of the entry
block and is available throughout the block. `%r` is defined before the return
uses it.

An invalid use before definition:

```
^entry(%x: i32):
  %r = add i32 %x, %later
  %later = const i32 1
  return %r
```

`%later` is used before its definition in the same block. The use is rejected
with V409.

An invalid undefined value:

```
^entry(%x: i32):
  %r = add i32 %x, %missing
  return %r
```

`%missing` has no definition. The use is rejected with V407.

An invalid duplicate definition:

```
^entry(%x: i32):
  %r = const i32 1
  %r = const i32 2
  return %r
```

`%r` is defined twice in the same function. The second definition is rejected
with V408.

A valid cross-block use:

```
^entry(%c: i1, %x: i32):
  %one = const i32 1
  br %c, ^left(), ^right()
^left():
  %l = add i32 %x, %one
  return %l
^right():
  %r = sub i32 %x, %one
  return %r
```

`%x` and `%one` are defined in `^entry`, which dominates `^left` and `^right`.
The uses in `^left` and `^right` are valid. `%l` and `%r` are distinct value
labels, and each is defined and used in its own block.

An invalid cross-block use:

```
^entry(%c: i1):
  br %c, ^left(), ^right()
^left():
  %lv = const i32 1
  jmp ^join()
^right():
  jmp ^join()
^join():
  return %lv
```

`%lv` is defined in `^left`. The block `^left` does not dominate `^join`, because
a path from `^entry` reaches `^join` through `^right` without passing through
`^left`. The use of `%lv` in `^join` is rejected with V410.

A valid cross-block use with a block parameter:

```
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
```

`^join` has one parameter `%jv` of type `i32`. The edge from `^left` supplies
`%lv` and the edge from `^right` supplies `%rv`. Both arguments have type `i32`.
The use of `%jv` in `^join` is valid because `%jv` is a block parameter of
`^join`. The values `%lv` and `%rv` are defined in their own blocks and are used
as edge arguments in those blocks.
