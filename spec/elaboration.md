# Elaboration and checked evidence

**Accepted direction for the next dialect.** This contract resolves the
definition and free-name choices in [#223](https://github.com/ubugeeei-prod/lyren/issues/223)
and [#66](https://github.com/ubugeeei-prod/lyren/issues/66). The
[implemented fragment](../lyren/compiler/dependent/) still requires explicit
parameters. [Acceptance cases](../tests/elaboration/) distinguish that fragment
from the target. No edition number or release date is implied.

## Binding and identity

```lr
let answer := u32 42

let id :=
  | x -> x

let word := u32

let user_id := new u32

let same : a -> a :=
  | x -> x

let id_path :=
  | (n : nat) : path (id n) n -> refl
```

Use `let name := expression` uniformly, including locals, aliases, modules,
proofs and functions. The optional signature checks the right side. Evaluate
an ordinary binding once. Only an explicit nullary clause delays its body
until each call. Keep `=` for assignment, named fields and named arguments.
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
An omitted parameter creates a scoped unknown. It does not imply erasure.

1. Resolve names and group recursive definitions. Use declared interfaces
   for polymorphic recursion. Keep recursive uses monomorphic while inferring
   an unannotated group. Generalize only after checking the whole group.
2. Propagate expected types inward and synthesize outward. Solve definitional
   equations first. A solution must pass occurs, scope, level and usage
   checks. A higher-order pattern unknown applied to distinct bound variables
   may abstract over just those variables. Postpone blocked equations.
   Never guess an arbitrary inverse of a type family.
3. Use the [clause rules](typed-clauses.md#one-lexical-overload-set) for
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

```lr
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

Before exposing the feature, compare [paired cases](../tests/elaboration/README.md#higher-rank-parameters)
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

Run the [view cases](../tests/elaboration/README.md#borrowed-views) through
the shared checker and inspect the selected core operations. Missing user
view support is unsupported even on negative tests. Require positive and
negative user cases, independently checked evidence, agreement across
tools and lowering comparisons before public exposure. Registration syntax
and the representation of certificates remain implementation work. Test
contexts specify those inputs without reserving new source keywords.

## Runtime indices

An immutable value bound by ordinary sequencing may index a type even
when obtaining it required effects. No special unpacking form is needed.
For example, the caller supplies a length reader and an operation that
returns exactly the requested number of bytes on success.

```lr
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
   place cannot serve as that snapshot. A later read needs fresh evidence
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
See [the test pairs](../tests/elaboration/README.md#runtime-indices).

## Proof boundary

The target is predicative, non-cumulative dependent type theory. Universe
schemas have their own judgment. `type u : type (u + 1)`. Check function and
pair formation at the required maximum level. Reject a cyclic level bound.
No fixed top universe, implicit lift or internal type of all levels.

Conversion compares terms in a common checked type. Normalize only the
required parts of total, transparent definitions, with fresh neutral
identities for open binders. Normalization by evaluation is the preferred
implementation. Conversion must have the same answer independently of
unfolding caches. Opaque bodies stay closed. A simplification theorem,
Boolean test or successful tactic never adds a reduction rule. `refl`
requires convertible endpoints. A supplied path justifies explicit
transport. A Boolean guard refines a proposition only via checked reflection.
With no unique Boolean or path interpretation require `eq` or `path`.

Check positivity, coverage, termination and recursive groups before
admitting computation to conversion. An unproved recursive program can
carry `diverge`. Neither divergence, pending effects, foreign claims,
`unsafe` nor a compiler evaluation result alone can inhabit an arbitrary
proposition. State and prove the behavior of such programs against their
explicit semantics. Do not execute them during conversion.

Automation, including external solvers, supplies checkable evidence.
Fix candidate order and account in deterministic steps. Exhaustion is
inconclusive. It cannot establish falsity, select a fallback or accept a
proof. Preserve explicit proof checking when automatic search is disabled.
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
