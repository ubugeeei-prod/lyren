# Compilers that give wrong code

GCC, LLVM and Cranelift, read in December 2026 for what [Coda](../../../coda) could do
wrong in the same way:

- `llvm/llvm-project`, the 3,115 issues with the label `miscompilation`: all sorted by
  the words of their titles, 740 titles read, and the beginning of 46 texts.
- `bytecodealliance/wasmtime`, all 118 advisories by title, 20 of them read, and the
  titles of 91 issues about wrong code.
- GCC, the keyword `wrong-code`: the 10,000 bugs that one request of its list gives, of
  which 6,038 are about the middle, the processors and the optimizers. Those were sorted
  by the words of their titles, and about 140 titles on shifts and divisions were read.

The compiler of the JVM stands with the [virtual machines](virtual_machines.md).

## Where LLVM goes wrong

Of the 3,115 titles 1,486 are about processors, languages or passes that have nothing
like them here. The others:

| About | Titles |
| --- | --- |
| Memory: two places held to be one or two, writes that go or move | 355 |
| Values without a meaning: `undef`, `poison`, flags that promise no wrap | 315 |
| Ranges and known bits | 204 |
| Loops | 197 |
| Calls, their conventions and tail calls | 151 |
| Narrow types and extensions | 135 |
| Registers and what is spilled | 93 |
| Selects and control flow | 84 |
| Shifts and rotations | 41 |
| Multiplication and division | 32 |
| No group fits | 22 |

Coda has no `undef`, no `poison` and no flag. Every operation has one result or a trap,
so the second row has no counterpart.

## What a pass or a lowerer could do wrong

| Mechanism | There | Here |
| --- | --- | --- |
| A fact of one turn, or of the way out, is used in every turn of a loop | llvm#255027, llvm#255537, llvm#255050 | `test_behind_a_loop`, `counter_cut_to_mask` |
| An order is decided as if a sum could not wrap | llvm#255423 | `successor_is_smaller` |
| An equality of two products is one of their factors | llvm#252967 | `factor_above_product` |
| A division goes in front of the test of its divisor | llvm#245461, llvm#237873, llvm#233317, llvm#255531 | `divide_checked`, `quotient_by_itself` |
| Something goes in front of a call that does not come back | llvm#232385, llvm#241506, llvm#51188 | `written_before_failure` |
| Operands are lost where a call takes the place of its caller | llvm#199224, llvm#105223, llvm#109279 | `last_call_takes_places`, `tail_call_keeps_temporary` |
| A comparison serves as a branch and as a number | llvm#254430, llvm#234549 | Drawn modules |
| A register for a moment is still in use | llvm#237885 | Drawn modules |
| A frame or a branch is longer than its instruction holds | llvm#213960, llvm#175190, CVE-2026-115893, CVE-2026-147386 | Modules at the limits |
| A constant at the end of what an instruction holds | llvm#252496, CVE-2022-31169 | `halves_order_plain`, `halves_order_signed`, modules at the limits |
| A shift by the width, or one in front of the test of its count | llvm#1697, llvm#244328, GCC 106884 | `shifts_joined`, `shift_by_the_width`, `shift_behind_its_guard` |
| Two shifts become one, and the bits between them or the sign are wrong | GCC 78447, GCC 27743 | `shifts_opposed`, `shift_keeps_sign_once` |
| Two shifts are taken for a rotation | GCC 117927 | `rotated_by_zero` |
| A signed division by a power of two is a shift or a mask | GCC 18045, GCC 34070, GCC 27116 | `quotients_of_signed`, `quotient_with_turned_sign` |
| A remainder is known although the product in front of it wraps | GCC 42615, GCC 36548 | `remainder_of_wrapped_product` |
| A test of a quotient becomes a range, whose end wraps | GCC 17894 | `quotient_is_the_last` |
| The upper half of a register is taken for clean | llvm#242379, llvm#244525, llvm#241868, CVE-2021-32629, CVE-2023-26489 | `widened_word`, `widened_signed_word` |

## Drawn modules

A program in Lyren reaches only what the generator writes. So modules of Coda were drawn
as well, and each one ran in a small interpreter in Python, which knows only the rules
of the [format](../../../coda/README.md) and shares nothing with Coda.

| Drawn | How many | Differences |
| --- | --- | --- |
| All kinds of instructions, before and after a random list of passes | about 2,170 modules | 0 |
| Guards and ranges in front of what they decide | 8,400 modules | 0 |
| Stores and loads at few addresses, for the pass `loads` | 32,000 modules | 0 |
| Guards, ranges, wide numbers and tail calls on six Linux targets | 117,792 runs | 0 |
| Stores and loads, and all kinds, on six Linux targets, about half of them lowered in several runs | about 15,000 runs | 0 |
| Frames, branches, tables and constants at the limits, on macOS and the six | Some sizes on each side of a limit | 0 |
| Room for 65,535 bytes on one way and less on the other, on x86-64 | 96 modules | 1, repaired in #3214 |

To see that such a run would notice something, the pass `loads` was broken in three
ways: it kept its facts over a call, took 256 for a byte, and did not compare widths.
The first drawing missed the second one, since it seldom showed what a load gave. The
later one, with which 12,000 of the modules were made, finds all three.
