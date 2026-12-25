# C0 to B0 calling convention

This private convention is shared by C0, which writes it, and the backends, which
replace [calls of its runtime](#runtime) by shorter code. It specifies no stable
ABI for foreign languages or later editions.

## Calls

The entry code takes the room for all frames, sets the end of the arena to
65536, calls main with one zero word, drops the u32 result, then halts. An input
or a result `()` has no word. Then a jump to the call stands in place of the push,
or a halt in place of the drop. A call evaluates its argument once, left to right,
before touching the destination frame. The operand stack contains the
flattened argument in source order, with the last word on top. A separate B0
return stack holds continuation addresses.
Targets, fixups and branch operands are absolute B0 instruction indices.

On entry a function takes its [frame](#frames) and stores argument words
in reverse pop order into ascending logical slots. Pattern bindings name
contiguous ranges. Wildcards consume their full range. A local initializer
runs before its binding becomes visible. Scope exit restores the binding
and slot cursors. A computed value of the unit is a function without inputs:
its call takes nothing from the operand stack. The result stays on the
operand stack while the function gives its frame back and returns.

### Calls in tail position

A call in an arm is in tail position only if nothing follows the last arm of its
match, also behind the parentheses around it. The function computes every new
word while its frame is still readable, also when arguments change places. Then
one of these follows:

| Called function | Records | Return address |
| --- | --- | --- |
| The same one | A jump to its argument stores. The frame stays | That of the first call |
| A small one that can be [copied](#copies-of-small-functions) | The copy. The function goes on to its end | None |
| Any other one | The size of the frame, the move that gives it back, and a jump to the first record of the called function | That of the caller |

A jump to the first record of a function is always such a call, so a tool that
follows calls has to follow these jumps, too. Each function still has one return,
its last record, even if no way leads there.

### Copies of small functions

A call of a small function costs far more than the function does. For
`let kind := | (b : bytes) (p : u32) : u32 -> get (b, p)` the frame, the stores and
the loads take 334 of its 386 records. So C0 copies the function instead of the
call if all of this holds:

- The definition ends before the call.
- The function loads all its input words first, once each and in order, and then
  uses no slot. A function that uses no slot at all is fine, too.
- It calls only routines of the runtime, and no function in tail position. A copy
  inside it is no call.
- No jump leads to its stores, as a tail call of itself does.
- At most 16 records follow the loads.

The input words are on the operand stack already, so the copy is what follows the
loads up to where the frame goes back. Its jumps move with it. It takes no frame
and no return address. The function itself goes like any other if no call of it
remains. The image of the evaluator of the next dialect is a fifth larger with
copies, and it takes 10.0 ms instead of 14.1 for a loop of 1,100 rounds.

Write the inputs in the order in which the function needs them, as in
`i * 16 + base` and not `base + i * 16`, if it is called often.

## Layout

| Value | Flattened words |
| --- | --- |
| u32 | One unsigned 32-bit word |
| bool | One word, false 0 or true 1 |
| bytes | Base byte offset followed by length |
| () | No words |
| (A, B) | All words of A followed by all words of B |
| Enumeration, a sum of bare names | The zero-based variant tag |
| Any other nominal sum | The zero-based variant tag followed by one payload word |
| List | 0, 0 when it is empty, or 1 and the offset of a record of the first item and the rest |

A nullary variant of such a sum stores zero. A single-word payload is inline.
Any other payload stores the offset of an arena record containing its
flattened words in little-endian order, none for `()`. This indirection
bounds the representation of a recursive type. Matching consumes the tag and
payload on the chosen branch.
A rejected branch cannot evaluate its body. Equal widths do not imply type
equality. The compiler checks field order, nesting and nominal identity.

## Frames

The first 65536 bytes of the memory hold the frames of all open calls. The
lowest 32 of them belong to the runtime. All numbers are little-endian.

| Bytes | Content |
| --- | --- |
| 0–1 | The frame pointer, which counts the free bytes below the frame of the running function |
| 2 | The byte that `put` stores and `write` sends, until the place is known |
| 4–7 | An index, while it is compared with a length |
| 8–11 | The end of the arena in use |
| 12–15 | The word that is stored |

The frames lie above and grow down. They share 64512 bytes. Slot i of a frame is
the word at the frame pointer + 32 + 4 * i. A function takes the room that it
needs and no more. C0 knows the number when it reaches the end of the function,
and patches it into the first record. It is the largest of these:

- Four bytes for each slot.
- Sixteen bytes for each word that waits on the operand stack while the function
  calls another one. One such word counts at least, so no frame is smaller than
  16 bytes.
- Sixteen bytes for each word above 57 that the function has there at any time.

A function starts by adding its size below zero to the frame pointer. It ends by
adding the size, and the return follows. The frame pointer has two bytes, and a
number below zero does not fit. So a call that finds too little room stops the
program before it writes a slot. A unit that asks for more memory gets no more
room for frames. A pointer of three bytes would cost five records more in each
access to a slot.

### One check for three stacks

B0 has 4096 entries for operands and 4096 for return addresses. Neither ends
before the frames do:

- Each open call has a frame of 16 bytes or more. So at most 4032 are open, and
  a routine of the runtime needs two return addresses more. A call in tail
  position takes over the return address of a frame that has gone.
- The words that wait in the open calls are at most a sixteenth of the bytes of
  their frames. The running function has at most 57 words more than a sixteenth
  of its own frame, and a routine of the runtime needs seven more. All frames
  have 64512 bytes, so these are 4032 + 57 + 7 = 4096 words.

`slack ()` divides the free bytes by the largest frame of the image. So at least
that many calls more can nest, whichever functions they are.

## Runtime

Every image starts with the same 246 records, but for the two around the call of
main and the size of the memory. The functions of the program follow.

| Records | Routine | Takes | Leaves | Cost with its call |
| --- | --- | --- | --- | --- |
| 0 | Jump to the entry | | | |
| 1–3 | Trap: a load beyond the memory | | | |
| 4–61 | Store in a slot | Word, offset | | 60 |
| 62–95 | Load a slot | Offset | Word | 36 |
| 70–95 | Load a word | Address | Word | 27 |
| 96–115 | Move the frame pointer | Number of bytes | | 22 |
| 116–165 | Check an index | Base, length, index | Base + index | 51 |
| 166–217 | Write a word | Address, word | Address + 4 | 53 |
| 218–236 | Allocate | Number of bytes | Base, number of bytes | 150 |
| 237–245 | Entry | | | |

The offset of slot i is 32 + 4 * i. The first two and the fourth of these routines
always get a constant, so their costs count its record too.

The backends know the routines by their records. One place in each compares them:
`elf_helpers` in [linux_x64.lyr](../../../compiler/backends/native/linux_x64.lyr)
for Linux, [darwin_helpers.lyr](../../../compiler/backends/native/darwin_helpers.lyr)
for macOS and [runtime.lyr](../../../../coda/lift/runtime.lyr) for Coda. An image
with other records there still runs correctly, but each record for itself. So
change a routine together with these places and with
[the tests that spell it](../../../../tests/compiler/native/helpers.lyr).

```text
store in a slot    1LbM0LAASDbRcSWbQDbRdSWbQDbReSWbQfSWDcLWD1AdLWD2AeLW3AfLWr
load a slot        1LbM0LAAD2ADLS1ALbMAwMSDLS1ALbMAAr
move the pointer   1LbM0LAADbR0SWbQ1SWr
check an index     DDbR4SWbQDbR5SWbQDbR6SWbQ7SWSTZ7LbM6LAbM5LAbM4LAAr
write a word       DbRcSWbQDbRdSWbQDbReSWbQfSWDcLWD1AdLWD2AeLWD3AfLW4Ar
```

A digit is a constant, c to f are 12 to 15, b is 256 and w is 65536. The other
letters are Dup, Swap, Add, Mul, Div as Q, Rem, Lt as T, Zero as Z, Load, Store
as W and Return as r. Z leads to the trap.

A word goes through the bytes from 12 on, since only Dup and Swap reach the
operands below the top. A store writes its bytes in order, so it also defines what
happens when the place overlaps those bytes. A backend may write the word at once
where the result is the same.

## Bounds and lifetime

Slots 0–61 are available to bindings. The arena grows from 65536 to the end of the
[memory](../../b0/README.md#memory), which is 1048576 for a unit that does not
ask for more. Before moving the end, compare
the requested count with the remaining capacity. Empty regions are legal.
Every byte access checks the exclusive region bound. `get4` and `put4` check the
index p + 3 of their last byte, less 3 if it is below 3. That happens when p + 3
wraps, and gives a number above every length. The address of the last byte less 3 is
then the place that the runtime's routines load a word from or write it to. So
`get4` takes 88 records after its inputs and `put4` 247, where four calls of `get`
or `put` and the arithmetic take about 700 and 1,000. Copies share storage
and remain usable after return. No region is freed during an invocation.
The B0 runtime separately bounds the full memory and rejects stores above
255. The Linux backend retains these checks.
