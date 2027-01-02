# Rules of declarations in the Lyren checker

Rules enforced by the [checker](README.md) on signatures, clause inputs, type parameters (including [higher kinds](#higher-kinds) and [polymorphic inputs](#polymorphic-inputs)), sums, records, and overload sets. [Core expression rules](rules.md) apply inside declarations.

## Signatures, clauses, and recursion

- **Signatures**: a written signature is the type every caller sees. Body effects must fit the written row (effect-only mismatch is an effect error). Function values (arguments, locals, returns) check against expected types (effect mismatch is a type error); function domains compare contravariantly.
- **Inputs without a type**: under a signature, bare names (`x`, `_`, `(x)`) take the signature's input type and bodies check against its result type (e.g. `200` as `u8`). Same rules apply to clause values under a signature (clause/arm/sequence bodies, locals). Mismatched written input types or extra inputs are type errors; multi-clause declarations select clauses matching the signature's first-input head. Without a signature, see [polymorphic inputs](#polymorphic-inputs) and [awaited.md](awaited.md). In declarations and locals, `none` and `some _` give `option a` with `a` chosen per call (even for [grouped clauses](../.x/tests/types/clauses/shared.lyr); see [070](../.x/tests/types/clauses/values.lyr), 147, [180–189, 192–195](../.x/tests/types/clauses/inputs.lyr)).
- **Clause values without a type**: bare names also take types from known function types (e.g. `twice (| x -> x + 1)`, record fields, [alias](fragment.md) signatures). If type letters are determined by the last argument (`option.map (| x -> x + 1) (some (u32 3))`), that argument (or [its type](awaited.md)) is [checked first](../.x/spec/42-inference.md#inference-across-an-application) while still evaluating last; open numerals (`some 3`) and middle arguments (`list.fold`'s `0`) do not tell; loans (`ref rule`, `bytes`) do, and request `E` records a `ref` or `mut` input ([INF.DOMAIN.029–037](../.x/tests/inference/domains/loans.lyr)). Open letters/unknowns (which might be loans) and non-name/non-product patterns give `unsupported binder` unless passed as clauses below.
- **Clauses by pattern**: clauses with a common input type form [one function](../.x/spec/04-typed-clauses.md#one-lexical-overload-set), desugaring arm patterns into a `match` governing guards, coverage, recursion, and moves. Common names/`_` stay inputs (arms drop bindings before them); differing names or loaned products (`ref (box u32, u32)`, needing a [pattern through a loan](../.x/spec/26-destruction.md#patterns-through-a-loan)) enter the match subject. Multiple inputs match left-to-right as a [product](products.md). Written pattern types must match the signature; top-level constructors of [different families](../.x/tests/types/clauses/overloads.lyr) at input 1 form separate matches. [Positional patterns](../.x/tests/types/clauses/matches.lyr) fix per-position product shapes across arms while payloads may vary per call. Shadowed clauses (including by union of [earlier arms](guards.md#coverage)) are coverage errors at their bar. Same rules apply to typed locals, returned clauses, passed clauses, and signature-free single clauses with non-product typed patterns ([patterns.lyr](../.x/tests/types/products/patterns.lyr)).
- **Grouped names**: `| (x y : u32) -> x - y` splits into per-name inputs (`_` included) sharing any type letter (`(x y : a)`) per [chapter 4](../.x/spec/04-typed-clauses.md#one-application-rule); non-name groups (`(some x : option u32)`) remain typed patterns.
- **Recursion**: recursive uses see the written signature. The [group filter](README.md#recursive-groups) certifies termination unless the saturated arrow permits `diverge`. Because it ignores types, the checker marks functions in such a group that lend a number exclusively as `unsupported recursion`. Recursion without a signature is unsupported.

## Data types, records, and overloads

- **Sums**: `let shape := | a -> ( | leaf a | empty )` declares a parameterized sum and top-level constructors (duplicate names or duplicate params are scope errors; wrong arg count is a type error). Constructors of one argument (`f` in [higher kinds](#higher-kinds)) apply to the last parameter. Payloads have 0 or 1 component (products for multiple, with [labels](products.md) in the order of the type); `circle (radius : u32)` names a sole payload [for the reader](payload_names.lyr), and parts can be [lazy](calls.md#lazy-inputs); [payloads that hide resources](sums.lyr), and prelude-word parameters (except non-type `ieee`/`bits`) are unsupported. A constructor may state its result ([families with an index](#families-with-an-index)). Each constructor use instantiates afresh; parameters are invariant (one-way effect subtyping gives `unsupported effects`). Patterns match payloads (`leaf p`); wrong-sum constructors are type errors; a [missing payload](../.x/spec/02-language.md#constructor-patterns) is rejected at the constructor. Extra payloads or duplicate pattern names are `unsupported pattern`.
  At declaration time, `unsupported_payload` checks sum payloads and fields
  of parameterized records for loans, cells, mutexes, read/write locks,
  channel ends and stepped refinements. This also applies through a wrapper
  such as [an option around a cell](../../tests/compiler/judgments/cases/nested_cell_field.lyr).
  Such a declaration gives `unsupported type`. The sum also checks duties
  and recursive shape.
  - **Handles & cycles**: sums on an inline-field cycle (including mutual cycles, checked at group end) use a [unique handle](../.x/spec/25-placement.md#finite-representation-and-costs); payload construction infers `alloc, fail oom`, which written rows must [name](../.x/spec/25-placement.md#storage-in-contracts) (missing both alone rejects `storage` at the first constructor; other missing effects/guards reject `effect`; top-level values give `unsupported effects`). Boxes, vecs, and functions break cycles; recursion through function inputs ([sum_inputs.lyr](sum_inputs.lyr)) gives `unsupported recursion`. Handle sums move; inline sums [copy](../.x/spec/21-resources.md#copying) iff all payloads copy ([TYP.INDIRECT.008–015](../.x/tests/types/layout/functions.lyr), [016–032](../.x/tests/types/layout/mutual.lyr), [#3588](https://github.com/lyren-lang/lyren/issues/3588)). Matches move bound payloads and drop the rest.
- **Results & products**: see [results.md](results.md) (`result t e`, `ok`, `err`) and [products.md](products.md).
- **Generalization**: written types parameterize reusable top-level values (`let empty : option a := none`, instantiated per use including `empty {a := box u32}`, copied when taken; initialized once; mutable places, cells, loans, and linear duties do not generalize). [schemes.lyr](../.x/tests/inference/names/schemes.lyr) covers inferred `let v := none` and `let copy := id`; `let f := | (x : u32) -> none` stays `unsupported generic` without a result annotation.
- **Type parameters**: unbound single letters `a`–`z` or `α`–`ω` introduce declaration-scoped type parameters in function signatures or single-clause typed headers (body cannot specialize them; non-copyable unless [marked](#copies-of-a-type-parameter); instantiated afresh per use including recursion; occurs check rejects self-containment; expected types unify before arguments). Clauses may rename signature parameters 1-to-1. New letters in overloads/bodies/clause values/record fields/nominal representations, hiding signature parameters in typed clauses (untyped `| a -> a` is allowed), or non-pattern multi-clause generics give `unsupported generic`; value locals as types give `unsupported type`; type params as values give `unsupported expression`; reserved later names like `(x : a) (a : u32)` reject `scope`.
- **Effect parameters**: unbound single letters after `/` introduce effect row parameters (fresh per use; shared letters union effects; result-only parameters hold for any row and stay open, disallowed in guards). Each letter has one role (type/effect/region conflict or name collision is a type error; longer unbound names are scope errors unless a [declared row](effects.md)). New letters in unsupported positions give `unsupported effects`; multi-clause functions may have effect-only parameters.
- **Binders**: leading `{a : type}`, `{a b : type}`, `{a : type 0}`, `{u : level} -> {a : type u}` bind named parameters across signature and clause (as effects -> type error; levels as types -> type error; unbound longer levels -> scope error; `type u -> bool` shares levels; dual role in `(u, type u)` is a [type error](../.x/tests/inference/names/shorthand.lyr); type values or dependent inputs -> `unsupported type`; `type 1` / `type (u + 1)` -> `unsupported binder`). Unmentioned params, duplicate names, clause binders under signatures, value binders, and shadowing declarations/prelude types (except non-standalone words like `result` for types only) give `unsupported generic`; mid-type braces give `unsupported type`; trailing binder clauses give `unsupported pattern`.
- **Construction**: `with` constructor clauses take one input each, check against the representation, replace the default constructor, reject duplicate heads (`coverage`), dispatch by head like overloads, and keep declaration-tied nominal identity (preserved by aliases, distinct per `new`).
- **Overload sets & groups**: clauses with differing first-input heads form an overload set (duplicate unguarded single-input heads including aliases reject `coverage`). With [several typed names](../.x/tests/types/clauses/coverage.lyr), an unguarded row covers a later row of the same arity when their closed heads agree at every written input. This includes transparent aliases and nonadjacent rows. A guard on the later row cannot restore reachability. When the first heads agree, a top-level definition without a signature can split at a later input of unguarded clauses up to the [candidate limit](limits.md). Each clause must write all input types and take the same number of inputs. Through the split, heads must be bool, unit, char, str, string, fixed integers, [nat and int](../.x/tests/types/clauses/numbers.lyr), floating types, nominal wrappers, [`option` and `result`](README.md#selecting-a-clause-by-a-later-input), [`future`](../.x/tests/inference/pipelines/effects.lyr) or [declared sums](../.x/tests/types/clauses/sums.lyr). Each sum has the head of its declaration, including [sums with type arguments](../.x/tests/inference/pipelines/overloads.lyr). The full types must agree before the split. A [plain text literal](../.x/tests/types/clauses/texts.lyr) prefers str and can supply string if there is no str head. An interpolated text requires string. Bound names keep their type. A character literal always selects by `char`, even when it spells a digit. A written float width distinguishes heads. A numeral alone cannot choose between two widths. The first two clauses determine the first differing position after alias expansion. Every clause must agree before that position and have a distinct head there. [Further inputs](../.x/tests/types/clauses/after_choice.lyr) are checked against the selected clause and cannot break a tie. Calls select by the distinguishing input (sole numeric candidate wins numerals; two numeric candidates, unknown types, or nested sets are `ambiguous` — neither range nor result disambiguates). Bare set names are `ambiguous` unless an expected function domain selects a head (or last argument tells `a` in `apply pick x` without shared locals; `apply pick 7` is [ambiguous](awaited.md#a-blocked-choice)). For a partial application before the split, the expected remaining domain must select a unique clause. A full arrow can select a bare name. A distinguishing argument whose head the checker cannot read ahead of the call gives `unsupported clauses`. See [overloads.lyr](../.x/tests/types/clauses/overloads.lyr) for the execution boundaries. Guarded clauses group per head in source order, require a completing unguarded clause (`coverage` at last guard), union effects across the group, and require matching result function effects. Clauses sharing one head form an ordinary function. Solo `{e : effect}` clauses are `unsupported`.
  - A [named callback](../.x/tests/inference/application/later_inputs.lyr)
    can need a later argument to tell its second or subsequent input.
    [overload_asks](callbacks.lyr) uses the same position as
    [expected_candidate](candidates.lyr). Once that input is known,
    `select_by_domain` checks the whole arrow, including the shared prefix.
  - When both sides of [a pipe](../.x/tests/inference/pipelines/overloads.lyr)
    name locals, `synth_piped` needs the selected arrow before the first move.
    [choose_ahead](candidates.lyr) reads the same input head as a nested call.
    It can use the first written argument as well as a later input. The
    [ordinary checks](ownership.lyr) still consume the pipe input first.
    An unreadable head stays unsupported and two numeric heads stay ambiguous.
  - In [nested calls](../.x/tests/types/clauses/nested_calls.lyr) such as
    `kind 0 (pick 1 true)`, the distinguishing input of `pick` can tell
    its result to `kind`. The checker follows the groups of a call
    to that input, as in `kind 0 (((pick 1) false) true)` when the
    third input distinguishes the clauses. Later inputs start after
    that argument, even in the same group. Each argument is still
    evaluated once. A [pipeline](../.x/spec/17-library.md) can form a
    group too. In `(x |> pick a) y`, the input types for selection
    follow `a`, `x`, `y`, while evaluation still runs `x`, `a`, `y`.
    A partial call that stops before that input
    tells nothing on its own. The enclosing result cannot break a tie.
    The checker still checks the entire argument list in source order,
    including the inputs before and after the split.
- **Recursive records** use a [family](record_families.lyr) even without type
  parameters. After placing recursive sums, [record_cycles.lyr](record_cycles.lyr)
  checks each remaining inline path back to the record. Required fields alone
  give a type error, including through products and other records. An `option`
  can end the path at `none`. Each record on such a cycle moves as one owning
  handle. Constructing it by name or by [expected type](products.md#expected-records)
  needs `alloc, fail oom`, even for a leaf. Moving it into `some`, projecting a
  field and matching request no further slot. A box, a vec buffer, a function
  signature or a sum handle already cuts the path
  ([chapter 25](../.x/spec/25-placement.md#recursive-records),
  [cases](../.x/tests/types/layout/functions.lyr)). Coverage and the
  [descent](recursion.md) of a function that walks such a record are separate checks
  ([TYP.MATCH.542–545](../.x/tests/types/matches/families.lyr)). Unresolved paths, including
  those through a result without a known base case, stay unsupported.
  `let t := new (u32, list t)` has one unnamed field. Its constructor and
  pattern take the whole field ([new_types.lyr](../.x/tests/types/layout/new_types.lyr)).
  Like any `new` of an owner, it opens behind a loan only.
- **Nominal types with an index**: `let token := | (n : nat) -> new u32` declares a type
  `token n` for each `n`. The constructor takes the index first, as in `token 2 (u32 3)`,
  and each of several in order, as in `token 2 5 (u32 3)` behind
  `| (n : nat) (m : nat) -> new u32`. No such value copies. `| (token n) -> n` takes the
  owner and gives its content, as for a type without an index: behind a loan for any
  content, and by value where the content is plain. At run time each index runs in its turn,
  and no value keeps one, so `token 2 (u32 3)` prints as `token 3`. A parameter in parentheses
  writes its sort, also in front of a sum or a record. A constructor with a type parameter
  is unsupported `generic`, and constructor clauses behind `with` are unsupported.
- **Names of the unit in a sort**: `nat`, `type`, `level` and `usage` are sorts only as
  words of the prelude. Behind `let nat := (| zero | succ nat)` the name is that of a
  sum, so `{n : nat}` binds an [index](#families-with-an-index) of it. `| (n : nat) -> …`
  and the signature `nat -> type` are unsupported `binder` there
  ([attack](../../tests/soundness/types/nat_hidden_from_signature.lyr)), and so is each
  of the three behind a parameter with that name.
- **Records, parameterized records & patterns**: fields (`name : type`, `name : type := value`, `name := value`) check initializers once in declaration order (earlier fields in scope, non-moving). The type of a field may name [an earlier number](products.md#a-field-that-gives-a-length). Construct by label or `()`; omitted fields run initializers (joining effects), provided fields suppress them; unknown/duplicate/missing-required/mistyped labels are type errors. Parameterized records (`| a -> (compare : ..., name : string)`) follow sum parameter rules (labels stay distinct from binders; optional record name in patterns rejects mismatched records; fields follow the same resource check as sum payloads; [families.lyr](../.x/tests/types/matches/families.lyr)). [Record patterns](../.x/spec/02-language.md#labels-spread-and-assignment) match all fields in declaration order (owning subject moves non-copyable bindings; behind loans, copyable parts copy and others borrow; unknown/duplicate/positional labels are type errors; unreachable arms, duplicate names, omitted/reordered fields, and non-record/unknown subjects are `unsupported`; [records.lyr](../.x/tests/types/matches/records.lyr)).

## Families with an index

The clause of a sum can state that its type takes an index behind the parameters, and
then each constructor states the index that it makes
([chapter 12](../.x/spec/12-kernel.md#declared-sums)):

```lyren
let num := (
  | zero
  | succ num
)

let vec :=
  | (a : type 0) : (num -> type 0) -> (
    | nil : vec a zero
    | cons {n : num} (a, vec a n) : vec a (succ n)
  )
```

A family without a type parameter has no clause. Its signature states the sort, as the
one of `vec` in chapter 12 does, and each constructor binds the indices that it names:

```lyren
let below : num -> type 0 := (
  | first {n : num} : below (succ n)
  | next  {n : num} (below n) : below (succ n)
)
```

The sort of an index is a sum of the unit without type parameters. An index is a name
that braces bind, as in `{n : num} -> vec u32 (succ n) -> u32`, or a constructor of that
sum around such indices. [index_terms.lyr](index_terms.lyr) reads both, and
[index_links.lyr](index_links.lyr) compares them. Two indices are equal if they have the
same constructors around the same names. A wrong one is a type error, as is a
constructor without a result or one that states another parameter than its own.

A pattern compares the index of its constructor with that of the value:

- If they can be equal, the arm knows what follows. In the arm of `cons` for a
  `vec a n`, `n` is `succ` of a new name. This holds for each type that the arm reads,
  and ends with the arm. A type that still holds the new name there is unsupported
  `generic`.
- If they cannot, the pattern is a type error. [coverage.lyr](coverage.lyr) asks for no
  arm for such a constructor either, also where two parts of a product share an index.
- If nobody can tell, the pattern is unsupported.

A binding with `let` tells nothing about a name, so its pattern must fit as it stands.

An index is there for the types alone. [erased_indices.lyr](../syntax/erased_indices.lyr)
takes it out of the tree that the evaluator and the generator read, so a `vec a n` is a
plain list there. Where a local or a label has the name of the family, or a call gives an
index in braces, the program runs in the evaluator and the generator refuses it.

These forms are unsupported: a signature that takes a type and an index, an index that is
a `nat`, a number or a local, one index for two places of a result, an index as a
value, a parameter in parentheses whose sort is a sum, and a family as the constructor
of a [higher kind](#higher-kinds).

[RUN.PROG.228–229](../.x/tests/evaluation/programs/proofs.lyr),
[500–511](../.x/tests/evaluation/programs/vectors.lyr),
[540–541, 545–548](../.x/tests/evaluation/programs/indexed_payloads.lyr) and
[520–531, 542–544, 549](../.x/tests/evaluation/programs/vector_refusals.lyr) show each rule.

## Copies of a type parameter

```lyren
let twice : a -> (a, a) :=
  | x -> (x, x)
```

Per [chapter 21](../.x/spec/21-resources.md#copying), `twice 3` passes and `twice (box 3)` fails (`rejected copy`). [copied.lyr](copied.lyr) propagates copy requirements:

| Event | Effect |
| --- | --- |
| Body reuses `x` after move | Marks `a` (and each parameter of `x`'s type if the type copies once they do). |
| Use of `twice` (called or not) | Marks the instantiation unknown for `a`. |
| Unknown resolves (now or later) | Resolved type must copy (if enclosing param, propagates mark to it). |
| Use precedes body check (mutual group) | Leaves a link that propagates once marked. |

Propagates through functions, arguments, fields, payloads, partial applications, closures, and [entries](handlers.md) (MEM.OWN.117–126, `copied_*` in [tests/soundness](../../tests/soundness/README.md)). Mutable places, exclusive uses, and `@ 1` inputs never mark; shared loans/texts pass through (`pair s s`), while reusing a parameter+loan type in the body is `unsupported generic`. Once-functions and `string` move; other functions must [prove copyability](pointers.md#reading-a-function) or give `generic`. Parameters of [local functions](#local-functions), `{a : type} -> a -> a` inputs (`generic`), and signature-free self-recursion (`recursion`) get no mark; `cell.get` still requires an inherently copyable type (EFF.STATE.042). Zero runtime cost (monomorphized word copies); interface diffs do not yet expose copy marks.

## Higher kinds

```lyren
let env.core.universe.(type)

let lift : {f : type -> type} -> ((a -> b) -> f a -> f b) -> (a -> b) -> f a -> f b :=
  | map g x -> map g x
```

- **Sorts**: the [binder](#rules-of-declarations-in-the-lyren-checker) `{f : type -> type}` (levels open or `0`); unannotated letters work when forced by context per [chapter 10](../.x/spec/10-elaboration.md#which-names-can-be-omitted) (`(a -> b) -> f a -> f b` works, `f a -> f a` is `unsupported generic`). Bare `f`, applied `a`, or `f a a` are type errors.
- **Inference** ([chapter 42](../.x/spec/42-inference.md#recovering-omitted-constructors)): `f a` against `option u8` -> `f = option, a = u8`; against `result t e` -> `f = result t`. Supported constructors: `option`, `result t`, `cell`, `box`, `vec`, `ptr`, `ptr_mut`, parameterized sums. Non-constructor types (`bool`, nominal, arrow, array) are type errors (no constant functions invented). `ref`, `mut`, `slice`, futures, explicit layouts, and outer param `g b` give `unsupported generic` (write `{f := g}`, except forwarded [polymorphic inputs](#polymorphic-inputs)).
- **Written arguments**: braces immediately after function name in binder order (`keep {f := option} {a := u8} none`, `{u := 0}`). Constructor args accept names, `result t`, outer params (`{f := g}`), or type clauses (`(| x -> option x)`; dropping `x` requires explicit `a`). Wrong kind, unknown name, or duplicate arg -> type error; reordered args, effect names, level > 0, open constructors, or non-function targets -> `unsupported`.
- **Aliases**: `let maybe := option`, `let parsed := result u32`, sums, or other aliases (bare type -> type error, bare value -> unsupported; `cell`/`box` stay value constructors; `ref`/`mut`/`future`/`fin`/`result` and clauses -> `unsupported`). [Applied types](products.md#names-for-a-product) have names too, as `let words := list u32`.
- **Order, regions & body**: expected type and args resolve left-to-right (unresolved or paired open constructors -> `unsupported generic`). Boxes propagate their [region](regions.md) into `f a` (earliest-ending arena wins; arena before `f` resolves or tasks in `f a` -> `unsupported region`). Inside the body `f` is opaque, invariant, unmatchable, and non-copyable.
- **Representation, levels & stages**: param = kind 42 (sort in byte 2), applied param = kind 48, type function = kind 49, open app waits on head unknown so settling reads none. Universes (kind 84) hold `0` or rigid level (instantiating named universes -> `generic`; named levels beside constructors -> `binder`; args stay in `type 0`). [Group filter](README.md#recursive-groups) skips brace binders/args; [evaluator](../interpret/) ignores them; [generator](../generate/) only instantiates type params. Other sorts (`type -> type -> type`, `(type -> type) -> type`) and constructor-parameterized sums/records are unsupported; pass operations in records/[dictionaries](dictionaries.md) ([INF.KIND.034–035](../.x/tests/inference/constructors/functions.lyr)).

## Destructors

Per [chapter 26](../.x/spec/26-destruction.md#declaring-a-destructor), a `drop` beside a module's type is its destructor; violating the contract gives `rejected destructor` at `drop` (checked last so other errors win; [destructors.lyr](destructors.lyr), `destructor_*` in [tests/soundness/ownership](../../tests/soundness/ownership)):

```lyren full
let env.core.(mem.(ref), num.(u32))

let file := new u32

let drop : ref file -> () :=
  | _ -> ()
```

- **Contract & scope**: one input taking a moving type declared by the module (`new`, record, sum, or alias; each type arg a distinct parameter), returning `()`, with no `fail`, `async`, or `diverge` (every overload clause checked). Its row holds `log`, `alloc`, `state` (of any region), `sync` and `observes` at most, unless [the filter plans](owned_paths.md) each call: a destructor that joins text catches `oom` inside. The place where the owner ends charges the row. For what a function or a future captured, only `log` with or without `alloc` is known there ([cleanup_effects.lyr](cleanup_effects.lyr)), so another row is `unsupported effects`. Applies in modules declaring a type and for foreign types anywhere; ordinary functions in typeless modules (MEM.OWN.092), locals, and renamed imports (`env.files.(drop := close)`). Two-input `drop n xs` ([list.lyr](../std/list.lyr)) stays ordinary ([#3114](https://github.com/lyren-lang/lyren/issues/3114)).
- **Local, input & counted owners**: [owned_locals.lyr](owned_locals.lyr) inserts cleanup at `let` end for direct `new`/record constructors with written-receiver `drop` (immediate move transfers; discard drops at once; explicit `drop f` ends early; immediate `let _ := with defer (drop f)` keeps scope-end cleanup). [owned_inputs.lyr](owned_inputs.lyr) transfers cleanup to direct single-clause typed unary module functions (loans stay with caller; earlier failure closes owner and re-raises). Direct constructors in `rc.new`/`arc.new` transfer to the [counted block](sharing.md#payload-destruction).
- **Order, effects & limits**: shares [defer scopes](results.md) in [reverse acquisition order](../../tests/cli/exits/cleanup.lyr) on return, handled failure, and cancellation before remaining fields (omitting implicit cleanup's effect fails at scope end). [Patterns, returns, branches, field moves, collections](owned_paths.md) require checked cleanup; hidden owners, constructor values, aliases, sums, and generic destructors stay unsupported.

## Local functions

A local function's signature (or untyped-header clause inputs) introduces its own type/effect parameters while capturing surrounding locals ([local_types.lyr](local_types.lyr), `local_*` in [tests/soundness/types](../../tests/soundness/types)):

```lyren full
let env.core.(bool.(bool), num.(u32))

let ask : u32 -> u32 / ask

let main : () -> (u32, bool) :=
  | () ->
    let base := 5
    let give : (() -> a / (ask, e)) -> a / e :=
      | (ask n k) -> k (n + base)
      | x         -> x
    let sum := with give
      ask 1 + ask 2
    let less := with give
      ask 1 < sum
    (sum, less)
```

- **Own vs outer letters**: unbound letters generalize per use (preserving body constraints like `| x -> (x, x)`); outer letters stay fixed. Written result parameters record their index in word 3 so uses may choose exclusive loans ([call_results.lyr](../.x/tests/ownership/places/call_results.lyr); not for inferred locals or polymorphic inputs).
- **Value restriction & scope**: only syntactic clause values generalize (calls, partials, cells, boxes, blocks, aliases like `let g := same;` stay monomorphic or give `unsupported generic`; assigning to a polymorphic local is an ownership error). Untyped headers like `let run := | (f : u32 -> u32 / e) (n : u32) -> f n;` generalize and codegen (INF.NAME.048). Surrounding bindings cannot depend on local letters (`cell.set c x` -> type error or `generic`); outer effects must be named.
- **Regions, once & limits**: may name an outer region (own region beside own letter -> `unsupported region`; capturing a local arena -> `unsupported region`). Consuming outer owners (once-functions) cannot generalize (`generic`). Brace binders (`unsupported type`) and constructor letters (`unsupported generic`) are unsupported on locals.

## Polymorphic inputs

```lyren
let env.core.bool.(bool, true)
let env.core.num.(u32)
let env.core.universe.(type)

let poly := {a : type} -> a -> a

let use : poly -> (u32, bool) :=
  | f -> (f (u32 7), f true)

let main :=
  | () -> use (| x -> x)
```

- **Placement & uses**: brace binders before a function type form a polymorphic type allowed in inputs, input products, or aliases (elsewhere -> `unsupported type` or `generic` via alias). Every parameter must appear in the function type; outer signature letters stay fixed. Each use instantiates afresh (`let g := f` is one use).
- **Arguments & inference**: arguments must be polymorphic (clause value, generic declaration, or polymorphic input; monomorphic functions or escaping rigid params into results/failures/cells are type errors; [chapter 10](../.x/spec/10-elaboration.md#check-a-known-domain)). Untyped inputs infer polymorphic types from all whole-argument calls to unit declarations (conflicting demands -> type error; otherwise checks [incompatible calls](awaited.md) before `unsupported binder`). Clause values omit the input type (`ref a` requires a declared function).
- **Constructors & order**: rigid `a` determines `g` in `g a` ([chapter 42](../.x/spec/42-inference.md#recovering-omitted-constructors), incl. `result`'s value side and open parts refined across arms like `none -> err "gone"` / `some x -> ok x`). When a clause value leaves `f` open in `{a : type} -> f a -> g a`, later args or pipeline inputs check first (unless locals appear on both sides); mismatches give `unsupported generic`. Forwarding a polymorphic input preserves its binders (including `{f : type -> type}`).
- **Loans & levels**: a use may give a loan for a parameter, bare or inside another type. The clause works for every type, so a result of the same parameter keeps the region of each loan that came in for it ([INF.RANK.063–066](../.x/tests/inference/rank/lent.lyr), [written](../../tests/soundness/ownership/polymorphic_option_written.lyr), [raised](../../tests/soundness/effects/polymorphic_option_raised.lyr)). A callback that may write such a loan to a place is `unsupported region` ([polymorphic_stored](../../tests/soundness/ownership/polymorphic_stored.lyr)). Higher-rank types (and records/sums holding them) live above `type 0`: passing one to `{b : type 0}` rejects `type` with reason `high` ([universes.lyr](universes.lyr)); `{a : type}` specializes to `0` if used where `type 0` is needed; `option t` takes any `t`.
- **Representation, stages & limits**: kind 57 holds function type + newest param; escape scan charges 1 step per 1,024 records. [Evaluator](../interpret/) and [generator](../generate/) run the [identity callback](../../tests/soundness/ownership/polymorphic_option_written_twin.lyr) on `bool` and `ref`; evaluator still gives `unsupported 3` for a slice in `option`. Unsupported: level/effect params, > 16 params, shadowed signature names, named regions, and `type` vs `type 0` polymorphic-input mismatches.
