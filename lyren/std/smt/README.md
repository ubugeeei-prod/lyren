# Formulas over integers

[smt.lyr](smt.lyr) · [Suite](spec.lyr) · [Standard library](../README.md)

`env.std.smt` reads a formula of SMT-LIB over truth values and linear integers, and tells whether it can hold.

```text
let p := mut (smt.parse "(declare-const x Int)(assert (< 3 (* 2 x) 5))");
smt.trouble p   none, or what is wrong with the text
smt.solve p     fit values, none_fit or unknown reason
smt.name 0 p    some "x", the name of the first value
```

It takes `set-logic` with `QF_UF`, `QF_LIA` or `QF_IDL`, `declare-const`, `declare-fun` without arguments, `assert` and `check-sat`. It has no `push` and `pop`. The values stand in the order of the declarations, and a truth value is 1 or 0.

Use `smt.count` to read the number of declarations. Within that range, `smt.name`
returns the declared name and `smt.is_integer` gives `some true` for an integer
or `some false` for a truth value. Both return `none` for a [missing declaration](../../../tests/stdlib/smt/names.lyr).

A problem owns its declarations, terms and solver tables. Keep it from
`smt.parse` and use `smt.trouble` to check the input. The parser's node
numbers and the solver's search marks are private to SMT. You can
[solve the same problem again](../../../tests/stdlib/smt/again.lyr)
and still read the names in declaration order.

Integers have 64 bits. If a sum or a product does not fit, the answer is `unknown "overflow"` and never a wrong one. Some systems of long equations end with `unknown "depth"`.

| Module | Holds |
| --- | --- |
| [source.lyr](source.lyr) | The text and its declarations |
| [commands.lyr](commands.lyr) | The commands, and the variables that the assertions fix to a number |
| [terms.lyr](terms.lyr), [integers.lyr](integers.lyr), [gates.lyr](gates.lyr) | The gates and comparisons that a formula stands for |
| [clauses.lyr](clauses.lyr) | The clauses for the gates |
| [graph.lyr](graph.lyr) | Differences of two variables, as a graph without cycles below zero after [Cotton and Maler](https://doi.org/10.1007/11814948_19) |
| [tableau.lyr](tableau.lyr) | Longer sums, by a simplex tableau of integers and a search for whole numbers |
| [cells.lyr](cells.lyr) | Regions of words that the others share |

The [SAT solver](../sat/README.md) guesses which comparisons hold. The graph and the tableau give those that cannot hold together back as a clause.

Its behaviour and its messages follow [rusmt](https://github.com/mizchi/idealis/tree/d8690fe2e47ef09913b6c0ef442cf2e0f7df1ff9/crates/rusmt). [xlibs](https://github.com/lyren-lang/xlibs) compares both on random formulas.

The graph and tableau keep their storage private. Save `graph.count` before
adding edges and use `graph.cut` to remove the additions. For bounds, save
`tableau.mark` and pass it to `tableau.back`. The [rollback example](../../../tests/stdlib/smt/marks.lyr)
shows both operations. Read a node with `graph.height` and a variable with
`tableau.value`. Both give `some 0` for an [initial value](../../../tests/stdlib/smt/values.lyr)
and `none` outside the graph or tableau. Use `vec.at` for a borrow from a vector
of cells. The solver's internal reads that assume a known index stay private.

For the four-word entries shared by names, forms and atoms, `cells.hit`
returns a pair. A hit gives `some index` and the slot. Entry indices start at
zero. A miss gives `none` and the slot to pass to `cells.noted`. See the
[probe across the end of a table](../../../tests/stdlib/smt/hits.lyr).
