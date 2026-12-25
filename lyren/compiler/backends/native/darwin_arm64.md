# Darwin ARM64 object generation

Build `//compiler:darwin_arm64` from the [memory header](memory.lyr), the
[Mach-O writer](darwin_macho.lyr), the [routines of C0](darwin_helpers.lyr), the
[segment planner](darwin_segment.lyr) and the
[instruction emitter](darwin_arm64.lyr). The program reads
one raw [B0 image](../../../bootstrap/b0/) from stdin and writes a
little-endian arm64 Mach-O relocatable object defining `_main`. Check the
exit status before linking. Malformed input traps before the first output
byte, including bad records after Halt.

For a standalone Mac `lyr` with argv, files and buffered streams, see the
[Darwin process linker and replay](../../../build/native_darwin.md).
That entry accepts LRP1 through LRP9 and LRPA through LRPD. The plain lowerer here accepts only B0.

## Build and run on Apple silicon

Run from `lyren/compiler/backends/native` with the native `compiler` and
`lower` [of a boot](../../../build/native_darwin.md#build-lyr).
Set `tools` to their absolute directory. Proceed only after each command succeeds.

```
work=$(mktemp -d /private/tmp/lyren-arm64.XXXXXXXX)
sdk=$(xcrun --sdk macosx --show-sdk-path)
cat memory.lyr darwin_macho.lyr darwin_helpers.lyr darwin_segment.lyr \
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

The lowerer takes 1 to [458,752](../../../bootstrap/b0/README.md#length)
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
  that memory. Its size fits one MOVZ or CMP immediate up to 15 MiB. For a larger one, a power of two that only the process linker takes, TST with the bits above it stands in the place of the CMP. Arithmetic wraps at 32 bits. Division, remainder and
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

### Routines of C0

A program of C0 calls the
[routines of its runtime](../../../bootstrap/c0/core/calling-convention.md#runtime)
for every slot, frame and index. [darwin_helpers.lyr](darwin_helpers.lyr) holds
their records as text. Before layout it compares the target of each call with
that text, once for each target. The name or the place of a routine does not
matter. A call that fits becomes a group with an id of its own, and the segment
that holds it gets the code in place:

| Id | Group | Code |
| --- | --- | --- |
| 60 | Load a slot | One load |
| 61, 66 | Store in a slot | One store, and for 61 another one for the word at 12 |
| 62 | Move the frame pointer | Load it, add or subtract, check for two bytes, store it |
| 63 | Check an index | Compare with the length, store the index at 4, add the base |
| 64 | Load a word | Check the last byte, one load |
| 65 | Write a word | Check the last byte, store at 12, copy four bytes, add 4 |

The first three take the constant in front of the call. No branch may lead to the
call between them, and the offset of a slot has to be a multiple of four from 16
to 16,380. `x10` keeps the address of the running frame until a record can change
the pointer.

A group charges all its records and needs as much room on both stacks as they do.
It also leaves the lowest 16 bytes of the memory as they do, since a program can
read them. The word at 12 is the only exception: id 66 leaves it out where a later
store in the same segment replaces it before anything reads it.

The records of the routines also keep code of their own. So a branch into the
middle of a routine works, and so does an image with other records there. A call
of a routine that differs in one record is an ordinary call. A constant below
65,536 in front of an ordinary call shares its fuel check and omits MOVK, as
id 25. The saved return address still points immediately past the branch.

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
signed 9-bit LDUR or STUR offset.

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

The header of a segment also checks one free return slot if it holds a group
that replaces a Call.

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
| S | X | 0 | Backward Zero into the second half of the store |
| C | X | 0 | Jump directly to the Call after a skipped Const |
| N | X | 0 | A load with 65792 in place of 256, which differs in the high half |
| F | X | 1 | Return from a final Const and Call |
| P | empty | 1 | Last-byte calculation at 0xffffffff |
| U, X | X | 0 | Exactly the five billion records of 1 MiB, including Halt |
| V, Y | X | 1 | Fuel runs out before Halt |
| W, Z | empty | 1 | Fuel runs out before Write |

U through W call backward into the routines for slots. X through Z call
forward. The backward cases trade one Dup for the initial Jump. V, W, Y
and Z also report exhausted fuel on stderr.

Use [slot_cases.lyr](slot_cases.lyr) the same way with **binary** selectors
0 through 22. Modes 0, 1, 4, 5, 8, 9, 10, 14 and 15 produce `58 01` and
exit 0. The rest up to 16 produce `58` and exit 1. These use the whole runtime of
C0: a store that replaces the frame pointer, stack peaks, wrapping addition, a
move of the pointer without room and calls into the middle of a routine. Modes 17
and 18 check an index with the right routine and with one that differs in one
record. They produce `58 67` and `58 64`. Modes 19 and 20, an index out of bounds
and a pointer above two bytes, produce `58` and exit 1. Modes 21 and 22 change
where a failed check leads and where the pointer goes. They produce `58 34 30` and
`58 34`.

Append [slots.lyr](../../../../tests/compiler/darwin/slots.lyr) to the same
compiler source as a separate generator. Use ASCII selectors. Each program
writes X before the probe. A successful word comparison adds byte 01.

| Selector | Hex output | Exit | Probe |
| --- | --- | --- | --- |
| A, B | 58 01 | 0 | The store replaces the frame pointer or half of it |
| C, D | 58 01 / 58 | 0 / 1 | The largest offset of a group, and one beyond the memory |
| E | 58 | 1 | No input word to store |
| F, G | 58 01 / 58 | 0 / 1 | Load with four or three spare operands |
| H, I | 58 01 / 58 | 0 / 1 | Store with three or two spare operands |
| J, K | 58 01 / 58 | 0 / 1 | Load with one or zero spare return slots |
| L | 58 | 0 | Halt in place of the load's Return |
| M | 58 01 | 0 | The writer reads half of the pointer at 65537 instead of 1 |
| N | 58 | 1 | A final load returns past the last record |
| O | 58 01 | 0 | 51,136 records, the most of C0, with over 25,000 calls to one writer |

Inspect the objects with `otool -tv` as well. A group accesses the first slot
through `[x10, #0x20]`. E, F, H, J and N should each have one such instruction, and
M only the load. L, whose load does not return, has none. This distinguishes a
group from an ordinary call that happens to give the same result.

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
