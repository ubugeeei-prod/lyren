# Modules, layout and access

[17 · Modules and library contracts](17-library.md) · [Contents](README.md) · [19 · Library profile 1](19-services.md)

## Loading and coherence

The pinned package target lists source roots and a single root module.
A root source maps to env.package. Map other declared relative paths
`a/b.lr` to `env.package.a.b`. Directories form namespaces. A file can
also own its child namespace. Use [identifier normalization](03-syntax.md)
per component. Reject duplicate normalized names, collisions of fields
with child modules, path escapes, symlink aliases and names differing
only in portable case folding. Never search an undeclared sibling on disk.
Relative parent lookup stops at the package. Never derive package
identity from checkout location.

Reject package dependency cycles, macro import cycles and eager
initialization cycles. Within one package collect a module SCC's explicit
crossing signatures before checking bodies. Require a signature on each
cyclic edge. Check recursive groups together. Reject eager back edges even
through default arguments. Initialize permitted dependencies once before
clients, using normalized path order for independent ready modules.
No hidden effectful top-level initialization.

A module exports its selected product. Only its explicit api projection
crosses a package boundary. Bind local names with := in grouped imports.
An alias and a re-export preserve the defining package instance, module
path and declaration identity. The instance includes logical origin and
locked version. Distinct simultaneous versions never unify automatically.
Track content separately. Private definitions may reduce only inside
their transparency boundary. Export a sealed operation by signature
and checked laws. Never unfold its private implementation for client
conversion, even when inlined for execution. Reject escaping private names
without a public abstract identity. Privileged construction is an
explicitly selected operation of the defining module, never a magic name.

A dictionary key contains the protocol origin, nominal head and checked
parameters. Resolve an explicit argument first, then a unique lexical
candidate, then the canonical defining-origin dictionary. A tie within
the selected tier fails. No priority from file order or import order.
Only the nominal owner may register a canonical implementation. For
structural or built-in heads the protocol owner controls it. Require
disjoint heads at registration, rejecting unresolved potential overlap.
Diamond imports deduplicate identical evidence. An alternative for a
foreign type is an explicit ordinary value. Record chosen and absent
candidates in query dependencies. Default construction follows the
[stronger origin restriction](07-defaults.md).

## Interface contracts

Use typed products in the defining module's interface metadata. These
records describe exported declarations by resolved identity. They cannot
amend an imported declaration. The following values illustrate the fields
of one entry. Names on the right denote checked library values.

```lr
let stream_contract := (
  subject := stream,
  moves := ["buffer"],
)

let header_contract := (
  subject := header,
  layout := c_layout,
  fields := (tag := 0, count := 4),
  alignment := 4,
  size := 8,
)
```

Supply these values through the package target's contracts input. Resolve
the subject and NFC field paths relative to the defining module during
interface checking, before checking clients. Only declaration references
and constant metadata are allowed. No runtime construction or reflection.
Reject stale paths, duplicate entries, unavailable fields and concealed
layout changes. A moves list grants exactly the [validated projections](26-destruction.md).
Omission grants none for custom destruction. Emit the checked contract in
the module signature. Configuration evaluation may select the metadata
source but cannot depend on compiling the consumer first.

Ordinary recursive sums use [unique handles](25-placement.md). A placement
provider selects storage, never an incompatible field representation.
For a distinct internal representation choose a nominal wrapper with
an explicit checked conversion. Pool indices carry pool identity,
generation and bounds, with no reuse of a live generation. Inline layouts
require an acyclic sized expansion. Reject remaining infinite layout
cycles. Rc and arc are explicit ownership changes. Never infer either
from the allocator or copy a tree to meet a representation request.

## Raw access model

Use a tree of loans over allocation identities and projected ranges.
Each reborrow derives a child with at most its parent's rights. Shared
children freeze overlapping writes outside declared interior mutable
cells. An active exclusive child suspends all conflicting ancestor and
sibling accesses until release. Reservations follow the [loan rules](26-destruction.md).
Check every dereference against its live origin and all overlapping
loans. A raw copy shares its origin and grants no new exclusivity.
Ending a child restores only still-valid parent rights. Explicitly
ending a loan invalidates its descendants. A raw access through a
suspended parent is invalid while the conflict persists. No operation
revives a dead origin. Interior mutation still requires synchronization
or a valid single-thread contract. Concurrent conflicting ordinary
access without happens-before is invalid. Optimizers may assume
disjointness only over the proven ranges and active lifetimes. Export
no blanket no-alias fact for an entire function from a temporary loan.
See [address authority](23-provenance.md) for unchecked access obligations.
