# Clause boundaries and bitwise OR

[04 · Typed clauses and uniform definitions](04-typed-clauses.md) · [Contents](README.md) · [06 · Pure guards](06-guards.md)

Lyren keeps infix `|`. A clause body reserves a bare bar at
its own delimiter depth for the next clause. Apply the same rule to
match arms, functions and anonymous callbacks. Inside a line only a delimiter
closes a list. By the [layout of sequences](03-syntax.md#layout-of-sequences) a
bar that starts a line at the column of an outer list ends the lists and blocks
inside the arm before it. If the bar stands further left than the list that it
goes to, that is an error, and the clause stays in the list. S0 keeps its own
parser, which counts constructors.

```lyren
let combine :=
  | x y -> (x | y)

let mask :=
  | x -> match x with
    | 0 -> 0
    | n -> (n | 1)
```

## Parsing

1. Tokenize `||` and `|>` as single operators before considering a
   bare bar. Skip comments and preserve literal contents. Imported
   grammars cannot take a reserved clause separator.
2. When reading a clause body, pass the bar stop token through every
   infix, prefix and application operand at that depth. Test for a stop
   before consulting precedence. After a separator, start a sibling
   header immediately, without scanning for a future arrow.
3. An explicit group opens a fresh expression context. Inside it a bar
   between operands is infix. A clause introduced inside the group sets
   its own stop. Closing the group restores the previous stop set.
   The guard before an arrow is a separate expression slot. In a valid
   guard an infix bar can occur there as in a match subject.
4. An ungrouped nested clause list owns all following sibling bars until
   its enclosing expression ends or a line starts with a bar of an outer list. To
   resume an outer list inside a line, close a group around the inner match or
   callback first. Never count constructors or consult exhaustiveness. A
   semicolon sequences outside the match.
5. Outside clause bodies ordinary infix syntax applies. Preserve a
   neutral infix node for `(a | b)` until elaboration distinguishes a sum
   from bitwise OR. Both readings share a parse tree and precedence.
   A sum in a clause body also needs grouping. Leading bars in constructor
   lists use the existing declaration grammar.

```lyren
let env.core.option.(none, some)

let select :=
  | x y -> match x with
    | some a -> (
      match y with
        | some b -> (a | b)
        | none   -> a
    )
    | none   -> 0
```

## Leading clause bars

Every clause starts with `|`, including the only clause of a function, a callback
or a match. The bar comes before the first pattern, or immediately before `->`
for a nullary clause.

```lyren
let env.core.(num.(u32), option.(option))
let env.std.option.(map)

let inc : u32 -> u32 :=
  | n -> n + 1

let doubled : option u32 -> option u32 :=
  | x -> map (| n -> n * 2) x

let sum : (u32, u32) -> u32 :=
  | pair -> match pair with
    | (a, b) -> a + b
```

In a value after `:=`, in parentheses or after `with`, a row of patterns
followed by `->` alone cannot introduce a clause. Report a missing bar at
the start of the first pattern and suggest inserting `| ` there. For example,
change `let id := x -> x` to `let id := | x -> x`. The names in scope have
no bearing on this decision.

A [result annotation](04-typed-clauses.md#one-name-one-expression) after the
patterns belongs to the same clause. In a binding such as
[`let inc := (n : u32) : u32 -> n + 1`](../../../tests/cli/groups/lone_result.lyr),
insert the bar before `(n : u32)`. A field declaration such as
`(run : u32 -> u32, n : u32)` still gives `run` a function type.

A function type has no clause bar. In a signature, `u32 -> u32` describes
a type. In a value position, mark the type explicitly. For example,
write `let step : type := u32 -> u32` to name it. An arrow in a clause
body can still form a type, as in `| a -> a -> a`.

## Editor contract

After a trailing bar retain an incomplete sibling with a missing header.
After a header with no arrow retain its missing arrow and body. After an
arrow followed immediately by a sibling bar retain a missing body. A
nested clause value at the start of a body must be grouped. Synchronize
at a sibling bar, enclosing delimiter, semicolon or declaration boundary.
Never consume a complete next declaration to repair an earlier arm.
Inside a grouped infix expression keep an unfinished right operand local.

The formatter prints the leading bar of every clause. It preserves grouping
needed for the same tree, including around an inner match before outer
siblings. Indent sibling bars one level under their owner. Formatting,
changing line endings and renaming operands must preserve association.
A recovered tree never counts as acceptance.

The [parser suite](../../../tests/compiler/syntax/) replays the syntax cases of
[infix bars](../tests/syntax/bars/infix.lyr), [clause bars](../tests/syntax/bars/clauses.lyr)
and [recovery](../tests/syntax/bars/recovery.lyr). Parse
each source as a standalone expression unless it starts with let. Compare
the observation before name resolution and again after formatting valid
inputs. Recovery cases compare missing nodes and surviving siblings.
Repeat with spaces replaced by newlines between tokens. Do not mutate
literals or comments.
