# CFG, SSA, dominance, and block parameters

Status: normative Wire v1 control-flow and SSA specification. This file is part
of `02-ir-v1`. The authoritative names, types, instructions, effects, trap
codes, targets, limits, and verifier error codes are in
[MASTER-LEDGER.md](../MASTER-LEDGER.md). The text and binary grammar is in
[wire-format.md](wire-format.md); the type system and layout are in
[type-system.md](type-system.md). The instruction semantics are in the
instruction reference files of this directory and in
`03-memory-and-effects`.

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

## 4. Dominance and reachability

### 4.1 Intuition

A block is reachable when there is a path from the entry block to it. A block
`A` dominates a block `B` when every path from the entry to `B` passes through
`A`. The entry block dominates every reachable block. Dominance answers the
question "is this definition visible at this use?" For a reachable use block, a
definition is visible when its block strictly dominates the use block, or when
the definition is in the same block and precedes the use. For an unreachable use
block, the verifier does not rely on dominance; the value must be a block
parameter of the use block or a local definition in that block.

### 4.2 Formal rules

The control-flow graph of a function has one node per basic block and one edge
from a block to each block named by its terminator. A `br` terminator has two
edges. A `jmp` terminator has one edge. A `switch` terminator has one default
edge and one edge per case. A `return`, `trap`, `unreachable`, `diverge`,
`tailcall`, or `tailcall_indirect` terminator has no successor block edge.

A block is reachable when there is a path from the entry block to the block
following the edges of the graph. The entry block is reachable. A block is
entry-unreachable when no such path exists. Reachability is computed from the
entry, not from the existence of any predecessor. A block with no predecessors
and not the entry is entry-unreachable. An edge from an entry-unreachable block
does not make its target reachable.

A block `A` dominates a block `B` when every path from the entry to `B` passes
through `A`. The entry block dominates every reachable block. Every block
dominates itself. `A` strictly dominates `B` when `A` dominates `B` and `A` is
not `B`. For a reachable use block `B`, a value defined in block `D` is visible
when `D` strictly dominates `B`, or when `D` is `B` and the definition precedes
the use in `B`. For an entry-unreachable use block `B`, a value is visible only
when it is a block parameter of `B` or is defined earlier in `B`. A cross-block
use in an entry-unreachable block is rejected with V411.

The entry block has no predecessors. An edge that targets the entry block is
rejected with V402. The entry block's parameters are the function parameters. A
function parameter is defined at entry and dominates every reachable block. A
use of a function parameter in an entry-unreachable block is a cross-block use
and is rejected with V411 unless the value is passed as a block parameter of the
using block.

The verifier checks every block, including entry-unreachable blocks. It checks
block labels, terminators, edge arity and types, value definitions, and uses in
all blocks. A block that is never executed at run time must still satisfy the
CFG and SSA rules.

### 4.3 Examples

A valid diamond:

```
fn @diamond(%c: i1, %x: i32) -> (i32) cc coda effects { } inline normal {
  ^entry(%c: i1, %x: i32):
    br %c, ^left(), ^right()
  ^left():
    %lv = const i32 1
    jmp ^join(%lv)
  ^right():
    %rv = const i32 2
    jmp ^join(%rv)
  ^join(%jv: i32):
    %sum = add i32 %jv, %x
    return %sum
}
```

The entry block dominates `^left`, `^right`, and `^join`. `%x` is defined at
entry and is visible in `^join`. `%jv` is a block parameter of `^join` and is
visible in `^join`. `%lv` and `%rv` are defined in their own blocks and are
supplied to `^join`. The function is valid.

A valid loop:

```
fn @loop(%s: state, %n: i32) -> (i32, state) cc coda effects { read } inline normal {
  ^entry(%s_entry: state, %n_entry: i32):
    %z = const i32 0
    jmp ^loop(%s_entry, %n_entry, %z)
  ^loop(%s_loop: state, %i: i32, %acc: i32):
    %c = icmp ult i32 %i, %n_entry
    br %c, ^body(%s_loop, %i, %acc), ^done(%s_loop, %acc)
  ^body(%s_body: state, %i_body: i32, %acc_body: i32):
    %one = const i32 1
    %i2 = add i32 %i_body, %one
    %acc2 = add i32 %acc_body, %i_body
    jmp ^loop(%s_body, %i2, %acc2)
  ^done(%s_done: state, %acc_done: i32):
    return %acc_done, %s_done
}
```

The entry block dominates `^loop`, `^body`, and `^done`. `^loop` dominates
`^body` and `^done`. The back edge from `^body` to `^loop` is a loop edge. The
function parameter `%n_entry` is used in `^loop`; the entry block dominates
`^loop`, so the use is valid. The block parameters `%s_loop`, `%i`, and `%acc`
are used in `^loop` and passed to `^body` and `^done`. The block parameters
`%s_body`, `%i_body`, and `%acc_body` are used in `^body`. The block parameters
`%s_done` and `%acc_done` are used in `^done`. All value labels are unique in
the function.

