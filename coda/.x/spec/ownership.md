# F2 verifier obligations

[Owned memory](memory.md) · [Verifier scenarios](../tests/ownership.md)
· [Implementation work](https://github.com/ubugeeei-prod/lyren/issues/3297)

The F2 design uses the [grant modes](memory.md#3-grants-states-and-owners),
[split and join rules](memory.md#5-splitting-merging-and-joins) and
[call loans](memory.md#6-lending-to-a-call) of the memory proposal.
This defines verification obligations for that profile. Wire v1 readers
must continue to reject unsupported forms.

Verify unique definitions, dominance and typed edges first. Propagate
the current grants and linear duties per path. Check the entire incoming
state on every edge, including loop back edges. An incoming state must
satisfy the declared invariant without assuming its own conclusion.
Reject a join that loses a grant, initialization fact or ownership duty.
Mutually exclusive edges may each pass the same state. Simultaneous
successors cannot each consume it. Recheck a transformed graph even
when its incoming types have stayed the same.

A state is the set of current grants. An own is the duty to release one
object. Neither a pointer nor possession of an own substitutes for a
grant. Match the object generation as well as its address. Account for
each successful allocation, never for its failure edge. A split partitions
the granted range and remainder by construction. It never duplicates an
own, even at length zero. A merge accepts disjoint grants from unrelated
splits. Combining equal numeric ranges on different objects does not
supply the missing bytes of either one. Require the exact live object
and all of its grants at free. Check read-only overlap at a call against
the complete argument list, including effects through callbacks.

Keep observable allocator, failure, device and host events in program
order across independent state edges. No split, merge or token transfer
provides hardware synchronization. A pass may promote a slot only when
its address and lifetime cannot be observed and each use sees the same
value and cleanup trace. Preserve dynamic checks without discharged
proofs. A resource limit leaves verification inconclusive and blocks
emission. State and ownership evidence require no runtime object.
