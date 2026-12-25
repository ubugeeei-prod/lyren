# Coda stage contracts

[Contents](README.md) · [Scenarios](../tests/README.md)

Choose the reader first. The number 1 alone does not say which format is meant.

| Format | Where | Status |
| --- | --- | --- |
| Wire v0 | The [reader](../../wire.lr), [verifier](../../verify.lr) and [native tools](../../native/) of this branch, with its [execution rules](semantics.md) and [sessions](../../native/session.md) | History. Upstream removed it at `21b7b071` |
| Wire v1 | [Upstream][graph], with its [execution rules][exec], [suite][suite] and [optimization plan][plan] | In use. This branch does not ship its tools |
| Coda Wire alpha | The [pages of this directory](README.md) | A proposal. It adds forms to the JSON of Wire v1 ([ADR-069](decisions.md#adr-069)) |

- The verifier, interpreter, Wasm compiler, optimizer and machine path of upstream have
  separate contracts. If a compiler does not support a module, the module can still be
  valid.
- A trap and *exhausted* are different ends of a run.
- “Accepted” in a decision describes the proposal. A form becomes part of Coda only by
  [project review](../../../.github/CONTRIBUTING.md#roles-and-review).
- Text that starts with `module @name`, and strings such as `coda.v1.core`, come from
  the [old chapters][old]. No tool reads them.

[graph]: https://github.com/ubugeeei-prod/lyren/blob/1a84ed0f6/coda/graph/README.md
[exec]: https://github.com/ubugeeei-prod/lyren/blob/1a84ed0f6/coda/.x/spec/semantics.md
[plan]: https://github.com/ubugeeei-prod/lyren/blob/1a84ed0f6/coda/optimizations.md
[suite]: https://github.com/ubugeeei-prod/lyren/blob/1a84ed0f6/tests/compiler/coda/graph/README.md
[old]: https://github.com/ubugeeei-prod/lyren/tree/683260f6e/coda/.x/spec
