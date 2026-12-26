# Reactive state

[`signal`](signal.lyr) tracks which effects read which sources.
[`resource`](resource.lyr) decides whether a response may replace the
current value. Both modules use the [full dialect](.config.lyr). The
[web runtime](../web/runtime.lyr) handles allocation and byte streams.
A native client can import the same modules.

## Host API

This S0 caller owns the graph. Allocate one zeroed buffer per client and
retain it across batches. The module writer checks its size when entering
the full dialect's `mut (slice u8 graph_size)` functions.

```lyr
let env.std.reactive.signal
let env.std.reactive.resource

let refresh :=
  | () : bool -> (
    let graph := alloc signal.graph_size;
    let _ := signal.watch graph 3 5;
    let _ := signal.change graph 5;
    signal.take graph 3
  )

let complete :=
  | (ticket : u32) : (u32, bool) -> (
    let (phase, generation) := resource.begin 2;
    resource.settle phase generation ticket true
  )
```

`refresh ()` returns true. `complete 3` returns `(ready, true)` and
`complete 2` returns `(pending, false)`.

- `watch graph effect source` records a read. Call `forget graph effect`
  before recording a new read set or disposing the effect.
- `change graph source` visits all rows. `change_in graph source count`
  visits the first `count` rows. `take graph effect` consumes pending work.
- `begin generation` and `cancel generation` advance the generation and
  return the new phase and generation. Retain both. On a reply, store the
  phase returned by `settle phase generation ticket success` and update
  the payload only when the second result is true.

## Why one notification and one settlement suffice

Each of the 255 rows has 255 source bytes and a flag. Handles range from
0 to 254. Invalid handles and counts above 255 leave the graph unchanged.
The largest valid offset is `254 * 256 + 255 = 65279`. Both `store` and
`marked` guard the index against `graph_size` before touching a byte.
`invalidate` visits each live row once by decreasing its remaining count.
Every matching change writes the same flag to one, so the first `take`
clears all queued changes for that row. `clear_row` clears all 256 bytes,
including the flag.

Only a matching ticket in `pending` can enter `ready` or `failed`.
Neither phase admits another reply. Cancellation enters `idle`. Generations
are 32-bit words, so a host must retire outstanding tickets before reusing
their values after wraparound.

## Checks

Run `lyr test //std/web:client_spec` for the [functional cases](../web/client_spec.lyr).
They cover batched reads, the last row, disposal, stale and duplicate replies
and cancellation. The [client tests](../../../site/tests/client.mjs) exercise
the Wasm build with dynamic dependencies and out-of-order requests. Follow
the [site build instructions](../../../site/README.md#build-from-this-checkout)
and run `node --test site/tests/client.mjs`.
