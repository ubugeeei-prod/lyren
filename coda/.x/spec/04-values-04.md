# CFG, SSA, dominance, and block parameters · 4

[← 04-values-03](04-values-03.md) · [Contents](README.md) · [05-scalar →](05-scalar.md)

[Extension proposal](contracts.md#extension-proposal) · “Wire v1” here denotes the proposed format · Part 4 of 4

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

- The text and binary grammar is in [`17-wire.md`](17-wire.md).
- The type system and layout are in [`03-types.md`](03-types.md).
- The scalar, control, aggregate, and pointer instruction references are in
  `instructions-scalar.md`, `instructions-control.md`,
  `instructions-aggregate.md`, and `instructions-pointer.md`.
- The memory model, state token rules, and memory instructions are in
  `09-memory.md`,
  `11-state.md`, and
  `10-access.md`.
- The verifier rule index and the operational semantics are in
  `14-verifier.md` and
  `13-execution.md`.
