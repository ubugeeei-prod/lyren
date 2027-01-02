# Shared Coda modules and S0 test reports

Use the [shared cache flags](shared_cache.md) with a trusted directory.
Native executables, library products and configuration rows stay local.
Each key starts with a distinct domain and a NUL byte. The fields that
follow have a length prefix. The first two hold the
identities of `lyr` and `lyr-tools`. Entries use the B0 size limit and atomic
replacement. Keep reports private if titles might be sensitive.
Neither the HTTP endpoints nor their batch protocol accept these entries.

| Domain | Remaining fields in order | Value |
| --- | --- | --- |
| `lyren-lift-v1` | lift identity, lift request, image, optimizer identity, passes | Complete optimized Coda module |
| `lyren-optimize-v1` | optimizer identity, passes, input module | Complete optimized Coda module |
| `lyren-cut-v1` | next_coda, coda_lower, coda_close, coda_finish and optimizer identities, object passes, fields of request O | Optimized separate object |
| `lyren-s0-test-v3` | target, B0 image, case filter, `suite_key`, `suite`, `interfaces`, `c0_wide`, runner identities | Successful suite stdout |

For an [optimized profile](optimize.lyr) the hit skips lifting and optimization.
For a [Lyren program](../cli/improved.lyr) the lookup follows module
construction. A miss can still reuse the [per-function log](../../coda/graph/memo.md).
Both paths run the requested lowerer, including any stack limit. Only a complete
`CODA` answer can be published. A refusal, a continuation and plain fallback
code never fill a module slot.

### Separate compilation