An invalid dominance use:

```
fn @bad_dom(%c: i1) -> (i32) cc coda effects { } inline normal {
  ^entry(%c: i1):
    br %c, ^left(), ^right()
  ^left():
    %lv = const i32 1
    jmp ^join()
  ^right():
    jmp ^join()
  ^join():
    return %lv
}
```

`%lv` is defined in `^left`, which does not dominate `^join`. The use is rejected
with V410.

An entry-unreachable block that uses a function parameter directly:

```
fn @dead_bad(%x: i32) -> (i32) cc coda effects { } inline normal {
  ^entry(%x: i32):
    return %x
  ^dead():
    %r = add i32 %x, 1
    return %r
}
```

`^dead` has no predecessors and is entry-unreachable. `%x` is a function
parameter defined at entry, which is a different block. The use of `%x` in
`^dead` is a cross-block use in an entry-unreachable region without a block
parameter. It is rejected with V411.

A valid entry-unreachable block with its own parameter:

```
fn @dead_ok(%x: i32) -> (i32) cc coda effects { } inline normal {
  ^entry(%x: i32):
    return %x
  ^dead(%d: i32):
    %r = add i32 %d, 1
    return %r
}
```

`^dead` has no predecessors and is entry-unreachable. It has a block parameter
`%d` of type `i32`. The use of `%d` in `^dead` is valid because `%d` is a block
parameter of the block. The block has no incoming edges, so `%d` has no runtime
argument; the block is never executed. The verifier accepts the block because
the SSA rule for an unreachable block is satisfied.

A reachable block that uses a value defined in an entry-unreachable block:

```
fn @use_dead(%c: i1) -> (i32) cc coda effects { } inline normal {
  ^entry(%c: i1):
    br %c, ^live(), ^other()
  ^live():
    return %dv
  ^other():
    %o = const i32 0
    return %o
  ^dead():
    %dv = const i32 1
    return %dv
}
```

`^dead` is entry-unreachable. `^live` is reachable. `%dv` is defined in `^dead`
and does not dominate `^live`. The use in `^live` is rejected with V410.

## 5. Edge arguments and simultaneous assignment

### 5.1 Intuition

An edge has the form `^label` followed by a parenthesized, comma-separated
argument list of zero or more SSA values. The arguments are available in the
predecessor block. The successor block's parameters receive the arguments by
position. All edge arguments are evaluated before any successor parameter is
assigned. A swap edge is therefore well defined: the right-hand sides are read
from the predecessor values, and the successor parameters receive those values
simultaneously. The rule applies to conditional edges, unconditional edges,
switch edges, and loop back edges.

### 5.2 Formal rules

An edge has a target block label and zero or more argument values. The target
must be a block of the same function; a missing target is rejected with V406.
The target must not be the entry block; an edge to the entry block is rejected
with V402. The number of arguments must equal the target block's parameter
count; a mismatch is rejected with V412. Each argument type must equal the
corresponding target parameter type; a mismatch is rejected with V413. The
argument values are uses in the predecessor block and must satisfy the SSA
rules there.

The edge arguments are evaluated simultaneously. No successor parameter is
visible while the arguments are being evaluated. A successor parameter is
assigned only after all arguments have been evaluated. The rule applies to a
loop back edge: the back-edge arguments are the values from before the branch,
not the values that the successor parameters receive. A block with parameters
`(%s: state, %x: i32, %y: i32)` and an edge `jmp ^loop(%s, %y, %x)` swaps `%x`
and `%y` in the successor. The swap is well defined because the arguments are
evaluated before the assignment.

A conditional branch evaluates its condition and executes exactly one edge. The
unselected edge's arguments are not evaluated at run time, but they are still
verified for arity and type. A switch evaluates its selector once, compares the
selector with the case literals, and executes exactly one edge. A state token
passed to both edges of a conditional branch is used once on each path; the two
uses are mutually exclusive. A state token missing on one edge is rejected with
V605 when the successor has a state parameter, or with V412 when the edge
arity is wrong.

### 5.3 Examples

A valid swap edge:

```
^loop(%s: state, %x: i32, %y: i32):
  %c = icmp ult i32 %x, 10
  br %c, ^body(%s, %y, %x), ^done(%s, %x, %y)
^body(%s_body: state, %x_body: i32, %y_body: i32):
  jmp ^loop(%s_body, %y_body, %x_body)
^done(%s_done: state, %x_done: i32, %y_done: i32):
  return %x_done, %y_done, %s_done
```

