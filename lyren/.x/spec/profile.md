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
