# Satisfiability

[sat.lyr](sat.lyr) · [Suite](spec.lyr) · [Standard library](../README.md)

`env.std.sat` tells whether clauses can all hold, and gives values for which they do.

```lyren
let env.core.(
  bool.(bool, false, true),
  effect.(diverge, fail, state),
  failure.(oom),
  mem.(alloc, mut),
  option.(none, some),
)
let env.std.sat

let either_one : () -> bool / alloc, fail oom, state, diverge :=
  | () -> (
    let s        := mut (sat.create 2);
    let some_one := [0, 2];
    let not_both := [1, 3];
    sat.add some_one[0..2] s;
    sat.add not_both[0..2] s;
    match sat.solve s with
      | some _ -> true
      | none   -> false
  )
```

The variables are `0` to `n - 1`. The literal `2 * v` says that `v` is true, and `2 * v + 1` that it is false. The values are 1 for true and 0 for false. More clauses can follow after an answer.

During a search, `sat.value lit s` gives `some true` if the literal holds and
`some false` if its opposite holds. It gives `none` while the variable is open
or if the literal lies outside the formula. For example, after adding the
unit clause `[0]`, literal 0 holds and literal 1 is false.

`sat.fixed i s` returns the literal at position `i` of the current trail.
After the same unit clause it returns `some 0` at position 0 and `none`
at position 1. A caller can stop at `none` without storing the trail length.

It learns clauses from conflicts, as [MiniSat](http://minisat.se) does. `begin`, `follow`, `guess`, `ends`, `fixed`, `value` and `refuse` are for a solver that knows more than the clauses, as [smt](../smt/README.md) does.

| Module | Holds |
| --- | --- |
| [memory.lyr](memory.lyr) | The clauses, the trail of values and the heap of open variables, in one `vec u32` |
| [learning.lyr](learning.lyr) | What follows from the values, and the clause that a conflict teaches |
| [forget.lyr](forget.lyr) | Which learnt clauses go, and how the others are packed |
| [sat.lyr](sat.lyr) | The interface and the search |
| [refutation.lyr](refutation.lyr) | `refute`: as `solve`, but it notes the learnt clauses |
| [proof.lyr](proof.lyr) | `certificate`: checks these clauses without trust in the solver |

The solver keeps its packed storage private. Use `sat.value` and `sat.fixed`
to read assignments and the trail. The refutation writer takes ownership
of the same buffers when it records a proof.

All memory of the solver is one region. `solve` fails with `oom` if the program has no more, see `--memory`.

## Why there is no answer

```text
refutation.refute n given learnt               none, and learnt has the clauses
proof.certificate n given (vec.view learnt)    some reasons, or none if they fail
```

`certificate` goes through the learnt clauses. It gives those that are needed, each with the clauses that it follows from. [xlibs](https://github.com/lyren-lang/xlibs/tree/main/proofs) has a proof for the dependent checker that such reasons are right.
