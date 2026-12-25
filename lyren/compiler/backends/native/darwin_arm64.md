# Darwin ARM64 object generation

Build `//compiler:darwin_arm64` from the [memory header](memory.lyr), the
[Mach-O writer](darwin_macho.lyr), the [word reader leaf](darwin_word.lyr), the
[segment planner](darwin_segment.lyr) and the
[instruction emitter](darwin_arm64.lyr). The program reads
one raw [B0 image](../../../bootstrap/b0/) from stdin and writes a
little-endian arm64 Mach-O relocatable object defining `_main`. Check the
exit status before linking. Malformed input traps before the first output
byte, including bad records after Halt.

For a standalone Mac `lyren` with argv, files and buffered streams, see the
[Darwin process linker and replay](../../../build/native_darwin.md).
That entry accepts LRP1 through LRP5. The plain lowerer here accepts only B0.

## Build and run on Apple silicon

Run from `lyren/compiler/backends/native` with the native `compiler` and
`lower` from the [Apple silicon handoff](../../../bootstrap/b0/mlir/#apple-silicon).
Set `tools` to their absolute directory. Proceed only after each command succeeds.

```
work=$(mktemp -d /private/tmp/lyren-arm64.XXXXXXXX)
sdk=$(xcrun --sdk macosx --show-sdk-path)
cat memory.lyr darwin_macho.lyr darwin_word.lyr darwin_segment.lyr \
  darwin_arm64.lyr > "$work/lower.lyr"
"$tools/compiler" < "$work/lower.lyr" > "$work/lower.b0"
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

The lowerer takes 1 to [262,144](../../../bootstrap/b0/README.md#length)
records. Without the memory header the seed can build it too, and it takes
65,536.

The first pass validates framing, the record count, opcodes, reserved
operands and absolute branch targets. It marks every target before
layout selects variable-length ARM64 blocks and records their byte offsets.
Emission uses those same blocks in one `__TEXT,__text` section.
Const uses MOVZ/MOVK. Jump and Call use
B with signed 26-bit word displacements. Zero skips a B on nonzero so its
target can span the full section. Call saves the address after B on the
B0 return stack, and Return branches to the popped address. A trap follows
the last block, including when returning from a final Call.

The first 332 bytes of code contain the entry, exit and I/O routines and
the report of exhausted fuel.
Only the seven BL instructions calling libSystem have external
`ARM64_RELOC_BRANCH26` relocations. The object contains no B0 stream or
dispatch loop. The backend needs no external code generator.

* The entry uses calloc for the zeroed
  [memory of the image](../../../bootstrap/b0/README.md#memory), 4,096 operand
  words and 4,096 return pointers. Bounds checks keep B0 memory accesses inside
  that memory. Its size fits one MOVZ or CMP immediate up to 15 MiB. Arithmetic wraps at 32 bits. Division, remainder and
  less-than use unsigned operands.
* Every B0 instruction spends one fuel unit, including Halt. The program has
  5,000,000,000 of them for each MiB of its memory. SUBS leaves carry set
  when the charge succeeds. CCMP checks the stack or sets flags that force a
  trap on insufficient fuel. Halt and Jump only test carry. Blocking I/O has
  no timeout.
* Read and Write use single-byte file descriptor operations. EOF pushes
  0xffffffff. SIGPIPE is ignored so a broken pipe takes the I/O trap.
* Halt returns 0. Traps return 1. Only exhausted fuel has a diagnostic, one
  line on stderr such as `demo: Out of fuel after 5 billion steps` with the
  name of the process from `getprogname`. x22 holds the fuel, and only a failed charge makes it
  negative. Earlier writes remain observable. The native program takes its
  own stdin at execution.

### Compact frame access

The emitter recognizes the four current C0 byte-store sequences and the
word load used by [the Linux backend](linux_x64.lyr). A Jump, Zero or Call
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

### Calls to complete slot helpers

For a small Const and a backward Call, layout can inspect the blocks
already selected at the target. A word load followed by Return costs
33 records including the caller's two. A store costs 63 and must start
with Const **1**, Swap, Store, followed by all four byte stores and Return.
The offset must fit in 16 bits for a load and 8 bits for a store.
Other calls keep their ordinary B0 return addresses.

Each eligible site emits MOVZ into w9 and BL to a shared leaf routine.
The leaf checks fuel, one free return slot and four free operand slots.
The store also requires its input word. Neither routine calls out, so LR
holds the continuation without touching the B0 return stack. A final
call still returns to the fallthrough trap. Only used routines appear
after that trap, once per image.

The store publishes the offset at byte 1 before computing the address.
At addresses 0 and 1 it writes one byte at a time and reloads both base
bytes between writes. Elsewhere it writes one unaligned little-endian
word. Even the largest permitted load ends below 1 MiB.

### Calls to the C0 word reader

[darwin_word.lyr](darwin_word.lyr) holds the raw records of the C0 core's
`word (b, p)` and of the index helper at record 136 that it calls four
times. Before layout rewrites any opcode, the emitter finds the first
Call whose target holds both. Every Call to that target then becomes BL
to one shared leaf, emitted after the slot routines.

The body spends 1222 fuel on every path that returns, and at most six
extra operands and three return slots. The leaf requires all of them,
three input words and a frame counter below 255. It also requires
p + 3 to be below the size and the base plus p + 3 inside the memory at 64
bits. The four bytes must lie outside addresses 0 and 1 and outside the
new frame. It then writes slots 0, 4, 8, 12, 16 and 252 and byte 1 as
the records would. It reads one unaligned word, charges 1222 and replaces
the three inputs with the result. Any other state charges the Call record,
pushes LR on the B0 return stack and branches to the original records.
That path traps at the same point as the original call.

If the C0 core changes `word` or the helper, nothing matches and calls
keep their ordinary form. Regenerate the chunks from records 271 to 344
and 136 to 145 of `compiler.b0`.

### Straight-line segments

[darwin_segment.lyr](darwin_segment.lyr) groups records that cannot write,
read, branch, call or return. Every trap exits 1, so once nothing more can
reach stdout, an earlier trap looks like a later one. A segment therefore
charges its fuel and checks its stack once. Its ordinary records carry
neither check. Load and Store keep their address and value checks, and
division keeps its zero check. A program whose fuel ends inside a segment
reports exhausted fuel even if one of these checks would have failed first.

A segment opens at its first plain record and ends at a Jump, Zero or
Call target. Halt, Read, Write, Jump, Zero, Call and Return end it too
and keep their own checks. The header charges at most 2047 records.
It requires the deepest input below x20 and the highest transient peak
above it, each at most 31 words. The depth also stays within 31 words
of the segment's start, so every cached slot is within reach of a
signed 9-bit LDUR or STUR offset. Fused frame templates and the word
leaf stay inside a segment with their own checks against the exact x20.

Inside a segment the operand stack lives in registers and constants.
The stack position p, counted in words from x20, keeps a register value
in w(p mod 9), so at most nine positions are cached. Const pushes a
known value. Arithmetic folds two constants, takes a 12-bit constant
as an immediate, and otherwise works on registers. Swap moves values
between the two registers. Drop of an uncached slot only lowers the
virtual top. A push that needs a tenth position first stores the
lowest one. Before a header, a self-checked record or a record that
ends the segment, the cache stores every cached position and moves x20
to the virtual top, so memory and x20 match the record-by-record
result whenever a check, I/O or branch can observe them.

Layout runs the same generator in a counting mode, so both passes
choose identical code. A generator returns the bytes it emitted, and
that sum is the only size layout records.

Slot helper calls inside a segment are expanded in place. The header
charges each helper's records and its four-word peak, and checks one free
return slot for the Call it replaces. The inline store calls the
byte-wise tail of the store leaf only for addresses 0 and 1.

## Focused checks

[darwin_cases.lyr](darwin_cases.lyr) takes one ASCII selector and emits raw
B0. For example, run all 20 opcodes with one input byte.

```
"$tools/compiler" < darwin_cases.lyr > "$work/cases.b0"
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
| 1, 2 | Exit 1 on Dup with an empty or full stack |
| 3, 4 | Exit 1 on Add with one input or Const and Call with no free operand |
| 5 | Reject internal opcode 26 after Halt |
| B | Exit 0 after long forward and backward branches across 65,536 records |
| C, D | Exit 0 at exactly 4,096 calls or 4,096 operands |
| E | Exit 1 on Read with a full stack |
| F | Exit 1 after exhausting fuel in a self-jump, with the report on stderr |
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
Feed `../../examples/example.lyr` to the resulting compiler, lower and link its
B0 output and expect `41 0a`. Then compile `"$work/lower.lyr"` with that same
compiler. Lower its B0 with `"$work/lower"`, link the object and
run the resulting backend on the same B0. Compare the two objects with
`cmp`. They should be byte-identical.

### Frame fixtures and local comparison

Append [darwin_frame_cases.lyr](darwin_frame_cases.lyr) to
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
| U, X | X | 0 | Exactly the five billion records of 1 MiB, including Halt |
| V, Y | X | 1 | Fuel runs out before Halt |
| W, Z | empty | 1 | Fuel runs out before Write |

U through W call backward into the slot helpers. X through Z call
forward. The backward cases trade one Dup for the initial Jump. V, W, Y
and Z also report exhausted fuel on stderr.

Use [slot_cases.lyr](slot_cases.lyr) the same way with **binary** selectors
0 through 16. Modes 0, 1, 4, 5, 8, 9, 10, 14 and 15 produce `58 01` and
exit 0. The rest produce `58` and exit 1. These include frame and offset
aliasing, stack peaks, wrapping addition and a Call into the load.

Append [slots.lyr](../../../../tests/compiler/darwin/slots.lyr) to the same
compiler source as a separate generator. Use ASCII selectors. Each program
writes X before the probe. A successful word comparison adds byte 01.

| Selector | Hex output | Exit | Probe |
| --- | --- | --- | --- |
| A, B | 58 01 | 0 | First store changes the frame or the offset |
| C, D | 58 01 / 58 | 0 / 1 | Store offset 255 or 256 |
| E | 58 | 1 | No input word to store |
| F, G | 58 01 / 58 | 0 / 1 | Load with four or three spare operands |
| H, I | 58 01 / 58 | 0 / 1 | Store with four or three spare operands |
| J, K | 58 01 / 58 | 0 / 1 | Load with one or zero spare return slots |
| L | 58 | 0 | Halt in place of the load's Return |
| M | 58 01 | 0 | Slot selector writes at 65537 instead of 1 |
| N | 58 | 1 | A final load returns past the last record |
| O | 58 01 | 0 | 65,536 records with over 32,000 calls to one writer |

Inspect the objects with `otool -tvV` as well. A and O should each have
one `subs x22, x22, #0x21` and one `subs x22, x22, #0x3f`. D should have
only the first. L and M should have neither. This distinguishes actual
slot calls from an ordinary call that happens to give the same result.

### Native comparison

Build the lowerer at commit `3fdd04d` from its single source and the new
lowerer from both files as above. Feed each the same 79,754-byte
`compiler.b0` and the same U fixture. Measure object bytes with `wc -c`
before linking. Alternate the two linked programs for seven pairs, reversing
order on each pair. Time each process with `/usr/bin/time -p`. Include
startup and I/O. For C0, compile the ordered core plus `b0_entry.lyr` and
compare each output with `compiler.b0` using `cmp`. Require U to write X
and exit successfully.

One Apple silicon run gave these median wall times in seconds.

| Input | Before (s) | After (s) | Before (bytes) | After (bytes) |
| --- | ---: | ---: | ---: | ---: |
| C0 compiling itself | 0.49 | 0.31 | 506408 | 235424 |
| U frame loop | 1.23 | 0.38 | 3712 | 2896 |

U repeats the same unaligned access almost 50 million times. Its timing
is specific to this workload. Neither sample sets a performance threshold.
