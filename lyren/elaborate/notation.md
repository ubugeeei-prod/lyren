# Grouping, expansion and selection

Save either example as `example.lyr`. Run it with
`lyr exec --dialect full example.lyr`.

## An interval test

```lyren
let band := precedence (above := sum, below := product, associativity := nonassoc)

let (_ ∈ _ to _) := mixfix band contains

let contains : u32 -> u32 -> u32 -> bool :=
  | x low high -> match low ≤ x with
    | true  -> x ≤ high
    | false -> false

let twice := macro (| (x : u32) : u32 -> x + x)

let main :=
  | () -> (twice 4 ∈ 3 to 9, twice 5 ∈ 3 to 9)
```

The two results are `(true, false)`. To read the first one, follow the
three decisions the compiler makes.

1. The [header pass](../syntax/fixity.lyr) orders `band` between `sum` and `product`.
   Application binds more tightly, so the first hole contains `twice 4`.
   The word `to` ends the second hole. The call has the same three inputs
   as `contains (twice 4) 3 9`.
2. [Expansion](expand.lyr) binds `4` to a fresh typed local and adds that
   local to itself. A second local checks the result type. The argument
   still runs exactly once when it has an effect or the body ignores it.
3. The ordinary checker sees the resulting expression. The two bounds
   include their endpoints. Eight falls inside the interval, ten outside.

A use of `(_ ∈ _ to _)` gives the function itself. The continuation word
has its usual meaning elsewhere. Write `operator band combine` for a
two-hole spelling such as `(_⊗_)`. One spelling always has one target.
Overload the target to support more input types.

## One name, two inputs

```lyren
let apply : (a -> a -> b) -> a -> b :=
  | f x -> f x x

let combine :=
  | (x y : u8)  : bool -> true
  | (x y : u32) : u32  -> x + y

let main :=
  | () -> (apply combine (u8 7), apply combine (u32 7))
```

This returns `(true, 14)`. The final argument fixes `a` in each call.
[Callback checking](callbacks.lyr) can then select the corresponding
clause of `combine` by its input. The result type follows from that choice.
Writing a result type cannot select between ambiguous inputs. Evaluation
keeps its source order. Parentheses around `apply combine` would close
that application before the argument that resolves the choice arrives.

## What runs today

The full front end accepts top-level notation in one unit without imports.
Each group names one lower and one upper bound. It can refer to a later
group. The parser checks transitive reachability and rejects cycles.
Two distinct groups between the same bounds have no relative order.
Use parentheses when that order would change the tree. A group marked
`nonassoc` also needs parentheses for repeated uses.

There is space for 24 groups and 32 fresh mathematical symbols in
U+2200–U+22FF or U+2A00–U+2AFF. Each mixfix symbol can introduce one to
six continuation words. The target must directly declare a function
with one input per hole in every clause, including when the operator is
unused. Built-in signs keep their grammar. Local syntax
declarations, imported groups and diagnostics for individual graph
errors remain open work.

The expander accepts one private, nonrecursive `u32 -> u32` macro in a
unit. Its body can use the parameter, literals, parentheses, addition,
subtraction and multiplication. Each use must be a direct unary call.
A shadowed descriptor, a free name or an escaping macro falls back to
ordinary name resolution. No user code runs to recognize a descriptor.
The ordinary node and nesting limits also apply to expanded terms.

See the executable cases for [groups](../.x/tests/inference/operators/groups.lyr),
[applications](../.x/tests/inference/application/boundaries.lyr),
[evaluation](../.x/tests/effects/staging/values.lyr) and
[rejected terms](../.x/tests/effects/staging/phases.lyr).