The branch `^body(%s, %y, %x)` swaps `%x` and `%y`. The back edge
`jmp ^loop(%s_body, %y_body, %x_body)` swaps them again. Both edges are valid
because the arguments are evaluated before the successor parameters are
assigned.

An invalid edge arity:

```
^entry(%x: i32):
  jmp ^target()
^target(%v: i32):
  return %v
```

`^target` has one parameter and the edge has zero arguments. The edge is
rejected with V412.

An invalid edge type:

```
^entry(%x: i64):
  jmp ^target(%x)
^target(%v: i32):
  return %v
```

`^target` has an `i32` parameter and the edge supplies an `i64`. The edge is
rejected with V413.

An invalid edge to the entry block:

```
^entry():
  %c = const i1 1
  br %c, ^entry(), ^done()
^done():
  %r = const i32 0
  return %r
```

The edge `^entry()` targets the entry block. The edge is rejected with V402.

A valid state transfer on a branch:

```
^dispatch(%s: state, %c: i1, %x: i32):
  br %c, ^left(%s, %x), ^right(%s, %x)
^left(%s_left: state, %x_left: i32):
  %r_left = add i32 %x_left, 1
  return %r_left, %s_left
^right(%s_right: state, %x_right: i32):
  %r_right = sub i32 %x_right, 1
  return %r_right, %s_right
```

The state `%s` is passed to both edges. At run time exactly one edge executes, so
the state is consumed once on each path. The value labels `%r_left` and
`%r_right` are distinct, and each is defined and used in its own block. The
branch is valid.

A state token missing on one edge:

```
^dispatch(%s: state, %c: i1):
  br %c, ^left(%s), ^right()
^left(%s_left: state):
  %l = const i32 1
  return %l, %s_left
^right():
  %r = const i32 0
  return %r
```

`^right` has no state parameter, so the edge `^right()` has the correct arity for
`^right`. The function has a state token. The path through `^right` reaches the
return without consuming the state. The verifier reports V605 for the missing
state on that path. The function result list must include a `state` result; the
return in `^right` does not supply it, which is also V419.

## 6. Block parameters compared with phi nodes

### 6.1 Intuition

A phi node is an instruction inside a block that chooses one operand for each
predecessor. A block parameter is a parameter of the block; the choice is made
by the incoming edge. Coda uses block parameters, not phi nodes. The edge
argument list is the explicit transfer. The verifier checks the edge argument
count and types against the successor parameters. There is no predecessor-order
list to match and no phi instruction to optimize away.

### 6.2 Formal rules

A block parameter is part of the block header. It is defined at block entry and
dominates the block. It is not an instruction and has no opcode. It has a name
and a type. Every incoming edge supplies one argument per parameter. The
arguments are evaluated simultaneously before the parameters are assigned.

A phi node would be an instruction with one result and one operand per
predecessor. The operand selected by the predecessor would determine the result.
Coda has no phi opcode. A phi-like effect is expressed by a block parameter and
the arguments on the incoming edges. The verifier checks the edge arity and type
against the successor parameters. A block with multiple predecessors has one
parameter list and one argument list per incoming edge. A block with one
predecessor has one edge. A block with no predecessors and parameters is
unreachable; its parameters have no incoming arguments.

The block-parameter form has the following consequences:

1. The transfer is explicit in the predecessor's terminator. The verifier can
   check each edge independently.
2. The arguments are evaluated simultaneously. A swap or a rotation is well
   defined without a temporary.
3. A block parameter is a definition at block entry. It dominates the block and
   every block dominated by the block.
4. A loop back edge is an ordinary edge. The back-edge arguments are values from
   the predecessor block.
5. The entry block's parameters are the function parameters. There is no phi
   node for the function entry.
6. Removing or reordering a block parameter requires updating every incoming
   edge. The verifier rechecks the arity and types after the rewrite.
7. The binary encoding stores the block parameter list in the block record. The
   text encoding stores it in the block header.

### 6.3 Examples

A block parameter receiving different values on two edges:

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

The equivalent phi form would put a phi instruction in `^join` with two operands,
one for `^left` and one for `^right`. Coda writes the two operands as edge
arguments instead. The verifier checks each edge against the single parameter
`%jv`.

A block parameter receiving a swapped pair on a loop edge:

```
^loop(%s: state, %x: i32, %y: i32):
  %c = icmp ult i32 %x, 10
  br %c, ^body(%s, %y, %x), ^done(%s, %x, %y)
^body(%s_body: state, %x_body: i32, %y_body: i32):
  jmp ^loop(%s_body, %y_body, %x_body)
^done(%s_done: state, %x_done: i32, %y_done: i32):
  return %x_done, %y_done, %s_done
```

The edge arguments are simultaneous. A phi form would need to select the values
by predecessor and preserve the parallel move. Coda makes the parallel move the
edge semantics.

