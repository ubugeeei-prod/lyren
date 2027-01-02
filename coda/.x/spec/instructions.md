# Instructions

[Contents](README.md) · [Overview](overview.md) · [Types](types.md) ·
[Memory](memory.md) · [Decisions](decisions.md)

Status: proposed. This page has every instruction that Coda needs for Lyren.
It replaces chapters 05 to 08, 10 and 36. The forms of step F5 are in
[vectors](vectors.md).

The forms are those of the [Wire v2 text](wire-v2-text.md#7-instructions-and-terminators).
The column **In** names the step of the [order of work](overview.md#7-order-of-work) that
brought a form, and `main` stands for those before F0. The [graph package][graph] reads
them all, apart from these:

| Form | Answer of the tools |
| --- | --- |
| `fma` | Reserved for a future extension. No encoding or text form yet |
| `W` = `ptr` | T4, D6 |
| `vld`, `vst` | `unsupported profile`, except in the [tools](types.md#22-device-mappings) that read a mapping |

The [Wire v2 decisions](roadmap.md#remaining-forms) distinguish planned additions
from forms excluded by design.

What the interpreter, the compilers and the lowerers do with a form stands on its page:
[floats](../../graph/floats.md), [references](../../graph/references.md),
[atomic forms](../../graph/atomics.md), [threads](../../graph/threads.md) and
[owned memory](../../graph/owned.md).

## 1. Rules for all of them

1. An operand is an earlier value that dominates its use, or a literal.
2. The table gives all inputs. Another type is G2. Another number of them is T3 in a
   text, and G3 for the inputs of a function or a block. In a module the bytes behind an
   operation are its operands, so a missing one shows as the fault of what follows.
3. Each input has exactly one answer: the results, or a trap where the table names
   one. A trap comes before any effect of its instruction.
4. All integers are words without a sign. A `u` or `s` at the end of its name says
   how an operation reads them.
5. A value of type `state` or `own` is linear: each path uses it exactly once.
6. Instructions of sections 2 and 3 can move freely if they cannot trap. Actions of
   section 5 keep their order, and so do calls.

`T` is `i32` or `i64`, `F` is `f32` or `f64`. Letters `a b c` are values, `p q`
pointers, `s t` states, `n` a word for a length. Both operands of a pair have
one type.

## 2. Words

| Form | Result | Meaning | Trap | In |
| --- | --- | --- | --- | --- |
| `n:i32` | `i32` | The word n, −2^31 to 2^31 − 1. An operand and no instruction | | main |
| `n:i64` | `i64` | The word n, −2^63 to 2^63 − 1. An operand too | | main |
| `a + b` `-` `×` | `T` | Modulo the width | | main |
| `a mul_high_u b` | `i64` | The upper half of the whole product without a sign | | main |
| `a ÷u b` `remu` | `T` | Quotient and remainder | b is 0 | main |
| `a ÷s b` `rems` | `T` | Toward zero. Minimum by −1 gives the minimum, remainder 0 | b is 0 | main |
| `a & b` `\|` `⊕` | `T` | Each bit | | main |
| `a ≪ b` `≫u` `≫s` | `T` | Count b modulo the width. `≫s` copies the sign | | main |
| `a = b` `≠` `<u` `<s` | `i32` | 1 or 0 | | main |
| `wrap a` | `i32` | Low half of an `i64` | | main |
| `zext a` `sext a` | `i64` | The number of an `i32` | | main |

Lyren `quot` and `rem` map directly to `÷s` and `rems`, while floored `div` and
`mod` add the opposite-sign remainder adjustment of [chapter 16](../../../lyren/.x/spec/16-division.md).
Lyren fails with typed failures (`zero_divisor`, `invalid_shift`, `bounds`,
`out_of_range`, `oom`) rather than trapping; the lowering
[compares first](overview.md#4-how-lyren-reaches-words-calls-and-branches), so no safe
Lyren program reaches a trap or shift modulo.

## 3. Floats

| Form | Result | Meaning | Trap | In |
| --- | --- | --- | --- | --- |
| `1.5:f32`, `f64#0x7ff8000000000000` | `F` | The float, or the one with these bits. An operand and no instruction | | F1 |
| `a +. b` `-.` `×.` `÷.` | `F` | Exact result rounded once | | F1 |
| `√ a` | `F` | The same. −0 stays −0 | | F1 |
| `fma` of a, b, c | `F` | a · b + c rounded once | | No tool |
| `a =. b` `<.` `≤.` | `i32` | 1 or 0. 0 if a or b is a NaN. −0 equals 0 | | F1 |
| `bits a`, `fbits a` | `T`, `F` | The same bits. 32 with 32, 64 with 64 | | F1 |
| `u2f.F a` `s2f.F a` | `F` | The nearest float of a word | | F1 |
| `widen a`, `narrow a` | `f64`, `f32` | Exact, and the nearest float | | F1 |
| `f2u.T a` `f2s.T a` | `T` | Toward zero | Nonfinite input or rounded integer outside the range of `T` | F1 |

Except for [conversion to an integer](extensions.md#f1), rounding is to
nearest, ties to even. A NaN that an operation produces is the
positive quiet NaN with only the high fraction bit set. A division by zero gives an
infinity or a NaN and never traps.

Wire v2 has no `fmuladd`. The producer resolves the contraction permission of
[Lyren's `fast` profile](../../../lyren/.x/spec/15-numeric.md) before writing the
module and records the choice in build evidence. Only a single-use product
immediately consumed by a same-format addition qualifies, with no observable
intermediate, checked flags or effect boundary. The producer emits either the
two operations or a single `fma` when supported. An explicit `fma` always requires
one rounding, using an exact helper if needed. Separate operations keep both
roundings. In [the binary32 example](../../../lyren/.x/spec/14-data.md#approximation-and-mathematical-evidence)
the fused result is 1 and the separate result is 0. Neither choice relaxes the NaN rule.

Explicit non-default rounding modes, checked IEEE exception flags, and
bounds-checked float-to-int conversions (`fail out_of_range`) are lowered by the front
end with comparisons or library routines.

## 4. Calls

| Form | Result | Meaning | Refused | In |
| --- | --- | --- | --- | --- |
| `@f(a, ...)` | Results of f | Calls a function of the module or of the import list | Nothing has the name (T8, D8), another number of names in front (T12), a function with outcomes G3 | main |
| `&@f` | `fn(in...) → out` | A reference to f, never null | Nothing has the name (T8, D8), an import G10 | P2 |
| `(r)(a, ...)` | Results of the type | Calls it | r is no reference G2 | P2 |

A reference comes only from `&@f`, so its signature is always right and the call
adds no trap of its own. Nothing turns a word into a reference.

A call can [lend a part](memory.md#6-lending-to-a-call) of its `state`.

### Outcomes

A function can end in several ways with other results. Its results are then
`(t, ...) | (u, ...)`, with two outcomes at least. They count from 0.

- Every return of it names the outcome, as in `← #0 a`.
- A call of it is the ending [`invoke`](#8-endings). It has one edge for each outcome.
  The edge gives its own operands first and then the results of this outcome, like
  `alloc`.
- `⇒` to it needs the same outcomes in the same order.

So `box x` returns a pointer and its `own`, or only the `state` for `fail oom`. No edge
has to bring an object that does not exist. Failures without an object can stay a tag
among the results.

## 5. Flat memory and other actions

Addresses are `i32` without a sign. All bytes have a value from the start. A module
without the line `memory` or `room` that one of these needs is G7. A length n is an
`i32` without a sign. `mcpy` and `mfill` compare the whole range first, so a trap has
written nothing. A length of 0 is fine up to the end of the memory and traps behind it.
The word of an atomic form is an `i32` for `i8`, `i16` and `i32`, and an `i64` for
`i64`. An `f32` or `f64` goes through `bits` and `fbits`. `wait` can also give 0
without a wake, so the program compares again. [Host](host.md) has start data, imports
and the rules for threads.

| Form | Result | Meaning | Trap | In |
| --- | --- | --- | --- | --- |
| `ld8 [a]` `ld32` | `i32` | The byte, or four bytes, lowest first | Outside the memory | main |
| `st8 [a], b` `st32` | | Writes them | Outside the memory | main |
| `ld16 [a]`, `ld64 [a]` | `i32`, `i64` | Two bytes with zeros above, eight bytes | Outside the memory | main |
| `st16 [a], b` `st64` | | The low two bytes of an `i32`, an `i64` | Outside the memory | main |
| `mcpy [to], [from], n` | | n bytes as through a buffer | A range leaves the memory | main |
| `mfill [a], b, n` | | n times the low byte of b | The range leaves the memory | main |
| `ald.W.order [a]` | word | As in [section 7](#7-atomic-volatile-and-device-access) for `W` in `i8`, `i16`, `i32`, `i64` (never `ptr`), like the next three | Outside, or a is no multiple of the width | F3 |
| `ast.W.order [a], b` | | | The same | F3 |
| `armw.op.W.order [a], b` | old word | `xchg` `add` `sub` `and` `or` `xor` `min_u` `max_u` `min_s` `max_s` | The same | F3 |
| `acas.W.yes.no [a], b, c` | old word, `i32` | Writes c and gives 1 if the old word is b | The same | F3 |
| `fence.order` | | All orders but `rlx` | | F3 |
| `spawn @f(a, ...)` | `i32` | Starts a [thread](host.md#4-threads) that runs f and gives its handle, or 0 if there is no place for one | | F3 |
| `join h` | | Waits until the thread of the handle h has ended | h is no handle, or was joined before | F3 |
| `wait [a], b, t` | `i32` | Atomic load of `i32` at a; sleeps while equal to `i32` b, up to `i64` t nanoseconds (without end if t < 0). 0 after a wake, 1 if `*a != b`, 2 after timeout | Outside, or a is no multiple of 4 | F3 |
| `wake [a], n` | `i32` | Wakes up to unsigned `i32` n threads waiting at a, and gives their number | The same | F3 |
| `read` | `i32` | Next byte of the input, −1 at its end | | main |
| `write a` | | Low byte of a to the output | | main |
| `chk a` | | Nothing if a is not 0 | a is 0 | main |
| `spend n` | | Takes n units of the budget. If they are missing the run is *exhausted*, which is no trap | | main |
| `enter n`, `leave n` | | Takes and gives back n bytes of the room for frames | Fewer are left | main |
| `room` | `i32` | Bytes that are left | | main |

[`send` and `stop`](../../graph/README.md#actions) are not in this table, since the
[imports](host.md#3-imports-and-exports) can say the same.

## 6. Owned memory

A separate space of objects. [Memory](memory.md) explains it.
Nothing here traps except the flat side of `cpy_in` and `cpy_out`: whatever is not
proved is refused, and data without a proof lives in flat memory.

| Form | Result | Meaning | Needs from s | In |
| --- | --- | --- | --- | --- |
| `slot size@align, s` | `ptr` `own` `state` | An object in the frame, bytes without a value | | F2 |
| `free p, o, s` | `state` | Ends the object of o. p is the pointer that came with o | All grants of the object | F2 |
| `off p, n` | `ptr` | p plus `i64` n modulo the target pointer width (2^64 native, 2^32 Wasm/board), same object, no check | | F2 |
| `addr p` | `i64` | The address. Nothing leads back | | F2 |
| `ld.W@align [p], s` | word, `state` | Reads. `i8` and `i16` give an `i32` with zeros above | `r`, bytes with values | F2 |
| `st.W@align [p], a, s` | `state` | Writes the low bits of a (`i32` for `i8`/`i16`/`i32`). The bytes have values now | `w` | F2 |
| `cpy_at [to], [from], n, s` | `state` | `i64` n bytes as through a buffer, so an overlap is harmless | `r` and `w` | F2 |
| `fill_at [p], a, n, s` | `state` | `i64` n times the low byte of `i32` a | `w` | F2 |
| `cpy_in [a], [p], n, s` | `state` | `i64` n bytes from p to flat `i32` a; checks `(u64)a + n <= flat_bytes` | `r`, bytes with values | F2 |
| `cpy_out [p], [a], n, s` | `state` | `i64` n bytes from flat `i32` a to p; checks `(u64)a + n <= flat_bytes` | `w` | F2 |
| `split s, p, n` | `state` `state` | The grants for `i64` n bytes from p on, and the rest | Those bytes | F2 |
| `merge s, t` | `state` | The union | No overlap | F2 |

`W` in step F2 is `i8`, `i16`, `i32`, `i64`, `f32`, or `f64`, and with the vectors of F5
also `v128`. A `ptr` may address an object but cannot be the width of a load or
store. Use [shapes](memory.md#9-pointers-in-memory) for links. `size` and `align` are
literals, and `align` is a power of two. The `own` of a `slot` stays in its function.
`free` refuses an object that an import has to end.
`alloc` can fail and is therefore an [ending](#8-endings).

For each access the verifier shows that the object lives, that the range is
granted, that a read finds values and that the address is aligned. The rules for a
bound are in [memory](memory.md#how-a-bound-is-shown).

## 7. Atomic, volatile and device access

| Form | Result | Meaning | Orders | In |
| --- | --- | --- | --- | --- |
| `ald_at.W.order [p], s` | word, `state` | | `rlx` `acq` `sc` | F3 |
| `ast_at.W.order [p], a, s` | `state` | | `rlx` `rel` `sc` | F3 |
| `armw_at.op.W.order [p], a, s` | old word, `state` | op is `xchg` `add` `sub` `and` `or` `xor` `min_u` `max_u` `min_s` `max_s` | all five | F3 |
| `acas_at.W.yes.no [p], a, b, s` | old word, `i32`, `state` | Writes b and gives 1 if the old word is a. Else only reads and gives 0 | Pairs below | F3 |
| `share s`, `unshare s` | `state` | Makes the grants of s shared, and exclusive again | | F3 |
| `vld.W [$map + c + i]` | word | [Flat mapping and offsets](extensions.md#flat-f3), observable exactly once | none | F3 |
| `vst.W [$map + c + i], a` | | The same, with a word to store | none | F3 |

- The five orders are `rlx`, `acq`, `rel`, `ar` and `sc`: relaxed, acquire, release, both
  of them, and one order for all threads. What they mean is the [memory model of Lyren][l22].
- An atomic `W` is `i8`, `i16`, `i32`, or `i64`, aligned to its size. Neither
  owned nor flat memory allows `ptr` as an atomic width. A narrow result has zeros above.
- `no` is the order after a failure: `rlx` always, `acq` if `yes` is `acq`, `ar` or
  `sc`, and `sc` only with `sc`.
- A compare-and-swap never fails for equal words. It does not notice a word that was
  changed and changed back. For `i8` and `i16` only the low bits of a and b count.
- `fence` is an action and needs no `state`. No access to either memory moves across it.
- Atomic access needs a shared grant, and a shared grant allows nothing else. So
  a valid module has no data race in owned memory.
- Volatile access names a [mapping](types.md#22-device-mappings) directly.
  No `memory` line is required. For `i8`, `i16`, `i32`, `i64` let w be
  1, 2, 4, 8 bytes respectively. Check direction and permitted width.
  For size n require w ≤ n, c ≤ n − w and c a multiple of w. A violation
  is G7 at the instruction. These checks include unreachable code.
- At run time require unsigned i ≤ n − w − c and i a multiple of w.
  Otherwise trap before touching the device. This applies even when
  the value operand is a literal. Access base + c + i once in bus
  byte order. The word is `i64` for eight bytes and `i32` otherwise.
  Zero-extend narrow reads and write only the low bits. A device fault
  traps without retry. Volatile access orders nothing between threads.

## 8. Endings

| Form | Meaning | Refused | In |
| --- | --- | --- | --- |
| `← a, ...` | Leaves with the results | Another number of them G3 | main |
| `← #k a, ...` | Leaves with outcome k | No such outcome, or a function without outcomes, G3 | F2 |
| `→ ^block(a, ...)` | Continues there. All operands are read before an input is set | No such block (T8, G4), or block 0, G4 | main |
| `? a { n ↦ ^block(a, ...), ..., _ ↦ ^block(a, ...) }` | The edge whose n is the `i32` a, else the last | Cases do not ascend: T10. A module has the steps between them, so D5 if one leads past 2^31 − 1. G5 in a graph that a pass has made | main |
| `⇒ @f(a, ...)` | Calls f in the same frame, always | Other results or an import G6 | main |
| `⇒ (r)(a, ...)` | The same through a reference | Other results G6 | P2 |
| `alloc n@align, s { ok ↦ ^block(a, ...), err ↦ ^block(a, ...) }` | Asks for n bytes. The first edge adds `ptr`, `own`, `state` behind its operands, the second `state`. An object of 0 bytes is allowed. A request above 2^63 − 1 bytes takes the second edge | | F2 |
| `invoke @f(a, ...) { 0 ↦ ^block(a, ...), ... }` | Calls f and continues at the edge of its [outcome](#outcomes) | Another number of edges, or f has no outcomes, G3 | F2 |
| `invoke (r)(a, ...) { ... }` | The same through a reference | The same | F2 |
| `⊥` | Stops the run | | main |

A branch is a `?` with one case. The tables below call it `switch`. Different edges are
different paths, so each of them passes the `state` on.

## 9. What is refused

A tool answers with one line. The first letter says who found the fault:

| Code | Fault of | Table |
| --- | --- | --- |
| T1 to T14, as `T5@58` | The text, at a byte of it | [Assembler](../../graph/asm.md#answers) |
| D1 to D10, as `D3@19` | The bytes of a module, at one of them | [Reader](../../graph/wire.md#answers) |
| G1 to G7 and G9 to G16, as `G2@sum.3.1` | The graph, at a function, a block and an instruction | [Graph][refusals] |
| F3 to F16, as `F12@get.0.1` | Owned memory, at the same kind of place | [Verifier](../../graph/owned.md#rules-of-ownership) |

A text and a module get the same G and F codes, since the assembler asks the verifier
before it writes. Lines that begin with `unsupported` are no verdict about the module.
These are the reasons for owned memory. The last column is the number of the old registry.

| Reason | Code | Old code |
| --- | --- | --- |
| A linear value is used twice, | F3 | V603, V604, V605 |
| or on some path never | F4 | V603, V604, V605 |
| Two states at a `merge` overlap, or an edge or a return brings other grants than the list says | F6 | V606 |
| A range in a list is not proved to have `from` ≤ `to` ≤ 2^63 − 1 | F6 | V606 |
| Two ranges that a call lists overlap, and one of them is `rw`, `w` or shared | F6 | V606 |
| [Two names](memory.md#two-names-for-the-same-bytes) share a byte in a result or in the inputs of a block, or one of two names that a call reads does not come back | F6 | V606 |
| The access is not proved to be: aligned, | F8 | V608 |
| on bytes with values, | F10 | V610 |
| inside its object, | F11 | V611 |
| granted by the state, also for a range that a call lists and with the mode that the access needs, | F12 | V612 |
| to a living object | F13 | V613 |
| `free`, or a call of an import with an `own`, without grants to write the whole object. `free` with a pointer that is not the one of its `own`, or for an object of an import | F15 | V615 |
| The `own` of a `slot` leaves its function | F16 | |
| Invalid static offset, width or direction in a mapping | G7 | V618 |
| An order that section 7 does not list for the form | G11 | V619 |
| A type or an operation that it does not list | T4, D6 | V620, V621 |

A place in a list that is no pointer or no word is G2. One that does not exist is T8 in a
text and D8 or G1 in a module. A second `free` needs no reason of its own, since `own` is
linear.

## 10. What has no instruction

A form exists only if others cannot say the same without loss. These operations
of the old chapters are written with the forms above. The [recipes](#recipes)
have been compared with the definition in the upstream interpreter.

| Old instruction | Written as |
| --- | --- |
| `udiv` `urem` `sdiv` `srem`, `lshr` `ashr` | `÷u` `remu` `÷s` `rems`, `≫u` `≫s` |
| `icmp` with `eq` `ne` `ult` `slt` | `=` `≠` `<u` `<s`. Pointers are compared by `addr` |
| `not`, `icmp` with `ule` `sle` `ugt` `uge` `sgt` `sge` | Recipes |
| `select`, `umin` `umax` `smin` `smax` | A `switch` with both edges to one block |
| `rotl` `rotr`, `bswap` | Recipes |
| `uadd_with_overflow` `usub_with_overflow` `umul_with_overflow` `sadd_with_overflow` `ssub_with_overflow` `smul_with_overflow` | The operation and a recipe |
| `ctlz` `cttz` `ctpop` `bitreverse` | Shifts and masks. See [open points](#12-open-points) |
| `trunc` `zext` `sext`, `bitcast` | `wrap`, `zext`, `sext`, masks. `bits` and `fbits` |
| `fneg` `fabs` `copysign` | `⊕`, `&`, `\|` on the bits |
| `fcmp`, 14 predicates | `=.`, `<.`, `≤.` with operands swapped or the result inverted |
| `frem` `fceil` `ffloor` `ftrunc` `froundeven` | Library code |
| `fptrunc` `fpext` `fptoui` `fptosi` `uitofp` `sitofp` | `narrow` `widen` `f2u` `f2s` `u2f` `s2f` |
| `struct_make` `struct_extract` `struct_insert`, `array_make` `array_extract` `array_insert` | One value for each field |
| `enum_make` `enum_tag` `enum_payload` | A tag and the payload words. A `switch` on the tag |
| `addr_of` | `&@f` for an internal reference, a flat address for data. Only [a C export](host.md#32-exports-with-a-signature) can supply a machine code address, also with `addr_of @f` |
| `ptr_add` `ptr_sub`, `ptr_diff`, `ptrtoint` | `off`, `addr` and `-` |
| `inttoptr`, `addrspacecast` | Nothing. There is one kind of pointer and no way from a word to it |
| `alloc` of kind heap, stack, arena | `alloc`, `slot`, library code over one large object |
| `load` `store` `copy` `fill` `cmpxchg` | `ld` `st` `cpy_at` `fill_at` `acas_at`, or the forms for flat memory |
| `cert_disjoint` `state_split` `state_merge` | `split`, `merge` |
| `state_split_sync` | `share`, with a declared [protocol](memory.md#protocols) |
| `trace` | `write`, or a foreign call |
| `call_indirect` `tailcall` `tailcall_indirect` | `(r)(a)` `⇒ @f(a)` `⇒ (r)(a)` |
| `br` `jmp` | `?` `→` |
| `unreachable`, `diverge` | `⊥`, a block that jumps to itself |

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
| `feature_test` | [`cpu`](vectors.md#4-processor-features) and a `switch` |
| `v_*`, `mask_*` | [Vectors](vectors.md) |
| `dynamic_*` | Later: dynamic linking |
| `gc_*`; `throw`, `try_exc`, `landingpad`, `exception_tag` `exception_payload`, `resume_unwind` | Not used |

## 11. Traps

A run has one kind of trap. Its reason is a diagnostic that no program can read.
All sources are in the tables above. The numbers in this section are those of the old
registry, not codes of the assembler:

| Source | Old code |
| --- | --- |
| Division by zero | T1 |
| Flat access, `mcpy`, `mfill`, `cpy_in`/`cpy_out`, `flat` import range, or `wait`/`wake` outside memory; atomic or `wait`/`wake` at an unaligned address; `args_copy`/`environment_copy` with wrong size | T4 |
| `f2u`, `f2s` | T13 |
| Fault of a device | T16 |
| `enter` with too little room | T19 |
| `chk` of 0, and the ending `⊥` | T0, T22 |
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
