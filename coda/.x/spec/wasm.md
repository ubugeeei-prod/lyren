# WebAssembly

[Contents](README.md) · [Instructions](instructions.md) · [Memory](memory.md) ·
[Machine code](machine.md) · [Later features](later.md)

Status: proposed, except for section 1. This page says how the Wasm compiler
translates the needed [instructions](instructions.md). It replaces chapter 21 and the
Wasm parts of chapter 20. The Component Model is a [later feature](later.md).

## 1. What main does

The [compiler of main][compile] (`//coda/graph:compile`) verifies a Wire v1 module and
writes a WebAssembly 3 core module with the same exports, flat memory (when declared),
all Wire v1 actions (`load8`, `load32`, `store8`, `store32`, `read`, `write`, `check`),
and charges (`spend`, `enter`, `leave`, `room`). It gives each value a local, nests the
blocks with `block` and `loop`, and uses multiple results and tail calls.
`//coda/graph:compile_wasi` emits WASI Preview 1 command modules (`_start`, `memory`,
`fd_read`, `fd_write`), wired into `lyr build` for optimized `wasip1` targets. All rules
there stay as they are. The rest of this page adds F0 (`data`, general `imports`,
`ref`/`call_ref`), F1 (`f32`/`f64`), F2 (`slot`/`alloc`), F3 (`atomics`/`threads`), and
F5 (`v128`).

## 2. Targets

| | Core | WASI Preview 1 |
| --- | --- | --- |
| Old name of the target | `wasm32-unknown-unknown` | `wasm32-wasi` |
| Use | A library, or a program with its own host | A command |
| Exports | Those of the module, and `memory` if there is one | The same, `memory` always, and `_start` |
| Module name of imports | `env` | `wasi_snapshot_preview1` |
| `read`, `write` | Imports `env.read` and `env.write` | `fd_read` of 0, `fd_write` of 1 |

- The build selects the target. The compiler never changes from one to the other.
- Both need WebAssembly 3 with 32-bit addresses. Atomics also need the threads
  proposal, which the build has to permit.
- Memory with 64-bit addresses and the garbage collector of WebAssembly are not used.
- The compiler adds only the imports that this table names, and each only if the
  module has the action. Every other import comes from the import list of the module.

## 3. The output

Sections stand in the order of WebAssembly. One without entries is left out.

