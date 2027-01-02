# Which bodies should cross a module boundary?

The [probe](objects.lyr) uses the [separate compiler](../../../lyren/cli/separate.lyr)
on small programs, so the ordinary one-unit build is available as a control.
It extracts the interfaces, checks each cut, lowers it with request `O` and
runs the driver's local passes. Four treatments start with the same objects.

| Mode | What the optimizer sees after the local passes |
| --- | --- |
| `local` | Nothing more. Link, lower and run. |
| `small` | The root and selected functions. Run one local pass sequence, then link the rest. |
| `all` | All reachable functions. Run that same sequence after linking. |
| `full` | All reachable functions. Run the driver's full `bare lanes aarch64` sequence after linking. |

The extra `all` control separates which bodies are available from the choice
of passes. A local sequence is `inline uncalled fold dead inline uncalled`.

[Selection](select.lyr) reads the block and instruction counts in the
Wire v2 function header. Import a single block with at most eight instructions.
The budget is an experiment. It grants no extra permission to inline.
The [linker](../../../lyren/coda/link/main.lyr) checks the signatures.
Where the budget says no, restore the typed external stub from the calling
object in place of its definition before tracing reachability. The final
link resolves that stub against the unmodified object. A byte per module
before the partial image identifies root (0), imported (1) or deferred (2).

This experiment handles one root with direct imports, one function in each
other module and static data only in the root. It reads the objects to
compute the summaries. It measures the resulting code and the cost of this
implementation. A persistent summary index could avoid reading every body.
There is no change to production compilation.

## Measurements

At `23644c4381` on Darwin arm64, one compiler job, serial optimizer.
Each mode had a warm-up. Rotate the starting mode by one in each round.
The columns give medians in milliseconds for nine fresh builds from source,
nine relinks from the saved object bundle, and 25 launches including process
startup. The build timings include lowering and the system linker. Each
build produced the expected output when run. The ordinary one-unit native
builds agreed for all three layouts. Peak is the largest maximum
resident set size in MiB reported by `/usr/bin/time -l` for a fresh build.
It does not sum the memory of simultaneous processes. Size is the Mach-O
object in bytes. All executables occupied 33,888 bytes.

| Layout | Mode | Build | Relink | Run | Peak | Size |
| --- | --- | ---: | ---: | ---: | ---: | ---: |
| mandel | local | 457.59 | 102.22 | 55.37 | 35.14 | 5796 |
| mandel | small | 481.31 | 136.54 | 55.17 | 35.23 | 5812 |
| mandel | all | 482.36 | 116.46 | 55.18 | 35.17 | 5812 |
| mandel | full | 525.95 | 149.15 | 54.57 | 35.48 | 5188 |
| orbit | local | 408.01 | 100.57 | 55.18 | 35.11 | 5812 |
| orbit | small | 458.65 | 137.74 | 54.94 | 35.19 | 5812 |
| orbit | all | 418.78 | 119.68 | 55.11 | 35.02 | 5812 |
| orbit | full | 449.58 | 149.04 | 54.47 | 35.19 | 5188 |
| mix | local | 299.24 | 95.39 | 6.09 | 35.14 | 5056 |
| mix | small | 318.25 | 112.75 | 5.96 | 35.02 | 5008 |
| mix | all | 298.05 | 109.47 | 6.09 | 35.38 | 5008 |
| mix | full | 335.77 | 132.33 | 5.93 | 35.0 | 4856 |

For these small programs, local passes alone gave the shortest relinks.
Selecting only the small conversion function in Mandelbrot cost another
link and gave the same object size as allowing both functions. With only
the large function outside the root (`orbit`), selection imported nothing
and still paid for both links. The full pass list produced the smallest
objects. The runtime differences here are small relative to run-to-run
variation. For example, `mix` in local mode took 5.57–24.09 ms.

These data do not justify changing the driver's default. Before trying
larger callers, skip the second link when nothing qualifies, and compare
reading summaries from the build cache with scanning these inputs.

## Reproduce on Apple silicon

Run in Bash at the repository root. Set `t` to the absolute path of the
trusted packed workspace tools. Use a private directory for the alternate
entry and its filters. The [workspace list](../../workspace.lyr) supplies
the current driver sources. Retain its helpers, renaming its command entry.

