# CFG, SSA, dominance, and block parameters · 3

[← 04-values-02](04-values-02.md) · [Contents](README.md) · [04-values-04 →](04-values-04.md)

[Extension proposal](contracts.md#extension-proposal) · “Wire v1” here denotes the proposed format · Part 3 of 4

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
[`36-registry.md`](36-registry.md). The following table lists every V4xx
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
