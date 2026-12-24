# WebAssembly boundary

These files decide the rules that
[35-abi.md](../../../../.x/spec/35-abi.md#webassembly) sets between a
module and its host. They read what the [backend](../README.md) writes.
Each is an S0 module named after its path, as those of the
[C boundary](../../native/abi/README.md) are:

```lyren
let env.compiler.backends.wasm.abi.imports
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

## Checks

[Suite 44](../../../../../tests/compiler/abi/) resolves the imports of the
modules that both emitters write under several lists of capabilities, next
to a native import. It checks spans and growths of the memories that these
modules declare, and the rows `abi_wasm` and `abi_grow` of the
[ABI scenarios](../../../../.x/tests/abi.jsonl).

## Limits

Only sections are read, not the code. A validator still has to check the
module. The signature of an import can hold only the four lanes of the
Core32 profile. A module that has another type before the one of an import,
such as one that takes a reference, is malformed here.

A view does not name its memory, so a host with several guests has to keep
their views apart. Nothing forces a host to ask before it reads.
