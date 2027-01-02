# Expansions

`lyr expand FILE...` prints the last file of a unit with what its uses of
[macros and declared operators](notation.md) and [`derive`](derivations.md) stand for.
The formatter lays the answer out.

```text
$ cat interval.lyr
let band := precedence (above := sum, below := product, associativity := nonassoc)

let (_ ∈ _ to _) := mixfix band contains

let contains : u32 -> u32 -> u32 -> bool :=
  | x low high -> low ≤ x ∧ x ≤ high

let twice := macro (| (x : u32) : u32 -> x + x)

let main :=
  | () -> twice 4 ∈ 3 to 9
$ lyr expand interval.lyr
...
let main :=
  | () ->
    contains (
      let x : u32 := 4;
      let x : u32 := x + x;
      x
    ) 3 9
```

Nothing of the unit runs: [expansions.lyr](expansions.lyr) stands in the parse filter, in
front of every stage that could. [This program](../../tests/elaboration/rules/syntax/inspected.lyr)
writes to the log when it runs and not when its expansions are shown. The unit needs a
sound syntax alone, so a source that the checker refuses can be looked at too.

**The answer is a source with the same meaning.** It can be saved, checked and run in the
place of the file. What stands for a use is written from the tree that the checker gets,
and each part that the program wrote itself keeps its own text, with its comments.

| Use | What stands there |
| --- | --- |
| `twice e` for a macro | A sequence that binds the input and the result to locals with their types |
| `x ∈ low to high` | A call of the function that the declaration names |
| `derive t (c, d)` | A record with a function for each capability. Its inputs are `x` and `y`, or `x_1` and `y_1` if a declaration has one of these names |

An operator stays as it is where its function has no name to call it by: if another module
declares it, or if an input or a local around the use has the name of the function.

The filter answers request `E` with a row for each outermost use: where it starts and ends
in the unit, and the text. [The driver](../cli/expand.lyr) puts these into the file, since a
long unit goes [without comments](../cli/joined.lyr) through the filter.

A derived function borrows its inputs. Its printed type spells `ref`, even
when the source did not need that import. The driver also sends request
`E` to [the group filter](needed.lyr) with the original tree. It recognizes
the generated `ref` by its empty span. The driver merges the resulting
`env.core.mem.(ref)` into the imports of the last file, keeping an existing
import and leaving unrelated missing names alone. The edits use the places
in the original file so that expanding one module cannot shift the imports
of the next. See
[an absent import](../../tests/elaboration/rules/syntax/derived_mix.lyr) and
[an existing one](../../tests/elaboration/rules/syntax/derived_present.lyr).
