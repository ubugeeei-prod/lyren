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

## Foreign functions

A function of another language has a signature and a body that names its symbol:

```lyren
let ly_add : u32 -> u32 -> u32 := foreign (
  symbol     := "ly_add",
  target     := "x86_64-linux-none",
  convention := "sysv64",
  failure    := "infallible",
)

let load : ptr u8 -> u8 / unsafe := foreign (
  symbol     := "ly_load",
  target     := "x86_64-linux-none",
  convention := "sysv64",
  failure    := "infallible",
)
```

Such a function is called, passed and named like any other. `foreign` is a name of
the prelude and no keyword. It takes the metadata of a
[binding](#binding-and-target-selection) without a subject and a direction, as
literals.

1. `foreign` is the whole body of a declaration with a signature. For several
   targets it is the body of each arm of a match over the target, which is decided
   before code generation. Anywhere else it is an error, since the linker resolves a
   declaration and no value that a program computes.
2. The inputs and the result need a place in the C signature of the target, and the
   effects need to meet the failure policy. The row names no effect of the host and no
   operation of a program, which is an effect error at the row otherwise: they stand for
   requests, which a [handler](28-computation.md#handlers-by-clauses) or the host
   answers, and a foreign function asks nobody. One that reads or writes by itself
   names `unsafe`.
3. Nobody checks the symbol against the signature. The word `foreign` is the explicit
   unsafe declaration: its author vouches that the symbol keeps the signature and the
   rules of memory. So all that a program trusts outside of itself stands behind one
   word.
4. An author can only vouch for what holds at every call. Whether a raw pointer is
   valid depends on the call, so a signature with one among its inputs must name
   `unsafe`, and the caller takes the obligation with `with unsafe (e)`. Any other
   signature may name it as well.
5. A call for a target that no arm names is an error before code generation. A
   declaration that nobody calls is none.
6. `comptime` and the reference evaluator run no foreign code. A call there is
   refused, never replaced.
7. `with unsafe (e)` takes an obligation. It does not say that `e` does nothing, so an
   empty row is no proof of that. Each call of foreign code runs as often as the source
   says and in that order. No implementation drops one, joins it with an equal one,
   moves it over another one or runs it while it builds, also in a guard and in a
   top-level value.

A row is an upper bound. So a wrapper tells its callers that it reaches the outside if
its own signature names the effect, although its body asks nobody:

```lyren
let ly_put : u32 -> u32 / unsafe := foreign (
  symbol     := "ly_put",
  target     := "x86_64-linux-none",
  convention := "sysv64",
  failure    := "infallible",
)

let put : u32 -> u32 / io :=
  | n -> with unsafe (ly_put n)
```

A caller of `put` has `io` in its row, too. But a handler of `io` around that caller
does not see the call of `ly_put`. It answers requests, and this is none, so the C
function runs under the handler as it does without one. A wrapper whose work a test
should replace asks for an operation of its own, and a handler runs the foreign call.

A `let` that ends after its type declares an
[operation](28-computation.md#operations), which a handler or the host answers, and
no foreign function.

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

A binding exports. A function that comes from outside is
[declared with `foreign`](#foreign-functions). Match the lowered signatures of
both for one symbol and target, ignoring local names. Require a separate binding
for a different calling convention. Select board profile thumbv7m-none-eabi with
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

### Foreign target arms and callback loans

Use `match env.target.name with` for the static dispatch of rule 5.
Its subject is the canonical build target as a str, for example
`"x64_linux"`. Require disjoint literal arms and no runtime guards.
The target field of each foreign descriptor remains the explicit C
environment key, such as `"x86_64-linux-none"`. Check compatibility
with the selected build target and convention. Do not compare the two
spellings for equality. Validate every descriptor, link only the selected
one. A missing reachable binding fails before emission. Ordinary matches
retain their normal coverage rule.

A parenthesized arrow in an input of a foreign signature explicitly
declares a synchronous callback. Lower that input to a C function pointer
followed by a context pointer. The thunk takes context first. The nested
inputs and result must themselves be ABI-safe. Permit a pure row or
unsafe. No failure, unwind, suspension or host request crosses the boundary.
Capture by loan for the dynamic extent of this call. The importer vouches
for same-thread, non-overlapping, zero or more invocations and quiescence
before return. Require reusable captures and exclude conflicting aliases
through other inputs. Never store or return the pair. An escaping callback
requires a separate owning registration and checked quiescence under
[foreign loans](23-provenance.md#three-sources). A C function taking only
a code pointer cannot receive this pair.

### Names of targets

A target of machine code is a processor and a system. They are two choices, and the
name has both, the processor first, as in `aarch64_macos` and `x64_linux`.

1. The processor decides about instructions, registers, the order of bytes and the
   [features](#features-of-the-processor) that each program may use. The system decides
   how a program starts and ends, how it asks for something, and the format of its file.
   What one has to know about the other is in one module for the pair. A program that has
   a [board](36-freestanding.md) for itself has no system. The second part of its target is
   `board`, as in `thumbv7m_board`.
2. [One table](../../build/targets.lyr) has the names. The build tool, its errors and
   the tools that write machine code take them from there. A profile names a target by
   the constructor of the same name in `env.std.build`, so an unknown target is a scope
   error, as any other name. `native` stands for the target of the machine that builds.
3. A target is *supported* when the toolchain has built itself there and that build
   gives the same bytes again. Until then its state is *programs only*, and no profile
   can name it. The [page of the targets](../../../coda/targets/README.md) has the states.
   No board can run the toolchain, and what makes the target of a board supported is not
   decided yet.
4. The choice is made during the build. A program holds nothing of other targets and does
   not ask at run time which one it has.

The key in a binding, such as `x86_64-linux-none`, also names an environment of C and is
not one of these names.

### Features of the processor

A function that needs an instruction which not every processor of the target has asks
for evidence. Two functions give it, and a program chooses with an ordinary match:

```lyren
let env.std.cpu
let env.std.cpu.(avx2, has)

let sum_avx2 : has avx2 -> ref (slice f32) -> f32 := …

let sum : ref (slice f32) -> f32 :=
  | xs -> match cpu.find avx2 with
    | some proof -> sum_avx2 proof xs
    | none       -> sum_portable xs
```

1. `cpu.find f` asks the processor that runs the program. `env.target.find f` asks the
   build alone and is a constant of it. Both have the type `option (has f)`.
2. `has f` has no constructor outside of the library, so a program cannot call
   `sum_avx2` without a test. The value takes no room and may be passed on and kept,
   and it opens no other feature than those that `f` includes.
3. A profile states what its target guarantees, as in
   `x64_linux (features := [avx2])`, and vouches for it. There both functions give
   `some`, and no test is left at run time. On a target that permits no detection
   `cpu.find` answers what the target guarantees.
4. The answer of `cpu.find` is the same for a whole run, so it is no effect. It is no
   input of a build, so `comptime` refuses it, and nothing can be proved about it. The
   reference evaluator has no feature and gives `none`.
5. A feature is a constructor of the type `feature` in `env.std.cpu`. An unknown name is
   a scope error, as any other. A name arrives with the first function that needs it.
6. A function whose body has such an instruction names the evidence among its inputs.
   Refuse the function otherwise, also after inlining.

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

### Portable lane access

`simd.load` and `simd.store` take a complete typed slice of the stated
extent. Require only element alignment. No separate unaligned operation
or feature argument is needed. Use a stronger alignment only from a
checked fact at that access. Preserve lane order, permissions, initialized
range and bounds, including a short tail. Never overread adjacent storage.
Scalar lowering is valid. An explicitly instruction-specific operation
still requires the corresponding `has f` even on a machine that can
execute the instruction.
