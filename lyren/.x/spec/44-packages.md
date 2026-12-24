# Resolution and distribution

[Contents](README.md) · [Cases](../tests/packages.jsonl)

## Resolution inputs

Use the [build graph](33-build.md) to collect explicit workspace members,
roots, overrides, host tools, target sets, enabled features and source
authorities. No ambient registry, parent search or network during ordinary
builds. Each registry is an explicitly named logical origin with a pinned
immutable index snapshot. Mirrors provide identical bytes without changing
identity. A path dependency uses a declared logical root. A repository
dependency requires an immutable revision and content identity. Reject
path escapes, duplicate normalized names and a changed digest for the same
published origin, name and version.

For profile 1 a release version is a triple of nonnegative decimal integers,
no leading zeros except zero. Order numerically by major, minor, patch.
Use exact versions or half-open ranges with explicit endpoints. Admit
preview releases only by exact version, with an ASCII alphanumeric or
hyphen suffix after a separating hyphen. Compare suffixes by byte order
below the corresponding release. No implicit compatibility expansion.
Select only declared target-compatible candidates. Exclude withdrawn
versions on fresh resolution. Preserve already locked entries unless
explicitly revoked by trust policy, in which case stop with no update.

## Choice rule

A solution is the reachable closure from the requested roots. For each
active edge choose one matching release. Unify requested additive features
per (origin, name, version, role, target, [binding vector](#resolution-and-identity))
to a least fixed point. Features
only enable edges or features. Check mutually exclusive requirements after
closure. No splitting the same instance to escape a conflict. Build tools
and target libraries have separate feature sets. Require matching public
interface identities wherever values cross configurations. Reject cycles
in the final package graph and incompatible requirements. Omit unreachable
candidates. Explicit overrides constrain candidates before scoring.

A root key consists of its logical origin, declared member label, role
and target. Order these fields lexicographically by unsigned UTF-8 bytes.
Use occurrence labels local to each parent. Resolve a shared instance
once, recording every incoming edge. Visit roots in root key order.
Compare complete feasible graphs in this order.

1. Minimize the sum over (origin, name) of distinct selected versions
   minus one per present package. Count a shared version once across
   targets and build roles. Different origins never unify.
2. Maximize the direct version vector in canonical root and dependency
   label order. Then maximize the remaining edge versions in canonical
   breadth-first order, visiting each instance once. Sort sibling edges
   by unsigned UTF-8 bytes of their normalized labels, role and target.
   Compare vectors lexicographically with a proper prefix ordered first.
3. Minimize the canonical byte sequence of the complete graph on ties.
   Encode sorted records with length-prefixed UTF-8 fields and unsigned
   little-endian 64-bit counts and lengths. Sort instances by origin,
   name, numeric version, role, target and binding vector. Include active edges by label,
   resolved instance index, sorted features, content identity and edition.
   Include the ordered root list. No timestamps or host paths.

For example, a direct dependency permits 1 or 2 while a required tool
uses 1 only. Choose 1 for both. If both permit 2, choose 2. If one
requires 2 and the other 1, retain both identities and reject implicit
type exchange. A single forced root requiring an extra unrelated package
does not count as version duplication.

Use propagation, memoized conflicts and branch bounds. Never publish the
first feasible result without establishing optimality. Parallelism and
cache warmth cannot decide ties. On exhaustion report inconclusive and
preserve the old lock. On inconsistency provide a deterministic irreducible
conflict by attempting constraint deletions in canonical order and keeping
a deletion only if inconsistency is established. A budget-limited report
must not claim irreducibility.

## Lock and store

Only explicit initial resolution or update can change the lock. A targeted
update freezes unselected edges outside the updated dependency closure.
If satisfying the update needs wider changes, report the blocked edges.
A dependency-free standalone package has a unique empty external closure
and needs no registry snapshot. Record roots, manifest identities, index
snapshots, overrides, selected
graph, feature sets, tools, targets, editions and resolver revision.
Validate the locked closure before building. Never silently re-resolve.
An offline miss lists missing content identities in sorted order.

Separate acquisition from compilation. Verify the index against configured
trust roots and packages against locked identities. Reject ambiguous file
trees and undeclared build inputs. Publish complete validated trees and
locks atomically. A failed fetch cannot destroy a previous usable snapshot.
Share immutable content across projects, keeping semantic identities and
build keys separate. Lease live inputs and pin explicitly retained offline
closures. Apply [artifact eviction](34-artifacts.md) only to unpinned
reconstructible data. Never delete a source checkout, user output or lock.

## Dependency labels

In the [target build library](33-build.md), `deps` takes an ordinary
labeled product. Each active field declares one local edge. Its label
`k` selects the dependency's public interface at `env.deps.k`. Its value
is a typed dependency expression evaluated under the usual configuration
rules. A local target, a catalog field, a supplied input and a helper
result all use this rule.

```lyren
let inputs := (
  json    := catalog.formats.json,
  backend := choose_backend target,
)

let app := lib (source := "app.lyr", deps := inputs)
```

Here `env.deps.backend` is stable across target choices. The selected
provider still participates in resolution and build keys. Never infer
a label from a path suffix, package name or function body. Follow the [ordered product rules](02-language.md#labels-spread-and-assignment).
Write both sides even for `ui := ui`. Reject lists and positional
fields. In particular, `(catalog.json)` groups one expression and
`(json := catalog.json,)` declares one field.

Check duplicate labels within each product even for disabled features.
Combine the base and active feature edges into one namespace per target.
Reject simultaneous contributions to the same normalized label before
fetching either dependency, even if both name the same provider.
Different labels for the same resolved instance preserve nominal identity.
A local label alone cannot assert that independent edges share an instance.
Evaluate expressions in source order and use canonical label order for
resolution and lock serialization. Canonicalization occurs only after
checking the source product. A fixed plugin input schema requires its
declaration order. Two separately inferred dependency products may have
different types yet describe the same labeled graph.

Go to definition on `env.deps.json` opens the local field. On the right
side, `catalog.formats.json` navigates to its catalog declaration.
Renaming the catalog field updates those references while preserving the
local label. Renaming the local label updates its resolved import paths
and requires rechecking the affected lock edges.

## Typed workspace catalogs

This section and the distribution rules below target the full language.
The [bootstrap driver](../../build/packages.md) currently supports local
packages. See [configuration evaluation](33-build.md).

A catalog is an ordinary typed product of dependency specifications in
the workspace configuration. A member receives the product through the
declared workspace context. Resolve fields by declaration identity. There
is no string substitution, implicit nearest catalog or registry lookup
during name resolution. Nested products support named groups. The following fragments
use the same [dependency labels](#dependency-labels) as local targets.

```lyren
let catalog := (
  json  := github "acme/json"  "1.2.0",
  trace := github "acme/trace" "2.0.0",
)

let {public} root := workspace (catalog := catalog, members := [member "app"])
```

In the member configuration, a feature descriptor can select a dependency
and its source unit together. Here the feature belongs to the member.

```lyren
let env.workspace.catalog

let tracing := feature (
  deps    := (trace := catalog.trace,),
  sources := ["trace.lyr"],
)

let app := lib (
  source   := "app.lyr",
  deps     := (json := catalog.json,),
  features := (tracing := tracing,),
)
```

Go to definition on a field opens its declaration. References and rename
follow the symbol across members and aliases, excluding unrelated fields
and literals. Rename a binding on the right independently of its local label. Show the declared
origin and constraint on hover, with the locked version for the selected
configuration when known. Open resolved source is a separate, offline
operation. Report missing or stale evidence. Do not fetch during editing.

Expand each reference to a typed dependency before solving. The catalog
shares constraints, never forces a single version or adds an unused edge.
Track observed fields for incremental planning. Record expanded requirements
and selected instances in the lock. For publication or standalone export,
materialize requirements including inactive alternatives and their conditions
without workspace references. Do not transfer credentials or trust grants.
Reject public publication that would disclose private dependency metadata.

## Conditional dependencies

Optionality belongs to an edge condition. Every active edge is required.
Evaluate target selection from the pinned target description, including ABI,
and host tools from the host description. A provider selection must be total
and unambiguous for each supported configuration. A portable implementation
can be an explicit default for unmatched targets. Never select it after a
failed download, verification, compilation or link.

Features default off unless explicitly enabled by the request or a declared
dependency edge. Compute the additive closure in the choice rule above.
Allow positive feature guards only. A newly enabled feature cannot remove a
previous requirement. Reject conflicting providers before building. Use a
separate explicit provider parameter for exclusive choices. Runtime plugin
discovery and CPU dispatch among compiled variants are separate operations.

Check local descriptors and catalog references even when disabled. For an
inactive edge, do not query its origin, request credentials, acquire its
payload or add it to the target imports. Exclude the associated source unit
unless otherwise selected. An active unit referring to a disabled dependency
fails name resolution. An enabled dependency can still be removed from the
final image by ordinary reachability analysis.

One lock may cover multiple explicit target and feature requests. Record
each request and its active closure. Resolving the matrix may read metadata
for all requested configurations. Fetch payloads only for the selected
closure unless explicitly prefetching others. Switching targets never prunes
other locked closures. A frozen build with a missing configuration fails
without resolution. A failed update preserves all previous closures.

## Host-supplied dependencies

A plugin can require a dependency supplied by its consumer. The requirement
constrains an existing edge. It never requests another installation.
Use ordinary typed configuration values and field selection. No new keyword,
directory search, global singleton or implicit workspace lookup is involved.
The following build library names illustrate the target API.

In the plugin configuration, declare a typed input under a local name.
The range includes 3.2.0 and excludes 4.0.0.

```lyren
let env.std.build.(lib, supplied, github, range)

let ui := supplied (github "acme/ui" (range "3.2.0" "4.0.0"))

let inspector := lib (
  source := "inspector.lyr",
  deps   := (ui := ui,),
)
```

In the application configuration, bind the provider once and pass the
same handle to the plugin. The catalog holds ordinary specifications.
Only the consumer chooses which edge satisfies the input.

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

The app uses `env.deps.frontend` and the plugin uses `env.deps.ui` for
the same instance. In `provide`, the field on the left names the plugin
input. The value on the right
refers to a direct dependency of the consumer or to a supplied input
explicitly forwarded by that consumer. An alias keeps the same edge.
Two unrelated edges with equal constraints do not assert sharing.
Resolve the field against the selected plugin's published input schema.
Go to definition on the field opens the requirement, and on the argument
opens its supplying binding. Show the constraint and the locked provider
on hover. No network or plugin execution during lookup.

### Resolution and identity

1. Publish the input label, approved logical origin, package name, range,
   requested features, role, target constraints and activation condition
   as data. Validate against trusted metadata before running build code.
   Do not capture the publisher's local provider. Standalone plugin tests
   can supply an explicit fixture through their own development root.
2. Bind each active input exactly once. Reject unknown or duplicate fields,
   missing bindings, inactive providers, undeclared edges and forwarding
   cycles. Check local field names even when disabled. A disabled input
   contributes no requirement, import or fetch. A provider independently
   selected by its consumer remains active. No optional-on-error behavior.
3. Follow forwarding to the concrete edge. Require matching origin, name,
   role and target. Intersect all active ranges on that edge and union
   requested additive features there. Include these constraints in candidate
   feasibility before version scoring. Repeat until activation stabilizes.
   Reject feature conflicts and cycles. On a frozen build check the locked
   selection without changing it. On conflict report the consumer edge,
   contributing input paths and rejected constraints. Never silently add
   a second provider, search an ancestor or choose by declaration order.
4. A package instance includes its supplied bindings. For each concrete
   solution compute the binding vector in dependency order, sorting active
   inputs by normalized label bytes. Each entry contains that label and
   the resolved provider instance key, including its own binding vector.
   Use the empty vector for ordinary packages. Equal keys share one instance
   and one feature closure. Distinct vectors permit distinct plugin instances
   of one release. Only explicit provider differences can distinguish those
   contexts. Never invent a context to resolve a feature conflict.
5. Inside the plugin, `env.deps.ui` denotes the supplied instance. Types
   and dictionaries defined by that provider keep its original identity.
   Plugin-defined nominal types retain the plugin instance identity.
   Equal archive bytes, compatible signatures or matching versions alone
   cannot equate distinct instances. A shared provider denotes one module
   instance in the linked program. Share a particular runtime object by
   passing it explicitly under the ordinary ownership and borrowing rules.
   No guarantee extends across processes or separately loaded images.

For example, if the host permits 3.1.0 through 3.9.0 and the plugin
requires at least 3.2.0, a fresh solve can choose 3.5.0 over 3.1.0.
A frozen host at 3.1.0 cannot satisfy that request. Two applications
using different UI majors can share the inspector's source bytes when
its declared range admits both, while keeping separate typed instances.

Persist the input-to-provider map per configuration in the lock. Encode
vectors with a count and length-prefixed labels and provider keys using
the graph encoding above. Record references to provider indices in the
final graph. Include the vector in nominal, interface and build keys.
A change of provider invalidates affected consumers even when plugin
source is unchanged. Reuse immutable source objects under the existing
access policy. Supplying a binding grants neither credentials nor access
to private definitions. See [module identity](18-interfaces.md#loading-and-coherence)
and the [acceptance cases](../tests/packages.jsonl).

## API compatibility and release increments

This is the target publication contract. See the [acceptance cases](../tests/compatibility.jsonl)
and [finite model](../tests/compatibility.lyr). A compatibility judgment
compares two valid releases of one logical package. It covers published
obligations only. It does not decide equivalence of arbitrary programs.

### Comparison boundary

Use the authenticated release history for the origin and name. For a
stable candidate compare against all earlier stable releases in the same
major line, including withdrawn versions still usable from locks. A
checked chain of implications may discharge earlier comparisons. For a
maintenance release exclude later versions. An incomplete history yields
`unknown`. Validate identity, version uniqueness, trust and evidence
before comparing. Invalid inputs fail publication even with a major bump.

Hold the client language edition and supported checker profile fixed.
Compare each release under its own [recorded producer settings](42-inference.md#producer-owned-public-inference).
Re-elaborating both releases using the latest search rules could mask a
change in inferred effects. Missing baseline evidence yields `unknown`.
Quantify over previously supported targets, feature combinations, supplied
bindings and client-visible paths. Removing support is a break. Compare
typed exported interfaces after re-export resolution. Preserve the
equivalence classes of names for the same declaration. Use an explicit
correspondence of old and new declaration origins for this upgrade only.
It never makes two coexisting [instances](18-interfaces.md#loading-and-coherence)
interchangeable. Recheck changes to dependencies observable through the API.

### Preservation obligations

* Preserve access, public names, nominal identities, ordered public
  field labels, externally selectable implicit names,
  binder modes, universe constraints, accepted calls and legal patterns.
  A new reachable constructor breaks an old exhaustive match on a closed
  sum. A changed private representation is allowed when all observable
  obligations hold. Include public reductions used in definitional equality.
* Consistently renaming an ordinary parameter and its bound occurrences
  preserves [positional calls](02-language.md#positional-application).
  Changing a public input field used by a client breaks that client.
* Preserve [inference](42-inference.md), implicit arguments, selected
  declarations and dictionaries for previously accepted uses. A newly
  ambiguous use or changed selection is a break even if the result type is
  unchanged. Check additions against prior negative lookups. Passing a
  sample of downstream builds cannot establish universal preservation.
* Preserve ownership, borrowing, lifetimes, effects, capabilities, safety
  requirements and all previously legal caller contexts, including
  higher-order uses. An added allocation requirement breaks a pure API.
  A smaller effect row still requires a check of inferred and exact types.
* Preserve termination, permitted exits, cancellation and cleanup promises.
  Compare each published [cost bound](31-cost.md) on the old domain for
  the same target and phase. A weaker published upper bound is a break.
  An unpromised benchmark change alone has no version consequence.
* For each promised [external ABI](35-abi.md), preserve symbol, calling
  convention, layout, ownership and failure policy for existing binaries.
  An internal calling convention may change under recompilation.

For an old legal input `x` and observable outcome `y`, including state
transitions and exceptional exits, require both implications.

```text
P_old(x)              => P_new(x)
P_old(x) and Q_new(x,y) => Q_old(x,y)
```

The new implementation must separately satisfy its own contract. A false
postcondition cannot excuse divergence under a termination guarantee.
Transport dependent inputs and outcomes along checked correspondences.
A propositional equality cannot restore a lost definitional reduction.
Submit evidence for the exact outstanding goal to the [kernel](12-kernel.md).
Bind evidence to both interface digests, the comparison environment and
the rule revision. Changed inputs invalidate replay. A valid proof closes
only its named obligation. It cannot waive a missing export or ABI break.

### Verdict and publication

For every obligation produce `compatible` with checked evidence,
`breaking` with a definite rule violation or checked counterexample, or
`unknown` with the remaining goal. Missing evidence, unsupported analysis
and logical budget exhaustion are unknown. An interrupted process publishes
no result. Combine results in the order breaking, unknown, compatible,
taking the first present verdict. Retain all findings in stable order by
configuration, public path and rule. Never depend on diagnostic wording.

| Combined verdict | Minimum increment |
| --- | --- |
| compatible, no public addition | patch |
| compatible, additive public API | minor |
| breaking | major |
| unknown after checking supplied evidence | major |

New callable surface, a new public guarantee or a newly supported target
counts as an addition. A private fix restoring an existing guarantee is a
patch. A higher increment is permitted. Check each baseline against the
proposed numeric version. For example, a compatible addition since 1.2.0
already present in 1.3.0 permits 1.3.1. An unresolved comparison requires
a new major line, even though the verdict remains unknown. A new major
does not assert compatibility. The first stable release establishes its
baseline. Before 1.0 and for exact-only previews, report findings without
imposing a stable release promise. Keep the [pre-alpha policy](34-artifacts.md#evolution).

Run this gate during publication. Never expand a consumer's version range,
rewrite its lock, grant authority or fetch history during ordinary builds.
An explicit update still checks the selected graph and the consumer's
trust policy. The internal implementation stages are B (surface diff),
C (typed and ABI checks) and D (contract refinement and checked evidence).
They are not user-selectable modes. Earlier stages must leave unsupported
obligations unknown. Only D constitutes the target publication check.

## Origins, publication and private distribution

GitHub Releases is the preferred adapter. No central service or account is
required. Git, HTTPS archives, OCI and local stores use the same identity
and trust checks. A static discovery index may suggest fully qualified
origins. Its presence, order or availability cannot affect a locked build.
A direct origin can supply its own immutable candidate snapshot.

Bind an origin to an independently approved authority before initial
resolution. On GitHub pin the host, repository ID and approved owner ID.
A rename retaining those IDs preserves identity. Require explicit approval
for transfers. A recreated repository cannot inherit approval by name.
Use a deterministic source archive and manifest binding origin, version,
revision, SHA-256 digest, size and dependency metadata. For GitHub publish
the complete assets before sealing an immutable release. Verify the release
binding and the required builder or publisher evidence independently.
A mutable tag, a digest from the download site alone or a search result
cannot authorize first use. Run no package install scripts.

Pin allowed signers, workflows and verification roots outside dependency
control. Allow organization-signed manifests under an explicit policy
where hosted attestations are unavailable. Never downgrade on failure.
Use established verification implementations. For rotating signed indexes
follow [TUF](https://theupdateframework.io/specification/latest/) metadata
checks including version, expiry and root rotation. An update requires
fresh evidence. Offline builds use pinned evidence and locally known
revocations subject to policy freshness limits. Never claim knowledge of
new remote revocations offline. Reject known revocations. Review expanded
build authority, runtime effects, unsafe and foreign boundaries across
the active closure before approving an update. Unknown authority requires
explicit approval. A verified publisher does not establish code safety.

Private origins use the same graph. A private repository can distribute
directly. An organization may also designate a private signed index or
approved mirrors. Reserve private names before lookup. Never send private
queries to public discovery or try a different registry on a miss, denial
or integrity failure. A mirror must be authorized for that confidentiality
domain and serve the locked identity. No dependency may nominate a credential
helper or redirect a private request to an unapproved destination.

Only the acquisition process can request short-lived, least-privilege
credentials from host policy for the approved origin and repository.
Use separate publication authority. Never forward authorization across
origins. Validate each redirect and redact temporary signed URLs. Keep
secrets out of configuration, locks, logs, cache keys and build workers.
Treat private names, lockfiles and derived outputs as confidential too.
Revocation prevents future authorized fetches. It cannot recall local
copies. Require fresh authorization for reuse where policy demands it.

### Verification providers

Use [explicit host providers](32-toolchain.md#cryptographic-providers) for
HTTPS and certificate validation, attestations, signature and index
verification, authentication and publication. For example, GitHub CLI
can verify GitHub attestations and Cosign can verify Sigstore bundles.
Neither is a mandatory compiler dependency. Select an approved provider
by host policy, including its identity, version and invocation contract.
Never resolve an executable from a package, untrusted project directory
or ambient search path. Pass structured arguments without a shell.

Require successful verification against the exact artifact, origin,
revision, authorized identity, issuer and required workflow under the
pinned policy. Check each claim with the appropriate provider. A digest
match alone is insufficient. Reject malformed or partial evidence,
unavailable required providers, unsupported policy checks and unsuccessful
exits. Preserve the previous lock and complete store generation on failure.
Separate read, verification and signing authority. Do not pass signing
credentials into the compiler, dependencies or ordinary build actions.

After successful verification retain evidence and its decision in a
host-protected store outside workspace control. Bind the decision to the
verified immutable content, origin and version, provider identity, trust
roots, policy revision, freshness limit and revocation state. Ordinary
builds, tests, checking and formatting require no external verification
tools when all required decisions remain valid. Validate the local binding
and content before reuse. A writable workspace receipt is never authority.
On a miss, mismatch, expiry or revocation stop. Only an explicit package
operation can refresh evidence. Offline verification requires the necessary
trusted roots, bundles and provider locally. Never silently fetch or accept
unverified content.

## Physical sharing

Within one authorized storage domain, intern verified file bytes by digest
across versions and projects. Store paths and modes in immutable tree
manifests. Read trees directly through the compiler's input view. Avoid
per-project checkouts, full Git histories and retaining both compressed
and expanded copies by default. Keep verification evidence. If a writable
view is necessary, use copy-on-write or a private copy, never a writable
hard link into the store.

Partition private sources, indexes, build outputs and cache-hit visibility
by access domain. A digest grants no read permission. Reuse artifacts only
with matching semantic build keys. Apply [storage pressure](34-artifacts.md#storage-pressure)
to workspace artifacts. Charge shared objects once per physical store and
report logical, unique and reclaimable bytes separately. Deleting one
workspace reference must preserve other roots, leases and offline pins.
