# Typed clauses and uniform definitions

[03 · Source profile 1](03-syntax.md) · [Contents](README.md) · [05 · Clause boundaries and bitwise OR](05-bars.md)

[Next-dialect decisions](10-elaboration.md) and remaining implementation work for [#223](https://github.com/ubugeeei-prod/lyren/issues/223).
The [checked subset](#checked-subset) implements typed variable clauses, and
the [next-dialect checker](../../elaborate/declarations.md) reads more forms.
The remaining examples are acceptance criteria. The
[current draft](02-language.md), S0 and C0 retain their existing meanings.
See [S0 revision 7](s0/#uniform-definitions-in-revision-7) for the executable subset.

## One name, one expression

```text
let answer := u32 42

let id :=
  | x -> x

let copy :=
  | (n : nat) (xs : array u8 n) -> xs

let id_path :=
  | (n : nat) : path (id n) n -> refl
```

A definition binds one expression. A clause expression is a value, including
when passed anonymously. A plain binding evaluates once. A nullary clause
`| -> e` delays evaluation until each call. Preserve the value restriction
and the usage and effect checks in [elaboration](09-types.md).

A colon inside a binder checks the input. A colon after the last
binder checks the result of **every** branch. A result type that is
itself an arrow needs grouping to separate it from the body arrow.
Resolve identifiers lexically. The explicit checker requires declared
binders. The next dialect also inserts [eligible signature binders](10-elaboration.md#which-names-can-be-omitted).

Each clause opens a fresh scope. Check binders left to right. In `copy`,
`n` is in scope in the type of `xs` and the inferred result `array u8 n`.
The type of `id_path` is `(n : nat) -> path (id n) n`. Conversion reduces
`id n` to `n` in the total fragment. The kernel must check the resulting
term. Running an equality test would provide no such evidence.

Keep bars one indentation level below the binding, and
[align related lines](02-language.md#source-and-formatting). Whitespace
does not select a parse. The [next chapter](05-bars.md) says where a clause
ends.

## One application rule

```text
let add :=
  | (x y : u32) : u32 -> x + y

let id :=
  | (u : level) (a : type u) (x : a) : a -> x

let family :=
  | (u : level) (a b : type u) : type u -> a -> b
```

Successive inputs form a sequence of binders. Grouping names with one
domain is shorthand for consecutive binders, with the domain resolved
before any of those names enter scope. Commas form a single product.
The distinction survives formatting, partial application and type queries.

### Canonical input spelling

Use the application shape on both sides of a definition. Juxtaposition
advances to the next input. A comma builds a product within one input.
Parentheses group syntax and never create an input by themselves.
Use the same rule in declarations, callbacks and pattern clauses.

| Clause | Application | Explicit inputs |
| --- | --- | --- |
| `\| x y -> body` | `f x y` | Two, allowing partial application |
| `\| (x, y) -> body` | `f (x, y)` | One product |
| `\| x -> body` | `f x` | One value |
| `\| (x,) -> body` | `f (x,)` | One singleton product |

In a function head with two variable binders, `| (x) (y) -> body` and
`| x y -> body` bind the same inputs. Preserve explicit groups in the
syntax tree. Never insert or remove a comma to satisfy an expected type.

When generating a definition, omit inferable annotations. Use
[editor hints](32-toolchain.md#inferred-input-hints) to inspect them. When a full
signature is needed, put it on the binding and check the same bare patterns
against it. This keeps the input shape visible in both forms.

```lyren
let first : u8 -> u8 -> u8 :=
  | x y -> x

let project : (u8, u8) -> u8 :=
  | (x, y) -> x
```

The [dependent checker](../../compiler/dependent/README.md#checking-rules) has the
first form only. Its clause takes the type of each name from the signature or
another function type that is expected there. If one input of a clause has a
type, all of them need one.

For local annotations, group consecutive independent names sharing one
explicit domain as `| (x y : u8) -> body`. Keep separate groups when a
later annotation mentions an earlier binder. Do not move annotations
between the signature and the head while formatting. That can alter
inference, generalization and scope.

The formatter omits redundant grouping around an individual variable
pattern when reparsing preserves the same input sequence, pattern roles,
attachments and scopes modulo those groups. Preserve groups with attached
comments, recovery nodes or any ambiguity. Never flatten a product,
coalesce typed groups by comparing type text, or use type information
to choose the parse. Formatting twice must give the same bytes.

Keep `| -> body` distinct from `| () -> body`. The latter matches one
unit input. See the [input trees](../tests/syntax/inputs/arity.lyr).

Ordinary application consumes one binder and substitutes the argument
in the remaining type. When the codomain ignores its input, this gives
an ordinary arrow. Applying a type argument works the same way. A
polymorphic definition needs no special declaration syntax. Implicit
arguments, when available, describe how an application is filled in.
They do not imply erasure or change its meaning. The next dialect
[infers relevance and checks explicit zero binders](10-elaboration.md#inferred-erasure-and-explicit-zero).
A typed literal pattern such as `(0 : u32)` remains a pattern.

The [dependent checker](../../compiler/dependent/) accepts `id 0 u32 42`
and `id 1 (type 0) u32`. Each space applies the next input. A leading
level argument specializes a universe schema. It uses the same surface
application with a separate level judgment, so there is no small type
of all universes. The hierarchy has no last numerical level. Each
universe has a strictly higher classifier. Whether an expression runs
or can be erased depends on computational relevance and usage.

The [executable subset](s0/#currying-and-products) currently lowers
saturated calls and locally held prefixes. The dependent checker
validates type-level examples without generating executable code for
them. Neither stage yet implements the full declaration model.

### Pattern annotations

An annotation checks a pattern against a type. It never adds an input,
a field label, a conversion or a runtime test. Apply this rule recursively
in function clauses, callbacks, match arms and binding patterns. A pattern
must still be legal at its site. Use the enclosing grammar to identify a
pattern before resolving names or consulting the expected type.

```lyren
let project : (u8, u32) -> u8 :=
  | (x, y) -> x

let select :=
  | (x : u8, y : u32) -> x

let partial : (u8, u32) -> u8 :=
  | (x : u8, y) -> x
```

All three receive one positional pair. In a pattern, a comma delimits the
component being annotated. In `(x, y : u32)` only y is annotated. In
`(x y : u32)` the shared binder rule introduces two inputs. Parenthesize
an annotation on a complete input as in `| ((x, y) : (u8, u32)) -> x`.
A colon outside the final input still introduces the clause result.
Keep the trailing comma in a singleton product.

In a **type**, `(x : u8, y : u32)` declares two labeled fields. In a
**pattern** the same tokens annotate two positional binders. Only an
explicit field assignment selects a label in a pattern.

```lyren
let read_left : (left : u8, right : u32) -> u8 :=
  | (left := (x : u8), right := y) -> x
```

Apply [product order and identity](02-language.md#labels-spread-and-assignment)
even when binder names coincide with labels. Never infer labels from the
expected type or silently turn successive arguments into one product.

1. Propagate the expected domain into each input and the expected product
   into its components. In the absence of an expected domain, constrain
   the pattern's ordinary unknowns using its shape and annotations. Use
   the existing [inference procedure](42-inference.md#decision-procedure).
   An omitted annotation creates no additional implicit value parameter.
2. Resolve each annotation in the preceding scope. Check component types
   left to right, substituting prior matched values into dependent types.
   A binder cannot occur in its own annotation. A later component cannot
   supply an earlier name. Independent constraints may still refine
   earlier unknowns within the same inference problem.
3. Require a written domain to agree with the corresponding expected one
   by conversion after solving. Reject a mismatch at that annotation.
   Preserve coverage, guards, borrow projections, usage and commitment
   of moves. An annotation cannot force a second evaluation or copy.
4. For independent positional components with the same resolved domains,
   checking the complete pair and checking its annotated components give
   the same input shape and projections. This does not license a general
   source rewrite. Keep dependencies, implicit binders, nominal identity
   and scope intact. Never distribute a nominal type as its representation.

See [syntax trees](../tests/syntax/inputs/components.lyr),
[component checks](../tests/inference/patterns/components.lyr) and
[contexts and previews](../tests/inference/patterns/contexts.lyr).

## Usage annotations

In the next dialect the optional usage follows the individual binder
name and precedes its type. The same syntax applies to clause inputs
and dependent function domains. Braces select implicit arguments.

| Explicit | Implicit | Demand |
| --- | --- | --- |
| `(x : a)` | `{x : a}` | Infer |
| `(x @ 0 : a)` | `{x @ 0 : a}` | Erase |
| `(x @ 1 : a)` | `{x @ 1 : a}` | Consume exactly once |
| `(x @ q : a)` | `{x @ q : a}` | Use the bound quantity q |

```lyren
let apply :=
  | {q : usage} (f : (v @ q : a) -> b) (x @ q : a) -> f x

let forward :=
  | (x @ 1 : a) -> x
```

The parser reads a name, then optionally `@` and a quantity atom.
An atom is a quantity literal (0 or 1), a name, or a parenthesized
quantity expression. Resolve names in the preceding scope and check
against `usage`. No free value or quantity is silently introduced.
Parentheses around a quantity do not authorize new arithmetic or
runtime inspection. Usage belongs to the binder, never the carrier type.

`(q x : a)` introduces two ordinary inputs. `(x @ q : a)` introduces one
and refers to an earlier q. In a group, attach each annotation only to
its preceding name. Thus `(x @ 1 y : a)` expands to `(x @ 1 : a) (y : a)`.
No member is in scope in the group's annotations. A literal pattern
such as `(1 : u32)` binds no name. Parsing these cases requires no type
information. A missing quantity is a syntax error, even during recovery.

Print one space on each side of `@`. Preserve explicit quantities in
source, show inferred quantities in expanded queries, and keep binder
identities intact when renaming a usage parameter. The preliminary
prefix spelling `(0 x : a)` is superseded. Do not accept it as a second
quantity spelling. Preserve literal patterns and grouped names, including
inside function types.
The [dependent checker](../../compiler/dependent/README.md#usage-annotations)
checks these annotations, and the [next checker](../../elaborate/usages.md) reads
0 and 1. S0 has none.

See [usage contracts](10-elaboration.md#usage-inference-and-polymorphism)
and the [usage cases](../tests/types/usage/).

## When the result depends on the pattern

Assume the indexed list constructors from [the language chapter](02-language.md#products-sums-and-nominal-identity).

```text
let first :=
  | {n : nat} (cons (x, _) : ilist u8 (succ n)) -> x

let rebuild :=
  | (n : nat) (xs : ilist u8 n) : ilist u8 n / alloc, fail oom ->
    match xs with
      | nil          -> nil
      | cons (x, ys) -> cons (x, ys)
```

An implicit binder such as `{n : nat}` declares a name explicitly and lets
the caller omit a uniquely reconstructible argument. The coverage checker
can exclude `nil` in `first` by the disjointness of zero and successor.
Changing the input to `ilist u8 n` makes the missing case an error.

The clause of `rebuild` gives the expected result `ilist u8 n`
before either branch is checked, and its row names the [storage](25-placement.md#storage-in-contracts)
of the new cell. The nil branch refines
`n` to zero, the cons branch to the successor of its tail length. Neither
refinement escapes the branch. A cons branch returning just `ys` fails.

Use a shared expected function type from context when available. Otherwise
infer a common result in the shared binder scope. If this would require
guessing a dependent result family, request a result annotation on the
clause or an expected type from an enclosing binding. Never promote a branch-local witness to an outer variable.
Check recursive groups against declared contracts when inference cannot
determine them. Recursion in proofs still needs a termination argument.

## One lexical overload set

```text
let describe :=
  | (0 : u32) -> "zero"
  | (n : u32) -> "positive"
  | true      -> "yes"
  | false     -> "no"
```

This definition elaborates to two ordinary functions, one exhaustive
matrix for u32 and another for bool. A call on an unknown u32 still needs
the zero test. A call on a known bool input type never tests a type tag.

1. Collect clauses from this expression only. Require the same argument
   structure. Prefer one ordinary function when the input patterns admit
   one common type. A mismatch in bodies cannot create an overload.
2. Permit a split only at an explicit argument position whose patterns
   determine closed, disjoint primitive or nominal data type heads in every
   clause. Use the leftmost such position. Start with a single position.
   Typed patterns and unambiguous constructors supply heads. Untyped numeric
   literals, wildcards and guards cannot supply them. Unfold transparent
   aliases. Reject any remaining incompatible inputs within a group.
3. Preserve source order within each group. Check coverage, guards,
   effects, ownership, results and termination separately. An unreachable
   repeated variable arm is an error. No ordered generic fallback.
4. Select by the static input type. An expected function type can constrain
   an unsupplied input. Require a unique choice before producing a function
   value, including partial application. Do not use output types, trial
   execution, dictionary priority, proof search or numeric defaulting to
   break ties. Offer the candidate input types and an explicit annotation.
5. Record the selected binding in the elaborated term. Code generation
   sees a direct reference. Export the complete input signatures for
   separate compilation. Imports cannot extend the original expression.
   Adding a candidate may make a previously inferred call ambiguous.

A type parameter is opaque to the body of a polymorphic function. Use a
dictionary for an operation required on arbitrary types. Never inspect a
universe, path, proof, erased index or memory layout to decide which body
to run. In particular, univalence does not provide an operation that
converts an arbitrary type to a dispatch key. A generic function cannot
change behavior when later specialized by the optimizer.

## Checked subset

```lyren
let convert :=
  | (x : u32)  : u32 -> x
  | (b : bool) : u32 -> 1

let id :=
  | (u : level) (a : type u) (x : a) : a -> x

let number   := convert (u32 42)

let selected := id 0 (bool -> u32) convert

let flag     := selected false
```

The [shared checker](../../compiler/dependent/) checks both clauses,
including unused bodies. The explicit argument `bool -> u32` makes the
next domain of `id` a function type. Its input selects the second clause.
Ordinary application then reduces `number` to 42 and `flag` to 1. Changing
the function type to `bool -> bool` still selects the second clause and
reports a type mismatch. A bare `let copy := convert` has no such context.

Two variable clauses may share a prefix of convertible domains, including
explicit level and type parameters. The first differing domains must
normalize to `u32` and `bool`, in either order. Grouped names count as
successive inputs. A partial application that stops before the split
needs an expected function type with a known domain at that position.
An argument with opaque type `a` cannot select either clause. A numeral is a
`u32` in this fragment, or a `nat` where one is expected.

Ordinary `lyren check`, `lyren types` and LSP snapshots recognize a second typed
clause or an anonymous typed lambda. A single S0 clause and ordinary
match arms keep their existing grammar. See the [fixture](../../../tests/dependent/overloads.lyr)
and run `lyren test //editor:overloads` for positive and negative checks.
See [inference and exported overloads](42-inference.md) for full-language
rules. The [next-dialect checker](../../elaborate/declarations.md) also
selects by nominal types and by integers of every width, reads guards and
checks public sets, and the [reference evaluator](../../interpret/) runs them.
Constructors in clause heads and general lowering still need implementation
coverage. The [standalone specializer](../../compiler/dependent/specialize.md)
can already lower resolved overloads in scalar programs to S0.

The [next-dialect checker](../../elaborate/) reads the matrix of a set under
a signature. The set is the one function of the first step above, a match on
the inputs that have patterns, whose arms are the clauses:

```lyren
let map : (a -> b) -> option a -> option b :=
  | f none     -> none
  | f (some x) -> some (f x)
```

[Its rules](../../elaborate/declarations.md) tell what becomes of the other
inputs, and the [cases](../tests/types/clauses/matches.lyr) observe them. A
matrix without a signature, as in `describe`, is still unsupported there.

## Boundary cases for the implementation

| Input or change | Required observation |
| --- | --- |
| `copy 3` applied to an array of length 4 | Reject the length mismatch. |
| Refer to `n` before its binder in `copy` | Reject the unknown name. |
| Replace the endpoint `n` with `succ n` in `id_path` | Reject `refl`. Boolean equality and proof search cannot repair it. |
| An equality holds by a supplied path alone | Require explicit transport where needed. Preserve computationally relevant evidence. |
| Index is erased and the body branches on it | Reject unless the branch can be justified using retained data. |
| Omit `false` in `describe` | Report a missing bool case even though u32 is covered. |
| `describe (u32 0)`, `describe (u32 2)`, `describe false` | Return "zero", "positive", "no" respectively. |
| Two variable clauses on u32 and its transparent alias | Reject the shadowed clause. A distinct nominal type can have its own group. |
| Split solely on `array u8 0` versus `array u8 (succ n)` | Reject as overloads. Match a retained length or indexed constructor within one function. |
| Split solely on an implicit proof or two return annotations | Reject. Increasing the proof budget must preserve the decision. |
| u32 and u64 overloads applied to bare `1` | Require an annotated input such as `u32 1`. |
| Pass `describe` to a consumer expecting `bool -> string` | Select its bool function. Reject an unconstrained escape. |
| Pass a generic `x : a` to `describe` | Reject even when all current call sites happen to use bool. |

Run both accepted and rejected cases through parsing, formatting and
reparsing. Compare the elaborated results and independently check proof
terms. Compare generated code with separately named direct functions,
including retained value tests, allocations and reachable code size.
Keep unsupported cases visible in the conformance report.

## Edition boundary

[Pre-alpha policy](../../../.github/CONTRIBUTING.md#breaking-changes-during-pre-alpha)
allows direct replacement. Historical cases document changes in meaning.
They impose no requirement to ship an old parser or a migration tool.

The earlier draft uses `let user_id := u64` for a fresh nominal identity.
In the next dialect that spelling creates a transparent alias. Introduce a fresh
identity explicitly with `let user_id := new u64`. In S0 the available
integer type is u32. Opacity controls unfolding separately.
If a migration is provided, use the old parsed
declaration kind, preserve constructor defaults and public identity, and
stop on ambiguous input. Never reinterpret legacy files by guessing the
dialect from the right-hand side. Keep the [distinct roles of `:=`](10-elaboration.md#binding-update-and-equality)
in the syntax tree even though they share a token.