```bash
set -eo pipefail
mkdir -p .work
p=$(mktemp -d "$PWD/.work/imports.XXXXXX")
src=.x/bench/imports
for tool in "$t"/*; do
  case "${tool##*/}" in
    lyr|lyr.id|choose*|optimize*|list*|coda_link*|next_split*|next_coda*) continue ;;
    coda_lower*|coda_close*|coda_finish*) continue ;;
    lsp_check*|lsp_settle*|lsp_parse*|next_groups*|aarch64_macos*) continue ;;
  esac
  ln -s "$tool" "$p/"
done
sdk=$(xcrun --show-sdk-path)
finish_unit() {
  /usr/bin/ld -arch arm64 -platform_version macos 13.0 13.0 \
    -syslibroot "$sdk" -lSystem -o "$p/$1" "$p/unit.o"
  shasum -a 256 "$p/$1" | cut -c1-64 | tr -d '\n' > "$p/$1.id"
}
host_unit() {
  local name=$1
  shift
  bash .x/join.sh --tools "$t" "$@" | "$t/bind" | "$t/link" > "$p/unit.o"
  finish_unit "$name"
}
filter_unit() {
  local name=$1
  shift
  bash .x/join.sh --tools "$t" "$@" | "$t/c0_wide" | "$t/darwin_arm64" > "$p/unit.o"
  finish_unit "$name"
}
cat > "$p/list.lyr" <<'LIST'
let env.core.num.(u32)

let main : u32 -> u32 :=
  | _ -> (
    let _ := initialize_driver 0;
    out (driver_inputs muted "native/darwin.lyr\t")
  )
LIST
host_unit list tests/compiler/memory.lyr lyren/build/native/records.lyr \
  .x/{native_host,build_steps,workspace}.lyr "$p/list.lyr"
parts=$("$p/list")
sed 's/^let cli_main :/let usual_main :/' lyren/cli/main.lyr > "$p/commands.lyr"
host_unit lyr ${parts%lyren/cli/main.lyr} "$p/commands.lyr" "$src/objects.lyr"
sed '/^lyren\/coda\/link\/main.lyr/d' lyren/coda/link/link.files > "$p/base.files"
filter_unit choose "$p/base.files" "$src/select.lyr"
filter_unit optimize coda/graph/crew.lyr coda/graph/optimize_main.lyr
filter_unit coda_link lyren/coda/link/link.files
filter_unit next_split lyren/coda/split/split.files
filter_unit next_coda lyren/coda/coda.files
filter_unit coda_lower lyren/coda/lower.files
filter_unit coda_close lyren/coda/close.files
filter_unit coda_finish lyren/coda/finish.files
filter_unit lsp_parse lyren/elaborate/parse.files
filter_unit next_groups lyren/elaborate/groups.files
filter_unit lsp_check lyren/elaborate/check.files
filter_unit lsp_settle lyren/elaborate/settle.files
filter_unit aarch64_macos coda/targets/aarch64_macos.files
```

Use [Mandelbrot](../awfy/mandelbrot.lyr) from Are We Fast Yet
([license](../awfy/LICENSE.txt)). Export the two functions unmodified.
The second layout keeps the small conversion in the root.

```bash
mkdir "$p/mandel" "$p/orbit" "$p/mix"
f=.x/bench/awfy/mandelbrot.lyr
{
  sed -n '1,3p' "$f"
  echo 'let env.conv.(float)'
  echo 'let env.orbit.(escape)'
  sed -n '4,/^let float/{ /^let float/!p; }' "$f"
  sed -n '/^let columns/,/^\/\//{ /^\/\//!p; }' "$f"
} > "$p/mandel/main.lyr"
{
  sed -n '1,3p' "$f"
  sed -n '/^let float/,/^$/p' "$f" | sed 's/^let float/let {pub} float/'
} > "$p/mandel/conv.lyr"
{
  sed -n '1,3p' "$f"
  sed -n '/^let escape/,$p' "$f" | sed 's/^let escape/let {pub} escape/'
} > "$p/mandel/orbit.lyr"
cp "$p/mandel/orbit.lyr" "$p/orbit/orbit.lyr"
sed '/^let escape/,$d;3a\
let env.orbit.(escape)
' "$f" > "$p/orbit/main.lyr"
```

Keep the [mix recurrence](../mix_full.lyr), fixing the input byte to 17,
printing the result as a number and moving the update to another module.
The [two-half oracle](../reference_full.lyr) gives 4121566091.

```bash
cat > "$p/mix/main.lyr" <<'MAIN'
let env.core.effect.(log)
let env.core.num.(u32)
let env.step.(update)

let main :=
  | () -> log "Mix ${mix 1000000 17}"

let mix : u32 -> u32 -> u32 :=
  | 0 h -> h
  | n h -> mix (n - 1) (update n h)
MAIN
cat > "$p/mix/step.lyr" <<'STEP'
let env.core.num.(u32)

let {pub} update : u32 -> u32 -> u32 :=
  | n h -> h * 1664525 + n + (h >> 16)
STEP
```

For each build the driver prints the native object size. Without a
destination it writes the linked Wire v2 module. The selection bytes for
`mandel`, `orbit` and `mix` start with `1 2 0`, `2 0` and `1 0` respectively.

```bash
for example in mandel orbit mix; do (
  cd "$p/$example"
  expected='Mandelbrot 3233055'
  if [ "$example" = mix ]; then expected='Mix 4121566091'; fi
  printf '%s\nvalue ()\n' "$expected" > expected
  "$t/lyr" exec --native main.lyr | cmp expected -
  "$p/lyr" objects main.lyr > bundle
  "$p/choose" < bundle > selected
  od -An -tu1 -N3 selected
  for mode in local small all full; do
    /usr/bin/time -l "$p/lyr" "$mode" main.lyr "$p/$example-$mode"
    "$p/$example-$mode" | cmp expected -
    /usr/bin/time -l "$p/lyr" "$mode" bundle "$p/$example-$mode" ready
    /usr/bin/time -l "$p/$example-$mode" | cmp expected -
  done
); done
```

The full pass list can change a pending signature. As a negative control,
apply it while `escape` is still a stub. The final link must refuse the mismatch.

```bash
(
  cd "$p/mandel"
  if "$p/lyr" wrong main.lyr > bad.cw 2> reason; then exit 1; fi
  grep -F 'coda_link: external signature mismatch' reason
)
```