A block with no predecessors and a parameter:

```
^dead(%d: i32):
  %r = add i32 %d, 1
  return %r
```

The block has no incoming edge. The parameter `%d` has no runtime argument. The
block is entry-unreachable. The verifier accepts the block if the function has
an entry block and the block is otherwise well formed. A phi node in an
unreachable block would have no predecessor operands; Coda's block-parameter
form makes the absence of incoming edges explicit.

## 7. Terminators and exits

### 7.1 Intuition

Every basic block ends with exactly one terminator. A terminator transfers
control to successor blocks or ends the function. The complete terminator set is
`br`, `jmp`, `switch`, `return`, `trap`, `unreachable`, `diverge`, `tailcall`,
and `tailcall_indirect`. There is no separate exit block. A function may have
multiple exits. `return` returns values to the caller; `trap` and `unreachable`
terminate with a trap code; `diverge` does not return and does not trap;
`tailcall` and `tailcall_indirect` transfer to a callee and do not return to the
caller.

### 7.2 Formal rules

Every block ends with exactly one terminator. A block with no terminator is
rejected with V403. A block with more than one terminator is rejected with V404.
A terminator has no results. A terminator is the last item of the block. A
terminator opcode in the instruction list is a second terminator and is rejected
with V404.

`br %cond, ^then(args), ^else(args)` requires `%cond` to be `i1`; a non-`i1`
condition is rejected with V415. The terminator has two edges. The edges must
match their targets' parameter lists. The condition is a use in the predecessor.
Only the selected edge executes at run time.

`jmp ^target(args)` has one edge. The edge must match the target's parameter
list.

`switch iN %v, default ^d(args)` followed by zero or more `case C ^a(args)`
pairs requires `%v` to be an integer of type `iN`; a non-integer selector is
rejected with V416. The default
edge is required; a switch without a default edge is rejected with V418. Case
literals must fit `iN`; a case literal outside the type is rejected with V505.
Case literals must be unique; a duplicate case is rejected with V417. Each case
edge and the default edge must match their targets' parameter lists. The
selector is evaluated once. Case order is not significant for matching; the
canonical writer emits cases in ascending unsigned value order.

`return` supplies zero or more arguments, which are the function results in
order. The argument count
and types must match the function result list; a mismatch is rejected with V419.
If the function has state effects, the last argument must be the state token and
the last result is `state`. If the function has no state effects, no state
argument is present. A return consumes the state token if the function has one.
A return has no successors.

`trap T<code>[, state %s]` traps with the listed code. The code must be in T0
through T38; an unknown code is rejected with V318. The optional state operand
is present exactly when the function has a state token; a missing state operand
is rejected with V600 and an unexpected state operand with V601. A state operand
that is not typed `state` is rejected with V602. The trap occurs before any
mutation caused by the trapping instruction. A trap has no successors.

`unreachable[, state %s]` traps with T0. It has the same state-operand rules as
`trap`. It has no successors. `unreachable` is a checked trap, not an optimizer
assumption. A verified module that reaches it terminates with T0.

`diverge[, state %s]` does not return and does not trap. It has the same
state-operand rules as `trap`. It has no successors. Divergence is not a trap;
there is no T-code. A function that can diverge must declare `diverge`.

`tailcall @callee(args)` transfers control to the callee and does not return to
the caller. The callee must be a function or import; a wrong target is rejected
with V511. The argument count and types must match the callee's parameter list;
a mismatch is rejected with V512 or V513. The callee's result list must match
the caller's result list, and the state convention must match; a mismatch is
rejected with V514. The callee's effects must be covered by the caller's effects; a missing effect is rejected with V624. The tailcall has no
results after the terminator. If the caller has a state token, the callee must
have a state token and the state is the first argument. The callee's state
result is the caller's last result.

`tailcall_indirect %fn(args)` transfers control to the function reference
`%fn`. The function reference must have a function type; a wrong type is
rejected with V515. The signature must match the caller's result list and the
state convention; a mismatch is rejected with V514. The tailcall can trap T8 or
T13; the caller must declare `trap`. The tailcall has no results after the
terminator.

`call` and `call_indirect` are ordinary instructions, not terminators. They may
return multiple values and may be followed by more instructions in the same
block. A `call` or `call_indirect` contributes the callee's effects and control
effects to the caller's effect set. A `call_indirect` also contributes `trap`
because it can trap T8 or T13.

### 7.3 Examples

A valid conditional branch:

```
^entry(%c: i1, %x: i32):
  br %c, ^left(%x), ^right(%x)
^left(%x_left: i32):
  return %x_left
^right(%x_right: i32):
  return %x_right
```

The condition is `i1`. Both edges supply one `i32` argument. The successor blocks
have one `i32` parameter each. The function result is `i32`. The function is
valid.

