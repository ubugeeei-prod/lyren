# Judgments on atomic cells

What the [rules for atomic cells](../../../lyren/elaborate/atomics.md) leave
unsupported, with the columns of the
[adjacent cases](README.md#adjacent-cases).

| Case | Next to | Shows |
| --- | --- | --- |
| [atomic_truth](cases/atomic_truth.lyr) | word | `atomic bool` is no cell of chapter 22, which reads integers of 8, 16, 32 and 64 bits. The chapter leaves the rest to the target, so this is unsupported and no error. |
| [atomic_wide](cases/atomic_wide.lyr) | atomic_truth | So is a cell of a `u128`. |
| [atomic_made_truth](cases/atomic_made_truth.lyr) | atomic_wide | `atomic.new true` makes no such cell either. |
| [atomic_open](cases/atomic_open.lyr) | atomic_made_truth | Nothing gives the 0 of `atomic.new 0` a width, so in full Lyren it is an exact integer, which no cell holds. |
| [atomic_open_late](cases/atomic_open_late.lyr) | atomic_open | The type that another use gives the numeral later counts, here a `u128`. |
| [atomic_alias](cases/atomic_alias.lyr) | atomic_open_late | An order under another name is known when the program is compiled, which this fragment does not evaluate, so `acquire` alone is unsupported and not out of scope. |
| [atomic_chosen](cases/atomic_chosen.lyr) | atomic_alias | A match that gives an order is no order by its name. |
| [atomic_partial](cases/atomic_partial.lyr) | atomic_chosen | A load without its order may be a function in full Lyren, whose type would hold the order. |
| [atomic_member](cases/atomic_member.lyr) | atomic_partial | `atomic.clear` is no operation of chapter 22, which does not say that there are no others. |
| [atomic_plain](cases/atomic_plain.lyr) | atomic_member | `a + 1` reads the cell as an ordinary place. |
| [atomic_top](cases/atomic_top.lyr) | atomic_plain | Every thread shares a top-level value. No chapter says that an atomic cell may be one. |
| [atomic_unsized](cases/atomic_unsized.lyr) | atomic_top | The later load at `u8` types the cell, but the run finds no width at the update, where the sum has to wrap: accepted, and the evaluator stops with `unsupported` rather than guess one. |
| [atomic_compared](cases/atomic_compared.lyr) | atomic_unsized | These orders are legal. Chapter 22 gives the old number tagged success or failure and names no type for that. |
| [atomic_compared_weak](cases/atomic_compared_weak.lyr) | atomic_compared | So does the weak form. |
