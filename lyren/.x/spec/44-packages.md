# Resolution and distribution

[Contents](README.md) · [Cases](../tests/packages.jsonl)

## Resolution inputs

The [build graph](33-build.md) collects explicit workspace members, roots, overrides, host tools, target sets, enabled features and source authorities (no ambient registry, parent search or network during ordinary builds). Registries are named logical origins with pinned immutable index snapshots; mirrors serve identical bytes without changing identity. Path dependencies use declared logical roots; repository dependencies require immutable revisions and content identities. Reject path escapes, duplicate normalized names and changed digests for the same `(origin, name, version)`.

Profile 1 release versions are `(major, minor, patch)` nonnegative decimal triples without leading zeros (except `0`), ordered numerically, constrained by exact versions or explicit half-open ranges. Preview releases (`-<ASCII alnum/hyphen>`) match only by exact version, ordered by byte suffix below the release. No implicit compatibility expansion. Select only target-compatible candidates; exclude withdrawn versions on fresh solves; preserve locked entries unless revoked by trust policy (in which case stop without updating).

## Choice rule

A solution is the reachable closure from requested roots choosing one matching release per active edge. Unify additive features per `(origin, name, version, role, target, [binding vector](#resolution-and-identity))` to least fixed point (features only enable edges/features; check mutual exclusions after closure; never split an instance to escape conflicts). Build tools and target libraries have separate feature sets; require matching public interface identities where values cross configs. Reject final package-graph cycles and incompatible requirements; omit unreachable candidates; apply overrides before scoring.

Root keys `(logical origin, member label, role, target)` order lexicographically by unsigned UTF-8 bytes; visit roots in key order, resolving each shared instance once with local parent occurrence labels. Compare feasible graphs lexicographically by:

1. **Minimize version duplication**: minimize sum over `(origin, name)` of `(distinct selected versions - 1)` (shared versions count once across targets/roles; distinct origins never unify; e.g., if a direct dep allows 1 or 2 and a tool requires 1, pick 1 for both; if both allow 2, pick 2; if disjoint, retain both and reject implicit type exchange; a forced extra unrelated package does not count as duplication).
2. **Maximize versions**: maximize direct versions in canonical root/label order, then remaining edge versions in canonical BFS order (each instance visited once; sibling edges sorted by unsigned UTF-8 `(normalized label, role, target)`; proper prefixes sort first).
3. **Minimize canonical bytes**: tie-break by canonical graph encoding (sorted instances by `(origin, name, numeric version, role, target, binding vector)`, active edges, sorted features, content identity, edition, ordered roots; length-prefixed UTF-8 + little-endian `u64` counts; no timestamps or host paths).

[`env.std.pkg.choice`](../../std/pkg/README.md) finds the graph of these rules over an index in memory, for packages that the caller gives in canonical order. It is the reference for the rows of [packages.jsonl](../tests/packages.jsonl) about versions, ranges and budgets.

Use propagation, memoized conflicts and branch bounds; never publish the first feasible graph without proving optimality (parallelism/cache warmth cannot break ties). Exhaustion reports inconclusive and preserves the old lock. Inconsistency computes a deterministic irreducible conflict by canonical deletion trials (budget-limited reports cannot claim irreducibility).

## Lock and store

Only explicit initial resolution or update mutates locks; targeted updates freeze edges outside the updated closure and report blocked edges if wider changes are needed. Dependency-free packages have an empty external closure needing no snapshot. Locks record roots, manifests, index snapshots, overrides, selected graph, features, tools, targets, editions and resolver revision; validate before building without silent re-resolution (offline misses list missing content IDs sorted).

Separate acquisition from compilation: verify indexes against trust roots and packages against locked identities; reject ambiguous trees and undeclared inputs; publish trees/locks atomically (failed fetches preserve prior snapshots). Share immutable content across projects keeping semantic identities and build keys distinct; lease live inputs and pin offline closures; apply [eviction](34-artifacts.md) only to unpinned reconstructible data (never delete checkouts, user outputs or locks).