An invalid branch condition:

```
^entry(%x: i32):
  br %x, ^a(), ^b()
^a():
  return %x
^b():
  return %x
```

`%x` is `i32`, not `i1`. The branch condition is rejected with V415.

An invalid switch with no default:

```
^entry(%tag: i32):
  switch i32 %tag, case 0 ^zero()
^zero():
  %z = const i32 10
  return %z
```

The switch has no default edge. It is rejected with V418.

An invalid switch with a duplicate case:

```
^entry(%tag: i32):
  switch i32 %tag, default ^d(), case 0 ^a(), case 0 ^b()
^d():
  %x = const i32 0
  return %x
^a():
  %y = const i32 1
  return %y
^b():
  %z = const i32 2
  return %z
```

The case value 0 appears twice. The switch is rejected with V417.

A valid return with multiple results:

```
^entry(%x: i32, %y: i32):
  return %x, %y
```

The function result list must be `(i32, i32)`. The return supplies two values in
order.

An invalid return:

```
^entry(%x: i32):
  return %x
```

If the function result list is `(i32, i32)`, the return has one value and is
rejected with V419. If the function result list is `(i32)`, the return is valid.

A valid trap:

```
fn @fail() -> () cc coda effects { trap } inline normal {
  ^entry():
    trap T1
}
```

The function has no state token, so the trap has no state operand. The function
declares `trap`. The trap code T1 is in the closed set.

An invalid trap with a state operand in a state-pure function:

```
fn @bad_fail(%x: i32) -> () cc coda effects { trap } inline normal {
  ^entry(%x: i32):
    trap T1, state %s
}
```

The function has no state effects, so it has no state token. The `state %s`
operand is unexpected and `%s` is undefined. The verifier reports V601 or V407.

A valid unreachable terminator:

```
fn @never() -> () cc coda effects { trap } inline normal {
  ^entry():
    unreachable
}
```

`unreachable` traps T0. The function declares `trap`. The terminator has no state
operand because the function has no state token.

A valid diverge terminator:

```
fn @spin() -> () cc coda effects { diverge } inline normal {
  ^entry():
    diverge
}
```

`diverge` does not trap. The function declares `diverge`.

A valid tailcall:

```
fn @even(%s: state, %n: i32) -> (i32, state) cc coda effects { read } inline normal {
  ^entry(%s_entry: state, %n_entry: i32):
    %z = const i32 0
    %c = icmp eq i32 %n_entry, %z
    br %c, ^yes(%s_entry), ^no(%s_entry)
  ^yes(%s_yes: state):
    %r = const i32 1
    return %r, %s_yes
  ^no(%s_no: state):
    %one = const i32 1
    %m = sub i32 %n_entry, %one
    tailcall @odd(%s_no, %m)
}
fn @odd(%s: state, %n: i32) -> (i32, state) cc coda effects { read } inline normal {
  ^entry(%s_entry: state, %n_entry: i32):
    %z = const i32 0
    %c = icmp eq i32 %n_entry, %z
    br %c, ^yes(%s_entry), ^no(%s_entry)
  ^yes(%s_yes: state):
    %r = const i32 0
    return %r, %s_yes
  ^no(%s_no: state):
    %one = const i32 1
    %m = sub i32 %n_entry, %one
    tailcall @even(%s_no, %m)
}
```

The two functions have the same signature `(state, i32) -> (i32, state)` and the
same effect set `{ read }`. Each tailcall supplies the state as the first
argument and the decremented value as the second. The callee's result list
matches the caller's result list. The tailcall has no results after the
terminator.

An invalid tailcall:

```
fn @bad_tail(%x: i32) -> (i32) cc coda effects { } inline normal {
  ^entry(%x: i32):
    tailcall @helper(%x)
}
fn @helper(%x: i32) -> (i64) cc coda effects { } inline normal {
  ^entry(%x: i32):
    %r = const i64 0
    return %r
}
```

The caller result list is `(i32)` and the callee result list is `(i64)`. The
tailcall is rejected with V514.

A valid call with multiple results:

```
fn @pair(%a: i32, %b: i32) -> (i32, i32) cc coda effects { } inline normal {
  ^entry(%a: i32, %b: i32):
    return %a, %b
}
fn @caller(%x: i32, %y: i32) -> (i32) cc coda effects { } inline normal {
  ^entry(%x: i32, %y: i32):
    %p, %q = call @pair(%x, %y)
    %sum = add i32 %p, %q
    return %sum
}
```

The call produces two results in result order. `%p` and `%q` are distinct value
labels in `@caller`. The call is an ordinary instruction and is followed by an
addition and a return.

An invalid call arity:

