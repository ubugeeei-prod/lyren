# Virtual machines, bytecode verifiers and solvers

The optimizing compiler of the JVM, the verifier of Move, and the solvers Z3 and cvc5.
Read in December 2026: the titles of 55 pull requests of
[OpenJDK](https://github.com/openjdk/jdk) that 13 searches about wrong results find, and
the beginning of 12; the titles of 39 issues and pull requests of
[Aptos](https://github.com/aptos-labs/aptos-core) and Sui about the bytecode verifier,
and the beginning of 11; the titles of 288 issues of Z3 and 144 of cvc5 about soundness,
and the beginning of 10 and 7. The advisories of Oracle about the JVM do not say what
was wrong, so none of them is a source here.

No program below found a wrong answer.

## The optimizing compiler of the JVM

| Mechanism | There | Here |
| --- | --- | --- |
| Two tests of the same words become one, though one has signs and the other has none | JDK-8385157 | `orders_of_two_kinds` |
| An instruction writes its target before it reads an operand in the same register | JDK-8398753 | `difference_and_operand` |
| A mask with the highest bit is compared with signs | JDK-8253191 | `octet_with_high_mask` |
| A counter goes through a mask, and its range is that of a wider one | JDK-8386591 | `counter_cut_to_mask` |
| `0 - (0 - x)` is `x`, which is wrong for a zero with a sign | JDK-8351515 | `zero_taken_away_twice` |
| A copy goes, and what it held is read after a write to the source | JDK-8370416 | `copy_before_write` |
| A read goes in front of a write whose place is not known | JDK-8316679 | `read_behind_unknown_write` |
| The test behind a loop takes the answer of the one that ended it | JDK-8274145 | `test_behind_a_loop` |
| Half of a wide number is read, and it is zero | JDK-8400346 | `upper_half_alone` |
| An operation loses upper bits that it needs, since its result is narrow | JDK-8305324 | `upper_bits_into_narrow` |

Most other titles are about vector instructions, which Coda does not write yet.

## The verifier of Move

| Mechanism | There | Here |
| --- | --- | --- |
| A table of loans is full, or its count wraps, and a loan is forgotten | aptos-core#17771 | A full table is a limit and never an answer, see below |
| The loop checker of type arguments does not know a new instruction | aptos-core#16939, aptos-core#5034 | `ends_at_larger_type` |
| The type of an argument is compared in one of two places | aptos-core#17131 | The generator reads the types of the checker, and [Coda](../../../coda) verifies its own input again |

Tables of the checker were filled with programs of 60 to 5,000 names: loans of many
places, many loans of one place, one loan through many names, owners, constructors,
functions with a failure and facts about numbers. Each size had a program without a slip
and one with a slip in its last lines. No slip was accepted at any size. Up to a limit
the checker names the slip, and above it says that it has not checked the program.

## Solvers

A bug of a solver counts here where [Tono](../../../tono) or the
[prover](../../../lyren/prove) has the same step: linear numbers, division, remainders
and the way from machine numbers to exact ones. By their titles, 149 of the 432 issues
are about arithmetic and 115 about texts, which Tono does not have.

| Mechanism | There | Here |
| --- | --- | --- |
| `x / c < k` becomes `x < c * k`, and the product wraps | Z3Prover/z3#3994, cvc5/cvc5#4322 | `quotient_bound_wraps` |
| A product that is known bounds its factors | Z3Prover/z3#4927 | True of exact numbers, false where the product wraps: `factor_above_product` |
| Division and remainder by zero | Z3Prover/z3#10510, cvc5/cvc5#5737, cvc5/cvc5#4620 | A divisor needs a proof: `remainder_by_a_remainder`, `quotient_by_itself` |
| A numeral is cut to the bits of a machine word when it is read | cvc5/cvc5#12514 | `numeral_index_wraps`, `numeral_index_wraps_wide`, `numeral_bound_wraps`, `numeral_divisor_wraps`, `numeral_pattern_wraps`, `numeral_with_base_wraps`, `numeral_length_wraps` |
