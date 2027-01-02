# Imports

[Coda graphs](README.md)

An import is a function whose code is somewhere else: a system call, a symbol for the
linker or a function of a WebAssembly host. A call uses its name like that of any other
function. This module writes a line with a system call of Linux.

```text
coda 2 {
  memory 1
  data 16 = x"68656c6c6f0a"
  imp @write_out = linux 1 (i32, flat.r[%2 × 1], i64) → i64 !args
  export @main
  @main() → i32 {
  ^0:
    %0 := @write_out(1:i32, 16:i32, 6:i64)
    %1 := %0 <s 0:i64
    ← %1
  }
}
```

## Form

```text
imp @NAME = ORIGIN (INPUTS) → RESULTS !REACH
```

The `imp` lines stand behind `memory`, `room`, `type` and `data`, in front of the exports.

| Part | Contents |
| --- | --- |
| `@NAME` | A name. Imports and functions have distinct names, and both count for the limits of names |
| `ORIGIN` | Where the code is |
| `INPUTS` | The types of the inputs as foreign code gets them, 128 at most |
| `RESULTS` | No type, `()`, or one, and beside it owners and states. A function of C can give [the parts of a record](#records-of-c). Or [two outcomes](#owned-memory) |
| `choose C` | Only for two outcomes, behind the results |
| `REACH` | `!args`, `!memory` or `!all`, see [below](#what-a-module-promises) |
| `!stack(N)` | How many bytes of the stack the code takes at most, from 1 to 2147483647. Only with the origins `c`, `framework` and `library`, and it can be left out, see [below](#the-stack-of-a-function-of-c) |

| `ORIGIN` | Means |
| --- | --- |
| `linux n` | System call n of the target, from 0 to 2147483647. At most six inputs that are not hidden, and an `i64` as the result |
| `c "symbol"` | An identifier of C, whose case counts |
| `framework "name" "symbol"` | A function of C in a [framework of macOS](../system/macos/frameworks.lyr), whose name has the letters of an identifier too. The object file names it for the linker, so the command needs no `-framework`. Other targets refuse it |
| `library "name" "symbol"` | The same for a library of the macOS SDK. The object file has `-lNAME` for it |
| `wasm "module" "name"` | An import of the WebAssembly module. Both strings have printable ASCII without `"` and `\`, and can be empty |
| `start SERVICE` | One of the four [services of the process](#services-of-the-process) |

| Type | Value in Coda | Foreign code gets |
| --- | --- | --- |
| `i32`, `i64` | The same | The word. A system call of Linux gets zeros above an `i32` |
| `f32`, `f64` | The same [float](floats.md) | All of its bits, for `c` and `wasm` only |
| `s8`, `s16`, `u8`, `u16` | An `i32` | The low bits, extended by their sign or by zeros. A result is extended before Coda sees it |
| `flat.r[length]`, `flat.rw[length]` | An `i32`, the address where the range starts | The range. It may read one with `flat.r`, and also write one with `flat.rw` |
| `hid`, `hid(i64)` | An `i32`, an `i64` | Nothing. Such an input serves as a length |

A length is a number of bytes from 0 on, or `%k × s`. That is input k, read without a
sign, times s, which is 1 or more. Input k has the type `i32`, `i64` or a hidden one, and
can stand behind the range. A range needs a module with `memory`. It cannot be a result,
and neither can a hidden type. If a range is not in the memory, the call is a trap and
foreign code does not run. An empty range may start at the end of the memory and not
behind it, as in `mcpy`.

## Records of C

A function of C gives a record of 9 to 16 bytes in two registers, except three or four
`f32` on aarch64, see below. Its import has two results in front of any owners and states,
each an `i64`, `f32` or `f64`, in the order of the record:

```text
imp @turned = c "coda_turn" (i64, i64) → (i64, i64) !args
imp @halved = c "coda_halve" (i64, f64) → (f64, i64) !args
```

Each result comes from the next free register for its type. The author of the import
knows which part of a record goes where, as the convention of the target says it: a word
with two `f32` is one `f64` under System V, and on aarch64 the bits of a float beside a
word are in an `i64`, so `@halved` would be wrong there. Neither one of two outcomes nor
another origin can have a second result. `x64_linux`, `aarch64_linux` and `aarch64_macos`
take it. Every other lowerer answers `unsupported import with a second result`.

On aarch64 a record of up to four floats of one type has a register for each of them. So
three or four results are fine too if all are `f32` or all are `f64`:

```text
imp @tinted = c "coda_tint" (f32, f32) → (f32, f32, f32) !args
```

`aarch64_linux` and `aarch64_macos` take it, and `x64_linux` answers
`unsupported import with a third result`, since such a record comes in memory or in two
registers there.

## Functions for C

An export can have a symbol for C and the types that C gives and gets:

```text
export @add_one as c "ly_add_one" (u8) → u8
```

The types are those of an import without ranges and hidden ones, and each fits the type of the
function at its place. The function of this line takes and gives an `i32`. The entry extends
each number that is shorter than its register, also if the convention has the caller do that,
and the result on the way back. One module can have such exports and others.

| Tool | With an export for C |
| --- | --- |
| `coda_asm`, `coda_dis`, `verify` | Read, print and check it |
| [`exports`](../arch/aarch64/README.md#functions-with-a-signature) | Writes the function for macOS on aarch64, if every export of the module is one for C. Like any module for this tool, it can have no imports and no [actions](README.md#actions) |
| All others | `unsupported export` |

| Code | Reason |
| --- | --- |
| T4 | A range or a hidden type |
| T7 | A second export with this symbol |
| T13 | A symbol that is no identifier of C, or more than one result other than the parts of a [record](#records-of-c) |
| G2, G3 | Another type, or another number of inputs or results, than the function has, as in `G2@exports.add_one` |
| `unsupported export` | [Owned memory](#owned-memory), a record as the result, or a handler of an [interrupt](../.x/spec/host.md#32-exports-with-a-signature) |
| `unsupported size` | More than 64 KiB for all of these lines in the graph, which is enough for about 650 with symbols of 20 letters and three inputs each |

A `.cw` module has D10 in place of the T codes.

## Owned memory

An import can take and give [owned memory](owned.md). Only `verify`, `evaluate` and
`coda_dis` take such a module, and `coda_asm` writes it.
[Section 3.4](../.x/spec/host.md#34-owned-memory-at-the-boundary) of the specification says
what that means. These lines of a module declare `malloc` and `free` of C:

```text
type #0 := fn() → ()
type #1 := ptr(16)
type #2 := own(%0, in(%0) × 1, @give)
type #3 := own(%0, %1 × 1, @give)
type #4 := state[%0: 0..in(%0) × 1 w]
type #5 := state[%0: 0..%1 × 1 w]
imp @take = c "malloc" (i64, state[]) → (#1, #2, #4) | (state[]) choose not_zero !args
imp @give = c "free" (ptr, hid(i64), #3, #5) → state[] !args
```

| Type | Foreign code gets or gives |
| --- | --- |
| `ptr`, `ptr(align)` | The address |
| `own(%p, size, by)`, `state`, `state[grant, ...]` | Nothing. A bare `own` says too little here |

In these types `%n` is item n of the same list, and `in(%n)` is input n of the import. An
object that foreign code made has the name of an import as its `by`, as in `@give`, and a
call of that one ends it. Two outcomes, `(...) | (...)`, are two lists of results, and then
`choose` says which result of the foreign code leads to the first one: `zero`, `not_zero`
or `not_negative`. One of the lists begins with that result. If both have it, its type is
the same, and `not_negative` needs one with a sign, so none of `u8`, `u16` and the floats.
A pointer is never null, so only the first outcome of `not_zero` has one. `invoke` calls
such an import. [The rules of ownership](owned.md#imports) say what a call has to show.

## Services of the process

A program gets its arguments and its end from the process that it runs in. The
[contract](../.x/spec/extensions.md#f0) says what these services do. It gives them no names,
so the names and types here are a choice of this format.

| `ORIGIN` | Inputs | Result | What it does |
| --- | --- | --- | --- |
| `start argc` | `()` | `i32` | Say how many arguments there are. The first one is the name with which the program was called |
| `start arg_size` | `(i32)` | `i32` | Say how many bytes the argument with this index has, without the zero that ends it |
| `start arg_copy` | `(i32, flat.rw[%2 × 1], i32)` | `()` | Copy the first bytes of that argument to the range, as many as the last input says |
| `start exit` | `(i32)` | `()` | Write the output that waits and end the process with the lowest eight bits as its status. Nothing behind the call runs |

An import has exactly these types, or it is refused (T13). The first index is 0. These calls
trap, and no byte of the memory has changed then:

- an index that is not below `argc`, read without a sign,
- an `arg_copy` of more bytes than the argument has, so the zero is out of reach, too,
- an `arg_copy` to a range that is not in the memory.

A copy of no bytes still needs an index of an argument. Arguments are bytes in any encoding,
and they stay the same as long as the program runs. A service calls no export and touches
nothing but its range, so `!args` is the right reach. This writes the second argument if it
has at most 65,536 bytes:

```text
coda 2 {
  memory 1
  imp @size = start arg_size (i32) → i32 !args
  imp @take = start arg_copy (i32, flat.rw[%2 × 1], i32) → () !args
  export @main
  @main() → () {
  ^0:
    %0 := @size(1:i32)
    @take(1:i32, 0:i32, %0)
    → ^1(0:i32)
  ^1(%1: i32):
    %2 := %1 <u %0
    ? %2 { 0 ↦ ^3, _ ↦ ^2 }
  ^2:
    %3 := ld8 [%1]
    write %3
    %4 := %1 + 1:i32
    → ^1(%4)
  ^3:
    ←
  }
}
```

## What a module promises

| Reach | What the foreign code may do |
| --- | --- |
| `!args` | Touch the ranges among its inputs until the call ends, and no other memory |
| `!memory` | Read and write the whole flat memory, also after the call has ended |
| `!all` | The same, and call exports |

So a function that gets a list with addresses in it needs `!memory`, and so does one that
keeps the address of a range. The start of the memory comes to it as a range of 0 bytes at
address 0. With `!args` an address that is passed as a plain `i32` grants no range.

After the call foreign code counts as another [thread](threads.md#what-threads-share). The
next call of an import, atomic form or fence orders what it has written until then. A plain
load gives the old or the new value of each byte, so read a word that foreign code will
change with [`ald`](atomics.md).

Nobody can check the types, the reach or the stack, so whoever writes the import has to know
them. Write `!all` if you do not know the reach, and leave out a `stack` that you do not
know.

## The stack of a function of C

A function of C runs on a stack that is not the one of the module, and nothing here shows how
much it takes. An import can state that:

```text
imp @sort = c "sort_words" (flat.rw[%1 × 4], i32) → () !args !stack(65536)
```

The function takes at most so many bytes, with all that it calls. The place to return to
counts, and inputs without a register do not. A compiler can say how much one function takes,
as `-fstack-usage` of GCC does. If it calls others, add up the deepest way through them.

A module with a `room` only becomes a program if the stack cannot be full. So each of its
imports of C needs a `stack`, and it gets [a refusal](../system/README.md#functions-of-c)
otherwise. In any module the program [makes sure at its start](../system/README.md#the-stack-of-c)
that the stack reaches as far as the imports state. It ends there if it does not.

## Refusals

These come beside the [others](README.md#refusals).

| Code | Reason |
| --- | --- |
| T4 | An unknown origin, service, type, mode, reach or choice, a range or a hidden type as the result, or a [signature](references.md) in an import |
| T5 | `!stack(0)` |
| T7 | A second import of one name |
| T13 | A symbol that is no identifier of C. An import with the name of a function, or an export that names an import. More than one result beside owners and states, but for [a record](#records-of-c) of C. A length that names no input, a narrow one or a range, or a factor of 0. A system call with more than six inputs that are not hidden, with a float, or with another result than one `i64`. A [service](#services-of-the-process) with other types than its own. `!stack` for another origin than C. Two outcomes without a `choose` that fits them, or a `choose` without those |
| `unsupported size` | A system call or a `!stack` above 2147483647, or a symbol, or a name for WebAssembly, with more than 4,096 letters |
| `unsupported import` | Another character in a name for WebAssembly |
| G1, G2 | A place in a type for owned memory that names nothing, or something of another type, as in `G1@imports.take` |
| G6 | A tail call to an import. Foreign code has another convention, so call it and return |
| G7 | A range in a module without memory. The refusal names the import, as in `G7@imports.write_out`, and comes before those of the functions |
| G10 | A [reference](references.md) to an import, since foreign code has another convention |
| G12 | A `spawn` of an import |

A call has to give the values that the table of types states (G2, G3). A `.cw` module has
the [codes of the reader](wire.md#answers) in place of the T codes, D10 for most of these.

## What each tool does

| Tool | With imports |
| --- | --- |
| `verify` | Checks all of the above |
| `evaluate` | Checks the module and answers `inconclusive import` before the run starts, also if nothing calls the import. It knows no foreign code, and a run finds all imports [before it starts](../.x/spec/extensions.md#f0) |
| `optimize` | Keeps all imports in their order, also those that nothing calls |
| `x64_linux`, `aarch64_linux`, `riscv64_linux`, `loongarch64_linux`, `ppc64le_linux`, `s390x_linux` | [Bind](../system/README.md#imports) each `linux` and `start` import. On x86-64 seven numbers stand for [workers](../arch/x64/README.md#workers). A module with another origin is an `unsupported imports`, also if nothing calls that import |
| `aarch64_macos` | [Binds](../system/README.md#imports) each `start` import and leaves each `c` import without the reach `!all` to [the linker](../system/README.md#functions-of-c), including both together. Any other origin is an `unsupported imports` |
| `x64_linux`, `aarch64_linux`, `riscv64_linux`, `loongarch64_linux`, `ppc64le_linux`, `s390x_linux` (with `c`) | Leave each `c` import without the reach `!all` to [the linker](../system/README.md#functions-of-c), and refuse any other one. On Linux no module has a symbol and a service |
| `x64_windows` | Calls each `c` import that is a [function of Windows](../system/README.md#functions-of-windows) in its table. Another symbol is an `unsupported import of an unknown function`, and any other origin an `unsupported imports` |
| `compile` | [Calls them](#in-webassembly) if all come from `wasm`, and answers `unsupported imports` otherwise |
| `compile_wasi` | [Calls](#in-webassembly) the functions of WASI Preview 1 from `wasm` and binds each `start` import, and answers `unsupported imports` otherwise |
| `compile_component` | [Leaves out](../component/README.md#what-stays) each one that nothing in its world reaches, whatever its origin. It calls the others if they come from `wasm` and the module `$root`, and binds each `start` import |
| `narrow` and every other lowerer for a processor | `unsupported imports` |

The [work](README.md#refusals) for an import is that of its cells and sixteen more. It has
five cells for each input, one for its type and one for each letter of its origin.

## In WebAssembly

An import `wasm "module" "name"` becomes an entry of the import section with these two
names. Its type has an `i64`, `f32` or `f64` for each of these and an `i32` for everything else,
without the hidden inputs. The entries stand behind those for `read` and `write`, in the order of the
text, and an import that nothing calls has one too. WebAssembly permits two entries with one
name, so a module can import `env.read` and also use `read`.

Before a call the compiled code traps if a range leaves the memory. It computes the length
and the end in 64 bits, and compares an `i64` with the largest count that can fit before it
multiplies. So nothing wraps, and a range of no bytes can start at the end of the memory.
Then it extends the narrow inputs, and behind the call a narrow result.

**A library.** `compile` makes a library of a module with imports. The host keeps one
instance for each load, whose memory stays between the calls. Each export goes through a
small function of [library.lyr](library.lyr) with these rules of the
[contract](../.x/spec/extensions.md#f0):

- Each call from outside starts with the full `room`, also a call from within an import.
  The room of the call around it comes back afterwards.
- No export runs after a trap or an exhausted budget. It traps at once.
- An import with the reach `!all` can call an export. One with another reach promised not
  to, so that export traps.

The compiled code cannot see that the host itself failed inside of an import with the reach
`!all`. Such a host has to drop the instance. The budget of `spend` belongs to the instance,
so no call renews it. A module without imports has none of this. Its host makes a new
instance for each run.

**A command.** `compile_wasi` takes the 46 functions that the
[list for WASI Preview 1](../.x/spec/wasm.md#wasi-preview-1) names, each with the types from
there. The result can be a `u16`, since every error number fits. For another module or
name it prints `unsupported WASI import`, and for other types `unsupported WASI signature`.
Most of them read addresses from a list in the memory, which needs the reach `!memory`. This
writes six bytes:

```text
coda 2 {
  memory 1
  data 16 = x"2000000006"
  data 32 = x"68656c6c6f0a"
  imp @put = wasm "wasi_snapshot_preview1" "fd_write" (i32, flat.r[%2 × 8], i32, flat.rw[4]) → u16 !memory
  export @main
  @main() → () {
  ^0:
    %0 := @put(1:i32, 16:i32, 1:i32, 0:i32)
    ←
  }
}
```

The range among the inputs is the list of buffers. That a buffer lies in the memory is not
checked here, since no input says where it is.

`compile_wasi` also binds the four [services of the process](#services-of-the-process)
(`start argc`, `start arg_size`, `start arg_copy` and `start exit`)
to WASI Preview 1 (`args_sizes_get`, `args_get` and `proc_exit`). Argument services share the
private scratch page behind user memory (refusing 65,536 pages with `unsupported memory`),
grow linear memory behind that page when argument vectors exceed it while keeping user
accesses bounded to the declared memory, and trap before writing any byte on an out-of-range
index, overlong copy or out-of-bounds destination. `exit` passes the lowest eight bits to
`proc_exit` and never resumes. `compile_component` binds the same four to
[WASI 0.2](../component/README.md#arguments).

## What a pass may assume

Keep every import call in order, including all inputs and range checks.
It may affect streams, trap or never return. Never drop or share it.

For [load forwarding](../../tests/compiler/coda/graph/forward.md#call-grants),
use the [host contract](../.x/spec/host.md#33-what-a-pass-may-assume) only
where every import has `!args` reach. With threads a call that
reaches an import can change any word. This
rules out delayed writes and callbacks. A call with no writable ranges
preserves flat memory. A [memory definition](memory_versions.lyr) can
record up to eight nonempty writable ranges. Bound each by 65,535 bytes
and prove the requested load disjoint from all of them before reuse.
For a scaled i32 length, the possible bits give an unsigned upper bound.
Check the product before multiplying. Stop on a wider argument, an
unknown range or a ninth range that needs a slot. Inspect at most 32
imports and 32 arguments.
A call may read even when it cannot write. Keep preceding stores.

A direct call can carry these grants through up to four internal
functions. Read all blocks of the group's input, including both arms of a
switch and direct tail calls. Map each written address and each dynamic
length back through the entry parameters to the original caller. Include
plain stores through those parameters. A read-only callee leaves the
incoming state intact. Never infer separation from different parameters.

Inspect up to 128 callee instructions and endings per caller and at most
16 cases per switch. The load and copy passes can start a fresh memory
state without inspecting a call if there are no facts to carry across it.
The same holds for a loop with no incoming facts in the load pass.
Track the first 128 local values at each depth in
the unused block numbering table. A word can hold a literal, or name
a caller parameter with an i32 displacement from adding or subtracting
a constant. Compose displacements across calls. Each range keeps its own
offset. Combine touching or overlapping ranges with the same caller
value or literal base when their union fits in 65,535 bytes. Test the
distance in both directions modulo `2^32` before adding a width. One
write can connect two ranges even if all eight slots were occupied.
Keep wider unions in separate slots. See the [grant examples](../../tests/compiler/coda/graph/forward.md#call-grants).
A load of width `w` at `x` and a write of `n` bytes at `y + d` may overlap
if `y + d - x` falls in `[1 - n, w - 1]` modulo `2^32`. Check both ends.
Use a literal length directly. A displaced nonconstant length loses the
bound. Stop on an unresolved address, an unknown effect, an indirect
call, synchronization or an exhausted limit. Publish a definition
only after every path fits. [Examples](../../tests/compiler/coda/graph/forward.md#calls-through-parameters)
include a read-only loan after lowering owned memory.


`given` follows a number through the memory if the only export stores it and then calls the
one function that loads it. No call of an import may stand between the two. If an import calls
the export once more, both do the same again. In a module that also starts
[threads](threads.md) nothing goes this way.

[Suite 52](../../tests/compiler/coda/graph/README.md#imports-behind-the-passes) puts a
function in the place of the import behind the passes, which does all that the reach allows.

## In the cells

[imports.lyr](imports.lyr) has the form. An import stands in front of the functions, at
`imports.first`, and starts like a function without blocks. So `names.code`, `code.inputs`
and `code.results` give the types of its values, and `code.is_import` tells it from a
function. A tool that can call imports starts its walk over the functions at `imports.stop`
and not at `places.code`. [boundary.lyr](boundary.lyr) reads them.

A [function for C](#functions-for-c) has a row of the same form in a table of its own, see
[c_exports.lyr](c_exports.lyr). Only a tool that opens this table gets such a module.
