# Build acceptance replay

This replay sends every scenario in [build.jsonl](../build.jsonl) to the
packaged `lyr` and reports one verdict per id. It follows the
[test protocol](../../spec/33-build.md#test-protocol). Each scenario starts
from a fresh copy of the [package example](package/) with no cache. The
example is written in the C0 dialect of
[env.std.build](../../../std/build/), which the
[configuration evaluator](../../../compiler/build/) accepts. A scenario's
files under [cases](cases/) overlay that copy. The example and executable
replacement packages select S0 explicitly because the copies run outside
this repository. A baseline dialect error would mask unrelated observations
as unsupported. A sibling `ID.valid`
holds the adjacent valid case. A sibling `ID.second` holds the edit made
between paired runs.

| Verdict | Meaning |
| --- | --- |
| pass | The driver produced the expected observation |
| fail | The driver accepted the request shape but produced another result |
| unsupported | The driver could not complete the same request on an adjacent valid case, or the host cannot set up the scenario |

A rejection passes only with exit status 1, an `--ai` error object
carrying a code and no file below `.work` outside `.work/.config`. A
trap or crash has no such object. Before any scenario, the replay runs
cold, warm, evicted and edited builds of a `lyr new` project. Those
controls prove that each observer detects reuse, rebuilds and rejection
with the same tools. A failed control or scenario exits 1.

## Observations

* **Products.** A product action writes below `.work`. Paired runs
  backdate every product after the first run. A file newer than a
  sentinel after the second run was written again.
* **Plans.** `lyr plan` prints the normalized plan. Scenarios compare its
  bytes or count the lines that name a source or generated output.
* **Generators.** The tool case pins `touch` 1.0 with `tool` and
  `generated` from env.std.build. A private `LYREN_HOME` holds a script for
  `/usr/bin/touch` at that pin, so only running the generator creates
  `generated.lyr`. `collision` and `escape` declare two such targets. Their adjacent
  cases run the tool.
* **Planning.** The trace driver writes one `#plan` row per planner run.
  A scenario that needs this observation is unsupported with the quiet
  driver.
* **Development trees.** While a second build runs, `.x` denies all
  access, so any read of the development tree fails.
* **Host effects.** A module declares the host imports it needs with the
  signatures of `host_process.lyr` and `report_process.lyr`. Their bodies
  trap in plain C0. A helper reads HOME or `/dev/urandom`, reads the
  clock, or forks `curl` or a generator. The adjacent valid case declares
  the same helper, but its root never reaches it.
* **Seeds.** The `seeded` case holds counter32, the test generator of the
  [services](../../spec/19-services.md), as code and its seed as data. The
  second word names the source of a library. Two clean roots must give the
  same plan and the same product bytes. A third root with another seed must
  name the other source, and none of its products may keep its bytes. The
  `random` case takes its word from `/dev/urandom` instead and is rejected.
* **Self-hosting.** The first driver rebuilds `//bootstrap:compiler` in a
  clean root with no cache. No target describes the driver yet, so its
  output cannot repeat the build and the scenario stays unsupported.
* **First driver.** In two clean roots, one with a space in its path, the
  first driver builds the compiler, its library interface and every
  workspace target that describes a packaged tool. It builds `//driver:help` and
  `//driver:scaffold` with the native profile and compares the installed and
  rebuilt filters on human and JSON help, an unknown command, diagnostics
  and all three project templates. The task plans, the
  error code for a missing target and every product byte must agree, and
  the compiler must equal the checked-in image. The same driver makes both
  builds, so this checks reproducibility and never counts as self-hosting.
* **Second generation.** Each self-built tool image must equal the image
  of the first driver's pinned sources in `.x/workspace.lyr`. The
  [generation table](generations.lyr) lists the 14 B0 tools. Where the
  package lowers images with
  its own filter, as on Linux, those images and the self-built compiler
  must lower to the installed executables. The `diagnostics`, `specialize`,
  `configure`, `library`, `check` and `types` filters have no
  workspace target. `//compiler:lib`, `//compiler:check` and `//compiler:types`
  are the last three with the limits of the plain C0, and their images must
  equal those of their own pinned sources.

## Provisional spellings

The contract does not yet name every request or library value. Change
the spelling here when the driver and build library settle it.

| Use | Spelling |
| --- | --- |
| Requests | `lyr build`, `lyr plan` and `lyr test .x` from the package |
| Worker count, product target | `--jobs N`, `--target arm64` |
| Explicit output | `output` of a `generated` target |
| Existence | `source_exists path` |
| Config helper import | `let env.package.MODULE.(name)` |
| Workspace root | `workspace (members := [member (name := "package", path := "project")],)` |

Negative scenarios gate each spelling with an adjacent valid case.
Positive scenarios gate it with `lyr check .config.lyr`. An unknown spelling
therefore makes a scenario unsupported, never passed or failed.

The configurations for `helper_cycle`, its adjacent control and `absence` still fail
configuration evaluation with E19. They
inherit S0 in the repository. A dialect field would force evaluation even
during repository-wide formatting (see [found_rows](../../../build/dialect.lyr)).
When a spelling becomes executable, select S0 in its standalone copies and
check both the replay and `lyr task layout`.

## Run it

On Linux x86-64 the [workspace fixtures](../../../build/tests/workspace.lyr)
stage [stage.lyr](stage.lyr), which stages this replay with the trace
driver. On Apple silicon, build the
[workspace package](../../../build/native_darwin.md#workspace-integration)
into `package`, then from the repository root run

```bash
bash .x/join.sh lyren/build/native/records.lyr \
  .x/{native_host,build_steps,workspace}.lyr \
  lyren/.x/tests/build/{observe,scenarios,twice,self_host}.lyr \
  lyren/.x/tests/build/{first_driver,generations,controls,main}.lyr \
  > "$package/scenarios.lyr"
"$package/bind" < "$package/scenarios.lyr" > "$package/scenarios.lrp"
"$package/link" < "$package/scenarios.lrp" > "$package/scenarios.o"
/usr/bin/ld -arch arm64 -platform_version macos 13.0 13.0 \
  -syslibroot "$sdk" -lSystem -o "$package/scenarios" "$package/scenarios.o"
"$package/scenarios" "$package/workspace-tools" "$(mktemp -d)"
```

Use a directory outside any workspace. The driver searches parent
directories for a workspace root.
