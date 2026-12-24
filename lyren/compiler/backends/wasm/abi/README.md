# WebAssembly boundary

These files decide the rules that
[35-abi.md](../../../../.x/spec/35-abi.md#webassembly) sets between a
module and its host. They read what the [backend](../README.md) writes.
Each is a module named after its path, as those of the
[C boundary](../../native/abi/README.md) are:

```lyren
let env.deps.compiler.backends.wasm.abi.imports
```

No emitter, driver or front end asks them yet.

## Host capabilities

[imports.lyr](imports.lyr) decides which functions of its host a core
module may import. Each one is a capability that names the module, the
function and its signature:

```lyren
let fd_read := imports.capability (
  module  := "wasi_snapshot_preview1",
  name    := "fd_read",
  inputs  := [imports.i32, imports.i32, imports.i32, imports.i32],
  outputs := [imports.i32],
)
```

`imports.resolve granted binary` takes the list of capabilities and the
bytes of the module. The list is the only source of authority. An empty
one grants nothing, and neither the target nor a WASI module name adds to
it.

| Result | Meaning |
| --- | --- |
| `imports.resolved count` | Each import is a granted function |
| `imports.refused (module, name, fault)` | The first import that is not |
| `imports.malformed` | No complete core module, a component, or a type that Core32 does not have |

| Fault | Cause |
| --- | --- |
| `imports.not_granted` | No capability has this module and name |
| `imports.another_signature` | Those that have it take or return other lanes |
| `imports.not_a_function` | A table, a memory or a global of the host |

A native import has no such list. Its binding names a symbol, a
convention and a signature, `selection.resolve` compares them with the
exports that it knows, and the linker finds the definition in an object.
So the WASI command of this backend needs two grants before it links, and
a program that imports a C function needs none.

[sections.lyr](sections.lyr) reads the sections of a core module. It checks
that the whole module is a sequence of sections in order, each at most
once, so a second import section cannot hide.

## Views of linear memory

[views.lyr](views.lyr) decides whether a host may read or write a span of
the guest's memory. A span is an offset and a length in bytes. Offset zero
is an ordinary offset, so no span is null. The host checks the bounds once
and keeps a view of the span:

```lyren
let four_bytes :=
  | (guest : views.memory) : views.lookup -> views.take guest 0 4
```

A view holds until something can move or change the bytes of the memory.
Then `views.use` refuses it, and the host has to take the span again.

| Function | Result |
| --- | --- |
| `views.declared binary` | The memory that a core module starts with |
| `views.take memory offset length` | A view, or `views.outside` when the span does not end inside |
| `views.use memory view` | The same view, or `views.stale` when it is older than the memory |
| `views.grow memory pages` | The larger memory, or `views.at_limit` with nothing changed |
| `views.after_call memory pages` | The memory once the guest returns, with the pages that it has then |

Growth makes each earlier view stale, also growth by no page, since a host
can move the memory then. A run of the guest does so too. The guest can grow
the memory and can write any byte of it. After 2^32 - 1 growths and runs the
count is used up, and `views.take` answers `views.stale` from then on.

`views.declared` accepts one memory with 32-bit offsets that no thread
shares, as Core32 asks. The modules of this backend start with 17 pages. The
WASI command can grow to 32 for the component adapter, and the core module
cannot grow.

## Resource handles

[handles.lyr](handles.lyr) keeps the handles that one component instance has
to resources, with the rules of the
[Canonical ABI](https://github.com/WebAssembly/component-model/blob/main/design/mvp/CanonicalABI.md).
A handle is an index into a table. It names a resource by its type and its
representation, both numbers here. An own handle belongs to the instance
until it is given away or dropped. A borrow handle belongs to one call, and
the guest has to drop it before that call returns.

```lyren
let borrow_once :=
  | (table : bytes) (call resource representation : u32) : handles.outcome ->
    match handles.borrow table call resource representation with
      | handles.given index -> handles.drop table resource index
      | handles.ended       -> handles.ended
      | handles.refused why -> handles.refused why
```

| Function | Result |
| --- | --- |
| `handles.create slots` | An empty table for that many handles |
| `handles.own table resource representation` | The index of a new own handle |
| `handles.borrow table call resource representation` | The index of a new borrow handle of that call |
| `handles.give table resource index` | The representation of an own handle, which ends |
| `handles.drop table resource index` | The representation of an own handle for its destructor, or `handles.ended` for a borrow |
| `handles.lend table resource index` | The representation, for a call that borrows it |
| `handles.settle table resource index` | `handles.ended` for the loan of a call that has returned |
| `handles.finish table call` | `handles.ended` when the call can return |

| Fault | Cause |
| --- | --- |
| `handles.unknown` | No handle has the index, or it ended |
| `handles.another_resource` | The handle is to a resource of another type |
| `handles.only_borrowed` | A borrow cannot be given away |
| `handles.on_loan` | A handle that is lent to a call cannot end |
| `handles.not_on_loan` | A loan ends that never began |
| `handles.kept index` | The call returns with a borrow left at that index |
| `handles.full` | No slot is free |

The Canonical ABI traps where a request is refused, so the adapter that asks
has to end the instance then. Index 0 is never a handle, and the index freed
last is the next one given. An instance that implements the type itself
borrows the representation without a handle, so that call does not come
here.

## Worlds of a component

[worlds.lyr](worlds.lyr) decides whether a component may import an
interface. A world is the list of the interfaces that a build locks, each
by its name with a version:

```lyren
let output  := ["wasi:cli/stdout@0.2.6", "wasi:io/streams@0.2.6"]

let streams := worlds.bind output "wasi:io/streams@0.2.6"
```

An import is `worlds.bound` when the world has the same name with the same
version. Otherwise it is `worlds.refused` for one of these faults:

| Fault | Cause |
| --- | --- |
| `worlds.unversioned` | The import has no version of three numbers |
| `worlds.another_version locked` | The world has the interface as `locked`, with another version |
| `worlds.not_in_world` | The world does not have the interface |

A version has the form that
[WIT](https://github.com/WebAssembly/component-model/blob/main/design/mvp/WIT.md)
takes from SemVer: three numbers, then perhaps a preview release or a build.
As [for packages](../../../../.x/spec/44-packages.md#resolution-inputs),
nothing is compatible by itself, so a later patch is another version. A
preview release such as `0.3.0-rc.1` binds only to itself. The module name
`wasi_snapshot_preview1` has no version, so a component does not fall back
to Preview 1.

## Checks

[Suite 44](../../../../../tests/compiler/abi/) resolves the imports of the
modules that both emitters write under several lists of capabilities, next
to a native import. It checks spans and growths of the memories that these
modules declare, and the rows `abi_wasm`, `abi_grow`, `abi_wit` and
`abi_version` of the [ABI scenarios](../../../../.x/tests/abi.jsonl).

## Limits

Only sections are read, not the code. A validator still has to check the
module. The signature of an import can hold only the four lanes of the
Core32 profile. A module that has another type before the one of an import,
such as one that takes a reference, is malformed here.

A view does not name its memory, so a host with several guests has to keep
their views apart. Nothing forces a host to ask before it reads.

This backend emits no component, so no guest of its own holds a handle or
imports an interface yet. Nothing reads a world from a WIT file or the
imports from a component. What follows the three numbers of a version is
compared, but its form is not checked. The number of a call is the caller's,
which has to give each call in progress its own. Destructors, calls between
two components and asynchronous calls are not modeled.
