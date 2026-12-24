# State tokens and linearity · 3

[← 11-state-02](11-state-02.md) · [Contents](README.md) · [12-effects →](12-effects.md)

[Extension proposal](contracts.md#extension-proposal) · “Wire v1” here denotes the proposed format · Part 3 of 3

## 10. Examples

### 10.1 Correct linear chain

```
fn @chain(%s0: state) -> (i32, state) cc coda effects { alloc, write, read, free, trap } {
  ^entry(%s0: state):
    %p, %s1 = alloc ptr<2>, 4, align 4, kind heap, state %s0
    %v = const i32 7
    %s2 = store i32, %v, %p, align 4, state %s1
    %x, %s3 = load i32, %p, align 4, state %s2
    %s4 = free %p, state %s3
    return %x, %s4
}
```

Each state value is used exactly once. The state parameter is first and
the state result is last. The function declares every effect of its body.

### 10.2 Correct branch with exclusive transfer

```
fn @branch(%s0: state, %c: i1, %p: ptr<2>) -> (i32, state) cc coda effects { read, trap } {
  ^entry(%s0: state, %c: i1, %p: ptr<2>):
    br %c, ^then(%s0), ^else(%s0)
  ^then(%s_then: state):
    %x, %s1 = load i32, %p, align 4, state %s_then
    return %x, %s1
  ^else(%s_else: state):
    trap T22, state %s_else
}
```

The same state is passed to both edges. The verifier treats the two edge
uses as mutually exclusive. Only the selected edge executes at run time.
The `else` edge consumes the state with a trap.

### 10.3 Correct join with permission intersection

```
fn @join(%s0: state, %c: i1, %p: ptr<2>) -> (i32, state) cc coda effects { read, trap } {
  ^entry(%s0: state, %c: i1, %p: ptr<2>):
    br %c, ^left(%s0), ^right(%s0)
  ^left(%s_left: state):
    %x, %s1 = load i32, %p, align 4, state %s_left
    jmp ^join(%x, %s1)
  ^right(%s_right: state):
    %y, %s2 = load i32, %p, align 4, state %s_right
    jmp ^join(%y, %s2)
  ^join(%v: i32, %sj: state):
    %z = add i32 %v, 1
    return %z, %sj
}
```

The origin of `%p` is live on both edges and both edges hold `read`
authority. The join's authority for `%p` is the intersection, which
contains `read`. The join is valid. If one edge held `read` and the other
held no authority, the join would hold no authority.

### 10.3b Incorrect join that assumes one path's authority

```
fn @bad_join(%s0: state, %c: i1, %p: ptr<2>) -> (i32, state) cc coda effects { read, free, trap } {
  ^entry(%s0: state, %c: i1, %p: ptr<2>):
    br %c, ^left(%s0), ^right(%s0)
  ^left(%s_left: state):
    %s1 = free %p, state %s_left
    jmp ^join(%s1)
  ^right(%s_right: state):
    jmp ^join(%s_right)
  ^join(%sj: state):
    %x, %s2 = load i32, %p, align 4, state %sj
    return %x, %s2
}
```

At the join, the origin of `%p` is freed on the left edge and live on the
right edge. The join does not have authority for `%p`. The load is
rejected with V613. The join cannot assume that the right path's
authority survives.

### 10.4 Correct split and merge with a certificate

```
fn @split(%s0: state, %va: i32, %vb: i32) -> (i32, state) cc coda effects { read, write, sync, free, trap } {
  ^entry(%s0: state, %va: i32, %vb: i32):
    %zero = const i32 0
    %a, %s1 = alloc ptr<2>, 8, align 4, kind heap, state %s0
    %b, %s2 = alloc ptr<2>, 8, align 4, kind heap, state %s1
    %c = cert_disjoint %a, 4, %b, 4
    %sa, %sb = state_split %s2, %c
    %s3 = store i32, %va, %a, align 4, state %sa
    %s4 = store i32, %vb, %b, align 4, state %sb
    %sm = state_merge %s3, %s4
    %s5 = free %a, state %sm
    %s6 = free %b, state %s5
    return %zero, %s6
}
```

The certificate proves that the first four bytes of `%a` and the first
four bytes of `%b` are disjoint. The split gives two concurrent states.
The split partitions the write grants by the certified ranges; the stores
write the certified ranges. The merge unions the two disjoint grant sets
and restores the full write grants for both origins. The frees consume
both owners. The function declares `sync`.

### 10.5 Correct split under a sync protocol

```
sync @mutex {
  kind mutex
  ordering acq_rel
  scope process
}

fn @shared(%s0: state, %cell: ptr<2>) -> (i32, state) cc coda effects { read, write, sync, trap } {
  ^entry(%s0: state, %cell: ptr<2>):
    %sa, %sb = state_split_sync %s0, @mutex
    %x, %s1 = load i32, %cell, align 4, state %sa
    %s2 = store i32, %x, %cell, align 4, state %sb
    %sm = state_merge %s1, %s2
    return %x, %sm
}
```

The split relies on the declared mutex protocol. The verifier checks the
declaration, the ordering, the scope, and the profile. It does not prove
the mutex implementation. The reference interpreter models a minimal
matching acquire and release protocol; a violation of that model traps
with T15, and a run that depends on a protocol the interpreter does not
model is `Inconclusive(unsupported_model)`.

### 10.6 Correct state-pure function

```
fn @pure_add(%a: i32, %b: i32) -> (i32) cc coda effects { } {
  ^entry(%a: i32, %b: i32):
    %r = add i32 %a, %b
    return %r
}
```

The function has no state parameter, no state result, and no effects. It
cannot read memory, allocate, free, synchronize, or trace.

### 10.7 Incorrect use twice

```
%p, %s1 = alloc ptr<2>, 4, align 4, kind heap, state %s0
%s2 = store i32, %v, %p, align 4, state %s1
%s3 = store i32, %v, %p, align 4, state %s1
```

The second store uses `%s1` again after it was consumed. The verifier
reports V604.

### 10.8 Incorrect drop on a path

```
fn @drop(%s0: state, %c: i1, %p: ptr<2>, %v: i32) -> (i32, state) cc coda effects { read, write, trap } {
  ^entry(%s0: state, %c: i1, %p: ptr<2>, %v: i32):
    %zero = const i32 0
    br %c, ^a(%s0), ^b(%s0)
  ^a(%s_a: state):
    %s1 = store i32, %v, %p, align 4, state %s_a
    jmp ^join(%s1)
  ^b(%s_b: state):
    trap T22
  ^join(%sj: state):
    return %zero, %sj
}
```

The `b` path reaches `trap T22` without the state operand. The function
has a state token, so the trap must consume it. The verifier reports V600,
because the stage 7 operand check precedes the state linearity check. The
`a` path is well formed; the `b` path is not. The function
must pass the state to the trap, for instance `trap T22, state %s`, or
return it.

### 10.9 Incorrect branch missing state

```
br %c, ^then(%s0), ^else
^then(%s: state):
  return %x, %s
^else:
  return %x
```

The `else` path reaches a return without a state. The verifier reports
V605. The branch must pass the state to every successor.

### 10.10 Incorrect certificate reuse and placement

```
%c = cert_disjoint %a, 4, %b, 4
%sa, %sb = state_split %s, %c
%sc, %sd = state_split %s, %c
```

The second split reuses `%c`. The verifier reports V604 or V606.

```
%c = cert_disjoint %a, 4, %b, 4
%s1 = store cert, %c, %p, align 8, state %s0
```

A `cert` is linear and has no memory representation. The store is rejected
with V629 or V310.

### 10.11 Incorrect state in memory or an aggregate

```
%s = store state, %s0, %p, align 8, state %s0
```

`state` is not memory-storable. The verifier reports V629 or V310. The same
rejection applies to a `state` or `cert` field in a struct, enum, or
array, and to a `state` or `cert` global.

### 10.12 Incorrect call with a missing state argument

```
fn @f(%s0: state) -> (i32, state) cc coda effects { trace } {
  ^entry(%s0: state):
    %s1 = trace 1, state %s0
    %z = const i32 0
    return %z, %s1
}

fn @g(%s0: state) -> (i32, state) cc coda effects { read, trace } {
  ^entry(%s0: state):
    %r, %s1 = call @f()
    return %r, %s1
}
```

`@f` has a state effect and expects its state as the first argument. The
call omits it. The verifier reports V512 or V600. A state-pure function
has no state parameter and a call must not pass one; a call to a
state-effect function must pass one. A caller must also declare every
callee effect; otherwise V624.

### 10.13 Incorrect tail call with a mismatched state result

```
fn @tail(%s0: state) -> (i32, state) cc coda effects { read, trap } {
  ^entry(%s0: state):
    %x = call @state_pure()
    tailcall @state_pure2()
}
```

The caller has a state token and tail-calls a state-pure function. The
caller's result list contains a `state` result and the callee's does not,
so the tail call does not match the caller's signature. The verifier
reports V514. The check order reports V514 before V605, so V514 is the
first reported code.

### 10.14 Incorrect merge of unrelated states

```
%sa, %sb = state_split %s, %c
%sc, %sd = state_split %s2, %c2
%sm = state_merge %sa, %sc
```

The merge operands are not the two results of a matching split. The
verifier reports V606. A runtime merge that does not match traps with
T15.

## 11. Pass obligations

Translation validation preserves state linearity, effect order, and
observable events. A transformation must not duplicate, drop, or reorder
a state use in a way that changes a trap, a memory effect, a volatile or
device event, an atomic event, a trace event, an external call, or a
divergence. A split or merge must preserve the certificate or protocol
assumption and the authority grant partition or union. A join must
preserve the permission intersection and the initialized-byte intersection. A branch
fusion must preserve the simultaneous edge moves and the exclusive state
transfer.

A pass that removes a state-consuming instruction must prove that the
instruction has no effect, no trap, and no divergence, and that its state
result is not needed. A pass that merges two states must prove that the
merged authority is the union of the matching split or sync grants and
that no permission is minted. A
pass that removes a certificate check must preserve the disjointness
proof or replace it with an equivalent checked guard. The proof record
names the input, the output, the rule, the side conditions, the
simulation relation, and the checker revision. The evidence is kept
outside the emitted program. An optional rejected rewrite retains the
last checked body; a required failed validation blocks publication.

## 12. Linear handles of the v1 feature set

The v1 feature set adds linear handles in addition to `state` and `cert`.
Each handle is defined once and used exactly once on every continuing path.
A handle may be a function parameter, a function result, a block parameter,
an instruction result, or an instruction operand; it may not be stored in
memory, placed in an aggregate, or passed through a global.

- `region<@r>` is a region state token for the declared region `@r`. It is
  a state token restricted to the region's origins. It is consumed and
  produced by memory and effect instructions in place of `state` when the
  access is within the region. It is created by `region_create` and joined
  by `region_join`; it is split by `region_split` and merged by
  `region_merge`. A region token is thread-local.
- `future<R, T>` is a one-owner future handle. It is created by
  `future_new`, consumed and returned by `future_poll`, and consumed by
  `future_take`, `future_cancel`, `future_drop`, or `future_submit`. It is
  not stored in memory and cannot be captured by another future.
- `task<R, T>` is a submitted task handle. It is created by
  `future_submit` and consumed by `task_await`, `task_cancel`, or
  `task_drop`. It holds the task's state token as a linear capability.
- `thread<R, T>` is a thread handle. It is created by `thread_spawn` and
  consumed by `thread_join`, `thread_await`, `thread_race`, or
  `thread_detach`. It holds the child's final state token until the join,
  await, race, or detach.
- `cont<A, B>` is a one-shot continuation. It is produced by a handler
  clause from a `perform` and consumed by `resume` or `abort`. It is valid
  only while its handler is installed. A continuation is thread-local.
- `handler<H>` is a handler value. It is consumed by `handler_install`.
  `handler_scope` is the installed scope token; it is produced by
  `handler_install` and consumed by `handler_remove` or by a
  state-consuming terminator of the current function. A handler and its
  scope are thread-local.

A linear handle may be passed to a call when the callee signature declares
the handle type. A handle may be transferred to another thread only by the
thread instructions of section 14. A handle may not be captured by a
future body; a linear capture is V638. A `cont` may not be passed to a
thread instruction; that use is V636. A `region<@r>` may not cross a
thread boundary; that use is V636. A `handler` or `handler_scope` is
thread-local; a cross-thread use is V636.

A linear handle is subject to the same use-exactly-once rule as `state`.
The verifier reports V603, V604, or V605 for a handle that is not consumed
exactly once on a continuing path. A handle used after consumption is
V604. A handle placed in memory or an aggregate is V310 or V629. A
continuation used after its handler is removed is V634 at verification when
provable, and traps with T27 otherwise.

## 13. State regions

A module may declare `region @r`. The effect item `state<@r>` is a state
effect with token image `region`. A function with the `state<@r>` effect
has a `region<@r>` parameter and result. A function with only region state
effects has the region tokens as its state tokens and no global `state`
token. A function with both a region effect and another state effect has
the global `state` token first, then the region tokens in declared order;
the results have the region tokens in declared order, then the global
`state` token last. A function with no state effect has no state token and
no region token.

A region token carries the grants for the region's origins. The global
state token carries the grants for the origins outside the region. A
memory instruction's state operand may be `state` or `region<@r>`; the
verifier checks the accessed pointer's origin against the grants of the
consumed token. A region access outside the region is V612 or V641. A
region token is linear and thread-local.

`region_create @r, %ptr, %len, state` partitions the global state. The
region token receives the grants that intersect the range
`[%ptr, %ptr + %len)`; the global state retains the rest. The range must
be within a live origin. `region_join %region, state` returns the region's
grants to the global state. `region_split %region, %cert` partitions a
region token by a certificate; `region_merge %ra, %rb` merges two region
tokens of the same region from a matching split or synchronization split.
The certificate and synchronization rules are the same as for
`state_split` and `state_merge`.

A region effect is local when the token is created and joined within one
function. The function has no residual region effect, and the frontend may
eliminate the local state. Coda verifies that the token is consumed
exactly once. A region effect that escapes remains in the function's row
and its token appears in the signature.

A region token's work, operation, allocation, and suspension quantities
count in the enclosing function's resource contract. A region used in a
concurrent split or a parallel composition follows the `par` rule of
`effects-and-concurrency.md` section 8; the bounds add.

## 14. Per-thread state and concurrent handles

The state token is per thread. A thread has one state token for its
current path. A function executed by a thread receives that thread's state
token as its first parameter and last result when it has state effects. A
state token is never shared with another thread as an ordinary value.

`thread_spawn` consumes a child state token and the parent state token and
publishes the parent state to the child. The parent creates the child
state with `state_split` or `state_split_sync` before the spawn. The spawn
is a synchronization split of the parent state; the parent state and the
child state are concurrent after the spawn. The child's state token is
passed as the entry function's state argument. The parent's state token
remains the parent's state.

`thread_join` and `thread_await` consume the thread handle and the parent
state and perform a synchronization merge of the child's final state into
the parent state. The child's private origins are invalidated at thread
exit; the child's shared origins are merged. Overlapping non-identical
grants are V606 and trap with T15. `thread_race` merges the winner's state
and discards the loser's state after cancellation. `thread_detach`
discards the child's final state; the child must not reference parent-local
origins.

`future_submit` splits the parent state into a task state and the parent
state. The task handle holds the task state as a linear capability.
`task_await` merges the task state into the parent state. A local future
is polled with the caller's state token; the state is passed in and out
and is never stored in the future.

A future, task, thread, continuation, handler, handler scope, or region
token is thread-local. A handle transferred to another thread by a thread
instruction is consumed by the transfer. A state token cannot be stored in
memory, captured by a future, or sent through a channel.

## 15. Split, merge, and joins with threads and regions

A `state_split` or `state_split_sync` may be used to create the child state
for `thread_spawn`. `future_submit` creates the task state with its own
synchronization split of the parent state. A `state_merge` may merge two
states within a thread; a thread join or task await performs the
cross-thread merge. A `region_split` or `region_merge` operates on a region
token with the same certificate and synchronization rules as `state_split`
and `state_merge`.

The verifier treats the parent and child states as concurrent from the
spawn until the join. A control-flow join within a thread intersects the
grant sets of its incoming edges. A thread join is a synchronization merge,
not a control-flow join: the result authority is the union of the parent
and child grants justified by the split, and the result initialized bytes
are the union. Neither a join nor a merge mints authority.

A `state_split` and a `state_split_sync` remain intra-thread operations.
They create two states that the verifier treats as concurrent. The
frontend uses them with `thread_spawn` or `future_submit` when the two
states run on different threads or tasks, and with ordinary calls when
they run on the same thread.
