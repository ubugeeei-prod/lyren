# Coda stage contracts

[Contents](README.md) · [Scenarios](../tests/README.md)

Choose the reader first. The number 1 alone does not say which format is meant.

| Format | Where | Status |
| --- | --- | --- |
| Wire v0 | Removed scalar format (`wire.lr`, `verify.lr`, `native/session.md`) | History. Removed at `21b7b071` |
| Wire v1 | [Wire v1](../../graph/README.md), with its [execution rules](semantics.md), [suite](../../../tests/compiler/coda/graph/README.md) and [optimization plan](../../optimizations.md) | In use on `main` |
| Wire v1 profiles F0, P2, F1, Flat F3, M2 | [Extension contracts](extensions.md) | Settled. Requirements for future readers |
| Coda Wire alpha | The [pages of this directory](README.md#status) | A proposal, apart from what the extension contracts settle. It adds forms to the JSON of Wire v1 ([ADR-069](decisions.md#adr-069)) |

- The verifier, interpreter, Wasm compiler, optimizer and machine path of upstream have
  separate contracts. If a compiler does not support a module, the module can still be
  valid.
- A trap and *exhausted* are different ends of a run.
- “Accepted” in a decision describes the proposal. A form becomes part of Coda only by
  [project review](../../../.github/CONTRIBUTING.md#roles-and-review).
- Where a proposed page differs from the [extension contracts](extensions.md), the
  contracts win.
- Text that starts with `module @name`, and strings such as `coda.v1.core`, come from
  the [old chapters][old]. No tool reads them.

[old]: https://github.com/ubugeeei-prod/lyren/tree/683260f6e/coda/.x/spec
