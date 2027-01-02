# Machine addresses, C and targets in the direct compiler

[Direct compiler](README.md) · [Storage, failures and instances](programs.md) ·
[Futures, handlers and workers](suspension.md) · [Coverage](coverage.md)

This proposal covers host interfaces and target support. Section 5 distinguishes
the existing lowerings for components, processor features and lanes. Examples
marked *tried* ran as hand-written modules on x86-64 Linux before and after
`optimize`.

## 1. The address of flat memory

An address in flat memory is an offset. The system, C and the
[native layout](../.x/spec/24-layout.md#addresses-and-offsets) want the address of the
machine. No form of Wire v1 gives it, but an import does. It gets a range, so the compiled
code passes the machine address, and a function that answers with its own input hands it
back as an `i64`:

| Target | Import | Why it changes nothing |
| --- | --- | --- |
| Linux | `mremap` of the page at offset 0 with equal lengths | A mapping that keeps its size stays |
| macOS and others with C | `memmove` of a range onto itself | It gives its first input |
| WebAssembly | None | The offset is the address there |
| A board | None yet | See [boards](#boards) |

The start code asks once and keeps the difference, called the *base* here. An answer below
0 ends the program, since `mremap` refuses an address that is not at the start of a page.
Offset 0 is at one for every size of a page. A library asks on the first call of an export.
*Tried*: a `writev` with two addresses in its structure wrote both texts, and `fork`,
`execve` and `wait4` ran `/bin/echo` with an argument.

A value that depends on the base differs between runs. It reaches a program only by
`address` and what is built on it, which have the effect `address_observation`. A record
for a [replay](suspension.md#7-time-limits-repetition-and-reports) holds these answers.
Such a number is refused in a key that outlives the run.

### What foreign code may touch

The reach `"args"` promises that foreign code touches only
[the ranges among its inputs](../../coda/.x/spec/extensions.md#f0). An address in a structure,
or a raw pointer as an `i64`, names no range. The reach `"all"` would be true and is refused
by the lowerers. So the import grants more:

| Call | Grant |
| --- | --- |
| All that the call needs is known and small | One range with the structure and what its addresses lead to |
| A function of C, or a system call with less than six inputs | One more input behind the others: a range over all of flat memory. The callee ignores an input that it does not have. *Tried* with `writev` and texts in other pages |
| WebAssembly, a system call with six inputs, a function with a variable number of inputs | No free place. The first row, or refused |
| A function of C that gets a raw pointer | The reach `!memory`, *built*: nothing of the module stays in a register over the call |
| Code that keeps an address after it returns | Refused by this lowering so far |

Coda has a reach that says it directly since
[#3599](https://github.com/lyren-lang/lyren/issues/3599) was decided:
[`!memory`](../../coda/graph/imports.md#what-a-module-promises). An import has it if one
of its inputs is a raw pointer, also in a record. An address as a `u64` says nothing about
the memory of the module, and such an import keeps the reach `"args"`.

## 2. Addresses in memory

| Where | Form |
| --- | --- |
| In a register | An offset of 32 bits. Every access goes through flat memory |
| In memory, if nobody can see it | The same, 4 bytes |
| In memory of a unit that can see it, on a target of 64 bits | The machine address, 8 bytes |

A unit can see it if it asks for the size, alignment or offset of a type that holds an
address, views its bytes, or gives it to C. Then *all* addresses in memory have 8 bytes
there, also handles, slices, texts and vecs. So one unit has one layout, and it is that
of the [native profile](https://github.com/lyren-lang/lyren/issues/3320). A store adds
the base and a load subtracts it. The list beside the module says which of the two a unit
has, so `inspect layout` never reports a native size for the short form.

- A machine address is never 0, so `option (ref a)` has one word and 0 is `none`. A load
  tests for 0 before it subtracts.
- An address in bytes that foreign code could write is compared with the base and the end
  *before* it is cut to 32 bits. One from outside is a pointer of C and never an offset. If
  the type says that it is a loan, it breaks the contract of the import and is a trap.
- The [links of a drop](programs.md#drops-without-recursion) use the same words.
- `data` is written before the base is known. So an address in a [constant](coverage.md#constants)
  is an offset there, and the start adds the base at a list of places.
- On a target of 32 bits an offset may be 0, and the option has a tag, as the chapter says.

## 3. Pointers of the program and of C

A raw pointer is an `i64` with a machine address on every native target. `address p` gives
it, and `offset`, `with_address` and `map_address` compute with it and the bounds of its
origin by [one rule](../.x/spec/23-provenance.md#one-derivation-rule).

The bounds are no part of the pointer. They are two more words in registers or in the
frame, beside a pointer whose origin the unit knows. They go along with a call, as another
part of the [key](programs.md#6-instances). A pointer that was loaded from memory or came
from C has none. A checked derivation from it needs an origin that the source names, as a
scoped loan, a mapping or the length that came with it. Without one the unit is refused,
and nothing is assumed. A `free`, a reset or an unmap ends the origin in the checker, so an
address that is used again finds no old bounds.

| An access through it | Lowering |
| --- | --- |
| Between the base and the end of flat memory | The offset is the difference, and it is an ordinary access |
| Outside, on Linux | `process_vm_readv` and `process_vm_writev` on the own process, by way of a buffer. *Tried* with a page from `mmap` |
| Outside, with C | `memcpy` with the outer address as an `i64` |

- The answer has to be the whole length. At the end of a mapping the kernel moved 4 of 8
  bytes and called that a success. Anything but the length is a trap, as the fault would
  be, since [`read` and `write`](../.x/spec/23-provenance.md#pointer-signatures) have no
  failure. The first part of a write may have happened then.
- A **loan of foreign bytes** is a view of a copy. Its place has a
  [size that is an input](programs.md#places-of-a-size-that-is-an-input), so no provider is
  asked, and too little room takes the edge from there. The end of an exclusive loan
  writes it back. The view keeps the outer address beside it: `address`, a pointer from
  it, and a call of C get that one, so equal loans have equal addresses. Before a call of C
  under an exclusive loan the bytes are written back, and read again behind it.
- That is right only if nobody else looks meanwhile, which the contract of the loan demands
  anyway. A type for which another party may look, as one with atomic access, is refused.
- It is no zero copy, and it is slow. [Owned memory](../../coda/.x/spec/memory.md) with `ptr`
  would make it an ordinary load.
- Some systems forbid these two calls. The first access then ends the program.

## 4. Calls between Lyren and C

| Subject | Lowering |
| --- | --- |
| Numbers | One type of the [boundary](../../coda/graph/imports.md) for one. A Boolean of C is compared with 0 and 1. Floats keep all of their bits |
| Slices | The address as a range, and the length in elements, *built*. An address of 0 with the length 0 becomes the empty view |
| Texts of C | An address, the length with the zero at the end, and a test for a zero inside, which is a failure that the library names |
| An owned buffer to C | Address, length, context, and a function that releases it. That needs a [callback](#callbacks) |
| An owned buffer from C | The address and the length as `i64`, and the import that releases it. The value has a destructor that calls it once |
| Bytes of a record that leave the program | The padding is written with zeros |

A Linux unit with a frame can import a function of C, since each import states
the [stack that it needs](https://github.com/lyren-lang/lyren/issues/3560), which
`next_coda` sets to 32 KiB.

### Records by value

The boundary has numbers only, and each convention puts the parts of a record somewhere
else. An import lists the words in the order in which the machine takes them, with zeros
in registers that stay unused:

| Convention | Record of at most 16 bytes | Larger |
| --- | --- | --- |
| System V, x86-64 | One or two words in registers. If not all of them fit, the whole record goes on the stack, and later inputs still take the free registers. So those stand before it in the import, then zeros, then the record | Always on the stack: zeros for the registers that are left, then its words |
| AAPCS64 | The same, but later inputs do not take the free registers | The address of a copy, as a range |
| AAPCS64, up to four floats of one type | Each float in a register of its own. If not all of them fit, the whole record goes on the stack | The same |
| AAPCS32 | Words, in registers and then on the stack | The same |

[c_records.lyr](c_records.lyr) does what the rows for System V and AAPCS64 say. On Apple
silicon a record that goes in registers has to find all of them, or it is refused, since the
stack there has no room of eight bytes for each input. The address of a copy can go on the
stack. C may write into its copy, so each call makes one.
[c_programs.txt](../../tests/compiler/coda/next/c_programs.txt) for Linux and
[float_records.lyr](../../tests/compiler/coda/linked/float_records.lyr),
[float_results.lyr](../../tests/compiler/coda/linked/float_results.lyr) and
[copied_records.lyr](../../tests/compiler/coda/linked/copied_records.lyr) for Apple silicon
run against functions that a C compiler made.

| Result | Lowering |
| --- | --- |
| At most 8 bytes | One word |
| 9 to 16 bytes | [Two results](../../coda/graph/imports.md#records-of-c) of the import, *built* |
| Larger than 16 bytes, System V | The address of the place as the first input, a range, *built* |
| Up to four floats of one type on AAPCS64 | [A result](../../coda/graph/imports.md#records-of-c) of the import for each, *built* for Apple silicon |
| Other larger ones on AAPCS64 | Refused: their address goes in a register that no import reaches. A function of C with an output address helps |

### Exports

An adapter checks what comes in, calls, and gives the answer. Exports need
[signatures](../../coda/.x/spec/host.md#32-exports-with-a-signature), which are proposed.

| Failure policy | Answer |
| --- | --- |
| Fallible | An `i32`, 0 for success, and the numbers of the failures in the header. The result goes to the output address on success only |
| Infallible | The result itself, by the rules above. An input that no value has, as a Boolean of 2, breaks a precondition that the header states, and is a trap |

- Nothing unwinds into C. An export whose row allows a stop or an operation of the program
  is refused.
- Under WebAssembly a narrow input is compared with its range, since the host passes a
  whole `i32`.
- **Which frames.** Each call from outside gets the full `room` again, also one that comes
  while an import runs. So in a unit with callbacks the *start* of the frames is an input
  of every function with a frame, as with [workers](suspension.md#6-workers). Before a
  call that may come back the unit writes the end of its deepest frame to a word. The adapter
  starts below that. It compares the need of the export, without its cycles, with what is
  left there, and gives a status or traps if it does not fit. A cycle compares its
  frame with the lower end of the region in place of `room`. Bytes of places of any size
  and lists of free blocks go on from where they were.
- **Which thread.** Only a [shared entry](../../coda/.x/spec/host.md#32-exports-with-a-signature)
  admits another thread. It needs a separate frame region per thread
  and synchronized access to the allocator. A target without that
  support must refuse such an entry.

### Callbacks

A callback is a C export with a context as its first input. Pass
[`addr_of`](../../coda/.x/spec/host.md#32-exports-with-a-signature) of the
adapter alongside its context. The import needs `!all`. A synchronous
loan stays on the calling thread. A [registration](../.x/spec/36-freestanding.md#registered-callbacks)
that permits another thread also needs `shared` and the corresponding
capture checks. Native lowering still refuses callbacks. A Wasm table
cannot supply a native address.

| | [For one call](../.x/spec/35-abi.md#foreign-target-arms-and-callback-loans) | Registered |
| --- | --- | --- |
| Source | A parenthesized arrow among the inputs of a foreign signature | A registration that owns its captures |
| Context | The machine address of a record in the frame: the captures and the start for its frames | A number: an index into a table, and the *generation* of that entry |
| Lifetime | The call of the import. Nothing counts | Until it ends. The table is never given back, so an old number finds a newer generation and no captures |
| Called too late | Not allowed by the contract of the import | It gives the value that the registration names for this, or traps if it names none |
| End | The import returns | The entry gets a new generation, and the end waits until no call is inside. If the end comes from inside a call of the same registration, it cannot wait. Then it answers that it is still in use, and nothing changes |

A failure, a stop or a request to a handler in a callback is refused by its type. The
registration says on which thread it may be called.

### Headers and other files

One tool reads the signatures of a unit, not its code. It writes the C header with checks of
each size and offset, declarations for Rust and Zig, and a wrapper for C++ that lets no
exception through. A file beside them has the fingerprint over
[all that chapter 36 names](../.x/spec/36-freestanding.md#one-foreign-contract). Reading a
header is a separate tool too, for declarations behind the preprocessor. It refuses what
it does not know and writes `foreign` declarations as source.

## 5. Targets

`next_coda` is not told the target. The request has to name it, with the layout, the
features that are promised, and the system.

| Target | What differs |
| --- | --- |
| x86-64 and aarch64 Linux | System calls, with the numbers of the processor. `send` and `stop` are `write` and `exit_group` where the lowerer does not have them |
| macOS | Functions of `libSystem`. `write` and `exit` replace `send` and `stop`, so its units need not wait for these. Arguments, and functions with a variable number of inputs as `open` with a mode and `fcntl`, need a small function of C, or a form in Coda |
| WASI Preview 1 | Imports with the origin `wasm`. Offsets are addresses there. A structure and its texts are packed into one range where the signature allows it. `proc_exit` ends a program |
| WebAssembly without a system | An import for each function that the build [grants by module, name and signature](../.x/spec/35-abi.md#webassembly). Any other one is refused |
| Components | [World mode](README.md#world-mode) and [compile_component](../../coda/component/README.md) already produce components for supported WIT types. The proposal extends this to resources with destructors and allocation through a provider |

### Features of the processor

[`cpu.find avx2`](README.md#features-of-the-processor) already lowers to
`["feature","x86_64.avx2"]`. The implementation with `needs` runs behind
a guard. The [verifier](../../coda/graph/features.md#guarded-functions)
checks that guard. The interpreter can take `+x86_64.avx2`, and programs for Linux
test the processor at startup. Other targets can give
[zero](../../coda/graph/features.md#who-answers). `cpu.find sha256` is the same for the steps of
SHA-256, on aarch64 too.

Further features and build profiles that promise a feature remain proposals.
For a promised feature the test would be constant. A target that permits
no detection can give `none`. Refuse an unsupported test otherwise.

### Lanes

[`next_coda`](README.md#vectors-of-lanes) already groups lanes into
[`v128`](../../coda/graph/vectors.md) values. A full group loads or stores
16 bytes at once. The last incomplete group moves lane by lane, so no access
reaches past the last element. A scalar lowering on further targets would
have to give the same results.

### Boards

The module's memory starts [behind the stack and the state](../../coda/system/README.md#a-board),
so an offset is no address there either. How large the state is depends on the module. Only
the lowerer knows the base, and a board has no imports. Until Coda gives it, a unit for a
board that asks for an address is refused.

| Subject | Lowering |
| --- | --- |
| Profile | A unit for `no_alloc` must rule out every dynamic reservation, including internal blocks. For the bare minimum it has no import either. Both are [checked](coverage.md#bounds) |
| Memory | Exactly what is needed: constants, frames, and the pages of a provider that the source names. No lists and no cursor without a request |
| Constants | `data` that the start copies, which the lowerer for a board refuses so far. One that is evaluated at the start is refused in the bare minimum, which allows no hidden initialization |
| `noinit` | A range at the end of the memory that no code clears. Today's start clears all of it |
| Interrupts | Each handler is an export without inputs. Each priority has its own region for frames, since it interrupts the ones below. The [bound](coverage.md#bounds) is the sum over the priorities |
| What a handler may not do | Ask for a block, wait, stop, fail, or take a lock. A handler that reaches one is refused |
| Failure in `main` | It halts without a text. The word that the board leaves knows only *returned* and *trap*, so the failure is a trap |
| Words of 64 bits | Two words of 32 bits where the processor has none |

A table with a handler of the program, code in RAM beside the flash, an image without the
header of ELF and a map of the addresses are missing in the board of Coda.

### Devices

Lower a [checked port](../.x/spec/23-provenance.md#device-access) to its
[declared mapping](../../coda/.x/spec/wire-v2-records.md#device-operands)
and byte offsets. Check a dynamic port at construction so a bad offset
takes `fail bounds` even if the port is never used. Never truncate to
`i32` before checking. Preserve one transaction per volatile operation,
in order. A Coda trap on a malformed dynamic access cannot implement
a catchable source failure. Until the target supports the mapping and
the exact transaction, refuse the unit
([#3537](https://github.com/lyren-lang/lyren/issues/3537)).
