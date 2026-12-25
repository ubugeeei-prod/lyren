# Structured concurrency profile 1

[28 · Computations and retained state](28-computation.md) · [Contents](README.md) · [30 · Checked execution and the built-in interpreter](30-execution.md)

## Commitment

Use one-shot resumptions. Continuation cloning is unavailable, including
for apparently copyable captures. Retry invokes a fresh factory. Register
cleanup before exposing a newly acquired resource to cancellation.
A cancellation that wins before acquisition creates no obligation.
If acquisition commits first, the new owner performs cleanup exactly once.

A scope serializes externally delivered events into numbered batches.
At each poll boundary snapshot the ready set once. Previously committed
choices are final. Within a batch parent cancellation precedes a deadline
at or past its monotonic instant, which precedes ready children in argument
order. Record batch membership, clock inputs and commit order for replay.
A real scheduler need not produce the same batches on different runs.
Only replay of the same inputs promises identical observations.

For race choose the first terminal result, including a failure. Cancel
uncommitted losers and join all children before publishing the outcome.
Release unused completed values. Join returns successful values in argument
order. On an escaping failure cancel unfinished siblings and retain all
committed failures. A child wrapped in attempt returns its failure as data.
No cancellation can silently consume a pending linear success value.

## Workers

A worker is one thread of execution with a loop, a heap, ready tasks and host
requests of its own. Workers share nothing by default, and the rules for what
crosses between them are those of Rust: a move hands over the owner, and send
and sync of [chapter 21](21-resources.md#sharing-and-asynchronous-work) decide
what may cross.

| Work | Where it runs | What has to cross |
| --- | --- | --- |
| A future under `join` or `race` | On the worker that awaits it | Nothing |
| A task of `fork` | On a worker that its scope chooses once, before the first poll | Its captures and its result |

* A task stays on its worker from the first poll until it is quiescent. No
  executor takes over a task that has begun. So the check at `fork` is enough,
  and what a task makes for itself need not be send, even across an await:

```lyren
let main :=
  | () -> with scope (
    let job := fork (
      future (
        let total := cell (u32 1);
        let later := future (u32 3);
        let step  := later.await;
        cell.set total step;
        step
      )
    );
    job.await
  )
```

* A scope uses the worker of its parent unless it states a number of workers.
  `with (scope n) (e)` lets the tasks of `e` run on up to `n` of them, and the
  worker of the parent is one of the `n`. So 0 and 1 ask for no other worker.
  `n` is a `u32` and is known before `e` starts:

```lyren
let total : u32 -> u32 / async :=
  | workers -> with (scope workers) (
    let left  := fork (future (u32 20));
    let right := fork (future (u32 22));
    let sum   := left.await;
    sum + right.await
  )

let main :=
  | () -> total 4
```

* The number belongs to its scope alone. A scope inside `e`, one in a function that
  `e` calls and one in a task state their own. The body `e` and the children of its
  `join` and `race` stay on the worker of the parent.
* `fork` allows parallel work and never promises it, so a program has the same
  permitted outcomes with one worker, whatever `n` is. A target without threads
  has only one. The values that cross at a `fork` are checked in every scope, so
  a number added to a scope makes no `fork` in it wrong.
* A task that does not suspend holds up every other task of its worker. No rule
  interrupts it.
* The worker of the parent decides for a scope. Another worker sends it the
  terminal report of a child, and it sends back a request to stop. A start
  publishes to the entry of the task, and a report to the parent that observes
  it, under the [memory model](22-memory.md). A wake alone orders no accesses.
* A worker that goes to sleep announces it, then looks for messages once more
  and only then waits. A message that comes in between ends the wait.
* A move between heaps may copy the bytes of the value. It runs no destructor and
  leaves one owner. Keep the place of a value whose address someone may observe.

## Host requests

An operation of the host that may wait is a request, which the loop of a worker
submits. The rules speak of completions. A host that only reports readiness
performs the operation once it is ready and completes the request then.

1. An accepted request completes exactly once, also after its cancellation.
   Until then it keeps its buffers and the loans of its handles, and nothing
   else gets its identity.
2. Cancellation asks and does not wait. The completion says who won. If it says
   cancelled, the request has acquired nothing. If it says success, the
   acquisition had committed, and the scope [discharges](#closing-and-publication)
   it. So a file that opens too late is closed once.
3. Bytes that a cancelled read took from a stream stay with its reader, and the
   next read returns them first. Reject a read that can be cancelled if its
   reader has no place to keep them.
4. The loop blocks in one place, where it waits for completions, messages and the
   earliest deadline. One wait and one reading of the clock give one batch. A
   host that owns the loop, such as WASI 0.3, calls it with each batch instead.
5. If a target can perform an operation only by blocking, the worker may block in
   it. The outcome is the same and other tasks wait. Never do so for an operation
   that waits for a peer, since the peer can be a task of the same worker.

An operation without `async` in its row [comes back at once](28-computation.md#operations-of-a-program),
so no handler may turn it into a request.

## Scope arbitration

A scope owns its children until each child is quiescent and every result
has an owner. Choosing an outcome, completing cleanup and returning to the
caller are separate events. This applies equally to inline polling and to
work submitted to an executor. No scheduling or allocation is implicit
in constructing a [future](28-computation.md#suspension).

### Inputs and effects

For a fixed product of futures, both combinators consume the product once
and return a future. Evaluate the inputs once in source order. If construction
fails partway, retain the effects already performed and clean up the
initialized prefix. Cancel and join any submitted work in that prefix.
A consumed handle cannot be polled, submitted or used in another slot.

* Join preserves product shape, labels, order and individual result types.
  The empty product completes with unit. A singleton still gives a
  singleton product. Already completed members can wait for other members.
* Race requires at least one input and a common checked result type.
  A singleton returns its element. Inject into a chosen sum explicitly
  when the alternatives differ. Never infer a new union from a tie.
  A dynamically sized input needs evidence of nonemptiness or an explicit
  empty case before racing. Never park an empty race indefinitely.
* Include the effects of all reachable polls, construction, losing paths
  and mandatory cleanup in their actual phases. Await carries async even
  when optimized to immediate delivery. A fixed product uses no implicit
  vector. Charge retained slots, registration, scheduling and any explicit
  overflow storage under the [resource contract](31-cost.md).

```lyren
let collect :=
  | (x : result u8 u16) (y : result u8 u32) ->
    (join (future (with attempt (x?)), future (with attempt (y?)))).await

let stop :=
  | (x : result u8 u16) (y : result u8 u32) ->
    with attempt ((join (future (x?), future (y?))).await)
```

Collect returns a pair of results. Both children can report errors as
data. Stop returns one result with success type `(u8, u8)` and error type
`(u16 | u32)`. The first escaping failure stops the join. The injection
identifies the [failure domain](21-resources.md#typed-failure-composition),
independently of the branch that won. A selective handler leaves other
domains intact. A captured error is also a successful value for race.
Parent cancellation never becomes an error payload through attempt.

### Transition at a poll boundary

1. Assign each admitted child an immutable position in input order.
   Seal admission when closing begins. Synchronize admission and closure
   so that a concurrent submission either joins the owned set or fails
   without transferring its captures. Never leave an unregistered interval
   in which work can run. A child may own a nested scope subject to the
   same rule. No descendant or callback may outlive its permitted loans.
2. Take one snapshot as in [commitment](#commitment). A wake requests a
   poll. It is not a terminal report. Coalesce wakes per live registration.
   Poll a given child exclusively at most once per turn. Queue new wakes
   for a subsequent turn. A perpetually self-waking child cannot prevent
   another ready sibling from receiving its turn while the scope is open.
   Distinguish an already deposited outcome from a request to run code.
   Never start losing work merely to fill a batch. The outcome of a nested
   scope enters the first batch of its parent after its publication. A parent
   that stops signals a nested scope, which sees that in its own next batch.
3. An accepted terminal report transfers its value or cause to the
   corresponding slot once. Freeze it there until disposition. A slot
   cannot report twice. Earlier held join successes still occupy their
   original slots. Synchronize publication with consumption under the
   [memory model](22-memory.md). A batch boundary alone supplies no
   ordering between unrelated child accesses.
4. Apply the following table top to bottom to an open scope. Use input
   position only within the current batch. A later lower position cannot
   displace an earlier decision. A tie does not grant permission to
   reorder observable argument evaluation.

| First applicable condition | Decision |
| --- | --- |
| Parent cancellation | Cancel the scope |
| Monotonic time at or past the armed deadline | Expire the scope |
| Race with any terminal report | Take the lowest reporting position, success or failure |
| Join with escaping failures | Take the lowest failing position |
| Join with every slot successful | Take the product in input order |
| Otherwise | Hold completed values and wait for remaining children |

5. Commit exactly one decision. For a waiting join, a held success commits
   that slot only. A later deadline can still win the scope. After a
   terminal decision no event reopens the scope or initiates another retry.
   Late notifications for revoked registrations carry no authority over
   reused storage. An in-flight producer still owes its acknowledgement
   and the disposition of any acquired payload.

### Closing and publication

Stop admitting work. Signal every unfinished child before waiting for
any one of them. Cancellation of an unpolled child releases its captures
without entering its body. Running children cooperate at cancellation
points. Recursively drain descendants, required closes and in-flight
registrations. Revoke callbacks and establish quiescence before returning
borrowed storage to the parent. Synchronous drop may take this path only
when no mandatory asynchronous work remains or responsibility transfers
to a checked enclosing owner. Dropping a handle never detaches its child.

Preserve each child's local reverse acquisition order. Independent cleanup
may overlap. Respect cross-child lifetime dependencies and serialize
observable reports by the same batch and position rule. Never hold a
synchronous guard across a drain that may suspend. A non-cooperating
foreign call needs a completion or cancellation contract for bounded
return. Without progress evidence the drain may remain pending. Timeout
cannot authorize freeing storage early.

| Slot at closing | Required disposition |
| --- | --- |
| Unfinished | Request stop, join and discharge remaining captures |
| Selected success | Hold for delivery until all mandatory cleanup succeeds |
| Unselected or invalidated success | Discharge exactly once, including any contained error value |
| Primary escaping failure | Transfer the typed cause once |
| Other escaping failure | Retain its committed identity and fulfill its payload contract |

Check all possible dispositions before accepting the program. In
particular, a linear result can lose a race, or a held join result can
lose its recipient. Require a verified consuming action or ownership
transfer on each such exit. Never synthesize disposal for an outstanding
duty. Plan enough capacity before admission for all required typed
outcomes. [Bounded history](#bounded-reporting) is optional and cannot
own the only copy of a required result.

Finish mandatory cleanup under the cancellation mask. A late parent
request or deadline cannot replace the committed decision. If cleanup
fails after a selected success, promote the first committed cleanup
failure, discharge the withheld success and finish all remaining cleanup.
Later failures are secondary. For an existing failure, deadline or
cancellation keep the original primary. A losing child's ordinary failure
does not override a race winner. A failure of required cleanup does.
Publish once, only after all non-delivered slots and cleanup obligations
have been accounted for. A parent receives either a fully initialized
success or the final non-success outcome.

### Replay and lowering

Record semantic positions, admission order, snapshot membership,
monotonic clock observations, parent signals, terminal reports, cleanup
reports and disposition order for deterministic arbitration replay.
Exclude worker IDs and pointer order. Given equal inputs require equal
decisions, deliveries, release counts and primary causes. Reproducing
child computations also requires their external inputs and synchronization
observations. Do not promise identical schedules across live runs.

A fused implementation may specialize positions, remove dead tags, use
caller-provided storage and omit proved unnecessary cancellation checks.
Preserve poll boundaries observable by competing events, the winning
cause, all cleanup and wake obligations, and the resulting resource
bounds. Flattening nested races can change which cleanup finishes before
a parent sees a report. Require equivalence before such a rewrite.

See the [finite arbitration matrix](../tests/models.md#scope-model) and
the [timeline scenarios](../tests/concurrency.jsonl) for distinct
observations of ordering, recovery and diagnostic retention. A
[model](../tests/models.md#scheduler-model) replays the timelines.

## Recovery

Cancellation is cooperative at checked suspension and explicit poll points.
Mask repeated cancellation during mandatory cleanup. Remember a deadline
that expires there, finish cleanup and then deliver the pending outcome.
A late cancellation does not displace a committed result. A cleanup failure
prevents an ordinary success from escaping. Preserve an earlier failure
or cancellation as the primary cause. A timeout is not a hard bound on
cleanup latency. Require a separately certified bound to advertise one.

A synchronous lock guard may not span suspension. A transactional update
starts dirty on the first write. Clear it on commit or successful rollback.
An abnormal exit with a dirty state marks the lock poisoned before unlocking.
Subsequent acquisition returns an explicit recovery handle with exclusive
access. Only a successful invariant check and repair may clear poison.
Releasing an unrepaired handle preserves poison. No automatic retry.
Forbid implicit poisoning costs on ordinary clean release of read-only
access. If interruption cannot occur, erase redundant state.

## Bounded reporting

Separate typed primary outcome from optional diagnostic history.
Record secondary events as (ordinal, parent ordinal, branch, kind) in
commit order. Kinds include sibling failure, cancellation, rollback,
cleanup failure and retry. Keep causal links even when an ancestor is
omitted. Use caller storage of N entries, default 16. At N > 0 retain
the first N-1 events and latest event. At zero retain no secondary
events. Count omitted events with saturating u64 and a saturation flag.
No implicit heap growth. Truncation never discards a mandatory typed
result or suppresses cleanup. When the protocol requires all typed
errors, require a bounded sink or explicit storage effect up front.
Never retry parent cancellation, poisoned state or failed rollback.
An enclosing timeout uses one deadline for all attempts and backoff.
A timeout inside the attempt starts anew on each invocation.
