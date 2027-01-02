# Channel commitment and cancellation

[Contents](README.md) · [Ownership](21-resources.md#counted-owners-and-synchronization) ·
[Concurrency](29-concurrency.md) · [Text lines between tasks](../../std/channel.md)

A channel transfers **one complete value** at a time. A task can stop
between any two host requests. No other task can receive a prefix of
its message, append to that prefix or mistake a suffix for a new message.

Consider sending `"7"` and `"8"`, then finishing. Cancel a receive after
it has read the length of `"7"` but before it has accepted the text.
The next two receives give `"7"` and `"8"`. Change just the order so the
receive accepts `"7"` before cancellation. The next receive gives `"8"`.
A lost race alone does not distinguish these executions.

This is the full profile. It covers [typed channels](#typed-channels)
and the [text line](#text-lines) of `env.std.channel`. The
[current implementation](#stage-and-acceptance) has weaker guarantees.

## One direction

Describe a direction by its ordered sequence Q of committed, unreceived
messages, available capacity, a sender seal and a live receiver.
Initially Q is empty, all capacity is free, the sender is open and the
receiver is live. Each operation has its own attempt and disposition.
Preparing bytes, reserving space, observing readiness and waking a task
can change private state. None changes Q or transfers a value.

Serialize the following transitions for this direction. Each successful
operation has exactly one point at which its effect becomes irrevocable.
Respect program order, real-time order of non-overlapping operations and
[scope arbitration](29-concurrency.md#transition-at-a-poll-boundary).
There is no required global lock or order across independent directions.

| Transition | Precondition | Indivisible effect |
| --- | --- | --- |
| Enqueue | Both sides open, whole item fits | Append the item to Q and charge its capacity |
| Take | Live receiver, Q nonempty, destination ready | Transfer the head into the receive result and return its capacity |
| Rendezvous | Both sides open, Q empty, both attempts live and ready | Transfer directly into the receive result and complete the send, leaving Q empty |
| Seal | Sending still open | Prevent further sends and retain Q |
| End of input | Live receiver, sending sealed, Q empty | Complete with `none`, leaving the seal in place |
| Close receiver | Receiver still live | Stop delivery, detach Q for disposition and revoke outstanding offers |

A take may follow a seal. No new arrival can bypass a committed head.
While the receiver is live, the sequence of completed takes followed
by Q equals the sequence of enqueued items. Count a rendezvous on both
sides of this equality at the same instant. Count occurrences, so two
sends of the same bytes still require two deliveries.
A sender may calculate free room by subtracting the used capacity from
the bound only after proving the order. A reservation excludes competing
use of that room but cannot make a message available. Return it once on
withdrawal or convert it to the exact charge at commitment.

A rendezvous requires a single decision for **both** attempts. Prepare
the destination, result slots, cancellation records and any fallible
conversion first. Between the ownership change and recording its result
there is no suspension, allocation, user code or choice left to make.
Either both operations commit, or neither does. A waiting counterpart
whose partner withdraws stays eligible, with no phantom success or EOF.

## Cancellation and ownership

Use [the ordinary future rules](28-computation.md#suspension). At each
cancellation point order revocation against the transition. A revoked
attempt cannot commit, even if a late completion names the same handle.
A commit already recorded survives cancellation. Preserve that fact
until every observer has acknowledged it.

| Interrupted operation | Revocation first | Commitment first |
| --- | --- | --- |
| Send | Publish nothing. Release the offer and its reservation | Leave the complete item with the queue or recipient |
| Take | Leave the exact head available, including any prefix already read | Keep it in the result slot. Never redeliver it |
| Rendezvous | Withdraw this side and invalidate the pairing | Preserve both results and the single transfer |
| Finish | Leave the direction open | Retain the seal |

A child can commit an operation, do more work and then lose `race`.
Apply [closing and publication](29-concurrency.md#closing-and-publication)
to its undelivered result. A committed receive is never silently undone.
For example, if a branch takes a linear item and then suspends, require
a checked disposition for that item on cancellation. Reject the branch
if none exists. Do not infer rollback for earlier calls from the
[priority of terminal reports](29-concurrency.md#commitment).

A transfer publishes initialization to the corresponding receive under
the [memory model](22-memory.md). Preparatory reads need their own
synchronization. A wake alone gives the client no access to the value.
Identify the live direction, its generation and this attempt through
completion. Prevent reuse while a stale observer could act on the new
owner, including on counter wrap or descriptor reuse.

## Typed channels

For `channel.new n` in [chapter 21](21-resources.md#counted-owners-and-synchronization)
charge one slot per value, including a zero-sized value. At zero capacity
only a rendezvous can transfer a value. At positive capacity a direct
handoff may fuse an enqueue and take when the observations agree.
A buffered send need not wait for a receiver when there is room.

* Moving x into `send x tx` gives the pending operation responsibility
  for x. On closure before transfer, return x with the error. On
  cancellation before transfer, discharge x once under its checked
  cleanup contract. Never both return and destroy x. A failed try
  retains or returns its input. The caller cannot also keep a moved x.
* A successful send passes that responsibility to the receiving side.
  If the receiver closes, dispose of the remaining items once in FIFO
  order. Include their obligations in the receiver's close contract.
  Reject a close path that cannot discharge them.
* `n` has the target's [index](24-layout.md#a-checked-domain-per-type) type, as a
  length has.
* `channel.try_recv : mut {r} (receiver a) -> result a recv_error / state r` takes
  the head without waiting. `recv_error` has `empty`, where a later receive can still
  succeed, and `closed`, where none can. `recv` keeps `option a`, since it has
  nothing to say but the end.
* `channel.clone : ref {r} (sender a) -> sender a / state r, fail out_of_range` makes
  a second sender, as `rc.clone` makes a second owner. It fails before the count
  would overflow and changes nothing then. A receiver has no clone.
* An end closes where its owner ends, so `drop tx` is how a program seals its side
  early. There is no operation that seals a sender which lives on. Such a sender
  could do nothing but fail, and the type can rule it out.
* The items have to cross, and a receiver that closes has to be able to drop them.
  So a guard and a [linear](21-resources.md#usage-and-lifetime) item are errors at
  `channel.new`. Put an owner with a destructor around a duty. A loan may be an item
  if its region outlives both ends, and a function if its captures cross.
* Only the final sender closing seals the direction. Wake waiters on
  closure. A closed result takes precedence over full or empty. A try
  at zero capacity can meet an already waiting, eligible peer, but
  must never suspend or leave an offer behind on failure.

## Text lines

A line has two independent directions. Each carries UTF-8 texts in
their original bytes. `send end text` borrows its input. Success must
leave the receiver independent of that loan. A checked ownership
transfer, an independently retained backing or a copy can establish
this. Never retain an unprotected pointer into the sender's frame.
`receive end` gives an owned string on success. `ok (some "")` is data.

Each end admits one sending operation and one receiving operation at
a time. `finish` uses the sending side. `ask` reserves both for the
duration of the call. Acquire all required rights together. Conflicting
uses of a shared handle give `err occupied` without touching the line.
An exclusive endpoint type can discharge this check statically.
A borrowed endpoint cannot escape `open` or race its own destruction.
An end obtained from `pair` is owned. Moving an end transfers access to
its outstanding state. A bare descriptor cannot construct an end.

### Capacity and large messages

For the ordinary `pair` and `open` profile each direction has a logical
budget B of 32,768 units. Charge `max(1, byte_len text)`. This counts
payload bytes and bounds the number of empty texts. Account separately
for descriptors, synchronization and transport framing. The size of an
OS socket buffer, a ring or a fragment never selects the semantics.

* A text costing at most B waits for its entire charge to fit. At an
  empty direction a text of exactly B may commit without a peer.
  A smaller transport can keep part of a committed message in line-owned
  storage. Reserve enough storage at creation or fail creation.
* A text larger than B waits for an empty queue and a receiving attempt.
  Use a rendezvous. Stream from the live source into a private destination
  and commit once ready. Do not wait for the whole text to fit in the
  transport or enqueue unbounded overflow. A cancelled receiver releases
  its partial destination. A still live sender can supply the same text
  from its start to a later receiver. A cancelled sender leaves the
  receiver waiting for the next complete message.
* A receive of a buffered item may move bytes out of the transport before
  it commits. The line must retain everything needed to recover the head,
  including its charge. It can keep the original storage pinned or transfer
  the partial destination to the line. A retry starts at the first byte.
  A new attempt cannot inherit a parsing offset without its prefix.

For example, with B = 2, `"é"` fills the direction. The two texts
`"a"` and `""` together fill it too. The single decomposed text
`"e\u{301}"` costs three and must meet a receiver. Never normalize
the text to make it fit.

### Finish, close and failure

Once admitted, `finish end` seals just the sending direction. It needs no
free queue space. It succeeds again on a sealed direction. Further sends give
`err closed`. After the committed texts, **every** receive gives `ok none`.
A seal occupies no message slot. Traffic in the reverse direction continues.

`close end` seals outgoing traffic and closes the incoming receiver.
The peer can still drain the outgoing queue. If the peer has already
closed its receiver, sending or first attempting to finish gives
`err closed`. Keep an earlier successful finish idempotent.
After all uses have quiesced, `open` closes each end once in argument
order on every exit.

`ask end text` sends and, on success, receives. These are two commitments.
Cancellation while awaiting the reply cannot retract the request.
An unreceived reply belongs to the next receive. Protocols needing
correlation must encode it, especially before retrying a request.

Creating a line uses the declared storage and host effects. A refusal
returns an error without exposing either end. Charge a send for access
to its endpoint and any wait. It can use pre-reserved space without
allocating. Charge a receive for any destination allocation. In `ask`
compose both rows. Cancellation never becomes an `io_error` value.

A recoverable destination allocation failure gives `err failed` before
take or rendezvous. Leave a committed head available. An oversized
sender stays eligible. On malformed framing, truncation of committed
data or invalid UTF-8, fail the affected direction at the damaged item.
Preserve earlier complete items. Report `err failed` for framing and
`err no_text` for encoding, persist the failure and discharge any
unreachable tail. Never manufacture a successful end, guess a new header
inside the body or expose a partial string. Discarding a revoked private
prefix is ordinary cancellation and cannot damage the direction.

## Cleanup and progress

Register the recovery path before the first destructive read or write.
Install a wait before the final readiness check. Recheck after a wake.
Notify affected waiters on publication, returned room, withdrawal,
seal, failure and close. No lost wake is permitted. No future may be
polled concurrently with itself.

1. On revocation prevent publication, invalidate the pairing and signal
   affected waiters. Restore availability of every committed head.
2. Retire partial transfers, release reservations and arrange disposition
   of private storage under the cancellation mask. Recovery must already
   have storage. It cannot require a fresh allocation, more payload,
   free transport space or the peer task to run another operation.
3. Drain outstanding [host requests](29-concurrency.md#host-requests)
   and callbacks or hand their obligations to a checked owner. Respect
   all loans until quiescence. Before returning the endpoint to the
   caller, make it safe to start the next operation. A late write from
   the old attempt must be unobservable to that operation.

Under fair local scheduling and eventual acknowledgement of outstanding
requests, cancellation of a line operation must finish even with the
peer idle, including when both peers cancel. Do not flush an abandoned
suffix during cleanup or queue a cancellation marker behind a full
transport. This guarantee concerns the line protocol. It cannot bound
arbitrary user cleanup. Two tasks sending oversized texts to each other
without ever receiving can still wait forever.

A private buffer, a reserved ring interval or direct placement into a
waiting receiver can implement the same transitions. Avoid repeated
prefix copying. Require linear work in bytes and fragments for a single
uncontended transfer, excluding waiting and user code. Charge retries,
live destinations, private fragments and cleanup in the
[resource contract](31-cost.md#composition). No per-fragment allocation
or extra full-size intermediate copy is required. Count hidden storage
even on paths with no allocator call. Include any allocation effect at
the operation that requests it. Fuse operations only if cancellation,
resource, ordering and wake observations are preserved.

## Stage and acceptance

The [native driver](../../generate/program_messages.lyr) uses a queue of
complete texts and a revocable transfer when a text exceeds the queue.
The [library](../../std/channel.lyr) still uses ten-byte headers and
parts of up to 60,000 bytes for ordinary descriptors in recorded runs.
There a [host request](../../elaborate/host.md#connections) can finish
before the operation does. A byte script alone cannot establish the
native cancellation guarantees. TCP retains its byte operations.

Record the order of offers, commitments and revocations, the starting
capacity and queue, the injected transport cuts and host completions
alongside the [scope replay](29-concurrency.md#replay-and-lowering).
The following observations fix the order explicitly. A different live
schedule can make a different choice.

| Schedule | Required observation |
| --- | --- |
| [#7797](https://github.com/lyren-lang/lyren/issues/7797) Cancel a receive between header and body of `"1000000002hi"`, followed by `"8"` and finish | Retry gives `"1000000002hi"`, `"8"`, then `none`. The inner digits are data |
| [#7807](https://github.com/lyren-lang/lyren/issues/7807) Cancel a send of 65,536 x bytes after 60,000 bytes but before rendezvous, then send `"after"` and finish | The waiting receiver sees just `"after"` then `none` |
| Same send, with commitment first | The receiver owns all 65,536 bytes, followed by `"after"` then `none` |
| Cancel a send while the queue is full and the peer idle | Cleanup returns. Finish can seal the unchanged queue immediately |
| Cancel after a partial UTF-8 scalar or just before the final acknowledgement | No partial text. Decide by commitment, independently of the cut |

The [finite model](../tests/models.md#line-model) checks transitions with
a small budget. The [programs](../tests/effects/tasks/channel.lyr) exercise
the public operations. Their record puts both cuts on a [line that is
alive](../../interpret/record.md#a-line-that-is-alive), for the evaluator and for the
native queue on one worker of a test. Keep the two implementation issues open until
the target drivers reproduce the schedules and the controls, including
a peer that makes no further progress during cancellation. The public
numeric constructor remains a stage limitation.
A program relying on a second receive blocking after finish must instead
wait for an explicit message on a live direction.
