# Why a rule has only one compiler verdict

Use the rule ID to find the witness and the stage in the
[coverage report](coverage.md#rules-and-their-evidence). The two columns
classify programs by the verdict of a stage. A wrong result, a failed
assertion or a larger allocation can disprove a rule on a program that
the compiler accepts. None of those outcomes is a rejected program.

These are the empty cells for the [draft rules](../lyren/.x/spec/rules.files).
Check this list against the full report, including
[transcripts](../tests/elaboration/rules/groups.txt), when adding a case.
Keep a model, a pending claim or an unsupported run separate from a
compiler verdict. A compiler witness says only what its named stages ran.

## No accepting witness

Both rules concern where an error points. A well-typed expansion can check
the value but leaves no error to locate. The [diagnostics](../tests/elaboration/rules/syntax/transcript.txt)
point to `missing` at 8:22 and `true` at 8:29 respectively.

Rule | Why acceptance alone misses the observation
--- | ---
R250 | Only a use of the missing name can elicit the diagnostic at its interpolation site.
R265 | Only a bad operand can elicit the type diagnostic whose location must survive both expansions.

## No rejecting witness

Each row gives the observation that would change if the implementation
violated the rule. For example, [cluster.lyr](../tests/elaboration/rules/texts/cluster.lyr)
checks the byte lengths of the first grapheme and the remaining text.
Adding an acute accent to `e` gives `(3, 0)`, adding a second base instead
gives `(1, 1)`, and doing both gives `(3, 1)`. All three are valid texts.
The empty input gives `(0, 0)`. This checks R198 on those boundaries.
It does not certify every break in the Unicode model.

Rule | What to check on an accepted program
--- | ---
R015 | A failed reservation must leave the element log empty. The allocation can fail at run time.
R020 | An extra cleanup attempt changes the trace after cancellation.
R028 | An imported comparison can give a different Boolean for the same letters. The default must keep its answer.
R035 | Repeated decisions under the same step budget must agree. Elapsed time cannot select a verdict.
R044 | Tail depth affects resource use. A stack growing with depth fails a run.
R045 | Auxiliary space is a cost of a legal construction, apart from the result cells.
R047 | A loop may fit even when the same number of simultaneously live boxes cannot.
R062 | A concrete layout gives a size. A wrong byte count fails that observation.
R064 | A reflexivity proof and a false numeric comparison coexist for the same NaN.
R095 | Returning the larger failing input would miss the least counterexample.
R098 | NaN compares unequal to itself. This is a valid comparison with a Boolean result.
R102 | Collapsing signed zeros changes the sign of a reciprocal.
R104 | Both groupings are legal. The strict results must differ as (0, 1).
R106 | The square has real part minus one and imaginary part zero.
R107 | Endpoint products of opposite signs must take part in the extrema.
R110 | The two halfway values have opposite rounding directions.
R113 | The expected f32 bits of pi are 0x40490fdb.
R118 | Small normalized ratios must fit the stated storage bound.
R119 | Folding must give the fixed-width result of the corresponding runtime expression.
R122 | The known dictionary admits a direct call. Indirection would change the cost.
R123 | Both input orders type-check. Their sums give (1, 0).
R134 | The first odd integer above 2^24 rounds to its lower neighbour.
R135 | An intermediate rounding of pi would give the wrong final digits.
R136 | An interval wider than the requested tolerance fails a numeric bound.
R137 | The two derivative calculations must agree on the same slope.
R138 | The dimensions come from text at run time. The product must have shape (2, 5).
R144 | Changing physical layout must leave the initializer trace in source order.
R146 | A guard log for a missed pattern would be spurious.
R147 | The unused operand must leave no effect in the trace.
R151 | Heap traffic for an immediately consumed adder violates an optimization bound.
R155 | Both zeros have the same type. Their signs remain distinguishable.
R166 | An explicit field suppresses its initializer and every effect of that initializer.
R170 | The parser must give the two leading dots a spread node.
R177 | A full temporary before writing the fields would change the storage cost.
R181 | Even a failing right side is valid. The previous values of both destinations survive.
R187 | A swap of integers has a zero-heap bound.
R198 | The boundary before the next base differs from the boundary before a combining mark.
R200 | Canonical equivalence alone must leave the original texts unequal.
R205 | Copying a literal on every use would exceed the heap budget.
R210 | The same text must count as three bytes, two scalars and one cluster.
R213 | A fixed destination must hold the label and digits without an owned intermediate.
R224 | Omitting or doubling a separator changes the output between fragments.
R240 | Compare trees across formatting. The input and the result must both parse.
R246 | Moving a multiplication outside its group would change the computed hole.
R249 | The two grammars are valid. Compare the declarations kept after an edit with those kept after no change.
R252 | A second formatting pass must leave the first output unchanged.
R255 | Expansion must show code without producing its runtime log.
R256 | Compare the two parsers on a shared valid input up to bound names.
R259 | Parsing must succeed when the optional completer is absent.
R262 | Changing declaration order without changing precedence must preserve the tree.
R266 | A change to a consulted setting must change the expansion even with identical tokens.
R268 | Completion can offer fewer names under a budget. Running the program must give the same result.
R269 | The two readers must deliver the same sequence of fragments and holes.

## When both verdicts apply

For R239 the immutable update in
[SYN.BIND.016](../lyren/.x/tests/syntax/bindings/updates.lyr) fails checking.
The same update with `mut` in SYN.BIND.130 returns 2.
For R267 the parser must keep the next declaration after the unclosed
text in [SYN.OP.022](../lyren/.x/tests/syntax/operators/tokens.lyr).
SYN.OP.024 closes the text and uses both declarations.
Keep both controls even when a later stage supplies the displayed witness.
