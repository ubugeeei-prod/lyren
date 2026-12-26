# Instances, start data, imports and threads

[Contents](README.md) · [Overview](overview.md) · [Instructions](instructions.md) ·
[Types](types.md) · [Memory](memory.md) · [Machine](machine.md) · [Wasm](wasm.md)

Status: proposed, step F0, and step F3 for threads. The graph package reads
[`data`](../../graph/data.md) and [`imports`](../../graph/imports.md) without `choose`,
`start` and owned memory. No tool reads the other forms. The
instructions stand in the [table for flat
memory](instructions.md#5-flat-memory-and-other-actions).

With this page a Lyren program can keep all of its data in flat memory and still talk to
the system, to C and to other threads ([ADR-078](decisions.md#adr-078)).

## 1. Fields of the module

The new fields stand in this order. One that is not needed is left out, as main does it
with `memory` and `room`.

```text
version, memory, room, data, imports, exports, functions
```

This program prints one line with a system call of Linux. A result below 0 is an error
and becomes the status 1.

```json
{"version":1,"memory":1,"data":[[16,"68656c6c6f0a"]],
 "imports":[{"name":"write_out","from":["linux",1],"args":["i32",["flat","r",["arg",2,1]],"i64"],"results":["i64"],"reach":"args"}],
 "exports":["main"],"functions":[
  {"name":"main","results":["i32"],"blocks":[
    {"args":[],"body":[["const","i32",1],["const","i32",16],["const","i64",6,0],["call","write_out",0,1,2],["const","i64",0,0],["lt_s",3,4]],"end":["return",5]}
  ]}
]}
```

### 1.1 `memory`

The limit of 255 pages rises to 16,384 pages (1 GiB, as proposed incrementally in #3291)
and up to 65,536 pages (4 GiB) on 64-bit native targets, with `1 <= memory <= 65536`. On
Wasm32, flat memory is capped at `65536 - reserved_pages` whenever WASI exchange, stack,
or object pages follow it (so total Wasm32 pages never exceed 65,536). An address stays
an `i32`. Memory does not grow during a run. A page that nobody touches costs nothing
under Linux and in Wasm engines, so a program can ask for much. Raising the page cap
under `"version": 1` shifts the `P9` boundary for older Wire v1 readers. A tool with
less room answers `inconclusive room`. Addresses of 64 bits wait for a program that
needs more.

### 1.2 `data`

A nonempty list of `[address, bytes]` (omit `data` when empty). `address` is a
non-negative integer offset in bytes (`0 <= address < 65536 * memory`). These bytes
stand in memory before the first instruction, and all others are 0. The bytes are pairs
of the digits `0` to `9` and `a` to `f`.

| Refused | |
| --- | --- |
| An odd number of digits, another character, an empty string | P1 |
| A module without `memory` | G7, as `G7@data` |
| A range that leaves the memory, or does not start at or behind the end of the one before | P10 |
| More than 16,777,216 bytes together | P9 |
| No segment | P8 |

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
- Two threads of a foreign program may call exports at once. The rules of
  [section 4](#4-threads) (including the three race-safety pass rules and synchronized
  stream buffers) hold for every library image. A library image cannot use `spend`.
- Each call from outside starts with the full `room`, also a call from within an import.
  The verifier cannot see how deep such calls nest. Foreign code has to bound that.
- A trap ends the process, not only the call. No export of the instance runs after it.

## 3. Imports and exports

An import is a function without a body. `call` uses its name. It stands in one space
with the functions. Omit `imports` when empty. Fields of an import stand in this fixed
order: `name`, `from`, `args`, optional `choose`, `results`, `reach`.

| Field | Contents |
| --- | --- |
| `name` | A name as in main |
| `from` | Where the code is, see below |
| `args` | Input types at the boundary |
| `choose` | Optional (`"zero"`, `"not_zero"`, `"not_negative"`), only with 2-outcome `or` `results` (step F2) |
| `results` | Result types at the boundary. At most one result besides `own` and `state` |
| `reach` | `"args"`: of the memory it touches only the ranges in `args`, and it calls no export. `"all"`: anything |

Nobody can check `reach` and the types. They are a reviewed assumption, like every
declaration of foreign code.

| `from` | Means |
| --- | --- |
| `["c","symbol"]` | A symbol that the linker finds, called by the C convention of the target |
| `["linux",n]` | System call n of the target architecture. At most six non-`hidden` inputs, none of them a float. The result is the `i64` of the kernel, normalized to −4095 to −1 on error (on `ppc64le_linux`, the lowerer negates `r3` when `CR0.SO` is set) |
| `["wasm","module","name"]` | An import of the Wasm module |
| `["start","service"]` | A service of the start code, [section 5](#5-programs) |

A symbol is a C identifier, exact and case sensitive ([chapter 35 of Lyren][l35]). The
two strings for Wasm have printable ASCII without `"` and `\`. A lowering refuses a
`from` that its target does not have. Two imports may name the same symbol with other
types. That serves C functions such as `ioctl`, and a pointer that is sometimes null:
one import takes the range, the other one an `i64` of 0.

### 3.1 Types at the boundary

| Type | Value in Coda | Foreign code gets |
| --- | --- | --- |
| `"s8"` `"s16"`, `"u8"` `"u16"` | `i32`, the low bits | The number, extended by its sign or by zeros. A result is extended before Coda sees it |
| `"i32"` `"i64"` `"f32"` `"f64"` | The same | The same |
| `["flat",mode,length]` | `i32`, an address | The address of that byte for the machine, or the offset in Wasm |
| `"hidden"`, `["hidden","i64"]` | `i32`, `i64` | Nothing. It only serves as a length |

- `mode` is `"r"` if foreign code reads the range and `"rw"` if it may write it.
- `length` is a non-negative literal number of bytes, or `["arg",k,s]` with `s >= 1`:
  the input at place k, without a sign, times the literal s. Place k has the type `i32`,
  `i64`, `"hidden"`, or `["hidden","i64"]`.
- The call traps before it starts if the range is not inside of the memory. The product
  `arg * s` and the sum `address + length` are checked in exact unsigned arithmetic
  without 64-bit or 32-bit wrap. The rule for 0 bytes is that of `copy`.
- `flat` and `hidden` are no results. A pointer or handle that C returns is an `i64`.
  Coda can keep it and pass it back, and it can do no more with it.
- C may keep the address of a range until the instance ends, if `reach` is `"all"`.
- A Boolean of C is a `"u8"`. The producer compares it with 0 and 1.

`puts` needs no length, but the check does. The producer passes the length of the text
with its zero byte.

```json
{"version":1,"memory":1,"data":[[16,"68656c6c6f00"]],
 "imports":[{"name":"put_line","from":["c","puts"],"args":[["flat","r",["arg",1,1]],"hidden"],"results":["i32"],"reach":"args"}],
 "exports":["greet"],"functions":[
  {"name":"greet","results":["i32"],"blocks":[
    {"args":[],"body":[["const","i32",16],["const","i32",6],["call","put_line",0,1]],"end":["return",2]}
  ]}
]}
```

### 3.2 Exports with a signature

An element of `exports` is a name as on main, or a declaration for C.

```json
{"name":"add_one","symbol":"ly_add_one","args":["u8"],"results":["u8"]}
```

The types are those of the table above without `flat` and `hidden`, and each fits the
type of the function. Symbols are distinct. C passes a pointer as an `i64`. Reading what
it points to needs [owned memory](#34-owned-memory-at-the-boundary).

### 3.3 What a pass may assume

A call of an import is an action. It keeps its place among the actions, calls and traps,
and it is never dropped or shared. With `"args"` a load of a byte outside of the ranges
gives the same before and after the call. With `"all"` nothing is known afterwards.

### 3.4 Owned memory at the boundary

Step F2 adds these types to both tables. They give Lyren the bytes of C in place, and
they give C the bytes of an owned object.

| Type | Foreign code gets |
| --- | --- |
| `"ptr"`, `["ptr",align]` | The address |
| `["own",p,size,by]`, `"state"` with its [grants](types.md#31-grants-in-a-type) | Nothing |

- The grants are all that the call may touch of owned memory. A range that it gives back
  is not touched after the call. `reach` speaks about flat memory and exports.
- An object that C made has the name of an import as its `by`. A call of that import
  takes the `own` and all grants, and ends the object. `free` refuses it.
- That C keeps to all this is an assumption, like the rest of the declaration. In an
  export it is an assumption about the caller.
- An export for C has no [outcomes](instructions.md#outcomes).

An import can have two outcomes. The field `choose` says which value of the C result
leads to the first one: `"zero"`, `"not_zero"` or `"not_negative"`. The C result stands
first in at least one outcome (so its exact C return width is known; if present in both
outcomes, both must name the same scalar C type, and `"not_negative"` requires a signed
integer type). A `ptr` is possible only in the first outcome of `"not_zero"`. So a null
pointer never becomes a `ptr`. For an import returning a new `own` and grant of length
`["at", ["in", k], s]`, the caller must prove `in[k] * s <= 2^63 - 1` (or the import's
failure outcome triggers above `2^63 - 1`).

```json
[{"name":"take","from":["c","malloc"],"args":["i64","state"],"choose":"not_zero",
  "results":["or",[["ptr",16],["own",0,["at",["in",0],1],"give"],["state",[0,0,["at",["in",0],1],"w"]]],["state"]],"reach":"args"},
 {"name":"give","from":["c","free"],"args":["ptr",["hidden","i64"],["own",0,["at",1,1],"give"],["state",[0,0,["at",1,1],"w"]]],"results":["state"],"reach":"args"},
 {"name":"read","from":["c","read"],"args":["i32","ptr","i64",["state",[1,0,["at",2,1],"w"]]],"choose":"not_negative",
  "results":["or",["i64",["state",[["in",1],0,["at",0,1],"rw"],[["in",1],["at",0,1],["at",["in",2],1],"w"]]],["i64",["state",[["in",1],0,["at",["in",2],1],"w"]]]],"reach":"args"}]
```

After a successful `read` the first bytes have values, as many as C says, and the others
have none. `give` asks for the mode `w`, so it takes bytes with and without values.

## 4. Threads

| Rule | |
| --- | --- |
| Start | `thread` runs a function of the module with one `i32`. What the starter wrote before is visible to it |
| End | When the function returns. There is no form for joining. The library stores a flag with `release` and wakes who waits |
| Whole run | A trap in one thread ends all. So does the return of `main` |
| Room | Each thread has the full `room` for itself, and the lowering reserves a stack for each |
| Budget | A module with `thread` has no `spend`. The order of threads would decide who runs out |
| Streams | Each `read` and `write` is one step for all threads |

The [memory model of Lyren][l22] gives the meaning of the orders. Atomic forms work on
flat addresses that are a multiple of the width, and trap otherwise.

**Races.** Lyren forbids a plain access that races with another thread. Coda has no
undefined behavior, so it says what happens. Each byte that a plain load gives is the
start value or was written there by some store. It is never older than a value that the
reading thread is bound to see. The bytes of one word can come from different stores.

Three rules for passes and lowerings follow. They hold in every library image and in
every module that has `thread`, an import or an atomic form.

1. One load never becomes two. A value without a register is kept in a slot and not read
   again from its address.
2. No store is added, widened or moved to a path that did not have it.
3. No plain access moves up over an acquire, down over a release, or across a `fence`.

The read of `*a` inside `wait` is an atomic load (no data race with `atomic_store` or
`atomic_rmw` on `*a`); `t == 0` returns immediately (`1` if `*a != b`, else `2`).
`wake(a, n)` treats `n` as unsigned `i32` (on Linux `futex`, values above `2^31 - 1` are
clamped to `2^31 - 1`).

The library writes a mutex with these forms: `atomic_cas` from 0 to 1 with `acquire`
takes it, `atomic_store` of 0 with `release` gives it back, and `wait` and `wake` avoid
turning in a loop. Data under a lock is plain flat memory, and that nobody touches it
without the lock was checked by Lyren, not by Coda.

This module counts to 2 with two threads. `main` waits until both have added.

```json
{"version":1,"memory":1,"exports":["main"],"functions":[
  {"name":"main","results":["i32"],"blocks":[
    {"args":[],"body":[["const","i32",64],["thread","work",0],["check",1],["call","work",0]],"end":["jump",[1]]},
    {"args":[],"body":[["atomic_load","i32","acquire",0],["const","i32",2],["eq",2,3]],"end":["switch",4,[[0,2]],[3]]},
    {"args":[],"body":[["const","i64",-1,-1],["wait",0,2,5]],"end":["jump",[1]]},
    {"args":[],"body":[["const","i32",0]],"end":["return",7]}
  ]},
  {"name":"work","results":[],"blocks":[
    {"args":["i32"],"body":[["const","i32",1],["atomic_rmw","add","i32","release",0,1],["wake",0,1]],"end":["return"]}
  ]}
]}
```

## 5. Programs

`main` has no inputs. It has no result, as on main, or one `i32`, whose low 8 bits are
the status. The start code offers these services as imports.

| `from` | Signature | |
| --- | --- | --- |
| `argc`, `arg_size`, `arg_copy`, `exit` | [Settled](../../graph/imports.md#services-of-the-process) | One argument at a time, without the zero behind it, and the end of the process |
| `["start","environment_size"]` | `[] -> ["i32"]` | Bytes of the whole environment, a zero byte behind each part. No tool has this yet |
| `["start","environment_copy"]` | `[["flat","rw",["arg",1,1]],"hidden"] -> []` | Writes them. The number of bytes has to be `environment_size`, else it traps. No tool has this yet |

The first argument is the name of the program. Files, clocks, sleep, sockets, random
bytes, `stderr` and processes are system calls under Linux, `libSystem` C imports under
`aarch64_macos`, and imports in WASI. Lyren's library declares them for each target.
Handler-interceptable host operations (`io`, `fs.read`, `fs.write`, `process`, `clock`,
`random`, `net`) lower through the active handler or default host imports, whereas
`foreign` declarations lower directly to `["c", ...]` imports and bypass handlers.
Lyren's `exit` sum (`success` / `failure u8`) lowers to `main -> i32`, and an unhandled
`fail` at `main` writes its message to `stderr` and returns status `1` (never traps).

`read` and `write` of main stay. They end the program when a stream fails, which suits a
filter. Lyren's `io.read` returns its failure, so it uses an import.

## 6. Checks

| Reason of a refusal | Code |
| --- | --- |
| A second function or import of one name | P5 |
| An unknown `from`, type at the boundary, mode or `reach`, or empty `data`/`imports` | P8 |
| An export, `ref`, or `tail` that names an import | P5 / G6 |
| More than one result besides `own` and `state`, `flat` or `hidden` as a result | New reason |
| A length that names no input, has `s < 1` or negative literal, or names an input other than `i32`, `i64`, `"hidden"`, or `["hidden","i64"]` | New reason |
| A system call with more than six non-`hidden` inputs or a float, or with another result than one `i64` | New reason |
| `choose` without 2-outcome `or` results, missing C return type across both outcomes, inconsistent C return types, or `"not_negative"` on non-signed type | New reason |
| A deallocator import named in `by` that does not consume all `[0, size)` grants of its `own` or returns grants for that pointer | New reason |
| `flat` in a module without `memory` | G7 |
| `thread` of a function with other inputs than one `i32`, or with results | G2, G3 |
| `thread` and `spend` in one module, or `spend` in a library image | New reason |
| An order, type or operation that the [table](instructions.md#7-atomic-volatile-and-device-access) does not list (including `W = "ptr"` on flat-memory atomics) | New reason |

The interpreter runs an import by a model that the request names. Without one the run is
[inconclusive](verification.md#13-the-reference-interpreter).

## 7. Open points

| Question | State |
| --- | --- |
| `["linux", n]` architecture portability | Raw syscall numbers differ across `x64`, `aarch64`/`riscv64`/`loongarch64`, and `ppc64le`/`s390x`. Open: target-gated raw numbers vs named Linux syscall identifiers |
| Provisional `send`/`stop` actions (#3291) vs F0 `imports` | #3291 adds `send`/`stop` for immediate x64 `lyr build` wins; open whether they are replaced once `imports` land or kept alongside `read`/`write` |
| The end of a loan from C | An import can grant `r` for bytes of C, for instance `strlen` for those that it counted. A grant ends only in a call that takes it, so C needs a function for that, even an empty one |
| An address that C writes into memory, such as in `getaddrinfo` | It is a word, and no word becomes a `ptr`. A small C function returns it as its result |
| Function pointers from and to C | No form yet. See the [gaps](overview.md#10-what-is-missing-for-all-of-lyren) |
| Pointers to flat memory inside of a structure, such as `iovec` | A form that gives the address for the machine would make a value depend on the image. Suggested: calls without such structures, `pwrite` for `writev` |
| Read-only data | Wanted for boards, which keep it in flash |
| Records by value in a C signature | Not in F0 imports/exports yet (required by `35-abi.md` for `layout c` records); see [gaps](overview.md#10-what-is-missing-for-all-of-lyren) |
| Bound for nested calls through foreign code | Assumed, never checked |
| Threads of Wasm | [Wasm](wasm.md#12-open-points) names no standard way to start one |

[l22]: ../../../lyren/.x/spec/22-memory.md
[l35]: ../../../lyren/.x/spec/35-abi.md
