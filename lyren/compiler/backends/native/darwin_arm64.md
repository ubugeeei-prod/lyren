# Darwin ARM64 object generation

[darwin_arm64.lr](darwin_arm64.lr) is a standalone [S0 revision 6](../../../../spec/s0/)
program. Its stdin is one raw [B0 v1 image](../../../bootstrap/b0/). Its stdout is a
little-endian arm64 Mach-O relocatable object defining `_main`. Check the
exit status before linking. Malformed input traps before the first output
byte, including bad records after Halt.

## Build and run on Apple silicon

Run from `lyren/compiler/backends/native` with `lr` on PATH. Keep the object and
program in a private directory. Proceed only after each command succeeds.

```
work=$(mktemp -d /private/tmp/lyren-arm64.XXXXXXXX)
sdk=$(xcrun --show-sdk-path)
lr exec darwin_arm64.lr < ../../../../tests/bootstrap/c0/digit.b0 > "$work/digit.o"
otool -hrv "$work/digit.o"
/usr/bin/ld -arch arm64 -platform_version macos 13.0 13.0 -syslibroot "$sdk" -lSystem -o "$work/digit" "$work/digit.o"
printf 4 | "$work/digit" | od -An -tx1
```

Expect `01` for a digit and `00` for `X`. The same link command works for
the other objects below. The linker uses the default entry point.

## Layout and execution

The first pass validates framing, the 1 to 65,536 record count, opcodes,
reserved operands and absolute branch targets. It records the byte offset
of every instruction. The second pass emits variable-length ARM64 blocks
into one `__TEXT,__text` section. Const uses MOVZ/MOVK. Jump and Call use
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
* Every block spends one of 5,000,000,000 fuel units, including Halt.
  The budget is fixed like the Linux backend. Blocking I/O has no timeout.
* Read and Write use single-byte file descriptor operations. EOF pushes
  0xffffffff. SIGPIPE is ignored so a broken pipe takes the I/O trap.
* Halt returns 0. Traps return 1 without a diagnostic. Earlier writes
  remain observable. The native program takes its own stdin at execution.

## Focused checks

[darwin_cases.lr](darwin_cases.lr) takes one ASCII selector and emits raw
B0. For example, run all 20 opcodes with one input byte.

```
printf A | lr exec darwin_cases.lr > "$work/a.b0"
lr exec darwin_arm64.lr < "$work/a.b0" > "$work/a.o"
/usr/bin/ld -arch arm64 -platform_version macos 13.0 13.0 -syslibroot "$sdk" -lSystem -o "$work/a" "$work/a.o"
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
printf T | lr exec darwin_cases.lr > "$work/bad.b0"
lr exec darwin_arm64.lr < "$work/bad.b0" > "$work/bad.o"
wc -c < "$work/bad.o"
```

For a bootstrap check, lower and link `../../../bootstrap/c0/core/compiler.b0` as above.
Feed `../../examples/example.lr` to the resulting compiler, lower and link its
B0 output and expect `41 0a`. Then compile `darwin_arm64.lr` with that same
compiler. Lower its B0 with `lr exec darwin_arm64.lr`, link the object and
run the resulting backend on the same B0. Compare the two objects with
`cmp`. They should be byte-identical.
