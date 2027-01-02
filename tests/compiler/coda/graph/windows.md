# The edits of the module `window`

[Suite 52](README.md#passes) runs these edits with the other [pass cases](passes.txt).

For the module `window`, [windows.lyr](windows.lyr) gives the edit to the
[generator](../../../experiments/window/driver/main.lyr) from
[#4072](https://github.com/lyren-lang/lyren/issues/4072). It proposes
replacing `x + 3 < n` by 1 after `x < n - 3`. Removing each true edge in
turn tests whether a path can reach the comparison without it.

| Edit | Path to the comparison | Required output of `write ranges` |
| --- | --- | --- |
| G | Every path tests both `3 < n` and `x < n - 3` | `= proposal` |
| M | An unrelated flag takes the place of `3 < n` | `= input` |
| J | A path around `3 < n` joins the guarded path | `= input` |
| W | The flag takes the place of `x < n - 3` after `3 < n` | `= input` |

Of all 65,536 byte pairs, 759 contradict the replacement without the lower
bound and none with it. Subtraction wraps at `n` equal to 0, 1 or 2. Each
accounts for 253 counterexamples. This tests the arithmetic at eight bits.
For each 32-bit graph the suite compares the entire output, verifies the
input, proposal and output, and runs all three on nine inputs. At
`x = n = 0` with the flag set, both M and J return 0 and their proposals
return 1. The optimized graphs must still return 0.
In W with `x = 1`, `n = 4` and flag 1, the lower bound holds but
`x + 3` equals `n`. The comparison returns 0 and the proposal returns 1.
[Experiment 4072](../../../experiments/README.md) runs the original eight
inputs for G, M and J.

To reproduce the join error in a scratch build, replace `cells.load b (at + 4)`
with `0` in the `no_case` arm of [`remember`](../../../../coda/graph/ranges.lyr).
The pass then treats the last default edge as the only incoming edge. The
rows `windows` and `windows_counted` still pass. `window_join` catches the
change from 0 to 1 on the path around the guard.
