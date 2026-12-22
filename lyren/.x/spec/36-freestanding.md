# Foreign interoperability and freestanding systems

[35 · External boundaries, profile 1](35-abi.md) · [Contents](README.md) · [37 · Design decisions](37-decisions.md)

## One foreign contract

Each public binding has a checked [ABI entry](35-abi.md). Generate matching
declarations, layout assertions and a versioned manifest from one
resolved signature. Import only the supported declarative subset of a
header. Require preprocessed declarations with pinned macros and target
when conditional compilation matters. Reject unsupported calling
conventions, bitfields, unchecked flexible arrays and ambiguous packing.
Never execute a header generator implicitly during ordinary builds.

Use flat unmangled C symbols for the common surface. Publish C headers,
Rust declarations, Zig declarations and thin C++ wrappers. Expose the
same signature fingerprint in a sidecar for both directions. It covers
target, convention, symbol bytes, scalar signedness, layout, validity,
borrows, error protocol, callback lifetime and deallocator. Reject known
disagreement before linking. For an untyped external binary require an
explicit unsafe import, not fabricated evidence. Provide object and
archive output without an entry point or automatic initialization.
Keep cross-language LTO optional. A foreign object is opaque unless its
exact IR, target and effect contract are supported.

| Peer | Required boundary |
| --- | --- |
| C | Fixed-width scalars, explicit lengths, C records and opaque handles. Use the exact prototype including void for no arguments. |
| C++ | [C linkage](https://eel.is/c++draft/dcl.link), nonthrowing wrapper, plain trivially copyable standard-layout records. Catch exceptions inside the wrapper or require a nonthrowing implementation. Keep classes, templates, exceptions and standard-library containers behind handles. |
| Zig | [extern struct and C calling convention](https://ziglang.org/documentation/0.15.2/). Translate slices to spans and error unions to the status protocol. No dependency on the default Zig layout. |
| Rust | [repr(C)](https://doc.rust-lang.org/reference/type-layout.html) on every shared aggregate and [extern C](https://doc.rust-lang.org/reference/items/external-blocks.html) calls. Keep Vec, trait objects, Rust references and unspecified enum layouts inside Rust. Prevent panic from crossing the boundary. |

A handle is an opaque non-dereferenceable identity outside its owner.
Record ownership transfer at the successful return edge. Retain allocation
origin through release. A callback consists of a typed function and a
context pointer with an explicit borrowed or registered lifetime. Specify
thread affinity, reentrancy, cancellation and quiescence. Reject calls
after revocation. Wait for in-flight calls before freeing the context.
C strings have explicit encoding, accessible length including terminator
and interior-NUL policy. Prefer length-bearing UTF-8 spans.
Zero-copy requires compatible validity, lifetime and aliasing evidence.
Never insert an invisible allocating conversion.

The [peer fixtures](../tests/interop/README.md) cover all four languages.
Require both directions for each supported compiler/target combination.
Test the peer against a reference peer before trusting a Lyren failure.
Do not assume native C++ or Rust ABI compatibility across compilers.

## Capability ladder

Resolve capabilities per reachable operation, including implicit defaults,
panic paths, cleanup, helpers, generic instantiations and exported callbacks.

| Profile | Allowed assumptions |
| --- | --- |
| no_std | env.core, freestanding facade re-exports and explicitly supplied services. No ambient OS or standard runtime. |
| no_heap | No general heap. Fixed caller storage and bounded region providers are possible. |
| no_alloc | No dynamic reservation, including arena suballocation. Fixed local or static storage is possible. |
| freestanding | no_std plus no CRT, libc, host startup, OS services or dynamic loader. An explicit board allocator can be selected. |
| bare minimum | freestanding plus no_alloc, no TLS, no unwinding, no ambient entropy, no hidden initialization and no runtime thread service. |

No profile implies that all memory is free. A bounded stack is still a
resource. The Linux self-host route can use direct kernel services and
is not a bare-metal target. Hosted Darwin linkage is a separate profile.
A foreign object with unverified effects cannot silently satisfy no_alloc.
Require a reviewed import contract and a link audit.

## Board contract

Start with little-endian Cortex-M3 Thumb, soft-float base
[AAPCS32](https://github.com/ARM-software/abi-aa/blob/main/aapcs32/aapcs32.rst).
Support u8/u16/u32, signed counterparts, 32-bit pointers and C-layout
records of them. Use natural alignment. No hardware floating point,
operating system, process exit or system allocator is assumed.
A board descriptor names the CPU and features, address spaces, memory
ranges and permissions, reset and fault entry, vector slots, interrupt
priorities, stack bounds, section placement, initialization and halt
policy. Never infer hardware capabilities from the development host.

Require disjoint, nonwrapping flash and SRAM ranges. Validate reset
vectors at the board vector base, alignment of at least 128 bytes and
the next power of two covering the full table. Initial SP is an
eight-byte aligned exclusive stack top in SRAM or at its end. Reset PC
and implemented handler entries have the Thumb bit set and refer to
executable code after masking it. Reject missing required handlers.
Root the vector table, handlers and explicitly retained registration
sections before dead stripping. An explicitly provided reset shim and
a generated reset shim are mutually exclusive.

Before enabling interrupts, establish the stack, copy initialized data
from flash to RAM, zero bss, leave declared noinit ranges untouched and
invoke the checked nonreturning entry. No read of noinit as a typed value
without initialization evidence. Keep device mappings distinct from RAM.
Use volatile access for MMIO and explicit target barriers for ordering.
Reject unsupported atomics unless a selected implementation states its
interrupt and synchronization assumptions. Never substitute a lock in
an interrupt. Handlers must obey the board's calling and return protocol,
never block, allocate, unwind, suspend or take an interrupted lock.
Require a bound on nesting and on every reachable frame, including
hardware stacking, alignment pads, compiler saves and fault handling.
Fail a hard budget if any reachable indirect call or recursion is unbounded.

A trap enters an explicit nonreturning board policy. The bare minimum
defaults to a halt loop with no text formatting. An aborting fault is
not a cleanup path. Reject dependence on unwinding for mandatory cleanup.
Emit a loadable ELF and optional raw flash image. Raw output uses load
addresses and board-defined gap fill, never bss or address-space-sized
holes. Provide an address map beside it. Reject overlapping or oversized
regions before publishing either artifact.

## Size and linkage gates

Report per-root retention, loadable code, constants, initialized data,
zero-fill, noinit, alignment waste, relocations, unwind tables, symbols,
debug sidecars, total file bytes and peak RAM. Count data once in flash
and once in RAM. Include reserved stacks, scratch and peak live allocator
usage without double-counting a pre-reserved arena. Count actual load
ranges and gaps in the raw image. An ELF's file length is not a ROM budget.

Use function/data reachability, dead specialization elimination, summary
imports, compatible sharing and cold outlining. Never merge observable
addresses. Keep proof-only artifacts and debug metadata outside the
deployed image. Compare size builds with a matching hand-written peer at
identical target, safety checks, entry policy and optimization settings.
Any unexplained retained runtime or growth requires a symbol-level report.
Treat user byte limits as hard constraints after final linking, including
veneers and padding. Report a missed limit even if the compiler predicted
success.

Inspect full link inputs, archive members, map, relocations, undefined
symbols and load headers. Reject hidden CRT objects, constructors, dynamic
dependencies, libSystem, libc, libgcc, compiler-rt, unwinder, stack probes,
TLS and allocator hooks unless explicitly permitted by the selected
profile. Compiler-generated memory or wide arithmetic helpers must be
inlined or supplied as audited reachable Lyren code in the default profile.
A static link alone cannot establish the absence of libc.
