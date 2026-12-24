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

## Checks

[Suite 44](../../../../../tests/compiler/abi/) resolves the imports of the
modules that both emitters write under several lists of capabilities, next
to a native import.

## Limits

The import section is checked, not the code. A validator still has to check
the module. The signature of an import can hold only the four lanes of the
Core32 profile. A module that has another type before the one of an import,
such as one that takes a reference, is malformed here.
