# Native compiler replay

Suite 0 builds the compilers and lowerers from the checked-in seed and proves
that they reproduce themselves. Suite 65 runs them on examples, limits, wrong
sources and images made by hand. Both run on Linux x86-64 from the repository
root. The runner starts a suite with two arguments.

```text
.runner-suite LOWER0 DIR
```

* LOWER0 is an executable B0-to-ELF lowerer. It receives one image on stdin
  with no arguments and writes the executable to stdout. The tests expect
  status 0 on success, status 1 with no stdout for malformed images, and
  empty stderr. Its machine code can differ from the Lyren backend's. Suite 0
  gets the checked-in seed. The others get `./lower`, the lowerer of the tree,
  because the seed gives a program of today about eight times the instructions.
* DIR is a private directory on an executable, writable filesystem. Paths may
  contain spaces. The caller owns cleanup. Use a fresh directory per run.
* A suite opens its own argv[0] to inspect the linked ELF. Children use execve
  with an empty environment. There is no PATH lookup. Only a program of the system
  gets [the search path](#programs-by-name).
* Success exits 0 and writes a line that ends in `passed` to stdout. Failure
  exits 1. Diagnostics go to stderr. A signal or spawn failure cannot satisfy
  an expected program trap.

If the binder rejects a suite before it runs, replay prints C0's code and
byte offset before `./bind exit 1`. The offset counts bytes of the joined unit.
For example, `E6@0` means the unit reached the [instruction limit](../../../lyren/bootstrap/c0/core/image.lyr).
The [runner tests](../reuse_tests.lyr) check a syntax error and an unknown name.

The suites build all their tools and fixtures from the repository inputs. They
need no prebuilt compiler, interpreter, external comparison utility, ELF reader
or system linker. The runner finds `mkdir`, `cp`, Bash and the tools for
[reusing passes](#take-passes-from-earlier-runs) in the
[system directories](../../../lyren/build/native/README.md#programs-of-the-system)
before looking on PATH. It passes each path as one argument. The
[lookup probe](../../../lyren/build/tests/programs.lyr) checks a decoy `mkdir`,
a program available only on PATH and a missing program.
The process bindings provide no chdir. Children inherit the
repository working directory and use redirected files inside DIR. The verified
tools stay in `DIR/fast` for the caller. Nothing is installed or published.

### Programs by name

A suite starts a program of the system as `from_system "mkdir" args`, see
[programs.lyr](programs.lyr). NixOS, for example, has only `env` in `/usr/bin`, so a path
such as `/usr/bin/find` fails there. The runner gives each suite one variable, PATH, with the
system directories and then the absolute entries of its own PATH. `from_system` hands it
to `env`, which looks the name up, and to the program itself, as `.x/join.sh` starts
`awk` and `sed`. The PATH may have up to 4,090 bytes. Programs that a suite tests get no
variable.

Some fixed paths are left: those of the emulators and of the C compilers, and those in
suites that run without this runner, such as [tools](../tools/). The runner also needs
the option `-C` of `env`, and some suites `--default-signal`. BusyBox has neither, so the
suites need GNU coreutils on Alpine, and a boot does not.

## Build

Use the [native process bindings](../../../lyren/build/native/). The
standalone host self-test has its own entry point and is excluded here.

Set BUILD and DIR to distinct, fresh directories.
[first_stage.sh](../../../.x/first_stage.sh) builds C0, the lowerer, the binder
and the linker from the seed. The runner starts the last three in the checkout.

```sh
LOWER0=lyren/bootstrap/b0/native/linux0.static
BUILD=$(mktemp -d)
DIR=$(mktemp -d)
bash .x/first_stage.sh "$BUILD"
ln -s "$BUILD"/{bind,link,lower} .
bash .x/join.sh --used tests/compiler/runner.lyr | ./bind | ./link > "$BUILD/replay"
chmod 700 "$BUILD/replay"
"$BUILD/replay" "$LOWER0" "$DIR" --only "0 65" 4
```

The runner, the reuse probe and the [suite 73 runner](../audit/README.md)
use `--used` to stay within the first binder's instruction limit. It keeps
the host bindings that the native linker needs. Suite 73 still builds both
proof replays from their full inputs.

For the runner, the binder emits [LRP7](../../../lyren/build/native/README.md#folders-links-and-facts-about-files)
with 33 little-endian import indices and the B0 image. Finding programs uses
the file bindings. The matching linker resolves those imports. Compiling
the runner as an ordinary program leaves the host traps in place.

On Apple silicon, use the native Mac compiler to build bind.b0 and link.b0
from the same sources. Lower each to a Mach-O object with the Mac lowerer
and link it with the platform linker. The resulting Mac bind and link can
perform the last two translations unchanged, producing the Linux test
ELF. Executing that ELF and testing its process bindings requires Linux.

## Run chosen suites

[suites.lyr](../suites.lyr) lists every native suite and
[schedule.lyr](../schedule.lyr) the suites whose files each one reads. The
runner builds a suite, starts it once those have passed and prints its output
whole. `--all LANES` runs every suite that needs no browser or emulator. With `--only` it runs the suites that you name and
those that they need, here the search page and the playground.

```sh
"$BUILD/replay" "$LOWER0" "$DIR" --only "15 34" 4
```

With `--but` it runs what `--all` runs except the suites that you name. The job `native` of
[CI](../../../.github/workflows/check.yml) has two runners. One takes the suites of `LONG`
with `--only` and the other takes `--but` with the same list, so a new suite runs without a
change there. The runner refuses a list with a suite that another one needs, or that `--all`
leaves out.

```sh
"$BUILD/replay" "$LOWER0" "$DIR" --but "64 69 70 75 95 97" 4
```

The number at the end says how many suites may run at once, from 1 to 64. The path of
a browser can follow it for [suite 61](../browser/), which runs only when you name it.
Take a fresh DIR for each run. It leaves the files of suite 15 in `DIR/suite-15`, and
suites with a name in the list use a directory of that name. It starts `./bind`, `./link`
and `./lower`, so remove these three links from the checkout afterwards.

### What runs first

A free lane takes the next suite by what CI has shown of it in [lyr.ci](../../../lyr.ci),
the time that it takes and how often it fails, as
[`lyr ci`](../../../lyren/ci/README.md#the-history) does with the steps of a task:

- **Half of the lanes**, rounded down, take the suite that holds up the end for the
  longest time. That is its own time and that of the suites that wait for it in a row.
- **The others** take the suite that is the most likely to fail by the second that it
  runs. A suite that others wait for counts as much as the best of these. Once half of the
  work has started, they choose as the first half does. Two suites take about a minute
  each, and until these end no other lane would start the next longest ones.

So the first failure shows within seconds on most runs, and a run without one still ends
about as soon as it can. After each suite the runner prints one line that says how it
went, such as `  Passed  suite 7 in 1677 ms`, from which `lyr ci --learn`
[renews the file](../../../.x/ci/README.md#renew-the-history).

A run goes on after a failure and leaves out only the suites that need the failed one.
With `--stop` behind the number of lanes, the first failure ends it. The runner then stops
the suites that still run and names them and those that did not start. The jobs of a pull
request do so. To see all failures there, run the job again with debug logging, or run
the suites here without `--stop`.

### Take passes from earlier runs

`--results FILE` behind the number of lanes adds a line to FILE for each pass of a suite
that [inputs.lyr](../inputs.lyr) lists, with the SHA-256 of all that the suite can see.
With `--reuse` as well, a suite whose line is already there does not run, and the runner
prints `  Reused  suite 69`.

```sh
"$BUILD/replay" "$LOWER0" "$DIR" --only "2 3" 4 --results "$BUILD/passes" --reuse
```

CI also builds [base_keys.lyr](../base_keys.lyr) in the base of a pull request, see
[base_keys.sh](base_keys.sh). After suite 0 it writes the lines of all suites that have a
key, as if they had passed. A suite with the same key in the merge says nothing new about
the pull request, so it does not run there. The push to main runs it. A suite that fails
on main can therefore look green in a pull request that does not touch it.

These suites run in a private copy of the files that `inputs.lyr` names. One
that opens another file fails, in every run and not only later. The key covers this copy,
the tools of suite 0 that the suite gets, its ordered source paths and the packages of the
system, as [reuse.lyr](../reuse.lyr) says. Of the processor it covers only whether that has
AVX2, which some suites ask for. The runner itself has no part in it, so give `scheme` in
`reuse.lyr` a new number when a suite starts in another way. FILE grows with each new pass.
Above 1 MiB it does not count any more, so keep its newest lines, as CI does.

Before computing any key or making the processor copies, the runner removes
`core`, `poll` and `command/*.mjs` under `tests/compiler/wasm` from the
private copy. The `components` job runs those host tests. The Lyren command
fixtures stay in the copy. Changes to the reference engine in
`tests/compiler/wasm/engine` still invalidate passes because Coda builds it.

The ordered paths come from the same `suite_files` call as the join. For
example, dropping `poll_process` from the board's host calls must invalidate
suite 81 even though the file is still in the tree. The runner scans the history
backwards for each suite and stops at the first row with its key. That row
must say exactly `KEY suite N` with the expected suite number
and a final line feed. A failed, malformed or truncated row with that key
supersedes the previous pass.

The machine tests (55 and 64) and the suites that enumerate graph modules
(86 and 89) use `DIR/tree`. It keeps every processor and every graph module,
including new files that no table mentions. The following suites build and
run in smaller copies. Each key covers the copy that the suite uses.

- Suites 2, 62, 80 and 82 share `DIR/cases`. They keep the wire, ownership
  and component tests.
- The component tests (83) and the Wire reader (85) build the component
  compiler. Their directory `DIR/components` adds `coda/component` to the
  same inputs as `DIR/cases`. When both directories are needed, the runner
  selects the graph fixtures once and links them into the second copy.
  Suite 84 builds the compiler in the checkout and always runs when selected.
- The [verifier](../coda/graph/verify.lyr) builds the SPIR-V compiler and
  shader examples. Only `DIR/tree-3` has `coda/spirv`, the selected sources
  from `lyren/std/shader`, `verify.lyr`, `team.lyr`, `kernels.txt`, `spirv.txt`
  and `spirv.hex`. The [trip controls](../coda/spirv/trips.coda) and their
  [expected bounds](../coda/spirv/trips.txt) also belong to this copy alone.
- The [graph runs](../coda/graph/runs.lyr) (51) use `DIR/tree-51`. After
  selecting the same fixtures as `DIR/cases`, the runner adds six tables
  for the scenario audit. It searches the text of `machine/refused.txt`,
  `next/cases.txt` and the four tables read by
  [`pass_requests`](../coda/graph/modules.lyr) for scenario names. It
  does not run the modules named only in those tables.
- The [pass tests](../coda/graph/README.md#passes) (52) also read the four
  request tables. Only `DIR/tree-52` has `passes.lyr`, `forward.lyr`,
  `scaled.lyr`, the packages `masks` and `scales` and the counts and
  comparisons in `steps.txt`, `remaining_steps.txt` and `scaled.txt`.

These copies keep only x64 under `coda/arch` and only the wrapper and
stack size tables from the machine tests. Each collects graph module names
from its own remaining tests. A module named only by a machine table can
therefore change without invalidating any of these passes.

The [Linux targets](../coda/linux/README.md) and the [board](../coda/board/README.md)
each build and run in `DIR/tree-N` for suite N. This includes the x64 programs
and vectors (69 and 87) in the native job. Each key hashes the same directory
that the suite uses. It has only that processor
under `coda/arch` and only the wrapper and stack size tables from the machine
tests. Processor trees keep the wire writers `builder.lyr` and `literals.lyr`.
They omit the other wire tests and the ownership and component tests before
collecting graph module names. Fixtures used only there stay out of the processor
keys and working directories. These views share files by hard link inside DIR.
Keep the inputs read-only and write outputs in the suite directories.

Suites in the smaller copies open graph modules by name. The runner keeps
every module named by a word in the remaining Coda tests, even in comments. Use a
literal name of letters, digits and underscores in a table or the suite.
A missing input fails when the suite tries to read it. Keep any new suite
that discovers files by listing the directory on `DIR/tree`.

Only when a selected suite needs modules of the full dialect does the runner lower
the shared modules once into `DIR/lowered`. Suite 52 gets `DIR/pass-tools/lowered`
instead. It holds hard links to the shared S0 and the S0 of `masks` and `scales`.
Each key covers the same directory that the runner copies beside that suite's
tools as `lowered`. A change to the parser, checker or writer runs the suite
again only if it changes one of those texts. A unit that needs another module
fails because `.x/join.sh` finds no writer. Add the module to `full_modules`
or `pass_modules` in [inputs.lyr](../inputs.lyr).

The native job runs [reuse tests](../reuse_tests.lyr) with suite 2 alone and
with a selection of other suites. Run `plain` before `first` to record the
passes. The latter also assembles the source tree for the edit tests.
The remaining probes run in groups of up to six. They read the same passes,
and each has its own working directory. The malformed-row probe edits a
private copy. The job collects each status and prints the logs in probe order.

Changing the writer keeps all passes until its S0 changes. Changing
`passes.txt` invalidates suites 51 and 52. Editing
`next/cases.txt` invalidates only suite 51. Changing `forward.lyr` or the S0
of `masks` invalidates only suite 52. Changing the SPIR-V compiler and kernel cases
invalidates only suite 3. Changing shared S0 also invalidates processor passes.
Editing the component compiler invalidates suites 83 and 85. The Wire writer
(86) keeps its pass because it never builds that compiler.

The probe also changes an AArch64 source and adds a fixture named only by the
machine tests. Suites 55, 64, 74, 86, 88 and 89 lose their passes. The suites
in `cases`, the verifier, pass tests, RISC-V and x64 keep theirs. Adding an
unlisted module alone also invalidates suites 86 and 89. Editing the x64
register bank invalidates suites 69, 82, 85 and 87 and leaves the other
processors alone. Changes to the ownership and wire tables invalidate suite 2
while the processor and board passes survive. Editing the shared graph fixture
`basics.coda` invalidates suites 2, 3, 52 and all five processor passes in the
probe. The test of malformed rows fills the results file to the 1 MiB limit.

Only the jobs of a pull request reuse passes, those of main. Main runs every suite. If one
fails there whose key has a pass, the log says so: either it does not always pass or its
key lacks something. Another line in FILE then takes back this pass until the suite passes
again. A run again with debug logging reuses nothing.

To add a suite, it must need only suite 0, and no other suite may need it. Put its number
and the files that it reads into `inputs.lyr`. If a unit of it takes in a module of the
full dialect, put the number into `takes_lowered` as well. Compare what it prints with a
run from before, since a suite that lists a directory passes with fewer files too.

### Run one suite again

The directory of a suite keeps its program and every file that it reads, so you
can run it again without the others. After a change, build it first. A row of
[suites.lyr](../suites.lyr) names the root file of its suite, which imports the
others, here for suite 53.

```sh
bash .x/join.sh tests/compiler/std/replay.lyr |
    "$BUILD/bind" | "$BUILD/link" > "$BUILD/suite"
chmod 700 "$BUILD/suite"
"$BUILD/suite" "$LOWER0" "$DIR/suite-53"
```

`DIR/suite-69/lowered` keeps the S0 of the modules of the full dialect, here for suite 69.
After a change of one of them, start the runner again instead.

A row with several files belongs to an older suite, which imports nothing. The
runner leaves the list of them in `DIR/suite-7/.runner-source.files`, here for
suite 7. Give that list to `.x/join.sh`.

### Tools of the other suites

Suite 0 proves its compilers and lowerers as plain programs, whose lowerer the
seed can start. A plain program calls the system for each byte that it reads or
writes. The other suites run these tools thousands of times, so they get faster
ones of the same names. [fast.lyr](fast.lyr) lowers the same images with the
lowerer of the [workspace tools][filters] and leaves the programs in `DIR/fast`.
A compiler that is made this way reads a byte of source in 0.07 instead of
4.5 microseconds.

The fast tools are no part of the proof. Each one must write the same bytes as
a proved one: the compilers for the source of C0, `lyrenc` for its own source and
`lower3` for its own image. The compilers must also reject a source with the same
words. Otherwise suite 0 fails, says which tool it was, and no suite that needs a
tool starts. `c1` and `lower1`, the first generation of the tree, stay as they are.

The [direct compiler](fast.lyr) has to read its own source in suite 65.
The full unit exceeds the 122,879 bytes it reads. Suite 0 joins the
[original files](../core.lyr) as `direct-full.lyr` and runs
[`dense`](../../../.x/first_stage.sh) once to make `direct.lyr`.
Starting with `core_path` would halve indentation twice and could put a
continuation at the column of the previous step. Before either lowerer
runs on the image, plain C0 on the short source and wide C0 on the full
source must give identical B0. Both self-builds still use `direct.lyr`.

## Coverage and failure diagnosis

Both suites are lists of phases. The parent forks and waits for one phase at a
time. Each child starts from the small parent arena. This keeps large image
construction and byte comparisons within the per-process arena and instruction
limits. Suite 0 has these phases, listed in [main.lyr](main.lyr).

| Phase | Checks |
| --- | --- |
| 0 | Inspect the runner. Lower compiler.b0, reconstruct both reference B0 images from source, then build the first pair with the Lyren backend. |
| 1–2 | Rebuild both B0 images and both ELFs twice. Compare each generation with the original bytes. |
| 3 | Make the [tools of the other suites](#tools-of-the-other-suites) and compare what they write with what the proved ones wrote. |

Suite 65 has the others, listed in [behavior.lyr](behavior.lyr). Inspect the
reported phase there and the retained files in `DIR/suite-65`.

| Phase | Checks |
| --- | --- |
| 0–2 | Build the direct compiler and the checker as plain programs, reproduce the compiler twice and the checker with the final compiler. |
| 3 | Compare the initial and final tree builds. Check examples, compare staged and direct ELFs, run exact output, EOF and division traps. |
| 4–5 | Accept a fragment in check mode, reject it in executable mode, verify exact diagnostics, and test 65,535, 65,536, 122,879 and 122,880 source bytes. |
| 6–8 | Run raw B0, an 8,193-byte binary stream and decimal probes through both lowerers. Reject invalid headers, records, targets and lengths before any ELF bytes. See the case index in DIR/case. |
| 9 | Exercise all 17 binary slot selectors, including aliasing, stack peaks and interior entry. |
| 10 | Exercise all opcodes, both stacks at 4,096 entries and beyond, long branches at 65,536 records, observable writes before traps and malformed tails. Run an image with one record more. |
| 11 | Check fused frame paths and the fixed native budget exactly at Halt, one instruction short and two short. |
| 12 | Rebuild the packer, digit and decimal images, verify the decimal listing and reject malformed word pairs with exact output prefixes. |
| 13–21 | Check all 256 input bytes, EOF, non-digit suffixes, integer limits and leading zeroes. Compare emitted records and observe the native value with Eq and Write. |
| 22–25 | Inspect slot fuel, interior targets, stack checks, branch displacements, every opcode block, fallback after mutations, and exactly 4,092 live operands. |
| 26–28 | Compare unary overloads with explicit calls, run the full byte domain and deep tail recursion, check 32 rejections on three paths and verify type facts and diagnostic output. |
| 29–30 | Verify lint opt-in, recovery, stable layout, L6 text and JSON and the E55 overload hint. |
| 31–33 | Compare the compatibility and build models, and trap on a modified finite reference. |
| 34 | Check declaration visibility. |
| 35 | Compile one unit to the same image with C0 and the wide compiler, and test the latter at 2,883,583 and 2,883,584 source bytes. |
| 36 | Test the wide compiler at 585,982 and 585,983 tokens. |
| 37 | Run a program of about 220,300 instructions from the wide compiler. Its last function has nested blocks behind more than 220,000 tokens. |
| 38 | Compile a unit to 652,400 instructions with the wide compiler, and reject one that passes its limit of 653,000. |
| 39 | Test the wide compiler at 16,384 and 16,385 names. |
| 40 | Fill both symbol tables with aliases that wrap past the last slot. Check the duplicate declaration, then exhaustion at the root and at an alias. |

In phases 9 and 11, [the runner](behavior.lyr) joins four C0 sources with
`slot_cases.lyr` or `darwin_frame_cases.lyr` using [`--used`](../../../.x/used.awk).
This keeps the generators below the 122,879-byte input limit of plain C0
as cases are added. The compiler builds and source-limit tests still take
their full inputs.

The existing darwin_cases.lyr and darwin_frame_cases.lyr are portable B0
fixture generators. On Linux the runner builds and runs them as Linux
executables. The selector file records the last generated case. The
fixed-budget fixtures X, Y and Z replace a self-jump and command-line
fuel tests. They distinguish output before a trap from a trap before
output. Executable failures must have exactly the expected prefix and
empty stderr. Invalid source must emit only its diagnostic on stdout.

The ELF inspector checks the actual file length, ELF64 encoding, machine,
entry, program header count, two LOAD mappings and non-executable GNU_STACK
for the runner and all executables built by the Lyren backend. The exact
table rules out an interpreter, dynamic dependencies and writable code.

## Two generations

Suite 0 compares the bytes of the compilers and lowerers of each generation.
[generations.lyr](generations.lyr), suite 57, compares what two generations do
with the same sources. It needs the files of suite 0 in DIR.

| Generation | Compiler | Lowerer |
| --- | --- | --- |
| First | `c1` | `lower1`, built from [lower_entry.lyr][plain] by suite 0 |
| Last | `c3` | `compact`, built from [filter_entry.lyr][filter] by suite 0 |

The first lowerer gives each instruction a block of 64 bytes and moves one byte
per system call. The last one is the one of the [workspace tools][filters]. It
packs the instructions, branches directly and buffers both streams. So the
programs of the two generations have different machine code, and the suite fails
if they are the same.

Each generation builds the printer of public types, the reader of test suites
and three suites. Both images of a program must be equal. Then both programs
read the same input and must end with the same status and the same bytes.

* The printer reads the [dispatch example](../clauses/dispatch.lyr), whose
  types are in [facts.txt](../clauses/facts.txt), four more sources with the
  compiler itself among them, and one that C0 rejects.
* The reader translates three suites and rejects a broken one. Two of the
  suites pass. The third has a wrong expectation and exits 1.

Both generations start from `compiler.b0`. Their agreement says nothing about
where that image or the seed came from. That needs the
[independent review](../../../lyren/bootstrap/b0/native/README.md#verify-the-mac-object).

[plain]: ../../../lyren/compiler/backends/native/lower_entry.lyr
[filter]: ../../../lyren/compiler/backends/native/filter_entry.lyr
[filters]: ../../../lyren/compiler/backends/native/README.md#file-filters-on-linux-x86-64
