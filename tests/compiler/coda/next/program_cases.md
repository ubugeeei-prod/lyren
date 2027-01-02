# Program cases in suite 75

[Suite 75](README.md) compares each lowered program with its Lyren reference
result. These cases show how lowering errors change results or execution costs.

## Pointer guards and integer operations

[Pointer guards](pointer_programs.txt) run in both modes. Library mode writes
the module for the twelve [cases](cases.txt) before the runner reads them.
Program mode also compares the entry point with the evaluator.

In [`bitwise`](programs.txt), `mix_u16` takes five steps for three bitwise
operations, a shift and a return. The old [lowering](../../../../lyren/coda/ops.lyr)
masked each intermediate result and took eight. The left shift in
`shift_u8` still has to wrap 264 to 8 before the right shift gives 4.

In [`bit_widths`](effect_programs.txt), the mask −64 selects just the
sign bit of an `i7`, while 63 selects the other six bits. Both neighboring
values outside that range must fail conversion. With the low 32 bits set
and bit 32 clear, [`bit_flip_high` and `bit_flip_sign`](cases.txt) take
the same two words. The complement sets just bit 32 for `u33`, but
repeats that sign bit through the whole high word for `i33`.

In [`signed_shifts`](effect_programs.txt), `signed_shift_cost` gives `half` two units
of fuel, one for the shift and one for the return, since a shift to the right
leaves a narrow number extended. `right_i33` repeats bit 32 into the low word.

In [`bounded`](programs.txt), `bounded_cost` gives `ovf_all_i8` ten units of
fuel for three operations, three offsets from the signed minimum, three
unsigned comparisons and the return. The previous
[lowering](../../../../lyren/coda/bounded.lyr) needed 21.

In [`bounded_widths`](effect_programs.txt), 255 times 257 fits
exactly in `u16`. Squaring 65535 overflows it, while converting 65536 fails
even with zero as the other operand. At `u17`, squaring 65536 gives
2^32, so testing just the low word would miss the overflow. The two
[calls of `ends`](cases.txt) cross opposite limits of `i63` by one.

## Frames and layouts