```
fn @caller(%x: i32) -> (i32) cc coda effects { } inline normal {
  ^entry(%x: i32):
    %r = call @helper(%x, %x)
    return %r
}
fn @helper(%a: i32) -> (i32) cc coda effects { } inline normal {
  ^entry(%a: i32):
    return %a
}
```

The call supplies two arguments and `@helper` takes one. The call is rejected
with V512.

## 8. Unreachable blocks

### 8.1 Intuition

A block is entry-unreachable when no path from the entry reaches it. The
verifier still checks the block. A block that is never executed can still contain
a bad edge, a bad terminator, a duplicate label, or an invalid use. The verifier
does not assume that an unreachable block is dead code that may be ignored. The
SSA rule for an unreachable block is stricter than the reachable rule: a
cross-block use must be a block parameter of the using block. Dominance from an
unreachable region is not accepted.

### 8.2 Formal rules

A block is entry-unreachable when no path from the entry block reaches it. The
verifier computes reachability from the entry using the terminator edges. The
verifier checks all blocks, including entry-unreachable blocks, for:

- block label uniqueness (V405);
- exactly one terminator (V403, V404);
- valid terminator operands and target labels (V406, V415 through V419);
- edge arity and types (V412, V413);
- value definitions and uses (V407, V408, V409);
- cross-block uses in an entry-unreachable region (V411);
- state linearity (V603, V604, V605).

For a use in an entry-unreachable block, a value is visible when it is a block
parameter of the block or is defined earlier in the same block. A value defined
in a different block, including the entry block, is a cross-block use and is
rejected with V411 unless it is passed as a block parameter of the using block.
A value defined in an entry-unreachable block and used in a reachable block is
rejected with V410, because the definition block does not dominate the use
block.

A block with no predecessors and not the entry is entry-unreachable. Such a
block may have parameters; the parameters have no incoming arguments. The
verifier accepts the block if its terminators, labels, and local uses are valid.
The block's parameters are not supplied at run time because the block is never
executed.

### 8.3 Examples

A valid unreachable block with a local value:

```
fn @dead_ok(%x: i32) -> (i32) cc coda effects { } inline normal {
  ^entry(%x: i32):
    return %x
  ^dead():
    %dv = const i32 1
    return %dv
}
```

`^dead` has no predecessors. `%dv` is defined and used in `^dead`. The block is
unreachable, but it is well formed. The function is valid.

A valid unreachable block with a block parameter:

```
fn @dead_param(%x: i32) -> (i32) cc coda effects { } inline normal {
  ^entry(%x: i32):
    return %x
  ^dead(%d: i32):
    %dv = add i32 %d, 1
    return %dv
}
```

`^dead` has a parameter `%d` and no incoming edges. The use of `%d` is valid
because it is a block parameter of `^dead`. The block is unreachable and never
executes.

An invalid unreachable block that uses a function parameter directly:

```
fn @dead_bad(%x: i32) -> (i32) cc coda effects { } inline normal {
  ^entry(%x: i32):
    return %x
  ^dead():
    %dv = add i32 %x, 1
    return %dv
}
```

`%x` is defined at entry, which is a different block. The use in `^dead` is a
cross-block use in an entry-unreachable region without a block parameter. It is
rejected with V411.

An invalid unreachable block that uses a value from another unreachable block:

```
fn @dead_two(%x: i32) -> (i32) cc coda effects { } inline normal {
  ^entry(%x: i32):
    return %x
  ^a():
    %av = const i32 1
    jmp ^b()
  ^b():
    return %av
}
```

`^a` and `^b` are entry-unreachable. `%av` is defined in `^a` and used in `^b`.
The use is a cross-block use in an entry-unreachable region without a block
parameter. It is rejected with V411.

An invalid unreachable block with a bad terminator:

```
fn @dead_bad_term(%x: i32) -> (i32) cc coda effects { } inline normal {
  ^entry(%x: i32):
    return %x
  ^dead():
    %dv = const i32 1
    jmp ^missing()
}
```

`^dead` ends with a jump to a missing block. The target is rejected with V406.

## 9. Multiple results and state

### 9.1 Intuition

A function result list is ordered. Multiple results are not a first-class
aggregate. A call to a function with multiple results produces one SSA value per
result. A stateful function has a state parameter first and a state result last.
The state result is part of the result list. A call consumes the state argument
and produces the state result. A return supplies the state result as the last
argument. A tailcall passes the state as the first argument and returns the
callee's state result as the caller's last result.

### 9.2 Formal rules

A function result list is ordered. A function with result list `(T1, T2)` returns
two values of types `T1` and `T2`. A call to the function produces two SSA
values in result order. A call to a function with an empty result list produces
no values. A `return` supplies one value per result in order. A `tailcall` or
`tailcall_indirect` does not produce a result list after the terminator; the
callee's result list must match the caller's result list.

