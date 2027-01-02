# Atomic forms

[Coda graphs](README.md)

An atomic form reads or writes a word of the memory in one piece and says how it orders the
accesses around it. Together with [threads](threads.md) this is the profile
[Flat F3](../.x/spec/extensions.md#flat-f3) without [volatile access](wire.md#device-mappings). The verifier,
the interpreter, the passes, the [compilers for WebAssembly](#in-webassembly)
and the lowerers for all processors but the [Cortex-M3](#on-a-processor) know
these atomic forms.

```text
coda 2 {
  memory 1
  export @main
  @main(%0: i32) → i32 {
  ^0:
    → ^1
  ^1:
    %1, %2 := acas.i32.acq.rlx [0:i32], 0:i32, 1:i32
    ? %2 { 0 ↦ ^1, _ ↦ ^2 }
  ^2:
    %3 := ld32 [4:i32]
    %4 := %3 + %0
    st32 [4:i32], %4
    ast.i32.rel [0:i32], 0:i32
    ← %4
  }
}
```

`main` takes the lock at address 0, adds its input to the word at 4 and gives the lock back.
With the input 7 it returns 7.

## Form

| Form | Inputs | Result |
| --- | --- | --- |
| `%r := ald.W.order [a]` | An address | The word there |
| `ast.W.order [a], b` | An address and a word | No result. Writes b |
| `%r := armw.op.W.order [a], b` | The same | The word that was there. Writes what op makes of it and b |
| `%old, %ok := acas.W.yes.no [a], b, c` | An address and two words | The word that was there, and an `i32`. If the word is b, writes c and gives 1. Else writes nothing and gives 0 |
| `fence.order` | | No result. Orders the accesses before and behind it, and touches none |

- W is `i8`, `i16`, `i32` or `i64`. The words are `i64` for `i64` and `i32` for the
  others. Of an input only the low bits of the width count, also in the comparison, and a
  narrow result has zeros above. The lowest byte comes first.
- op is `xchg`, which writes b, or `add`, `sub`, `and`, `or` or `xor`. The result
  is taken modulo the width.
- op can also be `min_u`, `max_u`, `min_s` or `max_s`, which write the smaller or the
  larger one of the word and b. Those with `_s` take the highest bit of the width as a sign. If
  the word that was there is the one, it is written again. So the form is always a write, with
  what its order says about one.
- The address is an `i32` without a sign and has to be a multiple of the bytes of W. Another
  one traps, and so does a word that leaves the memory. The address is looked at before
  anything is read or written, so a trap has changed nothing.
- A compare-and-swap never fails for equal words. It does not notice a word that was changed
  and changed back.
- All forms but `fence` need a `memory` line.

## Orders

What an order means is the [memory model](../../lyren/.x/spec/22-memory.md) of Lyren.
The text writes `relaxed`, `acquire`, `release`, `acq_rel` and `seq_cst` as `rlx`, `acq`,
`rel`, `ar` and `sc`.

| Form | Orders |
| --- | --- |
| `ald` | `rlx`, `acq`, `sc` |
| `ast` | `rlx`, `rel`, `sc` |
| `armw` | `rlx`, `acq`, `rel`, `ar`, `sc` |
| `fence` | `acq`, `rel`, `ar`, `sc` |

`acas` has two of them. The first is for a run that writes, the second for one that only
reads.

| `yes` | `no` |
| --- | --- |
| `rlx`, `rel` | `rlx` |
| `acq`, `ar` | `rlx`, `acq` |
| `sc` | `rlx`, `acq`, `sc` |

## Refusals

These come beside the [others](README.md#refusals).

| Code | Reason |
| --- | --- |
| T4 | A width, an order or an operation that is not a word of this page. In a `.cw` module it is D6 |
| G2 | An address that is no `i32`, or a word of another type than W has |
| G7 | A form other than `fence` in a module without memory |
| G11 | An order that the form does not permit, or a pair of them |

The order is looked at first (G11), then the memory (G7) and then each input (G1, G2).

## In the interpreter

Each load gives the last word that was written, whatever its order is. A run therefore shows
the values and the traps but never a weak outcome. The orders count where the interpreter
looks for a [race](threads.md#in-the-interpreter) between threads. Each form is one
step. An `armw` with `and`, `or` or `xor` counts for as much
[work](README.md#run-a-module) as the plain operation.

## In the passes

No pass drops, joins, shares or moves an atomic form or a fence, whatever its order is and
whether anybody reads its result or not. None adds one to a path that did not have it.

| Pass | With atomic forms |
| --- | --- |
| `loads` | Forgets the memory at each of them, also at a relaxed one and at a `fence`. So no plain load takes a word from in front of it, and none takes the word that it read or wrote |
| `given` | Takes no number from the memory over one, neither in front of the call nor behind it |
| `dead`, `pure` | A function with one of them acts, so each call of it stays. The form itself stays, too |
| `share` | Two equal ones stay two |
| `charges` | Joins no `spend` and no `enter` over one, as with a store |
| `hoist` | Leaves each where it is. What only computes can leave a loop with one |
| `thread` | Lets no jump go through a block with one, so none is copied |
| `inline`, `embed` | Write a function with one in the place of its call, in the same order |

## In WebAssembly

`compile` and `compile_wasi` write the instructions of the
[proposal for threads](https://github.com/WebAssembly/threads), so an engine for such a module
needs it. Each of them is `seq_cst`, whatever order the form states.

| Form | Instruction |
| --- | --- |
| `ald`, `ast` | `atomic.load` and `atomic.store` of the width. A narrow load ends in `_u` |
| `armw` | `atomic.rmw` with the same operation. For `min` and `max` a loop, see below |
| `acas` | `atomic.rmw.cmpxchg` returns the old word. An equality test gives the success flag without reading memory again |
| `fence` | `atomic.fence` |

For `i8` and `i16`, `cmpxchg` wraps the expected word b to the access width before
comparing it and returns the old word with zeros above. The separate `i32.eq` compares
all 32 bits, so the compiler masks b to the same width for that test. For example, if
the byte is 255 and b is -1, the exchange succeeds and the flag must be 1.

The proposal has no instruction for the smaller or the larger word. The code loads the word and
then goes round `cmpxchg`, which writes the one that is wanted, until the word there is the one
that was compared. A signed comparison of an `i8` or `i16` shifts both to the upper end of 32
bits first, and the exchange takes only the bits of the width.

The instruction itself traps for an address that is no multiple of the width, and for a word
that leaves the memory. Behind the memory of `compile_wasi` lies a page for the exchange with
the host, so there the code compares the address with the end first.

The memory is not `shared`, which these instructions do not need. A host with threads cannot
share it, and that comes with a compiler for the [forms that start one](threads.md#the-other-tools).

## On a processor

The programs for x86-64, aarch64, riscv64, loongarch64, ppc64le and s390x have these
forms. Where a target binds imports, two processes that share the memory through an
[import](imports.md) see each other's accesses as the orders say.

| Form | x86-64 | aarch64 | riscv64 | loongarch64 | ppc64le | s390x |
| --- | --- | --- | --- | --- | --- | --- |
| `ald` | `mov` | `ldr`, or `ldar` if it is not `rlx` | Plain load with `fence` (`r,rw`, and `rw,rw` in front for `sc`) | Plain load with `dbar 0` | Plain load with `lwsync` (and `sync` in front for `sc`) | Single-access load (`llgc`, `llgh`, `llgf`, `lg`) and byte-swap |
| `ast` | `mov`, or `xchg` for `sc` | `str`, or `stlr` if it is not `rlx` | Plain store with `fence` (`rw,w`, and `rw,rw` behind for `sc`) | Plain store with `dbar 0` | Plain store with `lwsync` or `sync` in front | Byte-swap, single-access store (`stcy`, `sth`, `st`, `stg`), and `bcr 14, 0` for `sc` |
| `armw` | `xchg` or `lock xadd`. For `and`, `or`, `xor`, `min` and `max` a loop with `lock cmpxchg`. If nobody reads the old word of the first three, the operation itself with `lock` | A loop with `ldaxr` and `stlxr` | A loop with `lr.{w,d}.aqrl` and `sc.{w,d}.aqrl` (masked 32-bit word for i8/i16) | A loop with `ll.{w,d}` and `sc.{w,d}` between `dbar 0` (masked 32-bit word for i8/i16) | A loop with `l{b,h,w,d}arx` and `st{b,h,w,d}cx.` with `lwsync`/`sync` | A loop with `cs`/`csg` and byte-swapping (masked big-endian lane for i8/i16) |
| `acas` | `lock cmpxchg` | The same loop, which ends if the word is another one | The same loop, which ends if the word is another one | The same loop, which ends if the word is another one | The same loop, which ends if the word is another one | One `cs`/`csg` for i32/i64, or the same masked `cs` loop for i8/i16 |
| `fence` | `mfence` for `sc`, or else nothing | `dmb ishld` for `acq`, or else `dmb ish` | `fence r, rw`, `fence rw, w` or `fence rw, rw` | `dbar 0` | `sync` for `sc`, or else `lwsync` | `bcr 14, 0` for `sc`, or else nothing |

`min_u`, `max_u`, `min_s` and `max_s` take the loop of each target. No code uses the
instructions for them of later versions (`ldumin` of aarch64, `amominu` of riscv64, `ammin` of
loongarch64). Between the load and the store stand a comparison and a choice: `cmovcc` on
x86-64, `csel` on aarch64, and a branch over one move on the others. A narrow word is compared
at the upper end of a register there, so the bits above the width do not count.

An address that is no multiple of the width traps before the access, as one outside of the
memory does. An entry for C has no memory, so the [library form](../arch/aarch64/README.md#object-file)
of aarch64 refuses a module with an atomic form. The pages of [x86-64](../arch/x64/README.md#atomic-forms),
[aarch64](../arch/aarch64/README.md#atomic-forms), [riscv64](../arch/riscv64/README.md#atomic-forms),
[loongarch64](../arch/loongarch64/README.md#atomic-forms), [ppc64le](../arch/ppc64le/README.md#atomic-forms)
and [s390x](../arch/s390x/README.md#atomic-forms) have the details.

## The other tools

| Tool | Answer |
| --- | --- |
| `narrow` and the lowerer for the Cortex-M3 | `unsupported instruction`, also in a function that nothing calls |

[kinds.lyr](kinds.lyr) gives this answer as it does for [floats](floats.md#the-other-tools).

## In the cells

An atomic form has a cell for its terms behind the operation, and then its values.
[orders.lyr](orders.lyr) packs the width, the orders and the operation into it and says which
orders a form permits. `code.terms` has the cell. The upper byte of the operation has the type
of the words. The form is `words.atomic`, and a compare-and-swap defines two values.
[`wait` and `wake`](threads.md#sleep) have this form too, always with the terms of a relaxed
`i32`. So whatever holds for an atomic form in a pass holds for them.

## Not yet

- **Volatile access on other targets.** [Flat F3](../.x/spec/extensions.md#flat-f3) uses a
  declared device mapping and checked offsets. The [passes](wire.md#in-the-passes) keep each
  access, and programs for a [board](wire.md#on-a-board) make it. The compilers and the other
  lowerers report `unsupported profile` for a module with a [mapping](wire.md#device-mappings).
- **The Cortex-M3 lowerer.** It passes on [atomicless.lyr](../machine/atomicless.lyr) and
  refuses atomic forms via `kinds.lyr`. Any future target that adds atomics has to check
  the address before the access and keep each order or a stronger one; no instruction may
  be read twice or moved over a form where the order forbids it.
