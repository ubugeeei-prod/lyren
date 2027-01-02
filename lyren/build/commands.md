# Check, run and build Lyren programs

Start a [Lyren project](README.md#native-binaries-in-new-projects) with
`lyr new demo`. [Lyren](../syntax/) is the default for ordinary sources.

## Run a project or a file

In a project: `lyr check` checks the sources of every binary and library, also of a library
that no binary uses (an S0 library only through the binaries that use it, if there are
any), `lyr build` builds binaries,
`lyr test` runs [tests](#tests), and `lyr run [--bin NAME | FILE.lyr] [-- args]` builds
and executes one program in the caller's cwd (forwarding output and exit status).

- `lyr run` picks the sole binary in the current package or workspace (use `--bin NAME`
  or enter the package if ambiguous).
- `lyr run [EXTRA.lyr...] MAIN.lyr` selects files directly; `lyr check FILE.lyr` checks
  only; `lyr build FILE.lyr` emits a [native program](#native-programs) (or
  [`--wasm-poll`](#asynchronous-wasm) / [`--world`](#components)).
- `lyr run` compiles ahead of time and stops on error. To compare the same
  binary with the [reference evaluator](../interpret/), use
  `lyr run --interpret` or `lyr run --interpret --bin NAME`. This uses the
  declared dependencies and contracts even when two targets share a source.
  It needs no native profile and accepts no program arguments.
- `lyr run --interpret FILE.lyr` selects a file directly, without a target.
  The [example below](#units) runs there while the compiler reports `N38`.
- Package `run`/`build` share executables (`dev` default; `--release` or `--profile NAME`).
- `lyr exec FILE.lyr` matches `lyr run FILE.lyr` (`--native` still accepted). Use
  `lyr task NAME` for [tasks](README.md#tasks) (legacy `lyr run NAME`/`-r NAME` still pick
  tasks; pass `--bin` to disambiguate).

## Dialects

A package needs no dialect setting by default. In a workspace that explicitly
selects the [S0 subset](../.x/spec/s0/README.md), a package can opt back into
[Lyren](../.x/spec/) with this declaration.

```lyren
let env.std.build.(full, package)

let {pub} project := package (dialect := full,)
```

Source text never selects a dialect. A [configuration module](../.x/spec/33-build.md#source-selection)
keeps the bootstrap reader even with an explicit file override. For
ordinary sources, `check`, `run`, `build`, `test`, `fmt` and the
[LSP](../lsp/README.md) use the first applicable rule. An error stays
in the selected dialect. The driver never retries a rejected file as S0.

1. An explicit choice, such as `--dialect s0` for bootstrap files, right
   after the command or after mode options (`--memory`,
   `--stack`, `--frame-room`, `--steps`, `--js`, `--workers`) for `exec`/`run`/`build`.
2. The nearest [configuration](../std/build/README.md) that names a dialect,
   up to and including the workspace root. The search stops there even if
   that workspace has no dialect. The [driver](dialect.lyr) reads configuration
   files themselves as S0 and caches them under `.work/.config`.
3. Lyren for all other sources, including loose files and packages
   outside a workspace.

If a workspace or standalone package relied on the old S0 default, import
`s0` from `env.std.build` and set `dialect := s0` in its configuration. The
setting applies to descendants until a nearer choice or workspace root.

From the repository root, run the same [program](tests/dialects/app/value.lyr)
in its [package](tests/dialects/app/.config.lyr) and with the bootstrap reader.

```sh
lyr exec lyren/build/tests/dialects/app/value.lyr
lyr exec --dialect s0 lyren/build/tests/dialects/app/value.lyr
```

The package selects Lyren inside an [S0 workspace](tests/dialects/.config.lyr).
The first command prints `value 7`. The second runs S0 and writes no bytes.

`--interpret`, `--host`, `--native`, `--memory`, `--frame-room`, `--steps`, and `--stack` require
Lyren. S0 `lyr run` compiles S0 and reads stdin. `lyr types` and `lyr profile` accept S0
(pass `--dialect s0` for loose files) and the
[dependent grammar](../compiler/dependent/README.md#selecting-a-grammar), refusing other
Lyren files. With multiple files, the last file picks
the dialect; standalone expressions ([grammar](../syntax/README.md#grammar)) report before
joining.

## Units

In [tests/cli](../../tests/cli/), `lyr run --interpret hello.lyr` prints `hello next, 5`,
`two`, `lines`, and `value retries 3`; `lyr check type.lyr` reports `error[N30] Expected
bool, found u32`. The [parse filter](../elaborate/) runs first, then
[group filter](../elaborate/recursion.md) and checker run concurrently. `println`
([env.std.io](../std/io.md)) writes lines; `log` prints literal values; `--host RECORD`
feeds a [recorded run](../interpret/record.md).

### Modules and files

Each file is a [module](../elaborate/modules.md) resolved as in [packages](packages.md):

| Import | File |
| --- | --- |
| `env.std.text.ascii` | `text/ascii.lyr` in workspace `std` member or bundled library |
| `env.deps.kit.lines` | `lines.lyr` in workspace package `kit` |
| `env.package.lines` | `lines.lyr` in importing file's package (`kit.lyr` = `env.package`) |
| `env.text.lines` | `text/lines.lyr` beside CLI file when outside any package |

`text/lines/lines.lyr` also maps to `env.text.lines` (having both gives
[E59](packages.md#modules)). Packages (including `std`) also check `.x`. Non-identifier
path parts sanitize with `_` (`match.lyr` -> `env.match_`, `２.lyr` -> `env._２`).
`env.core` words ([words.lyr](../../tests/cli/words.lyr),
[declared words](../.x/spec/17-library.md#declared-words)) need no file; unknown `env.core`
or `env.s0` ([S0-only](../.x/spec/s0/modules.md#the-words-of-the-language)) modules give
`N30`. Missing or S0-dialect imports give `N31`.

Files may declare `let env.module := ...` at the end (must match import). A leading
UTF-8 byte order mark does not affect whether a file needs an implicit header.
Extra CLI files before the entry file take precedence over import lookup (e.g.
`lyr run scale.lyr uses.lyr` -> `twice` / `value 42`; `lyr check scale.lyr misuse.lyr` ->
`N30` in [tests/cli](../../tests/cli/)). The last file has no header; if it uses
`env.package` or a [scope](../elaborate/modules.md#scopes) like `{super}`, the driver
prepends `let env.package := ...` without shifting diagnostic lines ([cli/unit.lyr](../cli/unit.lyr)).
A command may name at most 4,096 files. It refuses more before it reads any.

Pruning and limits ([cli/joined.lyr](../cli/joined.lyr), [cli/named.lyr](../cli/named.lyr)):
- Unused typed declarations, records, dictionaries in braces (kept once something names
  them or their type), unused import items, and comment-only lines are pruned from
  imported library modules (keeping blanks/LFs for positions, keeping triple-quote files
  intact, keeping last file and `--coverage`/`--mutate` libraries whole).
- Parse limits ([syntax](../syntax/README.md#limits-and-cost)): `524,287` bytes (`N21`),
  `81,920` tokens (`N22`), `65,520` nodes (`N23`, also emitted by checker). Above `96` KiB,
  comment-only program lines (except malformed UTF-8 / [forbidden controls](../.x/spec/03-syntax.md#tokens-and-source-spans)
  reporting `N15`) and unused coverage decls are pruned ([tests/cli/units](../../tests/cli/units)).
  A file or project target [uses module interfaces](../cli/separate.lyr)
  for independent imports. The driver prepares the parts once without
  copying their combined text into a parser request. A package header
  alone does not count as a provider. A cycle needs a joint termination
  check. Explicit lists and files with their own module headers keep
  joint syntax recovery and import suggestions. As in a native build,
  a joint check splits above the byte limit, when the joined parse runs
  out of tokens, nodes or [closed module IDs](tests/dialects.lyr)
  (more than 160 source files), or
  when the group checker exhausts its [4,096 declarations](tests/separate_declarations.lyr)
  or `lsp_settle` its [steps](tests/separate_steps.lyr).
  Each file and its cut with imported interfaces must still fit, including
  the limit of 160 closed modules per cut. The splitter and linker have 4,096 slots for
  a program with up to 4,095 imported files. The native cache key includes
  the splitter, linker and retained file boundaries for multi-file units
  so a hit needs no parse. [Moving one newline](tests/separate_cache.lyr)
  across a boundary can exceed a per-file limit even when the joined
  bytes, file count and paths stay the same. WASI caches also include
  the splitter and retained boundaries. The evaluator and WASI builds
  can use the entry point's cut when its selected dependencies fit as
  text. A chain of 600 providers can therefore run even though importing
  161 interfaces directly into one cut still exceeds the limit. The checker
  requires a body for every imported object function.
- Whole-unit cap: `3,000,000` bytes and `4,096` modules (exit `1`, no location).

For separate compilation each module contributes an interface to
`next_split`. The [extractor](../coda/split/extract.lyr) recovers linked
built-in imports (`env.core`, `env.alloc`, `env.builtin`, `env.target`,
`env.std.*`) and module headers removed during linking from the gaps between
top-level declarations. An example inside a multiline literal cannot add imports or
classify its file as a standard module.
A function with a written type gives other modules a stub, and one that no object can
call for another [gives its text](../coda/split/README.md). So does a value, with the
private names in it, since a type such as `array u8 size` and a proof read it. That has to
fit their tree, and a table that takes most of one is `N23`. Pass it on as a function of `()`.
A function that waits, spawns or opens a scope [gives its text as
well](../coda/split/README.md#tasks), so the object with the entry point has all of them.
Only a module with callable exports or the entry point
contributes an object to `coda_link`. That holds for a module of the standard library as
well, since [cuts have stubs](../coda/split/README.md#what-another-module-gets) for its
functions. So the room that a program has does not depend on how large the library is that it
imports. If every provider contributes only text, the root cut can
[run the whole program](../coda/split/README.md#ownership) with the default
stack budget. The [small importer test](tests/separate_frames.lyr) checks
the signature at a call site and an unused private binding in the provider.
Both checks use the same extraction and selection rules as a large tool.
`lyr check` takes the modules of the standard library as they are.

For an application without staged code, the driver also passes
[inferred types](../elaborate/images.md#checked-imports) from a checked
provider to its clients. The [client test](tests/separate_cache.lyr)
uses one inferred function at a fixed type and another at two types.
It checks the same files together and separately, then changes a dependency
and compares the rebuilt programs with the evaluator.

During a build, only the cuts that produce an object ask `lsp_check M`
for type marks. The others use `lsp_check C`, keeping the same scope,
type, settlement and staging checks.
The [staging test](tests/separate_declarations.lyr) records
`C C M` for two constant providers and an entry point returning 42. So
the object with `main` comes last, as its errors do in a joined check.
Each object has its own offset in the shared data area. Large `nat` and
`int` literals use that offset for their digit blocks just as strings do
for their bytes. The splitter counts long numerals when reserving space.
An object also keeps the zeros at the end of its data, because the next one starts
behind what it has. [Two arenas and a text of zeros](tests/separate_arenas.lyr) test that.
A constant arena counts its slots for the whole program, so an object refuses code that
reaches the arena of another module. `arena 4294967295` never runs out: each object that
reaches one, such as that of `env.std.num.limbs`, has a counter of its own.

A cut with `comptime` expressions uses the solution from `lsp_settle u`,
which admits the generated foreign declarations. Requests `U` and `u`
read the prefix length as a little-endian u32 before the checked image.
A declaration in the source itself cannot claim an object binding. On a native build a
successful solution also proves the cut passed settlement. If it stops,
the driver asks `U` for the reason. Checks still use `U` first for
warnings. Unstaged cuts only need `U`. Both `next_run S` and `next_run K`
evaluate even unreachable expressions. A native build requests `K` once
and passes its valued tree to Coda. If `K` cannot return a tree, `S`
distinguishes an evaluation failure from a value without a literal.
Checks still use `S` alone. Failures point to the original source. A separate object has no generator fallback,
so its staged values must be [supported by Coda](../coda/README.md).

Before extracting interfaces the driver [groups adjacent files](capacity/cuts.lyr)
in source order. It keeps the first pair together and adds up to four more while
the group fits in 256 KiB of source. A single file uses `I` directly.
[Request `P`](../elaborate/parse_requests.lyr) of `lsp_parse` reads two
files. Request `Q` starts with the count in one byte, from three to
six. Both requests give each file except the last a four-byte
little-endian length before its bytes. The last file runs to EOF.

The parser resets its arena between files. The reply contains independent
`I` images in order, each preceded by its four-byte little-endian length.
Files in one request share the process memory and fuel limits. If the
parser stops or the lengths do not frame exactly the expected images,
the driver discards the entire reply and retries each file with `I` in
order. The [frame tests](tests/separate_frames.lyr) compare the images
and force retries on a stop and an extra byte after the last image.

The driver sends one [request `X`](../coda/split/batch.lyr) for the
interfaces. A little-endian module count precedes the closing header
and tree for each module in order. The header has a four-byte length
prefix. Each tree has its own size fields. The reply is the table for
the cut requests, one four-byte length and the exact bytes of an `I`
reply per module. On failure the driver replays `I` on the saved trees
to identify the first error. A failed parse also checks the preceding
interfaces before reporting its own location.

The splitter keeps the module path as a range in the final closing
header. The header can hold 4,095 bytes including its trailing LF,
whether supplied separately or recovered from a tree. Flattening an
import uses a separate 4,095-byte path and one separator byte. Both
limits reject overflow before emitting a partial interface for that file.
The [frame tests](tests/separate_frames.lyr) check that a long module
name still selects the right provider after flattening another import.

The [reference index](../coda/split/references/rows.lyr) gives each module
65,536 consecutive positions. Each hash slot holds a one-based position.
At the start of each list the extractor remembers how many positions
precede it. A slot at or below that count belongs to an earlier list or
file, or is empty. The first occurrence of each spelling sets its order
in the reply. A collision compares source bytes before reusing a row.

The [driver](../cli/coda_steps.lyr) reads frames in place in the
[record store](native/records.lyr). Only single replies and link objects
need copying into a batch. After extraction the same handle slots
hold the objects in link order.
A separate handle per module keeps the tree from interface extraction.
The driver reuses it when the batch adds neither a prefix nor a closing
header. Otherwise it groups up to six consecutive changed cuts from
the same successful `B` reply for a second `P` or `Q` request. A group
must fit in 256 KiB including prefixes, closing headers and the LF before
each nonempty header. The [boundary test](tests/separate_frames.lyr) adds
one space to a group that fills this budget. Larger cuts use `I` alone.
An unchanged tree, a skipped module or a pending single cut ends the group.

The driver stores the assembled source in the old interface slot and
clears the old tree handle before requesting its replacement. A stopped
group or a malformed reply leaves these handles empty. The driver retries
`I` as it checks each cut in order, so a later parser stop cannot hide
an earlier type error. Each native object can reuse a source slot only
after that module's check.
The [separate compilation test](tests/separate_compile.lyr) places
large interface-only modules on either side of a mutually recursive pair.

The driver sends [the splitter](../coda/split/batch.lyr) groups of
eight module rows. A group with no import paths and no need for a package
header contributes only empty frames. The driver includes such leading
groups before the first group that could need a prefix.

Each prefix includes a given interface range and the package header at
most once. The [capacity check](capacity/cuts.lyr) budgets 8 MiB of
prefix payloads after the leading groups. For a framed interface table
and package header of at most 256 KiB together, divide this budget by
their combined size, up to 128 rows. This caps the work sharing one
filter's fuel. Up to 512 KiB allow 16 rows. Above that keep eight rows,
since one prefix can take at most 1 MiB. A failed longer request
retries the first eight rows alone. The [frame tests](tests/separate_frames.lyr)
compare an exported constant with a function whose body stays out of
the interface.

Request `B` starts with the module count, the framed package header
and the framed interfaces. Each target supplies its index, framed closing
header and framed source. Interface flag 16 says that every import path is
empty, including the core imports kept only for their text. No source
identifier can then select another module. The driver sends a zero-length
source frame for this target in a batch. A single cut still takes the
whole source because it returns the assembled unit. The module count
ends the list. All indices
and lengths are little-endian words. The reply contains a framed prefix
per target in the same order. The driver already has the source and
closing header to append, including the extra LF before a nonempty header.

The [splitter](../coda/split/cut.lyr) scans referenced modules and their
declarations backwards first, then alternates direction until a complete
pass keeps no new declaration or import. These marks only accumulate.
A chain can cross more than 65 passes, especially when it alternates
between earlier and later definitions. From the third changing pass, new
names also drive a worklist. A temporary index maps the first name of
each declaration to possible matches. Each lookup tries at most 16 rows
with the same visibility and spelling checks as a scan. A final stable
pass is still required, including for other bound names, long collision
chains and newly reached modules. Emission still follows source
order within each interface. [The cut test](tests/separate_declarations.lyr)
checks the entire prefix against a chain of 4,092 alternating dependencies.

The splitter keeps the parsed interface tables. It [resolves each import](../coda/split/imports.lyr)
once per table and reuses the result for reachability, ordering and cycle
checks. A closed module uses its own package for `env.package`. Only the
open module takes its package from the unit header, as in the
[module rules](../elaborate/modules.md). A bare `let env.package` binds the
last segment of the package path. Only a grouped import can extend its
path with the selected name. For a renamed item, the
[cycle check](../coda/split/cycle.lyr) matches the local name in the
caller's body and follows the exported name in the provider. A whole
module import still permits qualified calls.

[The header reader](../coda/split/headers/paths.lyr) reads the three framed fields
of each import. A 20-byte row points into the immutable interface.
The four bytes before the import text still give its length. Each
target has a separate byte mark per row, cleared together before
the next cut. At 32,768 imports the rows and marks reserve 672 KiB.
The [batch test](tests/separate_declarations.lyr) selects an alias
in the last row, skips it and selects it again. One extra import
must report `too many total imports`.

[The reference reader](../coda/split/references/rows.lyr) walks the framed name lists
and declaration text within each interface, including a stub's body
references. A truncated field stops the cut before the next interface
can supply any bytes. Each declaration uses three words for its bound
names, references and text offsets, sharing the last two with flags
and the module index. The 32,768 rows reserve 384 KiB. The
[batch test](tests/separate_declarations.lyr) selects the last two
declarations and rejects a shortened final frame and one extra row.

Selecting any declaration marks its module. Core imports consult that
mark because they are kept exactly when the provider contributes a
declaration. Only a kept declaration can add a name to the module's
private set. Until one has references, [the reference reader](../coda/split/references/rows.lyr)
skips private declarations in either direction and stops at the next
public declaration. Its references can change the rest of the same pass.
Named imports also wait for references. A later declaration with no
references must preserve that demand.

An import with a scope, as in `let {pub} env.deep.(one)`, keeps the scope in the
interface unless it is `{self}`. A referenced module [passes such a name on](tests/separate_passed.lyr)
if any selected text uses it, even if the module declares nothing. A core
import with a scope always stays. The cycle check follows a passed name to
the module that declares it. A module that passes `spawn` on is refused here,
since a stub does not say that its function spawns for the caller.

The topological walk adds its visit bit to the mark. A module with
only that bit contributes its header without scanning either list.
The [selection tests](tests/separate_names.lyr) alternate between
keeping a transitive alias, a constant alone and just the module header.

The splitter shares 640 KiB between three passes. During selection it
records every newly occupied hash key, at most 512 KiB across both
tables. Once the row marks and order are final it clears the keys.
The cycle walk then uses up to 32,768 frames of 20 bytes each.
Only non-diverging function stubs start unvisited. [The reference reader](../coda/split/references/rows.lyr)
scans the colors again after each walk, since it may have finished other
roots as well. A target with no remaining roots skips the reset of the
import heads. Its declarations still seed selection as before.

For a module with at least 32 imports, the [cycle walk](../coda/split/cycle.lyr)
indexes the local spellings once per target. In the cleared global set,
65,536 offset words hold one bucket and one link per import. The private
set supplies a head per module for whole-module imports. All key words
stay zero. [The reference reader](../coda/split/references/rows.lyr) merges both chains
in source order and checks the spelling before following an alias.
The [batch test](tests/separate_compile.lyr) repeats a cut with 3,072 aliases
and checks a back edge through the last one.

[The header reader](../coda/split/headers/paths.lyr) records one offset and length
for each selected import, declaration, closing header and package
header. At most 65,838 pairs take 526,704 bytes. The
[emitter](../coda/split/cut_emit.lyr) checks the 1 MiB prefix limit
before writing a length or any bytes, then reads the slices directly
from the input. The 256 KiB binding index above the shared space
survives even a maximum prefix.

For a provider with 32 or more declarations, the cycle walk follows
[all matching stubs](../coda/split/headers/paths.lyr) in declaration
order, including matches past the selection shortcut. It scans directly
for smaller providers or if a stub has multiple bound names.
[The interface tests](tests/separate_declarations.lyr) close a cycle
only on the last of 33 matching stubs and check a 4,096-function chain
with and without a final back edge.

Each target starts with fresh reachability marks, output length and
topological order. [The header reader](../coda/split/headers/paths.lyr) visits referenced
providers in table order, follows kept imports in source order using their
cached destinations, and emits each provider once after its dependencies.
The [diamond test](tests/separate_declarations.lyr) checks the exact prefix
for a single cut and two cuts in one batch. Completed cycle walks depend only
on the interfaces and survive across targets. If a batch stops, the driver
discards the whole reply and asks for single cuts (`C`) in check
order. A later error cannot hide a type error in an earlier target.
[The CLI test](tests/separate_compile.lyr) compares prefixes for alternating
members of a recursive pair with independent single cuts. Two further
targets select different public names and their private dependencies
from the same module.

### Missing imports

Every used core word requires an import; `lyr fix [--write|--check] [--dependent] FILE`
inserts missing imports in sorted path order (behind a file-header comment ended by a blank
line, merging into unscoped imports and [lists of lists](../.x/spec/17-library.md#lists-of-imports),
skipping `{pub}` imports, locals, and syntax-error files; `--dependent` adds `elim`,
`omega`, `simp`, `grind`, `max`, `path`, `transport`, `ua`, `glue`, `unglue`).

`check`, `run`, `build` and `test` report `N42` at the first use of a missing
[core word](../elaborate/modules.md#declared-words) from each module. For example,
`let answer : u32 := 42` needs `let env.core.num.(u32)`. Run `lyr fix --check FILE`
to find files that need edits, then `lyr fix --write FILE` to add the
[imports](../cli/import_lines.lyr). See the
[transcript](../../tests/tooling/repairs/transcript.txt) for the exit codes.
The [editor](../lsp/README.md#imports) reports `N42` when the driver checks a
unit with imported files. A local buffer can still pass without the import.

Inspection commands (none execute the unit):
- `lyr expand FILE...`: prints last file with macros, operators, and `derive` [expanded](../elaborate/expansions.md).
- `lyr complete LINE COLUMN FILE [--steps N]`: lists in-scope [completions](../lsp/completion.md) (parse-only).
- `lyr reparse OLD NEW`: lists declarations [reusing their parse tree](../syntax/reread.md).

### Targets, tests, and compile-time evaluation

Lyren package `binary` and `suite` (e.g. `//std/flags:spec`) targets list their
root `source` and the libraries of other packages that they import from `env.deps` in
`deps`. An import of a module that is no direct dependency stops a build, check or test
with [`E26`](packages.md#modules) at the import, as in S0
([dependencies.lyr](dependencies.lyr), [transcript](tests/undeclared/transcript.txt)).
Files of the own package and of `env.std` need no entry. A build or check
[never searches](../.x/spec/18-interfaces.md) the disk for them, since imports lead there;
`backend := native` or [WASI](wasm.md#lyren)
writes `.work/PROFILE/PKG/NAME`. S0 targets and single-file S0 commands can import a
`dialect := full` `lib` (also buildable to `.b0lib` under `b0`): the driver runs
`lsp_parse`, `next_groups`, `lsp_check` (`M`), `lsp_settle` (`W`), and
[`next_module`](../modules/README.md) to lower it to S0 (cache key covers transitive
Lyren sources and all five filters; refusals report `N38` exit `2` or `N39` exit `3`).

### Tests

`lyr test` runs all declared suites/test actions (succeeding if none). `lyr test FILE...`
accepts suites of either dialect (caches outside workspaces). Lyren suites use
[env.std.testing](../std/testing.md) and work with
[branch coverage](../test/coverage.md#lyren) and
[mutation tests](../test/mutation.md#lyren):

```lyren full
let env.package.lines.(count)
let env.std.testing.(expect, it, suite)

let main :=
  | () -> with suite
    with it "counts lines"
      expect "${count "one\ntwo"}" "2"
```

The [driver](../cli/stages.lyr) uses the evaluator's first pass over
[`comptime`](../elaborate/stages.md) expressions, including unreachable ones.
For a joined unit, `next_run P` evaluates them before entering `main`.
A native or Wasm build asks `K` for the tree with those values in place,
just as it does for a separate cut. A successful run or build needs no
preliminary `S` request. A check, a debugger launch or a suite inspection
can finish without running the program, so it checks stages explicitly.

If `K` fails, `S` distinguishes an evaluation failure
([`N34`](../../tests/cli/stage.lyr)) from a value without a
[literal](../interpret/stages.md) (`N38`). The [driver test](tests/separate_declarations.lyr)
checks both the requests and the diagnostics.

### Exit codes

See the [transcript](../../tests/cli/transcript.txt) and [driver](../cli/next.lyr).

| Exit | Meaning | Codes |
| ---: | --- | --- |
| `0` | Accepted / completed | `N44` to `N46`, the warnings of `lyr check` |
| `1` | Rejected, uncaught `main` failure, or `comptime` failure | `N1`–`N20`, `N29`, `N30`, `N33`, `N34`, `N37`, `N40`–`N42` |
| `2` | Unsupported by checker, evaluator, or generator | `N31`, `N35`, `N38` |
| `3` | Parser, checker, evaluator, or generator limit | `N21`–`N28`, `N32`, `N36`, `N39`, `N43` (`> 160` closed modules) |

(`N1`–`N33` [editor](../lsp/README.md#sources-in-lyren); `N34`–`N37`
[evaluator](../interpret/README.md#reports-for-lyr); `N38`–`N39` generator; `N40`
[component](#components); `N41` [stack](#what-a-program-costs); `N42` [imports](#missing-imports).)

`N44` names [an arm of a `race`](../elaborate/effects.md#race-arms-that-never-start) that
never starts, and `N45` [an effect of a signature](../elaborate/effects.md#effects-named-in-vain)
that the body never has. `N46` names a function called `raw`: `raw "a"` is a [literal without
escapes](../.x/spec/03-syntax.md) and never calls it. `lyr check` prints them each time and goes on. `exec`, `build` and
`run` say nothing of them, whether or not they take the program from the cache.

## Native programs

The following describes the bootstrap implementation. The [checked
program contract](../.x/spec/33-build.md#one-checked-program) governs
which refusals may switch lowerings. The [retirement checks](../.x/spec/32-toolchain.md#retiring-s0)
also cover builds that still invoke the generator. See the
[tool inventory and replay](retirement.md) for cold builds, edits and refusals.

`lyr build [--train|--trained COUNTS] [--memory MIB|--generator MIB|--frame-room KIB] [--stack KIB] [--steps N] [--target NAME|--origins|--profile-generate|--profile-use FILE] FILE... [--out PROGRAM]`
compiles
units in the [direct Coda fragment](../coda/README.md) via `next_coda` -> `coda_lower` ->
`coda_close` -> `coda_finish` -> `optimize` -> host target (`x64_linux` ELF / `aarch64_macos` Mach-O + SDK `ld`), reporting `through Coda`.
A reported `unsupported` operation, `limit` or recognized fuel exhaustion
can transfer the unit to the [S0 generator](../generate/README.md)
(`through the generator`). An unexpected failure of a direct filter,
optimizer or target stops the build with `The direct compiler failed in ...`.
The [negative controls](tests/refused_modules.lyr) cover silent failures
and distinguish them from an explicit refusal. If a program already
has a generated image, its optional Coda acceleration can still warn
and leave that image in use.

Both read `comptime` from the
[same tree](../interpret/stages.md) (direct path supports `u32` and `u64`); explicit
`--generator MIB` leaves the direct compiler out, which compares the two. On Linux, [Coda passes](../generate/program.md#through-coda)
also speed up generator binaries.

For another system, use `lyr build --target x64_windows total.lyr --out total.exe`.
The name of the host selects the usual build. A different target uses the generator,
then the lifter and the packaged Coda writer. If any stage refuses the unit, the
command fails without trying the host linker. Cross compilation needs a single
unit and takes neither `--frame-room` nor `--origins`. Use `--memory` to
size the generated program. The cache key includes the target and writer.
The default name for Windows ends in `.exe`. Run the result on the target system.

`--train` makes a program that counts its branches, and `--trained COUNTS` [follows such
counts](../../coda/machine/training.md). Each comes first among the options.

A program that imports [env.std.grad](../std/grad.md) goes through the filters for
derivatives, which [no package](../../coda/grad/README.md#from-a-source) has yet.

`--origins` also writes [where each instruction comes from](../coda/origins.md#beside-a-program)
to `PROGRAM.origins`. Default output is `.work/next/<last-file>` (`--out` refuses `.lyr` or unit sources).
`.work/next/.cache` reuses builds when exact source (guarding
[hash collisions](../../tests/cli/twins/README.md)), tools, and macOS SDK/linker match
(concurrent builds wait; obeys [workspace cache budget](README.md#budget-of-the-cache) or
`512` MiB / `--cache SIZE`, keeping active target even at `0`). `optimize.log` (`<= 5` MB)
memoizes [Coda passes per function](../../coda/graph/memo.md) (reset if corrupt or tool
changes).

An explicit dialect skips discovery. Naming a bare module can
still need the workspace. Native file builds with the default output and native
runs reuse the root rows under `.work/.config` when launched at the workspace
root. They save newly evaluated rows only after building the program and with
a nonzero cache budget. A custom `--out` could name the slot itself, so it
does not trigger this write.

`lyr run FILE... [-- ARGS...]` executes natively with live args/stdin/files via
[host module](../std/host.md) (e.g. `lyr run tests/stdlib/host/cat.lyr -- tests/stdlib/host/cat.txt`).
`--memory MIB` says how much memory the program has: a power of two from `16` to `65536`
MiB. Sizes up to `4096` MiB keep 4-byte addresses; sizes above `4096` MiB (`8192` to
`65536` MiB) use 8-byte pointers on 64-bit direct native targets without falling back to
the generator, and are refused upfront on 32-bit, WASI, component, or `--steps` builds.
Without it a program of the direct compiler has
[2,000 MiB](../coda/programs.md#large-blocks), and one of the
[generator](../generate/program.md) `256` MiB, or `15` MiB with
[other workers](../generate/turns.md#tasks-on-other-workers). The frames and the texts of
the program are a part of it, and so are those of its
[other threads](../coda/suspension.md#6-workers), 16 MiB for each. Pages that nobody uses cost nothing, but Linux does not start
a program of the generator with more than the machine has. `--generator MIB` accepts `16`
to `1024` MiB and takes the generator alone.

### What a program costs

`--stack KIB` enforces a [stack contract](../.x/spec/31-cost.md#stack-capacity): the lowerer
checks [worst-case frame bytes](../../coda/machine/README.md#the-bound-of-the-stack) + `32`
KiB exit headroom and rejects unbounded/exceeding programs with `N41`. With
[`--frame-room KIB`](../coda/recursion.md), the direct compiler reserves that recursion
room instead of `8` MiB while still checking physical bounds.

For a recursion beside frames, `--stack KIB` alone lets the direct compiler try `KIB` minus
`64` KiB as that room. The lowerer checks the machine stack against the full limit. A
processor whose calls need more stack than room gets half of it, down to an eighth of `KIB`.
If nothing fits, the generator tries the same limit. Limits below `128` KiB and units
without such a recursion go to the generator.

`lyr cost FILE OTHER` ([cli/cost.lyr](../cli/cost.lyr)) compiles both via the generator and
compares bytes (objects on macOS; exit `0` if identical, else sizes + exit `1`), proving
zero-cost abstractions (e.g. [R122](../../tests/elaboration/rules/evaluation/dictionary.lyr),
[R177](../../tests/elaboration/rules/products/forwarded.lyr)).

An explicit [exit](../.x/spec/30-execution.md#program-entry) controls status.
Uncaught `main` failure exits `1` (`main failed with oom`). A full generator text
or call stack exits `3` (about `1,900` small non-tail calls, tail self-calls
loop). Direct Coda stack overflow exits `2` (`Out of stack`) or `3` past
`130,000` calls beside `vec` or array. See the [Coda system](../../coda/system/README.md#how-a-program-ends).
The generator reports `N38`
([not yet](../generate/README.md#not-yet)) and `N39` ([limits](../generate/limits.md));
see [hello.lyr](../../tests/cli/hello.lyr), [cli/program.lyr](../cli/program.lyr), and
[generator speed](../generate/program.md#speed).

### Native block profiles

On Apple silicon macOS, build a Lyren unit twice to use observed block
frequencies in [register allocation](../../coda/machine/README.md#block-profiles).
For example, from the checkout root,

```sh
D=$(mktemp -d .work/train.XXXXXXXX)
src=.x/bench/awfy/permute.lyr
lyr build --profile-generate "$src" --out "$D/train"
"$D/train" < .x/bench/awfy/request.json 3>"$D/counts"
lyr build --profile-use "$D/counts" "$src" --out "$D/guided"
"$D/guided" < .x/bench/awfy/request.json
```

Check the training result and exit status before using the counts.
Descriptor 3 is reserved for one `N1` line. Standard output still belongs
to the program. A unit must fit one direct native request. Use these
modes separately from branch layout training.
They reject `--memory`, `--generator`, `--stack` and `--steps`, and do not
fall back to the generator. Keep the sources, toolchain and any `--frame-room` setting
the same for both builds. The cache key includes the training request
or the contents of the profile. Retrain after changing the code.
Unvisited functions retain their usual spill costs.

### Steps

A program that `lyr build`, `lyr run` or `lyr exec` makes of a source runs for as long as it
wants, so a watcher or a server needs no option. As the
[specification](../.x/spec/30-execution.md#native-programs-and-fuel) asks, no route emits a
charge or a test of fuel: direct Coda, [lifted programs](../generate/program.md#through-coda)
and the generator with `link`. The same holds for binaries of S0. Ctrl-C ends such a program
as any other one. [step_limits.lyr](tests/step_limits.lyr) runs loops past the limits that
`link` once gave.

`--steps N` measures a run. It ends the program after `N` billion steps, from 1 to 5,120,
with status 1:

```text
spin: Out of fuel after 5 billion steps
```

A step is an instruction of [B0](../bootstrap/b0/README.md), which only the process linker
counts, so `--steps` always takes the generator and that linker. It goes with `--memory`
or `--generator` and with no other option of `lyr build`. Each [worker](../compiler/backends/native/workers.md) has
`N` billion steps of its own, which may bring a second line. When the first thread has spent
its steps, a worker that waits for a line, a connection or a lock
[ends within half a second](../generate/turns.md#tasks-with-connections). One that computes
goes on until its own steps end. So the process always ends, but it does not stop all of its
threads at once yet, as the specification asks of a measured run.

These keep the limit of [five billion steps per MiB](../bootstrap/b0/README.md#memory): the
tools of `lyr`, configurations, suites in S0, and rules of [lint tasks](../lint/README.md) that
the process linker makes.

## Core Wasm libraries

`lyr build --wasm-core [--host-buffer BYTES] [--import-memory] [--js|--types] [--abi] [--names] FILE... [--out NAME.wasm]`
exports the last file's `{pub}` functions, `memory`, and `host_buffer()` (no `main`).
`--js` emits `NAME.js`/`NAME.d.ts` ([use](web/core.md#use-the-generated-module)); omitting
`--js` allows [reusing the buffer](web/core.md#reuse-the-instance-and-the-buffer) (`1` MiB
default); `--import-memory` imports [`env.memory`](web/core.md#supply-memory-at-instantiation);
`--abi` writes [`NAME.abi.json`](web/core.md#read-the-source-field-map); `--names` aids
[profiling](web/core.md#profile-internal-functions). Keep
[experimental bindings](wasm.md#choose-an-interface) and Wasm from one build together.

## Asynchronous Wasm

- [`lyr build --wasm-jspi --js`](web/jspi.md): single computation with numeric host calls
  on JSPI hosts (`run` returns a Promise for `main`'s number).
- `lyr build --wasm-poll [--workers] [--js|--types] FILE... [--out NAME.wasm]`: builds a
  resumable `poll` module (default `.work/next/NAME.wasm`; `--js` writes `NAME.js`/`.d.ts`;
  `--types` writes [raw declarations](web/poll.md#build-outputs)).
  `--workers` ([workers.md](web/workers.md))
  enables parallel numbered scopes with mutexes (`NAME.worker.js`); supports timers,
  [Promise imports](web/promises.md), and [file reads](web/files.md). Fixed memory/stacks
  (native sizing flags do not apply; see [hosting examples](web/poll.md)).

## Components

`lyr build --world WIT FILE... [--out PROGRAM]` emits a
[Component Model](https://component-model.bytecodealliance.org/) module directly (no
adapter/tool/`main`; default `.work/next/<file>.wasm`). Exports match `{pub}` functions of
the last file (`_` for `-`); unexported declarations are tree-shaken (`greet` + `add` =
`630` bytes; `add` alone = `96` bytes, no memory).

| Lyren | WIT |
| --- | --- |
| `bool`, `char`, `u8`/`u16`/`u32`/`u64`, `f32`/`f64` | Same names |
| `i8`/`i16`/`i32`/`i64` | `s8`/`s16`/`s32`/`s64` |
| `u33`–`u53`, `i33`–`i53` | `f64` (`jco` JS `Number`; non-integer/out-of-range e.g. `0.5`, `-1.0`, `9007199254740992.0` traps; `u64`/`s64` -> `BigInt`) |
| `string`, `str` | `string` |
| `vec t`, `slice t` | `list<t>` |
| `option t`, `result t e`, `(a, b)` | `option<t>`, `result<t, e>`, `tuple<a, b>` |
| `(x : a, y : b)`, records | `record` with these fields, of any name |
| Sums without payloads / with some | `enum` / `variant` with these cases, of any name |
| `a -> b -> c`, `(a, b) -> c` / `()` input / `()` result | `func(NAME: a, NAME: b) -> c` / `func()` / no result |
| `a -> b / fail e` | `func(NAME: a) -> result<b, e>` |
| `let f : a -> b / io` without a body | `import f: func(NAME: a) -> b;` |
| `a -> b / async`, `let f : a -> b / async, io` | `async func`, which [waits](../coda/world.md#functions-that-wait) beside other tasks |
| `receiver a -> ...`, `a -> sender b -> c / async` | `stream<a>` in, and `tuple<stream<b>, future<c>>` [out](../coda/world.md#streams-and-futures) |

The world defines its types between its functions, in any order, as
[shapes.wit](../../tests/compiler/wasm/world/shapes.wit) does for
[shapes.lyr](../../tests/compiler/wasm/world/shapes.lyr). [asks.lyr](../../tests/compiler/wasm/world/asks.lyr)
calls [functions of its world](../coda/world.md#functions-of-the-world), which can be those of
another component. Only `lyr build --world` knows who answers them, so `lyr check` reports such
an operation. `fail oom` is no part of a type: it ends the call with a trap.

`log` requires `import wasi:cli/stdout@0.2.0;` (and `async func` under `@0.3.0`). Current
limits: no flags, resources or interfaces of one's own; `<= 16` inputs; reachable unit must fit
[direct Coda](../coda/README.md) after [staging](../elaborate/stages.md) (else `N38`).
A failed `comptime` reports `N34` before emission. Libraries have a 1 MiB allocation cap
per call (overflow traps). A source with a handler, a provider scope or a function value that
can fail gets [the memory of a program](../coda/world.md#the-memory-of-a-program) instead,
with 64 MiB and `oom`. World type mismatches report `N40` with a suggested signature
([transcript](../../tests/compiler/wasm/world/transcript.txt), [cli/world.lyr](../cli/world.lyr),
[component compiler](../../coda/component/README.md)). Programs with `main` build WASI
commands via [`wasip1`/`wasip2`/`wasip3`](wasm.md#lyren).

A world with `export wasi:http/handler@0.3.N;` makes a [handler of HTTP
requests](../std/http.md#behind-a-host-of-wasi) of the `{pub} app` of the last file, which
has to state its type. Nothing else can be exported beside it. `lyr` joins `app` to
`env.std.http.handler` in a file of its own, the `wasi_http_handler.lyr` of a finding
([cli/http_handler.lyr](../cli/http_handler.lyr)).
