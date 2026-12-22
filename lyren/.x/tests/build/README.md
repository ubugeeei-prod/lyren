# Build acceptance replay

This replay sends every scenario in [build.jsonl](../build.jsonl) to the
packaged `lr` and reports one verdict per id. It follows the
[test protocol](../../spec/build.md#test-protocol). Each scenario starts
from a fresh copy of the [package example](package/) with no cache. The
example is written in the C0 dialect of
[env.std.build](../../../std/build/), which the
[configuration evaluator](../../../compiler/build/) accepts. A scenario's
files under [cases](cases/) overlay that copy. A sibling `ID.valid`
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
cold, warm, evicted and edited builds of an `lr new` project. Those
controls prove that each observer detects reuse, rebuilds and rejection
with the same tools. A failed control or scenario exits 1.

## Observations

* **Products.** A product action writes below `.work`. Paired runs
  backdate every product after the first run. A file newer than a
  sentinel after the second run was written again.
* **Plans.** `lr plan` prints the normalized plan. Scenarios compare its
  bytes or count the lines that name a source or generated output.
* **Generators.** The tool case pins `touch` 1.0 with `tool` and
  `generated` from env.std.build. A private `LR_HOME` holds a copy of
  `/usr/bin/touch` at that pin, so only running the generator creates
  `generated.lr`.
* **Planning.** The trace driver writes one `#plan` row per planner run.
  A scenario that needs this observation is unsupported with the quiet
  driver.
* **Development trees.** While a second build runs, `.x` denies all
  access, so any read of the development tree fails.
* **Host effects.** A module declares the host imports it needs with the
  signatures of `host_process.lr` and `report_process.lr`. Their bodies
  trap in plain C0. A helper reads HOME or `/dev/urandom`, reads the
  clock, or forks `curl` or a generator. The adjacent valid case declares
  the same helper, but its root never reaches it.
* **Self-hosting.** The first driver rebuilds `//bootstrap:compiler` in a
  clean root with no cache. A copy of its tools rebuilds it again with
  each dedicated reader tool hidden in turn, then with all of them
  hidden. The row names the tools the build still needs. Two clean
  self-builds can count only after the build without the reader
  succeeds.
* **First driver.** In two clean roots, one with a space in its path, the
  first driver builds the compiler, its library interface and every
  workspace target that describes a packaged tool. The task plans, the
  error code for a missing target and every product byte must agree, and
  the compiler must equal the checked-in image. Both builds read
  configuration with the dedicated reader, so this checks
  reproducibility and never counts as self-hosting.
* **Second generation.** Each self-built tool image must equal the image
  of the first driver's pinned sources in `.x/workspace.lr`. That holds
  for 16 of the 22 packaged filters. Where the package lowers images with
  its own filter, as on Linux, those images and the self-built compiler
  must lower to the installed executables. The `build`, `diagnostics`,
  `specialize` and `manifests` filters have no workspace target. The
  plan rejects `//compiler:types` with E26, and the workspace build of
  `//editor:render` stops with E1 at offset 65536 since it links
  `//compiler:display`.

## Provisional spellings

The contract does not yet name every request or library value. Change
the spelling here when the driver and build library settle it.

| Use | Spelling |
| --- | --- |
| Requests | `lr build`, `lr plan` and `lr test .x` from the package |
| Worker count, product target | `--workers N`, `--target arm64` |
| Explicit output | `placed (target, path)` |
| Existence | `source_exists path` |
| Config helper import | `let env.package.MODULE.(name)` |
| Workspace root | `workspace (more_members (member "project", no_members))` |

Negative scenarios gate each spelling with an adjacent valid case.
Positive scenarios gate it with `lr check .config.lr`. An unknown spelling
therefore makes a scenario unsupported, never passed or failed.

## Run it

On Linux x86-64 the [workspace fixtures](../../../cli/tests/workspace.lr)
stage [stage.lr](stage.lr), which stages this replay with the trace
driver. On Apple silicon, build the
[workspace package](../../../cli/native_darwin.md#workspace-integration)
into `package`, then from the repository root run

```bash
cat "$package/api.lr" .x/workspace.lr \
  lyren/.x/tests/build/{observe,scenarios,twice,self_host}.lr \
  lyren/.x/tests/build/{first_driver,generations,controls,main}.lr \
  > "$package/scenarios.lr"
"$package/bind" < "$package/scenarios.lr" > "$package/scenarios.lrp"
"$package/link" < "$package/scenarios.lrp" > "$package/scenarios.o"
/usr/bin/ld -arch arm64 -platform_version macos 13.0 13.0 \
  -syslibroot "$sdk" -lSystem -o "$package/scenarios" "$package/scenarios.o"
"$package/scenarios" "$package/workspace-tools" "$(mktemp -d)"
```

Use a directory outside any workspace. The driver searches parent
directories for a workspace root.
