# C0 to B0 calling convention

This private convention is shared by the B0 and Linux code generators.
It specifies no stable ABI for foreign languages or later editions.

## Calls

The entry code initializes the arena cursor at 65536, calls main with
one zero word, drops the u32 result, then halts. An input or a result `()`
has no word. Then a jump to the call stands in place of the push, or a halt
in place of the drop. A call evaluates its argument once, left to right,
before touching the destination frame. The operand stack contains the
flattened argument in source order, with the last word on top. A separate B0
return stack holds continuation addresses.
Targets, fixups and branch operands are absolute B0 instruction indices.

On entry a function increments the frame byte and stores argument words
in reverse pop order into ascending logical slots. Pattern bindings name
contiguous ranges. Wildcards consume their full range. A local initializer
runs before its binding becomes visible. Scope exit restores the binding
and slot cursors. A computed value of the unit is a function without inputs:
its call takes nothing from the operand stack. The result stays on the
operand stack while the function decrements the frame byte and returns. A
direct self call in tail position jumps to the argument stores after
computing every new word. A call in an arm is in tail position only if
nothing follows the last arm of its match, also behind the parentheses
around it. The previous frame remains readable during evaluation,
including when swapping arguments.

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

## Bounds and lifetime

Each frame is 256 bytes. Word i starts at frame * 256 + 4 * i. Frames
1 through 255 are available, including main. An additional non-tail call
traps on byte overflow before it can overwrite frame zero. Slots 0–61
are available to bindings. Slots 62–63 are scratch space. Frame zero holds
the frame index at byte 0, the selected store offset (4 * i) at byte 1,
the pending byte at 2, and the arena cursor at bytes 8–11. A slot load
receives the same offset on the operand stack. It computes one address
and reads two little-endian halfwords. The two B0 stacks have independent
4096-word limits.

The arena grows from 65536 to the end of the
[memory](../../b0/README.md#memory), which is 1048576 for a unit that does not
ask for more. Before increasing the cursor, compare
the requested count with the remaining capacity. Empty regions are legal.
Every byte access checks the exclusive region bound. Copies share storage
and remain usable after return. No region is freed during an invocation.
The B0 runtime separately bounds the full memory and rejects stores above
255. The Linux backend retains these checks.
