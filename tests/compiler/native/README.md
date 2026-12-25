# Native compiler replay

Suite 0 builds the compilers and lowerers from the checked-in seed and proves
that they reproduce themselves. Suite 65 runs them on examples, limits, wrong
sources and images made by hand. Both run on Linux x86-64 from the repository
root. The runner starts a suite with two arguments.

```text
.runner-suite LOWER0 DIR
```

* LOWER0 is the executable B0-to-ELF seed. It receives one image on stdin
  with no arguments and writes the executable to stdout. The tests expect
  status 0 on success, status 1 with no stdout for malformed images, and
  empty stderr. Its machine code can differ from the Lyren backend's.
* DIR is a private directory on an executable, writable filesystem. Paths may
  contain spaces. The caller owns cleanup. Use a fresh directory per run.
* A suite opens its own argv[0] to inspect the linked ELF. Children use execve
  with an empty environment. There is no PATH lookup.
* Success exits 0 and writes a line that ends in `passed` to stdout. Failure
  exits 1. Diagnostics go to stderr. A signal or spawn failure cannot satisfy
  an expected program trap.

The suites build all their tools and fixtures from the repository inputs. They
need no prebuilt compiler, interpreter, external comparison utility, ELF reader
or system linker, only `/bin/bash` for the script that joins a unit and
`/bin/mkdir`. The process bindings provide no chdir. Children inherit the
repository working directory and use redirected files inside DIR. The verified
tools stay in `DIR/fast` for the caller. Nothing is installed or published.

## Build

Use the [native process bindings](../../../lyren/build/native/). The
standalone host self-test has its own entry point and is excluded here.

Set LOWER0 to the supplied seed path and BUILD and DIR to distinct, fresh
directories. Check each command before using its output.

```sh
LOWER0=lyren/bootstrap/b0/mlir/linux0.static
BUILD=$(mktemp -d)
DIR=$(mktemp -d)
C=lyren/bootstrap/c0/core
N=lyren/compiler/backends/native

sed '/^[[:space:]]*\/\//d' "$C"/{layout,lexer,modules,image,signatures,expressions,variants,emit,clauses}.lyr "$N/process_entry.lyr" > "$BUILD/bind.lyr"
bash .x/join.sh "$N"/{process_table,linux_{x64,code,records,segments,threads,process}}.lyr | sed '/^[[:space:]]*\/\//d' > "$BUILD/link.lyr"
bash .x/join.sh tests/compiler/runner.lyr > "$BUILD/replay.lyr"

"$LOWER0" < "$C/compiler.b0" > "$BUILD/c0"
chmod 700 "$BUILD/c0"
"$BUILD/c0" < "$BUILD/bind.lyr" > "$BUILD/bind.b0"
"$BUILD/c0" < "$BUILD/link.lyr" > "$BUILD/link.b0"
"$LOWER0" < "$BUILD/bind.b0" > "$BUILD/bind"
# LOWER0 refuses the linker, which asks for more than one MiB of memory.
cat "$N"/{linux_x64,lower_entry}.lyr | "$BUILD/c0" | "$LOWER0" > "$BUILD/lower"
chmod 700 "$BUILD/lower"
"$BUILD/lower" < "$BUILD/link.b0" > "$BUILD/link"
chmod 700 "$BUILD/bind" "$BUILD/link"
"$BUILD/bind" < "$BUILD/replay.lyr" > "$BUILD/replay.lrp"
"$BUILD/link" < "$BUILD/replay.lrp" > "$BUILD/replay"
chmod 700 "$BUILD/replay"
ln -s "$BUILD/bind" "$BUILD/link" .
"$BUILD/replay" "$LOWER0" "$DIR" --only "0 65" 4
```

The binder emits LRP2, fifteen little-endian import indices and the B0 image.
The matching linker resolves those imports. Compiling replay.lyr as an ordinary
program leaves the host traps in place.

On Apple silicon, use the native Mac compiler to build bind.b0 and link.b0
from the same sources. Lower each to a Mach-O object with the Mac lowerer
and link it with the platform linker. The resulting Mac bind and link can
perform the last two translations unchanged, producing the Linux test
ELF. Executing that ELF and testing LRP2 process behavior requires Linux.

