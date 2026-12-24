# Pointer instructions · 3

[← 08-pointers-02](08-pointers-02.md) · [Contents](README.md) · [09-memory →](09-memory.md)

[Extension proposal](contracts.md#extension-proposal) · “Wire v1” here denotes the proposed format · Part 3 of 3

## 6. Worked examples

### 6.1 Address of a global and pointer arithmetic

```
fn @bump(%s: state, %off: i64) -> (i32, state) cc coda effects { read, trap } inline normal {
  ^entry(%s: state, %off: i64):
    %base = addr_of @counter
    %p = ptr_add ptr<3> %base, %off
    %v, %s2 = load i32, %p, align 4, state %s
    return %v, %s2
}
```

`@counter` is a global in address space 3. `%base` has type `ptr<3>`. `ptr_add`
checks that `%base + %off` is within the global's static allocation and within
the pointer width; a negative or oversized offset traps T2 or T4. The load then
checks alignment, liveness, bounds, initialization, and permission; a null or
origin-less pointer is impossible here because `%base` is the global's address.
The function declares `trap` because both `ptr_add` and `load` can trap.

### 6.2 Difference of two pointers

```
fn @span(%s: state, %p: ptr<2>, %n: i64) -> (i64, state) cc coda effects { read, trap } inline normal {
  ^entry(%s: state, %p: ptr<2>, %n: i64):
    %end = ptr_add ptr<2> %p, %n
    %d = ptr_diff ptr<2> %end, %p
    return %d, %s
}
```

If `%p` is an allocation pointer and `%end` is within the same allocation,
`%d` is `%n`. If `%end` has a different origin, for example because it was
produced from another allocation, `ptr_diff` traps T8. The one-past pointer is
a valid operand: `ptr_diff` accepts it and returns the allocation's byte length.

### 6.3 Pointer and integer round trip

```
fn @round_trip(%s: state, %p: ptr<2>) -> (i32, state) cc coda effects { read, trap } inline normal {
  ^entry(%s: state, %p: ptr<2>):
    %i = ptrtoint ptr<2> i64 %p
    %q = inttoptr i64 ptr<2> %i
    %v, %s2 = load i32, %q, align 4, state %s
    return %v, %s2
}
```

`ptrtoint` and `inttoptr` have matching widths. The verifier can prove that `%q`
is the round trip of `%p`; if `%p` has a live origin, `%q` has the same origin
and the load can succeed. If the verifier cannot prove the round trip, `%q` has
no live origin and the load traps T8. An access that is provably origin-less is
rejected with V613.

### 6.4 Address-space cast

```
fn @to_global(%s: state, %p: ptr<0>) -> (i32, state) cc coda effects { read, trap } inline normal {
  ^entry(%s: state, %p: ptr<0>):
    %g = addrspacecast ptr<0> ptr<3> %p
    %v, %s2 = load i32, %g, align 4, state %s
    return %v, %s2
}
```

The target descriptor must declare address space 3 and the mapping from generic
address space 0 to global address space 3. If the target cannot map the value,
the cast traps T8. If the mapping is not origin-preserving, the load may trap
T8; the verifier records the mapping as part of the target contract.

### 6.5 Function reference bitcast

```
fn @get_ref() -> (ptr<4>) cc coda effects { } inline normal {
  ^entry():
    %f = addr_of @add
    %p = bitcast fn<cc coda, effects { }, (i32, i32) -> (i32)> ptr<4> %f
    return %p
}
```

The target must use address space 4 for function code and declare the `fn` to
pointer mapping. A `ptr<4>` to `fn` bitcast produces a function reference; an
indirect call through it checks the code origin and signature and traps T8 or
T13 on failure. A direct `bitcast ptr<1> ptr<2>` is rejected with V506; use
`addrspacecast` when the target declares the mapping.

### 6.6 Null pointer

```
fn @is_null(%p: ptr<2>) -> (i1) cc coda effects { } inline normal {
  ^entry(%p: ptr<2>):
    %z = const ptr<2> null
    %c = icmp eq ptr<2> %p, %z
    return %c
}
```

The comparison is pure and total. A subsequent `load i32, %p, align 4, state %s`
traps T9 when `%p` is null. A `ptr_add` with the null pointer traps T4, a
`ptr_diff` with the null pointer traps T8, and `free` of the null pointer traps
T11. These codes are distinct and are preserved by the verifier and the
reference interpreter.
