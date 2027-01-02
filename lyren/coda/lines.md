# Lines

On Linux and macOS, [pair_peers](line_ends.lyr) takes one of 96 places
before the constants. Its word holds a generation and a bit per live end. Reuse the
place only once both ends close. Retire it before the generation wraps.
A deferred close uses the same operation. A peer can drain the queue after
a close. A stale number cannot read, write or close a later pair.

When a program declares both pairs and byte operations, reserve two
41,008-byte ways per place. Each has a 48-byte header, 32,768 bytes of data
and 8,192 bytes of lengths. Only the headers need clearing on reuse. The first
transfer selects raw bytes or [whole texts](../.x/spec/51-channels.md#text-lines)
for the pair.

On Linux ordinary descriptors still use [poll](suspension.md#waits-for-a-connection).
On macOS a program that declares a pair can drop, read and write its ends.
These operations return error 9 for ordinary descriptor numbers. They use
no system socket. [Opening a port](../../tests/compiler/coda/next/net_refusals.txt)
still fails at compile time.

[Transfers](line_transfers.lyr) on the same thread cannot interleave between
the readiness test and saving the continuation. The continuation registers
the wait. It retries the operation when polled. Changes clear the round's
sleep deadline, including a close or the publication of a fragment. A grant
or a take first gives its turn where another task can run. A cancellation
before that poll acquires no right and takes no message.

[Messages](line_messages.lyr) use the private commands of
[env.std.channel](../std/channel.lyr). Acquire both rights for an ask
together. Release by a tagged drop on every exit. The seal is independent
of room. A take reserves the destination before releasing any charge.

- A buffered message advances the tail by its length or one for an empty
  text. The head and tail count units modulo 2^32. Their unsigned difference
  never exceeds 32,768. Length digits wrap with the ring.
- A larger message uses the empty ring as scratch. The sender supplies a
  fragment and waits for its copy. Only the last copy sets the destination
  length and acknowledges the offer. A withdrawing receiver resets both
  offsets. A withdrawing sender also removes the offer. A receiver cannot
  undo an acknowledgement. No pointer to another task lives in the ring.

The [programs](../../tests/compiler/coda/next/line_programs.txt) exercise
exhaustion, stale numbers, raw bytes, cancellation on both sides and a
failed allocation before a retry.

## Beside workers on Linux

A task that asks the host [stays](suspension.md#what-still-stays-with-the-parent) on the
thread of its parent, which is the first one. So both ends of a line are used on
that thread only, and a line needs neither a lock nor a wake of its own there. If the
others compute for that thread, their answers [wake](suspension.md#6-workers) it, and what
its tasks then do to a line clears its sleep deadline as before.
