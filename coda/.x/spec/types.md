# Modules, types, layout, values and limits

[Contents](README.md) · [Overview](overview.md) · [Instructions](instructions.md) ·
[Memory](memory.md) · [Verification](verification.md) · [Machine](machine.md)

Status: proposed. This page says what a module can hold besides its instructions. It
replaces chapters 02, 03, 04 and 17 and section 12 of the registry.

The column **In** is that of the [instructions](instructions.md): `main` stands for what was
there before F0, and F0 to F5 and P2 are steps of the [order of work](overview.md). The
[graph package][graph] reads all of it but [protocols](memory.md#protocols) and the signature
of C behind an export.

## 1. Rules for all of them

1. A module is [Wire v2](wire-v2-binary.md), and the pages show its
   [text](wire-v2-text.md). An addition is a type, an instruction, an ending or a section.
2. A reader that does not know a form refuses the module. An unknown word is T4 in a text.
   In a module an unknown operation is D6, an unknown type D8, an unknown section D4 and an
   unknown bit of the profile D1. For a form that the format has and a tool does not, the
   answer begins with `unsupported`.
3. A type has no name of its own. A module writes each one once and uses its number, as a
   text can with `#k`. Two types are equal if they have the same form with equal parts. There is no subtype and no
   silent conversion.
4. The verifier sees words, floats, pointers, tokens and references. Records, sums,
   arrays and strings are the business of the front end, which writes their fields as
   values and their places as numbers.
5. A module says nothing about its target, its features, its name or its debug
   information. A lowering gets the target beside the module.

## 2. Parts of a module

| Part | Contents | In |
| --- | --- | --- |
| `coda 2` | The version. A module of bytes has it in its [header](wire-v2-binary.md) | main |
| `memory` | Pages of flat memory. Only for a module that loads or stores | main |
| `room` | Bytes for frames. Only with `enter`, `leave` or `room` | main |
| `export` | Names of functions of the module | main |
| `@name(inputs) → results { ... }` | A function with its blocks | main |
| `^id(inputs):` | A block: its inputs, then instructions and one ending | main |
| `data`, `imp`, the C signature of an export | [Host](host.md) | F0 |
| `!need(...)` of a function | [Features of the processor](vectors.md#4-processor-features) | F5 |
| `shape` | [Trees](wire-v2-records.md#shapes) | F4 |
| `map`, `proto` | Device mappings of [section 2.2](#22-device-mappings), and [protocols](memory.md#protocols) | F3 |

The [notation](wire-v2-text.md#5-module-declarations) fixes the order of the lines and the
rule for names. A module without a form that needs a line leaves it out, as with `memory`
and `room`.

### 2.1 Imports and exports

[Host](host.md#3-imports-and-exports) has their form and their types. Only functions are
imported and exported, and data crosses as an address. An import cannot be exported, but
a function that calls it can. How a target passes the values is written in
[machine](machine.md#52-conventions-at-a-c-boundary) and [wasm](wasm.md). An import
whose code comes at run time is [dynamic linking](later.md).

With step F2 a boundary can also have `ptr`, `own` and `state`, see
[owned memory at the boundary](host.md#34-owned-memory-at-the-boundary).

### 2.2 Device mappings

A mapping names a fixed range of device registers, permitted widths, direction
and bus order. Sort mappings by address. Ranges must be nonempty, disjoint
and nonwrapping, so base plus size is at most 2^64 − 1. Align the base to the
widest allowed access and the declared alignment. [Flat F3](extensions.md#flat-f3) distinguishes static refusal from
a dynamic trap. No owned pointer or grant is needed. The
[records](wire-v2-records.md#other-sections) have mappings and protocols.
`verify`, `evaluate`, `coda_asm`, `coda_dis`, `optimize`, `narrow` and the lowerer
for a [board](../../graph/wire.md#on-a-board) read mappings. Every other tool
answers `unsupported profile`, since it has no device. A text with
`proto` gets that answer from all of them.

### 2.3 What has no form

These declarations of the old chapters have no form.

| Old declaration | Now |
| --- | --- |
| Module name, feature set | Nothing. A reader knows a form or refuses it |
| Target descriptor | An input of the lowering, see [machine](machine.md) |
| Memory profile | Each atomic instruction has its order, each grant says if it is shared, and a mapping admits volatile access |
| Address spaces | Flat memory and owned memory. Only `copy_in` and `copy_out` move bytes between them |
| Type alias | The type itself |
| Global, constant expression | Bytes of flat memory at an address that the producer chose. [`data`](host.md#12-data) has the start values |
| Constant global | The same. No form makes flat memory read-only |
| Linkage, visibility | A function is private unless it is exported. No form makes a symbol weak or hidden |
| Sync declaration | A declared protocol, see [memory](memory.md) |
| Function: calling convention | Internal, unless the function is exported |
| Function: effects | What the body and its callees contain. For owned memory the grants of `state` |
| Function: `inline` | Nothing. A pass decides |
| Function: resource contract | [Section 7](#7-resource-bounds) |
| Effect, region, exception, thread-local, dynamic, dispatch and debug declarations, `requires`, `unwind` | Belong to features, see [later](later.md) |

## 3. Types

| Type | Values | Linear | At run time | In |
| --- | --- | --- | --- | --- |
| `i32`, `i64` | All words of 32 or 64 bits, without a sign | No | The word | main |
| `f32`, `f64` | All bit patterns of binary32 and binary64, every NaN included | No | The float | F1 |
| `v128` | 128 bits, read as [lanes](vectors.md) | No | A vector register | main |
| `fn(in, ...) → out` | References to functions with these inputs and results. Never null | No | A code address | P2 |
| `ptr`, `ptr(align)` | An address and the object that it came from. The address is a multiple of `align`, which is 1 if it is not written | No | The address, 64 bits on a 64-bit target | F2 |
| `own`, `own(p, size, by)` | The duty to end one object | Yes | Nothing | F2 |
| `state`, `state[grant, ...]` | A set of grants | Yes | Nothing | F2 |

- Each type can stand in every list of types: inputs and results of functions, inputs of
  blocks and the two lists of `fn`. A list can be empty.
- In place of one list of results a function, an import or a `fn` can have several
  [outcomes](instructions.md#outcomes): `(t, ...) | (u, ...)`.
- A literal makes only words, floats and vectors. A reference comes from `&@f`, a pointer and its
  `own` from `alloc` or `slot`. A `state` comes from the caller or from an instruction
  that returns one.
- `ptr` gives no permission. It has no null and says nothing about the type of the data.
  Pointers are compared through `addr`.
- A reference is not a word. It cannot be compared or computed with.
- `own` and `state` are never stored, neither in flat nor in owned memory.
- A function can have several inputs and results of type `state`, at any place. The old
  rule that it comes first and leaves last is gone.
- An effect in flat memory needs no `state`. The order of [actions][actions] is that of
  the text.

### 3.1 Grants in a type

A grant in a type is `p: from..to mode`. It speaks about the bytes from `p` + `from` up
to `p` + `to`, without the last one.

| Part | Is |
| --- | --- |
| `p` | The place of a pointer |
| `from`, `to` | Amounts of bytes. A literal from 0 to 2147483647, or `place × s`: the word at that place, without a sign, times the literal s. The product is exact, and s is at least 1 |
| `mode` | `r` to read, `rw` to read and write, both on bytes with values. `w` to write bytes that have no value yet. `shared.r` and `shared.rw` for [atomic access](memory.md#7-sharing-and-atomic-access) alone |

| Place | Is | Allowed in |
| --- | --- | --- |
| `%k` in a signature | Number k of the same list, from 0 on | Every list |
| `in(%k)` | Input k of the function | Its results |
| `%v` in the inputs of a block | One of these inputs, or a value v of the function, which has to be visible in the block | Inputs of a block other than 0 |

These inputs are a pointer to words of 8 bytes, their number, and the right to read and
write all of them. The result gives the right back for the pointer that came in:

```text
(%0: ptr(8), %1: i64, %2: state[%0: 0..%1 × 8 rw]) → state[in(%0): 0..in(%1) × 8 rw]
```

An `own` has `p` and `size` with the same meaning. The object begins at `p` and has
`size` bytes. `by` says what ends it: `alloc` stands for `free`, and the name of an
import for a call of that import. Inputs of blocks also know `slot`.

- Whoever passes a value of such a type has to show what the type says: `from` is at
  most `to`, `to` is at most 2^63 − 1, and the address is aligned. Whoever receives it
  knows these things without a comparison.
- In a function type an `own` always has its three parts. A `state` without a list
  names no grants. As an input of another block a plain `own` or `state` is what the
  edges bring, provided at least one edge reaches the block; every incoming edge for a
  plain `own` must agree on `by` (`slot`, `alloc`, or the same import name), pointer
  correspondence, and `size`.

What a grant permits and how it changes is written in [memory](memory.md).

### 3.2 Old types

| Old type | Now |
| --- | --- |
| `i1`, `bool`, `i8`, `i16` | An `i32`. A comparison gives 1 or 0 |
| `i128`, `int<N>`, `uint<N>` | One word up to 64 bits, several beyond |
| `fin<N>`, `range<T,L,H>` | A word. A comparison stands in front of a conversion |
| `f16`, `f128` | Words, and calls to library code |
| `ptr<AS>` | `ptr`, or an `i32` address in flat memory |
| `struct`, `tuple`, `array` | One value for each field or element, or a [layout](#4-layout) in memory |
| `enum`, `enum niche`, `poll`, `channel_result` | A tag and the words of the alternatives, or a layout |
| `slice`, `span` and their `mut` forms | An address and a length. The grant says if it may be written |
| `owned_span`, `vec` | An address, a length, a capacity and an `own` |
| `unit` | No value |
| `never` | No value. The path ends in `⊥`, or never ends |
| `multi` | The list of results. It was never a type |
| `cert`, `region` | The forms `split` and `merge` |
| `fn` with convention and effects | `fn` with inputs and results only |
| `vector`, `mask` | [`v128`](vectors.md) |
| `gc`, `exception`, `module_handle`, `future`, `task`, `thread`, `waker`, `channel`, `cont`, `handler`, `handler_scope` | [Later](later.md) |

## 4. Layout

A module has no layouts. It has only their results: sizes, alignments and offsets as
numbers. So the rules here bind the front end and everything that shares data with it,
and no verifier can check them. For a Lyren type [chapter 24 of Lyren][l24] decides. The
tables agree with it and fill in what it leaves open. A C layout follows
[chapter 35][l35].

### 4.1 Single values

| Value | Bytes | Alignment |
| --- | ---: | ---: |
| Boolean | 1, only 0 and 1 | 1 |
| Integer of 8, 16, 32, 64 bits | 1, 2, 4, 8 | The same |
| Integer of 128 bits | 16 | 16 |
| Integer of another width N | N / 8, rounded up | Largest power of two that divides the size |
| `fin 0` | 0 (uninhabited) | 1 |
| `fin 1` | 0 | 1 |
| `fin n` for n > 1 | Smallest whole number of bytes that has n codes | That of the integer with this size, or 1 if there is none |
| binary16, 32, 64, 128 | 2, 4, 8, 16 | The same |
| `ptr`, function reference | Width of the target's pointers | The same |
| Address in flat memory | 4 | 4 |

- Flat memory is little-endian (lowest byte first) on every target. Native
  targets are little-endian except `s390x_linux`, which is big-endian; see
  [machine](machine.md#12-targets) and [open points](#9-open-points) for byte order of
  native C-ABI and owned memory on big-endian targets.
- An alignment above the largest one of the target is refused (never silently clamped):
  64 on `x64`, 16 on `aarch64`, `riscv64`, `loongarch64`, `ppc64le`, `s390x` and Wasm,
  8 on Cortex-M3 boards.
- The unused high bits of an integer of another width are written as 0. They are no
  place for a tag.
- A Boolean, a `fin` or a tag from outside is compared before it is used. No load does
  that.

### 4.2 Records, arrays and views

| Shape | Offset of a part | Alignment | Size |
| --- | --- | --- | --- |
| Record, tuple | End of the part before, rounded up to the alignment of this one | Largest of the parts, 1 without parts | End of the last part, rounded up to the alignment |
| Packed record | End of the part before | 1 | Sum of the parts |
| Array of N | i times the stride. The stride is the element size, rounded up to its alignment | That of the element, 1 for N = 0 | N times the stride |
| Slice, string | Address at 0, length behind it | That of an address | Two addresses |

Fields stand in the order of their declaration. Lyren leaves the order in a plain record
open, so its front end can choose another one. It has to be the same in the whole
build. A length counts elements and has no sign. In a string it counts bytes.

### 4.3 Sums

1. Leave out alternatives that can have no value.
2. If one is left, use its payload without a tag.
3. If exactly one has a payload and that payload has enough unused codes in one scalar,
   give the others the lowest unused codes in the order of their declaration. There is
   no tag.
4. Otherwise write a tag first, then one area for all payloads.

| Part of step 4 | Rule |
| --- | --- |
| Tag | Index of the alternative among those that are left, in the order of declaration, from 0 |
| Its width | Minimum whole-byte width for the surviving alternatives: 1 byte for up to 256, 2 for up to 65,536, and so on |
| Offset of the area | Width of the tag, rounded up to the largest alignment of a payload |
| Size of the area | The largest payload |
| Alignment | The larger one of tag and area |
| Size of the sum | End of the area, rounded up to the alignment |

Step 3 is a promise of Lyren and no optimization. It holds for every build.

An unused code is a value that the type of the scalar never has, such as 2 in a Boolean
or 254 in a `fin 254`. Unused bits of an integer, padding and the bytes of an inactive
alternative are none. Chapter 24 says which scalars of a record qualify and how nested
sums share the codes. A nonnull reference of a native target has the code 0. An offset in
flat memory has none, so `option (ref a)` keeps a tag there. That is a [gap][g7].

| Type | Size | Alignment | Places |
| --- | ---: | ---: | --- |
| (8 bits, 32 bits) | 8 | 4 | 0 and 4. Padding in 1 to 3 |
| (32 bits, 8 bits) | 8 | 4 | 0 and 4. Padding in 5 to 7 |
| Array of 3 of the first | 24 | 4 | 0, 8, 16 |
| None, or 32 bits | 8 | 4 | Tag at 0, payload at 4 |
| 8 bits, or 16 bits | 4 | 2 | Tag at 0, payload at 2 |
| Two alternatives without payload | 1 | 1 | Tag only |
| `option (fin 254)` | 1 | 1 | 0 to 253, none is 254 |

A match on a tag is a `?`. If the producer knows that no other code can occur, the
last edge is still there and leads to a `⊥`.

### 4.4 Padding and overflow

- Padding has no meaning. No program reads it, compares it or keeps a tag in it.
- In owned memory padding has no value until something writes it, and `cpy_at` reads
  all of its bytes. So a producer copies a record field by field, or fills the object
  before it stores the fields.
- Before bytes leave the program as data, padding is set to 0.
- Sizes and offsets are computed as numbers without a sign in 64 bits. If one overflows
  or is larger than the address space, the front end refuses the program.

This function stores the first record of the table at an address of flat memory.

```text
coda 2 {
  memory 1
  export @put
  @put(%0: i32, %1: i32, %2: i32) → () {
  ^0:
    st8 [%0], %1
    %3 := %0 + 4:i32
    st32 [%3], %2
    ←
  }
}
```

## 5. Values and blocks

[Main][values] numbers the values and says where one is visible, and
[its execution rules][exec] say how an edge passes them. The new types change nothing in
this. A token has a number like every other value. These points are easy to miss.

- Blocks stand behind those that dominate them.
- Block 0 has the inputs of the function, and no edge leads there. A loop over the whole
  body needs a second block.
- A block that no path reaches is checked in full. It sees only its own values, not even
  the inputs of the function.
- An edge has exactly the inputs of its target. There is no phi instruction. All
  operands are read before an input is set, so an edge can swap two values.
- An edge of `alloc` gives its own operands first and then what the ending adds: `ptr`,
  `own`, `state` on the first and `state` on the second.
- A call defines one value for each result, tokens included. The caller finds the
  signature at the function, at the import or in the type of the reference.
- A function can end at many places and has no common exit block.

### 5.1 Linear values

A value of type `own` or `state` is linear. Each path uses it exactly once.

| Question | Answer |
| --- | --- |
| What is a use? | Being an operand of an instruction, a call, an edge or another ending |
| What is none? | Being defined, or being named in a grant |
| Can both edges of a `?` pass it? | Yes, and both have to, or use it further on. A run takes one of them |
| Can two operands of one form be the same token? | No |
| Can a later block use it without an input? | Yes, if it is visible there and no path has used it before |
| And in a loop? | A token from outside the loop has to go in as an input of the loop, since a second turn would use it again |
| And in a block that no path reaches? | The same rule holds |

A path that ends in `⊥` owes no use. Nothing runs behind it. What several edges have
to bring is written in [memory](memory.md#5-splitting-merging-and-joins).

## 6. Limits

The [limits of main][limits] decide, also for modules with the new forms. A valid
module can still be too large for a tool. The tool then says so and never cuts or
changes the input.

The old chapters planned for larger modules. Their numbers have no force. They show
what upstream may have to raise when a program reaches a limit.

| Limit | Tools | Old number |
| --- | ---: | ---: |
| Functions of a module | 8,192 | 65,536 |
| Blocks of a function | 4,096 | 65,536 |
| Values of a function | 16,384 | 1,000,000 instructions |
| Size of a module | 2,400,000 cells (240,000 per function; 65,535 instructions per block) | 16,777,216 instructions, 64 MiB |
| Types or operands in one list | 128 | 1,024 |
| Bytes of a name | 96 | 96 |
| Cases of a switch | 1,024 | None |
| Flat memory | [65,536 pages](semantics.md#actions), subject to [target limits](extensions.md#f0) | There was none |

The new forms need these besides.

| Limit | Value |
| --- | --- |
| Depth of `fn` types inside each other | 64 in the format. The tools stop at 16 with `unsupported size`. A type without parts has depth 1 |
| `size` of `slot` | 2147483647. A larger number is T5 in a text |
| `align` | The largest alignment of the target, as in [section 4.1](#41-single-values). The lowering refuses more |
| Imports | 65,536 in the format. With the functions, 8,192 for the tools |

## 7. Resource bounds

A module has no resource contract. What a program checks while it runs is an ordinary
form: `spend` for a budget, `room` and `enter` for the stack, the second edge of
`alloc` for storage. A bound that a build promises beforehand stands beside the module.
The old contract named seven of them, each a number without a sign in 64 bits. One that
is absent is no bound.

| Bound of a function | What counts |
| --- | --- |
| Allocation calls | Every attempt, also one that fails |
| Allocated bytes | The sum of all requests, not what lives at one time |
| Live heap bytes | The most that lives at one time, without the stack |
| Stack bytes | The frame, what `slot` takes and what the callees need, for one thread |
| Work | Units of work of the cost model |
| Operations | Every instruction with an effect, and those of the callees |
| Suspensions | Those of the function and of the tasks that it waits for |

- The check runs after the lowering and again after registers are chosen. A bound that
  is not shown blocks the publication of the artifact. It never becomes a trap.
- Two alternatives count as the larger one. Steps after each other add up.
- Parallel parts add up too. Only their time is the larger one, and the stack is counted
  for each thread. Every child in Lyren's structured concurrency is joined by its scope
  and counts for its parent.

## 8. Other encodings

Tools exchange [`.cw`](wire-v2-binary.md) and nothing else. Its
[text](wire-v2-text.md) is for people and for tests. A tool that reads a module and writes
it again gives a module with the same functions, blocks, instructions, order and bits. Each
module has exactly one sequence of bytes, and a reader refuses any other one for it.

The text syntax with `module @name` was a notation of the old chapters. No tool reads it
and no page uses it any more.

## 9. Open points

| Question | State |
| --- | --- |
| How the verifier learns the width of `ptr` | An access to a `ptr` has 4 or 8 bytes, but a module names no target |
| Function references in memory | No access has the type `fn`. A closure in a data structure has to keep a number, and a `?` picks the function |
| `&@f` of an import | Refused with G10. The type `fn` has no convention. A function of the module that only calls the import does the same |
| A pointer that may be absent, as one word | No null exists. Until then a tag stands beside the pointer. For a result two [outcomes](instructions.md#outcomes) do it |
| Where resource bounds are written | Beside the module. Its form belongs to the artifact |
| Byte order on big-endian `s390x_linux` | Flat memory stays little-endian, and so do `ld128` and `st128`. Byte order for F2 owned memory and F3 atomics/futex on `s390x_linux` needs a decision |

[g7]: overview.md#10-what-is-missing-for-all-of-lyren
[graph]: ../../graph/README.md
[form]: ../../graph/README.md#form
[values]: ../../graph/README.md#values
[actions]: ../../graph/README.md#actions
[limits]: ../../graph/README.md#refusals
[exec]: semantics.md#execution
[l24]: ../../../lyren/.x/spec/24-layout.md
[l35]: ../../../lyren/.x/spec/35-abi.md
