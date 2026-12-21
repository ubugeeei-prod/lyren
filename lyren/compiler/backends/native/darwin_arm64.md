# Darwin ARM64 object generation

[darwin_arm64.lr](darwin_arm64.lr) is a standalone [S0 revision 6](../../../../spec/s0/)
program. Its stdin is one raw [B0 v1 image](../../../bootstrap/b0/). Its stdout is a
little-endian arm64 Mach-O relocatable object defining `_main`. Check the
exit status before linking. Malformed input traps before the first output
byte, including bad records after Halt.

For a standalone Mac `lr` with argv, files and buffered streams, see the
[Darwin process linker and replay](../../../cli/native_darwin.md).
That entry accepts LRP1 through LRP4. The plain lowerer here accepts only B0.

## Build and run on Apple silicon

Run from `lyren/compiler/backends/native` with the native `compiler` and
`lower` from the [Apple silicon handoff](../../../bootstrap/b0/mlir/#apple-silicon).
Set `tools` to their absolute directory. Proceed only after each command succeeds.

```
work=$(mktemp -d /private/tmp/lyren-arm64.XXXXXXXX)
sdk=$(xcrun --sdk macosx --show-sdk-path)
"$tools/compiler" < darwin_arm64.lr > "$work/lower.b0"
"$tools/lower" < "$work/lower.b0" > "$work/lower.o"
/usr/bin/ld -arch arm64 -platform_version macos 13.0 13.0 \
  -syslibroot "$sdk" -lSystem -o "$work/lower" "$work/lower.o"
"$work/lower" < ../../../../tests/bootstrap/c0/digit.b0 > "$work/digit.o"
otool -hrv "$work/digit.o"
/usr/bin/ld -arch arm64 -platform_version macos 13.0 13.0 \
  -syslibroot "$sdk" -lSystem -o "$work/digit" "$work/digit.o"
printf 4 | "$work/digit" | od -An -tx1
```

Expect `01` for a digit and `00` for `X`. The same link command works for
the other objects below. The linker uses the default entry point.

## Layout and execution

The first pass validates framing, the 1 to 65,536 record count, opcodes,
reserved operands and absolute branch targets. It marks every target before
layout selects variable-length ARM64 blocks and records their byte offsets.
Emission uses those same blocks in one `__TEXT,__text` section.
Const uses MOVZ/MOVK. Jump and Call use
B with signed 26-bit word displacements. Zero skips a B on nonzero so its
target can span the full section. Call saves the address after B on the
B0 return stack, and Return branches to the popped address. A trap follows
the last block, including when returning from a final Call.

The first 248 bytes of code contain the entry, exit and I/O routines.
Only the five BL instructions calling libSystem have external
`ARM64_RELOC_BRANCH26` relocations. The object contains no B0 stream or
dispatch loop. The backend needs no external code generator.

* The entry uses calloc for 1 MiB of zeroed memory, 4,096 operand words
  and 4,096 return pointers. Bounds checks keep B0 memory accesses inside
  the first MiB. Arithmetic wraps at 32 bits. Division, remainder and
  less-than use unsigned operands.
* Every B0 instruction spends one of 5,000,000,000 fuel units, including Halt.
  The budget is fixed like the Linux backend. Blocking I/O has no timeout.
* Read and Write use single-byte file descriptor operations. EOF pushes
  0xffffffff. SIGPIPE is ignored so a broken pipe takes the I/O trap.
* Halt returns 0. Traps return 1 without a diagnostic. Earlier writes
  remain observable. The native program takes its own stdin at execution.

### Compact frame access

The emitter recognizes the four current C0 byte-store sequences and the
word load used by [the Linux backend](linux_x64.lr). A Jump, Zero or Call
target inside a candidate prevents fusion. Entry at its first record is
safe. A small Const followed by Call can share a fuel check and omit MOVK.
The saved return address still points immediately past the branch.

Each combined block charges its original record count before executing.
None performs I/O, so a fuel trap cannot hide a partial write to stdout.
The first three stores require four spare operand slots, the last store
and load require three, and all five require a live input. Each store
reloads memory bytes 0 and 1 because the previous store can change either
one. The final store checks its input fits in a byte. Loads wrap the base
addition at 32 bits and check the last byte at 64 bits before a single
unaligned word read.

## Focused checks

[darwin_cases.lr](darwin_cases.lr) takes one ASCII selector and emits raw
B0. For example, run all 20 opcodes with one input byte.

```
"$tools/compiler" < darwin_cases.lr > "$work/cases.b0"
"$work/lower" < "$work/cases.b0" > "$work/cases.o"
/usr/bin/ld -arch arm64 -platform_version macos 13.0 13.0 \
  -syslibroot "$sdk" -lSystem -o "$work/cases" "$work/cases.o"
printf A | "$work/cases" > "$work/a.b0"
"$work/lower" < "$work/a.b0" > "$work/a.o"
/usr/bin/ld -arch arm64 -platform_version macos 13.0 13.0 \
  -syslibroot "$sdk" -lSystem -o "$work/a" "$work/a.o"
printf Z | "$work/a" | od -An -tx1
```

Expect `5a 00 41 42 01 ff 00 43`. Two input bytes take the other Zero
path and echo just the first. Empty input traps when Store receives EOF.

| Selector | Expected result |
| --- | --- |
| B | Exit 0 after long forward and backward branches across 65,536 records |
| C, D | Exit 0 at exactly 4,096 calls or 4,096 operands |
| E | Exit 1 on Read with a full stack |
| F | Exit 1 after exhausting fuel in a self-jump |
| G, H, I | Exit 1 on call overflow, empty Return or empty Drop |
| J, K | Exit 1 on Load at 1 MiB or Write of 256 |
| L, M | Exit 1 on Div or Rem by zero |
| N, O | Exit 1 on Store of 256 or Store at 0xffffffff |
| P | Write X, then exit 1 on underflow |
| Q, R | Exit 1 on fallthrough or return past the last Call |
| S, T, U | Reject unreachable bad opcode, out-of-range target or reserved operand |
| V, W | Reject a partial record or 65,537 records |
| Any other byte | Reject a header with no instructions |

For S through W, the backend itself must fail and the output must be empty.
For example, the second command below should fail and the third should print 0.

```
printf T | "$work/cases" > "$work/bad.b0"
"$work/lower" < "$work/bad.b0" > "$work/bad.o"
wc -c < "$work/bad.o"
```

For a bootstrap check, lower and link `../../../bootstrap/c0/core/compiler.b0` as above.
Feed `../../examples/example.lr` to the resulting compiler, lower and link its
B0 output and expect `41 0a`. Then compile `darwin_arm64.lr` with that same
compiler. Lower its B0 with `"$work/lower"`, link the object and
run the resulting backend on the same B0. Compare the two objects with
`cmp`. They should be byte-identical.

### Frame fixtures and local comparison

Append [darwin_frame_cases.lr](darwin_frame_cases.lr) to
[the ordered core sources](../../../bootstrap/c0/core/) with a blank line
between files. Compile the joined source with the native compiler above.
Lower and link the resulting B0 as a generator. Feed the generator one
ASCII selector, lower and link its stdout, then check the program's
stdout and exit status separately.

| Selector | Output | Exit | Probe |
| --- | --- | --- | --- |
| S | X | 0 | Backward Zero into the last store |
| C | X | 0 | Jump directly to the Call after a skipped Const |
| N | X | 0 | Frame multiplier 65792 differs from 256 in the high half |
| F | X | 1 | Return from a final Const and Call |
| P | empty | 1 | Last-byte calculation at 0xffffffff |
| X | X | 0 | Exactly five billion records including Halt |
| Y | X | 1 | Fuel runs out before Halt |
| Z | empty | 1 | Fuel runs out before Write |

Use [slot_cases.lr](slot_cases.lr) the same way with **binary** selectors
0 through 16. Modes 0, 1, 4, 5, 8, 9, 10, 14 and 15 produce `58 01` and
exit 0. The rest produce `58` and exit 1. These include frame and offset
aliasing, stack peaks, wrapping addition and a Call into the load.

For a comparison, build each emitter as a native program as above.
Run both on the same `compiler.b0`. Build the checker image by
compiling the core sources concatenated with `check_entry.lr`. Lower that
image and the X fixture with each emitter. Link all objects as above.
Time only the linked programs with `/usr/bin/time -p`, alternating the
original and updated versions and reversing order on alternate pairs.
Compare each compiler output with `compiler.b0` using `cmp`. Require a
successful checker with empty stdout and a successful X run printing X.

One local Apple silicon run used the supplied packed `lr208c`. Times are
median wall seconds including process startup. Sizes are Mach-O object
bytes before linking, measured with `wc -c`.

| Program and stdin | Pairs | Original s | Updated s | Original bytes | Updated bytes |
| --- | ---: | ---: | ---: | ---: | ---: |
| Checker on `compiler.lr` | 5 | 1.01 | 0.19 | 363520 | 310288 |
| Compiler on `compiler.lr` plus `b0_entry.lr` | 3 | 1.36 | 0.33 | 397840 | 340192 |
| X loop, no input | 3 | 5.95 | 1.29 | 7064 | 3744 |

The X loop deliberately repeats unaligned frame accesses. These small
samples describe these inputs on one Mac. In `otool -tvV` on the compiler
object, the 57 store records at B0 PCs 7–63 went from 2396 to 244 bytes.
The 30 load records at PCs 65–94 went from 1208 to 68 bytes. Both counts
include guards and exclude Return.

The emitter itself grew from 229952 to 306608 object bytes when each
version lowered its own backend image. That comparison includes the extra
source for matching and templates. Holding the updated backend image
fixed, the original emitter produced 329032 bytes and the updated emitter
produced 306608.
