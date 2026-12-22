# Development profiles

These decisions specify the intended language. Stage contracts still determine
what can run today. Apply these profiles over earlier exploratory prose within
their scope. Keep implementation, conformance and proof status separate.
A profile number identifies a reviewable contract during development.
It carries no public stability promise.

| Contract | Acceptance scenarios |
| --- | --- |
| [Connectives, proof search and cubical computation](kernel.md) | [kernel](../tests/kernel.jsonl) |
| [Modules, public grants, recursive layout and raw loans](interfaces.md) | [interfaces](../tests/interfaces.jsonl) |
| [Widths, exact literals and rounding](numeric.md) | [numeric](../tests/numeric.jsonl) |
| [Memory model and orders](memory.md) | [memory](../tests/memory.jsonl) |
| [Niches and proof-directed optimization](layout.md) | [layout](../tests/layout.jsonl) |
| [Closures, effects and futures](computation.md) | [computation](../tests/computation.jsonl) |
| [Checked execution and interpreter](execution.md) | [execution](../tests/execution.jsonl) |
| [Resource bounds and cost queries](cost.md) | [cost](../tests/cost.jsonl) |
| [Cancellation, locks and failure history](concurrency.md) | [concurrency](../tests/concurrency.jsonl) |
| [Library dispositions, traversal, I/O and randomness](services.md) | [services](../tests/services.jsonl) |
| [Native and WebAssembly interfaces](abi.md) | [abi](../tests/abi.jsonl) |
| [Foreign peers, capabilities, board startup and size](freestanding.md) | [freestanding](../tests/freestanding.jsonl) |
| [Container framing, reuse, eviction and compatibility](artifacts.md) | [artifacts](../tests/artifacts.jsonl) |
| [Unicode, source recovery and extensions](syntax.md) | [syntax](../tests/syntax.jsonl) |

## Replay

A scenario gives a precondition or action and an expected observation.
Compare semantic outcomes independently of diagnostic text. These scenarios
need adapters. Never count a parsed record or skipped target as a pass.

* [Literal vectors](../tests/bits.jsonl) use exact signed decimal input,
  nearest-even and the expected IEEE bit pattern written most significant
  digit first. Preserve a negative sign on zero.
* [Container vectors](../tests/containers.jsonl) use complete hex files,
  target x86_64-linux-none, ABI sysv64, little endian, 64-bit pointers and
  an empty feature list. Demand kind 1. Check framing and payload digest
  only. The single byte I is a stand-in for a section codec.
* [Board arithmetic](../tests/board_model.lr) is executable in S0. Run
  `lr exec lyren/.x/tests/board_model.lr` from the repository root.
  Require success and the digits `1001001001000`. This checks finite
  bounds and vector examples. Board startup still needs emulator and
  physical target evidence.
* [Foreign peers](../tests/interop/README.md) run independently of Lyren.
  Record compiler versions, direction, flags, target and link map for
  each pair. Repeat both directions with Lyren before claiming support.

Track each target separately. Require rejection controls as well as
successful execution, post-link inspection, measured limits and reproducible
cold and warm builds. A type soundness claim additionally requires the
[proof obligations](kernel.md). Missing evidence keeps the gate open.

## Executable representation and ordering models

From the repository root run each S0 model with lr exec and check exit
success and exact output. Both are reference calculations. The compiler
still needs independent layout probes, concurrency replay and code audits.

* [orders.lr](../tests/orders.lr) emits
  `110011010111111011111000011000100001100011001`.
  Read five columns in relaxed, acquire, release, acq_rel, seq_cst order.
  Rows cover load, store, RMW, fence and the five success orders of CAS
  against every failure order. One denotes a legal combination.
* [niches.lr](../tests/niches.lr) emits `12121`. The first four digits
  check sizes at (domain, option depth) pairs (254,2), (254,3), (255,1)
  and (256,1). The last digit checks the two-layer codec for every byte
  and domain from 2 through 254 inclusive. Reject a zero verdict.
* [authority.lr](../tests/authority.lr) emits `100001111`. Six one-byte
  access decisions cover reused addresses, initialized prefixes, permission
  and bounds. Three small peak calculations check retained storage.
  This finite model has no general arithmetic or interpreter guarantees.
