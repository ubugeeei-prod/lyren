# Tracking the remaining S0 routes

The [exit criteria](../.x/spec/32-toolchain.md#retiring-s0) apply to a
tool's implementation, the input it accepts and the output it produces.
For example, the direct Coda backend itself still depends on the module
bridge when built from a fresh checkout.

## What the bootstrap consumes

At `d78928e433`, an Apple silicon boot wrote 95 source lists, including
installed text and partial units. Of these, 32 required the module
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
| `lyr` | 118 | 9 | CLI commands, project files and source paths | Dispatches to filters and publishes products |
| `lsp` | 12 | 0 | Editor requests | Protocol replies |
| `next_module` | 60 | 0 | Checked module | S0 for a joined unit |
| `next_generate` | 204 | 6 | Checked program | Tables carrying S0 |
| `next_finish` | 204 | 6 | Generator tables | S0 program |
| `next_coda` | 393 | 3 | Checked program | Coda |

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
