# Native Wasm replay

On Linux x86-64, follow the [native runner](../native/README.md#build)
from the repository root with `--only "4" 2`. The runner starts suite 0 first
and copies its `c0-wide` into the Wasm directory. Only the configure front end
needs it. The nine files of C0 together with the root selector exceed the
[plain compiler's source limit](../../../lyren/bootstrap/c0/core/README.md#units-with-more-tokens).
The suite compiles the joined sources of all its tools directly.

The suite builds C0, both Wasm emitters, the reference engine, the constant
folder, the probe with the static reader, the configure front end and the planner
once. The
[lowerer of the workspace](../../../lyren/compiler/backends/native/README.md#file-filters-on-linux-x86-64)
makes these tools. The first lowerer (`LOWER0`) starts its build and makes
the programs of the cases. The suite forks one worker at a time to isolate
the arena and stdin. All child tools execute natively. Only the runner
needs LRP2 imports.

A successful run exits 0 and prints `native Wasm replay passed`. Wrong argument count
exits 2. Failures exit 1. Case 0 is tool preparation. Inspect the
reported case, `DIR/tool.err`, and the last relevant files in `DIR` such
as `data.b0`, `core.wasm`, `command.wasm`, `native.out`, `repeat.wasm`,
`run.wasm`, `engine.in`, `engine.out`, `reader.in`, `reader.out`,
`request` and `response`. The reader writes a byte mismatch to
`reader.out`. Paths are reused between cases.

## Build and run on Linux

To run just the Wasm replay by hand, use Bash at the repository root on
Linux x86-64. Start with a fresh private directory on a filesystem that permits
execution. Keep the standard descriptors open. The arguments of `replay` are
the first lowerer and the run directory (`DIR`). Build the wide compiler with
the filter from the [first stage](../../../.x/first_stage.sh) and put it in
the run directory.

```bash
set -euo pipefail
H=lyren/build/native
C=lyren/bootstrap/c0/core
N=lyren/compiler/backends/native
T=tests/compiler/wasm
mkdir -p .work/wasm
D=$(mktemp -d .work/wasm/run.XXXXXX)
bash .x/first_stage.sh "$D"
mkdir "$D/run"
bash .x/join.sh "$C"/{layout_wide,lexer,modules,image,signatures,expressions}.lyr \
    "$C"/{variants,emit,clauses,b0_entry}.lyr |
    "$D/c0" | "$D/filter" > "$D/run/c0-wide"
chmod 700 "$D/run/c0-wide"

bash .x/join.sh "$N"/{process,host_process}.lyr "$H/host.lyr" \
    tests/compiler/{core,memory,native/{texts,programs,cases},folding/cases}.lyr \
    "$T"/{cases,executions,sequences,profiles,observe,replay}.lyr > "$D/replay.lyr"
"$D/bind" < "$D/replay.lyr" > "$D/replay.lrp"
"$D/link" < "$D/replay.lrp" > "$D/replay"
chmod 700 "$D/replay"
"$D/replay" "$D/lower" "$D/run"
```

The binder produces LRP2 with 15 import indices followed by B0. The
process linker resolves those imports. Ordinary C0 compilation of
`replay.lyr` would leave traps in the host entry points. No other test
harness or host self-test entry belongs in this translation unit.

## Cases

| IDs | Assertions |
| --- | --- |
| 1–8 | All 20 opcodes, eight constant boundaries, 28, 117–121, 127 and 128 records |
| 9–15 | Element indices and vector counts around 16,384 |
| 16–17 | One Halt and 81,920 Halts, both enabled by default |
| 18–19 | Signed 1 MiB guard and Load at 1,048,576 and 1,048,575. Native and both modules in the engine trap and halt respectively with empty output |
| 20 | Jump, Zero and Call to PC 81,919 in a full table |
| 21 | Compile tree.lyr, run it natively and in the engine for byte 0x41 and compare two full emissions per target |
| 22–33 | All original malformed inputs including dead instructions and 81,921 records |
| 34–43 | Short and corrupt magic, partial records, high operands, bad final target and one excess byte. This byte and the 81,921 records of 33 leave the line `image limit`, the other images no output |
| 72–75 | Real root, bootstrap and compiler records, evaluated as the driver does. Exact planner selectors W, 1, 2 and 3, flags and example path |
| 76–83 | A returned value, a repeated call, recursion, a return past the image, an empty return, two results across two returns, division by zero and a Write of EOF |
| 84–87 | 4,096 return addresses and 4,097, then 4,096 operands and 4,097 |
| 88–95 | C0's load of a slot by Const and Call, which lowers as one whole call, by Jump with no saved address and by a Call with no offset, at depths 4,092 and 4,093, at addresses 0xffffc and 0xffffd, and a near copy that must stay record by record |
| 96–102 | The store in a slot then the load, the word that it leaves at 12, an offset of 13 where the copy reads what it wrote, a slot past the memory, a store with no value, and depths 4,092 and 4,093 |
| 103–107 | The move of the frame pointer: up and down, to 65,535, to 65,536, to 0 and below 0 |
| 108–113 | A near move that must stay record by record, a Jump into the Call after a whole call, a move at depths 4,093 and 4,094, and a move that ends the image, whole and without its Return |
| 114–118 | Whole calls of the load and the store after 4,095 and 4,096 return addresses, where the Call would find no room for its own, and a Call of the load's second record, which must stay an ordinary Call |
| 119–122 | The check of an index below the length and at it, and at depths 4,090 and 4,091 |
| 123–124 | Constants on both sides of every signed LEB width, positive and negative, written as four bytes each, and a Jump, Call and Zero to targets 8,192, 63, 8,191 and 64 in an 8,195-record image |
| 125–139 | Fuel runs in the engine: the programs of cases 76, 88, 97, 103 and 119 with a budget on each side of a Write and the Halt |
| 140 | Compile [calls.lyr](calls.lyr) with C0: a pair and three result words, a bytes argument, three arguments, a self tail call, recursion, a sum result, bool results of mutually recursive calls, calls as the arguments of a call, a bytes result and 50 nested frames. It writes `ABC{DEF?HIJYN@K(` natively and as both modules in the engine, and both modules pass the static reader |
| 141 | A Jump past the Const that does a whole call into its Call, with another offset pushed: the Call stays an ordinary Call and reads that offset |
| 142–143 | A check whose Zero leads to Halt, and one whose Zero leads to a load of the last byte. Both must stay record by record |
| 144–147 | The index that the check leaves at 4, a check without a base, and its Call after 4,095 and 4,096 return addresses |
| 148–149 | A load of offset 65,535 and of 65,536 from the highest frame pointer. Only the first is a whole call |
| 150–171 | The [scalar cases](../folding/cases.lyr) before and after constant folding, as both a core module and a WASI command |

[Cases](cases.lyr) build the fixtures and independently classify B0 before
either emitter sees it. [Executions](executions.lyr) hold the execution
cases.
Both emitters must reject malformed B0 with exit 1 and empty stderr.
Only cases 33 and 43 write `image limit` and LF. The others write nothing.
Signals and launch errors fail the test. Malformed fixtures never reach
the native lowerer.

[The streaming reader](module.lyr) and the [bodies](bodies.lyr) that it
expects run in the probe, as on Darwin below: the replay sends `w` or `i`,
the image's length, LF, the image and the module, and requires exit 0 with
no output. The reader checks the module header, section order and lengths,
canonical unsigned LEBs, types, imports, function signatures, table, memory,
globals, exports, every element index, every body length and instruction
sequence, WASI iovec data and exact EOF. It decodes each signed immediate
against the B0 operand and rejects any encoding with a redundant last byte.
The guard check belongs to the address helper itself.
[sequences.lyr](sequences.lyr) spells the four helpers of C0 from the pieces that
the calling convention names. The fixtures place them, and the reader expects a
whole call exactly from a Const just before a Call of one of the first three,
which leaves that Call ordinary, and from a Call of the check. It spells the
shared functions 9 to 12 for them. These assertions deliberately pin this
emitter's encoding. A
change to another valid encoding may require updating expectations. Only the
probe links the reader, so the replay's unit stays well within what C0
reads.

[Plans](profiles.lyr) cover all four selectors. Preview 2 and 3
use the same Preview 1 core before external adaptation. This suite checks
the two core binaries and planning. It does not package components. The
[configuration suite](../build/modules/rules.lyr) checks what a profile may
permit and forbid. A case keeps its ID, and none has the IDs from 44 to 71.

## Execution in the reference engine

Cases 18, 19, 21, 76 to 124 and 140 to 149 run each program three ways: natively
through `LOWER0`, and as the wasm1 module and the WASI command in the
reference engine. All three must give the status and output that the
case states from the B0 draft. Halt is status 0 and a trap status 1. The
execution cases in [executions.lyr](executions.lyr) centre on Call and Return: values
left on the operand stack, nested and recursive calls, returns past the
image or with no saved address, both 4,096-entry stacks, and the whole calls
of C0's helpers at each boundary of their single-function lowering. Both
modules of every execution case also pass the static reader, which knows
where a helper starts.

For each scalar case the replay runs [fold](../../../lyren/compiler/opt/fold.lyr)
and compares `folded.b0` with the exact image from suite 21. It runs both
`data.b0` and `folded.b0` through both emitters and checks each execution
against the case's status and output. Cases 160 and 161 must write `!`
before trapping on division or remainder by zero.

The engine is [engine.lyr](engine/engine.lyr) with the modules beside it. It
shares no code with the emitters and knows nothing about B0 or Coda. It decodes
MVP modules with code for all four types, one table, one memory, mutable globals and
the env or WASI Preview 1 byte imports, also as the module of
[a component](../../../coda/component/README.md) names them, then calls the `run` or `_start`
export. `proc_exit` ends a run like a return. The module `host` is for tests of imports:
`same`, `wide`, `single` and `double` give back their `i32`, `i64`, `f32` or `f64`, and `back`
calls the export `back`, which
gives an `i32`. Each [type record](engine/layout.lyr) holds up to 16 parameters
and 30 results. The [task cancellation case](../coda/next/task_programs.txt)
`task_works_fail` needs 18 results to carry the outcomes of three attempts.
Beyond the MVP the engine knows functions with several results, `return_call`, `return_call_indirect`,
`memory.copy`, `memory.fill`, `i32.extend8_s` and `i32.extend16_s`, and the
[atomic instructions](engine/atomics.lyr) of the proposal for threads but those that wait and wake,
on a memory that is not shared. Decoding checks every body before
anything runs: each opcode is one the engine executes, immediates end
inside the body, blocks nest, and indices of locals, globals, functions
and types exist, and an `else` follows its `if`. A loop can have a type with one input and
no result. `br_table`, other blocks with the number of a type, rotations,
`ne`, `gt`, `ge`, `abs`, `neg`, `ceil`, `floor`, `trunc`, `nearest`, `min`, `max` and
`copysign` of floats, and the other MVP opcodes are refused rather than guessed.

[floats.lyr](engine/floats.lyr) computes floats with words. A NaN that an operation makes has
its sign set there, so its bits are `ffc00000` or `fff8000000000000`. The standard permits
this and other choices, and a compiler that promises one NaN has to see to it.

Its input is the module size in decimal, LF, the module, then the guest's
standard input. It writes the guest's output, then one outcome letter,
ten decimal digits counting executed instructions and LF, and halts.
A size line such as `72 main -4` invokes the named export with these
inputs instead, and an H line is then followed by a line with its results.
An i64 is written as two signed numbers, its low and its high half. A float is written as
its bits, like the word of the same width. A `*` in front of an
export without inputs runs it twice in one instance, and the lines tell the second end. The
[suites of Coda](../coda/README.md) use this form.

| Letter | Outcome |
| --- | --- |
| H | The export returned |
| T | The guest trapped: unreachable, a memory or table bound, a null or mistyped table entry, a zero divisor, or the smallest number divided by -1 |
| U | Unsupported or invalid input, module or instruction |
| L | An engine limit: 180,000 instructions, a host transfer of 1 MiB, or capacity for values, calls or memory chunks |

Output written before the outcome stays in place, so a trap after a
Write still shows the byte. The engine costs 20,000 to 30,000 B0
instructions per Wasm instruction, so its instruction budget keeps it
below its own native budget. That budget ends a run long before a guest
could spend its five billion units of B0 fuel. The 81,920-record images
exceed the budget and run only natively. The tree example takes about 70,000
instructions as wasm1.

Cases 125 to 139 observe fuel exhaustion instead. Each lowers the
program of case 76, 88, 97, 103 or 119 (execution cases 0, 12, 21, 27 and 43 in
`fuel_case`) to both modules, replaces the run loop's
`i64.const` of five billion, the only one in either module, with a few
units in the same five LEB bytes, and runs it in the engine. Every B0
record costs one unit, so a program traps at the first record that
finds none left, after the output written before it. The budgets sit
on both sides of a Write and the Halt, after a plain Call and Return and a
whole call of each helper. A body that charged one record too many or too few
would move a byte of output. These runs are engine-only, because LOWER0's budget is
fixed.

## Native Apple silicon checks

Use Bash at the repository root after `./x boot`. Set `H`, `N` and `T` as in
[the Linux recipe](#build-and-run-on-linux). [probe.lyr](probe.lyr) replaces the
Linux entry and uses ordinary stdin/stdout. C0 drops unreachable imports.

```bash
set -euo pipefail
tools=$(dirname "$(cat .work/boot-path)")/workspace-tools
MAC_C0="$tools/c0"
MAC_LOWER="$tools/darwin_arm64"
mkdir -p .work/wasm
D=$(mktemp -d .work/wasm/mac.XXXXXX)
W=lyren/compiler/backends/wasm
SDK=$(/usr/bin/xcrun --sdk macosx --show-sdk-path)
bash .x/join.sh "$N"/{process,host_process}.lyr "$H/host.lyr" "$T/cases.lyr" \
    "$T"/{executions,sequences,bodies,module,profiles,probe}.lyr > "$D/probe.lyr"
bash .x/join.sh "$W/wasm1.lyr" > "$D/wasm1.lyr"
bash .x/join.sh "$W/wasi1.lyr" > "$D/wasi1.lyr"
bash .x/join.sh lyren/build/plan.lyr > "$D/plan.lyr"
source .x/first_stage.sh
binder layout | dense > "$D/bind.lyr"
first_linker > "$D/link.lyr"
bash .x/join.sh "$T/engine/engine.lyr" > "$D/engine.lyr"
```

Run this build command sequence for each of `probe`, `wasm1`, `wasi1`,
`engine`, `plan`, `bind` and `link` by setting `P` to the unit name.

```sh
P=probe
"$MAC_C0" < "$D/$P.lyr" > "$D/$P.b0"
"$MAC_LOWER" < "$D/$P.b0" > "$D/$P.o"
/usr/bin/ld -arch arm64 -platform_version macos 13.0 13.0 -syslibroot "$SDK" \
    -lSystem -o "$D/$P" "$D/$P.o"
```

The probe takes a letter followed by a decimal number and LF.

| Input | Result |
| --- | --- |
| `dID` | Raw B0 for 1–43 except 21, which gives a source path. Planner request line for 72–75. |
| `wLENGTH` or `iLENGTH` | After LF supply exactly LENGTH bytes of B0 followed by the complete Wasm or WASI module. Leading spaces from wc are accepted. |
| `eID` | After LF supply the full planner output. |
| `xID` or `nID` | The program or the standard input of execution case 76–124 or 141–149. |
| `vID` | After LF supply the native exit digit and immediately the native output. |
| `rID` | After LF supply the engine's complete output for either module. |

Checks succeed silently with status 0. Rejection exits 1. For example,
run both emitters on the full table.

```sh
printf 'd17\n' | "$D/probe" > "$D/data.b0"
"$D/wasm1" < "$D/data.b0" > "$D/core.wasm"
"$D/wasi1" < "$D/data.b0" > "$D/command.wasm"
{ printf w; wc -c < "$D/data.b0"; cat "$D/data.b0" "$D/core.wasm"; } | "$D/probe"
{ printf i; wc -c < "$D/data.b0"; cat "$D/data.b0" "$D/command.wasm"; } | "$D/probe"
```

For an execution case, lower the program to each module and frame it
with the case's input for the engine. The engine itself exits 0.

```sh
printf 'x78\n' | "$D/probe" > "$D/data.b0"
printf 'n78\n' | "$D/probe" > "$D/input"
"$D/wasi1" < "$D/data.b0" > "$D/command.wasm"
{ wc -c < "$D/command.wasm" | tr -d ' '; cat "$D/command.wasm" "$D/input"; } \
    > "$D/engine.in"
"$D/engine" < "$D/engine.in" > "$D/engine.out"
{ printf 'r78\n'; cat "$D/engine.out"; } | "$D/probe"
```

For case 21 compile the returned path with `MAC_C0`, and for case 140
compile `tests/compiler/wasm/calls.lyr`, which must write `ABC{DEF?HIJYN@K(`
and halt every way. For 18, 19, 21 and 140,
use the Darwin lower and link commands on the fixture B0 and run with
empty stdin. Run execution cases the same way with their input and check
with `vID`. For 22–43 check the [refusals](#cases) above.
For 72–75 use the wide compiler for the configure front end. In the same
shell as above, build `configure.b0` and follow the link steps with `P=configure`.

```bash
compiler layout lyren/compiler/build/root.lyr | "$tools/c0_wide" > "$D/configure.b0"
```

Append the rows of `.config.lyr`, `lyren/bootstrap/.config.lyr`
and `lyren/compiler/.config.lyr` in that order to the request line, run
`plan` on it and check its output with `eID`. Evaluate each file as a
[module](../../../lyren/compiler/build/#evaluate-a-module) for its member
name, `x86_64` and `x86_64`, with `lyren/std/build/build.lyr` and
`host.lyr`, `layout.lyr`, `fetched.lyr` and `workspace.lyr` of `lyren/compiler/build/`
before it. The root is evaluated for `package`, and only its rows before
the `cache` row belong to the graph. As in [make_graph](replay.lyr), leave
out the `child` rows consumed during discovery and dependencies on packages
outside this graph. Keep targets in `//bootstrap:` and `//compiler:` and
their edges to one another.

For cross-generation use the Linux concatenation command for `replay.lyr`
and the Darwin builds of `bind` and `link` above. Verify the LRP2 prefix
and the static x86-64 ELF with `file`. Run the result only on Linux.
