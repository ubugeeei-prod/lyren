# Contract compilers and range checkers

Vyper, Solidity and the verifier of eBPF in Linux: compilers and checkers whose mistakes
get an advisory, because the programs that they let through hold money or run in a
kernel. With them stand three advisories of Cranelift and two of V8 about numbers. Read
in December 2026: the titles of the 55 advisories of
[Vyper](https://github.com/vyperlang/vyper/security/advisories) and the beginning of 26,
the names of the 72 entries in the [list of bugs of
Solidity](https://docs.soliditylang.org/en/latest/bugs.html) and the summaries of those
from 2018 on, and the beginning of 29 entries about the verifier. The fixes themselves
were not read.

No program below found a wrong answer. All give the same in the evaluator and in native
code.

## Order and number of evaluations

| Mechanism | There | Here |
| --- | --- | --- |
| The right operand runs before the left one | CVE-2023-40015 | `operators_in_order` |
| Named arguments run or land in the order of the call | SOL-2026-6 | `fields_in_order` |
| An operand is dropped because the result does not need it | CVE-2025-47285, CVE-2025-47774, SOL-2023-1 | `product_with_zero_runs` |
| The place of an assignment is found before its value changes the container | CVE-2025-27105 | The container is lent while its place is in use: `vector_pops_in_value`. An operand that was read before is a copy: `popped_behind_its_element` |
| A write is removed because a later call may end the program | SOL-2022-7 | `written_before_failure` |
| A write is removed because one path writes again | SOL-2020-1 | `written_in_one_arm` |

## Places that overlap

| Mechanism | There | Here |
| --- | --- | --- |
| The frame of a call lies where a literal is being built | CVE-2021-41121, GHSA-2r3x-4mrv-mcxf, GHSA-22wc-c9wj-6q2v | `calls_in_array` |
| Source and target of an assignment share parts | CVE-2023-31146, SOL-2026-8 | `pair_from_itself`, `tree_replaced_by_part` |
| Two functions that call each other keep locals in one fixed place | SOL-2026-2, SOL-2026-4 | `recursion_keeps_locals` |
| What an array held before shows when it grows again | SOL-2020-10, SOL-2020-11, SOL-2022-5 | `vector_shrinks_and_grows` |
| A pattern that skips a part counts its words wrongly | SOL-2020-4 | `parts_left_out` |
| Two arms give arrays of other lengths under one type | GHSA-cw3h-xwxq-8cx2 | A slice brings its length: `slices_of_two_lengths` |

## Texts and names

| Mechanism | There | Here |
| --- | --- | --- |
| A character of several bytes moves the text of a later literal | GHSA-r3c7-7xwm-6vfw | `literal_behind_wide` |
| A character that ends a line for one reader and not for another | CVE-2026-114116 | `literal_behind_separator`, `separator_in_comment` |
| An escaped backslash is read as the start of an escape | SOL-2020-7 | `backslash_kept` |
| A local name replaces a constant inside another constant | GHSA-2489-32vh-8rrc | `constant_beside_local` |

## Numbers

| Mechanism | There | Here |
| --- | --- | --- |
| The end of a slice is a sum that wraps below its bound | CVE-2024-24561 | `slice_bound_wraps` |
| Two shifts become one, and the sum of the counts wraps | SOL-2019-1 | `shifts_joined` |
| A narrow signed number keeps or loses its upper bits | SOL-2019-8, SOL-2021-3 | `narrow_signed_stored` |
| A result of 32 bits is widened with what stood above it | CVE-2021-32629, CVE-2023-26489, CVE-2021-21220 | `widened_word`, `widened_signed_word` |
| A constant of a wide operation is extended wrongly | CVE-2022-31169 | `halves_order_plain`, `halves_order_signed` |

## What a guard says

A range checker keeps bounds for the whole register and for its lower half. Most of its
bugs carry a fact from one of the two to the other. The [prover](../../../lyren/prove)
keeps no such pair: a guard is a fact about the numbers that it names, and the result of
a conversion is the number itself only where a proof says that it fits. Each refusal has
a twin whose guard is right.

| Mechanism | There | Here |
| --- | --- | --- |
| A fact about 64 bits is taken for the low 32, or the reverse | CVE-2020-8835, CVE-2021-31440 | `low_byte_is_known`, `divisor_low_word` |
| The bounds of a bitwise operation forget a bit | CVE-2020-27194, CVE-2021-3490 | `masks_joined` |
| The bounds of a shift belong to another width or count | CVE-2018-18445 | `index_shifted_word` |
| A comparison that cannot hold, or of a register with itself, leaves bounds behind | CVE-2024-41003 | `guard_never_holds`, `guard_compares_itself` |
| The range of a difference leaves out that it wraps | CVE-2020-16040 | `remainders_apart` |
| Division and remainder by a register that is zero in 32 bits | CVE-2021-3444, CVE-2021-3600 | A divisor needs a proof at its own width: `divisor_low_word` |
| A pointer that may be null, or one with an offset of its own, is used in arithmetic | CVE-2022-23222, CVE-2024-26589 | Absent: there is no arithmetic on places |
| A place that was never written is read | CVE-2023-52452 | Absent: a binding has a value |
