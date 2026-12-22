# Arena cost programs

These programs measure rows of [cost.jsonl](../cost.jsonl) on the
invocation arena of C0. The [CLI suite](../../../build/tests/executable.lr)
builds each one with `--profile release` as the `app` member of an
`lr new` project and runs the product twice.

The arena holds 983040 bytes when main starts and releases nothing
before the program exits. Each program reads a decimal padding from
stdin, reserves it, prints P and runs its scenario, which prints Y at
the end. The first run leaves exactly the expected peak and must exit 0
with `PY`. The second leaves one byte less and must trap with status 1
after `P`, inside the scenario.

| ID | Program | Measured peak |
| --- | --- | ---: |
| cost_retained | [retained.lr](retained.lr) | 80 |
| cost_move | [moved.lr](moved.lr) | 80 |
| cost_callback | [callback.lr](callback.lr) | 8 |

In `cost_retained` the parent holds 32 bytes across a child that
reserves 48. In `cost_move` the child returns its 48 bytes and the
parent writes to them afterwards, so a copy would raise the peak to 128.
In `cost_callback` a prefix runs four times with two one-byte requests,
so the reserved bytes count the requests.

Each row is the measurement of one deterministic run on the host
target, not a proved bound. No cost query computes these numbers yet.

## Remaining rows

* `cost_released` and `cost_parallel` need storage released before exit
  and concurrent children. C0 has neither.
* `cost_oom` needs separate counts of attempts and successful
  reservations. C0 traps at the first failed reservation.
* `cost_hidden`, `cost_unknown` and `cost_spill` need resource contracts
  checked at build time: `no_alloc`, foreign stack summaries and a
  post-link stack limit.
* `cost_stale`, `cost_preview`, `cost_cycle` and `cost_proof` need the
  [cost query](../../spec/31-cost.md#validation-and-display) with status,
  provenance and invalidation.
