# Tracking the remaining S0 routes

The [exit criteria](../.x/spec/32-toolchain.md#retiring-s0) apply to a
tool's implementation, the input it accepts and the output it produces.
For example, the direct Coda backend itself still depends on the module
bridge when built from a fresh checkout.

## What the bootstrap consumes

At `ab1169328b`, an Apple silicon boot wrote 89 source lists, including
installed text and partial units. Of these, 36 required the module
bridge. Read the lists from the same boot as the driver. The final
`full` marker identifies a list with lowered modules. Each preceding
`full PATH` identifies one such module. Ignore list files and scripts
when counting source paths.

```bash
./x boot --jobs 1
boot=$(dirname "$(cat .work/boot-path)")
for unit in "$boot"/unit_files/*; do
  awk '/^[^ ]+[.]lyr$/ {n++} /^full / {m++}
       END {print FILENAME, n-m, m+0}' "$unit"
done
```

The two numbers count S0 and Lyren inputs, in that order. Check the
actual input and output contract separately.

| Unit | S0 | Lyren | Reads | Writes |
| --- | ---: | ---: | --- | --- |
| `lyr` | 120 | 9 | CLI commands, project files and source paths | Dispatches to filters and publishes products |
| `lsp` | 12 | 0 | Editor requests | Protocol replies |
| `next_module` | 61 | 0 | Checked module | S0 for a joined unit |
| `next_generate` | 212 | 7 | Checked program | Tables carrying S0 |
| `next_finish` | 212 | 7 | Generator tables | S0 program |
| `next_coda` | 410 | 3 | Checked program | Coda |

See [the packer](../../.x/workspace.lyr), [module lowering](../../.x/join.sh),
[the generator](../generate/README.md) and [direct lowering](commands.md#native-programs).
Keep historical compiler fixtures out of the live tool lists.

## Exercise a source change and a refusal

Use a separate empty directory for each row below. From the pinned checkout
after boot, run this example in Bash. Keep the trace files outside the
archive. Each trace needs a new absolute path. A failed command can leave
a partial trace, so check the exit status independently.

```bash
set -euo pipefail
lyr=$(cat .work/boot-path)
trial=$(mktemp -d "$PWD/.work/route.XXXXXXXX")
mkdir "$trial/tree"
git archive d78928e433 | tar -xf - -C "$trial/tree"
(
  cd "$trial/tree"
  entry=lyren/bootstrap/c0/core/b0_entry.lyr
  target=//bootstrap:compiler
  build_target() {
    "$lyr" --build-trace "$trial/$1.jsonl" build "$target"
  }
  cp "$entry" "$trial/original"
  build_target cold
  build_target reuse
  printf '\n// Local edit.\n' >> "$entry"
  build_target edit
  cp "$trial/original" "$entry"
  printf '\nlet broken := )\n' >> "$entry"
  status=0
  build_target refusal || status=$?
  test "$status" = 1
  cp "$trial/original" "$entry"
  build_target restored
)
```

All five targets below gave `action.built`, `action.exact`, then
`action.built` again. Each broken input exited 1. Each restore rebuilt
successfully. The filter column lists the relevant compiler invocations
on both the cold build and the edit. For a module, `next_module` writes
S0 before the final filter runs.

| Target | Entry below `lyren/` | Filters | First refusal |
| --- | --- | --- | --- |
| `//bootstrap:compiler` | `bootstrap/c0/core/b0_entry.lyr` | `c0_wide` | E10 at 4650:1 |
| `//compiler:lib` | `compiler/library_entry.lyr` | `c0_wide` | E10 at 4745:1 |
| `//driver:plan` | `build/plan.lyr` | `next_module`, `c0_wide` | E19 at 11:3 |
| `//editor:server` | `lsp/server.lyr` | `next_module`, `c0_wide` | E10 at 7296:1 |
| `//std/num/words:magnitudes` | `std/num/words/magnitudes.lyr` | `next_module`, `library` | N10 at 123:14 |

The first four refusals still reached `c0_wide`. The last stopped during
checking before either compiler filter. On an exact hit for the planner,
`interfaces`, `configure` and `darwin_arm64` still ran. None of the other
four exact hits launched an observed filter.

For two file commands, repeat the same edits on the first file and omit
`--build-trace`. The driver reports reuse for a build.

- `lyr build .x/bench/scale.lyr --out scale` used `next_coda` and the Coda
  lowering and optimization passes on the cold build and edit. Both the
  unchanged run and the restore reused the product. The refusal reported
  N10 at 234:14.
- `lyr check site/core/png_rows.lyr site/tests/content/png_checksum.lyr`
  ran the checker even on the unchanged input. The refusal reported N10
  at 42:14. This checks two modules outside the site resolver.

## Observe actual filter calls

[Build traces](distributed.md#trace-a-local-build) describe cache outcomes.
To see which tools executed, make a private copy of `$boot/workspace-tools`
and run its `lyr` in the example above. For each regular executable except
`lyr` and the `lyr-*` launchers, move the copy aside and put an executable
wrapper at its old path. Have the wrapper append the tool name to a private
file and immediately exec the original with the same arguments and streams.
Keep the ID files unchanged. Use a fresh log for each command and retain
the command status. Do not time these instrumented runs.

These observations cover one revision on Darwin arm64. They leave other
hosts, the site build, unobserved commands, separate compilation and
fallbacks open. The [two-generation check](../.x/spec/33-build.md#bootstrap-exit-criteria)
still needs a pinned successor image and both builds isolated from C0.

## B0 constant folding

The [division runner](tests/division.lyr) builds the
[folder](../compiler/opt/fold/main.lyr) from one entry point. Its imported
[operations](../compiler/opt/fold/operations.lyr) define the arithmetic
and which chains can coalesce. The executable reads and writes B0 images.
It has no S0 source input, S0 generator or subprocess. The bootstrap
[reference](../compiler/opt/fold.lyr) still serves `//compiler:fold` and
the independent native and Wasm replays.

To repeat the file experiment, use a fresh archive containing this change.
Run the following command in each phase, editing `operations.lyr` as above.
Keep each tool log separate. Compare the executable after restoring the
source with a copy of the cold product.

```bash
"$lyr" build lyren/compiler/opt/fold/main.lyr --out fold
```

On Darwin arm64 with the driver booted at `7b4a88c618` and the folder
added to `8c9cc826ff`, all five builds ran `interfaces`, `configure` and
`darwin_arm64`. The extra filters and results were as follows.

| Phase | Result | Additional filters |
| --- | --- | --- |
| Cold, then edited dependency | Built through Coda | `lsp_parse`, `next_groups`, `lsp_check`, `lsp_settle`, `next_coda`, `coda_lower`, `coda_close`, `coda_finish`, `optimize`, `aarch64_macos`, `evict` |
| Unchanged, then restored | Reused | None |
| Broken dependency | Exit 1, N10 and N14 on the added line | `lsp_parse`, `next_groups`, `lsp_check`, `lsp_syntax`, `diagnostics` |

The two folders produced the expected images of all 22
[scalar cases](../../tests/compiler/folding/cases.lyr). Both accepted
65,536 constant instructions and rejected one extra byte with
`image limit` and exit 1. The native build did not launch `next_module` or
`c0_wide`. Constructing the driver still requires the bootstrap tools.

## Filters built by the installed driver

The packer starts the file builds after linking the driver and installing
its prelude and standard modules. It needs the trimmer before it can
install the runtime texts. The Linux size check runs after packaging.
These builds specify a frame allowance so that a refusal of direct
compilation cannot silently introduce a dependency on generated S0.

| Filter | File for the driver | Input of the filter | Output |
| --- | --- | --- | --- |
| [trim](trim/main.lyr) | `lyren/build/trim/main.lyr` | Runtime source, including S0 | Compacted source in the input language |
| [cover](../compiler/inspect/cover/main.lyr) | `lyren/compiler/inspect/cover/main.lyr` | B0 image or run bytes | Instrumented B0, arm hits or program bytes |
| [coverage](../compiler/inspect/coverage/main.lyr) | `lyren/compiler/inspect/coverage/main.lyr` | Suite maps, functions, arms and hits | Coverage report or LCOV records |
| [mutation](../compiler/inspect/mutation/main.lyr) | `lyren/compiler/inspect/mutation/main.lyr` | Prior results, suite and changes | Selected changes or mutation report |
| [scaffold](scaffold/main.lyr) | `lyren/build/scaffold/main.lyr` | Template and name | Project files, including S0 for the bootstrap template |
| [help](help/main.lyr) | `lyren/build/help/main.lyr` | Reader and command or diagnostic | Usage, JSON or explanation |
| [fuzz_source](../fuzz/expressions/main.lyr) | `lyren/fuzz/expressions/main.lyr` | Decimal seed | Expression pieces |
| [fuzz_program](../fuzz/program.lyr) | `lyren/fuzz/program.lyr` | Seed and optional reduction settings | Program with owned memory |
| [tool_sizes](../../.x/tool_sizes.lyr) | Staged `tool_sizes.lyr` | Installed package directory | Size table or refusal |

To observe the routes, use the private driver copy described above.
From the root of a fresh archive set `root=$PWD` and create an empty
scratch directory outside it. From that directory run each command
separately, keeping the staged configuration beside the size checker.

```bash
"$lyr" build --frame-room 256 "$root/lyren/build/trim/main.lyr" --out trim
"$lyr" build --frame-room 256 "$root/lyren/build/help/main.lyr" --out help
"$lyr" build --frame-room 256 "$root/lyren/build/scaffold/main.lyr" --out scaffold
"$lyr" build --frame-room 256 "$root/lyren/compiler/inspect/cover/main.lyr" --out cover
"$lyr" build --frame-room 256 "$root/lyren/compiler/inspect/coverage/main.lyr" --out coverage
"$lyr" build --frame-room 256 "$root/lyren/compiler/inspect/mutation/main.lyr" --out mutation
"$lyr" build --frame-room 256 "$root/lyren/fuzz/expressions/main.lyr" --out fuzz_source
"$lyr" build --frame-room 256 "$root/lyren/fuzz/program.lyr" --out fuzz_program
cp "$root/.x/ci/.config.lyr" "$root/.x/tool_sizes.lyr" .
"$lyr" build --frame-room 256 tool_sizes.lyr --out tool_sizes
```

### File builds and refusals

On Apple silicon at `ab1169328b`, before the addition of `fuzz_program`
to this list, all eight cold builds and comment
edits reached `next_coda` and produced identical executables for the
same command. The first seven also matched the installed binaries.
The size checker here targets the Mac. Linux runs it after packaging.

For each command, start with an empty directory. Repeat unchanged,
then append a blank line and a comment to the file below. Replace
the comment with `let broken := )` and finally restore the original.
Keep the trailing newline in each case. Save the cold executable and
compare it with the output after **every** invocation.

| Command output | Edited file below `lyren/` unless staged | First N10 |
| --- | --- | --- |
| `trim` | `build/trim/trim.lyr` | 521:14 |
| `help` | `build/help/command_names.lyr` | 47:14 |
| `scaffold` | `build/scaffold/templates.lyr` | 164:14 |
| `cover` | `compiler/inspect/cover/turns.lyr` | 31:14 |
| `coverage` | `compiler/inspect/coverage/hits.lyr` | 471:14 |
| `mutation` | `compiler/inspect/coverage/output.lyr` | 88:14 |
| `fuzz_source` | `fuzz/expressions/main.lyr` | 317:14 |
| `tool_sizes` | Staged `tool_sizes.lyr` | 222:14 |

Unchanged builds and restorations reused the executable. Every refusal
exited 1 before `next_coda` and preserved the executable. None of these
40 commands launched `next_module`, `c0_wide` or the S0 generator.
The [bootstrap inputs](#what-the-bootstrap-consumes) still include S0.

The [stream cases](tests/coverage.lyr) run the installed instrumenter and reporter.
The profiling tools still use S0 and share its [escape routine](../compiler/inspect/cover/escapes.lyr).

## Which workspace products still need S0?

On Darwin arm64, the driver booted at `7b4a88c618` built 111 B0 products
from `8c9cc826ff` with the patch from `40432c7035` applied. All 111 went
through `c0_wide`. For 54 of them, `next_module` first produced S0.
An example, test or demo that has a build label counts here only as a
build observation. The counts say nothing about its use in a release.

To reproduce the source tree, apply `git show --format= 40432c7035` with
`git apply --index` in a clean checkout of `8c9cc826ff`. The tree ID from
`git write-tree` should start with `172e7e3df767`. Use the
[filter log](#observe-actual-filter-calls) and the
[five builds](#exercise-a-source-change-and-a-refusal) above with these changes.

1. Archive that tree once. In a separate copy, run `lyr build --jobs 1`.
   List the `.work/dev/MEMBER/NAME.b0.key` files. Replace each `+` in
   MEMBER with `/` to get the member in `//MEMBER:NAME`. Take the last
   source row in each key as the entry. The path precedes its tab-separated
   ordinal, starting at 1. Check the ordinal sequence and the paths in
   the checkout. This revision had 4,430 rows and 1,285 distinct paths.
2. In the fresh archive, start with `//compiler:fold`, then the other
   labels in key path order, saving the `coda/` members for last. Run all
   five steps for one label before moving on. Each product must be absent
   at the start. Configuration and dependency caches can carry over
   between labels. Give each trace and invocation log a separate name.
3. Save the cold B0 image outside the archive. Compare it byte for byte
   with the product after **each** command. Check the command status even
   when the bytes match.

| Step | Trace | Filter observations |
| --- | --- | --- |
| First build | `action.built` | All ran `plan`, `interfaces`, `specialize`, `c0_wide` and `evict`. |
| Unchanged | `action.exact` | Only `//driver:evict` and `//driver:plan` ran filters. Both ran `interfaces`, `configure` and `darwin_arm64`. |
| Comment appended | `action.built` | All ran `interfaces`, `specialize` and `c0_wide`. |
| Broken entry | Only `run.start` | All reached `c0_wide` and `diagnostics`. Exit 1 with E10 except for `//driver:plan` with E19 at 11:3. |
| Original restored | `action.built` | Same compiler path as the comment edit. |

In all 111 cases the broken build left the previous image in place.
The edit and the restoration each produced the cold bytes. The two
columns below distinguish the compiler paths on **all four** invocations
that reached `c0_wide`. The right column also ran `lsp_parse`, `next_groups`,
`lsp_check`, `lsp_settle` and `next_module`.

| Member | Without module lowering (57) | With module lowering (54) |
| --- | --- | --- |
| `bootstrap` | compiler | – |
| `bootstrap/text/unicode` | – | make_cases make_clusters make_forms make_kinds make_searched |
| `ci` | – | ci |
| `coda/component` | compile_component | – |
| `coda/graph` | coda_asm coda_dis compile compile_wasi evaluate narrow optimize verify | – |
| `coda/lift` | lift write_reals | – |
| `coda/ownership` | lower pair | – |
| `coda/spirv` | compile_spirv trips | – |
| `coda/targets` | – | aarch64_linux aarch64_macos exports loongarch64_linux ppc64le_linux riscv64_linux s390x_linux spots thumbv7m_board x64_linux x64_linux_named x64_windows |
| `compiler` | check cost darwin_object example fold lib linux_arm64 lower native types wasi wasm1 wasm_poll wasm_worker | dependent residual specialize |
| `documentation` | – | docs |
| `driver` | help scaffold tasks | evict interfaces json_rows plan trim |
| `editor` | – | overloads render server |
| `editors` | editor | – |
| `error_quality` | – | collect replay score |
| `formatter` | – | fmt |
| `goals` | – | files_main host_main session_main vsix_main |
| `linter` | – | lint |
| `playground` | inspect share | codes locate page scripts worker_main |
| `std/doc` | markdown_main source | – |
| `std/infra` | – | demo |
| `std/ml` | – | data_probe demo ml_spec |
| `std/native` | – | layout_spec |
| `std/probe` | scenario | pixel_probe |
| `std/shader` | alternate dispatch field pipeline product repeat transpose tune wide | – |
| `std/web` | idl idl_client idl_live idl_probe lab_bindings picker_bindings search_bindings text_bindings tokens | decision runtime |
| `test` | – | assertions |
| `tono` | – | solver |

### Source input and output of the compiler tools

The [compiler targets](../compiler/.config.lyr) above all include S0
implementation files. Their own stream contracts differ from the paths
taken to build them.

| Targets under `//compiler` | Input | Output |
| --- | --- | --- |
| `check`, `cost`, `types`, `native` | S0 unit | Validation, cost rows, type facts or executable |
| `lib` | Implementation names and S0 unit | Library image |
| `dependent`, `residual` | Dependent unit | Validation or scalar graph |
| [`specialize`](../compiler/dependent/specialize.md) | Dependent unit | S0 program |
| `fold` | B0 image | B0 image |
| `darwin_object`, `linux_arm64`, `lower`, `wasi`, `wasm1`, `wasm_poll`, `wasm_worker` | B0 image | Object, executable or Wasm module |
| [`example`](../compiler/examples/example.lyr) | No source | Teaching example |

These are the standalone entries. For example, the packaged
[dependent filter](../compiler/dependent/executable.lyr) also dispatches
S0 requests. The workspace labels leave installed tool rebuilds, site
resolution, separate compilation, other hosts and the two successor
generations open.

## Checking the Darwin joins

At `7b4a88c618` the Darwin boot retained 95 lists. Replaying the joins
reproduced every list and every joined text byte for byte. The first
pass through 33 lists invoked `next_module`. A second join using the same
lowered files invoked it zero times. These are join observations. They
do not cover object selection or final linking by the packer.

To repeat the check, boot that revision, keep the installation intact
and use a separate source archive for edits. Record calls to the five
module writers in a private copy of `$boot/start` as described
[above](#observe-actual-filter-calls). Use the original arguments from
[darwin_paths](../../.x/darwin_units.lyr),
[the workspace lists](../../.x/workspace.lyr) and
[the runtime lists](../../.x/build_steps.lyr). Preserve the position of
`--`. For example, `origins` puts `identity.lyr` **before** that separator.
Moving it after the separator preserves the path list but changes the
module boundary and breaks compilation.

For example, from the source archive with absolute paths in `boot` and
`writers`, repeat the join for the direct Coda producer.

```bash
mkdir -p .work
trial=$(mktemp -d "$PWD/.work/producer.XXXXXXXX")
mkdir "$trial/lowered"
join_producer() {
  bash .x/join.sh --tools "$writers" --lowered "$trial/lowered" \
    --list "$trial/list" lyren/compiler/backends/native/process.lyr \
    lyren/coda/coda.files > "$trial/unit"
}
join_producer
cmp "$trial/list" "$boot/unit_files/next_coda"
cmp "$trial/unit" "$boot/units/next_coda"
"$boot/workspace-tools/c0_wide" < "$trial/unit" > "$trial/image"
```

Use a separate lowered directory per list. Repeat with an unchanged
tree, a comment on the final source, the broken declaration from the
[workspace exercise](#exercise-a-source-change-and-a-refusal) and the
original source. Keep the lowered files for these S0 entry edits.

- The 75 filters compiled with `c0_wide`. The driver, LSP and editor
  compiled with `$boot/bind`. All 78 emitted the same bytes on the
  initial join, reuse, comment edit and restoration. The other 17 lists
  describe 15 installed texts and two fragments of `lyr-tools`. For
  those, only the join was checked.
- The broken declaration caused 70 compiler refusals. In `next_coda`,
  `coda_lower`, `coda_close`, `coda_finish`, `lsp_check`, `next_load`,
  `next_generate` and `next_finish`, the
  [unused declaration pass](../../.x/used.awk) removed it before C0.
  In each of these eight, inserting `)` immediately after `:=` in the
  definition of `main` reached C0 and produced E10 with exit status 1.
- For each of the 33 mixed lists, repeat with **empty** lowered
  directories for each trial. Edit the first module marked `full PATH`
  in the list, replacing `+` with `/` to get its path. A comment and
  subsequent restoration both produced the original joined text via
  `next_module`. The broken declaration stopped all 33 joins in
  `next_groups` with exit status 1 before any call to `next_module`.

### Compare the two image readers

At `ab1169328b` the [Darwin packer](../../.x/darwin_pack.lyr) retained
89 lists. Set aside the 15 runtime texts. Combine the two helper fragments
and the checker digest as [tool_source](../../.x/workspace.lyr) does.
Include the boot texts of `bind` and `link`. This gives 75 joined inputs
with executables in the package. The seven [direct filters](#filters-built-by-the-installed-driver)
have no joined input.

Run the following in Bash from that checkout after boot. Each process
reads its input afresh. Append the edit **after** the join to keep the
unused declaration pass from removing the broken declaration.

```bash
set -euo pipefail
boot=$(dirname "$(cat .work/boot-path)")
tools=$boot/workspace-tools
trial=$(mktemp -d "$PWD/.work/images.XXXXXXXX")
for unit in "$boot"/units/*; do
  name=${unit##*/}
  [[ -x "$tools/$name" ]] || continue
  for reader in "$boot/bind" "$tools/c0_wide"; do
    out=$trial/$name.${reader##*/}
    "$reader" < "$unit" > "$out"
    { cat "$unit"; printf '\n// Local edit.\n'; } | "$reader" | cmp "$out" -
    status=0
    { cat "$unit"; printf '\nlet broken := )\n'; } |
      "$reader" > "$out.error" || status=$?
    test "$status" = 1
    grep -q '^E10@' "$out.error"
    "$reader" < "$unit" | cmp "$out" -
  done
  cmp "$trial/$name.bind.error" "$trial/$name.c0_wide.error"
done
```

For each reader all 75 edits and restorations reproduced its original
bytes. Both readers refused every broken text at the same byte offset
with exit 1. Compare successful outputs **within** a reader. The binder
also writes a call table. This exercise starts with the packer's texts
and stops before lifting or linking. It cannot tell which reader ran
during a cached boot.

## File commands under `.x`

Using the same driver and source tree as the
[workspace products](#which-workspace-products-still-need-s0), build each
entry below with `lyr build PATH --out PROGRAM`. Use a different output
path for each entry. Repeat the five edits on the entry itself. These
results concern file builds, including check programs. They say nothing
about the programs' runtime inputs.

For 64 entries, the first build and the edit both ran `next_coda`,
`coda_lower`, `coda_close`, `coda_finish`, `optimize` and `aarch64_macos`.

| Directory under `.x` | Entries |
| --- | --- |
| `clean` | `guards.lyr` |
| `languages` | `check_selection.lyr`, `dialects.lyr`, `languages.lyr` |
| `lint/core` | The 14 `check_*.lyr` other than `check_rules.lyr`, plus `code_width.lyr`, `lines.lyr`, `order.lyr` and `style.lyr` |
| `nightly/core` | `check_cases.lyr`, `check_endpoints.lyr`, `check_listings.lyr`, `check_refs.lyr`, `check_replies.lyr` |
| `profile` | `functions.lyr` |
| `progress/parse` | All 35 `check_*.lyr` |
| `wasi` | `generated_copy.lyr` |

Ten more entries started with `next_coda` and `coda_lower`, then ran
`next_collect`, `next_load`, `next_generate`, `next_finish`, `bind`, `lift`
and `link` on both builds. The driver reported `through the generator`.
On a fresh run the failed direct filters all returned `unsupported effects`.
The presence of `next_coda` in a trace does not establish that the build
avoided [S0 generation](../generate/README.md).

- `ci/credits.lyr`, `ci/derivatives.lyr`, `ci/fetch.lyr`, `ci/pages.lyr`,
  `ci/program.lyr`, `ci/wasm_sizes.lyr`
- `display/launcher/tasks.lyr`, `lint/core/check_rules.lyr`
- `profile/compare.lyr`, `profile/named.lyr`

All 74 reused the original bytes on the unchanged and restored builds.
The broken entries all failed with N10 and exit status 1 before either
backend ran. The previous executable remained on disk.

The [viewer](../../x) and two [nightly checks](../../.x/nightly/README.md)
need multiple sources. Their isolated entries reported N31 and exit
status 2. With the five files supplied by the launcher, the viewer built
through Coda on the first build and the edit. The nightly recipes need
the original package configuration next to the joined source. Without
it the S0 reader rejected the packing test with E67 and the dispatch
test with E10. Both tests passed with the configuration in place.

Before the [room task](../../.x/ci/room.lyr) moved to the Full package,
the file command rejected its source and the 12
`site/tools` entries as S0. These attempts do not exercise the room task
or the [Linux site bootstrap](../../site/BOOT.md).

## Pin the first successor driver

The [bootstrap exit test](../.x/spec/33-build.md#bootstrap-exit-criteria)
needs one independently audited starting image and two fresh self-builds.
There is no approved successor image yet. A successful workspace boot
does not supply one.

### Reject the current installation

After a normal boot, this negative control should print the legacy tools
and exit 1. A missing installation exits 2. Finding none of these names
only clears this preliminary check. A renamed helper or a reader built
into the driver still disqualifies an image.

```bash
(
  driver=$(cat .work/boot-path) || exit 2
  test -x "$driver" || exit 2
  tools=$(dirname "$driver")/workspace-tools
  test -x "$tools/lyr" || exit 2
  status=0
  for name in c0 c0_wide next_module next_generate next_finish; do
    if test -e "$tools/$name"; then
      printf '%s\n' "$name"
      status=1
    fi
  done
  exit "$status"
)
```

### Freeze the inputs before running the candidate

1. Record the source commit and tree, target, profile, exact arguments,
   environment and working directory. Include the configuration, lock
   files and dependency trees. Preserve the minimal input list for the
   driver and build library **in construction order**. Obtain it from
   the independent bootstrap recipe before evaluating any project code.
2. Record how the candidate was obtained and who verified its origin.
   Review the recipe and the code behind every tool, including any
   in-process readers and fallback paths. Retain the input digests and
   the original build log with the review.
3. Inventory the unpacked image, including the compiler, build library,
   helpers, runtime data and entry point. In byte order by relative path,
   record each path, kind, mode and SHA-256 of file bytes or exact link
   target. Reject duplicate paths and links outside the image. Keep the
   reviewed manifest and its digest with the recipe, outside the trial.
   Check the complete image against this pin before launch. Reject a
   missing, extra or changed file. Never derive the expected digest from
   the copy under test.

### Run and compare the generations

Use separate empty environments with identical mount paths. Give each
one the same clean source tree, an empty home, temporary directory and
build cache, and only its read-only input image. Disable network and
shared caches. Exclude seed tools, C0, previous installs and the parent
checkout. Invoke the pinned absolute driver path from the source root
with `build`. Avoid the workspace launcher, which can bootstrap tools.

| Run | Only input image | Output to retain |
| --- | --- | --- |
| 1 | Verified candidate | Rebuilt compiler, driver, build library and runtime closure |
| 2 | Verified output of run 1 | Independently rebuilt copies of the same products |

Inventory and audit the first output before handing it to run 2.
Do not fill missing tools from the original image. For each run retain
the input and output manifests, command, complete execution trace and
exit status. Trace in-process route selection as well as child programs.
Cover configuration, tool builds, tests, editor requests, templates and
packaging, including cold misses and deliberately broken inputs. Reject
an unobserved route, a live S0 reader, a joined S0 unit, the module
bridge or S0 generation, even if the resulting files agree.

Compare plans after substituting the recorded checkout and output roots
only in path fields. Preserve action order, arguments, dependencies and
digests. Compare exported interfaces and every product byte for byte.
For each refusal compare status, streams, diagnostic code and span, and
which files survived. Check these against the expected refusal as well
as each other. Keep the first difference and both raw records. A missing
pin or incomplete trace leaves the test open.
