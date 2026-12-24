# WebAssembly targets

[Workspace configuration](README.md)

## WebAssembly profiles

Run lyren build //app:main --profile wasip1 in a new project. All four
profiles use the .wasm suffix. Select by the profile binding in .config.lyr.

| Name | Output | Required host |
| --- | --- | --- |
| wasm1 | Core MVP module | env.read, env.write |
| wasip1 | Command module, _start and memory | wasi_snapshot_preview1 |
| wasip2 | Component exporting wasi:cli/run@0.2.x | Preview 2 adapter and WIT inspector |
| wasip3 | Component exporting wasi:cli/run@0.3.x | Preview 3 adapter and WIT inspector |

Component profiles require two explicit action.exec tasks without dependencies.
For example, provide a compatible Preview 1 command adapter file for Preview 2
and install wasm-tools on the build host, then add these declarations.

~~~lyren
let adapt_wasip2 : task = (
  action = action.exec,
  argv = [
    "wasm-tools", "component", "new", "--adapt",
    "wasi_snapshot_preview1.command.wasm",
  ],
)

let component_wit : task = (
  action = action.exec,
  argv = ["wasm-tools", "component", "wit"],
)
~~~

A [typed root](../std/build/#workspaces) lists the same two tasks as
values, and a build selects them by these names too:

~~~lyren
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
let vector_host : profile = (
  backend = backend.wasip1,
  features = (
    simd = true,
    relaxed_simd = false,
    threads = false,
    bulk_memory = true,
    tail_call = false,
  ),
)
~~~

True permits a feature. False forbids it. An omitted flag inherits the
backend or validator default. Current core emitters only generate MVP
instructions, so permitting SIMD alone cannot vectorize a program.
Restrictions are part of the build plan and cache identity.

| Area | Boolean fields |
| --- | --- |
| Arithmetic | simd, relaxed_simd, floats, saturating_float_to_int, sign_extension |
| Memory | bulk_memory, multi_memory, memory64, memory_control |
| Concurrency | threads, shared_memory, atomics, shared_everything_threads, acquire_release_atomics |
| Calls | multi_value, tail_call, stack_switching, exceptions, legacy_exceptions |
| Types | reference_types, function_references, gc, gc_types |
| Initialization | extended_const |

Shared memory and atomics use the same validator switch as threads.
Conflicting settings fail during configuration. Disabling SIMD disables
relaxed SIMD. Disabling reference types disables typed function references
and GC. Unknown keys, non-booleans and duplicate fields are errors.

A [typed root](../std/build/#workspaces) states the decisions on the
backend with `permit` and `forbid`, ending with `backend_defaults`, and
publishes the same plan as a manifest with the same fields. In the root
function, these lines state the first three fields of the example above.

~~~lyren
let single_threaded := forbid ("relaxed_simd", forbid ("threads", backend_defaults));

let vector_host := profile ("vector_host", wasip1 (permit ("simd", single_threaded)));
~~~

For a component with explicit restrictions, declare the following task.
It is optional for MVP and Preview 1. The driver appends a single
--features argument and sends the final binary to the validator on stdin.
A failed validation prevents publication.

~~~lyren
let validate_wasm : task = (
  action = action.exec,
  argv = ["wasm-tools", "validate"],
)
~~~