## Dependency labels

In the [build library](33-build.md), `deps` takes a labeled product whose active field `k` exposes `env.deps.k`:

```lyren
let env.std.build.(lib, target)
let env.workspace.catalog

let inputs := (
  json    := catalog.formats.json,
  backend := choose_backend target,
)

let app := lib (source := "app.lyr", deps := inputs)
```

`env.deps.backend` stays stable across targets while the selected provider still enters resolution and build keys. Never infer labels from paths, package names or bodies; follow [ordered product rules](02-language.md#labels-spread-and-assignment) (`ui := ui` explicit; reject lists/positional fields; `(catalog.json)` groups an expression while `(json := catalog.json,)` declares a field).

Check duplicate labels within each product even under disabled features; merge base and active feature edges into one namespace per target, rejecting colliding normalized labels before fetching even for the same provider. Distinct labels to the same instance preserve nominal identity (local labels alone never assert sharing). Evaluate in source order; canonicalize by label order for resolution and locks afterward (fixed plugin input schemas keep declaration order). Editor navigation: go-to-definition on `env.deps.json` opens the local field, on `catalog.formats.json` opens the catalog declaration; renaming catalog fields preserves local labels, while renaming local labels updates imports and affected lock edges.

## Typed workspace catalogs and conditional dependencies

(Target full-language rules; the [bootstrap driver](../../build/packages.md) currently supports local packages; see [configuration evaluation](33-build.md).)

A workspace catalog is an ordinary typed product (nested products for groups) passed via workspace context and resolved by declaration identity (no string substitution, implicit nearest catalog or registry lookup):

```lyren
let env.std.build.(github, member, workspace)

let catalog := (
  json  := github "acme/json"  "1.2.0",
  trace := github "acme/trace" "2.0.0",
)

let {pub} root := workspace (catalog := catalog, members := [member "app"])
```

Members select catalog entries and feature descriptors (`deps` + `sources`) together:

```lyren
let env.std.build.(lib)
let env.workspace.catalog

let tracing := feature (deps := (trace := catalog.trace,), sources := ["trace.lyr"])

let app     := lib (
  source   := "app.lyr",
  deps     := (json := catalog.json,),
  features := (tracing := tracing,),
)
```

Editor hover shows declared origin, constraint and locked version; opening resolved source is an explicit offline action (no fetching during editing). Expand catalog references before solving (catalogs share constraints without forcing single versions or unused edges; track observed fields incrementally; materialize inactive alternatives without workspace references on publication, never leaking credentials or private metadata).

**Conditional dependencies.** Optionality lives on edge conditions; active edges are mandatory. Target/host tool selection must be total and unambiguous (explicit portable fallbacks apply only to unmatched targets, never after fetch/verify/build/link errors). Features default off, combine additively with positive guards only (exclusive choices use explicit provider parameters; [runtime plugins](36-freestanding.md#dynamic-linking-and-plugins) and CPU dispatch are separate). Check disabled descriptors/catalog refs locally without querying origins, requesting credentials, fetching or adding imports/units (referencing a disabled dep fails name resolution; enabled unused deps may still be dead-stripped). One lock may store multiple target/feature closures (fetch only the active closure unless prefetching; switching targets keeps other closures; frozen missing configs fail; failed updates preserve prior closures).

## GitHub package paths and commit pins

**Proposal for the full build library.** The [current driver](../../build/packages.md#packages-from-git)
has neither releases nor versions. Its `git` takes a repository, a path and a commit, with
the rules for both below, and the commit alone says what the package is. A repository can publish several packages,
each with its own release history. A consumer can also pin the Git commit
that a particular release must come from.

```lyren
let env.std.build.(github)

let catalog := (
  json := github "acme/libs" "1.2.0" (
    path   := "packages/json",
    commit := "0123456789abcdef0123456789abcdef01234567",
  ),
  yaml := github "acme/libs" "2.0.0" (path := "packages/yaml",),
)
```

`github` requires both a repository and a version requirement. It returns
a function that takes one [record](07-defaults.md#expected-record-type)
with optional fields `path` and `commit`, in that order. When a dependency
is that function, the build library applies the default record. This keeps
`github "acme/libs" "1.2.0"` for the root without a pin. To pin the root,
pass only `(commit := "0123456789abcdef0123456789abcdef01234567",)` after
the version.

### Package root

`path` defaults to `.`, the repository root. Otherwise use a relative path
of nonempty components separated by `/`. Reject absolute paths, backslashes,
`.` and `..` components and symlink aliases. Require a package at exactly
that path in the verified release. Never search parents or fall back to
the root. A sibling enters the graph only through a declared dependency.

Scope the logical origin by the package path within the approved repository.
This keeps the [choice rule](#choice-rule) and compatibility history separate
even for two packages with the same name. Updating `json` alone leaves an
unrelated `yaml` locked. Changing a local label preserves the selected package.
Two paths at one revision may [share bytes](#physical-sharing) while their
nominal types remain distinct.

### Commit check

`commit` adds a constraint to the version requirement. Use the full
hexadecimal Git commit ID in the repository's object format. Reject
abbreviations, branch names and tags. Before scoring candidates, require
both a matching version and the same commit ID in the
[verified manifest](#origins-publication-and-private-distribution) for
that path and version. An absent or different revision fails the pin,
even for identical source trees. Never fetch the pinned commit as a
substitute for a mismatched release. The archive still needs its own
SHA-256 check.

Record the path, version, verified revision and content digest in the lock
even without a consumer pin. Adding a matching pin keeps the same package
identity. A frozen build checks the path, version and any pin against the
locked evidence offline. A mismatch stops the operation and preserves the
previous lock and store. See the
[selection cases](../tests/packages/github/selection.lyr).

## Host-supplied dependencies

Plugins require consumer-supplied dependencies as ordinary typed configuration inputs constraining an existing edge (no new keyword, directory search, singleton or implicit lookup):

```lyren
let env.std.build.(lib, supplied, github, range)

let ui        := supplied (github "acme/ui" (range "3.2.0" "4.0.0"))

let inspector := lib (source := "inspector.lyr", deps := (ui := ui,))
```

```lyren
let env.std.build.(lib, provide)
let env.workspace.catalog

let frontend  := catalog.ui

let inspector := provide catalog.inspector (ui := frontend,)

let app := lib (
  source := "app.lyr",
  deps   := (frontend := frontend, inspector := inspector),
)
```

The app uses `env.deps.frontend` and the plugin uses `env.deps.ui` for one shared instance. In `provide`, left fields match the plugin's published input schema and right values reference a consumer direct dep or explicitly forwarded supplied input (aliases preserve the edge; equal constraints on unrelated edges never assert sharing). Go-to-definition opens requirement/binding offline.

### Resolution and identity

1. Publish input label, origin, package name, range, requested features, role, target constraints and activation condition as data validated before running build code (never capture publisher's local provider; standalone plugin tests supply fixtures via dev roots).
2. Bind each active input once (reject unknown/duplicate/missing bindings, inactive providers, undeclared edges and forwarding cycles; check local names even when disabled; disabled inputs add no requirement/import/fetch).
3. Follow forwarding to the concrete edge (matching origin, name, role, target), intersecting active ranges and unioning additive features before candidate scoring until stabilization (reject conflicts/cycles; frozen builds check without mutating; conflict reports list consumer edge, input paths and rejected constraints; never add a second provider or search ancestors).
4. Compute each concrete instance's *binding vector* in dependency order (active inputs sorted by normalized label bytes -> `(label, provider instance key including its own binding vector)`; empty vector for ordinary packages). Equal keys share one instance and feature closure; distinct vectors allow distinct plugin instances of one release (never invent contexts to escape feature conflicts).
5. Inside the plugin, `env.deps.ui` refers to the supplied provider (keeping provider type/dictionary identity, while plugin nominal types keep plugin instance identity; equal bytes/signatures/versions never equate distinct instances). Shared providers share one linked module instance (runtime object sharing remains explicit; no cross-process/image guarantee).

For example, a host allowing `3.1.0..3.9.0` with a plugin requiring `>= 3.2.0` can solve `3.5.0` fresh (failing frozen at `3.1.0`); two apps on different UI majors share `inspector` source bytes with separate typed instances. Persist binding vectors in locks (count + length-prefixed labels/keys) and include them in nominal, interface and build keys (provider changes invalidate affected consumers; supplying a binding grants no credentials or private access). See [module identity](18-interfaces.md#loading-and-coherence) and [packages.jsonl](../tests/packages.jsonl).

## API compatibility and release increments

Target publication contract ([compatibility.jsonl](../tests/compatibility.jsonl), [finite model](../tests/compatibility.lyr)) comparing two valid releases of one package on published obligations.

**Comparison boundary.** Using authenticated history, compare stable candidates against all earlier stable releases in the same major line (including withdrawn releases still usable from locks; checked implication chains may discharge earlier pairs; maintenance releases exclude later versions; incomplete history -> `unknown`). Hold client edition/checker profile fixed; elaborate each release under its own [recorded producer settings](42-inference.md#producer-owned-public-inference) (missing baseline -> `unknown`). Quantify over all previously supported targets, feature combinations, supplied bindings and client paths (dropping support breaks). Compare exported interfaces after re-export resolution, preserving name equivalence classes via an upgrade-only origin correspondence (never equating coexisting [instances](18-interfaces.md#loading-and-coherence)), and recheck API-observable dependency changes.

### Preservation obligations

- Preserve access, public names, nominal identities, ordered public field labels, selectable implicit names, binder modes, universe constraints, accepted calls, legal patterns (adding a reachable constructor breaks exhaustive matches on closed sums), and public definitional reductions (private representation changes are fine if observable obligations hold).
- Consistent ordinary parameter renaming preserves [positional calls](02-language.md#positional-application); changing client-used public input fields breaks.
- Preserve [inference](42-inference.md), implicit args, resolved declarations and dictionaries for previously accepted uses (new ambiguity or changed selection breaks even with identical result types; check additions against prior negative lookups; downstream samples never prove universal preservation).
- Preserve ownership, borrowing, lifetimes, effects, capabilities, safety and higher-order contexts (adding `alloc` breaks pure APIs; smaller effect rows still need inferred/exact type checks).
- Preserve termination, exits, cancellation, cleanup and published [cost bounds](31-cost.md) on the old domain (weaker upper bounds break; unpromised benchmark shifts do not).
- Preserve promised [external ABIs](35-abi.md) (symbol, convention, layout, ownership, failure policy); internal conventions may change under recompilation.

For old legal input `x` and observable outcome `y` (including state transitions and exits), require:
`P_old(x) => P_new(x)` and `P_old(x) and Q_new(x, y) => Q_old(x, y)` (the new implementation separately satisfies its own contract; false postconditions never excuse divergence under termination guarantees; propositional equality cannot restore lost definitional reductions). Submit exact proof goals to the [kernel](12-kernel.md) bound to interface digests, comparison environment and rule revision (valid proofs close only their named obligation, never waiving missing exports or ABI breaks).

**Verdict and publication.** Each obligation yields `compatible` (with evidence), `breaking` (rule violation or counterexample), or `unknown` (missing evidence, unsupported analysis or budget exhaustion; interrupted runs publish nothing). Combine in priority `breaking > unknown > compatible`, retaining all findings ordered by `(config, public path, rule)`:

| Combined verdict | Minimum increment |
| --- | --- |
| `compatible`, no public addition | patch |
| `compatible`, additive public API (new callable, guarantee or target) | minor |
| `breaking` | major |
| `unknown` after checking supplied evidence | major |

Private fixes restoring existing guarantees are patches; higher bumps are allowed (e.g., an addition since `1.2.0` already in `1.3.0` permits `1.3.1`). Unresolved checks require a new major (remaining `unknown`; new majors assert no compatibility). First stable release sets the baseline; `< 1.0` and exact previews report without enforcing stable promises ([pre-alpha policy](34-artifacts.md#evolution)). Run only at publication (never widening ranges, rewriting locks or fetching history during builds). Internal stages B (surface diff), C (typed/ABI) and D (contract refinement + proofs; the target check) are not user-selectable modes.

## Origins, publication and private distribution

GitHub Releases is preferred (no central registry required); Git, HTTPS archives, OCI and local stores use identical identity/trust checks. Static discovery indexes may suggest origins without affecting locked builds.

Bind origins to approved authorities before initial solve (GitHub: pin host, repo ID, owner ID; renames keeping IDs persist; transfers need approval; recreated repos do not inherit approval). Publish deterministic source archives and manifests binding `(origin, version, revision, SHA-256, size, deps)` before sealing immutable releases; independently verify attestations or org-signed manifests (mutable tags, host digests alone and search results never authorize first use; no install scripts). Pin signers, workflows and trust roots outside dependency control without downgrade on failure; follow [TUF](https://theupdateframework.io/specification/latest/) for rotating indexes. Offline builds use pinned evidence and local revocations within freshness limits (reject known revocations; never claim remote revocation knowledge offline). Review expanded build authority, runtime effects, `unsafe` and foreign boundaries before approving updates (verified publisher != safe code).

Private origins share the same graph: reserve private names before lookup; never query public discovery or fall back across registries on miss/denial/failure; authorize mirrors per confidentiality domain; block dependencies from nominating credential helpers or redirecting private requests. Only acquisition requests short-lived least-privilege credentials (separate publication authority, no cross-origin forwarding, validate redirects, redact signed URLs, keep secrets out of configs/locks/logs/caches/workers; treat private names, locks and outputs as confidential; revocation blocks future fetches and requires fresh auth where policy demands).

### Verification providers

Use [explicit host providers](32-toolchain.md#cryptographic-providers) (e.g., GitHub CLI for attestations, Cosign for Sigstore; neither mandatory in the compiler) selected by host policy with pinned identity, version and invocation contract (never resolved from packages, untrusted directories or ambient `PATH`; invoke with structured args, no shell). Verify exact artifact, origin, revision, identity, issuer and workflow (digest match alone is insufficient; reject malformed/partial evidence, missing providers or failed exits while preserving prior lock/store; separate read, verification and signing authority; keep signing keys out of compiler/builds).

Store verification decisions in a host-protected store outside workspace control, bound to immutable content, origin/version, provider ID, trust roots, policy revision, freshness and revocation state. Ordinary builds/tests/checks/formatting need no external tools while cached decisions remain valid (validate binding/content before reuse; writable workspace receipts are never authority; stop on miss/mismatch/expiry/revocation; only explicit package ops refresh; offline verification needs local roots/bundles/provider).

## Physical sharing

For build results across projects and Git worktrees, see the
[user cache settings](34-artifacts.md#a-shared-build-cache-for-one-user).

Within one authorized storage domain, content-intern verified file bytes by digest across versions/projects with immutable tree manifests read directly by the compiler (avoiding per-project checkouts, full Git histories and keeping both compressed and expanded copies; writable views use copy-on-write or private copies, never writable hard links). Partition private sources, indexes, build outputs and cache-hit visibility by access domain (digests grant no read rights; reuse only on matching semantic build keys). Apply [storage pressure](34-artifacts.md#storage-pressure) to workspace artifacts, counting shared objects once per store, reporting logical/unique/reclaimable bytes separately, and preserving other roots/leases/pins when deleting one workspace reference.
