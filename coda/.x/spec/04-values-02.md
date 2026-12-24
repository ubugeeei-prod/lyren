# CFG, SSA, dominance, and block parameters · 2

[← 04-values](04-values.md) · [Contents](README.md) · [04-values-03 →](04-values-03.md)

[Extension proposal](contracts.md#extension-proposal) · “Wire v1” here denotes the proposed format · Part 2 of 4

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
