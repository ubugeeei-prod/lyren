# Instructions

[Contents](README.md) · [Overview](overview.md) · [Types](types.md) ·
[Memory](memory.md) · [Decisions](decisions.md)

Status: proposed. This page has every instruction that Coda needs for Lyren.
It replaces chapters 05 to 08, 10 and 36. The forms of step F5 are in
[vectors](vectors.md).

The column **In** says where a form exists. `main` is [upstream Wire v1][graph], whose text
decides. F0 to F3 and P2 are steps of the [order of work](overview.md#7-order-of-work). The
graph package reads the [floats](../../graph/floats.md) without `fma` and `fmuladd` and the
[references](../../graph/references.md) of P2 and the [atomic forms](../../graph/atomics.md)
of F3 on flat memory without `min` and `max`. The interpreter runs them, and the compilers
for WebAssembly and WASI translate the references. No tool reads the other forms yet and
upstream answers P8.

## 1. Rules for all of them

1. An operand is the number of an earlier value that dominates its use.
2. The table gives all inputs. Another type is G2. Another number of them is P1, and G3
   for the inputs of a function or a block.
3. Each input has exactly one answer: the results, or a trap where the table names
   one. A trap comes before any effect of its instruction.
4. All integers are words without a sign. The suffix `_u` or `_s` says how an
   operation reads them.
5. A value of type `state` or `own` is linear: each path uses it exactly once.
6. Instructions of sections 2 and 3 can move freely if they cannot trap. Actions of
   section 5 keep their order, and so do calls.

`T` is `i32` or `i64`, `F` is `f32` or `f64`. Letters `a b c` are values, `p q`
pointers, `s t` states, `n` a word for a length. Both operands of a pair have
one type.

## 2. Words

| Form | Result | Meaning | Trap | In |
| --- | --- | --- | --- | --- |
| `["const","i32",n]` | `i32` | The word n, −2^31 to 2^31 − 1 | | main |
| `["const","i64",low,high]` | `i64` | The word of two halves | | main |
| `["add",a,b]` `sub` `mul` | `T` | Modulo the width | | main |
| `["div_u",a,b]` `rem_u` | `T` | Quotient and remainder | b is 0 | main |
| `["div_s",a,b]` `rem_s` | `T` | Toward zero. Minimum by −1 gives the minimum, remainder 0 | b is 0 | main |
| `["and",a,b]` `or` `xor` | `T` | Each bit | | main |
| `["shl",a,b]` `shr_u` `shr_s` | `T` | Count b modulo the width. `shr_s` copies the sign | | main |
| `["eq",a,b]` `ne` `lt_u` `lt_s` | `i32` | 1 or 0 | | main |
| `["wrap",a]` | `i32` | Low half of an `i64` | | main |
| `["extend_u",a]` `extend_s` | `i64` | The number of an `i32` | | main |

Lyren `quot` and `rem` map directly to `div_s` and `rem_s`, while floored `div` and
`mod` add the opposite-sign remainder adjustment of [chapter 16](../../../lyren/.x/spec/16-division.md).
Lyren fails with typed failures (`zero_divisor`, `invalid_shift`, `bounds`,
`out_of_range`, `oom`) rather than trapping; the lowering
[compares first](overview.md#4-how-lyren-reaches-words-calls-and-branches), so no safe
Lyren program reaches a trap or shift modulo.

## 3. Floats

| Form | Result | Meaning | Trap | In |
| --- | --- | --- | --- | --- |
| `["const","f32",bits]`, `["const","f64",low,high]` | `F` | The float with these 32-bit halves (signed JSON literals −2^31..2^31−1 with the same bit pattern as unsigned `u32`, per P3) | | F1 |
| `["fadd",a,b]` `fsub` `fmul` `fdiv` | `F` | Exact result rounded once | | F1 |
| `["fsqrt",a]` | `F` | The same. −0 stays −0 | | F1 |
| `["fma",a,b,c]` | `F` | a · b + c rounded once | | F1 |
| `["fmuladd",a,b,c]` | `F` | One or two roundings, chosen by the target (build records the decision). Only for `fast` scopes | | F1 |
| `["feq",a,b]` `flt` `fle` | `i32` | 1 or 0. 0 if a or b is a NaN. −0 equals 0 | | F1 |
| `["bits",a]`, `["from_bits",a]` | `T`, `F` | The same bits. 32 with 32, 64 with 64 | | F1 |
| `["from_u",F,a]` `from_s` | `F` | The nearest float of a word | | F1 |
| `["widen",a]`, `["narrow",a]` | `f64`, `f32` | Exact, and the nearest float | | F1 |
| `["to_u",T,a]` `to_s` | `T` | Toward zero | NaN, or outside `T` | F1 |

Rounding is to nearest, ties to even. A NaN that an operation produces is the
positive quiet NaN with only the high fraction bit set. A division by zero gives an
infinity or a NaN and never traps. `fmuladd` is the only operation whose result a
target chooses. Explicit non-default rounding modes, checked IEEE exception flags, and
bounds-checked float-to-int conversions (`fail out_of_range`) are lowered by the front
end with comparisons or library routines.

## 4. Calls

| Form | Result | Meaning | Refused | In |
| --- | --- | --- | --- | --- |
| `["call","f",a...]` | Results of f | Calls a function of the module or of the import list | Unknown name P5, a function with outcomes G3 | main |
| `["ref","f"]` | `["fn",[in],[out]]` | A reference to f, never null | Unknown name P5, an import G10 | P2 |
| `["call_ref",r,a...]` | Results of the type | Calls it | r is no reference G2 | P2 |

A reference comes only from `ref`, so its signature is always right and the call
adds no trap of its own. Nothing turns a word into a reference.

A call can [lend a part](memory.md#6-lending-to-a-call) of its `state`.

### Outcomes

A function can end in several ways with other results. Its `results` are then
`["or",[type...],[type...]...]`, with two outcomes at least. They count from 0.

- Every return of it is a `return_as`, which names the outcome.
- A call of it is the ending [`invoke`](#8-endings). It has one edge for each outcome.
  The edge gives its own operands first and then the results of this outcome, like
  `alloc`.
- `tail` to it needs the same outcomes in the same order.

So `box x` returns a pointer and its `own`, or only the `state` for `fail oom`. No edge
has to bring an object that does not exist. Failures without an object can stay a tag
among the results.

## 5. Flat memory and other actions

Addresses are `i32` without a sign. All bytes have a value from the start. A module
without the field `memory` or `room` that one of these needs is G7. A length n is an
`i32` without a sign. `copy` and `fill` compare the whole range first, so a trap has
written nothing. A length of 0 is fine up to the end of the memory and traps behind it.
The word of an atomic form is an `i32` for `i8`, `i16` and `i32`, and an `i64` for
`i64`. An `f32` or `f64` goes through `bits` and `from_bits`. `wait` can also give 0
without a wake, so the program compares again. [Host](host.md) has start data, imports
and the rules for threads.

| Form | Result | Meaning | Trap | In |
| --- | --- | --- | --- | --- |
| `["load8",a]` `load32` | `i32` | The byte, or four bytes, lowest first | Outside the memory | main |
| `["store8",a,b]` `store32` | | Writes them | Outside the memory | main |
| `["load16",a]`, `["load64",a]` | `i32`, `i64` | Two bytes with zeros above, eight bytes | Outside the memory | main |
| `["store16",a,b]` `store64` | | The low two bytes of an `i32`, an `i64` | Outside the memory | main |
| `["copy",to,from,n]` | | n bytes as through a buffer | A range leaves the memory | main |
| `["fill",a,b,n]` | | n times the low byte of b | The range leaves the memory | main |
| `["atomic_load",W,order,a]` | word | As in [section 7](#7-atomic-volatile-and-device-access) for `W` in `i8`, `i16`, `i32`, `i64` (never `ptr`), like the next three | Outside, or a is no multiple of the width | F3 |
| `["atomic_store",W,order,a,b]` | | | The same | F3 |
| `["atomic_rmw",op,W,order,a,b]` | old word | | The same | F3 |
| `["atomic_cas",W,yes,no,a,b,c]` | old word, `i32` | Writes c and gives 1 if the old word is b | The same | F3 |
| `["fence",order]` | | All orders but `relaxed` | | F3 |
| `["thread","f",a]` | `i32` | 1 if a [thread](host.md#4-threads) runs f with `i32` a, 0 if the system refused | | F3 |
| `["wait",a,b,t]` | `i32` | Atomic load of `i32` at a; sleeps while equal to `i32` b, up to `i64` t nanoseconds (without end if t < 0). 0 after a wake, 1 if `*a != b`, 2 after timeout | Outside, or a is no multiple of 4 | F3 |
| `["wake",a,n]` | `i32` | Wakes up to unsigned `i32` n threads waiting at a, and gives their number | The same | F3 |
| `["read"]` | `i32` | Next byte of the input, −1 at its end | | main |
| `["write",a]` | | Low byte of a to the output | | main |
| `["check",a]` | | Nothing if a is not 0 | a is 0 | main |
| `["spend",n]` | | Takes n units of the budget. If they are missing the run is *exhausted*, which is no trap | | main |
| `["enter",n]`, `["leave",n]` | | Takes and gives back n bytes of the room for frames | Fewer are left | main |
| `["room"]` | `i32` | Bytes that are left | | main |

## 6. Owned memory

A separate space of objects. [Memory](memory.md) explains it.
Nothing here traps except the flat side of `copy_in` and `copy_out`: whatever is not
proved is refused, and data without a proof lives in flat memory.

| Form | Result | Meaning | Needs from s | In |
| --- | --- | --- | --- | --- |
| `["slot",size,align,s]` | `ptr` `own` `state` | An object in the frame, bytes without a value | | F2 |
| `["free",p,o,s]` | `state` | Ends the object of o. p is the pointer that came with o | All grants of the object | F2 |
| `["offset",p,n]` | `ptr` | p plus `i64` n modulo the target pointer width (2^64 native, 2^32 Wasm/board), same object, no check | | F2 |
| `["address",p]` | `i64` | The address. Nothing leads back | | F2 |
| `["load_at",W,align,p,s]` | word, `state` | Reads. `i8` and `i16` give an `i32` with zeros above | `r`, bytes with values | F2 |
| `["store_at",W,align,p,a,s]` | `state` | Writes the low bits of a (`i32` for `i8`/`i16`/`i32`). The bytes have values now | `w` | F2 |
| `["copy_at",to,from,n,s]` | `state` | `i64` n bytes as through a buffer, so an overlap is harmless | `r` and `w` | F2 |
| `["fill_at",p,a,n,s]` | `state` | `i64` n times the low byte of `i32` a | `w` | F2 |
| `["copy_in",a,p,n,s]` | `state` | `i64` n bytes from p to flat `i32` a; checks `(u64)a + n <= flat_bytes` | `r`, bytes with values | F2 |
| `["copy_out",p,a,n,s]` | `state` | `i64` n bytes from flat `i32` a to p; checks `(u64)a + n <= flat_bytes` | `w` | F2 |
| `["split",s,p,n]` | `state` `state` | The grants for `i64` n bytes from p on, and the rest | Those bytes | F2 |
| `["merge",s,t]` | `state` | The union | No overlap | F2 |

`W` in step F2 is `i8`, `i16`, `i32`, `i64`, `f32`, or `f64` (`W = "ptr"` waits for step
F4 shapes so pointer provenance and target-dependent pointer width are verified
soundly; see [memory](memory.md#9-pointers-in-memory)). `size` and `align` are
literals, and `align` is a power of two. The `own` of a `slot` stays in its function.
`free` refuses an object that an import has to end.
`alloc` can fail and is therefore an [ending](#8-endings).

For each access the verifier shows that the object lives, that the range is
granted, that a read finds values and that the address is aligned. The rules for a
bound are in [memory](memory.md#how-a-bound-is-shown).

## 7. Atomic, volatile and device access

| Form | Result | Meaning | Orders | In |
| --- | --- | --- | --- | --- |
| `["atomic_load_at",W,order,p,s]` | word, `state` | | `relaxed` `acquire` `seq_cst` | F3 |
| `["atomic_store_at",W,order,p,a,s]` | `state` | | `relaxed` `release` `seq_cst` | F3 |
| `["atomic_rmw_at",op,W,order,p,a,s]` | old word, `state` | op is `xchg` `add` `sub` `and` `or` `xor` `min_u` `max_u` `min_s` `max_s` | all five | F3 |
| `["atomic_cas_at",W,yes,no,p,a,b,s]` | old word, `i32`, `state` | Writes b and gives 1 if the old word is a. Else only reads and gives 0 | Pairs below | F3 |
| `["share",s]`, `["unshare",s]` | `state` | Makes the grants of s shared, and exclusive again | | F3 |
| `["volatile_load",W,p,s]` | word, `state` | Observable, in order, never joined or dropped | none | F3 |
| `["volatile_store",W,p,a,s]` | `state` | The same | none | F3 |

- The five orders are `relaxed`, `acquire`, `release`, `acq_rel` and `seq_cst`. What
  they mean is the [memory model of Lyren][l22].
- An atomic `W` is `i8`, `i16`, `i32`, or `i64` (aligned to its size); `W = "ptr"` on
  owned atomics waits for step F4 shapes alongside `load_at`/`store_at` (and is never
  allowed on flat-memory atomics). A narrow result has zeros above.
- `no` is the order after a failure: `relaxed` always, `acquire` if `yes` is
  `acquire`, `acq_rel` or `seq_cst`, and `seq_cst` only with `seq_cst`.
- A compare-and-swap never fails for equal words. It does not notice a word that was
  changed and changed back. For `i8` and `i16` only the low bits of a and b count.
- `fence` is an action and needs no `state`. No access to either memory moves across it.
- Atomic access needs a shared grant, and a shared grant allows nothing else. So
  a valid module has no data race in owned memory.
- Volatile access goes to a mapping that the module declares with its address,
  size and widths. It orders nothing between threads. A fault of the device is
  a trap.

## 8. Endings

| Form | Meaning | Refused | In |
| --- | --- | --- | --- |
| `["return",a...]` | Leaves with the results | | main |
| `["return_as",k,a...]` | Leaves with outcome k | No such outcome, or a function without outcomes, G3 | F2 |
| `["jump",[block,a...]]` | Continues there. All operands are read before an input is set | No such block, or block 0, G4 | main |
| `["switch",a,[[n,block,a...]...],[block,a...]]` | The edge whose n is the `i32` a, else the last | Cases do not ascend G5 | main |
| `["tail","f",a...]` | Calls f in the same frame, always | Other results G6 | main |
| `["tail_ref",r,a...]` | The same through a reference | Other results G6 | P2 |
| `["alloc",n,align,s,[ok,a...],[none,a...]]` | Asks for n bytes. The first edge adds `ptr`, `own`, `state` behind its operands, the second `state`. An object of 0 bytes is allowed. A request above 2^63 − 1 bytes takes the second edge | | F2 |
| `["invoke","f",[a...],[block,a...]...]` | Calls f and continues at the edge of its [outcome](#outcomes) | Another number of edges, or f has no outcomes, G3 | F2 |
| `["invoke_ref",r,[a...],[block,a...]...]` | The same through a reference | The same | F2 |
| `["trap"]` | Stops the run | | main |

A branch is a `switch` with one case. Different edges are different paths, so
each of them passes the `state` on.

## 9. What is refused

The codes P1 to P9 and G1 to G7 and G9 (`G8` is unused) are [upstream's][refusals]. The new forms need these
reasons besides. Upstream gives them their codes. The number is the one of the
old registry.

| Reason | Old code |
| --- | --- |
| A linear value is used twice, or on some path never | V603, V604, V605 |
| Two states at a `merge` overlap, or an edge or a return brings other grants than the list says | V606 |
| A range in a list is not proved to have `from` ≤ `to` ≤ 2^63 − 1 | V606 |
| Two ranges that a call lists overlap, and one of them is `rw` or `w` | V606 |
| The access is not proved to be: aligned, | V608 |
| on bytes with values, | V610 |
| inside its object, | V611 |
| granted by the state, also for a range that a call lists, | V612 |
| to a living object | V613 |
| `free` without the whole object, with a pointer that is not the one of its `own`, or for an object of an import | V615 |
| The `own` of a `slot` leaves its function | |
| Volatile access outside of a declared mapping, or of another width | V618 |
| An order, type or operation that section 7 does not list | V619, V620, V621 |

A place in a list that is no pointer or no word is G2, and one that does not exist or is
not allowed there is G1. A second `free` needs no reason of its own, since `own` is linear.

## 10. What has no instruction

A form exists only if others cannot say the same without loss. These operations
of the old chapters are written with the forms above. The [recipes](#recipes)
have been compared with the definition in the upstream interpreter.

| Old instruction | Written as |
| --- | --- |
| `udiv` `urem` `sdiv` `srem`, `lshr` `ashr` | `div_u` `rem_u` `div_s` `rem_s`, `shr_u` `shr_s` |
| `icmp` with `eq` `ne` `ult` `slt` | `eq` `ne` `lt_u` `lt_s`. Pointers are compared by `address` |
| `not`, `icmp` with `ule` `sle` `ugt` `uge` `sgt` `sge` | Recipes |
| `select`, `umin` `umax` `smin` `smax` | A `switch` with both edges to one block |
| `rotl` `rotr`, `bswap` | Recipes |
| `uadd_with_overflow` `usub_with_overflow` `umul_with_overflow` `sadd_with_overflow` `ssub_with_overflow` `smul_with_overflow` | The operation and a recipe |
| `ctlz` `cttz` `ctpop` `bitreverse` | Shifts and masks. See [open points](#12-open-points) |
| `trunc` `zext` `sext`, `bitcast` | `wrap`, `extend_u`, `extend_s`, masks. `bits` and `from_bits` |
| `fneg` `fabs` `copysign` | `xor`, `and`, `or` on the bits |
| `fcmp`, 14 predicates | `feq`, `flt`, `fle` with operands swapped or the result inverted |
| `frem` `fceil` `ffloor` `ftrunc` `froundeven` | Library code |
| `fptrunc` `fpext` `fptoui` `fptosi` `uitofp` `sitofp` | `narrow` `widen` `to_u` `to_s` `from_u` `from_s` |
| `struct_make` `struct_extract` `struct_insert`, `array_make` `array_extract` `array_insert` | One value for each field |
| `enum_make` `enum_tag` `enum_payload` | A tag and the payload words. A `switch` on the tag |
| `addr_of` | `ref` for a function. An address in flat memory for data |
| `ptr_add` `ptr_sub`, `ptr_diff`, `ptrtoint` | `offset`, `address` and `sub` |
| `inttoptr`, `addrspacecast` | Nothing. There is one kind of pointer and no way from a word to it |
| `alloc` of kind heap, stack, arena | `alloc`, `slot`, library code over one large object |
| `load` `store` `copy` `fill` `cmpxchg` | `load_at` `store_at` `copy_at` `fill_at` `atomic_cas_at`, or the forms for flat memory |
| `cert_disjoint` `state_split` `state_merge` | `split`, `merge` |
| `state_split_sync` | `share`, with a declared [protocol](memory.md#protocols) |
| `trace` | `write`, or a foreign call |
| `call_indirect` `tailcall` `tailcall_indirect` | `call_ref` `tail` `tail_ref` |
| `br` `jmp` | `switch` `jump` |
| `unreachable`, `diverge` | `trap`, a block that jumps to itself |

### Recipes

`x > y` is `y < x`. `x <= y` is `(y < x) ^ 1`.

| Value | Recipe |
| --- | --- |
| `~a` | `a ^ -1` |
| Rotate left by b | `(a << b) \| (a >>u (0 - b))`. Counts are modulo the width, so 0 works too |
| Rotate right by b | `(a >>u b) \| (a << (0 - b))` |
| Swap the bytes of an `i32` | `(a << 24) \| (a >>u 24) \| ((a << 8) & 0xff0000) \| ((a >>u 8) & 0xff00)` |
| Overflow of r = a + b | Unsigned `r <u a`. Signed `(r <s a) != (b <s 0)` |
| Overflow of r = a − b | Unsigned `a <u b`. Signed `(r <s a) != (0 <s b)` |
| Overflow of a · b in 32 bits | Multiply as `i64`. Unsigned: the high half is not 0. Signed: extending the low half gives another number |

### Features

Instructions 102 to 229 of the old registry belong to
[features](later.md) that Lyren's lowering does not need.

| Old instructions | Instead |
| --- | --- |
| `range_from_int` `range_to_int` | Comparisons on a word |
| `alloc_try` | `alloc`, which always has the second edge |
| `slice_*` `span_*` `owned_span_*` `view_read`, `tuple_*` | A pointer and a length, one value for each element |
| `vec_*` | Library code |
| `thread_*`, `blocking_point`, `channel_*`, `tls_get` `tls_set` | Foreign calls, and library code with atomics |
| `future_*` `task_*`, `wake`, `suspend`, `cancel_checkpoint` | State machines |
| `handler_*`, `perform`, `resume`, `abort` | Direct calls, references, state machines |
| `fail`, `try` | A tag in the results and a `switch`, or an outcome |
| `region_*` | `split` and `merge` |
| `feature_test` | [`feature`](vectors.md#4-processor-features) and a `switch` |
| `v_*`, `mask_*` | [Vectors](vectors.md) |
| `dynamic_*` | Later: dynamic linking |
| `gc_*`; `throw`, `try_exc`, `landingpad`, `exception_tag` `exception_payload`, `resume_unwind` | Not used |

## 11. Traps

A run has one kind of trap. Its reason is a diagnostic that no program can read.
All sources are in the tables above:

| Source | Old code |
| --- | --- |
| Division by zero | T1 |
| Flat access, `copy`, `fill`, `copy_in`/`copy_out`, `flat` import range, or `wait`/`wake` outside memory; atomic or `wait`/`wake` at an unaligned address; `args_copy`/`environment_copy` with wrong size | T4 |
| `to_u`, `to_s` | T13 |
| Fault of a device | T16 |
| `enter` with too little room | T19 |
| `check` of 0, and the ending `trap` | T0, T22 |
| A trap in a foreign function | T17 |

The other old codes have no place any more.

| Old code | Now |
| --- | --- |
| T2, T3, T21, T38 | The operation has a result, or a comparison stands in front |
| T5 to T11, T14, T15, T23, T31 | The module is refused |
| T12 | A `switch` on the tag decides |
| T18 | The second edge of `alloc` |
| T20, T34, T35 | *Exhausted*, or the fuel of a tool |
| T24 to T30, T32, T33, T36, T37 | Belong to the features above |

## 12. Open points

| Question | State |
| --- | --- |
| Counting bits | A processor has one instruction, the masks take a dozen. Add `clz`, `ctz` and `popcnt` once a program shows the cost |
| Several threads with one shared grant | `split` divides by bytes. A form that gives both threads the same bytes is missing |
| Constants and globals as owned objects | No form yet. They live in flat memory |
| A pointer that is stored in memory | [Three ways](memory.md#9-pointers-in-memory) |
| References in memory | `W` has no `fn`. A closure inside of a data structure keeps a number, and a `switch` picks the function |
| A sum that stays a value and of which one alternative owns an object | Outcomes help only at a call. As a block input it needs one block for each alternative. In memory it waits for [shapes](memory.md#9-pointers-in-memory) |

[graph]: ../../graph/README.md#instructions
[refusals]: ../../graph/README.md#refusals
[l22]: ../../../lyren/.x/spec/22-memory.md#operations