A function with at least one state effect has exactly one `state` parameter,
which is the first parameter, and exactly one `state` result, which is the last
result. A call to the function consumes a state argument as its first argument
and produces a state result as its last result. A `return` supplies the state as
its last argument. A `tailcall` supplies the state as its first argument; the
callee's state result is the caller's last result. A `trap`, `unreachable`, or
`diverge` consumes the state if the function has a state token.

A function with no state effect has no `state` parameter and no `state` result.
A call to it has no state argument and no state result. A function with `cert`
parameters or results is linear; `cert` is not a state effect. The linearity
rules apply to `cert` independently of the state convention.

`multi` is the internal name of a result list. It is not a type. A `multi` type
in a parameter, a result of a nested type, a struct field, an enum payload, an
array element, or a global is rejected with V311 or V314.

The function's declared effect set must contain every effect contributed by
every instruction and every call in its body. An instruction with a non-empty
Traps column contributes the `trap` control effect in addition to its state
effects; a function containing `load` declares `read` and `trap`. The `diverge`
effect is contributed only by the `diverge` terminator or by a callee whose
effect set contains `diverge`. A missing effect or an effect set that does not cover an instruction or call is rejected with V624.

### 9.3 Examples

A function with two results:

```
fn @pair(%a: i32, %b: i32) -> (i32, i32) cc coda effects { } inline normal {
  ^entry(%a: i32, %b: i32):
    return %a, %b
}
```

A call to it:

```
^entry(%x: i32, %y: i32):
  %p, %q = call @pair(%x, %y)
  return %p
```

The call produces `%p` and `%q` in result order. The return supplies one value,
so the caller's result list must be `(i32)`.

A stateful function with multiple results:

```
fn @load_pair(%s: state, %p: ptr<2>) -> (i32, i32, state) cc coda effects { read, trap } inline normal {
  ^entry(%s: state, %p: ptr<2>):
    %v1, %s1 = load i32, %p, align 4, state %s
    %four = const i64 4
    %q = ptr_add ptr<2> %p, %four
    %v2, %s2 = load i32, %q, align 4, state %s1
    return %v1, %v2, %s2
}
```

The function has a state parameter first and a state result last. The two loads
consume `%s` and `%s1` and produce `%s1` and `%s2`. The return supplies the two
`i32` results and the state result in order. The function declares `read` and
`trap` because `load` reads memory and can trap, and `ptr_add` can trap.

An invalid function with a state effect and no state result:

```
fn @bad_state(%s: state, %x: i32) -> (i32) cc coda effects { read } inline normal {
  ^entry(%s: state, %x: i32):
    return %x
}
```

The function has a state parameter but no state result. The signature is
rejected with V316. The return also lacks the state result and would be V419 or
V605.

An invalid function with a `state` result that is not last:

```
fn @bad_state2(%s: state) -> (state, i32) cc coda effects { read } inline normal {
  ^entry(%s: state):
    %r = const i32 0
    return %s, %r
}
```

The state result is first, not last. The signature is rejected with V316.

## 10. Verifier error codes V400 through V419

The V4xx namespace covers CFG, SSA, and dominance. The complete table is in
[MASTER-LEDGER.md](../MASTER-LEDGER.md). The following table lists every V4xx
code, its condition, and an example.

| Code | Name | Condition | Example |
| --- | --- | --- | --- |
| V400 | `missing_entry_block` | function has no blocks | a function body with no block |
| V401 | `multiple_entry_blocks` | function has more than one entry | an encoding with two entry markers |
| V402 | `entry_has_predecessors` | an edge targets the entry block | `br %c, ^entry(), ^done()` |
| V403 | `block_missing_terminator` | block has no terminator | a block ending after `const` |
| V404 | `block_multiple_terminators` | block has more than one terminator | `return` followed by `return` |
| V405 | `duplicate_block_label` | block label is duplicated | two blocks labeled `^next` |
| V406 | `undefined_block_label` | branch target is not a block | `jmp ^missing()` |
| V407 | `undefined_value` | operand refers to no definition | `%r = add i32 %x, %missing` |
| V408 | `duplicate_value_definition` | local value is defined twice | `%r = const i32 1` and `%r = const i32 2` |
| V409 | `use_before_definition` | use does not follow its definition | `%r = add i32 %x, %later` before `%later` |
| V410 | `dominance_violation` | use is not dominated by its definition | use of `%lv` in `^join` after `^left` |
| V411 | `unreachable_cross_block_use` | cross-block use in an entry-unreachable region lacks a block parameter | `^dead` using `%x` from `^entry` |
| V412 | `edge_arity_mismatch` | edge argument count differs from successor parameters | `jmp ^target()` for a one-parameter block |
| V413 | `edge_type_mismatch` | edge argument type differs from successor parameter type | `i64` argument for an `i32` parameter |
| V414 | `block_parameter_type_mismatch` | entry block parameters differ from function parameters | function parameter `i32`, entry parameter `i64` |
| V415 | `invalid_branch_condition` | branch condition is not `i1` | `br %x, ^a(), ^b()` with `%x: i32` |
| V416 | `invalid_switch_type` | switch value is not an integer | `switch f32 %x, default ^d()` |
| V417 | `duplicate_switch_case` | switch case value is duplicated | two cases with value 0 |
| V418 | `missing_switch_default` | switch has no default | `switch i32 %tag, case 0 ^zero()` |
| V419 | `return_signature_mismatch` | return values differ from function results | one value returned for two results |

