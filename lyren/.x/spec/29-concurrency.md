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
