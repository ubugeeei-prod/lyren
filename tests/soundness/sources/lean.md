# Lean

What made Lean accept a proof of `False` or could have, by mechanism, and what each
means here. Read on 25 December 2026, all in `leanprover/lean4`: the titles of the 738
issues and pull requests that a search for `soundness`, `unsound`, `proof of False` or
`kernel` in the title finds, and of 85 of them the text or its beginning. Those are the
ones about the kernel, replay and native evaluation that are not about speed. A bare
number belongs to that repository.

Programs of the [area kernel](../kernel) stand in that directory, and those marked with
N in [numbers](../numbers). "Absent" says that Lyren lacks the feature, and what has to
hold once it comes.

## Sums

| Mechanism | There | Here |
| --- | --- | --- |
| A parameter that no constructor uses is dropped before its type is checked | #14576, #14577, #16736 | Refused (E37), since each argument is checked where it stands: `unused_parameter_ill_typed`. The constructors of a sum are out of scope in its own declaration (E32): `own_constructor_in_parameter` |
| The index of a constructor speaks of its own family | #2125 | Refused (E58), even if the index computes to a constant: `family_in_its_own_index` |
| Helper types of nested sums that a program can name | #14616, #14846, #16490 | Absent: the kernel makes no helper types. A nested occurrence is looked at in place |
| A recursor that nobody checks | #14808, #15705, #16647 | `elim` is a rule and not a constant. The kernel derives the type of each method from the constructor, for each use |
| An input that is a function by an alias | #16681 | Its claim is there, too: `induction_misses_an_alias`, `induction_sees_an_alias` |
| A projection from another type, or with a number too large | #12746, #13602, #14576, #14631, #16648, #16649, #16730 | A number is 0 or 1 and nothing is cut to fewer bits (E31): `component_number_wraps`, `component_number_wraps_to_zero`, `projection_of_other_place` |
| Two constants with one name | #8695, #16735 | Refused (E33): `constructor_twice`, `constructor_named_as_its_sum`, `constructor_of_two_sums`, `definition_twice` |
| Which sums eliminate into every type | #14615, #14807, #15704 | Absent: no sum lives in a universe of propositions |
| The number of parameters is cut to 32 bits | #16279, #16489 | The parser counts what it reads. More than some 255 inputs end the checker without a verdict, which accepts nothing |

## Conversion

| Mechanism | There | Here |
| --- | --- | --- |
| A normal form of levels drops a step | #1781, #14356, #16242 | `level_plus_two` and `level_plus_one` |
| A shortcut compares names and not levels | #16780, #17202 | A call converts with its function and all inputs, and a level is an input: `opaque_call_drops_a_type`, `dropped_argument` |
| The answer depends on earlier questions | #14806, #15706, #15709, #16880 | Nothing joins two answers. A cache keeps only the normal value of one term, within its round: `equal_after_equal` |
| Conversion of an ill-typed term | #2672, #10475, #10492, #10577, #14484, #14498 | Nothing converts before both sides have a type. A text has no free variable and no hole that could stay |
| Two proofs of one proposition convert | #14616, #14807 | Only proofs of an order over numbers do, and an order that fails has none: `order_never_holds_refuted` |
| The value of a theorem is looked at | #14896 | An opaque definition never unfolds. A module that was accepted is read without its proofs, and the types stay the same |
| A small field for a hash or a depth overflows | #8554, #15973, #16891 | A record has whole words. The depth and the number of records have limits that end in E39 |

## Numbers and names

| Mechanism | There | Here |
| --- | --- | --- |
| Large numbers go to other code than small ones | #1433, #6086, #15505, #15592, #16001 | Digits by nines, with the attacks of [rocq.md](rocq.md#numbers), and N: `index_low_word`, `constructor_number_wraps` |
| Fast arithmetic trusts a name | #188, #13626, #15908 | A numeral belongs to the built-in numbers and not to a name. A program can name something `nat`, but no numeral, sum or order takes it: `numeral_at_a_type_named_nat`, `numeral_at_a_sum_named_nat`, `sum_at_a_type_named_nat`. `true`, `bool`, `u32`, `type` and `level` cannot be declared (E31): `true_named_false` |
| Two spellings of a literal give one value | #16877 | Digits alone are a number. `1_0` and `0x10` do not parse |

## Compiled code as a proof

`native_decide`, `reduceBool`, `implemented_by`, `extern`, `csimp` and `export` let a
proof rest on compiled code: #2662, #10213, #11773, #14953, #16887, #16939, #16942,
#16943, #17350, #17433. Lean took the first two out of its kernel (#14953).

All of it is absent: the kernel runs no program of the user, and nothing swaps the body
of a definition for another one. What comes nearest is the next dialect. The prover may
drop a check of an index, a divisor or a refinement, and native code relies on that. So
a wrong rule there is a memory fault and no wrong theorem. The attacks N `index_*`,
`divisor_*` and `refinement_*` ask for such a rule, and every one that is accepted runs
in the evaluator and in native code.

The prover rests on certificates of [Tono](../../../tono/README.md) over integers, and
no kernel replays these a second time. On 25 December one shared function made
`2 < 2 * (x * (x + 3) + 1)` provable for a few hours, since both the search and the
replay called it. A second checker of these certificates, written apart from Tono for
this page, finds that fault within 3,000 drawn cases. In 96,000 cases of today it finds
none.

## Files and replay

| Mechanism | There | Here |
| --- | --- | --- |
| A stored module is believed | #13615, #17129, #17456 | `.work/proofs` is trusted like every other cache of the driver, see [rocq.md](rocq.md#modules-sections-and-files) |
| The second checker leaves something out and says yes | #15100, #15101, #16688, #16717, #16730, #16734, #16876, #16889, #17054 | Absent: there is no export yet. A checker of one has to fail at each line that it does not know, and to say which theorems it saw |
| A rejected declaration stays usable | #17089, #17093, #17303 | The first error ends the unit |
| Metaprograms build terms by hand | #14484, #14616, #16489 | Absent: a unit is a text. An export would be the first input that the elaborator has not made, so its reader has to check scopes, numbers and names itself |

## What others found

- The verification of `lean4lean`, a kernel in Lean, found #10475 and #10492.
- `nanoda`, a kernel in Rust, does not have #14498, and the format of an export has no
  words for a free variable. In #14615 it and the kernel disagreed about a harmless case.
- Most later faults of the replay come from data that is read and not compared. For an
  export of Lyren the rule should be: compare all, or do not store it.
