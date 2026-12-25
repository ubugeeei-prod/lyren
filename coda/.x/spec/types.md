# Modules, types, layout, values and limits

[Contents](README.md) · [Overview](overview.md) · [Instructions](instructions.md) ·
[Memory](memory.md) · [Verification](verification.md) · [Machine](machine.md)

Status: proposed. This page says what a module can hold besides its instructions. It
replaces chapters 02, 03, 04 and 17 and section 12 of the registry.

The column **In** is that of the [instructions](instructions.md): `main` is
[upstream Wire v1][graph], whose text decides, and F1 to F3 and P2 are steps of the
[order of work](overview.md). "No step" means that the form is needed, but that no step
names it yet. No tool reads anything here that is not in `main`.

## 1. Rules for all of them

1. The format is the JSON of main ([ADR-069](decisions.md#adr-069)). An addition is a
   type, an instruction, an ending or a module field of that JSON.
2. A reader that does not know a form refuses the module. In main an unknown field is
   P4, and an unknown type, instruction or ending is P8.
3. A type is written out wherever it is used. There are no type names. Two types are
   equal if they have the same form with equal parts. There is no subtype and no
   silent conversion.
4. The verifier sees words, floats, pointers, tokens and references. Records, sums,
   arrays and strings are the business of the front end, which writes their fields as
   values and their places as numbers.
5. A module says nothing about its target, its features, its name or its debug
   information. A lowering gets the target beside the module.

## 2. Fields of a module

| Field | Contents | In |
| --- | --- | --- |
| `version` | 1. Upstream gives out the numbers | main |
| `memory` | Pages of flat memory. Only for a module that loads or stores | main |
| `room` | Bytes for frames. Only with `enter`, `leave` or `room` | main |
| `exports` | Names of functions of the module | main |
| `functions` | Functions with `name`, `results` and `blocks` | main |
| `args`, `body`, `end` of a block | Types of its inputs, instructions, ending | main |
| Imports | [Section 2.1](#21-imports-and-exports) | No step |
| Symbol and convention of an export | [Section 2.1](#21-imports-and-exports) | No step |
| Device mappings | [Section 2.2](#22-device-mappings) | F3 |
| 64-bit addresses for flat memory | A field beside `memory` | No step |

The [form in main][form] fixes the order of the fields and the rule for names. The
names, the place and the JSON of the last four rows are open. A module without a form
that needs such a field leaves it out, as it does with `memory` and `room`.

### 2.1 Imports and exports

An import is a function without a body. It has these parts.

| Part | Rule |
| --- | --- |
| Name | A name as in main. It is used by `call` and stands in one space with the functions, so a second use of it is refused |
| Symbol | What the linker sees. A nonempty ASCII C identifier, exact and case sensitive, as [chapter 35 of Lyren][l35] says. It can have capitals, which a name cannot |
| Signature | The types of the inputs and results |
| Convention | One of the target. Never the internal one of Coda, which is private to a build |
| Access | What the call may touch, written as the grants of its `state` |

- An export needs a symbol, a signature and a convention too. The signature is that of
  its function. Symbols of exports are distinct.
- An import cannot be exported. A function that calls it can.
- Only functions are imported and exported. Data crosses as an address.
- Which conventions exist, how arguments are classified, which types may cross and how a
  process starts is written in [machine](machine.md) and [wasm](wasm.md).
- An import whose code comes at run time is [dynamic linking](later.md).

### 2.2 Device mappings

A mapping gives a range of device registers to the volatile accesses. It has a fixed
address, a size and the widths that an access may have. An access outside of a mapping
or of another width is refused.

### 2.3 What is no field

These declarations of the old chapters have no field.

| Old declaration | Now |
| --- | --- |
| Module name, feature set | Nothing. A reader knows a form or refuses it |
| Target descriptor | An input of the lowering, see [machine](machine.md) |
| Memory profile | Each atomic instruction has its order, each grant says if it is shared, and a mapping admits volatile access |
| Address spaces | Flat memory and owned memory, two spaces without a way between them |
| Type alias | The type itself |
| Global, constant expression | Bytes of flat memory at an address that the producer chose. All bytes start as 0, so code of the module stores every other start value |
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
| `"i32"`, `"i64"` | All words of 32 or 64 bits, without a sign | No | The word | main |
| `"f32"`, `"f64"` | All bit patterns of binary32 and binary64, every NaN included | No | The float | F1 |
| `["fn",[in...],[out...]]` | References to functions with these inputs and results. Never null | No | A code address | P2 |
| `"ptr"` | An address and the object that it came from | No | The address, 64 bits on a 64-bit target | F2 |
| `"own"` | The duty to end one object | Yes | Nothing | F2 |
| `["own",[p,n]]` | The same, for the object of the pointer at place p with as many bytes as the word at place n says | Yes | Nothing | F2 |
| `"state"` | A set of grants that the type does not list | Yes | Nothing | F2 |
| `["state",[p,n,mode]...]` | A set of grants for the objects named | Yes | Nothing | F2 |

- Each type can stand in every list of types: inputs and results of functions, inputs of
  blocks and the two lists of `fn`. A list can be empty.
- `const` makes only words and floats. A reference comes from `ref`, a pointer and its
  `own` from `alloc` or `slot`. A `state` comes from the caller or from an instruction
  that returns one.
- `ptr` gives no permission. It has no null and says nothing about the type of the data.
  Pointers are compared through `address`.
- A reference is not a word. It cannot be compared or computed with.
- `own` and `state` are never stored, neither in flat nor in owned memory.
- A function can have several inputs and results of type `state`, at any place. The old
  rule that it comes first and leaves last is gone.
- An effect in flat memory needs no `state`. The order of [actions][actions] is that of
  the text.

### 3.1 Grants in a type

In the inputs and results of a function, a `state` without a list grants nothing and
still orders effects. As an input of another block it holds what the edges bring. A
listed grant has three parts. An `own` in the inputs or results of a function always has
its list, with the first two of them.

| Part | Meaning |
| --- | --- |
| `p` | The place of the pointer. It counts from 0 in the same list of inputs or results |
| `n` | The place of the word that says for how many bytes |
| `mode` | `"r"` to read, `"rw"` to read and write, both on bytes with values. `"w"` to write bytes that have no value yet |

These inputs are a pointer, a length and the right to read and write that many bytes:

```json
["ptr","i64",["state",[0,1,"rw"]]]
```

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
| `never` | No value. The path ends in `trap`, or never ends |
| `multi` | The list `results`. It was never a type |
| `cert`, `region` | The forms `split` and `merge` |
| `fn` with convention and effects | `fn` with inputs and results only |
| `vector`, `mask`, `gc`, `exception`, `module_handle`, `future`, `task`, `thread`, `waker`, `channel`, `cont`, `handler`, `handler_scope` | [Later](later.md) |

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
| `fin 1` | 0 | 1 |
| `fin n` for n > 1 | Smallest whole number that has n codes | That of the integer with this size, or 1 if there is none |
| binary16, 32, 64, 128 | 2, 4, 8, 16 | The same |
| `ptr`, function reference | Width of the target's pointers | The same |
| Address in flat memory | 4 | 4 |

- The lowest byte comes first. All targets of the proposal are little-endian.
- An alignment is cut to the largest one of the target: 64 on x86-64, 16 on AArch64 and
  Wasm, 8 on the board.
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
| Its width | 1 byte for up to 256 alternatives, 2 for up to 65,536 |
| Offset of the area | Width of the tag, rounded up to the largest alignment of a payload |
| Size of the area | The largest payload |
| Alignment | The larger one of tag and area |
| Size of the sum | End of the area, rounded up to the alignment |

An unused code is a value that the type of the scalar never has, such as 2 in a Boolean
or 254 in a `fin 254`. Unused bits of an integer, padding and the bytes of an inactive
alternative are none. Chapter 24 says which scalars of a record qualify and how nested
sums share the codes.

| Type | Size | Alignment | Places |
| --- | ---: | ---: | --- |
| (8 bits, 32 bits) | 8 | 4 | 0 and 4. Padding in 1 to 3 |
| (32 bits, 8 bits) | 8 | 4 | 0 and 4. Padding in 5 to 7 |
| Array of 3 of the first | 24 | 4 | 0, 8, 16 |
| None, or 32 bits | 8 | 4 | Tag at 0, payload at 4 |
| 8 bits, or 16 bits | 4 | 2 | Tag at 0, payload at 2 |
| Two alternatives without payload | 1 | 1 | Tag only |
| `option (fin 254)` | 1 | 1 | 0 to 253, none is 254 |

A match on a tag is a `switch`. If the producer knows that no other code can occur, the
last edge is still there and leads to a `trap`.

### 4.4 Padding and overflow

- Padding has no meaning. No program reads it, compares it or keeps a tag in it.
- In owned memory padding has no value until something writes it, and `copy_at` reads
  all of its bytes. So a producer copies a record field by field, or fills the object
  before it stores the fields.
- Before bytes leave the program as data, padding is set to 0.
- Sizes and offsets are computed as numbers without a sign in 64 bits. If one overflows
  or is larger than the address space, the front end refuses the program.

This function stores the first record of the table at an address of flat memory.

```json
{"version":1,"memory":1,"exports":["put"],"functions":[
  {"name":"put","results":[],"blocks":[
    {"args":["i32","i32","i32"],"body":[["store8",0,1],["const","i32",4],["add",0,3],["store32",4,2]],"end":["return"]}
  ]}
]}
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
| Can both edges of a `switch` pass it? | Yes, and both have to, or use it further on. A run takes one of them |
| Can two operands of one form be the same token? | No |
| Can a later block use it without an input? | Yes, if it is visible there and no path has used it before |
| And in a loop? | A token from outside the loop has to go in as an input of the loop, since a second turn would use it again |
| And in a block that no path reaches? | The same rule holds |

What must agree when several edges bring a `state` is written in
[verification](verification.md).

## 6. Limits

The [limits of main][limits] decide, also for modules with the new forms. A valid
module can still be too large for a tool. The tool then says so and never cuts or
changes the input.

The old chapters planned for larger modules. Their numbers have no force. They show
what upstream may have to raise when a program reaches a limit.

| Limit | main | Old number |
| --- | ---: | ---: |
| Functions of a module | 4,096 | 65,536 |
| Blocks of a function | 4,096 | 65,536 |
| Values of a function | 16,384 | 1,000,000 instructions |
| Size of a module | 320,000 cells | 16,777,216 instructions, 64 MiB |
| Types or operands in one list | 128 | 1,024 |
| Bytes of a name | 96 | 96 |
| Cases of a switch | 1,024 | None |
| Flat memory | 255 pages | There was none |

The new forms need these besides.

| Limit | Value |
| --- | --- |
| Depth of `fn` types inside each other | 64. A type without parts has depth 1 |
| `size` of `slot` | 2147483647, since main refuses a larger number (P3) |
| `align` | The largest alignment of the target, as in [section 4.1](#41-single-values). The lowering refuses more |
| Imports | 65,536 in the old chapters. The 4,096 names of main come first |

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
  for each thread. A child that is joined counts for its parent, a detached one does
  not.

## 8. Other encodings

Tools exchange the JSON and nothing else. An `i64` and the bits of an `f64` are two
halves of 32 bits, so a reader that keeps numbers as doubles changes nothing. A tool
that reads a module and writes it again gives a module with the same functions, blocks,
instructions, order and bits.

The text syntax with `module @name` was a notation of the old chapters. No tool reads it
and no page uses it any more. A binary form is on hold until an artifact needs one. It
then has to

- give the same module as the JSON, and exactly one sequence of bytes for each module,
- keep every bit of a float,
- check each length and count before it takes memory for it, and
- refuse what it does not know and what stands behind the end.

## 9. Open points

| Question | State |
| --- | --- |
| JSON of imports, exports with symbols, device mappings and 64-bit addresses | Only their contents are settled. Imports and 64-bit addresses are in no step of the order of work |
| How code gets a `ptr` and a `state` for a device mapping | No form yet |
| How the verifier learns the width of `ptr` | An access to a `ptr` has 4 or 8 bytes, but a module names no target |
| Function references in memory | No access has the type `fn`. A closure in a data structure has to keep a number, and a `switch` picks the function |
| `ref` of an import | The type `fn` has no convention. A function of the module that only calls the import does the same |
| A grant in a result for an object of the caller | Places count within one list, so a result cannot name an input. A function that only borrows has to return the pointer and the length once more, and nothing in its type says that they are the ones that went in |
| Constant length and shared mode in a grant | A constant length is wanted beside a place, and `share` makes grants that `r`, `rw` and `w` do not describe. Neither has a notation |
| A path that ends in `trap` | `trap` takes no operands, and an edge for an impossible case leads there with live tokens. Suggestion: such a path owes no use, as in the old rule for paths that do not continue |
| A sum of which only one alternative owns an object | Every edge to a block has to bring an `own`, and nothing makes one without an object. Keep the paths apart, or use flat memory |
| A pointer that may be absent, as one word | No null exists. Until then a tag stands beside the pointer |
| Start values of flat memory | Code has to store them. A field with bytes would save that |
| Where resource bounds are written | Beside the module. Its form belongs to the artifact |

[graph]: https://github.com/ubugeeei-prod/lyren/blob/1a84ed0f6/coda/graph/README.md
[form]: https://github.com/ubugeeei-prod/lyren/blob/1a84ed0f6/coda/graph/README.md#form
[values]: https://github.com/ubugeeei-prod/lyren/blob/1a84ed0f6/coda/graph/README.md#values
[actions]: https://github.com/ubugeeei-prod/lyren/blob/1a84ed0f6/coda/graph/README.md#actions
[limits]: https://github.com/ubugeeei-prod/lyren/blob/1a84ed0f6/coda/graph/README.md#refusals
[exec]: https://github.com/ubugeeei-prod/lyren/blob/1a84ed0f6/coda/.x/spec/semantics.md#execution
[l24]: https://github.com/ubugeeei-prod/lyren/blob/1a84ed0f6/lyren/.x/spec/24-layout.md
[l35]: https://github.com/ubugeeei-prod/lyren/blob/1a84ed0f6/lyren/.x/spec/35-abi.md
