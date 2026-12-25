# Native LLVM replay

Run from the repository root on Linux x86-64. The executable uses the
LRP2 host for argv, files, child processes and status. Its only required
arguments are the path to the static B0-to-ELF seed and an existing,
private, empty, executable scratch directory. Supply executable paths
directly, including the path to the replay itself. LRP2 uses execve
with an empty environment and does no PATH search.

```text
replay LOWER0 DIR [CLANG]
```

LOWER0 reads a valid B0 image on stdin and writes a static Linux x86-64
executable on stdout. The suite builds C0 from the repository image,
then compiles the LLVM emitter, Linux validator and slot generator from
Lyren. The [lowerer of the workspace][filters] makes the emitter, the generator
and a second C0. Each valid test program is lowered by LOWER0 and executed directly.
Only the three loops of cases 48 to 50 come from the lowerer of the workspace,
because a program of LOWER0 pays for each of their five billion steps alone.
The separate validator allows malformed inputs to be tested without
relying on the seed's handling of invalid images.

Omit CLANG for a completely native run with no external IR consumer.
An explicit CLANG must support opaque pointers, find its linker and libc
with an empty environment, and pass `--version`. It compiles the emitted
text with `-O1 -Wno-override-module`. Its executables must independently
match the same expected status and bytes.

## Linux build and test

Use a TMPDIR that permits execution. Stop on the first error.

```sh
set -e
LOWER0=lyren/bootstrap/b0/native/linux0.static
C=lyren/bootstrap/c0/core
N=lyren/compiler/backends/native
T=tests/compiler/llvm
D=$(mktemp -d)

"$LOWER0" < "$C/compiler.b0" > "$D/c0"
chmod 700 "$D/c0"
sed '/^[[:space:]]*\/\//d' "$C"/{layout,lexer,modules,image,signatures,expressions,variants,emit,clauses}.lyr "$N/process_entry.lyr" > "$D/bind.lyr"
bash .x/join.sh "$N"/{process_table,linux_{x64,code,records,segments,threads,files,process}}.lyr | sed '/^[[:space:]]*\/\//d' > "$D/link.lyr"
"$D/c0" < "$D/bind.lyr" > "$D/bind.b0"
"$D/c0" < "$D/link.lyr" > "$D/link.b0"
"$LOWER0" < "$D/bind.b0" > "$D/bind"
# LOWER0 refuses the linker, which asks for more than one MiB of memory.
cat "$N"/{linux_x64,lower_entry}.lyr | "$D/c0" | "$LOWER0" > "$D/lower"
chmod 700 "$D/lower"
"$D/lower" < "$D/link.b0" > "$D/link"
chmod 700 "$D/bind" "$D/link"

bash .x/join.sh "$T/replay.lyr" > "$D/replay.lyr"
"$D/bind" < "$D/replay.lyr" > "$D/replay.lrp"
"$D/link" < "$D/replay.lrp" > "$D/replay"
chmod 700 "$D/replay"
mkdir "$D/native run"
"$D/replay" "$LOWER0" "$D/native run"
```

The process binder and linker resolve the host imports. Compiling the
runner as an ordinary B0 unit leaves the host traps in place. No other
replay harness is part of the unit.

On machines with clang installed, run the optional consumer separately.

```sh
CLANG=$(command -v clang)
mkdir "$D/consumer run"
"$D/replay" "$LOWER0" "$D/consumer run" "$CLANG"
```

Expect exit 0 and `native LLVM replay passed`. Without CLANG, the runner
also prints a skip for external execution only. Usage errors exit 2.
A failed comparison, unexpected status, signal or launch failure fails
the suite. The runner reuses scratch names between cases. On failure,
inspect `worker.err` for the case, `tool.err` for child diagnostics, and
`data.b0`, `input`, `sample.ll`, `native.out` or `consumer.out` for the last
stage reached. For a slot probe, `mode` holds the binary selector.
Use a separate directory for each run.

## Coverage

[Cases](cases.lyr) encode independent answers for stdin, exit status and
all stdout bytes. The parent runs one case at a time in a fresh copy of
the executable so the arena and fuel budget reset between cases.