[The frame tests](frames.lyr) read the fixed [stress programs](stress/)
as source files. Keep them separate from the runner so that the joined
Linux suite stays within the ordinary C0 source limit of 135,167 bytes.
The frame tests also lower the destruction case
[whole_loan](../../destruction/cases/whole_loan.lyr) in Library mode.
For [#3915](https://github.com/lyren-lang/lyren/issues/3915), passing both
fields to `inspect` instead of the address gave `G3@grow.0.4`. In `read_stream`
only the input changes from `ref (mut file_stream)` to `ref file_stream`.
Now both fields are required. The verifier distinguishes the calls even
though `inspect` returns 3 in both programs.

In [`fn_slots`](programs.txt) the first declaration needs a private name.
The later exports `fn_0` and `fn_000000001` reserve 0 and 1. The ten
digits of `fn_0000000002` leave 2 free. Even a wrong name can return
42, so [the replay](replay.lyr) checks the emitted `fn_2` too.

In [`switch_keys`](union_programs.txt) the nine inner arms start after
two rows still in use by the outer switch. Their `u32` keys cross
the sign bit. Sorting as unsigned fails verification with G5. A valid
order can still take the wrong arm, so [cases.txt](cases.txt) checks
both the result 4,441,352 and the arm for the word −2.

[`fail_columns`](failure_programs.txt) needs three `i32` and two `i64`
columns after the tag. The direct calls to `inspect` check the order and
zero padding on both edges. In `main` the records must be back in field
order. [`ref_columns`](ref_programs.txt) puts a callback between two
others with the same signature. The outer two must give `(2 + 3) * 4`
in that order. On failure, trap references fill the unused columns.

[`gathered_parts`](ref_programs.txt) captures a pair, a number and a
unit. The unit leaves the length at three, so the links must follow
positions even when lengths tie. With input 10, the record in a cell
holds 13, (11, 12), a unit, 14 and the default 13 + 14. A labeled
tuple reverses the first four numbers for [`inspect`](ref_cases.txt).

[`bound_fields`](union_programs.txt) uses earlier fields across a unit
and an explicit step. In the first record, 2 and 3 give a pair sum of 5.
The step of 6 gives 11 and the last field totals 27. The second record
overrides `next` with 1 and takes the first sum as its step, giving
16 and 37. [Both cases](cases.txt) check the same two constructions.

[`projection_words`](float_programs.txt) puts a unit between an `i64` and
a pair, with a strict `f32` after the pair. The record and labeled tuple
each take six words. At 1 the two end fields trade places and the pair
comes out reversed, giving the five digits 1, 3, 2, 4, 4 in [main](float_cases.txt).

[`fixed_words`](float_programs.txt) passes a record starting with a unit
to `flip`. The pair changes from (6, 9) to (9, 6). The [raw result](float_cases.txt)
keeps both halves of the integers 4294967301 and −4294967297 and the bits
of 1.5 and 0.5. A later [fast float](refusals.txt) still rules out a
record even when the function reads only an earlier integer.

## Array bounds

[`read_xs` and `read_ys`](array_programs.txt) use the guard of
[TYP.ARRAY.111](../../../../lyren/.x/tests/types/arrays/proofs.lyr)
with two arrays of equal length. For a free `u32`, the guard `i < 3`
[proves that the sum fits](../../../../lyren/prove/README.md) without
asking the solver. The index still needs a proof. [The replay](frames.lyr)
requires exactly one P frame, identical for both marked images. Before and
after `ranges` removes the check, changing the base of the byte load
from argument 1 to 0 must give exactly the other verified module.
The two answers are 4 and 8. [#3986](https://github.com/lyren-lang/lyren/issues/3986)
tracks this distinction between the index proof and the source operand.
[paired.lyr](../../../experiments/paired.lyr) reads both arrays in one
expression with a `u8` index. [Suite 73](../../audit/README.md) checks the sum and the two
index goals on every byte. Here we redirect just the second read to the
first array. The two index proof frames must stay identical. Equal closed
extents share one guard in [the builder](../../../../lyren/coda/array_proofs.lyr).
Before and after `ranges` removes this check, the only instruction change
is that base.
Inputs 0, 1 and 2 return 26, 37 and 48 in the original and 22, 33 and
44 in the control. Inputs 3 and 255 take the other arm and return zero.

In [index_proofs](row_programs.txt), a repeated fixed array or slice index
takes ten interpreter steps including the first bounds check and two reads.
A different index takes twelve. The second access to a shorter array or a
slice with a different length must still return the bounds failure when
only the first access fits. In `split` a check before dispatch suffices
in either arm (11 steps). In `joined` both arms check the same index
before the common read (13 steps). `guarded` tests both exits of a
guard. The missing middle proof in `missing` and different values in
`distinct` must preserve the bounds failure. See [cases.txt](cases.txt).

## Generic instances

[`inst_marks`](instance_programs.txt) passes a grouped parameter through
the same two generic functions at `u8` and `u64`. Returning 4 requires
250 + 10 to wrap and the high word of 4294967301 to survive.

[`inst_captures`](instance_programs.txt) specializes two nested lambdas
at `u32` and `u64`. The outer lambda forwards both choices and uses the
same seed twice. The inner lambda captures the sum computed by the outer
one. Returning 78 requires the second instance to keep the high word.

[`inst_shared_types`](instance_programs.txt) runs one function at eight integer
types. It has twelve locals of tuples ten deep, and its tuples are made again for each
instance. Before `next_coda` shared the types that a substitution makes, such a unit
used up the 32,768 records of the table at five locals and ended with `limit types`,
so the generator took it. It returns 8, one for each instance, and the row fails if the
program does not come from `next_coda`.

[`inst_layout`](instance_programs.txt) keeps 4294967309 in a cell
while the same lambda selects a string in another instance. It returns
1 only if the string and both words of the cell survive.

[`inst_interleaved`](instance_programs.txt) calls two functions at two
types each, then repeats all four calls with new values. The answer is 36
and [the instance check](frames.lyr) requires exactly four specializations.

[`inst_selected`](instance_programs.txt) passes one mutable vector to
the `u32`, `i32` and `u32` clauses in turn. The three calls must append
4, 5 and 6. The instance check requires exactly two specializations.

[`inst_selected_value`](instance_programs.txt) binds the same declaration
at two written arrows with distinct nominal domains. A top-level alias and
callback supply the first two digits of 12121. Two local aliases and a
direct call give the last three. All five uses share two instances.

[`inst_selected_partial`](instance_programs.txt) captures a `u32` in a
local function and an `i32` in a callback. The first adds 3 to 5, the
second multiplies 5 by 4, and a full call reuses the first clause to
add 3 to 6. The result is 8209 and there are two instances.

[`inst_buckets`](instance_programs.txt) reads the last element of each
array. The length triples (1, 1, 1) and (2, 1, 8) share a bucket because
their base-32 values differ by 1,031. The third triple (1, 1, 8)
changes just the last length of the first. The five calls return 3, 14,
11, 3 and 14. Reusing the first row on a collision fails bounds.
Duplicating the second row still gives 45, so the check also requires
exactly three specializations.

## Constructor and string slots

[`nominal_slots`](union_programs.txt) calls constructors at positions 7
and 8, on opposite sides of a byte boundary in the queue flags.

In [`str_data_slots`](string_programs.txt), a call and a cell make the
declaration scan use the first word of the table. The empty string,
`ksg` and `tdo` then hash to slot zero. [The data check](frames.lyr)
expects one record per string at addresses 4, 8 and 16, with a bump
cursor of 20. Duplicating a record can still give the right answer, 42.

[`str_bytes`](string_programs.txt) folds the octets of `"a\0é日"` and of
a text made at run time. `part 0 7` gives 373865287, which only all seven
octets in order do, and a range past them fails with `bounds`.

The only literal of [`str_default`](string_programs.txt) is the default
of a field, and a cell needs a frame behind it.

## References and closures

[`ref_frame`](ref_programs.txt) starts both callbacks with `u32` and
`fin 7`. The first takes an array next, so it needs a tag for the whole
arrow. The second has twenty inputs at one signature level. Six are
units to keep the lowered parameter count within the [Wasm test
engine's limit](../../wasm/engine/section.lyr). Both marking only the
suffix and counting each input as another level can still return 47.
[The checks](replay.lyr) require both `cl_apply_` and `tail_ref`.

[`ref_signatures`](ref_programs.txt) passes two different callback
types to [the signature table](../../../../lyren/coda/refs.lyr).
Including the environment word, both types hash to `0x23c82386`
(slot 143, hint 533382). The last call uses the second type again.
The three callbacks select arguments 1, 5 and 9, giving 159. Skipping
the exact comparison makes both wire formats fail verification.

[`ref_visits`](ref_programs.txt) puts a record with a function field
inside a sum, then stores that sum in an array. The
[P2 scan](../../../../lyren/coda/ref_plan.lyr) has already visited both
declarations outside memory. Revisiting them for the array lets the
first handler add 7 to 5.

[`closure_aligned`](ref_programs.txt) puts one byte in front of each
array that a lambda or a partial application holds. Its results are the
same at any address, so [the replay](replay.lyr) requires that no
address lies 1 or 5 bytes behind another. The replay
compares the words of `main` with the value that the evaluator prints, so
`main` folds both halves of its numbers of 64 bits into one `u32`.

In [`ref_domains`](ref_programs.txt), the bounds 2, 256 and 510 start
in bucket 4. The functions stored in arrays return 7 and 19. The third
returns 5. The result 71905 encodes each value in a separate pair
of digits so a swap changes the answer. [The reference checks](replay.lyr)
also require `tail_ref` for the third function even if all three
would give the right answer with tags.

[`ref_prefix`](ref_programs.txt) moves the distinguishing bound behind
a `u32`. Bounds 2, 16004, 16258 and 32514 start in bucket 4. Bound
16004 takes bucket 67 with the largest hint, 126. The first three functions
live in arrays. Only the fourth can use `tail_ref`. Taking a matching
link as proof of equality loses that instruction even though the
four calls still give 5, 7, 9 and 3.

In [`ref_alternate`](ref_programs.txt), bound 256 takes bucket 4,
510 takes 6 and 258 takes 7. Bound 4 stays in 6. Both choices for
764 are occupied, so it joins the chain in 4. Bounds 510 and 16766
share a key with 33022. The first two functions need tags. Treating
a shared key as equality loses the `tail_ref` that [the replay](replay.lyr)
requires for the third even though the result stays 1234567.

[`ref_registry`](ref_programs.txt) uses bounds 2, 235 and 65523. Their
dispatcher keys 4, 237 and 4 share bucket 272 for one argument.
The first three calls give 357 and the reverse order gives 753.
Equating keys gives 353353. Dropping the rest of a chain can give
357753 with five dispatchers, so [the replay](replay.lyr) requires three.

[`ref_dispatch`](ref_programs.txt) puts a partial application and a
lambda with domain `fin 256` beside a lambda with domain `fin 65777`.
The bounds have the same remainder modulo 65521. The first pair
returns 12 and 3. The last returns a `u64` just above 2³²,
which earns 8 only if all its bits survive. The result is 1238.

In [`fn_targets`](closure_programs.txt), declaration 0 and closure
tag 0 each take two arguments before the last one. Tag 1 takes one.
All three partial applications share bucket 2. The last calls give
4, 8 and 7. Ignoring the target flag gives 477. Looking only at the
newest entry exhausts the table while closing the dispatchers.

[`fn_candidates`](closure_programs.txt) starts with eight lambdas and
eight dispatchers. Taking the first argument adds eight partial
applications. The bounds 2 and 1026 share an initial slot, as do 3
and 1027. Both tags in each pair must remain reachable. Selecting
the second, first, second and first elements gives 2367. Losing the
second tag in each chain gives 1357.

## Failures and moved arguments

In [`ended_parts`](failure_programs.txt), a part that ends its block
stands in each kind of construction. The codes add up to 262,143 without
the unused 32 and the marks to 13,589, so each part in front of the
failing one ran and none behind it did. The array read, the cells and
the recursive sum must not use the value that was never made.

[`over_moved_arguments`](closure_programs.txt) over-applies a function
that takes boxes, also piped and in tail position, and allocates three boxes
behind each call. A box that the caller drops once more would be handed out
twice. The result 12757693 holds the values of the five calls.

[`ended_arguments`](failure_programs.txt) puts a part that never returns
behind and between arguments and operands. The result 13457893293 holds
the failure codes and the marks of the parts that ran, in their order. In
its `ended_length` the length of an array that is never made is an index,
which once gave 7.