| Section | Contents |
| --- | --- |
| Type | A type for each function and import, then those of `call_ref` and `tail_ref` |
| Import | First `read` and `write`, then the import list in its order |
| Function | All functions in the order of the module, as in main, then helpers of the compiler and `_start` |
| Table | One table of `funcref`, if the module has a `ref` |
| Memory | One memory, if the module needs one. See [section 5](#5-memory) |
| Global | The globals of section 4 that the module needs, in that order |
| Export | The exports of the module in their order, then `memory`, `_start` and `__coda_trap_code` |
| Element | The functions that a `ref` names, from index 0 on, in the order of the module |
| Code | The bodies in the same order |
| Data | One active segment for each element of [`data`](host.md#12-data) |

There is no start section and no relocation. Numbers have their shortest encoding, so
the same module and options give the same bytes.

An export of the module whose symbol is `memory`, `_start` or `__coda_trap_code` is
refused, if the compiler adds the same name.

## 4. Values and state

| Coda | Wasm |
| --- | --- |
| `i32`, `i64`, `f32`, `f64` | The same type |
| `v128` | The same type |
| `ptr` | `i32`, an offset in the memory |
| `["fn",...]` | `i32`, an index in the table |
| `state`, `own` | Nothing: no local, input or result |

What a run changes besides values and memory lives in globals.

| Global | Type | Starts with |
| --- | --- | --- |
| Stack pointer | `i32` | The end of the [stack](#5-memory) |
| Room | `i32` | The field `room` |
| Budget | `i64` | The budget of the run |
| End of input, WASI only | `i32` | 0 |
| `__coda_trap_code`, exported | `i32` | 0. Only with `spend` or with [reports](#8-how-a-run-ends) |

The host makes a new instance for each run, since a run starts with zeros in its
memory and with full counters.

## 5. Memory

There is one memory. Its parts stand in this order, each at a multiple of 16.

| Part | Size | For |
| --- | --- | --- |
| Flat | The pages of the field `memory` | Addresses of flat memory are offsets without a change |
| Exchange | 16 bytes, WASI only | Address, length, count and byte for `fd_read` and `fd_write` |
| Stack | From the charges, as for a [native stack](machine.md) | Objects of `slot`. It grows downward |
| Objects | Grows | What the allocator gives out |

If the first three parts need more than 65,536 pages, the build fails. A module with
flat memory alone has exactly its pages, as minimum and maximum. Then an engine traps
where Coda does, and no test is needed.

In every other module a flat access could reach the parts behind. So the compiler
compares first. For n pages and an access of w bytes it traps if the address is
greater than 65,536 · n − w, without a sign. It leaves the test out for an address
that is known to be in range.

This function loads a byte in a WASI module that has one page and reads its input.

```wat
(func (param $a i32) (result i32)
  (if (i32.gt_u (local.get $a) (i32.const 65535)) (then unreachable))
  (i32.load8_u (local.get $a)))
```

## 6. Instructions

A literal or an operand is on the stack before the instruction, and the result goes
to its local. `W` is the type of the access.

### 6.1 Actions

| Form | Wasm |
| --- | --- |
| `load8` `load32` `store8` `store32` | `i32.load8_u`, `i32.load`, `i32.store8`, `i32.store` with alignment 1, behind the test of section 5 |
| `load16` `load64` `store16` `store64` | `i32.load16_u`, `i64.load`, `i32.store16`, `i64.store`, with the same test |
| `copy` `fill` | `memory.copy` `memory.fill`, behind a test if parts follow the flat one |
| Import | `call`, behind a test of each `flat` range. The address is passed as it is |
| `read` in Core | `call` of `env.read`, type `() -> i32`: a byte, or −1 at the end |
| `write` in Core | `call` of `env.write`, type `(i32) -> ()`, with the low byte |
| `read` in WASI | `fd_read` for one buffer. A count of 0 is the end and gives −1, and from then on the input is not asked again |
| `write` in WASI | `fd_write` for one buffer |
| `check` | `i32.eqz`, then `unreachable` in an `if` |
| `spend` | Compare with the budget. Subtract, or end the run as *exhausted* |
| `enter` | Compare with the room without a sign. Subtract, or trap |
| `leave`, `room` | Add to the global, read it |

In WASI an error number other than 0 or a wrong count is a trap. A compiler may
collect several bytes in a larger exchange part. Then the output goes out before the
program waits for input, calls an import or ends in any way.

### 6.2 Floats

| Form | Wasm |
| --- | --- |
| `const` | `f32.const`, `f64.const` with the exact bits |
| `fadd` `fsub` `fmul` `fdiv` `fsqrt`, `widen` `narrow` | `add` `sub` `mul` `div` `sqrt`, `f64.promote_f32` `f32.demote_f64`, then the NaN rule |
| `fma` | A helper in the module. It computes the exact sum with words and rounds once. A rounded product and a second rounding would be wrong |
| `fmuladd` | `mul` and `add`, then the NaN rule |
| `feq` `flt` `fle` | `eq` `lt` `le` |
| `bits` `from_bits` | `reinterpret` |
| `from_u` `from_s` | `convert` |
| `to_u` `to_s` | `trunc`, which traps for the same inputs. Never `trunc_sat` |

**The NaN rule.** An engine may choose the sign and the lower bits of a NaN that an
operation makes. Coda has one NaN ([ADR-076](decisions.md#adr-076)). So the compiler
compares the result with itself and selects the bits `0x7fc00000` or
`0x7ff8000000000000` if they differ. It may leave this out if the result only feeds
arithmetic, `widen`, `narrow` or a comparison. Moves, loads, stores and `bits` keep
all bits.

### 6.3 Calls

| Form | Wasm |
| --- | --- |
| `call` | `call`. An import has a number like a function |
| `ref` | `i32.const` with the index in the table |
| `call_ref` | `call_indirect` with the type of the reference |
| `return_as` | The number of the outcome as an `i32`, then the results. The type of the function has the number first, then of each Wasm type as many places as the outcome with the most needs. Unused places get 0 |
| `invoke`, `invoke_ref` | The call, then `br_table` on the number |
| `tail` | `return_call`, as in main |
| `tail_ref` | `return_call_indirect` |

A reference comes only from `ref`, so there is no null entry and no test. The type
test of the engine always succeeds. A function with slots gives its frame back before
a tail call. No tail call becomes an ordinary call
([ADR-072](decisions.md#adr-072)).

### 6.4 Owned memory

The verifier has proved every access, so no test stands in front of these.

| Form | Wasm |
| --- | --- |
| `slot` | An address in the frame, at a constant distance from the stack pointer |
| `alloc` | A call of the allocator, then a branch. A size that has no `i32` takes the second edge without a call |
| `free` | A call of the release function with the address of the object. Nothing for a slot. |
| `offset` | `i32.add`, with the low half of an `i64` |
| `address` | `i64.extend_i32_u` |
| `load_at` `store_at` | The load or store of `W`. `i8` and `i16` use `load8_u` and `load16_u`, `ptr` uses `i32` |
| `copy_at` | `memory.copy`, which allows an overlap |
| `fill_at` | `memory.fill` |
| `split` `merge` | Nothing |

The alignment in a load or store is the smaller one of `align` and the size of `W`.
An object aligned to more than 16 is refused.

A function with slots subtracts its frame from the stack pointer at its start and adds
it at each return. The frame is a multiple of 16. Its size is constant, and the size of
the stack covers it, so nothing is compared.

Compiled code holds no table of objects and no bitmap of written bytes
([ADR-074](decisions.md#adr-074)).

### 6.5 Atomic and volatile access

| Form | Wasm |
| --- | --- |
| `atomic_load` `atomic_store`, here and below also with `_at` | `atomic.load` `atomic.store`. The narrow forms end in `_u` |
| `atomic_rmw` with `xchg` `add` `sub` `and` `or` `xor` | The same operation of `atomic.rmw` |
| `atomic_rmw` with `min_u` `max_u` `min_s` `max_s` | A loop: load, choose, `cmpxchg`, again if another word was there. The signed ones extend the sign of an `i8` or `i16` first |
| `atomic_cas` | `atomic.rmw.cmpxchg`, for `i8` and `i16` with a masked to its width. Its flag is a comparison of the old word with a |
| `fence` | `atomic.fence` |
| `wait` `wake` | `memory.atomic.wait32` `memory.atomic.notify` |
| `thread` | Refused, see [open points](#12-open-points) |
| `share` `unshare` | Nothing |
| `volatile_load` `volatile_store` | Refused |

Every atomic access of Wasm is `seq_cst`. That is at least as strong as each order of
Coda, so the order has no effect on the code. Wasm has no device memory, so a module
that declares a mapping is refused.

The memory is `shared` if the program has several threads. It then needs a maximum,
and all instances use the same one.

## 7. Loops with two entries

Main answers `unsupported loop with two entries`. A function with such a loop gets
another form instead, and all other functions keep theirs. A local holds the number of
the next block. A `loop` around all blocks reads it with `br_table`. An edge sets the
inputs, then the local, and goes back to the `loop`. Block 0 is the first.

```wat
(loop $next
  (block $two (block $one (block $zero
    (br_table $zero $one $two (local.get $block)))
    (; block 0, which goes on to block 2 ;)
    (local.set $block (i32.const 2)) (br $next))
    (; block 1 ;) (return))
  (; block 2 ;) (local.set $block (i32.const 1)) (br $next))
(unreachable)
```

## 8. How a run ends

| End | Core | WASI |
| --- | --- | --- |
| Return | The results of the export | `_start` returns. A status other than 0 goes to `proc_exit` |
| Trap | `unreachable`, or the trap of an instruction | The same |
| *Exhausted* | `__coda_trap_code` is 20, then `unreachable` | The same, or `proc_exit(1)` |
| A foreign function fails | The host ends the run, which counts as a trap | The same |

- In a WASI program the module exports `main` without inputs. It has no result, as in a
  [native program of main][programs], or one `i32`, the status.
- `_start` is written by the compiler. It calls `main` once.
- `proc_exit` is used only if the import list of the module has it. Without it a status
  other than 0 ends in `unreachable`. Status 1 for *exhausted* is that of a native
  program.
- *Exhausted* is no trap in Coda, but Wasm has no third way to stop. The global makes
  the difference visible to the host.
- A build can ask for reports. Then each trap also writes its reason, the
  [old code](instructions.md#11-traps) in that table, into the global. This is a
  diagnostic only ([ADR-071](decisions.md#adr-071)). For traps of instructions it needs
  comparisons in front, so an ordinary build has none of this.
- No cleanup runs after a trap.

## 9. Imports and the host

An import has a name and a signature in the [import
list](host.md#3-imports-and-exports). Its Wasm type follows from section 4, and
`["wasm",module,name]` gives its two names. The services of `["start",...]` use
`args_get` and `environ_get` in WASI and are refused in Core. The build has to grant
each one, and the host gets no other request ([Lyren's boundary rules][l35]).

| Rule | For |
| --- | --- |
| Tests the bounds of each address and length that it gets. Offset 0 is an ordinary address | Host |
| Tests a view of the memory again after the memory has grown, and keeps none after a call | Host |
| Gives back only pointers to living objects, with the grants that the signature names | Host. This is an assumption, and Coda cannot check it |
| Tests a Boolean or a narrow number that comes in. An `i32` from outside can have any bits | Module |
| Passes a span as an offset and a length | Both |

### WASI Preview 1

These 46 names are accepted, each with exactly this signature. A `4` is an `i32` and an
`8` an `i64`, in the order of the inputs. The result is an `i32`, the error number.
Only `proc_exit` has none.

| Inputs | Names |
| --- | --- |
| – | `sched_yield` |
| 4 | `fd_close` `fd_datasync` `fd_sync` `proc_exit` `proc_raise` |
| 4 4 | `args_get` `args_sizes_get` `environ_get` `environ_sizes_get` `clock_res_get` `fd_fdstat_get` `fd_fdstat_set_flags` `fd_filestat_get` `fd_prestat_get` `fd_renumber` `fd_tell` `random_get` `sock_shutdown` |
| 4 8 | `fd_filestat_set_size` |
| 4 4 4 | `fd_prestat_dir_name` `path_create_directory` `path_remove_directory` `path_unlink_file` `sock_accept` |
| 4 8 4 | `clock_time_get` |
| 4 8 8 | `fd_allocate` `fd_fdstat_set_rights` |
| 4 4 4 4 | `fd_read` `fd_write` `poll_oneoff` |
| 4 8 4 4 | `fd_seek` |
| 4 8 8 4 | `fd_advise` `fd_filestat_set_times` |
| 4 4 4 4 4 | `path_filestat_get` `path_symlink` `sock_send` |
| 4 4 4 8 4 | `fd_pread` `fd_pwrite` `fd_readdir` |
| 4 4 4 4 4 4 | `path_readlink` `path_rename` `sock_recv` |
| 4 4 4 4 8 8 4 | `path_filestat_set_times` |
| 4 4 4 4 4 4 4 | `path_link` |
| 4 4 4 4 4 8 8 4 4 | `path_open` |

The arrays, paths and results of these calls lie in the memory of the module, which
writes and tests them itself.

## 10. What the compiler refuses

A refusal here says nothing about the module. It is one line and status 1, before any
byte of output, like the [answers of main][compile]. Main names the lines. The old codes
show which reasons were one.

| Reason | Old code |
| --- | --- |
| An atomic form without permission for threads, or `thread` | V711 |
| A volatile form or a device mapping | V706, V707 |
| `alloc` without an allocator | V706 |
| WASI: an import that section 9 does not list | V706 |
| WASI: another signature than the one listed, or `main` with inputs or other results | V705 |
| An export with a name that the compiler adds | V717 |
| An object aligned to more than 16 | V712 |
| More than 65,536 pages, or more code and types than main's `unsupported size` permits | V815 |
| A cycle of calls that needs stack, without a charge or a bound | V815 |

## 11. Evidence

- A Wasm validator accepts each output before it is published.
- Each form runs in an engine and in the interpreter. Results, output and the way the
  run ends are equal, for floats bit by bit.
- Each access has a case on both sides of the end of the flat memory, also with a stack
  behind it.
- Each reason of section 10 has a module that is refused for it.
- A loop with two entries runs in both.

## 12. Open points

| Question | State |
| --- | --- |
| Depth of calls | An engine limits it and does not say where. So the promise that an admitted call [has its frame](overview.md) cannot be kept on Wasm. A module would need a stack of its own in memory, or the build a stated engine |
| Status numbers | The old design ended a trap with status 128 plus its code. Wasmtime 46 refuses every status above 125, so this is dropped |
| Who serves `alloc`? | Old rule, kept here: an import of the module. Preview 1 has no such name, so `alloc` is refused there. An allocator inside the output over `memory.grow` would serve both |
| Width of `ptr` | 32 bits here. `address` after an `offset` past 2^32 then differs from the sum modulo 2^64 that [instructions](instructions.md#6-owned-memory) demand. Accesses are not touched. The rule should say “modulo the width of an address” |
| A second memory | WebAssembly 3 permits it. Flat memory alone in one of them needs no comparison. But a foreign function sees only the exported one |
| Threads | Preview 1 cannot start one. A host can start several instances over one shared memory, and then the start data must be written once only. Each instance has its own globals, so each thread needs its own stack |
| Budget at the start | Main gives a native program 312,500,000 units for each page, at least for 16 pages. The same number here would make both end at the same place |
| A record of versions | The old design put 42 bytes into a section `coda.abi`. Main writes none, and no reader exists |

[compile]: https://github.com/ubugeeei-prod/lyren/blob/ba91ef2f3/coda/graph/README.md#compile-a-module
[programs]: https://github.com/ubugeeei-prod/lyren/blob/ba91ef2f3/coda/targets/README.md#programs
[l35]: https://github.com/ubugeeei-prod/lyren/blob/ba91ef2f3/lyren/.x/spec/35-abi.md#webassembly
