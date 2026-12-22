# Next-dialect syntax trees

This library parses next-dialect expressions and declarations into a
tree before name resolution. It follows the
[clause boundaries](../.x/spec/05-bars.md): a bare bar ends a clause body
at its own delimiter depth, and everywhere else `|` is an ordinary infix
operator. Broken input keeps zero-width missing nodes and its intact
siblings. S0, C0 and the [dependent checker](../compiler/dependent/)
keep their own parsers.

Concatenate the sources in this order with one LF between files and
compile with C0. Append [main.lr](main.lr) for the filter.

1. [arena.lr](arena.lr) holds the registers, the token and node tables
   and every limit.
2. [lexer.lr](lexer.lr) splits the source into tokens.
3. [expressions.lr](expressions.lr) reads operands, operators and groups.
4. [clauses.lr](clauses.lr) reads clause lists, matches and declarations.
5. [observe.lr](observe.lr) prints a tree as an S-expression.

The filter reads a request byte, then the source, on standard input.
Request `T` prints `parsed` or `recovered`, then the tree.

```text
$ printf 'T| x -> x |> f | y -> y' | syntax
parsed
(clauses (clause (x) (|> x f)) (clause (y) y))
```

## Grammar

A source that starts with `let` is a unit of declarations. Any other
source is one standalone expression. Line breaks and indentation never
select a parse.

```text
unit        = declaration+
declaration = "let" name [":" expression] ":=" expression
expression  = clauses | arrow
clauses     = clause+
clause      = "|" atom* [":" slot] ["when" slot] "->" body
slot        = infix                  -- a bar is infix, -> ends the slot
body        = arrow                  -- a bare bar ends the body
arrow       = infix ["->" arrow]
infix       = operand (operator operand)*
operand     = "match" slot "with" clauses | atom+
atom        = name | number | string | group
group       = "(" [elements] ")" | "{" [elements] "}"
elements    = element ("," element)* [","] | element (";" element)* [";"]
element     = expression [":" expression]
```

Tokenize `||` and `|>` before a bare bar. Keywords are `let`, `match`,
`with` and `when`. Names are ASCII letters, digits and underscores, not
starting with a digit. A string ends at the next unescaped quote on its
line. Whitespace and `//` line comments separate tokens.

1. A clause body passes its bar stop to every operand and tests for it
   before consulting precedence. `| x -> f x + n | y -> 2` has two
   clauses.
2. A group opens a fresh context, so `(x | y)` is one infix node. A clause
   list inside the group sets its own stop, as in a callback
   `(| y -> (x | y))`.
3. A match subject, a guard and a result type are slots. A bar there is
   infix, and `with` or the arrow ends the slot.
4. An ungrouped clause list owns every following bar until its expression
   ends, so `match a with | x -> match b with | y -> 0 | z -> 1` gives
   the inner match both arms. Grouping the inner match resumes the outer
   list. A semicolon ends the list and sequences outside the match.
5. A body never starts with a clause list. A bar right after the arrow
   begins a sibling and leaves the body missing.
6. A header is a flat sequence of atoms. Only elaboration can tell a
   constructor pattern `some x` from two inputs.

Infix operators bind, from the loosest: `|>`, `||`, `&&`, the
comparisons, `|`, `^`, `&`, `+` and `-`, then `*`, `/` and `%`. All
associate left. The draft places the pipeline below arithmetic. The rest
follows Rust and is not yet a declared precedence graph. Comparisons do
not chain: `a < b < c` keeps the second comparison as an error. A
function type `a -> b -> c` associates right outside the slots.

## Recovery

Recovery never scans ahead for an arrow and never consumes the next
`let`. Each missing node has zero width at the end of the last token
before it.

| Input | Tree |
| --- | --- |
| `\| x -> x \| y` | the sibling keeps `(missing arrow)` and `(missing body)` |
| `match x with \| a -> n \|` | the sibling keeps `(missing header)`, arrow and body |
| `\| x -> (x \| ) \| y -> 0` | `(missing operand)` stays inside the group |
| `\| x -> \| y -> 1` | the first clause keeps `(missing body)` |
| `(a` | the group keeps `(missing close)` |

Other missing nodes name `with`, `arms`, `name`, `define` for `:=` and
`value`. A token that cannot continue the current list becomes an
`(error ...)` node together with the operand after it. Any closing
delimiter or `let` ends a group. A recovered tree never counts as a
parse: `syntax_complete` is false whenever the tree has a missing or
error node.

## Trees

The observation prints names, numbers and strings with their source
spelling. Every other node is a parenthesized list.

| Node | Printed as |
| --- | --- |
| Infix and function type | `(\| x y)`, `(-> a b)` |
| Application | `(app f x y)` |
| Group, braces | `(group e)`, `(braces e)`, `(group)` for `()` |
| Product, sequence | `(tuple a b)`, `(seq a b)`, with `,` or `;` if trailing |
| Typed element, result, signature | `(: x t)` |
| Clause list, clause, guard | `(clauses ...)`, `(clause (x y) (when g) body)` |
| Match | `(match subject (clauses ...))` |
| Declaration, unit | `(let f value)`, `(unit ...)` |

A node record keeps its kind, a detail byte, its height and its byte
span, so the tree, the token table and the source together reproduce
every byte.

## Limits and cost

Every limit fails the whole parse with a reason and its source offset.
No tree is published after a failure, and the same arena can parse the
next source. The filter prints `L<reason>@<offset>` and traps.

| Reason | Limit |
| --- | --- |
| 1 | 65,535 source bytes. The filter stops reading one byte past it. |
| 2 | 16,384 tokens, including the end token |
| 3 | 24,576 nodes |
| 4 | 32 nested expression and operand levels |
| 5 | 1,024 missing and error nodes |
| 6 | 4 loop steps per token, plus 64 |
| 7 | Tree height 64, so `x + x + ...` stops at 62 operators |
| 8 | 200,000 bytes of filter output |

The nesting limit bounds the native call depth of the descent: 15
nested parentheses, 10 nested callbacks or 15 nested matches. The height
limit bounds every consumer that walks the tree. Every parser loop takes
a step before it reads a token and advances by at least one token or
ends, so the step budget only turns a defect into a failure.

The arena takes 753,728 bytes. On Apple silicon a 49,801-byte unit of
600 declarations, about 15,000 tokens, took 0.29 s to read and parse and
0.41 s including the 69,614-byte observation. Dense code reaches the
token limit near 52 KB.

## Not yet

Local `let` bindings, comparison chains, prefix operators, declared
precedence graphs, multiline strings, Unicode names and token aliases
such as `→` are missing. Non-ASCII bytes become error tokens. No
formatter, editor request or checker reads these trees yet.
See [the syntax tests](../../tests/compiler/syntax/README.md).
