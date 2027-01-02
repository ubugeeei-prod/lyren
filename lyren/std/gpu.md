# Kernel descriptors and dispatch

Import [env.std.gpu](gpu.lyr) with `let env.std.gpu`. The
[opt-in rule](../.x/spec/18-interfaces.md#gpu-loop-opt-in) uses ordinary
bindings, type applications and calls. See the [runnable example](shader/teams.md#offload-an-ordinary-loop).

```lyren
let env.core.(
  effect.(fail),
  failure.(oom),
  mem.(alloc),
  num.(u32),
)
let env.std.gpu

let total : u32 -> u32 -> u32 :=
  | n acc -> match n with
    | 0 -> acc
    | _ -> total (n - 1) (acc + n)

let {pub} total_gpu : gpu.kernel (u32 -> u32 -> u32) := gpu.offload total

let compute : u32 -> u32 / gpu.execute, alloc, fail oom :=
  | n -> gpu.dispatch total_gpu n 1
```

## Operations and laws

- `gpu.kernel f` is a descriptor with function type parameter `f`.
  `gpu.offload : (a -> b) -> gpu.kernel (a -> b)` preserves the signature.
  Creating a descriptor neither calls the function nor submits a request.
  Calling the original function directly still runs on the CPU.
- A direct public binding in the program's root module to `gpu.offload f`
  names an entry for a function `f` from that module. The function may
  be private. Its name, its callers and its helpers gain no visibility.
  [Coda](../coda/README.md#gpu-library-mode) follows the resolved
  declaration, including a renamed import. Only the descriptor is public
  in the GPU library. Export each target once.
- `gpu.dispatch k n seed` takes a `gpu.kernel (u32 -> u32 -> u32)` and two
  u32 arguments, returning one u32. Passing the function itself or a
  descriptor of another signature is a type error. `gpu.execute` names
  the ordinary effects `(io, state, alloc, fail u32)`.
- The [current schedule](../../coda/spirv/teams.md#recognizing-a-loop)
  accepts seeded countdowns. If `f 0 a = a` and each step adds `term i`
  to the accumulator before decreasing i, the result is the seed plus
  the sum of `term i` for i from 1 to n modulo 2³². A term may not
  depend on the accumulator. Shader compilation must prove the schedule.
  Type checking alone makes no such guarantee.

## Native session

Use the direct Coda program and `vulkan --typed PROGRAM FILE...` on a
little-endian POSIX host. Provide 1 to 255 trusted `TP` files from the
**same build** as the trusted program. A descriptor holds a one-based
entry in source order. It has no stable identity across builds.
Its `entry` field is an implementation detail. Do not construct it by
hand. The record is not an access control boundary. A zero entry is
unbound, as in the library implementation without program lowering.

The host sets argument zero to `lyren-gpu-v1`. Reserve standard input
and byte 30 on standard output for this synchronous session. A request
starts with byte 30, then ASCII `GPU entry count seed\n` with decimal
words. The host passes through ordinary output. It looks up the unique
entry and count, checks the [record](../../coda/spirv/teams.md#recognizing-a-loop)
and its buffer shape, then responds with four little-endian bytes.
Submit one request at a time. A missing or duplicate pair or a malformed
record ends the session with status 2. Rebuild all files together if
the module changes.

| Lyren failure | Cause |
| --- | --- |
| 1 | Unbound descriptor |
| 2 | Count outside 1 to 1,048,576 |
| 3 | Missing host argument |
| 4 | Could not send the request |
| 5 | Missing, incomplete or unreadable reply |

No failure runs the function on the CPU. The [CLI cases](../../tests/stdlib/gpu/transcript.txt)
check ordinary calls, missing host, type and effect errors and rejection
of the former declaration syntax without a GPU.
