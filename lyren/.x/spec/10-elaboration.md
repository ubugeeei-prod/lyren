# Elaboration and checked evidence

[09 · Elaboration, computation and proof](09-types.md) · [Contents](README.md) · [11 · Universe schemas and conversion](11-levels.md)

**Accepted direction for the next dialect.** This contract resolves the
definition and free-name choices in [#223](https://github.com/ubugeeei-prod/lyren/issues/223)
and [#66](https://github.com/ubugeeei-prod/lyren/issues/66). The [dependent
checker](../../compiler/dependent/) inserts only one-letter levels. The
[next-dialect checker](../../elaborate/) implements more of this contract. See
the [cases](../tests/README.md). No edition number or release date is implied.

## Binding and identity

```lyren
let answer := u32 42

let id :=
  | x -> x

let word    := u32

let user_id := new u32

let same : a -> a :=
  | x -> x

let id_path :=
  | (n : nat) : path (id n) n -> refl
```

Use `let name := expression` uniformly, including locals, aliases, modules,
proofs and functions. The optional signature checks the right side. Evaluate
an ordinary binding once. Only an explicit nullary clause delays its body
until each call. Use `:=` for updates, product fields and explicit instantiation of implicit
binders. [Ordinary application](02-language.md#positional-application) is positional.
Grouped imports still expand to ordinary bindings.

`new` in the nominal declaration form introduces a fresh identity at the
declaration site. Its operand supplies the representation. It is contextual
in this form and need not reserve an identifier throughout the language.
Rechecking, importing and re-exporting preserve identity. Distinct declarations
stay distinct even with identical bits. Parameters of one nominal family
instantiate the same declaration. Do not allocate a fresh identity at each
application. Aliasing a nominal type retains its identity. Representation
access, constructor visibility and permission to unfold a body are separate
decisions. No implicit representation cast or structural subtyping.

Read old files with their recorded dialect. Migrate a legacy transparent
binding to `:=` and a legacy nominal declaration to `:= new` using the
resolved old declaration kind. S0 and the explicit dependent fragment keep
their own existing syntax. Never globally replace tokens. Preserve identity,
scope, defaults, selected overloads and effects. Stop on ambiguous syntax,
contextual-name collisions or missing dialect information. Recheck both
interfaces and compare old clients before accepting an edit.

## Binding, update and equality

In the next dialect, `:=` supplies a value and `=` forms a path type.
Use a [decidable guard](#decidable-guards-and-relation-laws) or a named
comparison such as `ieee.equal` or `bits.equal`. There is no default
`==` operator or universal `eq` function in this dialect. Keep the
following distinctions in the lossless tree.

| Form | Meaning |
| --- | --- |
| `let x : nat := 42` | Bind a checked value. |
| `x := 42;` | Update a writable place in a sequence. |
| `p.y := 42;` | Update just the [selected field](26-destruction.md#field-updates). |
| `(x, y) := (y, x);` | Simultaneous update. Read the right side before writing disjoint targets. |
| `(x := 1, y := 2)` | Build a labeled product. No mutation. |
| `(x := 1,)` | Build a singleton labeled product. |
| `id {a := nat} 42` | Supply an implicit argument by name. |
| `let ops.(local := exported)` | Bind a selected field under a local name. |
| `let p := x = y` | Bind the type `path x y`. No comparison runs. |
| `let h : x = x := refl` | Check evidence of reflexivity. |
| `(x = y, y = z)` | Form a product of two path types. |

Parse a definition after `let`, a rename in a selection, and an explicit
argument inside argument braces. In a parenthesized product, a top-level
comma separates components. A label supplies a field in that context.
A singleton field needs the trailing comma, including in a product passed
to a function. A nested comma inside the field expression cannot supply it.
In a sequence an update requires a place or tuple of places followed by
`:=`, a right side and `;`. Reject `(x := 1)` and chained assignment.
An update yields no assignable expression. The parser needs no symbol
table, mutability information, expected type or indentation to choose.
Check permissions, duplicate labels and overlapping places afterwards.

In term position `x = y` is the path former at the common checked type of
the endpoints. It needs no equality dictionary. It is non-associative,
binds more tightly than a function arrow and cannot participate in a
comparison chain. Parenthesize nested path types. Conversion is a kernel
judgment, written `≡` in metatheory only. A path assumption cannot add
a conversion rule. A true Boolean result supplies no path without checked
reflection. IEEE NaN illustrates why: comparison with itself returns false,
while `refl` still inhabits the path from that term to itself.

Migrate by old resolved role. Convert updates, field initializers, named
arguments and renames to `:=`. Preserve the singleton comma. Rewrite the
earlier draft's path use of `==` to `=` and preserve the operation selected
for a Boolean comparison. Stop when its role cannot be reconstructed.
Keep old S0 files and historical R-series inputs under their original
rules. Reparse formatted output and compare roles and checked terms.

## Decidable guards and relation laws

A [pure guard](06-guards.md) accepts a Boolean or a decidable proposition. For a proposition
`p`, require a unique checked decision procedure for that exact proposition.
`decide p` produces either `yes h` with `h : p` or `no k` with
`k : p -> void`. The procedure must be total and pure. Its decision is
an ordinary runtime computation on dynamic inputs. `decide_bool p`
projects the tag. No implicit proposition-to-Boolean conversion applies
outside a guard. Never run search at runtime to choose the procedure.

```lyren
let is_zero :=
  | (n : nat) when n = 0 -> true
  | _                    -> false

let compare_nat :=
  | (x y : nat) -> decide_bool (x = y)
```

Evaluate the guard once after matching and before committing moves.
In the successful arm make the checked witness available to proof search.
It cannot change kernel conversion. Use an explicit match on `decide p`
to name either witness. On failure continue matching. A later arm does
not automatically inherit a negation if it could also have been reached
by a pattern mismatch. An ordinary Boolean guard alone proves no path
between its operands.

This rule applies equally to a decidable bound or membership predicate.
A path in an arbitrary type need not be a proposition or decidable.
Do not install a universal decision procedure for paths. In particular,
`refl` for a particular endpoint does not decide equality on the carrier.

### Partial and full equality

For one carrier A, a relation R assigns a proposition to each pair of
elements. Its laws are independent of the algorithm used to decide it.
These definitions use ordinary terms. The names below describe the
library design, without adding keywords or a second equality primitive.

```lyren
let reflexive :=
  | r -> ∀ x -> r x x

let symmetric :=
  | r -> ∀ x y -> r x y -> r y x

let transitive :=
  | r -> ∀ x y z -> r x y -> r y z -> r x z

let partial_eq :=
  | r -> (symmetric r, transitive r)

let full_eq :=
  | r -> (partial_eq r, reflexive r)
```

Read the untyped binders above as a schema with `r : A -> A -> prop u`
and endpoints in A. For a Boolean function `test`, define its induced
relation by `R x y := (test x y = true)`. A dictionary packaging a test
for an independently declared R must also prove both directions of this
correspondence. Use the same R in the decision, law and hash contracts.
A law for another relation on A cannot discharge an obligation for R.

These mirror the same-carrier laws of Rust's
[PartialEq](https://doc.rust-lang.org/std/cmp/trait.PartialEq.html) and
[Eq](https://doc.rust-lang.org/std/cmp/trait.Eq.html). Partial means
reflexivity is not required. It does not mean some inputs are undecidable.
A full witness projects to a partial witness. The converse needs a proof
of reflexivity. Neither supplies an executable decision by itself.
A finite search can use any decidable predicate. A hash table requires
a decidable full equivalence and a proof that related keys hash alike.
Cross-carrier comparisons need separately typed laws.

| Relation | Partial | Full | Observable distinction |
| --- | --- | --- | --- |
| Paths of natural numbers | Yes | Yes | A positive decision gives a path. |
| IEEE numerical comparison on all f64 values | Yes | No | NaN fails self-comparison. The two signed zeros compare equal. |
| IEEE numerical comparison on non-NaN f64 values | Yes | Yes | Equal signed zeros require equal hashes. |
| Exact equality of stored f64 bits | Yes | Yes | Identical NaN encodings match. Signed zeros differ. |
| Absolute integer difference at most one | No | No | 0 relates to 1 and 1 to 2, but 0 does not relate to 2. |

Even a full equivalence does not authorize substitution in arbitrary
dependent types. For example, the parity relation identifies 2 and 4.
A proof of equal parity cannot transport an array of length 2 to length
4. Require an actual path or a separately checked operation respecting
the selected relation. Never silently replace IEEE comparison with a
bit comparison to obtain stronger laws.

## Which names can be omitted?

Resolve lexical names, explicit parameters and module names first. A known
binding of the wrong kind is an error. Do not reinterpret it as a parameter.
Reserve later binder names in a telescope so an accidental forward reference
cannot turn into a new implicit.

For a handwritten signature, including typed clause inputs and results,
normalize identifiers to NFC. In this dialect the shorthand is exactly one
scalar in `a` through `z` or `α` through `ω` (U+03B1–U+03C9). This is an
abbreviation for inserting a binder. Case never determines the category of
an existing name. A qualified name, label, constructor, expression variable
or free value index cannot introduce such a binder. Use explicit binders
for longer names and value indices.

- An eligible unbound name in a type position introduces a type parameter.
  In `type u` the eligible name is a level parameter. A constructor variable
  such as `f` in `f a` needs a uniquely determined kind. Do not invent
  a dependent family from example outputs.
- An eligible unbound name in the place of an effect, as `e` in `a -> b / e`,
  introduces an effect parameter, as `{e : effect}` does, for a whole row.
- Share occurrences within one signature. Reject incompatible roles.
  Introduce dependencies before dependents and otherwise follow first
  occurrence. Scope the synthesized binders over that declaration. Each
  clause has fresh locals. Compare clause interfaces up to binder renaming.
- `let same : a -> a := | x -> x` inserts a fresh level schema and an
  implicit type parameter at that level. `{element : type u}` explicitly
  names a longer parameter. `array a n` needs a bound `n : nat`. A free
  `uesr_id` is an error even if `user_id` is visible.
- A signature-free `let id := | x -> x` has no free source name to resolve.
  Infer its polymorphic type from the body. In either form the identity
  can be used at both `u32` and `bool` in one scope.

The public interface records all binders, implicitness, inferred effects,
regions and selected operation identities. Show synthesized parameters in
expanded `^?` results. Record negative name lookups as dependencies. If a
new import captures a shorthand name, recheck and report any interface
change. A formatter must never create or remove a binder.

## From source to an explicit term

The checker synthesizes a type from a head and checks arguments against
successive domains. Checking a clause against a function type introduces
fresh rigid parameters and propagates the expected codomain to each arm.
After each application substitute the checked argument without capture.
Share constraints [across the application](42-inference.md#inference-across-an-application).
An omitted parameter creates a scoped unknown. It does not imply erasure.

1. Resolve names and group recursive definitions. Use declared interfaces
   for polymorphic recursion. Keep recursive uses monomorphic while inferring
   an unannotated group. Generalize only after checking the whole group.
2. Propagate expected types inward and synthesize outward. Solve definitional
   equations first. A solution must pass occurs, scope, level and usage
   checks. A higher-order pattern unknown applied to distinct bound variables
   may abstract over just those variables. Postpone blocked equations.
   Apply [constructor recovery](42-inference.md#recovering-omitted-constructors)
   to residual applications. Never guess an arbitrary inverse of a type family.
3. Use the [clause rules](04-typed-clauses.md#one-lexical-overload-set) for
   static dispatch. Resolve an explicit dictionary before a unique local
   implicit, then the defining origin. A blocked candidate is not a failed
   candidate. Do not fall through until the higher tier is ruled out.
   A tie needs an annotation. Record the chosen binding in the core term.
4. Generalize independent parameters of pure, safely reusable bindings.
   Do not quantify variables shared with the environment, mutable cells,
   live loans or captured linear duties. Creating a closure does not run
   its body. Keep latent effects on invocation. Never duplicate a capture
   to instantiate a polymorphic binding. A pure fractional binding can
   abstract over its numeric operation before a concrete type is required.
5. Default remaining independent numeric literals only where concrete
   representation is required. Preserve the exact value until conversion.
   Do not default to select an overload. For `coord ()` resolve the
   constructor first, then evaluate each missing declared default once in
   dependency order. An explicit field suppresses its default. Do not
   guess a constructor from field shape or invent a zero value.
   [Default dictionaries](07-defaults.md) derive from
   the checked unit entry. They cannot participate in its selection.
6. Revisit blocked obligations after relevant inputs change. Prove side
   conditions for the selected term. Never use proof success to choose
   executable code. If progress stops, expose the smallest unsolved goal
   and its scope. Require explicit evidence or an annotation. An editor
   may show a partial result. No unresolved term enters a published build.

## Higher-rank parameters

The public target is predicative checking at arbitrary finite rank with
limited inference from uses (D). Bidirectional checking with explicit or
contextual domains (A) is an internal development step. There is no A-only
public edition, setting or separate acceptance table. The existing explicit
dependent fragment remains a way to exercise the underlying rules.

### Check a known domain

A function parameter can itself accept type parameters. Use its complete
domain from a binder annotation or an enclosing expected function type.
Open universal binders with fresh rigid names when checking a polymorphic
argument. Instantiate omitted parameters freshly at each application.
Never instantiate the function just once and then share that choice across
all its calls. Passing the entire function to a polymorphic domain preserves
its binders. Reject escaping rigid names. Respect universe levels even at
higher rank. No self-typed universe or unrestricted impredicative inference
is needed.

```lyren
let poly := {a : type 0} -> a -> a

let use : poly -> (u32, bool) :=
  | f -> (f (u32 7), f true)

let forward :=
  | f -> (f true, use f)
```

In `use`, the outer signature supplies the domain of `f`. In `forward`,
the direct argument to `use` supplies that same domain. The earlier call
`f true` checks against its own instantiation. Reversing the two fields
changes the order of the results but preserves the domain of `f`.

### Infer from a whole-function use

For an unannotated clause parameter without an expected domain:

1. Collect direct uses of the parameter itself as an argument to an
   already resolved, statically known function. Consider only an independently
   determined polymorphic domain, after ordinary alias unfolding and checked
   substitution of independent earlier arguments. It must be expressible
   in the parameter's original scope. No unresolved unknown, later binder,
   branch-local witness or choice depending on the parameter may enter it.
2. Compare these demands by checked conversion, respecting binder modes,
   effects and usage. They must agree up to conversion. Reject disagreement.
   Never take the first use, rank candidates by search cost or invent a
   common generalization. Do not search through wrappers, coercions,
   overloaded heads, optional proof resolution or future callers.
3. If there is one such domain, check the whole clause against it, including
   earlier uses. Collection does not execute or reorder expressions. If
   there is none, retain ordinary monomorphic parameter inference. Where
   that fails, request the missing parameter type. Unannotated ordinary
   functions such as `let id := | x -> x` still generalize at the binding.
4. Recheck the explicit term with the same rules as the handwritten form.
   Instantiating twice still requires two permitted calls. It cannot copy
   a one-shot closure, repeat a captured effect for free or relax a loan.
   Record the inferred domain in the interface and type preview.

Thus `| f -> (f (u32 7), f true)` alone lacks a polymorphic domain.
Both an identity-shaped interface and a constant-result interface could
support those inputs. Supply a signature. Increasing proof fuel or adding
a concrete caller cannot repair the definition. This restriction concerns
inference only. Explicit domains may be dependent or nested more deeply.

Before exposing the feature, compare [paired cases](../tests/inference/rank/)
for inferred and written domains, including failure under conflicting
demands in either traversal order. Unsupported cases cannot count as
successful rejections.

## Borrowed views

**One public contract.** The first public implementation of implicit views
must support checked user projections as well as built-ins (D). Built-ins
alone (A) are an internal compiler milestone. A has no public syntax,
feature switch, edition, package setting or compatibility guarantee.
Do not ship A as a subset of this feature. Until D passes, keep implicit
view insertion internal. Existing explicit calls and ordinary borrowing
retain their own contracts.

### Application

After selecting a callee independently, check each argument against its
known domain. Prefer ordinary conversion and ordinary borrowing. If those
do not suffice, a fixed borrowed target may request one direct projection.
A blocked source or target postpones insertion. Never use a projection to
choose an overload, infer a missing target head or specialize a generic
body based on its eventual callers. There is no new subtyping relation.

- An exclusive loan can be reborrowed for reading. Shared access can never
  become exclusive. The parent must respect the new loan until its last use.
- Given an initialized array place, a slice view borrows its elements in
  order with the same element type and length. Exclusive access requires
  an exclusive place. Borrowing the place and forming the slice is a single
  adjustment. No payload copy, allocation or ownership transfer occurs.
  Constructing length metadata is allowed.
- A user-defined view must directly produce the required borrowed target.
  Do not chain two views, including a custom projection followed by an
  array-to-slice view. Keep ordinary explicit calls available for composition.
  Evaluate the argument once. Record the projection and loan in checked
  output shared by check, build and hover.

### Evidence and coherence

Built-ins have fixed identities and cannot be overridden. For user views,
require a unique designated projection from the source type's defining
interface for the source, target and access mode. Ordinary imports cannot
install an implicit conversion. Resolve transparent aliases and preserve
nominal identities. Reject competing registrations even if only one proof
search succeeds. An explicit function call needs no implicit selection.

Check the projection implementation and evidence independently of selection.
For every admissible input loan, the result must be a valid, initialized
view derived from that storage, with no longer lifetime and no stronger
permission. Preserve provenance, alignment, bounds, exclusive access,
ownership, outstanding linear duties and destruction behavior. Require
total operation without allocation, payload copies, mutation, suspension,
failure or observable effects. Reject missing or unchecked evidence.
Proof search cannot justify executing arbitrary code to pick a view.

Keep semantic evidence distinct from a machine-cost claim. Compare lowering
against the same explicit projection, including metadata construction and
any required checks. Erase only irrelevant evidence. No implicit heap
fallback, extra dynamic dispatch or duplicated evaluation is permitted.

### Release gate

Run the [view cases](../tests/inference/views/) through
the shared checker and inspect the selected core operations. Missing user
view support is unsupported even on negative tests. Require positive and
negative user cases, independently checked evidence, agreement across
tools and lowering comparisons before public exposure. Registration syntax
and the representation of certificates remain implementation work. Test
contexts specify those inputs without reserving new source keywords.

## Runtime indices

[Omitted natural arguments](42-inference.md#recovering-natural-indices) obey the same stability rules.

An immutable value bound by ordinary sequencing may index a type even
when obtaining it required effects. No special unpacking form is needed.
For example, the caller supplies a length reader and an operation that
returns exactly the requested number of bytes on success.

```lyren
let packet :=
  | (read : unit -> nat / io)
    (take : (k : nat) -> array u8 k / io)
    : (size : nat, array u8 size) / io -> (
      let n := read ();
      let data : array u8 n := take n;
      (n, data)
    )
```

1. Check the producer as a computation. On a successful continuation,
   introduce its result as a fresh rigid variable of the checked type.
   Keep the producer's effects. At runtime evaluate the producer once
   per execution of the binding. Conversion may use the variable but must
   never substitute, execute, duplicate or discard the effectful producer.
   Two reads of the same source introduce independent variables.
2. Only stable observations may occur in types. An immutable natural
   snapshot of a mutable length stays fixed across writes. A live mutable
   place cannot serve as that snapshot. A later read needs [fresh evidence](26-destruction.md#evidence-across-mutation)
   before it can reuse a dependent view. An immutable handle alone does
   not make the contents of its target immutable. Ordinary loan, validity
   and initialization checks still apply.
3. When leaving scope, the outer result type must be well formed without
   local names. A result independent of the index can escape directly.
   To expose a private length with its data, return a dependent pair as
   above. An existing outer index also suffices after checked conversion
   or explicit transport. Never silently insert a package or let a pair
   extend the lifetime of borrowed storage.
4. Shape, storage and erasure are separate judgments. An unknown length
   does not request a variable stack frame, imply a heap fallback or
   satisfy a static size requirement. Check allocation failure, layout
   and stack budgets independently. Retain a length whenever runtime
   operations need it unless recoverable from retained data.

The example specifies successful shape and sequencing. A concrete reader
must also expose any short-read, allocation or other failure policy.
See [the test pairs](../tests/types/indices/reads.lyr).

## Proof boundary

The target is predicative, non-cumulative dependent type theory. Universe
schemas have their own judgment. `type u : type (u + 1)`. Check function and
pair formation at the required maximum level. Reject a cyclic level bound.
No fixed top universe, implicit lift or internal type of all levels.

Conversion compares terms in a common checked type. Normalize only the
required parts of total, transparent definitions, with fresh neutral
identities for open binders. Normalization by evaluation is the preferred
implementation. Conversion must have the same answer independently of
unfolding caches. [Opaque bodies](12-kernel.md#opaque-definitions) stay closed. A simplification theorem,
Boolean test or successful tactic never adds a reduction rule. `refl`
requires convertible endpoints. A supplied path justifies explicit
transport. A Boolean guard refines a proposition only via checked reflection.
Expected types cannot turn a path into a Boolean or a Boolean into a path.

Check positivity, coverage, termination and recursive groups before
admitting computation to conversion. An unproved recursive program can
carry `diverge`. Neither divergence, pending effects, foreign claims,
`unsafe` nor a compiler evaluation result alone can inhabit an arbitrary
proposition. State and prove the behavior of such programs against their
explicit semantics. Do not execute them during conversion.

Use the [independent in-house solver](13-solver.md) for omitted proofs.
All automation must supply independently checkable evidence.
Fix candidate order and account in deterministic steps. Exhaustion is
inconclusive. It cannot establish falsity, prove a goal or select a
different overload or dictionary. An undecided [operation precondition](30-execution.md#operation-preconditions)
may use its already declared checked path. Ordinary required proofs
remain mandatory. Preserve explicit proof checking when search is disabled.
A failed kernel check invalidates the entire declaration, including an
unused arm. Recheck generated declarations and typed macro expansions too.

## Ownership and erasure

Use separate judgments for typing, usage and region validity. In a type
or erased argument, referring to an index does not consume its runtime
owner. An erased input must not control a retained branch, representation
or effect unless the necessary data can be reconstructed independently.
Recheck retained uses after erasure. Keep executable dictionary methods
and computationally relevant paths.

Refine constructor indices only inside the selected branch. Require a
checked contradiction for an omitted impossible case. A failed guard must
not consume a value needed by later clauses. Check moves, active loans and
linear obligations on every reachable exit, including cancellation and
abandoned continuations. An ordinary type equivalence grants no permission
to reinterpret storage, duplicate ownership, change destruction or extend
a lifetime. Reject unsupported transports on resource-bearing types.

### Inferred erasure and explicit zero

Infer runtime relevance per binder. An explicit zero is a checked upper
bound of zero runtime uses. Parentheses or braces determine how the caller
supplies an argument, independently of relevance.

| Binder | Argument | Runtime contract |
| --- | --- | --- |
| `(x : a)` | explicit | inferred |
| `{x : a}` | implicit | inferred |
| `(x @ 0 : a)` | explicit | erased |
| `{x @ 0 : a}` | implicit | erased |

A [usage annotation](04-typed-clauses.md#usage-annotations) follows its name.
`(0 : u32)` remains a literal pattern. Keep the quantity when formatting,
renaming or inserting implicit arguments. A zero is neither a default
value nor a requirement that the argument be known at compile time.

```lyren
let at :=
  | {n @ 0 : nat} (xs : ref (array u8 n)) (i : nat) {h @ 0 : i < n} : u8 ->
    xs[i]

let invalid :=
  | (n @ 0 : nat) : nat -> n
```

The first body needs the address and index. Check the bound before
erasing the proof. The second body would have to return unavailable data.
Reject it even if all callers currently pass constants.

### Checking relevance

1. Elaborate the whole declaration, including inserted operations and
   evidence. Check even terms that will disappear. Solve usage constraints
   across recursive groups before publishing their interfaces.
2. Track demand backwards from retained results, control flow, effects,
   layout operations, captures and destruction. Type occurrences and
   forwarding solely to verified zero parameters do not demand a runtime
   value. A hidden dictionary used for execution does. When zero use
   cannot be established, retain an inferred argument if otherwise legal.
   Reject an explicit zero obligation that cannot be discharged.
3. Check relevance before optional optimization. Inlining, profiling,
   proof-search fuel, current callers and dead-code elimination cannot
   establish a contract. Reconstructing an index from retained data needs
   a checked justification independent of the erased input.
4. Remove zero arguments from runtime calls and closure environments.
   Never silently drop an observable argument computation. Preserve strict
   evaluation order, failure and divergence at the call site. A caller
   may sequence a read and then supply its stable result as an index.
   Reject a use that would discard an outstanding linear obligation,
   bypass destruction or extend a loan. Recheck the residual program.

Proof irrelevance concerns paths between inhabitants of a proposition.
It grants no runtime permission. A proof used only to discharge a bound
can disappear. A path driving a nontrivial transport can determine a
retained result. For example, transporting true along the universe path
for Boolean negation produces false. Never erase a path solely because
it is called a proof. Keep computation when no validated replacement
exists.

### Published contracts

Record the inferred or checked quantity on every exported binder, including
implicit parameters and nested function domains. Show it in expanded
`^?` output. Serialize normalized quantities separately from the source
annotation. Pin them in the public interface fingerprint and check imports
against that interface, including across opaque and separate compilation
boundaries. A missing body requires an explicit contract or a conservative
retained argument. Never assume an unseen implementation erases an input.

Replacing an inferred zero by an explicit zero preserves that contract.
Changing a published zero to retained breaks callers that supplied only
erased evidence. A retained-to-zero change also needs interface review:
recheck calls, obligations, observable argument evaluation and higher-order
compatibility. Any change in a fixed external calling convention requires
an ABI transition or a verified compatible wrapper. Invalidate dependent
lowering when the interface changes. Preserve the same contract across
optimization profiles. See the [erasure cases](../tests/types/erasure/).

### Usage inference and polymorphism

Adopt a common usage model with inference at the surface. An omitted
annotation asks for inference. It never grants copying or forgetting.
Explicit and implicit binders use the same judgment. A binder can demand
erasure, exactly one consumption, or a quantified usage shared with another
binder. Write `(x @ 1 : a)` for exactly one and `(x @ q : a)` for a bound
quantity. No special syntax for every grade is required.

| Contract | Permitted consuming uses per reachable exit |
| --- | --- |
| Zero | None. No runtime demand, including reads or cleanup of the erased input. |
| Linear | Exactly one. Transfer the duty or discharge it by a permitted action. |
| Affine | At most one. Leaving it unused requires permitted disposal. |
| Unrestricted | Arbitrarily many, subject to the required copy and drop capabilities. |

Use these as contracts, not a four-element list of exact counts.
Track lower and upper bounds internally. Sequence adds counts on the
same path. Alternative exits take the minimum lower and maximum upper
bound. Never sum mutually exclusive branches. For each exit check both
the lower and upper bound against the contract. Keep enough path and
place information to reject a repeated move even before a later divergent
call. Only rule out an impossible exit with checked evidence.

A read through a borrow consumes no owner, yet still requires runtime
access. A retained owner with zero explicit moves may need a destructor.
Neither case establishes erasure. Ordinary automatic disposal cannot
satisfy a linear promise. An explicit permitted drop, transfer to a new
owner or registered cleanup that actually consumes the resource once
can satisfy it. A linear binder constrains this call. A linear value
carries its outstanding duty across storage, return and capture.
Forwarding a linear value is one consumption here and creates a duty
at the destination. Never turn it into a freely discardable payload.

Infer ordinary uses before requesting annotations. A generic identity
forwards once. Duplication requires a copy capability. Generic discard
requires permission to drop. Check implicit cleanup, failure, cancellation
and skipped callbacks. A signature may strengthen the required contract
only if the implementation checks against it. At a boundary without a
body require an explicit witness for any promised exact use.

### Higher-order use

For direct forwarding in `let apply := | f x -> f x`, infer a shared
usage parameter for the demand of f on its input and the demand on x,
when the parameter is independent of the environment and the forwarded
value has no other use. Instantiate at each call. Recheck the body for
every admitted usage, including zero, without assuming copy or drop for
an arbitrary type. Keep conditional capability obligations. A symbolic
quantity is a constraint on uses, not a runtime branch discriminator.
Reject inconsistent constraints. Request an annotation if no unique
contract or valid generalization is available.

Distinguish invoking f, consuming its captures, using its input, and
evaluating the argument expression. In strict `f (g x)`, g runs once
on the path that reaches it even if f ignores or copies its result.
Do not multiply argument evaluation counts by result demand. Preserve
observable effects, failure and destruction across specialization.
Only lift a callback count from a length when traversal, early exit and
cancellation contracts justify that count. A lazy map alone promises
no calls. See [usage scenarios](../tests/inference/usage/).

## Acceptance and trust

Before erasure, rederive types of explicit terms in lexical scope, including
all implicit arguments, branch evidence and universe instantiations. Verify
usage, effects and loans before lowering. Specialization preserves the
resolved calls, order of effects and cleanup behavior. Check, build, type
preview and hover must agree at the same revision and dialect.

The current checker shares conversion and substitution with its rechecker.
An independent kernel remains [#12](https://github.com/ubugeeei-prod/lyren/issues/12).
The combined calculus still needs proofs of substitution, preservation,
conversion soundness, erasure simulation and resource safety. The exact
cubical composition rules and resource-preserving transport fragment remain
[#68](https://github.com/ubugeeei-prod/lyren/issues/68). Reject unsupported
cases until their rules and evidence are checkable.
