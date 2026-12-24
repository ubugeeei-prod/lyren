# External boundaries, profile 1

[34 · Development artifacts and incremental reuse](34-artifacts.md) · [Contents](README.md) · [36 · Foreign interoperability and freestanding systems](36-freestanding.md)

Keep internal calling conventions private and rebuildable. External
exports use the [interface record](18-interfaces.md) with subject, symbol,
convention, target, layout and failure policy. A symbol is an explicit
nonempty ASCII C identifier, exact and case sensitive at the C API.
Apply only the object format's prescribed platform decoration. Reject
colliding definitions, implicit exports and incompatible imports before
linking whenever signatures are available. Require a checked adapter or
explicit unsafe declaration for untyped external symbols.

## Native

The first native C profile is Linux x86-64, little-endian, System V AMD64
LP64. Use the [processor ABI](https://gitlab.com/x86-psABIs/x86-64-ABI)
for argument classification, return registers, stack, alignment and
callee-saved state. Permit fixed 8/16/32/64-bit integers, f32, f64,
thin pointers in the declared address space and nonempty C-layout
records of those fields. No varargs, implicit closures, untagged unions,
bitfields, packed references or uninstantiated generics. Other targets
need their own checked profile. An explicit C boundary does not authorize
linking libc into the freestanding distribution.

Natural alignment equals scalar byte size. Pointers occupy eight bytes.
Place fields in declaration order at the next multiple of their alignment.
Use maximum field alignment and round total size up to it. Check claimed
offsets and sizes. Reject overflow. Ignore padding on input and in equality.
Zero any padding before exporting a serialized byte image. Do not treat
native call padding as serialized data. Use a u8 for Boolean interchange
and check 0 or 1 before constructing a Boolean. Validate tags, lengths,
alignment, validity, initialization and authority before safe access.
No automatic transmutation between domains.

Pass slices as pointer and unsigned target-sized length in elements.
A null address is permitted only for an empty foreign descriptor. Convert
that case to the canonical empty view without dereference. Check scaling,
address overflow and the full accessible range. Borrowed storage expires
at return unless a longer loan is explicit. An owning transfer passes
a context and matching release operation. Transfer only on success.
The recipient must release exactly once. No implicit allocator matching.
Fallible functions return signed i32 status (zero success) and initialize
an output slot only on success. Catch permitted failures in the adapter.
No exception, unwind, suspension or cancellation crosses the boundary.
Reject exports whose reachable effects cannot meet that contract.

## WebAssembly

Select profiles explicitly. Core32 uses memory 0, 32-bit offsets, i32
for integers through 32 bits, i64 for 64 bits and matching float lanes.
Define extension by signedness and check narrow incoming ranges. Use
checked offset/length pairs for byte spans. Offset zero is an ordinary
linear-memory offset. Revalidate bounds after memory growth and never
retain a host view across reentry. Core imports only declared functions.
Each is a host capability that the build grants by module, name and
signature. Refuse a module with any other import. A native import resolves
to a symbol of a linked object and needs no such grant.
Preview 1 uses explicit wasm32 preview1 imports and no component types.

The component profile uses version-locked WIT worlds, Wasm32, UTF-8 and
the [Canonical ABI](https://github.com/WebAssembly/component-model/blob/main/design/mvp/CanonicalABI.md).
Pin the ABI revision with the world in build inputs. Validate lifted
strings, lists, discriminants, resource identity and borrow scope. Require
the selected realloc and post-return functions where the lowering needs
them. Copy retained borrowed data before post-return. Consume own handles
once. Use WIT result for recoverable failures. Bind WASI 0.2 interfaces
only when imported by fully versioned name. An import binds only to the
interface of the world with the same name and version. Refuse any other
version, a later patch included. Do not infer host services from a target.
Async component proposals, memory64 and unpinned world versions are
outside this profile. No silent fallback to preview1.

## Binding and target selection

A declaration can have multiple bindings with distinct public symbols.
Resolve one binding per (target, direction, symbol). For example, given
the checked header layout in [interfaces](18-interfaces.md) and a pure
function change from header to header, the following metadata selects an
export. Strings identify manifest values, never a lookup in the host.

```lyren
let change_export := (
  subject    := change,
  direction  := "export",
  symbol     := "ly_change",
  target     := "x86_64-linux-none",
  convention := "sysv64",
  failure    := "infallible",
)
```

An import resolves its subject to a declared signature. Use the same
metadata with direction "import". Match the lowered signatures ignoring
direction and local names. Require a separate binding for a different
calling convention. Select board profile thumbv7m-none-eabi with
convention aapcs32-base as described in [board startup](36-freestanding.md).
The target names are Lyren keys, independent of foreign compiler flags.
Emit ELF64 x86-64 or ELF32 Arm EABI5 respectively, little endian, with
static relocation for the default image. Use relocatable objects for
libraries. Keep external symbol names intact even with full LTO.

Resolve target configuration before instantiating target-specific code.
Check well-formed generic signatures and bodies under their declared
feature assumptions. A static target selection can exclude a specialization.
A runtime branch alone cannot license an unavailable instruction. Require
a checked feature test dominating dispatch into an isolated implementation,
a baseline fallback and a target permitting detection. Keep feature
requirements on functions through inlining, cloning and LTO. Reject
unsupported reachable operations before code emission. Repeat the audit
on imported objects and final code.

For native profile 1 use a single flat data address space with separate
RAM, read-only and device permissions. Code pointers have their own
call signatures. No implicit conversion to data pointers. Pass a span as
two consecutive parameters, pointer then length. Pass an owned span as
those parameters followed by context and a nonthrowing C function pointer
taking context, original pointer and original length and returning void.
Pass callbacks as function then context, with context the first parameter
of each invocation. Keep distinct resources separate. A status result
uses the final parameter for a nonnull, writable, aligned, exclusive output
pointer when a payload exists. On failure leave its bytes untouched.
Validate these preconditions or require them as explicit unsafe assumptions.
No pointer metadata, proof or dictionary is added to this signature.
