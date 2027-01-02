# Development artifacts and incremental reuse

[33 · Self-hosted builds](33-build.md) · [Contents](README.md) · [35 · External boundaries, profile 1](35-abi.md)

## Container 1.0

Use this format for new development exchange artifacts only. Existing
seed images, solver commands, IR wire formats and executable formats
keep their own readers. All integers are unsigned little endian.
The header is exactly 48 bytes in the following order.

| Bytes | Field |
| --- | --- |
| 0..4 | ASCII LYRA |
| 4..6 | major 1 |
| 6..8 | minor 0 |
| 8..40 | SHA-256 of canonical target descriptor |
| 40..44 | section count, 1 through 4096 |
| 44..48 | zero reserved word |

The target descriptor is the UTF-8 sequence of target triple, ABI profile,
endianness, decimal pointer width and comma-separated sorted enabled
feature names, each terminated by LF, including the last field. Use
canonical ASCII target names without whitespace or embedded commas.
A target mismatch is a miss.

Exactly count entries of 64 bytes follow. In order each contains u32
kind, u32 flags, u64 offset, u64 stored length, u64 expanded length
and a 32-byte SHA-256 digest of the stored bytes. Kind 1 is the required
checked interface, 2 transparent definitions, 3 evidence, 4 IR, 5 code,
6 spans and 7 dependency observations. Bit 0 means required. All other
bits are zero. Require kind 1 with flags 1 and nonempty contents.
Kinds strictly increase. Payloads follow in index order with no gaps,
overlap or trailing data. No compression in 1.0. Both lengths agree.
Cap a section at 256 MiB and the whole file at 1 GiB. Check all arithmetic
and lengths before allocating or slicing.

Reject another major, reserved bits or an unknown required kind. Accept
a higher minor only for additive optional kinds with unchanged framing.
Check bounds even for skipped kinds. Verify the digest of each consumed
section before decoding it. A missing, invalid or unsupported demanded
payload cannot satisfy a query. Section codecs carry independent pinned
versions. Untrusted hashes never certify a type, proof or executable.
Require independent checking or a trusted local producer. No remote
native cache trust by default. Keep the container out of executables.

## Query identity

