# Dependent checking in Lyren

From the repository root, use the checker directly or build its standalone
entry point. These commands require a driver packed from this revision.

```
lr check --dependent tests/dependent/identity.lr
lr --ai check --dependent tests/dependent/substitution.lr
lr build //compiler:dependent
```

The first two commands check a file without executing it. The third builds
the checker itself. It reads source bytes on stdin. The CLI and the build
target use the same three sources in the same order.

1. [syntax.lr](syntax.lr) contains the lexer, parser, arena and natural numbers.
2. [check.lr](check.lr) handles binding, conversion, substitution and checking.
3. [main.lr](main.lr) provides the entry point.

The checker accepts a source fragment without an entry point. It checks all
declarations in order and never runs the input. Success is silent. On the
first error it writes `E<code>@<offset>\n` and calls `write 256` to trap.
Offsets count bytes from zero in the original input. The CLI renders the diagnostic with a source location on stderr.
Add `--ai` before `check` for one JSON object per diagnostic.

## Grammar

```text
unit        = declaration*
declaration = "let" name [":" (expr | "level")] (":=" | "=") initializer
initializer = expr | clause
clause      = "|" group+ [":" result] "->" expr
group       = "(" name+ ":" (expr | "level") ")"
expr        = "forall" group+ "->" expr | application ["->" expr]
result      = "forall" group+ "->" result | application
application = atom+
atom        = name | decimal | "true" | "false" | "u32" | "bool"
            | "type" rank | "(" expr ")" | rank
rank        = decimal | name | "succ" rank | "(" rank ["+" decimal] ")"
name        = [a-z_][a-z0-9_]*
decimal     = [0-9]+
```

Use non-NUL ASCII, space, tab, CR, LF and `//` line comments. Keywords and
a lone `_` are reserved. Newlines have no grammatical role. Application
associates left, arrows right. Parenthesize an arrow in a clause result,
as in `: (a -> a) -> f`. Parentheses also group one argument, so
`id 1 (type 0) bool` supplies three arguments. Use `(u + 1)` or `succ u`
for a successor. The right side of a `: level` alias also accepts `u + 1`
without parentheses.

## Checking rules

- Each name must be in scope before use. Definitions are transparent and
  nonrecursive. A parameter may shadow an earlier definition. Repeating a
  name in one binder sequence or at top level is an error. All names in a
  group share a domain checked before the group enters scope.
- Leading `level` parameters form a prenex schema as in
  [the level rules](../../../spec/types.md#levels-and-dependent-terms).
  They can be specialized one at a time or aliased. An ordinary Pi cannot
  quantify over levels or return a schema. Levels cannot be passed as
  values. Numerals in level positions denote constants. Elsewhere they
  inhabit `u32`. Use `let zero : level := 0` for a named level.
- `type u` inhabits `type (u + 1)`. `u32` and `bool` inhabit `type 0`.
  Pi formation takes the maximum of the domain and codomain levels.
  Conversion checks equality of those symbolic maxima. Universes are
  non-cumulative, so neither `id 0 (type 0)` nor `id 1 u32` checks.
- Each ordinary argument must inhabit the next domain. The checker
  substitutes it into the codomain and the function body, freshening
  remaining binders and reducing applications exposed by substitution.
  It compares Pi types under a shared fresh variable. Partial applications
  retain the remaining parameters. Result annotations are optional.

For example, the following declarations exercise grouped parameters,
type-valued functions, partial application and a value-dependent domain.

```lr
let first :=
  | (u : level) (a b : type u) (x : a) (y : b) : a -> x

let select := first 1 (type 0) (type 0) bool

let flag : select u32 := false

let family :=
  | (n : u32) : type 0 -> bool

let use :=
  | (p : u32 -> type 0) (n : u32) (x : p n) : p n -> x

let result : bool := use family 3 flag
```

Replacing the body of `use` with `true` fails. Its declaration must hold
for an arbitrary `p`, even though this call specializes `p` to `family`.

## Diagnostics and tests

| Code | Meaning |
| --- | --- |
| 30 | Invalid byte, punctuation or decimal overflow |
| 31 | Unexpected token or end of input |
| 32 | Unknown name |
| 33 | Duplicate declaration or parameter |
| 34 | Invalid level, misplaced level binder or escaping schema |
| 35 | Expected a type |
| 36 | Argument supplied to a non-function |
| 37 | Argument type mismatch |
| 38 | Declared type or result mismatch |
| 39 | Source, arena or recursion depth limit |

The [examples](../../../tests/dependent/) run through the [CLI tests](../../cli/diagnostics_tests.rs)
in CI. They cover specialization, variable capture, types returned by
functions, symbolic universes and numeric levels beyond a machine word.
The tests also reject the same invalid terms in human and JSON modes.

The maximum source size is 65,535 bytes. The 960,000-byte arena holds
up to 44,720 records after the header and source buffer. Parsing,
checking and conversion share a depth guard of 40 nested operations.
Value literals must fit u32. Universe levels have no fixed numerical
ceiling. Offsets below one billion are immediate. Larger offsets use
base 10^9 limbs in the same bounded arena. Normalization can
consume substantial space, and the host VM also imposes a fuel limit.

This fragment requires explicit arguments and universe levels. It omits
implicit insertion, bare `type` inference, eta conversion, local lets,
patterns, recursion, arithmetic on values, data declarations and code
generation. The checking rules run entirely in Lyren.
