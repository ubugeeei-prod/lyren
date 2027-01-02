# Distributed builds and resuming a build

Extends [shared B0 reuse](shared_cache.md) for
[#3948](https://github.com/lyren-lang/lyren/issues/3948): a second machine finishes a
build from verified outputs, a worker compiles one missing output, and traces explain
decisions over the same action graph. Implemented today: [B0 handoff](#save-and-resume-b0),
[local worker](#delegate-a-b0-compilation), [local trace](#trace-a-local-build), and
[Lyren model](#check-the-model). Coordinator, network transport, distributed checkpoints,
and trace exporter remain proposals; existing cache protocols stay unchanged.

## Save and resume B0

One job builds a binary and another runs a dependent task using identical packed tools,
stable inputs, and a **trusted producer** (digests detect corruption, not malicious
producers; keep manifests/files and parent directories private, read-only to consumers, in
a fresh absolute path outside workspace inputs/outputs with an existing parent). After
`./x boot`:

```bash
lyr=$(cat .work/boot-path)
trial=$(mktemp -d "$PWD/.work/handoff.XXXXXXXX")
for job in producer consumer; do
  cp -R lyren/build/tests/packages "$trial/$job"
done
(cd "$trial/producer" && "$lyr" --save-checkpoint "$trial/b0" build //app:run)
(cd "$trial/consumer" && "$lyr" --build-trace "$trial/resume.jsonl" \
  --resume-checkpoint "$trial/b0" task check)
cmp "$trial"/{producer,consumer}/.work/dev/app/run.b0
cat "$trial/resume.jsonl"
```

Expect `Built`, then `Restored` + `A` (trace: `checkpoint.hit`, `action.restored`,
`step.passed`). Repeating the consumer yields `action.exact` with no checkpoint read.
Transfer the sealed directory through a trusted channel after producer success; each job
keeps its own checkout and `.work`.

[checkpoint.lyr](checkpoint.lyr) accepts cache options, then optional `--b0-worker FILE`
and `--build-trace FILE`, then one checkpoint flag:
- `--save-checkpoint DIR build`: exports complete S0 binary/suite images (`B`, `T`),
  bypassing local reuse to capture full inputs (trusted shared cache exact hits still
  apply; unused-body local reuse cannot populate a new key). Fails if `DIR` exists, no
  eligible images exist, or export fails (local outputs may survive; retry with fresh dir).
- `--resume-checkpoint DIR` (`build`, `test`, `task`, `ci`): validates inventory once,
  checks local cache first, and consults checkpoint only on unresolved B0 actions (valid
  hits use locked installation and do not populate shared cache; misses fall through to
  shared cache/local build; tests follow [report policy](shared_results.md)).

### Local directory format

Writer creates `DIR` (`0700`), writes raw images to `0600` files named by
[B0 action digest](shared_cache.md#action-key-and-directory-format), and locks `DIR`
exclusively per fixed-size row write to the parent descriptor (keeping object writes
parallel). On build success, parent writes `pending` and atomically renames it to
`manifest`: (1) `lyren-b0-checkpoint-v1\n`; (2) SHA-256 of header + all rows; (3) `1`–`4,096`
concatenated rows in completion order (`action_digest || SHA-256(action_digest_ascii || raw_image)`,
64 lowercase hex chars each, no separators).

Reader verifies version/framing/checksum, indexes rows (retaining duplicates), requires a
unique 64-byte match per unresolved action, and verifies the object (`<= 16` MiB, nonempty,
undamaged) before installation; per-object corruption affects only that action.
[tests/checkpoints.lyr](tests/checkpoints.lyr) verifies corruption, missing files, and
duplicate-action misses; [tests/handoff.lyr](tests/handoff.lyr) kills the writer at five
points and confirms only post-rename directories restore. Assumes atomic local rename (no
power-loss durability, remote leases, retention, or graph checkpoints; consumer replans).

## Delegate a B0 compilation

`--b0-worker FILE` delegates missing S0 binary/suite C0 compilations (after reuse checks)
to a **trusted executable** ([worker.lyr](worker.lyr)) across `build`, `test`, `task`, `ci`
(linking, specialization, suite expansion, diagnostics, publication, and test execution
stay local). After boot:

```bash
lyr=$(cat .work/boot-path)
trial=$(mktemp -d "$PWD/.work/worker.XXXXXXXX")
cp -R lyren/build/tests/packages "$trial/client"
for run in cold warm; do
  (cd "$trial/client" && "$lyr" --b0-worker "$lyr" \
    --build-trace "$trial/$run.jsonl" build //app:run)
  cat "$trial/$run.jsonl"
done
```

First run logs `worker.accepted` then `action.built`; second logs `action.exact`. Optional
lease flags immediately after `FILE`: [`--lease-ms N`](leases.md) (monotonic deadline),
[`--lease-store DIR`](leases.md#recover-a-local-decision) initialized via
[`lyr --init-leases DIR KEYFILE`](leases.md#control-access) and stoppable via
[`--stop-leases DIR cancel|policy-change KEYFILE`](leases.md#stop-a-generation). For
filesystem isolation, use [`--b0-wasi WASMTIME MODULE`](wasi_worker.md) (no preopened
dirs, bounded output, default `120` s lease timer via [runtime limits](wasi_worker.md#runtime-limits),
[interrupt guard](wasi_worker.md#interrupt-a-running-guest) on stop; failed dispatch stops
the build).

`--b0-worker` runs `FILE --b0-stdio` with empty env, inherited cwd/permissions, and no
sandbox/timeout/auth (discloses full prepared S0 unit; trust as local compiler):
1. Stdin: `lyren-b0-worker-v1\n` + 64-byte `c0_wide` ID + nonempty C0 input (`<= 16` MiB).
2. Stdout: 64-byte lowercase hex `SHA-256(SHA-256(stdin) || B0_image)` + raw
   [B0 image](../bootstrap/b0/README.md) (no separators).
3. With a lease: [prefix both frames with the dispatch tag](leases.md#identify-one-dispatch)
   and include it before the request digest in the reply digest (request key stays step 1).
4. Client requires exit `0`, valid binding, and B0 framing; missing executable, failures,
   stale/malformed replies, or oversized inputs fall back to local C0 (only local
   diagnostics shown; worker path/trace never enter action keys).

## One build across two jobs

[Workspace tasks](../../.config.lyr) order `stage` before `smoke` and `bootstrap`
(`./x check --explain`). Record both byte and ordering dependencies: a consumer action key
includes only observed inputs, yet jobs must still satisfy ordering edges.

```mermaid
flowchart LR
  P["Job A · plan and capture"] --> S["stage · build compiler"]
  S --> M["Commit checkpoint"]
  M --> R["Job B · replan and validate"]
  R --> X["smoke · build example"]
  R --> Y["bootstrap · prepare suite"]
  X --> T["Run example"]
  Y --> U["Run or verify suite"]
  T --> J["Report according to task policy"]
  U --> J
```

Job B verifies Job A's `stage` matches its request, then builds `smoke` and `bootstrap` in
parallel. A suite image proves only compilation; run examples locally and suites unless a
validated report qualifies. Preserve [task driver](README.md#native-workspace-driver)
barriers/ordering and [CI](../ci/README.md) failure/cancellation rules; never treat
interrupted tests, failures, or arbitrary `run` steps as completed prerequisites.

## Ownership, identity, and cut boundaries

The driver evaluates [plans](plan.md#plan-a-build), owns diagnostics and local locks; a
single coordinator per run owns dependency counters, leases, and durable commits (transactional
journal); workers read immutable inputs and stage candidate outputs; cache stores committed
results; optional collector receives traces. Keep run/generation/attempt/worker/path/trace
IDs out of semantic keys; separate planning host, worker platform, and product target.

| Record | Purpose and contents |
| --- | --- |
| Plan / Node | Version, roots, pinned config/lock, ordered nodes (logical target, stage, output role, prereqs, exec reqs), data + ordering edges, outputs |
| Action / Object | Action: stage schema, ordered observed inputs, tool IDs, options, platforms, output contract; Object: kind, codec version, byte length, digest |
| Assignment / Result | Assignment: run, node, generation, attempt, action key, input root, exec class, limits, expiry; Result: exact action key, named objects, trusted evidence |
| Checkpoint / Trace | Checkpoint: immutable manifest of plan ID, policy, node->result refs; Trace context: causal metadata only, never used for validation |

Permitted handoff cuts (never checkpoint [optimizer](optimize.lyr) continuations, fallbacks,
arenas, handles, partial files, credentials, or `.work`; keep HTTP v1 B0-only and separate
new services; never let pull requests write to a cache trusted by main):

| Boundary | Handoff rule |
| --- | --- |
| Config / discovery | Always re-evaluate locally (old graph cannot prove no new file exists) |
| S0 binary / suite | Full [B0 action](shared_cache.md#action-key-and-directory-format) (`B`, `T`): exact toolchain + framed inputs |
| B0 / Lyren -> Coda | Preserve [lift request, passes, tool IDs](shared_results.md); require complete checked module; distinct key for Lyren optimizer |
| Suite -> report | [S0 report rules](shared_results.md#when-to-save-a-test-report): actual image, filter, runner, purity, full coverage |
| Lowering / linking | Initially local (missing SDK/invalid module/unsupported target cannot substitute) |

## Scheduling, dispatch, and commit

Execution flow: (1) Validate reachable graph and freeze observed bytes (including directory
membership, negative lookups, variants, tool closure, relevant env, dep outputs; follow
[query identity](../.x/spec/34-artifacts.md#query-identity) for new domains) so workers
reconstruct inputs without a checkout. (2) Check local exact key then permitted
[unused-body check](tests/cache_inline.md#reuse-after-an-unused-body-edit) (local hit emits
no remote request; old-key hits cannot mint new-key entries). (3) Check revalidated
checkpoints, then [batch exact keys](shared_cache.md#batch-reads). (4) Enqueue misses when
predecessors succeed (identical upstream output bytes keep downstream keys intact; cache
hits never waive ordering edges). (5) Coalesce in-flight work within a trust domain
(per-waiter generation check; cancel only when all leave) and schedule by longest critical
path (plan-order ties), keeping small/unfavorable actions local (timing chooses placement
only, never passes/budgets/verdicts).

Coordinator operations (pull-based workers; single-node [checked lease machine](leases.md#checked-transitions)):
`Submit` (validate graph, allocate run/generation, reject cycles/undeclared inputs/duplicate
owners), `Claim` (atomically lease ready node with unique attempt), `Renew` (extend active
lease on coordinator clock up to run deadline), `Finish` (authenticate worker/assignment,
verify action/evidence/sizes/kinds/bytes), `Commit` (atomically consume active lease +
generation, record immutable result + pending cache publish, release dependents once),
`Cancel`/`Expire` (revoke attempt before retry/local fallback/infra error).

Only one attempt commits (late replies rejected even with matching bytes; identical retries
are idempotent; conflicting differing bytes are quarantined against a clean build). Upload
objects outside locks; install under [product lock](workspace.lyr) after rechecking
request/policy/generation (start with immutable CI inputs and exclusive output ownership).
Require separate opt-ins for remote execution, input disclosure, publication, and telemetry;
enforce [build isolation](../.x/spec/33-build.md#planning-and-execution) (scoped reads/staging,
tool allowlists, no ambient network/secrets, bounded outputs, trusted producer or local
reverification). Lost workers/malformed replies retry/fall back; trusted compiler errors
fail semantically; never cache timeouts, failed tests, or unsupported requests.

## Resume after interruption

Seal only complete results (write immutable objects before manifest, advance checkpoint ref
atomically with generation check; follow [storage pressure](../.x/spec/34-artifacts.md#storage-pressure);
pin or export bundles for promised handoffs). Next CI job starts a **new run** with its own
checkout and pinned tools, validates candidates against current inputs/policy/contracts,
acquires read leases atomically, resumes from deepest valid products per branch (recomputing
missing/rejected nodes and checking joins by declared name + digest), or for **same-run**
recovery replays only durable commits under exclusive coordinator ownership and revokes all
old leases. Never execute manifest strings or accept unknown required fields; offline
handoff returns missing prerequisites rather than weakening checks.

| Next-job request | Available evidence | First work |
| --- | --- | --- |
| Finish compiler build | Matching B0 result | Verify and install B0 |
| Emit optimized code | B0 only / matching optimized module | Lift & optimize / run selected writer + local linker |
| Test a suite | Matching suite image, changed filter | Run selected cases unless filter report matches |
| Resume a join | Left matches, right evicted | Recover right output and revalidate join |

## Trace a local build

Pass `--build-trace FILE` after cache/worker options and before checkpoint flags and
`build`/`test`/`task`/`ci` (fresh absolute path in private local dir outside inputs/outputs):

```bash
lyr=$(cat .work/boot-path)
trial=$(mktemp -d "$PWD/.work/trace.XXXXXXXX")
"$lyr" --build-trace "$trial/steps.jsonl" task smoke --jobs 2
cat "$trial/steps.jsonl"
```

[trace.lyr](trace.lyr) creates `0600` files (never appends/truncates; creation failure is
silent). Child processes share the open file description and write one synchronous JSONL
line per call (short write stops recording; discard incomplete lines; exit status remains
authoritative). Example:
`{"v":1,"event":"action.restored","step":0,"node":1,"lane":1,"start_ms":8,"duration_ms":13,"bytes":1394}`.
`step`/`node` are 1-based (`0` = absent scheduler); `lane` is slot ID; `start_ms`/`duration_ms`
are u32 monotonic ms (overlapping; avoid summing nested `bytes`). Contains no paths, names,
keys, source, or diagnostics, but keep private (timing/size fingerprints).

| Events | Meaning |
| --- | --- |
| `run.start`, `run.end`; `step.start`/`passed`/`failed`; `lane.passed`/`failed` | Run lifecycle, task/CI step status, supervisor lane exit |
| `action.exact`, `action.consumer`, `action.built`, `action.restored` | Local exact/unused-body hit, local/worker build, checkpoint/shared restore |
| `worker.accepted`, `worker.fallback`, `worker.wasi`, `worker.expired`, `worker.interrupted`, `worker.oversize`, `worker.mismatch`, `worker.refused` | Worker B0 accept/fallback, WASI launch (`bytes` = unit size), deadline/clock, guard interrupt, output/`SIGXFSZ` limit, tag/key mismatch, isolated failure |
| `lease.revoked`, `lease.claimed`, `lease.committed`, `lease.replayed`, `lease.cancelled`, `lease.policy_changed` | Lease lifecycle, winner publish/replay (includes lock wait), closed store |
| `cache.hit`, `cache.miss`; `module.hit`, `module.miss` | Shared B0 lookup (batched); directory Coda module lookup |
| `checkpoint.saved`/`sealed`/`opened`/`invalid`/`hit`/`miss` | Checkpoint object/manifest publish, inventory check (`bytes` = row bytes), lookup |
| `suite.compiled`, `report.hit`, `report.miss` | Label suite compile and saved-report check (audit may still execute) |

## Distributed tracing

One trace per invocation using parent-child for ownership and
[OpenTelemetry span links](https://opentelemetry.io/docs/specs/otel/trace/api/#link) for
cross-job/batch/retry causality (`build.run`, `build.plan`, `build.resume`, `build.action`,
`cache.lookup`, `cache.transfer`, `build.attempt`, `worker.execute`, `build.verify`,
`build.commit`, `build.checkpoint`). Propagate [W3C Trace Context](https://www.w3.org/TR/trace-context/)
out-of-band across trusted calls; strip untrusted ingress; never put trace IDs in keys,
inputs, manifests, or outputs; never forward baggage, paths, keys, secrets, or source.
Measure monotonic durations locally (never subtract cross-machine clocks), count batches
once, bound metric labels (`input_changed`, `policy_changed`, `object_missing`, `corrupt`,
`lease_expired`), use nonblocking bounded buffers, and ensure trace loss never alters
validation or outputs.

## Check the model

Run after `./x boot` on Apple silicon or Linux x86-64 (joins
[shared_cache.lyr](../../tests/dependent/shared_cache.lyr) prefix with
[cache_resume.lyr](../../tests/dependent/cache_resume.lyr)):

```bash
unit=$(mktemp -d "$PWD/.work/resume.XXXXXXXX")/resume.lyr
sed '/^\/\/ End of the common prefix/,$d' tests/dependent/shared_cache.lyr > "$unit"
cat tests/dependent/cache_resume.lyr >> "$unit"
"$(cat .work/boot-path)" check --dependent "$unit"
```

Expect exit `0`. Negative control: changing `built 5` to `built 4` in `restarted` must
report `E38` ([tests/shared.lyr](tests/shared.lyr) also checks `E37` when comparing
generation/attempt to themselves). Key theorems: `checked_stage` & `resume` (sound stage
composition preserving failure; input `4` with evidence only for `3` computes `5`); `admit`
& `trace_irrelevant` (independent assignment/payload checks; trace field cannot alter
`answer`). Substituting [cache_checkpoint.lyr](../../tests/dependent/cache_checkpoint.lyr)
checks `handoff_exact` (local or checkpoint hit suppresses shared request; double miss
requests exact key; damaged-object claim gives `E38`), `failed_process`, and
`process_exact`. Separate [lease model](leases.md#replay-the-checks) checks expiry and
at-most-one commit. Assumptions: sound payload/stage checks, valid caller lease, no proof
here of durable-transaction refinement, input completeness, worker honesty, concurrent
joins, progress, or native implementation.

## Two workspaces and rollout

Single-host directory cache baseline (trusted checkout, private local FS, same user): run
`--write-shared-cache "$trial/store" --build-trace "$trial/first.jsonl" build //app:run`
in `producer` (`Built`, `cache.miss`, `action.built`), then `--shared-cache` in `consumer`
(`Restored`, `cache.hit`, `action.restored`, `cmp` silent), then repeat `consumer`
(`Reused`, `action.exact`, no lookup).

Implementation order and acceptance:
1. Expand [local trace](#trace-a-local-build) over [lanes](../cli/lanes.lyr) and
   [workspace.lyr](workspace.lyr); keep independent key/byte oracles.
2. [Local B0 checkpoint](#save-and-resume-b0) across workspaces with interrupted-write tests.
3. [Trusted worker](#delegate-a-b0-compilation) +
   [local coordinator](leases.md#recover-a-local-decision) +
   [dispatch tags](leases.md#identify-one-dispatch) +
   [generation stops](leases.md#stop-a-generation). Before network workers: mutual auth,
   worker-bound assignments, <= 1 commit/node, no post-revocation install, opt-in only.
4. Parallel workers, Coda checkpoints, eligible suite reports (matrix: clean, warm, leaf
   edit, shared dep, unused body, revert, tool change, invalid input, evicted object).
   Benchmark local-only vs. cache-only vs. 1/2/4 workers under equal CPU/memory budgets
   (median/tail latency, queue delay, unique bytes, peak RSS, retries) requiring zero new
   lookups on local hits and repeatable end-to-end gain over cache-only before default changes.
