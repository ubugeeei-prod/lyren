# Memory model · 3

[← 09-memory-02](09-memory-02.md) · [Contents](README.md) · [10-access →](10-access.md)

[Extension proposal](contracts.md#extension-proposal) · “Wire v1” here denotes the proposed format · Part 3 of 3

## 6. Examples

### 6.1 Correct allocation, store, load, and free

```
fn @round_trip(%s0: state) -> (i32, state) cc coda effects { alloc, write, read, free, trap } {
  ^entry(%s0: state):
    %p, %s1 = alloc ptr<2>, 4, align 4, kind heap, state %s0
    %v = const i32 42
    %s2 = store i32, %v, %p, align 4, state %s1
    %x, %s3 = load i32, %p, align 4, state %s2
    %s4 = free %p, state %s3
    return %x, %s4
}
```

The allocation creates a fresh origin with empty initialized bytes. The
store marks the four bytes initialized. The load reads them and returns
42. The free consumes the owner and revokes the origin. The function
declares every effect of its body.

### 6.2 Correct pointer arithmetic and one-past

```
%q = ptr_add %p, 4
%same = icmp eq, %q, %end
```

If `%p` has extent 8 and offset 0, `%q` has offset 4 and is a live
pointer. If `%end` has offset 8, the comparison is legal. A positive-width
load at `%end` traps with T4.

### 6.3 Incorrect uninitialized load

```
%p, %s1 = alloc ptr<2>, 4, align 4, kind heap, state %s0
%x, %s2 = load i32, %p, align 4, state %s1
```

The verifier reports V610 because the allocation has no initialized
bytes. If the program reaches the load, the runtime reports T7 before it
yields a value.

### 6.4 Incorrect out-of-bounds access

```
%p, %s1 = alloc ptr<2>, 4, align 4, kind heap, state %s0
%q = ptr_add %p, 4
%x, %s2 = load i8, %q, align 1, state %s1
```

`%q` is one-past. The positive-width load is outside the live range. The
verifier reports V611; the runtime reports T4.

### 6.5 Incorrect null dereference

```
%n = const ptr<2> null
%x, %s2 = load i32, %n, align 4, state %s1
```

The verifier reports V613. The runtime reports T9.

### 6.6 Incorrect double free and invalid free

```
%s2 = free %p, state %s1
%s3 = free %p, state %s2
```

The second free targets an already-freed origin. The verifier reports
V614; the runtime reports T10.

```
%q = ptr_add %p, 1
%s2 = free %q, state %s1
```

`%q` is an interior pointer and not the owner. The verifier reports V615;
the runtime reports T11.

### 6.7 Incorrect stale pointer after address reuse

```
%p, %s1 = alloc ptr<2>, 4, align 4, kind heap, state %s0
%s2 = free %p, state %s1
%q, %s3 = alloc ptr<2>, 4, align 4, kind heap, state %s2
%x, %s4 = load i32, %p, align 4, state %s3
```

`%q` may have the same numeric address as `%p`, but it is a new origin
with a new generation. `%p` is stale. The verifier reports V613; the
runtime reports T8.

### 6.8 Incorrect alignment and permission

```
%x, %s2 = load i32, %p, align 1, state %s1
```

The declared alignment is below the natural alignment of `i32`. The
verifier reports V608.

```
global @g : i32 = const i32 0 align 4 linkage internal visibility default constant
%s2 = store i32, %v, %gptr, align 4, state %s1
```

The global is read-only. The verifier reports V612; the runtime reports
T6.

### 6.9 Padding is not poison

```
%p, %s1 = alloc ptr<2>, 8, align 4, kind heap, state %s0
%s2 = store i32, %a, %p, align 4, state %s1
%q = ptr_add %p, 4
%s3 = store i32, %b, %q, align 4, state %s2
%v, %s4 = load struct { @x: i32, @y: i32 }, %p, align 4, state %s3
```

If the struct has no padding, both fields are initialized and the load is
valid. If the struct has padding between fields and the program
initialized only the fields, the value bytes are initialized and the
load is valid; the padding is not required. A byte `copy` of that struct
would require the padding bytes to be initialized as well.

### 6.10 Pointer round trip

```
%i = ptrtoint %p to i64
%q = inttoptr %i to ptr<2>
%x, %s2 = load i32, %q, align 4, state %s1
```

If the verifier proves that `%i` is derived from the live pointer `%p`,
the round trip preserves provenance and the load is valid. If the
verifier cannot prove the derivation, `%q` is wild, the load is rejected
with V613, and a runtime check traps with T8.

## 7. Implementation notes

The reference interpreter keeps the allocation table, the origin and
generation map, the initialized byte set, the authority grant set, and the
provenance fragments. The verifier uses the same facts as static
predicates. A compiled target may erase a provenance or bounds check
only when translation validation shows that the check cannot fail for
any admitted input. A target that materializes a check must preserve the
trap code and the order in which checks are evaluated.

The pass obligations of `../semantics.md` apply. A load may be removed
only when the same live origin, the same interval, the same decoding,
the same state, and a non-observable access are proven, with no
intervening invalidation, write, call, volatile access, atomic event, or
synchronization. A store may be removed only when it has no observable
effect and no effect on the state. A free may be removed only when the
ownership and resource obligations are preserved. An allocation may be
removed only when its origin, its resource accounting, and every
observable trap are preserved. Volatile and device events, atomic
events, trace events, and external calls are observable and must be
preserved. The internal origins of two programs are matched up to a
lifetime-preserving injection; an address that is reused is not the same
origin.

Translation validation is defined in `../15-validation.md`.
The proof record names the input, the output, the rule, the side
conditions, the simulation relation, and the checker revision. Evidence
is kept outside the emitted program. The verifier rejection has no
execution trace; a runtime trap is an observable termination with the
listed trap code.
