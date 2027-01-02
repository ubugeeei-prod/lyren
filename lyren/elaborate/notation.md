# Grouping, expansion and selection

Save either example as `example.lyr`. Run it with
`lyr exec --dialect full example.lyr`.

## An interval test

```lyren
let env.core.bool.(bool, false, true)
let env.core.num.(u32)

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

The [bar rule](../.x/spec/05-bars.md) still applies in a middle hole.
In `(x ∈ a | b to high)`, the lower bound is the bitwise OR of `a` and `b`.
At the outer depth of a clause body, a bare bar ends the clause.

## One name, two inputs

```lyren full
let env.core.(bool.(bool, true), num.(u8, u32))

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

The full front end collects groups and operators across each [module](modules.md).
A block can bind an operator for the steps after its declaration. Nested blocks
inherit that binding and may shadow it. Closing a block restores the previous
group and function. Local operators cannot be imported.

Each bound names one group, possibly declared later, or is `()` for no constraint
on that side. Every group lies above `|>`, so `1 ⊗ 2 |> next` passes on the whole
left side. A module can give a group or associativity another name with a plain
alias, including `let {self} sum := top` or `let {self} nonassoc := left`.
The header pass follows aliases from the bounds, associativity and operator
group before checking cycles and transitive order. It removes plain aliases that
resolve to a descriptor or group, even when no header uses them. An ordinary
alias such as `let home := left` keeps its value when `left` is a constructor,
a local value or an import. See the [scope cases](../.x/tests/inference/operators/group_scopes.lyr).
The sum of that constructor may have a type or parameters, as in
`let side : type := (| left | right)` or `| a -> (| left | node a)`.
An unresolved import, a computed associativity or an exhausted search budget
gives `unsupported tree`, also if the computed value is called `left`, as in
`let {self} left := (right)`. A cycle, an unbound name or a group in that field
gives `rejected operator`. So does `associativity := left` when a local
`let left : u32 := 9` shadows the descriptor. Using `right` instead lets
`home` keep the value 9. A numeral, text, function, sum, product or value of a
numeric type is certainly no descriptor, whatever its name. See
[fixity_values.lyr](../syntax/fixity_values.lyr).
Two distinct groups between the same bounds have no relative order.
Use parentheses when that order would change the tree. A group marked
`nonassoc` also needs parentheses for repeated uses.

There is space for 24 groups and 32 fresh mathematical symbols in
U+2200–U+22FF or U+2A00–U+2AFF, and for 128 symbols with those that modules import. Each mixfix symbol can introduce one to
six continuation words. The target must directly declare a function
with one input per hole in every clause, including when the operator is
unused. Built-in signs keep their grammar. Local precedence groups and imports
of a group by its name remain open work.

A hole of a string takes no declared operator yet, as in `"${1 ⊗ 2}"`: its tokens are read
apart from those that the header pass knows. Bind the value to a name in front of the
string.

## Operators of another module

```lyren
let band := precedence (above := sum, below := product, associativity := left)

let {pub} (_ ⊗ _) := operator band digits

let digits : u32 -> u32 -> u32 :=
  | x y -> x * 10 + y

let env.module := env.kit

let env.kit.((_ ⊗ _))

let main :=
  | () -> 3 ⊗ 2 * 2 + 1
```

The result is 35. The import writes the pattern of the operator as its declaration does,
and other imports from `env.kit` leave the sign unknown.

- **The group comes along**, so `⊗` lies between `+` and `*` here too. Its name does not.
  A group of this module between the same bounds is another one, without an order.
- **One sign, one meaning in a module.** A second import or declaration of the sign breaks
  a rule. Two modules may each have a `⊗` of their own.
- **Scopes** hold as for any name. An operator without a scope stays in its module, and
  `let {pub} env.kit.((_ ⊗ _))` passes it on even to modules earlier in the unit.
  The [import cases](../.x/tests/inference/operators/imports.lyr) cover two successive
  re-exports and a cycle in which neither module declares the sign.