## Run chosen suites

[suites.lyr](../suites.lyr) lists every native suite and
[schedule.lyr](../schedule.lyr) the suites whose files each one reads. The
runner builds a suite, starts it once those have passed and prints its output
whole. CI gives it `--all LANES`. With `--only` it runs the suites that you
name and those that they need, here the search page and the playground.

```sh
"$BUILD/replay" "$LOWER0" "$DIR" --only "15 34" 4
```

The number at the end says how many suites may run at once, from 1 to 64. A path
can follow it: clang for suite 2 or a browser for [suite 61](../browser/), which
runs only when you name it. Take a fresh DIR for each run. It leaves the files of
suite 15 in `DIR/suite-15`, and suites with a name in the list use a directory of
that name. It starts `./bind` and `./link`, so remove these two links from the
checkout afterwards.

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
tool starts. `c0` and `lower` come from the seed and stay as they are.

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
| 10 | Exercise all opcodes, both stacks at 4,096 entries and beyond, long branches at 65,536 records, observable writes before traps and malformed tails. Run an image with one record more, which the seed rejects. |
| 11 | Check fused frame paths and the fixed native budget exactly at Halt, one instruction short and two short. |
| 12 | Rebuild the packer, digit and decimal images, verify the decimal listing and reject malformed word pairs with exact output prefixes. |
| 13–21 | Check all 256 input bytes, EOF, non-digit suffixes, integer limits and leading zeroes. Compare emitted records and observe the native value with Eq and Write. |
| 22–25 | Inspect slot fuel, interior targets, stack checks, branch displacements, every opcode block, fallback after mutations, and exactly 4,091 live operands. |
| 26–28 | Compare unary overloads with explicit calls, run the full byte domain and deep tail recursion, check 32 rejections on three paths and verify type facts and diagnostic output. |
| 29–30 | Verify lint opt-in, recovery, stable layout, L6 text and JSON and the E55 overload hint. |
| 31–33 | Compare the compatibility and build models, and trap on a modified finite reference. |
| 34 | Check declaration visibility. |
| 35 | Compile one unit to the same image with C0 and the wide compiler, and test the latter at 655,359 and 655,360 source bytes. |
| 36 | Test the wide compiler at 163,838 and 163,839 tokens. |
| 37 | Run a program of about 100,300 instructions from the wide compiler, more than the seed takes. |
| 38 | Compile a unit to 259,300 instructions with the wide compiler, and reject one that passes its limit of 260,000. |
| 39 | Test the wide compiler at 8,192 and 8,193 names. |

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
| First | `c0`, which the seed translated | LOWER0, the seed, or `lower` for the reader of suites |
| Last | `c3` | `compact`, built from [filter_entry.lyr][filter] by suite 0 |

The seed gives each instruction a block of 64 bytes and moves one byte per
system call. It refuses the reader of suites, which asks for 2 MiB, so `lower`
takes that one: the seed's translation of the ordinary lowerer, whose programs
move one byte per system call, too. The last lowerer is the one of the
[workspace tools][filters]. It packs the instructions, branches directly and
buffers both streams. So the programs of the two generations have different
machine code, and the suite fails if they are the same.

Each generation builds the printer of public types, the reader of test suites
and three suites. Both images of a program must be equal. Then both programs
read the same input and must end with the same status and the same bytes.

* The printer reads the [dispatch example](../clauses/dispatch.lyr), whose
  types are in [facts.txt](../clauses/facts.txt), four more sources with the
  compiler itself among them, and one that C0 rejects.
* The reader translates three suites and rejects a broken one. Two of the
  suites pass. The third has a wrong expectation and exits 1.

The seed rejects a program that asks for more than one MiB of memory. So the
printer, the reader and the three suites have to do with that.

Both generations start from `compiler.b0`. Their agreement says nothing about
where that image or the seed came from. That needs the
[independent review](../../../lyren/bootstrap/b0/native/README.md#verify-the-mac-object).

[filter]: ../../../lyren/compiler/backends/native/filter_entry.lyr
[filters]: ../../../lyren/compiler/backends/native/README.md#file-filters-on-linux-x86-64
