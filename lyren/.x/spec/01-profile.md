# Development profiles

[00 · Lyren design notes](00-design.md) · [Contents](README.md) · [02 · Source, binding and evaluation](02-language.md)

These decisions specify the intended language. Stage contracts still determine
what can run today. Apply these profiles over earlier exploratory prose within
their scope. Keep implementation, conformance and proof status separate.
A profile number identifies a reviewable contract during development.
It carries no public stability promise.

| Contract | Acceptance scenarios |
| --- | --- |
| [Connectives, proof search and cubical computation](12-kernel.md) | [kernel](../tests/kernel.jsonl), [faces and systems](../../../tests/compiler/faces/README.md) |
| [Modules, public grants, recursive layout and raw loans](18-interfaces.md) | [interfaces](../tests/interfaces.jsonl) |
| [Widths, exact literals and rounding](15-numeric.md) | [numeric](../tests/numeric.jsonl) |
| [Memory model and orders](22-memory.md) | [memory](../tests/memory.jsonl) |
| [Niches and proof-directed optimization](24-layout.md) | [layout](../tests/layout.jsonl) |
| [Closures, effects and futures](28-computation.md) | [computation](../tests/computation.jsonl) |
| [Checked execution and interpreter](30-execution.md) | [execution](../tests/execution.jsonl) |
| [Resource bounds and cost queries](31-cost.md) | [cost](../tests/cost.jsonl), [resource models](../tests/models.md#resource-models) |
| [Cancellation, locks and failure history](29-concurrency.md) | [concurrency](../tests/concurrency.jsonl), [arbitration](../tests/models.md#scope-model), [scheduler](../tests/models.md#scheduler-model) |
| [Library dispositions, traversal, I/O and randomness](19-services.md) | [services](../tests/services.jsonl) |
| [Native and WebAssembly interfaces](35-abi.md) | [abi](../tests/abi.jsonl) |
| [Foreign peers, capabilities, board startup and size](36-freestanding.md) | [freestanding](../tests/freestanding.jsonl) |
| [Container framing, reuse, eviction and compatibility](34-artifacts.md) | [artifacts](../tests/artifacts.jsonl), [cache](../tests/models.md#cache-model) |
| [Unicode, source recovery and extensions](03-syntax.md) | [syntax](../tests/syntax.jsonl) |
| [Reflection and generated terms](40-reflection.md) | [reflection](../tests/reflection.jsonl) |
| [Formal judgments and evidence](41-semantics.md) | [judgments](../tests/judgments.jsonl) |
| [Deterministic inference and exported overloads](42-inference.md) | [inference](../tests/inference.jsonl) |
| [Standard operation families](43-operations.md) | [operations](../tests/operations.jsonl) |
| [Resolution and distribution](44-packages.md) | [packages](../tests/packages.jsonl) |
| [Cryptographic providers](32-toolchain.md#cryptographic-providers) | [crypto](../tests/crypto.jsonl) |
| [API compatibility](44-packages.md#api-compatibility-and-release-increments) | [compatibility](../tests/compatibility.jsonl) |
| [Inspection, debugging and profiling](45-inspection.md) | [inspection](../tests/inspection.jsonl) |
| [Coda execution](../../../coda/.x/spec/semantics.md) | [Coda cases](../../../coda/.x/tests/semantics.jsonl) |

## Replay

A scenario gives a precondition or action and an expected observation.
Compare semantic outcomes independently of diagnostic text. A file runs only
through an adapter. [Native suites](../../../tests/compiler/suites.lyr) replay
rows of kernel, memory, layout, execution, judgments, inference, abi,
inspection and the Coda cases, and the
[syntax tests](../../../tests/compiler/syntax/README.md) rows of numeric and
syntax. The [CLI suite](../../build/tests/executable.lyr) builds S0 programs
for rows of computation, cost, services, operations and crypto.
[Reference models](../../../tests/compiler/models/README.md) play the rows of
concurrency and artifacts, which no compiled program replays yet. An adapter
may cover only some rows of a file. The other files of the table have no
adapter yet. Never count a parsed record or skipped target as a pass.

* [Literal vectors](../tests/bits.jsonl) use exact signed decimal input,
  nearest-even and the expected IEEE bit pattern written most significant
  digit first. Preserve a negative sign on zero.
* [Container vectors](../tests/containers.jsonl) use complete hex files,
  target x86_64-linux-none, ABI sysv64, little endian, 64-bit pointers and
  an empty feature list. Demand kind 1. Check framing and payload digest
  only. The single byte I is a stand-in for a section codec.
* [Board arithmetic](../tests/board_model.lyr) is executable in S0. Run
  `lyren exec lyren/.x/tests/board_model.lyr` from the repository root.
  Require success and the digits `1001001001000`. This checks finite
  bounds and vector examples. Board startup still needs emulator and
  physical target evidence.
* [Foreign peers](../tests/interop/README.md) run independently of Lyren.
  Record compiler versions, direction, flags, target and link map for
  each pair. Repeat both directions with Lyren before claiming support.

Track each target separately. Require rejection controls as well as
successful execution, post-link inspection, measured limits and reproducible
cold and warm builds. A type soundness claim additionally requires the
[proof obligations](12-kernel.md). Missing evidence keeps the gate open.

## Executable representation and ordering models

From the repository root run each S0 model with lyren exec and check exit
success and exact output. The [CLI suite](../../build/tests/executable.lyr)
checks all six reference calculations on each workspace replay. The
[layout suite](../../../tests/compiler/layout/README.md) compares the layout
engine with niches.lyr. The concurrency rows run only on the
[reference model](../../../tests/compiler/models/README.md), and code audits are
still missing.

* [orders.lyr](../tests/orders.lyr) emits
  `110011010111111011111000011000100001100011001`.
  Read five columns in relaxed, acquire, release, acq_rel, seq_cst order.
  Rows cover load, store, RMW, fence and the five success orders of CAS
  against every failure order. One denotes a legal combination.
* [niches.lyr](../tests/niches.lyr) emits `12121`. The first four digits
  check sizes at (domain, option depth) pairs (254,2), (254,3), (255,1)
  and (256,1). The last digit checks the two-layer codec for every byte
  and domain from 2 through 254 inclusive. Reject a zero verdict.
* [authority.lyr](../tests/authority.lyr) emits `100001111`. Six one-byte
  access decisions cover reused addresses, initialized prefixes, permission
  and bounds. Three small peak calculations check retained storage.
  This finite model has no general arithmetic or interpreter guarantees.
* [judgments.lyr](../tests/judgments.lyr) emits
  `100000010000000000000000000000000010002`. The first three digits
  cover literal boundaries and wrapping. Then all nine addition and
  27 choice premise tuples in lexicographic order, using zero for
  rejection, one for octet and two for truth.
* [resolution.lyr](../tests/resolution.lyr) emits `0000012103440144`.
  Enumerate direct then transitive domains (empty, v1, v2, both).
  Zero means failure and digits one through four encode 11, 12, 21, 22.
  This exercises the duplicate-first objective on two versions only.
* [compatibility.lyr](../tests/compatibility.lyr) emits
  `1111111100001011012112222012222`. The first 16 digits check both
  refinement implications at one input and outcome. The next nine
  combine pairs of verdicts. The last six map a verdict and an addition
  flag to the minimum stable release increment.