- **A module that the unit lacks** leaves the import unsupported. Until the linker says so,
  the sign has the group of `+`.

[fixity_modules.lyr](../syntax/fixity_modules.lyr) finds the rows of a module by the path
in its header. Each header gives its path to the rows behind the last header,
walking back to the first row that already has a path. Only declared rows count
when checking for a binding that hides a descriptor. A module
[between two others](../../tests/elaboration/rules/syntax/between_operators.lyr) can
bind `operator` itself. After this pass `⊗` is a plain name that the
[linker](modules.md#linking) reads like any other.

## What the errors say

The first rule that a unit breaks is N29, at the token that breaks it. No
other syntax error shows until it is repaired, since the rest of the tree
depends on the operators.

| Input | N29 stands at |
| --- | --- |
| A group that is above itself through the groups it names | its `precedence` |
| `1 ⊗ 2 ⊙ 3` for two groups without an order | the second operator |
| `1 ⊗ 2 ⊗ 3` for a group marked `nonassoc` | the second operator |
| `x ∈ 3` without the `to` of its pattern, also if the next declaration is `let to` | the sign |
| A second declaration of one sign | its sign |
| `(_:=_)`, `(_ + _)` or another token of the grammar as an operator | the token |
| A local operator with a visibility scope | its sign |
| An unknown or invalid associativity | the descriptor |
| A sign that no declaration makes an operator, beside others that are | the sign |
| A target that is no function with one input per hole | its name |
| A group that no declaration gives | its name |
| An import that binds the direction used by a header | the imported name |
| A conflicting binding of `sum`, `operator` or the name of a group in a module that declares operators, also by an import | the name |
| `(_∈_to_)`, which reads as the sign and the name `_to_` | its parenthesis |

[break_rule](../syntax/expressions.lyr) keeps the rule and its span while the
unit is read. The parse filter puts them in front of the declarations of the
tree as an error node, and [notations.lyr](../lsp/notations.lyr) has the
messages. A group with its fields in another order has no such message yet.
It gets the errors of a unit without operators.

[refuse_recovered](refusals.lyr) answers `rejected operator` at the token for a cycle,
two groups without an order, a repeated `nonassoc` operator or a token of the grammar
claimed as an operator. It also rejects an invalid associativity and a sign with
no meaning or two meanings in the same scope. The [import cases](../.x/tests/inference/operators/imports.lyr) check both
the parser's reason and the checker's location. Other N29 findings stay
`unsupported tree`, since they can also stop a valid unit the parser does not read yet.

The header pass has to know what each name in a group means before it judges the order,
so these units are `unsupported tree` as well:

- A computed value or an import may supply a descriptor of unknown origin.
- A top-level pattern that is no name may bind such a name.
- A constructor may be named `precedence`. Its values are no groups.

[Groups](../.x/tests/inference/operators/groups.lyr) and [group
scopes](../.x/tests/inference/operators/group_scopes.lyr) cover both outcomes. With a comma,
a colon or a bar, as in `(_ | _)`, the parentheses may hold an ordinary pattern, so that
stays an error of the parser.

The expander accepts one private, nonrecursive `u32 -> u32` macro in a
unit. Its body can use the parameter, literals, parentheses, addition,
subtraction and multiplication. Each use must be a direct unary call.
A shadowed descriptor, a free name or an escaping macro falls back to
ordinary name resolution. No user code runs to recognize a descriptor.
The ordinary node and nesting limits also apply to expanded terms.

See the executable cases for [groups](../.x/tests/inference/operators/groups.lyr),
[imports](../.x/tests/inference/operators/imports.lyr),
[applications](../.x/tests/inference/application/boundaries.lyr),
[evaluation](../.x/tests/effects/staging/values.lyr) and
[rejected terms](../.x/tests/effects/staging/phases.lyr).
