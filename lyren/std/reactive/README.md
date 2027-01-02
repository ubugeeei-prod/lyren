# Reactive state

[`signal`](signal.lyr) tracks which effects read which sources.
[`resource`](resource.lyr) decides whether a response may replace the
current value. Both are [Lyren libraries](.config.lyr). The
[web runtime](../web/runtime.lyr) handles allocation and byte streams.
A native client can import the same modules.

## Host API

A response belongs to the generation that requested it. Start at generation
2 and compare a late reply with the one for the current ticket.

```lyren
let env.core.bool.(true)
let env.std.reactive.resource

let main :=
  | () -> (
    let (phase, ticket) := resource.begin 2;
    let stale   := resource.settle phase ticket (ticket - 1) true;
    let current := resource.settle phase ticket ticket true;
    (stale, current)
  )
```

This returns `((1, false), (2, true))`. The late reply leaves the request
pending. The current reply makes it ready and permits the payload update.

For signals, the [S0 host](../web/client_spec.lyr) owns the graph. Allocate
one zeroed buffer per client and retain it across batches. The module
writer checks its size on entry to a function taking
`mut (slice u8 graph_size)`. Run `lyr test //std/web:client_spec` to check
subscriptions, queued changes and stale replies together.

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

## Checked transitions

The host supplies the phase, ticket and graph bytes. The runtime checks
those inputs first. Inside the accepted branches, the checker verifies two
[transitions](../../elaborate/transitions.md) on local records.

- `settle` starts at `pending`. Each arm writes either `ready` or `failed`
  before returning the phase. A stale ticket leaves the incoming phase alone.
- `take` consumes a marked flag by writing `1 → 0`. The subscription remains,
  so another change can queue the same effect again.

To check the boundary, change the failure arm in [resource.lyr](resource.lyr)
to write `pending`, or make [signal.lyr](signal.lyr) write `1` to `work.flag`.
Each value fits its field, but the checker rejects the transition.

## Checks

Run `lyr test //std/web:client_spec` for the [functional cases](../web/client_spec.lyr).
They cover batched reads, the last row, disposal, stale and duplicate replies
and cancellation. The [client tests](../../../site/tests/client.mjs) exercise
the Wasm build with dynamic dependencies and out-of-order requests. Follow
the [site build instructions](../../../site/README.md#build-from-this-checkout)
and run `node --test site/tests/client.mjs`.
