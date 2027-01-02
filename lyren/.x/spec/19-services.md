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
| iter.collect | iter[A,E] | vec A / E, alloc, fail oom |
| iter.collect_in | provider R, iter[A,E] | vec in R / E and provider effects |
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
function for each request, and `env.std.fs` the ones for an open file:

| Function of `env.std.host` | Type |
| --- | --- |
| `argument` | `u32 -> option string / io`, counted from zero |
| `read_input_into` | `u32 -> mut (vec u8) -> result u32 io_error / io` and the effects of `vec.append`, `0` at the end |
| `input.read_into` of `env.std.host.input` | The same with `async`. Other tasks go on until there is some input, as the standard input can wait for a peer. A cancelled read has taken nothing |
| `open`, `read_from` of `env.std.fs` | A file that a function has on loan while it is open, and `ref handle -> u32 -> mut (vec u8) -> result u32 io_error / fs.read` for its next bytes, as `read_input_into` |
| `write_output`, `write_error` | `bytes -> result () io_error / io` |
| `print`, `print_error` | `string -> result () io_error / io` |
| `is_terminal`, `size` of `env.std.terminal` | `stream -> bool / io` and `stream -> option extent / io`, see [below](#terminals-behind-the-streams) |

- A write passes on all bytes or fails. It never drops the rest without a word.
- The status of a program is the [result of `main`](30-execution.md#program-entry).
- A reader or a writer is a value that holds the function which moves its bytes, so
  its effects are those of that function. One over `read_input_into` has `io`, and one over
  a region of memory has none.
- A handler may answer a request before the host does, as for any operation, see
  [rule 10](28-computation.md#handlers-by-clauses). A test gives a program its input
  this way.
- A target that lacks a service refuses the program before code generation, at the
  operation that asks for it. Only a question about a [terminal](#terminals-behind-the-streams)
  has an answer there.

An error says what a program can act on. The system error number stays
inside the library. A transfer counts bytes in the same
[target index type](24-layout.md#a-checked-domain-per-type) as `slice.len`,
`uint env.target.index_bits`. The example instantiates `index` for a
32-bit target. On a target with 64-bit indices, use `u64` for the alias.

```lyren
let env.core.num.(u32)

let index    := u32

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

### Terminals behind the streams

`env.std.terminal` says whether `input`, `output` or `error` of the program is a terminal
and how many rows and columns it shows.

* Each stream has its own answer, and each call asks again. Both calls only ask and
  change nothing.
* `size` gives `none` for a stream that is no terminal, and for a terminal that reports
  no rows or no columns. So `is_terminal` can be true where `size` is `none`.
* A pipe, a file, a closed stream and an error of the system give `false` and `none`.
  Neither function fails.
* A target with these streams that cannot tell gives `false` and `none`, too. So a
  program that only picks its colors by the answer runs there.

See the [terminal cases](../tests/effects/host/terminal.lyr).

### Awaited signals

The full dialect exposes three process events through
`env.std.process.signal` on targets with this service. An import, an
unpolled future and a program that never calls `listen` leave signal
handling unchanged.

| Member | Contract |
| --- | --- |
| `event` | `interrupt` for SIGINT, `terminate` for SIGTERM or `hangup` for SIGHUP |
| `listen_error` | `busy` or `unavailable io_error` |
| `listen` | `(mut listener -> a / e) -> result a listen_error / process, e` |
| `next` | `mut listener -> result event io_error / async, process` |

1. Acquire the signals for the process before calling the body once.
   A competing or nested call returns `err busy`. Refuse an inherited
   ignore disposition or foreign handler with `err (unavailable denied)`.
   An inherited ignore of SIGHUP refuses nothing: leave that signal
   ignored, never give `hangup`, and acquire the other two.
   Give the same error if the provider cannot cover all threads or
   guarantee restoration of prior dispositions and masks.
   Other setup errors carry their `io_error` under `unavailable`.
   Failed setup leaves no registration, changes no delivery and skips
   the body. A missing service follows [capability checks](#capability-checks).
2. Lend the opaque listener exclusively for the body. Its loan may span
   a local `race` but cannot escape or serve overlapping waits. The
   listener has neither `send` nor `sync`. The body retains its declared
   effects, including `async` when it awaits an event. A failure from
   the body propagates unchanged. Only acquisition errors have type
   `listen_error`. The provider owns pending events. No user code runs
   in signal context. Delivery to any thread
   wakes the owning loop even if it would otherwise sleep indefinitely.
3. Keep at most one pending event of each kind from acquisition onward,
   even before the first wait or between waits. Order by first observed
   batch, and on a tie `hangup`, `interrupt`, `terminate`. Further deliveries of a pending
   kind coalesce in place. Count neither raw keystrokes nor signals the
   host coalesced before delivery.
4. `next` waits for the oldest event through a
   [host request](29-concurrency.md#host-requests).
   Checking for pending events and installing the wake must leave no gap.
   Only returning `ok` to the waiter removes that event. A cancelled wait
   or an `err` from the provider consumes nothing. Later cancellation
   cannot undo a return.
5. Retain the registration through the body's last cleanup on success,
   failure or cancellation. Retire its wakes, discard pending events and
   restore the previous handling exactly once before returning `ok` with
   the body's answer or propagating its exit. Each delivery belongs to
   exactly one side of each boundary. No delayed wake can reach a later
   listener. Other signals and child processes keep their usual behavior.

See the [listener cases](../tests/effects/host/cleanup.lyr).

### Facts of a whole directory

`env.std.fs.survey.entries` folds over the entries of a directory with the name and the facts
of each of them.

* The facts are those of `symlink_metadata` at some moment of the walk. Two entries may
  show different moments, and a walk of a directory that changes may miss an entry.
* An entry whose facts the system refuses, or which has gone, gives an `err` and does not end the
  walk. An error of the directory itself ends it with that `err`.
* How many calls the system gets is no part of the contract. An implementation may ask for
  many entries at once where that gives the same facts, and has to ask for the entry itself
  where it would not, as for a directory that a mounted volume covers.
* There is no second form for one system. A program that uses `survey` means the same everywhere.

### Read-only file views

`env.std.fs.map_read` lends a whole regular file to one callback.
Its signature uses the [owner spelling](14-data.md#text-representations)
of this profile.

```lyren
let map_read : ref str -> (
  bytes -> a / e
) -> result (option a) io_error / fs.read, unsafe, e
```

* Open once. Inspect and map that same object. Check the length against
  target `index` and check page rounding without wrap. Lend only the
  file's bytes, including arbitrary octets and no padding or terminator.
  An empty regular file calls the callback once with an empty view
  without mapping any pages.
* On success call the callback exactly once. `ok (some x)` gives its
  answer even when `x` is itself an error. `ok none` means the callback
  never ran because the source is neither a regular file nor a directory,
  or a nonempty file cannot be mapped on this target. A target without
  file service follows [capability checks](#capability-checks).
* On open or mapping error skip the callback and return `err`. Use
  `directory` for a directory and `full` for an unrepresentable size
  or exhausted address space. A denied mapping is `err denied`.
  Never retry, copy the file or switch to a reader implicitly.
  A caller can choose [streaming](#streams-of-a-program) on `ok none`.
  That opens the path anew and may reach a different file.
* `unsafe` requires the caller to ensure stable backing, length and bytes
  from open through cleanup, including across other processes and writes
  by the callback itself. A private mapping alone gives no such guarantee.
  A write could invalidate an already checked UTF-8 view. Truncation
  can cause a fatal access fault. Catching a signal cannot establish
  stability. Use `fs.open` or `fs.read_into` for mutable or untrusted input.
* The [callback loan](26-destruction.md#loans-of-results-callbacks-and-failures)
  covers its dependent views and tasks. Nothing may keep it in a result,
  failure, store or escaping closure. Finish dependent cleanup before
  unmapping. Release each acquired resource once on every exit, including
  cancellation. Preserve callback failures as failures.

The operation asks no Lyren allocation provider. Account separately for
mapped address space, resident pages and callback costs. A dynamic mapping
still counts as a [reservation](#capability-checks). A backend must first
secure an aligned range disjoint from live storage and guard pages, and
restore any promised zero backing before reuse. Until it can, return
`ok none` for nonempty files. To compare it with another way of reading, use the same scan
and output with only the input path changed. Include open, page faults and cleanup, with cold
and warm data separately.
See the [callback cases](../tests/effects/host/opened.lyr).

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

### Choosing a provider

Installing or bootstrapping Lyren brings no provider, and no target has a default one. On
Linux in particular it adds no libc, TLS or crypto library. A program without cryptography
needs none, also a freestanding one.

1. An application depends on a provider as on any other
   [package](44-packages.md#verification-providers), with a version of its own, and passes
   it to the operation. Nothing finds one by looking at the host.
2. The package says for each target which algorithms it has. The build records the
   provider, its version, the target and the algorithms that the program asks for.
3. If the graph has no provider where one is asked for, or one without the algorithm on
   this target, the build fails before it makes a program. The message names the operation,
   the algorithm and the target. It never takes another algorithm.
4. A provider that is there but does not work when the program runs, such as a service that
   does not answer, gives a typed failure. That is another failure than a wrong key or a
   rejected signature, so no caller takes one for the other.

Which implementation is good enough is a separate question. It needs pinned sources, a
[review](32-toolchain.md#cryptographic-providers) and these tests with the real provider:

| Test | Has to show |
| --- | --- |
| Published vectors | The bytes that the authors of the algorithm give, whole and in pieces |
| An algorithm that the target lacks | The refusal of point 3, and no program |
| No provider | The same for the program, while one without cryptography builds as before |
| Ownership | A key that was moved or dropped cannot be used, and no message shows its bytes |
| A provider that fails | The failure of point 4, without a second try elsewhere |

Passing them is no certificate.

### Entropy

Use a declared OS, hardware or platform entropy service for secure random
requests. Propagate failures and short reads. Never substitute a seeded
test generator, clock or comptime value. A freestanding target without an
entropy service can still build programs that do not require one.
