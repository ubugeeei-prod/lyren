# Source, binding and evaluation

[01 · Development profiles](01-profile.md) · [Contents](README.md) · [03 · Source profile 1](03-syntax.md)

[Specification](README.md) · Book chapters 0–5 and 15 · [Rules](index.json) R001–R012, R035–R060, R139–R188, R226–R269

This chapter specifies the full language draft. [S0](s0/) has its own smaller grammar. Examples are independent fragments unless explicitly linked. The grammar below describes forms, not a parser generator input.

## Source and formatting

Use `.lr` source files. Accept UTF-8 and diagnose malformed bytes before normal parsing. Keep original bytes and offsets available to recovery tools. Prefer ASCII spellings. Unicode letters and mathematical operators are permitted. Compare identifiers in NFC, preserving spelling for display and edits. Do not infer type, constructor, variable or module status from capitalization. Use snake_case in the public library and examples. Alternative accepted arrows must lead to the same term. See the [syntax profile](03-syntax.md).

Spacing separates tokens. Line breaks and indentation are not block delimiters. Preserve comments and their attachment. The formatter places one blank line between top-level declarations, keeps leading comments with their declaration, groups related locals, and prints each sum constructor on its own line. Put function clauses one level below their declaration and match arms one level below the line introducing the match. A level is two spaces. Do not vertically align unrelated equals signs. Parsing must be possible before type checking.

