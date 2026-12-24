# Memory instruction reference · 3

[← 10-access-02](10-access-02.md) · [Contents](README.md) · [11-state →](11-state.md)

[Extension proposal](contracts.md#extension-proposal) · “Wire v1” here denotes the proposed format · Part 3 of 3

## 7. Complete examples

### 7.1 Copy, fill, and load

```
fn @buffer(%s0: state) -> (i32, state) cc coda effects { alloc, write, read, free, trap } {
  ^entry(%s0: state):
    %p, %s1 = alloc ptr<2>, 16, align 4, kind heap, state %s0
    %s2 = fill %p, 0, 16, align 1, state %s1
    %q = ptr_add %p, 4
    %v, %s3 = load i32, %q, align 4, state %s2
    %s4 = free %p, state %s3
    return %v, %s4
}
```

The fill initializes 16 bytes. The load reads four initialized bytes. The
free releases the owner.

### 7.2 Atomic read-modify-write

```
fn @counter(%s0: state) -> (i64, state) cc coda effects { atomic, read, write, free, trap } {
  ^entry(%s0: state):
    %p, %s1 = alloc ptr<2>, 8, align 8, kind heap, state %s0
    %zero = const i64 0
    %one = const i64 1
    %s2 = atomic_store i64, %zero, %p, release, align 8, state %s1
    %old, %s3 = atomic_rmw add, i64, %one, %p, acq_rel, align 8, state %s2
    %s4 = free %p, state %s3
    return %old, %s4
}
```

The atomic store and atomic read-modify-write are observable events. The
old value is returned.

### 7.3 Compare-and-swap loop

```
^retry(%s: state):
  %old, %ok, %s1 = cmpxchg i32, %expected, %desired, %p, acq_rel, acquire, align 4, state %s
  br %ok, ^done(%old, %s1), ^retry(%s1)
```

The success ordering is `acq_rel` and the failure ordering is `acquire`.
The failure path is a read only. The loop is a defined retry; it gives no
hard latency bound.

### 7.4 Volatile and MMIO access

```
%s1 = load i32, %reg, align 4, state %s0, volatile
%s2 = store i32, %v, %reg, align 4, state %s1, volatile, mmio
```

The volatile load is not eliminated or reordered. The MMIO store requires
address space 7, the `mmio` authority, the device contract, and the
profile's `allow_mmio`. A device register is not lowered to a RAM atomic.

### 7.5 Sync split and merge

```
sync @gate {
  kind semaphore
  ordering acq_rel
  scope process
}

fn @parallel(%s0: state, %cell: ptr<2>) -> (i32, state) cc coda effects { read, write, sync, trap } {
  ^entry(%s0: state, %cell: ptr<2>):
    %sa, %sb = state_split_sync %s0, @gate
    %x, %s1 = load i32, %cell, align 4, state %sa
    %s2 = store i32, %x, %cell, align 4, state %sb
    %sm = state_merge %s1, %s2
    return %x, %sm
}
```

The declared gate is an external assumption. The verifier checks the
declaration and the profile; it does not prove the gate implementation.

### 7.6 Negative certificate and merge

```
%c = cert_disjoint %a, 16, %b, 16
%sa, %sb = state_split %s, %c
%sm = state_merge %sa, %sa
```

The merge uses `%sa` twice. The verifier reports V604. A merge of two
unrelated states reports V606. A merge of a split whose origin is live in
one state and freed in the other reports V606 and traps with T15 at run
time.

## 8. Verifier code summary

| Instruction | Additional verifier codes |
| --- | --- |
| `alloc` | V503, V504, V600, V602, V607, V608, V616, V624, V625, V706, V815 |
| `free` | V502, V600, V602, V607, V612, V613, V614, V615, V624, V625 |
| `load` | V502, V600, V602, V607, V608, V609, V610, V611, V612, V613, V618, V624, V625 |
| `store` | V502, V505, V600, V602, V607, V608, V609, V611, V612, V613, V618, V624, V625 |
| `copy` | V502, V504, V600, V602, V607, V608, V610, V611, V612, V613, V624, V625 |
| `fill` | V502, V600, V602, V607, V608, V611, V612, V613, V624, V625 |
| `atomic_load` | V502, V600, V602, V607, V608, V612, V613, V619, V620, V624, V625 |
| `atomic_store` | V502, V505, V600, V602, V607, V608, V612, V613, V619, V620, V624, V625 |
| `atomic_rmw` | V502, V600, V602, V607, V608, V612, V613, V619, V620, V621, V624, V625 |
| `cmpxchg` | V502, V600, V602, V607, V608, V612, V613, V619, V620, V624, V625 |
| `fence` | V600, V602, V619, V624, V625 |
| `trace` | V600, V602, V624, V625, V626, V706 |
| `cert_disjoint` | V502, V607, V611, V613, V622 |
| `state_split` | V600, V602, V603, V604, V605, V606, V612, V622, V624, V625 |
| `state_split_sync` | V203, V216, V600, V602, V603, V604, V605, V623, V624, V625 |
| `state_merge` | V600, V602, V603, V604, V605, V606, V624, V625 |
| `alloc_try` | V503, V504, V600, V602, V607, V608, V616, V624, V625, V706, V815 |
| `gc_alloc` | V503, V504, V600, V602, V607, V608, V616, V624, V625, V640, V706, V723, V815 |
| `gc_root`, `gc_unroot` | V502, V600, V602, V607, V613, V624, V625, V640, V706, V723 |
| `gc_barrier` | V502, V600, V602, V607, V613, V624, V625, V640, V706, V723 |
| `gc_collect`, `gc_safepoint` | V600, V602, V624, V625, V640, V706, V723 |
| `region_create` | V502, V600, V602, V607, V611, V613, V624, V625, V641, V706 |
| `region_split` | V600, V602, V603, V604, V605, V606, V612, V622, V624, V625, V641 |
| `region_merge` | V600, V602, V603, V604, V605, V606, V624, V625, V641 |
| `region_join` | V600, V602, V603, V604, V605, V606, V624, V625, V641 |
| `tls_get` | V502, V600, V602, V607, V613, V624, V625, V636, V706, V720 |
| `tls_set` | V502, V505, V600, V602, V607, V613, V624, V625, V636, V706, V720 |

The common codes V501, V502, V503, V504, V505, V600, V601, V602, V603,
V604, V605, V606, V624, V625, V629, and V310 also apply where the
instruction entry states them. The verifier reports the first unproved
condition. A runtime trap is reported with its trap code and is distinct
from a verifier rejection.

## 9. Pass obligations

A pass must preserve every memory effect, trap, and observable event. A
load may be removed only when the same live origin, the same interval,
the same decoding, the same state, and a non-observable access are proven,
with no intervening invalidation, write, call, volatile access, atomic
event, trace event, or synchronization. A store may be removed only when
it has no observable effect and no effect on the state. A copy or fill may
be removed only when its effect on initialization, provenance, and
authority is preserved. A free may be removed only when the ownership and
resource obligations are preserved. An allocation may be removed only when
its origin, resource accounting, and observable traps are preserved. An
atomic instruction, fence, volatile access, MMIO access, trace event, and
external call is observable and must be preserved. A state split or merge
must preserve the certificate or protocol assumption and the authority
grant partition or union. The proof record names the input, the output, the rule, the
side conditions, the simulation relation, and the checker revision. The
evidence is kept outside the emitted program. An optional rejected rewrite
retains the last checked body; a required failed validation blocks
publication.

A GC root, write barrier, safepoint, or collection is observable and must
be preserved. A region create, split, merge, or join must preserve the
authority partition and the region identity. A TLS get or set must preserve
the thread identity and the thread-local lifetime. An `alloc_try` may be
removed only when its origin, its success flag, its resource accounting,
and its traps are preserved.