[Separate compilation](commands.md#modules-and-files) can reuse a provider after
an edit to the entry point. Each object lookup follows checking, settlement
and staging. Request `O` includes the host selector, module number, entry
flag, data offset, text room, memory pages, marks and tree in that order.
A [hit](../cli/separate.lyr) skips the three Coda filters and local passes
for that object. Linking, whole-program optimization and host lowering
still follow their usual paths. The trace records `module.hit` and
`module.miss` for objects as well as the linked module.

A writer pays for each new slot. Use a shared directory when repeated
reads can cover that cost. Only save a [successful optimization](../cli/improved.lyr)
whose DATA section has the same length as the raw object's. The next
offset must be identical on a hit and a miss.

## When to save a test report

Try the [recursive suite](tests/recursive.lyr) with the same toolchain
and absolute store directory in two copies of the same revision.

```sh
suite=lyren/build/tests/recursive.lyr
lyr --write-shared-cache "$store" test "$suite"
lyr --shared-cache "$store" test "$suite"
LYREN_TEST_CASE=wraps lyr --shared-cache "$store" test "$suite"
```

For a saved run, the second command reports `Restored  test result` on
stderr and repeats both cases on stdout. The last command selects one case
and needs a different entry. The [driver](test_results.lyr) times the run
and output after the B0 build. Only a writer with a successful run of at
least 12 ms tries to certify it. This experimental threshold avoids paying
for analysis and hashing on short runs. Scheduling and output delays can
change admission. A timeout, trap or failed assertion never earns a slot.

## Reuse after a source edit

C0 checks the entire source, then
[keeps reachable functions](../bootstrap/c0/core/emit.lyr).
The report key uses the resulting image. An edit to an unused helper can
change the build key while leaving the report key intact. This also works
through re-exports and recursive call graphs. An invalid unused body still
fails during compilation. Moving an assertion can change its encoded line
number, in which case the reader conservatively runs the suite again.

Coda modules use the
[B0 directory format](shared_cache.md#action-key-and-directory-format).
Reports use `report-` followed by a 16-digit hex hint. Starting with the B0
header, `report_hint` folds the function hashes in image order and appends
the target and filter. Each function starts with the pair `(1, 1)`.
The [two polynomials](native/tools/stamp.lyr) take one opcode and one
operand per instruction. Return closes a function. Both words then feed
the running hash. The runtime and any final segment also contribute.
An inlined callee contributes to its caller. No hash process runs for a
missing candidate.

The hint only selects a file. It cannot establish equality. The first
64 bytes of a report file are the lowercase hex SHA-256 of the **complete
framed request** followed by stdout. The remaining bytes are that stdout.
Readers recompute the digest over the current request, including every
image byte, and the saved stdout. This excludes v2 reports. A collision in the
filename, a different tool or a misplaced entry can cost a fresh run.
Writers can replace that slot. All writers must be trusted.

## Checking reuse

[The test command](../cli/test_command.lyr) enumerates the requested targets
before looking up any reports. Each target needs an execution or a verified
report. A missing slot always means execution. A cached first target cannot
remove another target from the plan.

For a directory-backed S0 label test, the driver captures the planned
rows once, links the whole snapshot and compiles the current suite, just
as it compiles a file suite. It does this even if the incremental build
would accept an earlier product. An obsolete image could have a valid
passing report of its own. The local image can save a write when its bytes
match. A reader skips the shared B0 lookup. Ordinary builds retain their
incremental path. This trades some warm label build time for a check that
is independent of the decision about unused library bodies.

Set `LYREN_VERIFY_TEST_CACHE=1` to execute even on a report hit. The command
shows the actual output once and prints `Verified  test result` on agreement.
If the run fails or stdout differs, the command fails. A writer attempts to
replace the disputed entry with an empty slot. Readers leave the store alone.
If a bad entry persists, switch to a fresh store or disable reuse.

```sh
LYREN_VERIFY_TEST_CACHE=1 lyr --shared-cache "$store" test "$suite"
```

The [Linux job](../../.github/workflows/check.yml) audits reports on main
and on debug reruns. The weekly check runs without the shared cache in
a fresh checkout. These checks cover S0 reports. They do not certify
other build products or the selection of native processor suites.

### Local cost check

Measured on an Apple M5 with the macOS arm64 boot driver from the integration
of 7e30e8f52 with 98df117a1. To repeat the file tests, copy the
[small suite](../../tests/example-suite.lyr) and the
[recursive suite](tests/recursive.lyr) to a private directory as `tiny.lyr`
and `suite.lyr`. Warm each once without sharing, then run a writer with
an empty slot (18.01 ms and 244.17 ms respectively). Leave the store alone.
Apply each edit independently to `suite.lyr`. Alternate the order of the
plain and read-only commands over 11 pairs per row. Compare stdout and
check stderr for each hit. Median wall times include startup and compilation.

| S0 input | Plain | Reader | Reader min–max | Hits |
| --- | ---: | ---: | ---: | ---: |
| Small | 16.17 ms | 16.70 ms | 14.47–23.99 ms | 0/11 |
| Recursive, unchanged | 91.49 ms | 22.50 ms | 20.28–33.88 ms | 11/11 |
| Unused `write x` changed to `write (x + 3)` | 91.96 ms | 20.84 ms | 18.69–33.86 ms | 11/11 |
| Live `x + x` changed to `x * 2` | 92.36 ms | 91.08 ms | 88.11–103.34 ms | 0/11 |
| Label, unchanged | 86.09 ms | 21.43 ms | 20.26–33.28 ms | 11/11 |
| Label, unused multiplier changed | 89.42 ms | 20.68 ms | 19.59–22.29 ms | 11/11 |

For the two label rows, use `//app:spec` in a fresh copy of the
[native replay's](tests/inline_results.lyr) `result_workspace`. Seed it with
a writer (212.24 ms for the 45,329-byte image). Follow each unchanged pair
with a read-only audit (104.34 ms median). Then replace `n * 3735928559`
in `shared/constant.lyr` with `n * 733` and repeat the pairs without audits.

The reader still builds the image. The short suite shows the cost of a
miss. Both passes of `lyr ci check --jobs 4` passed 557 cases locally
with zero report restores. The recursive workload measures a potential
saving for compute-heavy suites, with no measured saving for this CI task.

## Which functions matter

Publication covers plain S0 file and label suites run in B0. File checks
use the exact expanded unit fed to C0. Label checks reconstruct it from
the captured rows and require the same compiled image, including after a
local hit. The writer excludes
`main` and `suite_` anywhere in user input to keep runner calls private.
This can reject a comment or title. It sends the offset and byte count of
the trusted runtime as two little-endian words before the expanded source.
The user's memory line lies outside this span.

[The filter](../compiler/suite_key.lyr) uses C0's resolved tokens to mark
functions containing stream operations, mutable byte access, allocation
or stack observation. It disables leaf copying and follows calls and tail
calls from `main` with [C0's reachability pass](../bootstrap/c0/core/emit.lyr).
A [separate scan](../compiler/suite_closure.lyr) checks the root mark and
every call and outgoing branch in marked functions before publication.
It reads the unpruned instructions, determines function boundaries by
Return and never consults the worklist or its computed lengths. It accepts
extra marked functions only if those also pass the closure and effect checks.
The filter answers `P` only if no live function contains a suspect primitive
outside the trusted runtime. Even an untaken arm counts. An effect in a
value or overload without a single function entry
prevents publication. Review the filter alongside
[primitive dispatch](../bootstrap/c0/core/expressions.lyr) when adding a primitive.

The saved value is the whole report for the selected cases. Mixed label
targets, snapshots over 1 MiB, binaries, native suites, `--linked`,
instrumentation and mutation runs execute normally. External tools
inherit no cache option.

## How the runner accounts for requested tests

For explicit targets, [the driver](../cli/test_command.lyr) walks the original
arguments again after parsing. Its [cursor](receipts.lyr) advances only for
the next distinct target. A repeat has to name an earlier target. The
cursor must finish exactly at the end of the proposed list. This check
shares the argument classifier and byte comparison with the parser.

For `lyr test` without targets, [project discovery](../cli/project.lyr)
collects package suites first, then workspace test actions. A second
scan reads the same evaluated rows with its own row and field boundaries.
It reconstructs labels from the current package and suite, resolves
file actions against the workspace directory and checks the proposed
order with the same cursor. An empty proposal must also pass this scan.
A mismatch stops the command before execution or publication, including
when the proposed count is zero. A workspace with no declared tests
still succeeds. The check shares path resolution and compares names
by bytes. It never reopens configuration source files.

One target runs directly. For multiple targets, even with `--jobs 1`,
[each worker](../cli/lanes.lyr) returns the target and plan handles it
used after the runner succeeds. The two little-endian words identify
immutable records inherited at fork. They travel in the lane's spare
message file, separately from the combined output. The parent reads just
the bytes added for that turn and checks both words against the original
slot before printing a passing report. A missing, extra or mismatched
receipt fails the target. The parent must account for every slot before
committing the plan. These handles never enter the shared cache.

## What the proof covers

The [dependent model](../../tests/dependent/cache_results.lyr) derives purity
by composition, permits an unused definition to lack a purity proof, proves
replay for equal inputs and preserves the current writer when reusing a
module. `image_replay` transports the result and unchanged state across
different sources given equal compiled images and equal runner inputs.
`covers_calls` proves that root membership and closure under outgoing edges
cover every finite call path, including paths through cycles. `plan_sound`
proves equality of the ordered reports for an arbitrary proposal with
evidence for each requested job. `dispatch_sound` connects this theorem
to a separate list of observed results. Each row must consume the next
requested identity and carry its justified report. Both lists must end
together, even when two jobs print the same text.

`discovery_sound` extends a per-job guarantee to every declaration in a
checked scan. Each declaration consumes the next job or names a matching
position in the already consumed prefix. The proof covers repeated names
without requiring another result for them. The native cursor also checks
that a repeat consumes no additional slot.

The model starts at the decoded declarations. It assumes correct
argument classification, configuration evaluation, construction of the
package graph, decoding of the declaration rows, path resolution, association of
each plan with its target, clean compilation, decoding of edges,
primitive classification, the runner contract and the
[key and payload correspondence](shared_cache.md#what-a-cache-hit-must-establish).
It does not verify C0 or the filter. The [native replay](tests/inline_results.lyr)
checks two workspaces, edits across a library boundary, a function spanning
two read windows, swapped entries, live and dead effects, stack observation,
changed inputs and rejected proof premises. It also removes live marks,
pairs a current key with an obsolete B0, and uses the system digest tool
to bind incorrect stdout to a real request. It exercises repeated targets,
lane reuse, malformed receipts and proof failures for omitted, duplicated,
reordered, extra and altered rows. It tests a genuine empty workspace,
identically named suites in different packages and a failing file action
alongside a repeated label. A test already missing from the evaluated
configuration or graph remains outside the guarantee.

```sh
lyr check --dependent tests/dependent/cache_results.lyr
```
