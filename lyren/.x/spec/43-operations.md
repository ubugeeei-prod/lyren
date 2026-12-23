# Standard operation families

[Contents](README.md) · [Cases](../tests/operations.jsonl)

Extend [library profile 1](19-services.md) under env.std. These are
signature schemas, independent of parser spelling. The final data argument
is the pipeline input. A bare input moves, ref borrows, mut borrows
exclusively. A returned view retains its source loan. N is a checked
natural extent. E and F denote input effects. An unparameterized index
uses the target index type. Add the actual effects
of mutation, cleanup, callbacks and providers at their execution sites.
Sinks, comparators and protocols are ordinary values. No receiver search.

## Traversal

| Path | Inputs | Result |
| --- | --- | --- |
| iter.take | n, iter[A,E] | iter[A,E] with at most n items |
| iter.zip | iter[B,F], iter[A,E] | iter[(A,B), E union F] |
| iter.zip_exact | length equality, exact[B,N,F], exact[A,N,E] | exact[(A,B),N,E union F] |
| iter.enumerate | iter[A,E] | iter[(nat,A),E] with index storage accounted |
| iter.fold | initial B, (B,A) to B / F, iter[A,E] | B / E union F |
| iter.any | ref A to bool / F, iter[A,E] | bool / E union F |
| iter.find | ref A to bool / F, iter[A,E] | option A / E union F |
| iter.count | iter[A,E] | nat / E and required exact arithmetic |
| iter.reverse | double_ended[A,E] | double_ended[A,E] |
| iter.chain | iter[A,F], iter[A,E] | iter[A,E union F] |

Advance the pipeline input first. For zip retain one left item over right
skips. If right ends, release the unmatched item. Stop pulling at the first
observed end and release both residual states. Chain exhausts the pipeline
input first. Take zero polls neither source nor callback. Find and any stop
at the first success. Fold is left associative in emission order.
An exact iterator certifies remaining emissions on normal exhaustion.
It need not be total or effect-free. Skip preserves length, emit decrements
it, done requires zero. Map preserves this evidence. Filter generally loses
it. Never replace count with a length if doing so skips required effects,
failure, divergence or cleanup. Fusion preserves pull order and short circuit.

## Storage, text and services

[Bracket indexing](30-execution.md#indexing) may request `fail bounds`.
For optional lookup use `slice.get`. For a statically bounded borrow
use `slice.at`. Neither library operation adds that failure effect.

| Path | Inputs | Result or requirement |
| --- | --- | --- |
| slice.get | index, ref slice[A] | option (ref A) |
| slice.at | fin N, ref slice[A,N] | ref A |
| slice.split_at | fin (N+1), mut slice[A,N] | disjoint mutable prefix and suffix |
| vector.try_push | A, mut vector[A] | result unit A, fixed capacity, no growth |
| vector.pop | mut vector[A] | option A |
| deque.pop_front | mut deque[A] | option A |
| map.get | ref K, ref map[K,V] | option (ref V) |
| map.insert | K, V, mut map[K,V] | result (option V) (K,V,capacity_error) |
| set.contains | ref K, ref set[K] | bool |
| text.from_utf8 | ref slice[u8] | result (ref str) utf8_error |
| text.slice | index, index, ref str | result (ref str) boundary_error |
| text.chars | ref str | iterator of Unicode scalars |
| text.graphemes | ref str | iterator of borrowed clusters under the pinned Unicode profile |
| mem.reserve | layout, mut provider[R] | result owned_block[R] alloc_error / provider effects |
| mem.release | owned_block[R], mut provider[R] | unit / provider effects |
| io.flush | mut writer | result unit io_error / writer effects |
| net.accept | mut listener | result stream net_error / selected provider |
| sync.send | A, mut sender[A] | result unit (A,send_error) / channel effects |
| simd.load | ref slice[A,N] | lanes[A,N] with target evidence |
| simd.store | lanes[A,N], mut slice[A,N] | unit with target evidence |
| math.sum | additive identity and operation, iter[A,E] | A / E and operation effects |
| proof.decide | decision evidence for P | decision P |

Insert retains the resident key on replacement and returns the previous
value. Release the redundant input key. On capacity failure return both
inputs, leaving the container unchanged. Require lawful equality and
equal-key hash consistency for hashed collections. No implicit IEEE NaN
key policy. A fixed-capacity small vector never spills unless its chosen
provider contract permits growth. No implicit entropy or allocator.
UTF-8 conversion reports the first invalid sequence start. Text slices
use half-open byte ranges. A subview cannot outlive storage. A failed
send transfers nothing. Release needs the original allocation identity,
even for providers of the same type. A fallible asynchronous close stays
in the explicit resource protocol. Math sum starts at the given identity
and folds left. Reordering needs a checked law and effect independence.
Decision evidence must produce one of the two checked alternatives.

## Publishing an operation

For every [inventory member](20-std-crosswalk.md), expand the canonical
path, strip inventory markers and record the origin, member, design status,
required or derived role, complete binder telescope, result, usage, effect
rows by phase, laws, safety and target predicates. Resolve aliases by
origin identity. A target-only operation needs a positive target witness.
Reject ambiguous paths and derived dependency cycles without a primitive
base. Require valid and invalid client fixtures and a no_std capability
check. A missing signature remains unavailable. A family schema does not
publish all members of the Rust inventory. The individual declarations
remain a library implementation and conformance task.
