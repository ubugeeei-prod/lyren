# WebAssembly targets

[Workspace configuration](README.md)

## WebAssembly profiles

Run lyren build //app:main --profile wasip1 in a new project. All four
profiles use the .wasm suffix. Select one by its name in .config.lyr.

| Name | Output | Required host |
| --- | --- | --- |
| wasm1 | Core MVP module | env.read, env.write |
| wasip1 | Command module, _start and memory | wasi_snapshot_preview1 |
| wasip2 | Component exporting wasi:cli/run@0.2.x | Preview 2 adapter and WIT inspector |
| wasip3 | Component exporting wasi:cli/run@0.3.x | Preview 3 adapter and WIT inspector |

A `wasip1` profile with `optimize := true` lowers through Coda (`lift`,
`optimize` and `compile_wasi`) and falls back to the plain `wasi` lowerer
if Coda refuses the image.

Component profiles require two listed `run` tasks that wait for none. For
example, provide a compatible Preview 1 command adapter file for Preview 2
and install wasm-tools on the build host, then list these
[tasks](../std/build/#workspaces). A build selects them by their names.

~~~lyren
let adapter := "wasi_snapshot_preview1.command.wasm"

let adapt_wasip2 := task (
  name   := "adapt_wasip2",
  action := run ["wasm-tools", "component", "new", "--adapt", adapter],
)

let component_wit := task (
  name   := "component_wit",
  action := run ["wasm-tools", "component", "wit"],
)
~~~

For Preview 3 provide an adapt_wasip3 task that converts a Preview 1
command on stdin to a Preview 3 component on stdout. No Preview 3 adapter
is bundled. Both filters run in the workspace root with ordinary process
permissions. Inspect declarations before building a third-party project.
The inspector must validate the component and print its WIT world. lyren checks
the binary header and requested run export in that text before writing any
output. External filters run each time because their inputs may change.

### Target features

A profile may constrain the WebAssembly proposals available to its emitter
and adapters. The generated wasip1 profile starts with scalar, single-threaded
code. For example, declare a second profile for a host with SIMD support.

~~~lyren
let vector := [
  permit "simd", forbid "relaxed_simd", forbid "threads",
  permit "bulk_memory", forbid "tail_call",
]

let vector_host := profile (
  name    := "vector_host",
  backend := wasip1 (features := vector),
)
~~~

`permit` allows a feature and `forbid` forbids it. A feature without a
decision inherits the backend or validator default. Current core emitters
only generate MVP instructions, so permitting SIMD alone cannot vectorize a
program. Restrictions are part of the build plan and cache identity.

| Area | Proposals |
| --- | --- |
| Arithmetic | simd, relaxed_simd, floats, saturating_float_to_int, sign_extension |
| Memory | bulk_memory, multi_memory, memory64, memory_control |
| Concurrency | threads, shared_memory, atomics, shared_everything_threads, acquire_release_atomics |
| Calls | multi_value, tail_call, stack_switching, exceptions, legacy_exceptions |
| Types | reference_types, function_references, gc, gc_types |
| Initialization | extended_const |

Shared memory and atomics use the same validator switch as threads.
Conflicting settings fail during configuration (C5). Forbidding SIMD forbids
relaxed SIMD. Forbidding reference types forbids typed function references
and GC. An unknown proposal is C4 and one named twice is C6.

For a component with explicit restrictions, list the following task.
It is optional for MVP and Preview 1. The driver appends a single
--features argument and sends the final binary to the validator on stdin.
A failed validation prevents publication.

~~~lyren
let validate_wasm := task (
  name   := "validate_wasm",
  action := run ["wasm-tools", "validate"],
)
~~~