A line comment starting with exactly three slashes (`///`) documents the
declaration directly below it. Consecutive documentation lines form one
block. A blank line or an ordinary comment breaks attachment. The source
view in [lr docs](../../build/README.md#generate-api-documentation) currently
covers top-level `let` declarations starting in column one.

```text
let id =
  | x -> x

let read =
  | value ->
    match value with
      | some x -> x
      | none -> 0
```

Use the same `| patterns -> body` clauses for anonymous functions, named functions, matching and callbacks. Zero patterns give `| -> body`. A multi-argument clause spells its patterns in application order. A comma creates one product argument. Constructors in a sum are alternatives, not executable arms. The formatter may break expressions without changing those distinctions. At clause depth a bare bar starts a sibling. Group infix OR in the body, as in `| n -> (n | 1)`. See [clause boundaries and recovery](05-bars.md).

## Declarations and scope

This table and the historical examples below use the earlier draft.
For new language work, follow [the next dialect](10-elaboration.md#binding-and-identity).
Its plain `:=` is transparent and `:= new` introduces nominal identity.
[Updates and labels](10-elaboration.md#binding-update-and-equality) also use
`:=`. A single `=` always forms a path in the next dialect.
Do not infer the edition from the right side.

| Form | Meaning |
| --- | --- |
| `let x = e` | Bind the term. If it denotes a type this is a transparent definition. |
| `let x : t = e` | Check e against t before binding. An annotation alone does not seal a representation. |
| `let t := representation` | Generate a distinct type identity, possibly indexed by parameters. |
| `let x = e; body` | Evaluate e once, then evaluate body with x in scope. |
| `let _ = e; body` | Evaluate e and discard only if allowed by its usage contract. |
| `let x = mut e; body` | Introduce a mutable place. Updating it requires exclusive access. |
| `place = e` | Write an existing assignable place. Never declare a new name by assignment. |

A compilation unit contains declarations. A new top-level declaration or EOF ends the previous one. Collect module names first, check mutually dependent groups together and reject cycles demanding an initial value before it exists. A local initializer cannot see its own new binding or a later local. Top-level initialization cannot perform ambient I/O or consume randomness. Declared build inputs belong to the staging rules.

A value, function, type, universe or proof can occupy the right-hand side. A value binding is the arity-zero case of the declaration model. Referencing a computed value shares it. Constructing an explicit nullary closure delays its body until each `()` invocation. With a counter starting at one, `let x := tick (); (x, x)` produces `(1, 1)` and `let f := | -> tick (); (f (), f ())` produces `(1, 2)` in separate runs. No implicit repeated effects follow from the uniform binding model.

Application associates left. Function types associate right. `add 7 5` means `(add 7) 5`. Partial application retains supplied arguments with their usage restrictions. Write unnamed argument types unless a later type depends on a value, as in `(n : nat) -> u8 -> array u8 n`. An immediately saturated, statically known call should require no intermediate closure allocation.

### Positional application

Each ordinary application passes one term to the next explicit binder.
Binder names are local. Even a binder referenced in a dependent result
can be consistently renamed without changing how callers apply the function.
There is no call-site lookup by explicit parameter name.

```lr
let add :=
  | (x : u32) (y : u32) -> x + y

let inc := add 1
let three := inc 2

let settings := new (
  port : u32,
  retries : u32 := 3,
)

let listen :=
  | (config : settings) -> config.port

let direct := listen (port := 80,)
let saved : settings := (port := 80,)
let forwarded := listen saved
let explicit := listen (settings (port := 80,))
```

Each call to `listen` passes one record. The first two constructions
use the [expected record type](07-defaults.md#expected-record-type).
The comma marks a singleton field. In contrast, `add (x := 1, y := 2)`
offers one product where `add` expects a number. It fails even if the
labels happen to match the binder names. No implicit unpacking, argument
reordering or per-parameter defaulting takes place.

Named instantiation of an [implicit binder](10-elaboration.md#binding-update-and-equality)
such as `id {a := nat} 42` remains available. It cannot target an
ordinary explicit parameter.

### Projections and pipelines

An attached dot follows the receiver. A leading dot can stand for a
projection function. The boundary is lexical, as for [indexing](03-syntax.md).
Use no type information, import order or indentation to find it.

| Source | Meaning |
| --- | --- |
| `p.name` | Select the visible member name of p |
| `p.f x` | Apply the selected value to x |
| `map .name` | Apply map to `(\| p -> p.name)` |
| `map .profile.name` | Apply map to `(\| p -> p.profile.name)` |
| `xs |> map .name` | Evaluate xs once, then apply `map .name` to it |
| `(join jobs).await` | Await the future returned by join |
| `jobs |> join.await` | The stage is `join.await`. No implicit regrouping |
| `response.await?.users` | Await once, propagate once, then select users on success |

1. At an expression argument boundary a dot immediately followed by an
   identifier begins a projection if separated from the previous operand
   by whitespace or a comment. It also begins one at the start of an
   expression. Keep the separator in formatted applications. An attached
   dot continues the preceding expression. Existing spaced selections
   with a gap after the dot, numeric projections and grouped imports keep
   their grammar. Write `p.name` for selection and `p .name` for application.
   Breaking a line before an attached dot would change the meaning.
2. Resolve module paths by visibility and value projections by the
   receiver's declared fields. Never search free functions or type
   namespaces to fill a missing field. No implicit receiver is inserted
   even when the field contains a function. An import cannot repair a
   missing field. Apply any ordinary function with `f x` or use the
   [pipeline](17-library.md) to pass the last input.
3. Elaborate a leading named field path as one clause with a fresh
   receiver and the corresponding chain of projections. Use the same
   [place and loan rules](26-destruction.md#field-projection-functions) as in that
   clause. Do not capture a value from the surrounding scope, allocate a
   closure environment or evaluate the receiver twice. Parentheses end
   the path. `(.profile).name` selects from the function itself.
4. Propagate the expected input from the whole [application](42-inference.md)
   including the left input of a pipe. Defer field resolution until the
   receiver is known. Do not enumerate types by field spelling, synthesize
   structural subtyping or guess from the return type. Reject an unresolved
   receiver at the inference boundary. Record the resolved field identities
   for rename and preview. A field change invalidates its projection.
5. After propagation, continue attached selection and indexing on the
   success value. Neither runs on the failure edge. On values, `.await`
   is the [postfix await operation](28-computation.md#awaitable-values).
   It requires a receiver. A bare `.await` is not a projection function.
   Use an explicit clause to suspend or propagate inside a callback.

This changes the earlier interpretation of `map .name` as `map.name`.
Invalidate old parse, formatting and semantic cache entries for the
affected grammar. A migration preserving a previous selection must join
the dot to its receiver before reparsing. Never discard an intervening
comment. Request an explicit edit if the attachment cannot be preserved.

The distinction from [Lean generalized field notation](https://lean-lang.org/doc/reference/latest/Terms/Function-Application/)
is intentional. Choosing an argument position by type would introduce a
second application rule alongside the last-input pipe and could silently
change partial application as a signature evolves.

See [input trees](../tests/syntax/inputs/projections.lr) and
[receiver checks](../tests/inference/patterns/projections.lr).

### Stage boundaries and partial application

Read a pipeline from the left. Each stage receives exactly one more
explicit input, after its written arguments. Selection stays attached to
its receiver. A postfix operation stays inside its operand's existing
syntactic boundary. No stage inspects a type to decide what to parse.

```lr
let names :=
  (url |> fetch headers).await?.users
    |> filter .active
    |> map .name
    |> collect
```

Here fetch takes headers first and the URL second. The grouped call
produces a future of a result. Await it once, propagate failure once,
then select users on success. Only that edge constructs the traversal
stages. This example assumes the operations are in scope, users is
already a traversal, and the enclosing computation permits the effects.

| Source | Which value is used |
| --- | --- |
| `x? \|> f` | Propagate the input before evaluating f |
| `x \|> f?` | Propagate a result containing a callable, then apply it to x |
| `(x \|> f)?` | Apply f to x, then propagate its result |
| `x \|> f a?` | Propagate the result of f a, then apply the payload to x |
| `x \|> f (a?)` | Propagate a before supplying it to f |
| `x \|> f.await` | Await a future producing a callable, then apply it to x |
| `(x \|> f).await` | Await the computation returned by the call |
| `x \|> f \|> g` | Pass the result of the first call to g |
| `x \|> (f \|> g)` | Build a stage by applying g to f, then supply x |

The [failure rule](21-resources.md#typed-failure-composition) applies
`?` to an application. A selection binds within an argument, so
`fetch url.await?` first awaits url and propagates the result of fetch.
Use `(fetch url).await?` to await the call. A named projection such as
`.name` is already a function. Neither `.await` nor `?` is a standalone
stage. Never lift a stage over a result, future or iterator implicitly.
To repeat a boundary, name an ordinary function at the point of use.

```lr
let load_users :=
  | url -> (url |> fetch headers).await?.users

let names :=
  url
    |> load_users
    |> filter .active
    |> map .name
    |> collect
```

#### Checking and evaluation

1. For `x |> f a`, check the same explicit input sequence as `f a x`
   under [one instantiation](42-inference.md#inference-across-an-application).
   Use both earlier and later arguments to constrain the stage. A known
   receiver domain can resolve a projection. Never try another insertion
   position, unpack a product, fill a wildcard or use an output type to
   select an overload. A pipeline boundary is not a new let binding for
   generalization. An explicitly saved prefix uses the normal let rules.
2. The input may finish the call or leave a function. For
   `pair : u8 -> u8 -> (u8, u8)`, `u8 7 |> pair` retains 7 as the first
   input. In `u8 7 |> pair 3` the result is (3, 7). A fully supplied
   stage must itself return a callable to receive another input. Apply
   [capture and usage checks](28-computation.md#functions) to the
   residual function, including escape of borrowed arguments.
3. Prepare the left input first, once. Evaluate a strict input now.
   Preserve the place for an automatic borrow. For an explicitly lazy
   parameter capture the delayed computation now and evaluate its body
   only on force. An erased input has no runtime evaluation. These
   [parameter rules](21-resources.md) also apply inside a stage.
   Evaluate the callee and written arguments in their ordinary order,
   then supply the retained input.
   A stage may not move an already consumed place or conflict with its
   live loan. Use the same stable value in dependent substitutions.
   The temporary has no source name and imposes no copy or allocation.
4. A failure or cancellation preparing the input skips construction of
   the stage. If the stage exits before accepting its input, unwind
   its live temporaries and discharge the retained input exactly once.
   After transfer the callee or residual closure owns that duty. Apply
   [suspension rules](28-computation.md) to everything retained over
   an await. Fusion or direct calls must preserve these observations.
   Rewriting to the ordinary call order is legal only with evidence
   that the order change is unobservable.
5. Preview the type, effects and remaining inputs after each pipe.
   Preserve separate spans for the stage and the resulting application.
   Reject a misplaced postfix at its actual operand. An editor may
   suggest grouping the whole call when the alternative checks, but
   must never move the postfix during formatting or silently retry.

#### Canonical layout

A single pipe adds no mandatory break. For two or more consecutive
pipes at one grouping depth, start the input on its own line and put
each leading pipe one level below that input. Keep all stages aligned.
A group ends the chain and formats its contents independently. Comments
stay in source order. Keep dots with their receivers, preserve the
separator of a projection argument and keep postfix operators attached.
These are formatter rules only. Newlines never retarget an operation.
A final pipe with no stage keeps a missing operand for the editor.

See [stage trees](../tests/inference/pipelines/stages.lr),
[applications](../tests/inference/pipelines/inputs.lr) and
[effects](../tests/inference/pipelines/effects.lr).

## Grouping and evaluation

- `()` is unit. `(x)` groups. `(x, y)` is a positional product. In labeled products the field assignment binds a component. A trailing comma can mark a singleton field.
- `(e; f)` evaluates e, discharges the result and evaluates f only on normal completion. The result is f's result. `(e; f;)` appends unit. A discarded result still incurs its effects and destruction obligations.
- Ordinary application, operands and explicitly supplied fields evaluate once, left to right. Rearranging physical fields never changes the order of effects. A semicolon after a match sequences outside it. Group a multi-step arm as `(log x; use x)`. Group an inner match when another arm could belong to either match.
- Evaluate a match subject once. Try arms in source order. Test a pattern before its guard. Only a successful guard commits moves and selects its body. A failed extractor proceeds to the next arm. Require an exhaustive set of alternatives after refinement. Guarded clauses alone do not cover an input without a coverage argument. An impossible indexed constructor needs an impossibility justification.
- Use guarded clauses and matches for conditionals. There is no dedicated `if`/`else` form. [Guards](06-guards.md) permit pure computation and shared inspection. Trace guard entry in the evaluator for R146.

## Products, sums and nominal identity

```text
let byte = uint 8

let user_id := u64

let uid = user_id

let option :=
  | a -> (
    | none
    | some a
  )

let coord := (
  x = 0.0,
  y = 0.0,
)

let origin = coord ()
```

`uid` and `user_id` share identity. A second declaration `let post_id := u64` creates another identity even with equal representation. Transparent aliases unfold subject to visibility. There is no structural width subtyping. Convert a larger product by explicitly projecting and constructing the required product. Structural equality of anonymous product shapes does not introduce a subtype relation.

A comma separates product components, with or without labels. A bar separates sum alternatives. `(nat | string)` admits injections `inl` and `inr`. Named alternatives carry zero or one payload, which may itself be a product. Recursive definitions can name themselves without an explicit box at every occurrence. A constructor result may refine indices, as in `nil : ilist a 0` and `cons (a, ilist a n) : ilist a (succ n)`. The shortened indexed form requires a uniquely recoverable result. A constructor's availability and the right to decompose a value follow its public interface.

Type constructors take ordinary terms. `uint 64 3` applies the width, then constructs a value. A resolved value of another type does not become a literal again. Public construction operations and expected types can determine missing type arguments. Require a local annotation when type application and construction remain ambiguous. `coord ()` selects defaults if the empty input constructor is available. [Direct construction and derived defaults](07-defaults.md) keep a scalar value distinct from a constructor. A unit constructor can provide the canonical generic default.

### Labels, spread and assignment

Product identity includes component order, the presence and spelling of
each label, and the component types in their preceding binder contexts.
Compare components in sequence. Never sort labels for conversion.
Thus `(x : u32, y : u32)` and `(y : u32, x : u32)` are distinct even
with identical machine layouts. Neither converts to the positional
`(u32, u32)`. Reconstruct explicitly to permute fields. This rule
does not prescribe physical offsets or weaken nominal identity.

Labels belong to products. In construction and
patterns, explicit fields must follow declaration order. Check labels
and positions together. Never reorder by expected type. Reject repeated,
unknown or missing required fields. Do not curry missing fields.
[Defaults](07-defaults.md#products) may fill gaps in construction.
They do not change the relative order of supplied fields.

Write both sides even when they have the same spelling. In expressions
`(x := x, y := y)` reads two values. In a pattern it binds two names.
`(x, y)` is always positional. Neither `:x` nor `x :=` abbreviates
`x := x`. A missing right side remains incomplete during editing.
These rules supersede the draft call, reordering and shorthand examples
R158, R160, R161 and R165 wherever they conflict.

A leading `..` at a component spreads a value. Positional spread preserves order. Named spread retains labels and order. Check the resulting sequence after resolving overrides. An override replaces its original slot. Allow one explicit override, require resolution of competing sources and preserve unused owned fields in the source where partial moves are legal. Spread cannot expose hidden representation. Recompute dependent implicit fields from the replacement. A spread field already present is not a missing default.

[Field updates](26-destruction.md#field-updates) select writable places.
The order of separate writes is independent of declaration order.

`(x, y) := (y, x);` reads all right sides before writing, recursively respecting shape. A failure during RHS evaluation leaves the destinations unassigned by this operation, without rolling back unrelated effects. Reject conflicting destinations and invalid dependent lengths. Allow swaps of distinct noncopyable owners. Multiple stores do not constitute an atomic operation.

## Control as application

```text
let find =
  | xs target -> (
    let found = with escape;
    each xs with
      | x when x == target -> found (some x)
      | _ -> ();
    none
  )
```

`let x = with f a; body` passes the rest of the enclosing sequence as the final callback, as in `f a (| x -> body)`. `let _ = with attempt; ...` binds an ignored argument. Postfix `each xs with | x -> body` supplies an explicit callback whose extent is its clauses. `match x with` selects clauses on x. These forms share clause notation. The lifetime, usage and result of a continuation are checked by its contract.

Use `loop initial with` and `next state` for repeated transitions. A final result leaves that loop. `each` traverses a source. Scoped escape functions provide early exits from the chosen enclosing computation. A stream supplies a scoped yield operation. An exit cannot outlive its handler. These operations need no family of special return, break and yield statements.

## Operators and extension scopes

Lex `|>` as one token. It associates left, below application and
arithmetic and above sequencing. See [stage boundaries](#stage-boundaries-and-partial-application)
for evaluation order, inferred inputs and postfix scope.

Precedence is a directed acyclic relation. Use transitive reachability. Reject cycles, unrelated mixed operators without parentheses and unresolved competing parses. Associativity applies within the declared group. Exponentiation `**` associates right, `^` is bitwise XOR. A chain of comparisons shares intermediate operands and stops after the first false comparison. Mixfix holes each bind one argument. Ordinary partial application remains available. Resolve overloading after parsing. Changing a dictionary cannot regroup tokens.

A grammar is introduced explicitly in a lexical scope and subject to ordinary visibility. Without that introduction, a word is an ordinary name. A parser consumes only the delimited fragments and embedded expressions it receives. Declarative and procedural entry points preserve hole order and binding structure up to bound-name renaming. Introduced temporaries are hygienic. Free references must resolve with legitimate input bindings. Recheck the expanded term, preserve nested origin maps, and never execute generated runtime code merely to show an expansion. Completion is optional. Reject attempted reads past the delimiter, forbidden compile-time effects and ambiguous trees. Reparse dependents of changed grammars and re-expand dependents of observed configuration. See [#77](https://github.com/ubugeeei-prod/lyren/issues/77).
