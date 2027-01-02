# Workspace configuration

The root [.config.lyr](../../.config.lyr) is a module of
[env.std.build](../std/build/#workspaces) listing members, profiles, and tasks. Each
package has a `.config.lyr` beside its sources and imports only declared dependencies:
[bootstrap](../bootstrap/.config.lyr) defines `//bootstrap:core` and `//bootstrap:compiler`;
[compiler](../compiler/#current-compiler) imports core for its checker, library entry, and
native compiler; [driver](.config.lyr) owns `//driver:pack`.

## Package modules

Each package module imports everything it uses from [env.std.build](../std/build/) first
(missing import is `E19`) and publishes one `{pub}` `package` value (member supplies the
name). Example from [fmt/.config.lyr](../fmt/.config.lyr) (omitting `external`
[std packages](../std/)):

```lyren
let env.std.build.(binary, lib, package)

let table := lib (name := "table")

let align := lib (name := "align", deps := [table])

let {pub} project := package (
  targets := [
    table,
    align,
    binary (name := "fmt", deps := [align]),
  ],
)
```

For a larger example, [this package](.config.lyr) builds its task reader and help text from
[the shared command list](help/command_names.lyr). Build the [help filter](help/main.lyr)
with `./x build //driver:help --profile native` and the [project generator](scaffold/main.lyr)
with `./x build //driver:scaffold --profile native`. Its [templates](scaffold/templates.lyr)
include the S0 program selected by `lyr new --template s0`. The `interfaces` binary depends on
[modules.lyr](interfaces/modules.lyr), [single.lyr](interfaces/single.lyr),
[places.lyr](interfaces/places.lyr), [words.lyr](interfaces/words.lyr),
[scan.lyr](interfaces/scan.lyr), [input.lyr](interfaces/input.lyr), and
[steps of a block](../compiler/README.md#steps-of-a-block) (using `{super}` for
parent/sibling imports and [binding scopes](packages.md#scopes)). Run
`./x build //driver:interfaces` to verify boundaries, or `"$(cat .work/boot-path)" pkg list`
to list targets and direct dependencies.

## Configuration evaluation

The [configuration evaluator](../compiler/build/#in-the-workspace-driver) compiles each
`.config.lyr`, locates the sole `{pub}` `package`/`workspace`, and runs it to print rows
for the planner. Uncached member modules evaluate in parallel (1 per processor), preserving
member order and reporting the first failing member's error. A standalone `.config.lyr`
forms a single-member workspace `package` at `.` (labels `//package:TARGET`, no pins,
native `dev` and `release` profiles). `lyr build` without a label builds all binaries in
graph order with `dev`, reusing per-label plans/keys/products. It says `Left out` for one
in Lyren if the profile [cannot make it](commands.md#native-programs), such as
`dev` with images, and builds the others. Name that one with its label and the build fails.

The [driver](../cli/pool.lyr) reads counts and diagnostic offsets with
[one Full decimal reader](positions/counts.lyr). A count record holds up to
nine bytes including any prefix. For a diagnostic offset the limit applies
only to the field. Leading zeros count towards the limit.

Each target builds in its own process (hashing sources/products can exceed one process's
fuel). `lyr build --jobs N [--profile NAME]` runs `1`–`64` targets concurrently (default:
processor count, as in [several tests](../test/README.md#several-targets)). `lyr` plans
all targets first and emits whole reports in graph order regardless of `N`. The first
failing target in graph order exits `1`, stops new launches while waiting for in-flight
ones, and appends `Stopped while building //PKG:ID` after traps (e.g.
`lyr: Out of fuel after 75 billion steps`). The reported limit may include four
fractional digits, as in `76.5625 billion steps`, depending on the memory in pages.

Syntax errors and `C12`–`C14` are standard compiler diagnostics; runtime checks locate
`C5`/`C8` at the producing declaration (or exported root), `C1`/`C4`/`C6` at byte 0, and
`C15`–`C17` at the value being built [when it stopped](../compiler/build/README.md#when-a-program-stops):

| Code | Meaning |
| --- | --- |
| `C1` / `C4` | Unknown architecture (`C1`) or unknown WebAssembly proposal (`C4`) |
| `C5` / `C6` | Invalid name/path/label/version/program or unsupported `optimize` (`C5`); duplicate name in list (`C6`) |
| `C8` | References an unlisted library, task, or profile |
| `C12` / `C13` / `C14` | Exports zero (`C12`) or multiple (`C13`) roots; root reaches stream I/O (`C14`) |
| `C15` / `C16` / `C17` | Exceeds `4` MiB (`C15`), runs out of fuel (`C16`), or traps e.g. div-by-zero (`C17`) |

## Plan and build a binary

The [planner](plan.md) resolves labels, edges, and paths without file I/O (`lyr plan`
prints dependency-ordered rows; refusals are [one-line errors](plan.md#when-there-is-no-plan)).
Appending `\tPROFILE\n` emits a backend line before the source plan: `B` (B0, `dev` here),
`E` (Linux x86-64 ELF, `release` here), `Y` (Linux aarch64), `M` (Darwin arm64), or `N` (new-project host
selection resolved by CLI to `E`/`Y`/`M`). Neither `dev` nor `release` implies optimization.
`B` compiles LF-separated planned sources with [C0 core](../bootstrap/c0/core/); `E` lowers
that image with the [compact lowerer](../compiler/backends/native/README.md#compact-linux-programs).

The [native workspace replay](../../tests/compiler/workspace/build.lyr) verifies plans,
reproduces [`compiler.b0`](../bootstrap/c0/core/compiler.b0) byte-for-byte from
[joined](../../.x/join.sh) core via plain C0, and compares `dev` vs. `release` formatters.

### Building the source trimmer

The packer builds [`trim`](trim/main.lyr) with the newly linked driver
after installing its configuration prelude and standard modules.
Run `lyr build --frame-room 256 lyren/build/trim/main.lyr --out trim`
to reproduce the filter outside the packer. This file command replaces
the S0 build target `//driver:trim`. On a target with a direct backend,
a frame allowance rules out generator fallback. The cache key for this
case therefore needs no generator runtime. The packer can now trim those
runtimes before exposing the package.

The [scanner](trim/trim.lyr) carries a slash or space across 65,535-byte
chunks. The [binder input checks](../../tests/compiler/binder/input.lyr)
exercise the installed filter with 22 full chunks, an escaped quote,
a split comment and a rejected chunk after a pending space.
See the [boundary cases](tests/trim.md) for more checks.

### Limits of a target

`lyr` compiles targets (source + deps + test runtime) via packaged `c0_wide`
([room for more source](../bootstrap/c0/core/README.md#units-with-more-tokens)) and the
matching `library` filter. The [suite reader](../test/README.md) accepts up to `1,000,000`
bytes.

| Limit of a target (`build`, `test`, `run`, `profile`) | Past it |
| --- | --- |
| `3,000,000` bytes (with comments and input records) | Locationless error, or `T1` for file suites |
| `2,883,583` bytes of these in the joined unit, comments too | `E1` |
| `585,982` tokens | `E5` |
| `16,384` distinct names (including locals and labels) | `E3` |
| `653,000` instructions before unreachable-code removal | `E6` |
| `65,536` image instructions (LLVM, Wasm, `lyr profile`) | Error showing instruction count |

`lyr check` and `lyr types` read [one-file units](packages.md#one-file) up to `2,883,583`
bytes. [Templates](templates/) and [configurations](../compiler/build/) use plain C0
limits: `122,879` bytes, `33,097` tokens, `4,096` names, `51,136` instructions. See
[tests/limits.lyr](tests/limits.lyr).

## Tasks

Workspace [tasks](../std/build/#workspaces) declare a name, dependencies, and an action:
`group`, `lint`, `lint_rule` (runs a `.x` [repository rule](../lint/README.md) on Git
tracked/staged files), `build`, `test`, or `run` (first list item is program, rest are
literal args without shell/interpolation). `lyr task NAME` runs a task; [tasks.lyr](tasks.lyr)
(importing `help/command_names.lyr`) outputs dependency-ordered tab-separated rows
(significant empty args).

Member tasks appear in `lyr tasks` as `MEMBER#TASK` (run via `lyr task app#test`);
`lyr task -r test` runs `test` across all defining members as one deduplicated plan.
Every step is validated before execution, cross-list dependencies resolve when unique, and
all tasks execute in the workspace root. Unknown CLI task names suggest the closest match
(adjacent swap = 1 edit; first wins ties; `lyr task plan` suggests `lyr plan`).

## Run lyr

Single-file `lyr check FILE` and `lyr build FILE > ELF` follow the standalone
[Linux x86-64](native.md) or [Apple silicon](native_darwin.md) replay (both emit Linux
x86-64 ELF; macOS also adds native arm64 Mach-O).

### Native workspace driver

Build on [Linux x86-64](../../.x/checks.md) or
[Apple silicon](native_darwin.md#workspace-integration), put `lyr`'s directory on `PATH`,
and keep `workspace-tools` beside it (not an ordinary S0 binary). At repo root, `./x`
lists tasks and `./x check` runs the check group (`--explain` prints direct deps;
`--dry-run` prints tab-separated rows). [x.sh](../../x.sh) forwards builds; plans/tasks
use [tasks.lyr](../../.x/display/launcher/tasks.lyr) ([built on demand](../../.x/tasks.sh)); live builds
use [display/main.lyr](../../.x/display/main.lyr) with private `--x-build` (writes binary
count to `.work/x.log`, or counts `plan` rows under `LYREN` override).

`lyr task NAME` plans dependencies left-to-right (deduplicated) and runs up to `--jobs N`
(`1`–`64`, default CPU count) concurrently. Same-action steps serialize, plus implicit
barriers: `lint` waits for prior `run`; `build` waits for prior `run` and `test`; `test`
waits for prior `run` and `build`; `run` (`exec`) waits for all prior steps and runs alone
on `lyr`'s streams with local process permissions. Output is ordered per plan (`Run  NAME`).
On failure, exit `1`, launch only earlier plan steps, and wait for in-flight later steps
without printing them ([`lyr ci`](../ci/README.md) prioritizes likely failures and cancels
the rest). `lyr fmt` formats in the package [dialect](commands.md#dialects) (`--blocks` uses
[blocks](../fmt/blocks.md), `--write` edits in place, `--check` fails on diff).

The driver invokes native tools from its own directory (keep binaries and `.id` files
together in a trusted path). Profiles write under `.work/PROFILE`. Each `.key` stores the
plan, framed sources, tool SHA-256s (including `lyr` and `lyr-tools`), and product digest.
`lyr` [streams key and sources](body_keys.lyr) side-by-side to stop at the first byte
difference (mitigating [hash collisions](../../tests/cli/twins/README.md)) and locks an
empty key while replacing products. For S0 programs/suites after library edits,
[body_key.lyr](../compiler/body_key.lyr) and [suite_closure.lyr](../compiler/suite_closure.lyr)
allow reuse when only unreachable bodies or inferred scalar results changed (keeping whole
declarations for inferred composites; rechecked under lock without updating keys, skipping
shared lookup; libraries/dependent programs require exact match; see
[timings](../../.x/bench/workspace.md#rebuilds-after-library-edits)).

Shared/distributed features: [shared B0 cache](shared_cache.md#set-a-directory-once)
(`lyr cache set --user`, `--no-shared-cache`, `--shared-cache`,
`--write-shared-cache`, `--batch-shared-cache`),
[save/resume B0](distributed.md#save-and-resume-b0),
[delegate compilation](distributed.md#delegate-a-b0-compilation), and
[trace local builds](distributed.md#trace-a-local-build).

Plan and lint caches:
- `.work/.config/plans.key` caches request/plan pairs newest-first up to `512` KiB when
  every module has cached rows, `lyr`/planner digests match, and the graph matches (any
  `.config.lyr` edit forces replanning; [one run](plan.md#plan-a-build) computes missing
  plans; `lyr pkg` and `--frozen` always run the planner).
- `.work/lint.key` caches linted file contents behind `lyr`/lint digests (standalone
  `lyr lint` skips cache). Rule tasks use [rule stamps](../lint/README.md#cache) (rule
  program + Git blobs) and split files into parallel
  [groups](../lint/README.md#trust-and-limits) sharing `--jobs`.
- Use `wasm1` for core modules with `env.read`/`env.write` imports and a `run` export.

### Budget of the cache

Default `.work` budget is `512` MiB (overridable via workspace
[`cache`](../std/build/README.md#workspaces) or `--cache SIZE` before `build`/`run`/`exec`/`test`,
e.g. `lyr --cache 64MiB build`). [SIZE](capacity/capacity.lyr) takes `1`–`9` digits +
`KiB`/`MiB`/`GiB` (KiB count fits `u32`). Over-budget successful commands evict LRU then
largest entries (` Evicted  3 entries  5 KiB` or `{"evicted":3,"kib":5}` under `--ai`):
orphaned products/keys, unlisted package rows, lint-rule stamps, file-suite and `--linked`
programs, and other [cached file programs](commands.md). Present targets, present module rows,
and external files stay (budget `0` also evicts rows and plans, keeping only products).
[Packages from Git](packages.md#packages-from-git) in `.work/.packages` neither count nor go.

`.work/.config/use.log` tracks usage. Scan sizes only when a new entry appears,
the budget changes or `--linked` runs. Eviction requires an exclusive lock
on the parent of `.work`. Commands hold a shared lock. A symlink locks the
owner directory without following links into another cache. `lyr exec --native` and
`lyr run` become the program, so they hand on a shared lock of its file alone, as
descriptor 200. An eviction keeps each file that somebody holds, since macOS kills a
process whose file goes.

The [Lyren helpers](capacity/capacity.lyr) compare complete notes, find
the boundaries of a line in either direction and compact the log in place.
The [driver](budget.lyr) keeps marks and links outside the log. It passes
one mark at a time across the [module boundary](../modules/README.md#the-border)
so a mutable loan of the log cannot alias the marks. A match moves the first
occurrence at or after the cursor to the end, wrapping around if necessary.
When a search wraps with at most two notes left, it scans for those
notes directly. Longer batches build the index on the first wrap.
Only after every note matches can the driver compact the retained rows.
The [workspace test](tests/writes.lyr) checks duplicates, short rows without
links and a move whose source overlaps its destination.

### Generate API documentation

`lyr docs FILE` emits HTML from `///` comments above top-level declarations without
compiling. See [docs.md](docs.md).

## Dependent checking and packaged checker

```sh
lyr check tests/dependent/identity.lyr
lyr types tests/dependent/proof.lyr
lyr check tests/dependent/overloads.lyr
lyr --ai check tests/dependent/reject/argument.lyr # E37 at false
```

The CLI/LSP [selects a grammar](../compiler/dependent/#selecting-a-grammar) (force with
`lyr check --dependent FILE`; plain `lyr check .config.lyr` checks configs without running
them). For executables, the driver checks linked dependent declarations and
[specializes `main`](../compiler/dependent/specialize.md) (`u32 -> u32`) to S0 before
lowering (cache key covers scanner + specializer; e.g.
`lyr run tests/dependent/specialize/partial.lyr` and
[polymorphism.md](../compiler/dependent/polymorphism.md); missing entry gives `E45` or
earlier `E26`; unsupported entry type gives `E46`; failed checks preserve prior builds).

Both builders install `lyr-check` beside `lyr` and pin its SHA-256 in
[lyr-tools](native/tools/). S0 checks verify directory/file metadata, hash `lyr-check`,
and run it with an empty environment (exit `0` + empty output, or exit `1` + one
`E<code>@<offset>` line; never resolved from project or `PATH`). See
[tests/check.lyr](tests/check.lyr).

## Native binaries in new projects

Use `lyr new demo` for a new directory or `lyr init demo` in an existing one.
Both create a workspace and an `app` package and refuse to overwrite files.
The default template adds a greeting module and a [suite](../std/testing.md).
`--template minimal` gives you a single source file. Both use Lyren's default
language without a dialect setting. Only `--template s0` selects the
[bootstrap dialect](../.x/spec/s0/README.md).

```sh
lyr new demo
cd demo
lyr check
lyr run --interpret
lyr run
lyr test
```

Both runs print `Hello, demo!`. The first evaluates the selected target directly.
The second builds `.work/dev/app/main`. Use `--release` for the release profile.
See [project commands](commands.md#run-a-project-or-a-file) and
[which sources a check reaches](packages.md#modules).

`s0` profiles under `.work/PROFILE/app/`: `dev`/`release` (host native `main`),
`aarch64_macos` (Darwin arm64 Mach-O `main`), `x64_linux` (standalone Linux x86-64 ELF
`main`, cross-buildable), `b0` (`main.b0`), `wasm1`/`wasip1`/`wasip2`/`wasip3` (`main.wasm`;
see [wasm.md](wasm.md#webassembly-profiles)). `optimize := true` enables
[optimized output](../std/build/README.md#backends) on Linux, macOS, WASI 1–3, or host.
`native` supports Darwin arm64, Linux x86-64 and, [through Coda](native/linux_arm64.lyr), Linux aarch64 (other hosts fail planning); replacement
uses a fresh file so running binaries stay intact. This repository uses `b0` for `dev` and
libraries.

On Darwin arm64, `lyren/compiler/backends/native/darwin_arm64.lyr` lowers in-memory B0 to
`main.o` (`_main`), and [lyr-tools](native/tools/) links against `libSystem` (arm64, macOS
`13.0`, SDK from `xcrun`, linker `/usr/bin/ld` or absolute `LYREN_LD`), verifying arm64
Mach-O object and executable before replacing `main`. Keys include SDK and linker paths
(remove `main` after in-place SDK/linker updates); failures stop without falling back to B0.

## Local toolchains

A task invoking `lyr` runs the active driver; workspaces pin other tools via `tool` values
stored under `LYREN_HOME` (`lyr toolchain` commands; see [toolchains.md](toolchains.md)).

- **Replay**: Linux [workspace.lyr](tests/workspace.lyr) runs
  [LSP client](../../tests/compiler/lsp/main.lyr) and [toolchain replay](../../tests/compiler/tools/)
  (also runs on Apple silicon).
- **Measure**: In a clean copy without `.work` and external `lyr`, run `lyr task check`
  twice (second reports `Reused` for all products while running example/suites), then swap
  `hi * 65536` to `65536 * hi` in `word` (`lyren/bootstrap/c0/core/lexer.lyr`) — only
  `//bootstrap:compiler` and `//bootstrap:spec` should rebuild with identical stdout.

## A linker of a profile

`x64_linux (linker := [...])` replaces built-in ELF emission with a project program:

```lyren
let env.std.build.(member, profile, workspace, x64_linux)

let link   := ["lyr", "run", "native driver.lyr"]

let custom := profile (name := "custom", backend := x64_linux (linker := link))

let {pub} demo := workspace (
  members  := [member (name := "app", path := "app")],
  profiles := [custom],
)
```

Join `linux_{x64,code,records,segments}.lyr` and `program_entry.lyr` from
[native backend](../compiler/backends/native/) into `native driver.lyr` and build with
`lyr build //app:main --profile custom` in an `s0` project. Executed like `run` (workspace
root, tool pins, literal args, no shell), it reads a [B0 image](../bootstrap/b0/) on stdin
without the [budget](native_darwin.md#process-boundary) that gives other programs no limit,
writes little-endian x86-64 ELF64 `ET_EXEC` to stdout (diagnostics on stderr), and runs on
every build. CLI validates ELF header, program table bounds, and a nonempty file-backed
executable load segment (excludes PIE, relocatable objects, libraries, suites, other
backends). Failures prevent publication. Focused Linux replay ([tests/linker.lyr](tests/linker.lyr),
after `./x boot` with [`$work`](../../.x/checks.md)):

~~~bash
bash .x/join.sh lyren/build/native/records.lyr .x/{native_host,test_shell}.lyr \
  lyren/build/tests/linker.lyr .x/{lane,wasi}_tests.lyr |
  "$work/bind" | "$work/link" > "$work/wasi"
chmod 700 "$work/wasi"
"$work/wasi" "$work/lyr" "$(mktemp -d)" --linker-only
~~~

Use `--native-only` with a fresh directory to test new-project builds, tasks, tests,
profiles, B0, and Wasm offline on Linux (Darwin assertions remain untested there).

## Related guides

- [Generated files](generated.md): a pinned tool writes a source before the build reads it.
- [C code of a package](objects.md): a library brings the objects that its C functions need.
- [Drivers of one's own](drivers.md): a backend for a target that lyr does not know.
- [WebAssembly targets](wasm.md): profiles, component adapters, feature switches.
- [Lyren](commands.md): `lyr check`, `lyr run`, `lyr build` results and exit codes.
- [Packages and public names](packages.md): local packages, `--frozen` locks,
  [public names](packages.md#public-names-of-a-library), and
  [artifact inspection](packages.md#inspect-a-standalone-artifact).

## CLI diagnostics and workspace suites

Use `lyr help CMD` / `lyr CMD --help`. Diagnostics show path, 1-based line/char-column,
code, an excerpt up to `144` cells, caret and hint. Bytes below 32 become spaces.
Invalid UTF-8 and bidi controls become `?`. The `--ai` option emits one JSON object per diagnostic on stderr (zero-based byte offset; dependent `E37`/`E38`
include expected/inferred types; lint caps at `200`/file; fuel errors print e.g.
`fmt: Out of fuel after 5 billion steps`; missing target files append label e.g.
`Missing source file app/core.lyr of //app:core`). Exit is `1` on failure except for
[Lyren sources](commands.md); stdout holds program bytes, formatted code, plans, help.

Renderer build order: (1) optional [memory.lyr](memory.lyr); (2) [common.lyr](../lsp/common.lyr)
and [spelling.lyr](../lsp/spelling.lyr); (3) [messages.lyr](messages.lyr); (4)
[excerpt.lyr](excerpt.lyr); (5)
[diagnostic_lines.lyr](diagnostic_lines.lyr) and [diagnostics.lyr](diagnostics.lyr).
The CLI and Playground both pull in the Lyren
[line scanner and index](positions/positions.lyr). The same module finds
the left edge of an excerpt and decodes each character for its display
width and replacement. [The S0 writer](excerpt.lyr) emits the resulting
bytes and caret. [Native tests](../../tests/compiler/native/tooling.lyr)
cover offsets inside and after a wide character.

[The Full lint report parser](positions/reports.lyr) checks the code, line,
column and any title and hint within the packet boundary. It returns the
code span, coordinates, end of the row and advisory flag. Keep the import
in [diagnostic_lines.lyr](diagnostic_lines.lyr). The last file in this
legacy join has no module imports so all the S0 files share a scope.

The first backward jump starts a row index. It grows in 4 KiB blocks only as far as the requested
byte offset or line. Byte offsets select a block directly. Lint findings
search by line number, keeping the original line start even when several
blocks share it. The index keeps
checkpoints outside CRLF pairs. A diagnostic between the two bytes counts
the CR once, and a following position skips the LF. Column checkpoints
remember the last complete scalar. A partial scalar resumes at its leading
byte. The column counter, excerpt and byte hint all advance one byte on
malformed input. The renderer reads
`H`/`J` followed by u32-LE length-prefixed path, source (<= `3,000,000` bytes), and
diagnostic packets.

Declare package suites with `suite` (e.g. [std/.config.lyr](../std/.config.lyr),
`lyr test //bootstrap:libraries`; binaries cannot depend on suites). File suites (`lyr test FILE`)
compile under `.work/dev/.suites/` (or run in memory outside workspaces); `--linked` keeps
the binary under `.work/linked` for profilers/debuggers (also works for `run FILE.lyr`,
configs, Linux). Reports go to stdout with file/line/col per failed expectation (exit `1`);
`LYREN_TEST_CASE` filters cases by title substring.