| Case numbers | Checks |
| --- | --- |
| 1–16 | Both validators must exit 1 with empty stdout and stderr. Includes the original malformed images, dead records, truncation, 16 MiB of memory, high operands and invalid targets. Case 10 has 65,537 records, which only the emitter refuses. It writes `image limit`. |
| 17–30 | Original arithmetic, both Zero paths, EOF, last memory byte and nine traps. The final Swap must preserve the preceding A. |
| 31–46 | Unsigned arithmetic, binary I/O, zeroed memory, invalid stores, remainder and division by zero, final Call, both 4,096-word stack limits, partial output and Halt. |
| 47–50 | Forward and backward jumps across 65,536 records. Exact five-billion-tick boundary at Halt, then exhaustion before Halt and before Write. |
| 51–56 | Compile the original example, tree, S0 examples, echo and EOF probes, and reference computations. Compare two full emissions for each input. |
| 57–73 | Run all binary selectors 0–16 from slot_cases.lyr through native and LLVM lowering, including offset aliasing, crossing the memory limit, interior entry and stack peaks. |
| 74–75 | Reach the last byte of 4 MiB and the one past it. Only the text and its consumer cover these, since LOWER0 supports one MiB. |

The [streaming checker](ir.lyr) validates printable ASCII and LF, runtime
guards, entry, ordered block numbers, one tick per instruction and the
fallthrough trap. Selected cases also pin arithmetic operations, branch
targets, memory access, return addresses and switch rows. Its 256-byte
line buffer is sized for the current emitter. It checks this emitter's
format. Clang adds syntax validation and execution of the IR.
The stack and fuel boundaries are intentional. Allow time for the large
module and the three long-running loops.

## Apple silicon checks

Set MAC_C0 and MAC_LOWER to the native C0 compiler and Darwin object
lowerer. Use the same C, N and T variables as above and a new D.
[probe.lyr](probe.lyr) shares the fixtures and IR checker. C0 leaves the
calls of the host out of this ordinary program, which does not reach them.

```sh
set -e
D=$(mktemp -d)
SDK=$(xcrun --sdk macosx --show-sdk-path)
bash .x/join.sh "$T/probe.lyr" > "$D/probe.lyr"
"$MAC_C0" < "$D/probe.lyr" > "$D/probe.b0"
"$MAC_LOWER" < "$D/probe.b0" > "$D/probe.o"
/usr/bin/ld -arch arm64 -platform_version macos 13.0 13.0 -syslibroot "$SDK" \
    -lSystem -o "$D/probe" "$D/probe.o"
"$MAC_C0" < lyren/compiler/backends/llvm/lower.lyr > "$D/llvm.b0"
"$MAC_LOWER" < "$D/llvm.b0" > "$D/llvm.o"
/usr/bin/ld -arch arm64 -platform_version macos 13.0 13.0 -syslibroot "$SDK" \
    -lSystem -o "$D/llvm" "$D/llvm.o"
printf dA | "$D/probe" > "$D/math.b0"
printf oA | "$D/probe" > "$D/want"
"$D/llvm" < "$D/math.b0" > "$D/math.ll"
{ printf cA; printf '%d\n' "$(wc -c < "$D/math.b0")"; cat "$D/math.ll"; } | "$D/probe"
"$MAC_LOWER" < "$D/math.b0" > "$D/math.o"
/usr/bin/ld -arch arm64 -platform_version macos 13.0 13.0 -syslibroot "$SDK" \
    -lSystem -o "$D/math" "$D/math.o"
"$D/math" > "$D/out"
cmp "$D/want" "$D/out"
```

Probe stdin starts with an operation and one byte equal to 48 plus the
case number. A selects case 17. Operations `i`, `o` and `s` return input,
expected output and ASCII exit code. Operation `d` returns raw B0 for
1–50 and 74–75, a source path for 51–56, or a single binary mode for
57–73. For source cases, compile the named file. For slot cases, compile
the concatenation of the C0 sources and slot_cases.lyr and feed the mode to
that generator. Operation `c` takes the decimal B0 byte length, LF and IR
after the selector. It exits silently with status 0 on success or 1 on
rejection.

For cross-generation, build bind.lyr and link.lyr from the Linux section
with MAC_C0, MAC_LOWER and the same Darwin link command as for the probe.
Feed the complete replay.lyr through those native tools in order. Check
the LRP2 prefix and use `file` on the final ELF. Actual LRP2 process
execution requires Linux x86-64.

[filters]: ../../../lyren/compiler/backends/native/README.md#file-filters-on-linux-x86-64
