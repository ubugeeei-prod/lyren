# Library profile 1

[18 · Modules, layout and access](18-interfaces.md) · [Contents](README.md) · [20 · Standard library operation index](20-std-crosswalk.md)

[Evidence requirements](46-library-laws.md) apply to every exported operation.
The [operation inventory](20-std-crosswalk.md) assigns a design
disposition to every row. Provided requires a primitive operation or
evidence from the origin. Derived is implemented from smaller contracts.
Target-only requires the indicated target family. Experimental is excluded
from the stable surface. Absent deliberately has no corresponding public
entry. These are obligations, not implementation badges. A member marked
experimental stays experimental even in a provided row. A required member
in a derived row can be supplied by the derivation. A constraint row
publishes evidence rather than a callable. Unsafe members require an
explicit unsafe boundary. Do not synthesize an unchecked dictionary.

Use env.std as the discovery root. A facade path is the indexed std path
prefixed with env. Re-exports preserve operation identity, selected
dictionary, effects and visibility. The profile number, path, normalized
signature, capabilities, safety obligations, target predicate and evidence
laws form the interface. Reject a release manifest missing any of them.
Recheck accepted clients on any change. This pre-alpha inventory is not a
complete stable signature manifest.

## Capability checks

Check name resolution, types and ownership in all arms. Only a selected
comptime specialization needs target services. Check availability before
lowering using the pinned target. Both arms of an ordinary runtime branch
must be supported. A checked dispatch wrapper may isolate a feature-gated
body and establish its precondition before entry.
[Three programs](../tests/services/README.md#services-of-a-target) show both
rules in S0 with process services, which WASI does not have.

- no_std permits freestanding core operations through the same facade.
  OS-backed IO, clocks, entropy and networking require explicit providers.
- no_heap permits caller-provided fixed arenas. no_alloc rejects any
  reachable dynamic reservation, including inside a callback or adapter.
  Charge effects to pull, initialization and destruction where they run.
- A platform extension additionally requires its exact target family.
  No fallback to the host. A pure wrapper does not erase underlying duties.

## Required operation contracts

The following are signature schemas. Brackets denote indices of the
protocol, not source syntax. E is the union of invoked operation effects.
Use caller ownership unless a shared or exclusive borrow is indicated.

| Path under env.std | Inputs | Output and requirements |
| --- | --- | --- |
| default.default | unit with default evidence for A | A / construction effects |
| iter.from | S with traversal evidence | iter[A,E] / setup effects |
| iter.next | owned iter[A,E] | done, skip(next) or emit(A,next) / E |
| iter.map | A to B / F, iter[A,E] | iter[B,E union F], lazy |
| iter.filter | ref A to bool / F, iter[A,E] | iter[A,E union F], drops rejected items |
| iter.collect | iter[A,E] | vector A / E, alloc, fail oom |
| iter.collect_in | provider R, iter[A,E] | vector in R / E and provider effects |
| iter.collect_as | sink dictionary D, iter[A,E] | D.output / E and D.from_iter effects |
| iter.fill_into | exclusive uninitialized slots[A,n], iter[A,E] | initialized prefix length and residual iterator / E |
| io.read | exclusive reader, exclusive byte slice | result index io_error / reader effects |
| io.read_exact | exclusive reader, exclusive byte slice | result unit progress_error / reader effects |
| io.writer.write_all | exclusive writer, shared byte slice | result unit progress_error / writer effects |
| random.distribution.sample | distribution, exclusive source | result item sample_error / source and distribution effects |
| random.rng.fill_bytes | exclusive source, exclusive byte slice | result unit progress_error / source effects |
| random.seed | algorithm identity, exact seed bytes | result state seed_error, pure |
| random.step | owned deterministic state | word and successor state, pure |
| random.entropy | exclusive host source, exclusive byte slice | result unit progress_error / random |

### Streams of a program

A program reaches its arguments, its three streams and everything else outside of
itself by [operations](28-computation.md#operations), whose effects its type names.
`main` gets no value for them, and no module holds a stream. `env.std.host` has a
function for each request:

| Function of `env.std.host` | Type |
| --- | --- |
| `argument` | `u32 -> option string / io`, counted from zero |
| `read_input` | `() -> result (option bytes) io_error / io`, `none` at the end |
| `write_output`, `write_error` | `bytes -> result () io_error / io` |
| `print`, `print_error` | `string -> result () io_error / io` |

- A write passes on all bytes or fails. It never drops the rest without a word.
- The status of a program is the [result of `main`](30-execution.md#program-entry).
- A reader or a writer is a value that holds the function which moves its bytes, so
  its effects are those of that function. One over `read_input` has `io`, and one over
  a region of memory has none.
- A handler may answer a request before the host does, as for any operation, see
  [rule 10](28-computation.md#handlers-by-clauses). A test gives a program its input
  this way.
- A target that lacks a service refuses the program before code generation, at the
  operation that asks for it.

An error says what a program can act on, and the number of the system stays inside
the library:

```lyren
let io_error := (
  | missing
  | denied
  | directory
  | full
  | closed
  | failed
)

let progress_error := (
  | ended   index
  | stopped (index, io_error)
)
```

`progress_error` tells how many bytes had moved. `ended` is an input that was over
before its region was full, and `stopped` a transfer that failed for a cause. A write
that moves nothing though bytes are left is `stopped` with `closed`. A provider that
reports more bytes than it was offered is `stopped` with `failed`, and the count of
that step is not trusted.

### Traversal and transfer

Traversals consume each predecessor state once. A user-defined sink
requires one from_iter operation honoring source release on every exit.
A span traversing [2,7) filtered for even numbers then squared yields
4,16,36. A sum sink returns 56. Filling two slots returns length 2 with
36 still available. Do not pull an extra element to distinguish full
from exhausted. Handle zero capacity without a poll. Track initialized
prefix on failure. A nonempty zero-progress read means EOF and a
zero-progress write fails. Reject overreported counts. Report transferred
prefix and original cause. Never restart at offset zero.

A deterministic generator is a versioned pure transition supplied as
data and code. Pin its implementation identity, output word width, seed
length and byte order. Serialize words least significant byte first,
retaining unused bytes across calls. No default algorithm, implicit seed,
host entropy or clock during comptime. A live source exposes its effect
even when selected through a dictionary. The test-only counter32 fixture
uses a four-byte little-endian initial word, emits that word and increments
modulo 2^32. It is not a production random generator.

Use explicit allocation providers in place of global allocator hooks.
Expose ASCII operations as functions without an extension trait.
Keep compiler fallback intrinsics internal. The failure protocol forbids
foreign unwinding and exposes no unwind-safety marker traits.

## Cryptographic services

Expose application operations through explicitly supplied typed providers.
Use the [toolchain trust boundary](32-toolchain.md#cryptographic-providers).
Record capabilities, key ownership, target availability, allocation,
effects, failure modes and synchronous or asynchronous completion in the
interface. Keep keys opaque where required by the provider. Do not export
key material through reflection, diagnostics or build caches. Reject an
unsupported operation before execution when statically known. Otherwise
return an explicit failure. Never silently switch algorithms or providers.

Use a declared OS, hardware or platform entropy service for secure random
requests. Propagate failures and short reads. Never substitute a seeded
test generator, clock or comptime value. A freestanding target without an
entropy service can still build programs that do not require one.
