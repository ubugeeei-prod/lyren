# Instances, start data, imports and threads

[Contents](README.md) · [Overview](overview.md) · [Instructions](instructions.md) ·
[Types](types.md) · [Memory](memory.md) · [Machine](machine.md) · [Wasm](wasm.md)

Status: proposed, step F0, and step F3 for threads. The graph package reads
[`data`](../../graph/data.md) and [`imports`](../../graph/imports.md), also with `choose`
and [owned memory](../../graph/owned.md#imports), and [threads](../../graph/threads.md).
[Some tools](../../graph/imports.md#functions-for-c) take exports with a signature of C, but
not `addr_of` and `shared`. No tool has the two services for the environment
([#5418](https://github.com/lyren-lang/lyren/issues/5418)). The instructions stand in
the [table for flat memory](instructions.md#5-flat-memory-and-other-actions).

With this page a Lyren program can keep all of its data in flat memory and still talk to
the system, to C and to other threads ([ADR-078](decisions.md#adr-078)).

## 1. Lines of the module

The lines stand in this order. One that is not needed is left out. The
[text](wire-v2-text.md#5-module-declarations) has all of them, and a module of bytes has a
[section](wire-v2-binary.md) for each.

```text
memory, room, shape, type, data, imp, export, map, proto, functions
```

This program prints one line with a system call of Linux. A result below 0 is an error
and becomes the status 1.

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

### 1.1 `memory`

The limit of 255 pages rises to 16,384 pages (1 GiB, as proposed incrementally in #3291)
and up to 65,536 pages (4 GiB) on 64-bit native targets, with `1 <= memory <= 65536`. On
Wasm32, flat memory is capped at `65536 - reserved_pages` whenever WASI exchange, stack,
or object pages follow it (so total Wasm32 pages never exceed 65,536). An address stays
an `i32`. Memory does not grow during a run, except for a core module of
WebAssembly that [asks its engine for pages](../../graph/webassembly.md#a-memory-that-grows). A page that nobody touches costs nothing
under Linux and in Wasm engines, so a program can ask for much. Another number of pages is
T5 in a text and D7 in a module. A tool with less room answers `inconclusive room`.
More than that takes [wide addresses](#11a-wide-addresses).

### 1.1a Wide addresses

Status: built ([#10572](https://github.com/lyren-lang/lyren/issues/10572)) across text,
Wire v2, verifier, interpreter, optimizer, x86-64 and aarch64 native lowerers,
`next_coda`, CLI `--memory` above 4,096 MiB, and WebAssembly core modules with
`memory64`.

`memory wide N` with `65536 < N <= 2^32` is one flat memory whose addresses are `i64`.
It is the only memory of the module. The width belongs to the module and not to an
instruction, so `load`, `store`, `copy`, `fill`, `send`, owned `cpy_in`/`cpy_out`,
`flat.r`/`flat.rw` import boundaries and the atomic forms keep their names and
codes, and the verifier asks for an `i64` address in such a module (counts `n` of
`mcpy` and `mfill` are also `i64` as distances in memory; `send` keeps its `i32`
length). Start-data segments in `DATA` carry `(addr: u64,
len: u32)` headers in a wide-address module so `0 <= address < 65536 * memory` holds
throughout. A module with at most 65,536 pages has the form of section 1.1, so no number
of pages has two spellings. An older reader refuses the new one (T5, D7).

**Meaning.** An access of `w` bytes at `p` traps unless `p + w` is at most the size of the
memory, in integers without a wrap. A lowerer may leave a check out only if it knows that
the access stays inside or faults. It never takes the word of a front end for that.

**Cost.** Behind the memory lie 4 GiB and 16 MiB without access, as behind a small one.
So one check of the start of an object is enough: once `base` is below the size, each
access at `base + zext(i) + d` with a 32-bit `i` and a small `d` is inside or faults. The
start is checked where it comes from, and the passes for
[checks](../../graph/checks.md) carry that fact and lift it out of loops. Only a distance
of 4 GiB or more within one object needs a check of its own.

**Targets.** Linux, macOS and Windows on a processor with 64 bits, and a core module of
WebAssembly with `memory64`, where the engine checks. A processor with 32 bits, WASI and
components refuse the module, since their calls take 32-bit addresses.

### 1.2 `data`

Each line `data address = bytes` is a segment. `address` is an offset in bytes
(`0 <= address < 65536 * memory`). These bytes stand in memory before the first
instruction, and all others are 0. The bytes are `x"..."` with pairs of the digits `0` to
`9` and `a` to `f`, or a string `b"..."`.

| Refused | Text | Module |
| --- | --- | --- |
| An odd number of digits, another character | T11 | It has bytes and no digits |
| An empty segment | T11 | D8 |
| A module without `memory` | `G7@data` | `G7@data` |
| A range that leaves the memory, or does not start at or behind the end of the one before | T10 | D8 |
| More than 16,777,216 bytes together | | D7 |
| A section of data without a segment | It has no such section | D4 |

Data can be overwritten. No form makes it read-only, so a pass may use a start value
only if no store and no import can reach it.

## 2. Instances

An **instance** is a memory with its start data, the streams and the budget. The rule of
main, that each run starts with fresh memory, is the case of an instance with one call.

| Image | Its instance |
| --- | --- |
| Program | Begins before `main` and ends with it |
| Library | One for each image that is loaded. It begins with the image, without a call, and keeps its memory between the calls of its exports |
| Interpreter | One for each request, as on main |

- Foreign code may call an export while an import runs. The memory is the same one.
- Two foreign threads may enter [shared exports](#32-exports-with-a-signature) at once. The rules of
  [section 4](#4-threads) (including the three race-safety pass rules and synchronized
  stream buffers) hold for every library image. A library image cannot use `spend`.
- Each call from outside starts with the full `room`, also a call from within an import.
  The host declares the nesting limit and the entry adapter checks it.
- A trap ends the process, not only the call. No export of the instance runs after it.

## 3. Imports and exports

An import is a function without a body. `@name(...)` calls it as it calls a function, and
both share one space of names. Its parts stand in this order:

```text
imp @name = origin (args) → results choose condition !reach !stack(bytes)
```

| Part | Contents |
| --- | --- |
| `@name` | A name as that of a function |
| `origin` | Where the code is, see below |
| `args` | Input types at the boundary |
| `results` | Result types at the boundary. At most one result besides `own` and `state`, or two to four for a [record of C](#31-types-at-the-boundary) |
| `choose` | Only with two outcomes: `zero`, `not_zero` or `not_negative` (step F2) |
| `!reach` | `!args`: of the memory it touches only the ranges in `args`, and it calls no export. `!memory`: it may use all of the flat memory, also after the call, and it calls no export. `!all`: anything |
| `!stack` | Optional, from 1 to 2147483647, only for a symbol of C, also in a framework or library: the code and all that it calls take at most so many bytes of the stack on which it runs |

Nobody can check the reach, the stack and the types. They are a reviewed assumption, like
every declaration of foreign code.

| Origin | Means |
| --- | --- |
| `c "symbol"` | A symbol that the linker finds, called by the C convention of the target |
| `framework "name" "symbol"` | The same in a framework of macOS. Both are identifiers. The object file names each framework once, in the order of the bytes, and only if the module has an import from it |
| `library "name" "symbol"` | The same in a library of the macOS SDK, as `"z"` for `libz`. The object file names the libraries behind the frameworks |
| `linux n` | System call n of the target architecture. At most six inputs that are not hidden, none of them a float. The result is the `i64` of the kernel, normalized to −4095 to −1 on error (on `ppc64le_linux`, the lowerer negates `r3` when `CR0.SO` is set) |
| `wasm "module" "name"` | An import of the Wasm module |
| `start service` | A service of the start code, [section 5](#5-programs) |

A symbol is a C identifier, exact and case sensitive ([chapter 35 of Lyren][l35]). The
two strings for Wasm have printable ASCII without `"` and `\`. A lowering refuses an
origin that its target does not have. Two imports may name the same symbol with other
types. That serves C functions such as `ioctl`, and a pointer that is sometimes null:
one import takes the range, the other one an `i64` of 0.

### 3.1 Types at the boundary

| Type | Value in Coda | Foreign code gets |
| --- | --- | --- |
| `s8` `s16`, `u8` `u16` | `i32`, the low bits | The number, extended by its sign or by zeros. A result is extended before Coda sees it |
| `i32` `i64` `f32` `f64` | The same | The same |
| `flat.r[length]`, `flat.rw[length]` | `i32`, an address | The address of that byte for the machine, or the offset in Wasm |
| `hid`, `hid(i64)` | `i32`, `i64` | Nothing. It only serves as a length |

- The range is `flat.r` if foreign code reads it and `flat.rw` if it may write it.
- `length` is a number of bytes from 0 on, or `%k × s` with `s >= 1`: the input at place
  k, without a sign, times the literal s. Place k has the type `i32`, `i64`, `hid` or
  `hid(i64)`.
- The call traps before it starts if the range is not inside of the memory. The product
  `%k × s` and the sum `address + length` are checked in exact unsigned arithmetic
  without 64-bit or 32-bit wrap. The rule for 0 bytes is that of `mcpy`.
- A symbol of C can have two results that stand first in its only list, each an `i64`,
  `f32` or `f64`. They are the words of a record that the convention gives in two registers,
  and each one is in the next free register for its type. A target without such a
  convention refuses the import.
- It can have three or four such results, which stand first too, if all are `f32` or all
  are `f64`. They are a record of so many floats, and AAPCS64 gives each float of it in a
  register of its own. Any other target refuses the import.
- `flat` and `hid` are no results. A pointer or handle that C returns is an `i64`.
  Coda can keep it and pass it back, and it can do no more with it.
- C may keep the address of a range until the instance ends, if the reach is `!memory` or
  `!all`. After the call its accesses are those of [another thread](#4-threads).
- A Boolean of C is a `u8`. The producer compares it with 0 and 1.

`puts` needs no length, but the check does. The producer passes the length of the text
with its zero byte.

```text
coda 2 {
  memory 1
  data 16 = x"68656c6c6f00"
  imp @put_line = c "puts" (flat.r[%1 × 1], hid) → i32 !args
  export @greet
  @greet() → i32 {
  ^0:
    %0 := @put_line(16:i32, 6:i32)
    ← %0
  }
}
```

### 3.2 Exports with a signature

A name alone exports a Coda function. Only an explicit declaration for C
requests a C symbol and the target's [C ABI][l35]. Check its signature
against the function before lowering. A target that cannot supply the ABI
must refuse the request:

```text
export @add_one as c "ly_add_one" (u8) → u8
```

[Which tools take this line](../../graph/imports.md#functions-for-c) is a matter of time. The
others answer `unsupported export`.

The types are those of the table above without `flat` and `hid`, and each fits the
type of the function. Symbols are distinct. C passes a pointer as an `i64`. Reading what
it points to needs [owned memory](#34-owned-memory-at-the-boundary).

C can also call an export through its address, for example a comparison with a context argument:

```text
export @compare as c "ly_compare" (i64, i64, i64) → i32
%0 := addr_of @compare
```

- `addr_of @f` gives the machine address as an `i64`, which is how Coda holds every pointer of
  C. It names an export with a signature for C, and any other function is refused. So no
  internal address gets out, a reference of the type `fn` needs no convention, and a call
  through one needs no check of it.
- The address names the C entry adapter for the life of the instance.
  Keep it stable and distinct from other observable entries, even when
  their bodies are identical. Zero-extend a narrower machine address.
  Taking an address neither pins its context nor extends its lifetime.
  The host must stop calls and drain outstanding entries before release.
- Each entry from outside gets the full `room`. Save the end of the
  live frames before a call that can reenter. Start the new region
  beyond them and restore the previous end on return. Check the
  declared nesting limit and available storage before writing any frame.
  Exceeding either traps. A finite stack claim must also account for
  the C stack used between entries.
- An import with the reach `!all` may call an export. Nothing is known behind it, see below.
- A callback comes on the thread of the call that handed it out. An export that another thread
  may enter says `shared`. Each admitted thread has its own frame region,
  current end and nesting count. The instance's data still obey the
  [thread rules](#4-threads). An unauthorized thread traps before entry.
- `export @tick as irq "TIMER0" () → ()` is a handler of an [interrupt](../../system/README.md).
  It takes and gives nothing and saves each register that it changes. Each priority has a room
  of its own, and the bound of the stack adds the rooms of those that can interrupt each
  other.

Refuse `addr_of` on an import, an internal function or an interrupt.
An IRQ entry is installed by the board, with its own calling convention.
The [pending cases](../tests/extensions.md) distinguish these rules.
The notation above specifies the host contract. Current Wire tools
cannot produce these callbacks.

### 3.3 What a pass may assume

A call of an import is an action. It keeps its place among the actions, calls and traps,
and it is never dropped or shared. With `!args` a load of a byte outside of the ranges
gives the same before and after the call. With `!all` nothing is known afterwards.

### 3.4 Owned memory at the boundary

Step F2 adds these types to both tables. They give Lyren the bytes of C in place, and
they give C the bytes of an owned object.

| Type | Foreign code gets |
| --- | --- |
| `ptr`, `ptr(align)` | The address |
| `own(p, size, by)`, `state[...]` with its [grants](types.md#31-grants-in-a-type) | Nothing |

- The grants are all that the call may touch of owned memory. A range that it gives back
  is not touched after the call. The reach speaks about flat memory and exports.
- An object that C made has the name of an import as its `by`. A call of that import
  takes the `own` and all grants, and ends the object. `free` refuses it.
- That C keeps to all this is an assumption, like the rest of the declaration. In an
  export it is an assumption about the caller. A call still holds the results to
  [what the caller knows](memory.md#what-the-caller-knows).
- An export for C has no [outcomes](instructions.md#outcomes).

An import can have two outcomes. Behind them `choose` says which value of the C result
leads to the first one: `zero`, `not_zero` or `not_negative`. The C result stands
first in at least one outcome (so its exact C return width is known; if present in both
outcomes, both must name the same scalar C type, and `not_negative` requires a signed
integer type). A `ptr` is possible only in the first outcome of `not_zero`. So a null
pointer never becomes a `ptr`. For an import that returns a new `own` and a grant of the
length `in(%k) × s`, the caller must prove that this product is at most 2^63 − 1 (or the
import's failure outcome triggers above it).

```text
type #0 := ptr(16)
type #1 := own(%0, in(%0) × 1, @give)
type #2 := own(%0, %1 × 1, @give)
type #3 := state[%0: 0..in(%0) × 1 w]
type #4 := state[%0: 0..%1 × 1 w]
type #5 := state[%1: 0..%2 × 1 w]
type #6 := state[in(%1): 0..in(%2) × 1 w]
type #7 := state[in(%1): 0..%0 × 1 rw, in(%1): %0 × 1..in(%2) × 1 w]
imp @take = c "malloc" (i64, state[]) → (#0, #1, #3) | (state[]) choose not_zero !args
imp @give = c "free" (ptr, hid(i64), #2, #4) → state[] !args
imp @read = c "read" (i32, ptr, i64, #5) → (i64, #7) | (i64, #6) choose not_negative !args
```

After a successful `read` the first bytes have values, as many as C says, and the others
have none. `give` asks for the mode `w`, so it takes bytes with and without values.

## 4. Threads

The forms are [`spawn` and `join`](../../graph/threads.md), and [`wait` and
`wake`](../../graph/threads.md#sleep). The interpreter runs all four. Programs for macOS on
aarch64 start threads, and no other lowerer does yet.

| Rule | |
| --- | --- |
| Start | `spawn` runs a function of the module without results, with inputs of any type but those of owned memory. What the starter wrote before is visible to it. The result is a handle, or 0 if no thread began |
| End | When the function returns. `join` waits for that. Each handle is joined once, and the return of the export traps while a thread is not joined |
| Whole run | A trap in one thread ends all |
| Room | Each thread has the full `room` for itself, and the lowering reserves a stack for each |
| Budget | A module with `spawn` has no `spend`. The order of threads would decide who runs out |
| Streams | Each `read` and `write` is one step for all threads |

The [memory model of Lyren][l22] gives the meaning of the orders. Atomic forms work on
flat addresses that are a multiple of the width, and trap otherwise.

**Races.** Lyren forbids a plain access that races with another thread. Coda has no
undefined behavior, so it says what happens. Each byte that a plain load gives is the
start value or was written there by some store. It is never older than a value that the
reading thread is bound to see. The bytes of one word can come from different stores.

Three rules for passes and lowerings follow. They hold in every library image and in
every module that has `spawn`, an import or an atomic form.

1. One load never becomes two. A value without a register is kept in a slot and not read
   again from its address.
2. No store is added, widened or moved to a path that did not have it.
3. No plain access moves up over an acquire, down over a release, or across a `fence`.

The read of `*a` inside `wait` is an atomic load (no data race with an `ast` or
`armw` on `*a`); `t == 0` returns immediately (`1` if `*a != b`, else `2`).
`wake(a, n)` treats `n` as unsigned `i32` (on Linux `futex`, values above `2^31 - 1` are
clamped to `2^31 - 1`).

The library writes a mutex with these forms: `acas` from 0 to 1 with `acq` takes it, `ast`
of 0 with `rel` gives it back, and `wait` and `wake` avoid turning in a loop. Data under a
lock is plain flat memory, and that nobody touches it without the lock was checked by
Lyren, not by Coda.

This module counts to 2 with two threads. `main` waits until both have added.

```text
coda 2 {
  memory 1
  export @main
  @main() → i32 {
  ^0:
    %0 := spawn @work(64:i32)
    chk %0
    @work(64:i32)
    → ^1
  ^1:
    %1 := ald.i32.acq [64:i32]
    %2 := %1 = 2:i32
    ? %2 { 0 ↦ ^2, _ ↦ ^3 }
  ^2:
    %3 := wait [64:i32], %1, -1:i64
    → ^1
  ^3:
    join %0
    ← 0:i32
  }
  @work(%0: i32) → () {
  ^0:
    %1 := armw.add.i32.rel [%0], 1:i32
    %2 := wake [%0], 1:i32
    ←
  }
}
```

## 5. Programs

`main` has no inputs. It has no result, as on main, or one `i32`, whose low 8 bits are
the status. The start code offers these services as imports.

| Service | Signature | |
| --- | --- | --- |
| `argc`, `arg_size`, `arg_copy`, `exit` | [Settled](../../graph/imports.md#services-of-the-process) | One argument at a time, without the zero behind it, and the end of the process |
| `environment_size` | `() → i32` | Bytes of the whole environment, a zero byte behind each part. `unsupported import` so far |
| `environment_copy` | `(flat.rw[%1 × 1], hid) → ()` | Writes them. The number of bytes has to be `environment_size`, else it traps. `unsupported import` so far |

The two environment services read one immutable snapshot supplied by the
host at program start. It contains only the entries the host grants, in
the supplied order, as raw `name=value` bytes with one zero after each entry.
The size includes each terminator. An empty snapshot has size zero. Check
the entire destination and exact length before writing. A missing service
is an unsupported import, distinct from an empty snapshot. Neither service
reads the compiler's own process environment.

The first argument is the name of the program. Files, clocks, sleep, sockets, random
bytes, `stderr` and processes are system calls under Linux, `libSystem` C imports under
`aarch64_macos`, and imports in WASI. Lyren's library declares them for each target.
Handler-interceptable host operations (`io`, `fs.read`, `fs.write`, `process`, `clock`,
`random`, `net`) lower through the active handler or default host imports, whereas
`foreign` declarations lower directly to `c` imports and bypass handlers.
Lyren's `exit` sum (`success` / `failure u8`) lowers to `main -> i32`, and an unhandled
`fail` at `main` writes its message to `stderr` and returns status `1` (never traps).

`read` and `write` of main stay. They end the program when a stream fails, which suits a
filter. Lyren's `io.read` returns its failure, so it uses an import.

## 6. Checks

The first code is the one for a text, and the second one the one for a module.

| Reason of a refusal | Text | Module |
| --- | --- | --- |
| A second import, or a second function, of one name | T7 | D8 |
| An import with the name of a function | T13 | D8 |
| An unknown origin, service, type at the boundary, mode or reach | T4 | D10 |
| `flat` or `hid` as a result | T4 | D10 |
| An export that names an import | T13 | D10 |
| A symbol for C that is no identifier | T13 | D10 |
| A second export with one symbol for C | T7 | D10 |
| A range or a hidden type in an export for C | T4 | D10 |
| An export for C with more than one result, except the words or floats of a [record](#31-types-at-the-boundary) | T13 | D10 |
| An export for C with another number of inputs or results than its function, as `G3@exports.NAME` | G3 | G3 |
| One with a type that does not fit the function, as `G2@exports.NAME` | G2 | G2 |
| `&@f` of an import | G10 | G10 |
| `⇒` to an import | G6 | G6 |
| More than one result besides `own` and `state`, except the words or floats of a record of C | T13 | D10 |
| A length that names no input, has a factor of 0, or names an input other than `i32`, `i64`, `hid` or `hid(i64)` | T13 | D10 |
| A system call with more than six inputs that are not hidden, with a float, or with another result than one `i64` | T13 | D10 |
| A service with other types than its own | T13 | D10 |
| `!stack(0)` | T5 | D10 |
| `!stack` for another origin than C | T13 | D10 |
| `choose` without two outcomes, two outcomes without `choose`, no scalar C type in either one, two different ones, or `not_negative` for a type without a sign | T13 | D10 |
| `flat` in a module without `memory`, as `G7@imports.NAME` | G7 | G7 |
| `spawn` of an import or of a function with results | G12 | G12 |
| `spawn` and `spend` in one module | G12 | G12 |
| `spawn` with other inputs than its function has | G3, G2 | G3, G2 |
| An order that the [table](instructions.md#7-atomic-volatile-and-device-access) does not list | G11 | G11 |
| A type or an operation that it does not list, or `ptr` for an atomic form | T4 | D6 |

A call that takes an `own` of an import without all grants of its object is
[F15](../../graph/owned.md#rules-of-ownership). The
[thread boundary](memory.md#7-sharing-and-atomic-access) excludes F2 and F4 inputs.
The [verifier](../../graph/owned_rules.lyr) reports `unsupported profile` for
an owner, a state, a tree or a nullable pointer. Its acceptance of a bare
`ptr` is a gap. A pointer alone grants no access.

A thread with no such inputs can run in the interpreter alongside owned
code. A compiler can still report `unsupported profile` for owned memory
alone. Likewise `spend` in a library image gives `unsupported instruction`.
Neither diagnostic is a verdict about the module.

The interpreter runs an import by a model that the request names. Without one the run is
[inconclusive](verification.md#13-the-reference-interpreter).

## 7. Open points

| Question | State |
| --- | --- |
| Portability of `linux n` between architectures | Raw syscall numbers differ across `x64`, `aarch64`/`riscv64`/`loongarch64`, and `ppc64le`/`s390x`. Open: target-gated raw numbers vs named Linux syscall identifiers |
| Provisional `send`/`stop` actions (#3291) vs F0 `imports` | #3291 adds `send`/`stop` for immediate x64 `lyr build` wins; open whether they are replaced once `imports` land or kept alongside `read`/`write` |
| The end of a loan from C | An import can grant `r` for bytes of C, for instance `strlen` for those that it counted. A grant ends only in a call that takes it, so C needs a function for that, even an empty one |
| An address that C writes into memory, such as in `getaddrinfo` | It is a word, and no word becomes a `ptr`. A small C function returns it as its result |
| Calling a function pointer received from C | [Export addresses](#32-exports-with-a-signature) cover the other direction. A word cannot be called as a Coda `fn` |
| Pointers to flat memory inside of a structure, such as `iovec` | A form that gives the address for the machine would make a value depend on the image. Suggested: calls without such structures, `pwrite` for `writev` |
| Read-only data | Wanted for boards, which keep it in flash |
| Records by value in a C signature | An import lists the words of one, and [two results](#31-types-at-the-boundary) for up to 16 bytes, or a result for each of up to four equal floats on AAPCS64. Open: other results above 16 bytes there, whose address goes in `x8`, and all records in exports. See [gaps](overview.md#10-what-is-missing-for-all-of-lyren) |
| Stack consumed inside foreign code | The host vouches for the C stack bound. [Entry depth](#32-exports-with-a-signature) is checked separately |
| Threads of Wasm | [Wasm](wasm.md#12-open-points) names no standard way to start one |

[l22]: ../../../lyren/.x/spec/22-memory.md
[l35]: ../../../lyren/.x/spec/35-abi.md