V401 is a defensive check. The canonical text and binary encodings have exactly
one entry, the first block, and no entry flag. A canonical module cannot violate
V401. A reader that accepts an alternative encoding with an entry marker rejects
a second entry marker with V401.

V414 is the entry-block parameter check. The function parameter list is the
interface; the entry block parameter list is the SSA definition. The two lists
must match in count, order, and type. The labels may differ; the entry block
labels are the SSA value names.

## 11. Complete examples

### 11.1 A valid switch

```
fn @classify(%tag: i32) -> (i32) cc coda effects { } inline normal {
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
```

The switch has a default edge and two cases. The case values 0 and 1 are unique
and fit `i32`. The function has no effects. Every block ends with a terminator.
The value labels `%tag`, `%z`, `%o`, and `%q` are unique in the function.

### 11.2 A valid unreachable block with a terminator

```
fn @unreachable_example(%x: i32) -> (i32) cc coda effects { } inline normal {
  ^entry(%x: i32):
    return %x
  ^dead(%d: i32):
    %dv = add i32 %d, 1
    return %dv
}
```

The entry block returns `%x`. The `^dead` block is entry-unreachable and has a
block parameter `%d`. The use of `%d` is valid because it is a block parameter
of the block. The block ends with a return. The function is valid.

### 11.3 A valid function with a loop and state

```
fn @count(%s: state, %n: i32) -> (i32, state) cc coda effects { read } inline normal {
  ^entry(%s_entry: state, %n_entry: i32):
    %z = const i32 0
    jmp ^loop(%s_entry, %n_entry, %z)
  ^loop(%s_loop: state, %i: i32, %acc: i32):
    %c = icmp ult i32 %i, %n_entry
    br %c, ^body(%s_loop, %i, %acc), ^done(%s_loop, %acc)
  ^body(%s_body: state, %i_body: i32, %acc_body: i32):
    %one = const i32 1
    %i2 = add i32 %i_body, %one
    %acc2 = add i32 %acc_body, %i_body
    jmp ^loop(%s_body, %i2, %acc2)
  ^done(%s_done: state, %acc_done: i32):
    return %acc_done, %s_done
}
```

The function has a state parameter first and a state result last. The state token
is passed through every block parameter and every edge. The entry block
dominates `^loop`, `^body`, and `^done`. The loop header `^loop` dominates
`^body` and `^done`. The back edge from `^body` to `^loop` passes the state and
the updated values simultaneously. The function declares `read`; the state
token is present. The body has no trapping instruction, so `trap` is not
required. All value labels are unique in the function.

### 11.4 A valid tailcall pair

The pair `@even` and `@odd` in section 7.3 is valid. Each function has the same
signature and effect set. The tailcall passes the state as the first argument
and the decremented value as the second. The callee result list matches the
caller result list. The tailcall has no results after the terminator.

### 11.5 An invalid module with several independent errors

```
fn @bad(%s: state, %x: i32) -> (i32) cc coda effects { read } inline normal {
  ^entry(%s: state, %x: i32):
    %r = add i32 %x, %missing
    return %r
}
```

The function has a state parameter but no state result (V316). The use of
`%missing` is undefined (V407). The return lacks the state result (V419 or V605).
The verifier reports the first error in its validation order. This example is
used to show that multiple independent violations are possible; a conforming
module has none of them.

## 12. Cross-references

- The text and binary grammar is in [wire-format.md](wire-format.md).
- The type system and layout are in [type-system.md](type-system.md).
- The scalar, control, aggregate, and pointer instruction references are in
  `instructions-scalar.md`, `instructions-control.md`,
  `instructions-aggregate.md`, and `instructions-pointer.md`.
- The memory model, state token rules, and memory instructions are in
  `03-memory-and-effects/memory-model.md`,
  `03-memory-and-effects/state-tokens-and-linearity.md`, and
  `03-memory-and-effects/instructions-memory.md`.
- The verifier rule index and the operational semantics are in
  `04-verification/static-verifier.md` and
  `04-verification/operational-semantics.md`.
