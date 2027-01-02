# Darwin ARM64 object generation

Build `//compiler:darwin_object` from the [memory header](memory.lyr), the
[Mach-O writer](darwin_macho.lyr), the [routines of C0](darwin_helpers.lyr), the
[segment planner](darwin_segment.lyr), the [leaf calls](darwin_leaves.lyr), the
[instruction emitter](darwin_arm64.lyr), the [reader](arm64_input.lyr) and the
[entry](darwin_object.lyr). The program reads
one raw [B0 image](../../../bootstrap/b0/) from stdin and writes a
little-endian arm64 Mach-O relocatable object defining `_main`. Check the
exit status before linking. Malformed input traps before the first output
byte, including bad records after Halt.

For a standalone Mac `lyr` with argv, files and buffered streams, see the
[Darwin process linker and replay](../../../build/native_darwin.md).
That entry accepts LRP1 through LRP9 and LRPA through LRPE. The plain lowerer here accepts only B0.

## Build and run on Apple silicon

Run from `lyren/compiler/backends/native` with the native `compiler` and
`lower` [of a boot](../../../build/native_darwin.md#build-lyr).
Set `tools` to their absolute directory. Proceed only after each command succeeds.

```
work=$(mktemp -d /private/tmp/lyren-arm64.XXXXXXXX)
sdk=$(xcrun --sdk macosx --show-sdk-path)
cat memory.lyr darwin_macho.lyr darwin_helpers.lyr darwin_segment.lyr \
  darwin_leaves.lyr darwin_arm64.lyr arm64_input.lyr darwin_object.lyr > "$work/lower.lyr"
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

The lowerer takes 1 to [655,360](../../../bootstrap/b0/README.md#length)
records. Without the memory header the seed can build it too, and it takes
65,536.

The first pass validates framing, the record count, opcodes, reserved
operands and absolute branch targets. It marks every target before
layout selects variable-length ARM64 blocks and records their byte offsets.
Emission uses those same blocks in one `__TEXT,__text` section.
Const uses MOVZ/MOVK. Jump charges one record with SUBS. For a target
1 to 2,047 records ahead, B.PL takes the successful charge directly
to that target. A failed charge falls through to BR x26. For a
self-jump, a backward jump or a longer forward jump, B.PL skips the
trap and a separate B reaches the target. Call also uses B with a
signed 26-bit word displacement. A Zero within 2,047 records
of its target in either direction uses a single CBZ, CBNZ or B.HS. Each step
emits fewer than 128 instructions, so even 2,048 steps including both
endpoints fit a signed 19-bit word displacement. Beyond that bound
the inverted test skips a full-range B. Layout and emission use the
same record distance, including for forward targets whose byte offsets
are unknown during layout. Call saves the address after B on the
B0 return stack, and Return branches to the popped address. A trap follows
the last block, including when returning from a final Call.

The first 348 bytes (364 with frame helpers) contain the entry, exit and I/O routines,
the report of exhausted fuel and setup for the operand limits. Entry sets
x14 to x24 minus 12 and x15 to x24 minus 20. Read and Write save and
restore x14 with the link register in the last 16 bytes of the 96-byte
frame. Both return through a shared subtraction that restores x15 from
the callee-saved x24. With frame helpers, two instructions at entry
initialize w13 and x10 from the zeroed memory's offset and base. Two
more on the shared return path reload the offset and rebuild the
address. The branch at 104 skips this extra pair on startup.
Only the seven BL instructions calling libSystem have external
`ARM64_RELOC_BRANCH26` relocations. The object contains no B0 stream or
dispatch loop. The backend needs no external code generator.

* The entry uses calloc for the zeroed
  [memory of the image](../../../bootstrap/b0/README.md#memory), 4,096 operand
  words and 4,096 return pointers. Bounds checks keep B0 memory accesses inside
  that memory. Its size fits one MOVZ or CMP immediate up to 15 MiB. For a larger one,
  TST with the bits above the size stands in the place of the CMP. Convert the
  exponent to MiB before reserving the memory and setting the budget. Arithmetic wraps at 32 bits. Division, remainder and
  less-than use unsigned operands.
* A Zero reached only by fallthrough with its operand in a cached
  register branches if that word is zero. After Eq, subtract the two
  words and branch on a nonzero difference. For a cached register and
  a literal zero on the right, test the register itself. Two folded
  constants keep their boolean and the checked pop. A Zero with any
  other predecessor also needs the ordinary Eq result.
  For Lt followed by an untargeted Zero, id 58 emits CMP without CSET.
  If the result was not folded, id 35 uses B.HS for a false unsigned
  comparison. The flush and the SUB charging Zero preserve flags. Folded comparisons
  keep the boolean and the checked pop.
  For Lt, Const 0, Eq, Zero, id 40 charges the first three records
  together if none of the last three is a target. The skipped Eq
  selects B.LO instead of B.HS. A folded result is inverted before
  the checked pop. The two inputs already cover the peak depth.
  Zero removes the register slot before
  flushing the rest and still pays its own fuel charge. The preceding
  segment checked the slot. A marked target, constant or empty cache
  keeps the checked pop from memory.
* A program [without a limit](../../../build/commands.md#steps) charges nothing. `CMP XZR,XZR`
  stands for each `SUBS` below and sets the flags that the next check expects.
* Otherwise every B0 instruction spends one fuel unit, including Halt. The program has
  5,000,000,000 of them for each MiB of its memory. A cached Zero or
  a Call with a reserved slot (id 20) can subtract one when x22 is zero.
  Every successor checks fuel before any observable effect or falls off
  the image through the trap. These debits cannot chain. The next SUBS
  must pass PL, since subtracting from -1 would still set carry. Even
  5,120 billion steps and the lowest possible result of -4,096 fit in
  a signed 64-bit register. CCMP checks the stack or forces a trap
  when PL fails. Halt and Jump test PL directly. Blocking I/O has no timeout.
* Read and Write use single-byte file descriptor operations. EOF pushes
  0xffffffff. SIGPIPE is ignored so a broken pipe takes the I/O trap. `host_exec`
  restores its default action for the new program and ignores it again if `execve`
  fails.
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
| 62 | Move the frame pointer | Reuse or load it, adjust, check two bytes, store |
| 63 | Check an index | Compare with the length, store the index at 4, add the base |
| 64 | Load a word | Check the last byte, one load |
| 65 | Write a word | Check the last byte, store at 12, copy to the destination, add 4 |
| 67 | Load consecutive slots | Up to one LDP or LDR for two Const and Call pairs |
| 68, 69 | Store consecutive slots | One STP and, for 68, the last word at 12 |
| 70 | Check an index and subtract three | Keep the check and fold the adjustment |
| 71 | Store a byte and return it | Keep the value in its register across the index check |
| 72, 73 | Call returning a constant or a sum | Check the frame with CMP and push the result |
| 74, 75 | Call computing a scaled address | Preserve the argument stores and use ADD with LSL or MADD |
| 76 | Call returning the result of put4 | Store four arguments with STP and reload the result after the write |
| 77, 78 | Call reading a byte | Check offset + i or offset + i × factor and use LDRB |
| 79 | Call writing two bytes | Use STP, AND and LSR and keep both checked byte writes |
| 80, 82–84 | Call reading a word from a row | Scale the row index and check the last byte before LDR |
| 86 | Call reading a word through a stored index | Keep the original pair across both checked reads |

Group 86 matches the 42 records of a nested get4, as in the C0
compiler's peek. Check the two moves, two stores, four loads and
both word sequences. Only the inner offset may vary. As with group
81, skip 85 because the leaf scan would see Add modulo 40.

After retreating by 16, save the base and length at slots 32 and
36 with STP. Leave the base at 12. Keep these registers and load a
second pair with LDP. The first read uses the constant offset and
supplies the second index. Both reads adjust the last byte, save it
at 4 and check the wrapping address before LDR. Either may observe
scratch, the frame pointer or an argument slot. Restore the pointer
after both loads.

Two inputs become one word. Reserve six spare operands and two
return slots. Charge 44 records for moves, 120 for stores, 144 for
loads, one for the offset, 88 per checked word and two for Call
and Return. The total is 487.

Groups 80 and 82–84 share the frame and argument stores of the byte
readers below. Match the exact C0 calls for the three stores, three
loads, both moves, checked index and word read. Match each variable
constant by its original opcode. Group 81 would collide with Const
when taking the remainder modulo 40 in the leaf scan.

| Group | Index expression | Spare operands | Records |
| --- | --- | ---: | ---: |
| 80 | offset + i × stride | 4 | 426 |
| 82 | offset + stride × i | 5 | 426 |
| 83 | offset + i × stride + field | 4 | 428 |
| 84 | i × stride + offset + field | 3 | 428 |

Combine offset and field modulo 2^32. Use shifted ADD or MADD for
the product and sum. Preserve the last-byte adjustment on overflow,
the index at 4 and the base at 12. Check the adjusted address before
the possibly unaligned word load. Restore the frame after the load.
Three inputs become one word and two return slots are required.
Charge 44 records for moves, 180 for stores, 108 for loads, four or
six for the expression, eight for the last byte, 53 for the checked
index and adjustment, 27 for the word and two for Call and Return.

Group 79 recognizes a 55-record wrapper. The first 18 records match
the four-argument setup of group 76. Use AND for the remainder by
256 and save the first put's result in slot 48. The first write can
change the frame pointer, base, length, index or value. Recompute
the frame address and reload all four arguments. Add one to the
index in 32 bits. LSR gives the quotient by 256, which must still
fit a byte. Each put checks its own index and address. Restore the
frame only after the second write. Return the second byte.

Four arguments become one result. Reserve three spare operands and
two return slots. Charge 44 records for both moves, 300 for five
slot stores, 288 for eight loads, 118 for two indexed puts, six for
arithmetic and two for Call and Return. The total is 758.

Groups 77 and 78 recognize direct calls to a checked C0 byte reader.
Match both frame moves, the constants, every helper and the ending
Load and Return. A retreat by 16 puts the base, length and index at
slots 32, 36 and 40. Save all three with STP and STR before reusing
the index register. Leave the base at 12. Add the offset in 32 bits,
using a shifted ADD or MADD for a scaled index. Check the resulting
index against the length and store it at 4. Check the wrapping address
separately. The byte read may see any of those stores or the retreated
frame pointer. Only restore the pointer after LDRB.

Three inputs become one byte. Reserve four spare operand slots and
two return slots. Charge 44 records for the frame moves, 180 for the
stores, 108 for the loads, 51 for the checked index, one for Load,
two for Call and Return and two or four for the arithmetic. The total
is 388 or 390.

Group 76 recognizes the 40 records of a direct wrapper around
[put4](../../../bootstrap/c0/core/calling-convention.md). Check each
operand and each helper body before layout. The callee and its interior
entries remain available. The offset retreats by 20. Two descending
stores leave the four arguments in registers in the order needed for
the index check and the extra save at slot 48. The word helper replaces
the scratch word at 12 before any possible read of it. Keep its ordered
copy for destinations below 16. The destination can overwrite the frame
pointer or slot 48. Read the new offset and slot before moving forward
by 20, checking for overflow.

Groups 65 and 76 store ABCD at 12 first. Below 16 a shared routine
prepares the result of copying forward. Destinations through 12 keep
ABCD. At 13, 14 and 15, BFI repeats the first one, two or three bytes
to form AAAA, ABAB or ABCA. A single STR then writes the destination.
At 16 and above B.HS goes straight to that STR. For each address register
the first site emits the routine and later sites call it with BL. The
value is always in the next register modulo nine. Both layout and
emission forget these entries after at most 131,136 records so BL can
reach every target. The original return address is saved on entry and
B0 calls keep their own return stack.

Require four inputs, three spare operand slots and two return slots.
One word replaces the four arguments. Charge 677 records. The two frame
moves cost 44, five slot stores cost 300 and six slot reads cost 216.
Add 8 for the last byte, 53 for the checked index with its adjustment,
53 for the word write, 1 for Drop and 2 for Call and Return.

Groups 72 and 73 replace only a direct Call. Its target must start
with a group 62 retreat by 0 through 65,535, compute the result, move
the same distance forward with group 62 and Return. Only a Const or
two Consts and Add can separate the moves. Neither reads the frame.
Group 73 adds the constants modulo 2^32.

CMP checks for unsigned underflow in the original offset. On success
the inverse returns to that same 16-bit offset, so neither store is
needed. Each helper still requires a return slot above the caller's.
The second helper needs three free operand slots above the result.
Charge 47 or 49 records including Call and Return. All entries into the
callee still reach the original code, even at an interior instruction.

Groups 74 and 75 require a retreat, a slot store of the argument,
a constant base, the product of a constant stride and a load from
the same slot, Add, the inverse frame move and Return. Require a
nonnegative word-aligned slot displacement from the original frame.
Check the retreat before storing. Both the slot and the scratch word
at 12 keep the argument. The original frame is unchanged after the
call and the address wraps at 32 bits.

Group 74 pushes the stride before the slot load and needs five free
operand slots. Group 75 loads the slot first and needs four. Both
consume and replace one operand. Each costs 146 records, including
both frame moves, the store, the load, two constants, Mul, Add, Call
and Return.

A single slot load immediately after a store to the same offset can
reuse the popped register. A single load after a descending pair can
reuse the lower slot. A paired load after a paired store to the same
two slots can reuse both registers. STP takes the lower word first,
exactly where LDP would put it. Both inputs were in registers and the
store freed two cache positions. A single store to the lower slot frees
one position. Push that register first, then reserve space and use LDR
for the higher slot unless the preceding group stored it. Byte 2567
records the group immediately before a single store. Read it only when
2565 names that single store. A descending STP ending at the higher
slot leaves that register intact across the STR, even when the STR
must reload its own input from the operand stack. A store to the higher
slot alone leaves the LDP unchanged. A single read after a load can duplicate
the word on top if its offset matches the last load. After a paired read this
is the higher slot, including when the pair reused two stored values.
Reserve space for the duplicate before writing its register.
Byte 2565 records the previous group and
is cleared at every segment boundary. Both helpers keep their full
charges, stack requirements and memory effects.

The first three take the constant in front of the call. No branch may lead to the
call between them, and the offset of a slot has to be a multiple of four from 16
to 16,380. `x10` keeps the address of the running frame until a record can change
the pointer. Reserve `w13` for the two-byte offset throughout the segment.
A slot access keeps both registers. A move updates the offset and drops
the old address. Swap, remainder and checked loads can use `w9` without
losing the offset.

In standalone and LRP1 images with a recognized frame move or slot access, keep
both registers valid across branches, calls and returns. Byte 2566 holds
2 for these images and zero otherwise. A byte or word store to an arbitrary
address can change either byte of the offset. Forget both registers and
reload before the next frame use or at the outgoing flush, whichever
comes first. After a frame move only the address needs rebuilding.
The repair goes before the next branch target. Every incoming path has
already restored both registers. LDRH and ADD preserve the flags of Lt.
Images without frame helpers skip both frame instructions at each site.

The [LRP1 runtime](darwin_process.lyr) uses `w12` for the input limit and
output count so buffer hits keep `x10`. After the checked Write pop,
LRP1 tests bit 14 of the next count with TBNZ. A count below 16 KiB
stores the byte at the old index and skips the call. The filling byte
goes through the original routine at 208 with the old count and byte
intact. Other process formats still flush each byte before a possible
fork. See the [boundary cases](../../../../tests/compiler/darwin/README.md#calls-of-a-process).

For LRP1 only, byte 3234 enables id 21 for the exact 41-record C0
[image word writer](../../../elaborate/parse.lyr). Check the four Write
opcodes, every literal and each primitive helper target. The Call keeps
its own fuel and return check. The body needs 449 more steps, including
two frame moves (22 each), four slot stores (60 each), four loads (36
each), 20 other records and Return. Require an input, three spare words,
a frame offset of at least 16 and room for a nested return. If any test
fails or the next four bytes would reach the flush, take the usual Call
so even a partial output before a trap is preserved.

Otherwise one unaligned little-endian STR appends the word. Two STPs
store the argument and its three low bytes as four words at offsets
16 through 28 from the original frame. The third byte also goes to
scratch word 12. Replace the argument with the high byte. The frame
and return stack retain their entry values. All other entries into
the writer still run its original records.

After a refill (including EOF), a
flush or a returning process import, rebuild the stack limits and any
frame registers. Refill keeps the read count in `w0` and recovers its link
from the stack. Flush has already recovered its link. Imports keep the
checked B0 return address in `x9`. The other process formats use the
segment-local convention and reserve no registers across host calls.

Helper 63 compares the unsigned index with its length. Word helpers 64
and 65 with memory below 16 MiB compute the last byte in 64 bits before
comparing it to the memory length. Byte loads and stores also
use LO for address checks in memories below 16 MiB. Value checks
against 256 and combined checks pass on LO for all memory sizes.
The first skips a local `br x26` on success. Later checks in range use
`b.hs` to that trap on failure. The word at byte 2568 holds its offset
until the cache is cleared. Layout counts the segment header after the
body and emission writes it first. Distances between checks in the
same body agree in both passes. Header traps use a separate slot.
TST for large power-of-two memories keeps its own EQ branch.

[C0 word_address](../../../bootstrap/c0/core/image.lyr) follows the index
helper with `Const 4294967293, Add`. Group 70 consumes those two records
only if neither is a target. It charges 53 units and keeps the input,
operand peak and return requirements of the helper. The comparison and
the store at 4 still use the original last-byte index. For a known index
from 3 through 4098, add its value minus three to the base with one
immediate, or keep the base at index 3. Other indices retain both steps.

[C0 store_byte](../../../bootstrap/c0/core/expressions.lyr) saves the
value at byte 2, calls the index helper and loads byte 2 before and after
the destination store. Group 71 requires all nine records and no entry
into the last eight. It takes four inputs and needs two free operand
slots (three after the first store) and one return slot. Its charge is
51 for the checked call plus eight other records. Check the value before
saving it. The index helper can only write bytes 4 through 7, so the
saved register still holds the byte to store and return. This also works
when the destination is byte 2. Check the wrapping address before STRB
and invalidate the frame registers because the store can reach 0 or 1.

For a frame increment, the offset and the amount each fit in 16 bits.
Their sum is at most 131070. Bit 16 is set exactly when the sum overflows.
A first check uses `tbz w13,#16` to skip a fresh BR x26 on success.
A later one can use `tbnz w13,#16` to reach that BR on failure. A decrement
checks for borrow and can use B.LO to the same trap.

Memory and frame checks can share the helper trap across segments. Both
passes reset it before the first cached operation at least 320 image bytes
from the start of the current window. Start at image byte zero and restart
at that operation. Two checks in a window span at most 64 B0 records,
including both ends. At fewer than 128 machine instructions per record,
the backward distance fits even the signed 14-bit displacement of TBNZ.
Using image offsets keeps this decision independent of when each pass
counts the current segment header. The transfer through x26 still selects
the trap of the running thread.

Two loads in increasing order can use id 67 when the first
offset is at most 252 and no branch enters at the second constant. The
pair charges 72 records and needs five spare operand slots. The second
load starts one word higher and reuses the first call's return slot.
Two stores in decreasing order can use id 68 or 69 with the same
conditions on the lower offset and entry to the second constant.
They consume two inputs, need three spare slots and one free return
slot, and charge 120 records. STP writes the second input popped
to the lower address and the first to the higher address.

A group charges all its records and needs as much room on both stacks as they do.
It also leaves the lowest 16 bytes of the memory as they do, since a program can
read them. Groups 66, 69 and 76 through 79 may omit a store at 12 when a
later store replaces it before anything reads it. Groups 66 and 69 inspect
at most 32 more records. If the last record starts a slot read or a frame move, stop
there. Skipping both records would wrap the remaining count.

When both operands are constants, id 65 uses STR from x19 for a
destination divisible by four below 16,384, or STUR at an unaligned
address below 256. The entire word fits even the smallest memory.
Store a zero from WZR. A direct store still writes the word at 12, leaves the address
plus four and cannot change the frame pointer. It requires an address
of at least 16.

Id 65 preserves the effect of copying bytes from 12 through 15 in order.
For destinations 13 through 15 the shared BFI sequence described above
reproduces the bytes overwritten before the helper reads them.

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
neither check. Load and Store use immediate byte offsets for known addresses
below 4096, which fit every memory. Other addresses keep their range check.
Store checks the value unless it is a known byte and uses WZR for a known
zero. Division keeps its zero check. A program whose fuel ends inside a segment
reports exhausted fuel even if one of these checks would have failed first.

For each cached id, `effect` gives the input count, peak extra words,
pushes, pops and fuel in one match. Count the helper's records even when
the emitter replaces a call with a few instructions. The early range
45 through 52 covers the ordinary binary operations. Group 40 also
consumes two operands and leaves one, but costs three records. Keep it
outside that range. When changing dispatch, compare each linker with
its previous version on identical input. Run the
[Darwin tables](../../../../tests/compiler/darwin/README.md) for traps and
the last unit of fuel.

When the address is already in a register and the value still needs a
check, Store tests both before STRB. For a memory of 2^k bytes, ORR
combines the value with the address shifted right by k - 8. The result
is below 256 exactly when both operands fit. For other sizes a comparison
and CSINV substitute all ones for the value if the address is out of
range. Both paths test w9 and leave the source registers intact.

A segment opens at its first plain record and ends at a Jump, Zero or
Call target. Halt, Read, Write, Jump, Zero, Call and Return end it too
and pay separately. A cached Zero and id 20 leave their fuel check
to the next instruction. The header charges at most 4095 records.
It subtracts the charge and requires PL (nonnegative). Check
each nonzero stack requirement with CCMP. For n inputs require
`x23 < x20 - 4 * (n - 1)`, for n free slots require
`x20 + 4 * (n - 1) < x24`, and for a helper require `x21 < x25`.
Both stacks are aligned and in bounds at entry. A one-slot check uses
the pointers directly. Three slots fit when `x14 >= x20`, four when
`x20 < x14`. Five slots fit when `x15 >= x20`, six when `x20 < x15`.
Each saves an addition in standalone and LRP1 images. The other process
formats keep the general checks. Each comparison requires
the previous test to pass. The three- and five-slot tests succeed on HS and
clear carry when skipped. The others succeed on LO and set carry
when skipped.

An ordinary Call immediately after a segment with a helper can reuse
its return slot check. No inlined helper changes x21. Id 20 requires
an open segment, at least one checked slot and no edge to the Call
itself. It still subtracts one after the segment, since charging it
earlier could turn a helper trap into a fuel diagnostic. It saves the
return address and branches directly. The marked target always checks
fuel, so a negative budget cannot reach I/O or another unchecked debit.
A Call at a target or after a segment without a helper keeps its check.

Segment headers, checked Call (including a fused Const) and Return share a
BR x26. The first check branches over it on success. When the BR is at
most 1 MiB behind a later conditional branch, the branch goes back to it
on failure and success falls through. Otherwise the check supplies a new
BR x26. Call fails on HS after the space check and Return fails on LS
after checking for a saved address. Both passes start without an address
and remember the most recent one. The header takes 8 bytes plus 4
per comparison, 4 per adjustment for multiple slots and 4 for a new BR.
Layout counts it when the segment closes, before recording the next
target. Every branch target starts a segment or runs its own checks.
It requires the deepest input below x20 and the highest transient peak
above it, each at most 31 words. The depth also stays within 31 words
of the segment's start, so every cached slot is within reach of a
signed 9-bit LDUR or STUR offset. When flushing two adjacent slots,
STP uses a signed 7-bit offset in words. Constants use the register
of their own slot or wzr for zero. A single slot uses STUR. If the
final store starts at x20, post-indexed STP or STR advances x20 by
eight or four bytes in the same instruction.

[C0 word_address](../../../bootstrap/c0/core/image.lyr) checks the last
byte of a word. The eight records `Const 3, Add, Dup, Const 3, Lt, Const 3,
Mul, Sub` keep the original index if adding three wraps. Otherwise they
leave the sum. Group 53 uses ADDS and CSEL, or folds a known index.
It charges eight records, needs one input and two free slots and leaves
the depth unchanged. An edge into any of the last seven records rules
out the group. The bounds check following the calculation stays in place.

A plain `Dup` with an empty cache loads the copy with LDUR. The original
stays in memory below the cached slots. A later consumer such as Add
reloads it, while Zero can consume the copy without a store. The segment
still requires an input and a free slot.

For `Dup, Const k, Eq, Zero` with a 12-bit unsigned k, group 54 reads
the original operand without changing it. SUB writes the difference
to a separate register. An uncached input loads directly into that
register and needs no write back or subtraction for k = 0. A constant
input folds to a boolean. The group charges three records, requires
one input and two free slots, and leaves one extra word for Zero.
Zero keeps its own fuel charge. An edge into Const, Eq or Zero disables
the group.

Group 55 takes `Mul, Add` or `Mul, Sub` only if no branch or call can
enter the second record. It charges two records, takes three inputs and
leaves one word. MADD or MSUB uses the low word of the product, so even
a wrapping multiply gives the same result. With one power of two as a
factor, ADD or SUB shifts the other register. A known accumulator, two
known factors or another constant factor use the ordinary steps.

Group 59 takes `Const 2^a, Div, Const 2^b, Rem` with both exponents
in 1 through 31 and no edge into the last three records. The group
needs one input, one free slot and four fuel units. UBFX extracts
bits a through min(31, a + b - 1). Unsigned division shifts in zeros,
so a field extending past bit 31 needs no further masking. A known
input folds directly. Zero divisors keep their traps.

Inside a segment the operand stack lives in registers and constants.
The stack position p, counted in words from x20, keeps a register value
in w(p mod 9), so at most nine positions are cached. When two or more
inputs are missing, LDP reads the highest two missing words below the
cache. Repeat for four missing words. A single remaining word uses LDUR.
Both use the depth checked at segment entry. Const pushes a known value.
Arithmetic folds two constants, except for division and
remainder by zero. A constant divisor of 2^n gives an unsigned shift
or a low-bit mask. Division by one keeps the input and remainder by
one gives zero.

For any other known positive divisor and a register dividend, Div
uses the [word quotient rule](../../../../coda/arch/aarch64/quotients.lyr).
MOVZ and MOVK put the multiplier in w9 and clear the upper half of x9.
UMULL or UMADDL forms the product in the dividend register. The latter
adds x9 to include one more copy of the multiplier without incrementing
the dividend. LSR by 33 to 63 bits leaves the quotient in the low word.
The X fixture divides 165 by 3 and 55, checking both forms at exact
multiples.

For Rem with the same inputs, the quotient goes to the register of
the consumed divisor. The cache assigns consecutive slots to distinct
registers, including the wrap from w8 to w0. Reload the divisor into
w9 and use MSUB to subtract the product from the original dividend.
The X fixture also checks that 165 leaves a remainder of 5 modulo 10.
A zero divisor still traps.

A factor of 2^n on either side of Mul gives a 32-bit
left shift. For 2^n + 1 with n from 1 through 31, ADD reads the same
word twice, shifting its second input left by n. For −2^n and
1 − 2^n, SUB takes the shifted word away from zero or the original
word. At n = 31 these factors already match the positive forms.
A zero factor or two unknown factors still use Mul. All forms replace
the lower operand and wrap at 32 bits. Multiplying by one
therefore needs at most a register move. The segment still charges every
original record. Add, Sub, Eq and unsigned Lt take a right operand below
4096 directly. For a multiple of 4096 below 2^24 they use the same 12-bit
field with LSL #12. For Add and Sub, a right operand from
−4095 to −1 modulo 2^32 becomes the positive immediate of the opposite
operation. Eq and unsigned Lt keep the original value. Swap moves values
between the two registers. Drop of an uncached slot only lowers the
virtual top. A push that needs a tenth position first stores the
lowest one. Before a header, a self-checked record or a record that
ends the segment, the cache stores every cached position and moves x20
to the virtual top, so memory and x20 match the record-by-record
result whenever a check, I/O or branch can observe them.

Layout runs the same generator in a counting mode, so both passes
choose identical code. A generator returns the bytes it emitted, and
that sum is the only size layout records. The Mach-O writer uses
little-endian `get4` for complete words of a template or literal, even
at unaligned offsets, and byte loads for the final one to three bytes.
Its `output_word` returns the high byte for the same buffered path as the
parser image writer. Both `word` and the instruction generator `gen`
return four regardless of that byte. In counting mode `gen` writes nothing.

A segment checks the maximum number of free return slots required by
its groups. A helper needs one. For groups 72 through 75, check that
`x21 + 8 < x25` before using the result. This leaves room for both
the caller and a helper.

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
| 0 | Store at 0, 4095 and 4096. Input A gives 41 2a ff 00. EOF traps on Store |
| 1, 2 | Exit 1 on Dup with an empty or full stack |
| 3, 4 | Exit 1 on Add with one input or Const and Call with no free operand |
| 5 | Reject internal opcode 26 after Halt |
| 6 | Read AB and write AB99876543210 across a register wrap, a spill and an odd tail |
| 7 | Read `zAza!`, drop `!`, then write `R` from `122 - (65 - (122 - 97))` |
| 8 | Read one byte, then trap on Swap with only one word |
| 9 | A zero byte jumps over the first Add and prints B. A nonzero byte falls through both Adds and prints C |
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
| X | Divide and take remainders of an input byte and EOF by constant divisors |
| Y | Take a remainder of two input bytes and reject a zero divisor |
| Z | Twelve bytes of 01 for EOF times 0, 1, 2, 3, 5, 7, 65536, 2^31 and 2^31 + 1, including swapped operands |
| a | A zero byte gives A and a nonzero byte gives B after Dup |
| b | A zero byte jumps to an empty Zero and traps. A nonzero byte exits 0 |
| c | Write GFEDC, two zero bytes, B and twice the input byte. Input 80 hex traps at the last Write |
| d | Read A and write five ones for unsigned Lt and wrapping Add and Sub at −4095 and −4096 |
| e | Write Z for zero, A for A and B otherwise, testing two unmarked branches |
| f | Check folded comparisons and a shared Zero. A zero byte or xA gives A, xB gives B |
| g | Skip 30,000 Writes in either direction. A zero byte and X give B, other inputs give A |
| h, i | Write X then trap on Drop at the last backward branch offset and one word beyond |
| j, k, l | Dup at depth 0, 4095 or 4096. Only k reaches Halt |
| m | Add 3 to A to write D. Keep the EOF word on overflow and write its low byte ff |
| n | Enter the last Sub with X and 3 and write U |
| o, p | Adjust an index with two or one free slots. Only o reaches Halt |
| q | Test an input against A and keep it. A gives =A and B gives B |
| r | Jump into Eq with unequal operands and skip the Write |
| s, t | Test a duplicate with two or one free slots. Only s reaches Halt |
| u, v | Store at the end of a one or three MiB memory and reject the next byte |
| w | Compare, add and subtract at the upper limit of a shifted 12-bit immediate |
| x | Read seven bytes for a + b*c − d*e + 16*f + g. A Jump enters the last Add |
| y | Write X for a byte below B. Equality, greater bytes and EOF write nothing |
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
between files. To reproduce suite 65, first compact the core files with
[core_code](../../../../tests/compiler/core.lyr), then join the fixture
and compile with the ordinary source limit of 122879 bytes. A wide build
alone can miss a source overflow here.
Lower and link the resulting B0 as a generator. Feed the generator one
ASCII selector, lower and link its stdout, then check the program's
stdout and exit status separately.

| Selector | Output | Exit | Probe |
| --- | --- | --- | --- |
| 3, 4 | XY | 0 | Fill the final three or four operand slots after Read |
| 5, 6 | X | 1 | Repeat with one fewer slot available |
| d, e | XY | 0 | Fill the final five or six operand slots after Read |
| f, g | X | 1 | Repeat with one fewer slot available |
| 7, 8 | X | 0 | Jump forward and back by 2,047 or 2,048 records |
| G | AB | 0 | Keep the offset through remainder and reload it after a byte store |
| H | X | 1 | Add 61439 and 4096, write X and trap on adding one |
| h | ABCD | 0 | Change the frame before Lt and Zero, Jump and Read |
| i | ABC | 0 | Extract two fields and jump directly to the modulus |
| j | ABDC | 0 | Check two word offsets, read the saved index and jump to the adjustment |
| k | A | 1 | Reject an index equal to the length before the adjustment |
| n | BBAB | 0 | Put B at the last byte, observe the result, scratch, index and destination |
| o | empty | 1 | Reject a value of 256 before any output |
| I | ABC | 0 | Lt across a flush, unsigned EOF and a Jump to Zero |
| K | ABBAABBAEBBEEEFFEDFFDCDDC | 0 | Check matching and mismatched store runs and single stores to each slot |
| L | ABCEEE | 0 | Read after a pair, a different slot, a skipped store and twice after a matching store, then check address 12 |
| A | ABA | 0 | Store at 256 and 252 and read the last word at 12 |
| B | BCB | 0 | Jump to the second store and preserve C at 256 |
| M | XAAAB | 0 | Move after slots, a register swap and another move |
| R | X | 1 | Move below zero after reading a slot |
| D | XZ | 0 | Load offsets 252 and 256 after filling the register cache |
| T | XY | 0 | Jump to the second offset, leaving Y in place of Z |
| S | X | 0 | Backward Zero into the second half of the store |
| C | X | 0 | Jump directly to the Call after a skipped Const |
| N | X | 0 | A load with 65792 in place of 256, which differs in the high half |
| F | X | 1 | Return from a final Const and Call |
| O | See below | 0 | Copy ABCD to 13, 14, 15 and 16, in order |
| l, m | 01 XX | 0 | Check the next address, byte 12 and the word at 17 or 16380 |
| 0 | X | 0 | Two word stores and a load ending at the last byte of memory |
| 1 | empty | 1 | The load starts one byte too late |
| 2 | empty | 1 | The second store starts one byte too late |
| 9 | X | 0 | Index 4095 of 4096 reaches the last word after an earlier load |
| E | empty | 1 | Index 4095 of 4095 fails after a valid word access |
| J | empty | 1 | A valid index points one byte past the last word start |
| P | empty | 1 | Last-byte calculation at 0xffffffff |
| U, X | X | 0 | Exactly the five billion records of 1 MiB, including Halt |
| V, Y | X | 1 | Fuel runs out before Halt |
| W, Z | empty | 1 | Fuel runs out before Write |

O writes the next address, the four destination bytes and byte 15 after each
copy. Expect 11 AAAAA, 12 ABABB, 13 ABCAA and 14 ABCDD with the addresses
in hex and the letters in ASCII.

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
