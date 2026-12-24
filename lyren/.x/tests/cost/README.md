# Arena cost programs

These programs exercise rows of [cost.jsonl](../cost.jsonl) on the
invocation arena of C0 in two independent ways. The
[CLI suite](../../../build/tests/executable.lyr) builds each one with
`--profile release` as the `app` member of a `lyren new` project and
measures it. It also builds the
[cost query](../../../compiler/README.md#effects-and-arena-cost) from
the checkout and checks the row it prints for the scenario.

| ID | Program | Measured peak | `scenario` row |
| --- | --- | ---: | --- |
| cost_retained | [retained.lyr](retained.lyr) | 80 | `{alloc}`, 2 requests, 80 bytes |
| cost_move | [moved.lyr](moved.lyr) | 80 | `{alloc}`, 2 requests, 80 bytes |
| cost_callback | [callback.lyr](callback.lyr) | 8 | `{alloc}`, 8 requests, unknown bytes |

In `cost_retained` the parent holds 32 bytes across a child that
reserves 48. In `cost_move` the child returns its 48 bytes and the
parent writes to them afterwards, so a copy would raise the peak to 128.
In `cost_callback` a prefix runs four times with two one-byte requests.

## Measurement

The arena holds 983040 bytes when main starts and releases nothing
before the program exits. Each program reads a decimal padding from
stdin, reserves it, prints P and runs its scenario, which prints Y at
the end. The first run leaves exactly the expected peak and must exit 0
with `PY`. The second leaves one byte less and must trap with status 1
after `P`, inside the scenario. This measures one deterministic run on
the host target.

## Static bounds

The query bounds requests and bytes from the code C0 emits, so its rows
hold for every run of the function. `cost_callback` bounds the eight
requests, but each size reaches `requests` as an argument, so the query
leaves its bytes unknown. The measurement still observes eight bytes.

[bounds.lyr](bounds.lyr) holds the cases beside these rows. `choice` gets
2 requests and 7 bytes from different arms. `picked` passes 9 or 5
through a branch straight into the allocator, `filled` allocates in a
loop and `nested` in a recursive call, so all three are unknown.
`countdown` recurses without allocating and costs nothing.

## Remaining rows

* `cost_released` and `cost_parallel` need storage released before exit
  and concurrent children. C0 has neither.
* `cost_oom` needs separate counts of attempts and successful
  reservations. C0 traps at the first failed reservation.
* `cost_hidden`, `cost_unknown` and `cost_spill` need resource contracts
  checked at build time: `no_alloc`, foreign stack summaries and a
  post-link stack limit.
* `cost_stale`, `cost_preview`, `cost_cycle` and `cost_proof` need the
  query of [chapter 31](../../spec/31-cost.md#validation-and-display)
  with status, provenance, invalidation and an editor hover.
