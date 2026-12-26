# Coda specification

[Stage contracts](contracts.md) · [Rule index](index.json) ·
[Scenarios](../tests/README.md)

Coda is the program form between a checked source language and a machine. It exists in
main as the JSON format [Wire v1][graph]. These pages describe what it needs for all of
Lyren.

## Status

| Part | Status |
| --- | --- |
| [Execution](semantics.md) | The Wire v1 rules. Its owned memory rules are for a later version |
| [Extension contracts](extensions.md): F0, P2, F1, Flat F3, M2 | Settled. Requirements for future readers ([#3092][i3092], [#3093][i3093]) |
| Everything else that the other pages propose | Proposed. It awaits review and is not approved |

The settled profiles do not include F2 owned memory, pointer niches or SIMD. A proposed
page may cover a settled profile too. Where it differs from the extension contracts, the
contracts win, and the rest of the page stays a proposal. A settled status does not say
that a tool implements the profile.

## Pages

Start with the [overview](overview.md). Then read what your work needs.

| Page | Answers |
| --- | --- |
| [Extension contracts](extensions.md) | What do F0, P2, F1, Flat F3 and M2 require? |
| [Overview](overview.md) | What is Coda for? What does Lyren need, and in which order? |
| [Instructions](instructions.md) | What does each form do, and when is it refused? |
| [Types](types.md) | What can a module contain? How is data laid out? Which limits hold? |
| [Memory](memory.md) | Who may access which bytes? What do threads, devices and the stack need? |
| [F2 verification](ownership.md) | Which obligations survive a rewrite of state edges? |
| [Host](host.md) | How does a program get start data, files, C functions and threads? |
| [Vectors](vectors.md) | How do vectors and tests for processor features work? |
| [Verification](verification.md) | What is a run? What do the verifier and a pass have to show? |
| [Machine code](machine.md), [ABI and object files](machine-2.md) | How does a module become a native program? |
| [Wasm](wasm.md) | How does it become a Wasm module? |
| [Optimization](optimization.md) | What does the proposal add to the plan of main? |
| [Decisions](decisions.md) | Why is it so? |
| [Later](later.md) | What about components, boards, caches and the rest? |
| [Execution](semantics.md) | The Wire v1 execution rules and pass obligations |

Each fact has one place. A table row is the rule, and text beside it explains only what
a table cannot. The column **In** separates what main has from what is proposed. Open
points stand at the end of each page.

Until December 2026 this directory had 43 chapters with about 480,000 words. The
[last revision with them][old] has the examples, the long reasons and the full
design of the features that Lyren does not use.

[graph]: ../../graph/README.md
[i3092]: https://github.com/ubugeeei-prod/lyren/issues/3092
[i3093]: https://github.com/ubugeeei-prod/lyren/issues/3093
[old]: https://github.com/ubugeeei-prod/lyren/tree/683260f6e/coda/.x/spec
