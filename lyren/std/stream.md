# UTF-8 in packets

A packet may end after any byte. [`env.std.text.stream`](text/stream.lyr)
reads scalars or finds grapheme ranges with fixed storage. The packet
can be recycled as soon as its bytes have been consumed. Keep a copy
separately if you need to display the bytes of a cluster later.

Use the initial value for a fresh message. Pass only states returned by the
reader to subsequent calls. The fields describe its progress and are not
an interface for constructing states.

| What you need | Begin with | Pull from a packet | At end of message |
| --- | --- | --- | --- |
| Scalar values | `start` | `pull state packet` | `close state` |
| Cluster ranges | `initial` | `next state packet` | `finish state` |

- `more state` and `pending state` consume the rest of the packet. Continue
  with the next one. An empty packet leaves the state unchanged.
- `scalar (code, used, state)` reports one scalar. Continue at byte `used`
  of the packet supplied to that call.
- `cluster (part, used, state)` reports a completed grapheme. Continue
  at byte `used` as for a scalar. The next grapheme has already begun.
  Its first scalar is accounted for in the state.
- `close` returns unit. `finish` gives the last cluster as `some part`,
  or `none` for an empty message. Call once after the final packet.

For example, send `a` followed by a packet containing a combining acute
accent and `日`. The first call to `next` consumes one byte and returns
`pending`. The second consumes five bytes and reports the range `0..3`.
The last call to `finish` gives `3..6`. Both ranges use absolute byte
positions, including `start` and excluding `end`. The
[editor example](../../tests/stdlib/text/stream/selection.lyr) selects a
glyph across a packet boundary and handles a cluster larger than 64 KiB.

## Errors

Each call reads only as far as its next result. Drain every packet and
close the message to validate it all. A later error does not undo earlier
results. `fail problem` distinguishes three cases.

- `malformed at` identifies the first byte of the first impossible sequence,
  even if the faulty continuation arrived in a later packet.
- `truncated at` reports a valid prefix missing continuations at final close.
  A cluster still pending at that point is not emitted.
- `too_long` rejects a byte whose end offset would overflow `u64`.

The reader preserves a leading U+FEFF, embedded zeroes and original line
endings. Up to three unfinished octets and the absolute offset survive
a packet boundary. For [graphemes](text.md#pulling-scalars-and-clusters), a start offset and
one transition state also survive. A run of marks needs no extra storage.
See [the chunking rules](../.x/spec/14-data.md#traversal-and-chunking)
and [single-byte packets](../../tests/stdlib/text/stream/chunks.lyr).