Keep [producer inference inputs](42-inference.md#producer-owned-public-inference)
with the exported scheme. Import queries observe the checked interface.
A consumer's search override applies to its own goals. It cannot re-key
the producer's proof search or change the imported scheme.

Use tagged length-delimited encodings with ordered fields. A key includes
query kind and schema, relevant compiler semantics, pinned edition,
logical origin, target inputs read, options and ordered input observations.
Normalize paths relative to logical roots. Include resolution failures,
selected dictionaries, rule budgets and grammar identities where read.
An empty recorded input list and an unavailable trace differ. Never use
wall clock, worker order or checkout path as semantic identity.

For [source selection](33-build.md#source-selection), record the effective
reader and the configuration observations that selected it, including
nearer absent declarations and the stopping boundary. Creating, removing
or saving a nearer configuration must invalidate that lookup even with
unchanged source bytes. If selection and other observed results are
unchanged, downstream work can still be reused. A file override need
not depend on configurations that selection never read.

Recheck observed inputs in order, replace obsolete branch edges and prune
unchanged outputs. Separate signature, evidence, body, summary, object
and source-map keys. A changed proof rechecks its evidence. Invalidate
a client only if it observed a changed result, including conversion or
an imported inline body. LTO decisions use stable symbol order and
logical work and growth budgets. A time limit may abort, never silently
select a different optimization. Recheck revisions at publication.

### Objects of libraries

A product that calls C links the [objects of its libraries](35-abi.md#objects-of-a-package).
Put the SHA-256 digest of each one into its key, in the order of the link, before the
inputs of the unlinked product. So other contents and another order are another key, and a
restored object finds the product linked with it. Keep the unlinked product under a key
without these digests, so that a new object does not compile again. Check on every build,
also on a reuse, that the libraries of the target still provide what the product calls.

A product without a reachable C import, or with those of
[frameworks](35-abi.md#macos-frameworks) and [libraries of macOS](35-abi.md#macos-libraries)
alone, has the key and the bytes that it has without the field `objects`, on every target.
Do not read an object for it and do not run the target that writes one. The [driver](../../build/objects.md#when-a-program-is-linked-again)
says what else is outside of the key, such as the linker of the system.

## A shared build cache for one user

The [current driver](../../build/shared_cache.md#set-a-directory-once) lets
a user choose a directory once for builds in separate workspaces, independent
checkouts and linked Git worktrees. Keep sharing off until the user opts in.

```sh
lyr cache set --user read-write "$HOME/.cache/lyren/build"
lyr cache show --user
lyr build //app:run
```

Run the first command once. In another checkout, only the last command
is needed. With an empty store and identical inputs the first workspace
builds the program and the second restores it. A repeat in the second
workspace reuses its local product.

The preference selects a store for the same results as the directory
flags, including B0 binaries and suites, [Coda modules, separate objects
and eligible S0 reports](../../build/shared_results.md). Native executables,
library products and configuration rows stay local.

### User preference

Store one mode and absolute directory as private data under
`$XDG_CONFIG_HOME/lyren` (default `$HOME/.config/lyren`). The driver reads
the preference outside project evaluation. These commands work without
a workspace and never evaluate project code.

- `lyr cache set --user MODE DIR` accepts `read-only` or `read-write`.
  Require a trusted directory outside the checkout. A writer may create
  a private directory. A reader never creates it. Reject relative paths
  and URLs. Validate before replacing the previous preference atomically.
- `lyr cache show --user` reports the saved mode and directory or `off`.
- `lyr cache unset --user` forgets the preference without deleting entries
  or changing any workspace.

For each invocation choose exactly one policy, in this order.

1. An explicit `--shared-cache`, `--write-shared-cache` or
   `--batch-shared-cache` replaces the whole preference for this command.
   The flag `--no-shared-cache` selects local reuse only. Reject
   conflicting flags. Never fall through to another store on a miss.
2. Otherwise use the saved directory. Read-only access permits restoration
   into the workspace. Only read-write access can publish freshly computed
   results. Local hits never populate the store.
3. Without a preference use local reuse alone. If the saved setting is
   malformed or the directory is unavailable or no longer trusted, warn
   and continue locally. Never enable network access from a preference.

A workspace, dependency or Git configuration cannot grant access, choose
a directory or elevate a reader to a writer. The
[first boot](33-build.md#bootstrap-exit-criteria) ignores user settings.
Keep private results and even hit visibility within their
[access domain](44-packages.md#physical-sharing). Sharing a user account
alone grants no access across domains.

### Reuse across workspaces

Check the workspace lock and inputs as usual. Try local reuse first. On
a miss, look up the [action key](#query-identity) in the selected store.
Neither the store path nor the checkout directory, branch, worktree ID or
ambient Git HEAD identifies the action. A declared revision or an observed
source edit still counts. Two applications with different lockfiles can
reuse a dependency's build when its resolved instance, observed dependencies,
toolchain, target, features and other action inputs agree. A different
[package path](44-packages.md#github-package-paths-and-commit-pins) or
provider can change the instance even with identical source bytes.

Validate a hit before installing a private copy or copy-on-write view.
Keep each workspace's `.work`, lockfile and mutable outputs independent.
A missing or corrupt entry causes local work. A failed build publishes
nothing. Apply [storage pressure](#storage-pressure) separately to the
shared store and each workspace. The `--cache SIZE` budget governs only
the workspace. Local eviction or removal of one worktree cannot delete
a shared entry. See the [native driver tests](../../build/tests/user_cache.lyr)
and [user cache cases](../tests/build/cache/user.lyr).

## Storage pressure

Use immutable content objects. Write and validate in a private temporary
file, flush, atomically install the object, then publish one complete
manifest with a generation check. Flush required parent metadata before
reporting durable success. A stale writer cannot replace a newer manifest.
After interruption retain the old or new complete generation. Reclaim
unreferenced temporary data on restart. Readers acquire leases atomically
with selection. Pin all referenced objects until the last lease ends.

The local budget counts unique stored bytes including indexes and staged
writes. Default to 512 MiB per workspace, with zero disabling persistence.
Reserve before writing. Evict unleased recomputable entries by oldest
last committed use generation, then largest reclaimable byte count, then
ascending digest bytes. Update use generations at build commit in stable
query order. Recompute shared-byte counts after each eviction. Never
evict user outputs, lockfiles, active inputs or bootstrap seeds. If no
space remains, skip insertion and finish uncached. Eviction cannot change
the semantic result. A [model](../tests/models.md#cache-model) replays these
rules.

### Current workspace driver

The [workspace cache](../../build/README.md#budget-of-the-cache) implements
part of this policy. A shared directory lock takes the place of individual
leases. Eviction needs the exclusive lock and can wait for a later command.
The driver checks sizes after a build. It orders entries by their last use in
`.work/.config/use.log` in place of committed generations and breaks ties in
age and size by name.

Products of targets still in the workspace stay even over budget. With
`--cache 0KiB` the driver can evict plans and module rows and still reuse a
product with its key on the next build. The [driver tests](../../build/tests/budget.lyr)
check this distinction from the model, along with concurrent use and rebuilding
an evicted product.

## Evolution

During pre-alpha replace superseded profiles directly and invalidate
incompatible caches. With [one edition](32-toolchain.md#packages-and-editions) there
is nothing to pin. Once there are two, pin the edition in each package. Accept
an earlier supported edition at a checked interface boundary. Publish
the supported set in the toolchain manifest. Removing a supported reader
or changing source meaning requires an explicit major transition and a
resolved-source migration with before/after checks. An unsupported input
fails before interpretation. No implicit rewriting on ordinary builds.
