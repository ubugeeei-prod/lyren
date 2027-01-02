# Proofs as inputs in the Lyren checker

A function may ask whoever calls it for a proof, as [chapter
10](../.x/spec/10-elaboration.md#inferred-erasure-and-explicit-zero) writes it:

```lyren full
let env.core.(
  array.(array),
  mem.(ref),
  num.(nat, u32),
)

let at :=
  | {n @ 0 : nat} (xs : ref (array u32 n)) (i : u32) {h @ 0 : i < n} : u32 -> xs[i]
```

The body relies on `i < n`, so it reads the element without a check, for every length.
A call gives no word for `h`. It has to show the proposition, and no caller needs a
guard where the numbers say it already.

| Call | Verdict |
| --- | --- |
| `at xs 3` for `xs : array u32 4` | Accepted: `3 < 4`. |
| `at xs i` in the arm `i when i < 4` | Accepted: the guard says it. |
| `at xs i` in a function with `{k @ 0 : i < n}` | Accepted: the caller asks for it itself. |
| `at xs 4` | `rejected evidence` at the call. |

[proofs.lyr](../syntax/proofs.lyr) says what a proof is in the tree, and
[erased_proofs.lyr](../syntax/erased_proofs.lyr) takes it out for the evaluator and the
generator. [claims.lyr](claims.lyr) is the checker's part. The settling filter asks the
[prover](../prove/README.md), see [evidence.lyr](evidence.lyr).

## What a proposition says

`<`, `≤`, `>`, `≥` and `=` between numbers, and `∧`, `∨` and `¬` between such ones. A
number is a numeral, the name of an input, of an index or of a declared constant, or a
sum or product of these. `=` binds before `∨`, so `a = b ∨ a < 9` joins two propositions.

The length of an input is a number too: `slice.len xs`, `vec.len xs` and `str.len s`,
where the name is that of a whole input:

```lyren
let env.core.array.(slice)
let env.core.num.(u32)

let last :=
  | (xs : slice u32) (i : u32) {h @ 0 : i < slice.len xs} : u32 -> xs[i]
```

A text literal on one line tells its own length, so `name "abc"` may call a function that
asks for `0 < str.len s`. A multiline literal does not yet.

For a [template](../.x/spec/14-data.md#templates), a single clause can take a
signature such as `(t : template u32 1) -> {p @ 0 : str.len t.last = 1} -> u32`.
The clause must use the same name for the template. The checker counts UTF-8
bytes after decoding escapes in `t.last` or `t.pieces[0].text`, with a literal
index for a piece. With no holes, `t.last` holds the entire literal.
The checker never runs a hole to prove a length. Each fixed text has its own
length, shared by the hypothesis, reads in the body and forwarding calls.
See the [template cases](../.x/tests/syntax/literals/templates.lyr)
and the [unsupported computed index](../../tests/compiler/judgments/cases/template_index.lyr).

It is the length where the call starts. Behind a push or a pop of a `mut` vec in the body,
`h` still speaks of the old one, and so does a proof that a call names. A call shows the
statement by a guard, by the bounds of a part such as `xs[0..5]` or by a proof of its own
([cases](../.x/tests/evaluation/programs/length_claims.lyr)).

`x = y` may also name two inputs of one floating type. It says that they are one value
with the same bits, by [chapter 15](../.x/spec/15-numeric.md#floating-semantics), so
`refl` shows `x = x` for a NaN too, where the comparison `x ≤ x` is false. No order of
floating numbers is a proposition here, and a guard on them says nothing to the prover,
since `x ≤ y ∧ y ≤ x` holds for the two zeros, which differ.
[same_nan.lyr](../../tests/elaboration/rules/types/same_nan.lyr) shows it.

A path between Booleans can use the result of a closed `ieee.equal` or
`bits.equal` on strict `f32` or `f64`. For example,
`let no : ieee.equal f64.nan f64.nan = false := refl` checks. Both operands
must have one format. [The checker](float_relations.lyr) follows up to eight
checked value declarations for a Boolean or an operand. It rounds numerals
as [patterns](float_patterns.lyr) do and keeps the sign of zero for
`bits.equal`. A parameter, a fast format or a computed payload leaves this
reduction open. A proof that the two zeros compare equal gives no path
between the floats. See [PRF.REL.004–007 and 040–049](../.x/tests/evidence/relations/laws.lyr).

`t = u` between two function types says that they are one type, as
[chapter 28](../.x/spec/28-computation.md#rows) compares them. The order of a row and a
repeated entry say nothing, and a wider row makes another type:

```lyren
let env.core.effect.(log)
let env.core.num.(u32)

let run :=
  | (f : u32 -> u32 / log)
    {h @ 0 : (u32 -> u32 / (log, log)) = (u32 -> u32 / log)} -> f 7
```

Both types have to be closed: no parameter for a type or a usage, letter of a row, region,
loan or index.
So [the checker](function_claims.lyr) compares them where the proposition stands, and
every call gets the same answer from the prover:

- Two types that conversion takes for one have a proof, `refl` or none at all.
  [EFF.KERNEL.007, 008 and 019 to 021](../.x/tests/effects/kernel/conversion.lyr) show
  both.
- About two others nobody knows anything, so neither `t = u` nor `¬(t = u)` has a proof.
  Conversion refutes no equation. The kernel has [a path](../../tests/soundness/kernel/curried_type_by_refl_twin.lyr)
  from `(u32, u32) -> u32` to `u32 -> u32 -> u32`, for one.
- In the body of a function that asks for such an equation the prover answers nothing. A
  call that owes a proof is `unsupported expression` there.

The numbers are exact, as those of an index are. `i + 1` is one more than `i` also for
the greatest `u32`, so `{h @ 0 : i < i + 1}` holds at every call. The body computes with
machine numbers all the same, and its own `i + 1` may wrap.

## What a call gives

Nothing, or a proof by the name of the input, behind the arguments:

- `f 3 {h := refl}`. `refl` shows what both sides count to.
- `f i {h := k}` for an input `k` of the caller that is a proof. The name may differ, and
  `k` may say more than `h` asks for.
- `f i {h := k}` where `k` is a [witness](#decisions) that an arm around the call names.
- `f 3 {h := positive 2}` for a [lemma](#lemmas) `positive`.

The proof may also stand in front of the arguments or between them, as in
`f {h := refl} 3` ([RUN.PROG.148 and 150](../.x/tests/evaluation/programs/owner_proofs.lyr)).
[leading_proofs.lyr](leading_proofs.lyr) moves it behind the last one before the check, if
the only clause of `f` asks for a proof with this name. Other braces in front of the
arguments give a type or an index and stay.

What is written stands for itself. A guard around the call does not help `refl`, and a
proof that does not show the proposition is `rejected type` at its place. Without one the
prover uses everything that holds at the call, see
[facts](../prove/README.md#steps). It then says one of three things:

| The prover finds | Verdict |
| --- | --- |
| a proof | accepted |
| values for which all that holds is true and the proposition is not | `rejected evidence` at the call, or `rejected type` at a written proof |
| neither | `unsupported expression` there |

So `f (g 1)` with `{h @ 0 : i < 4}` is unsupported: the prover knows no more of `g 1`
than its type, but the program may. Give the value a guard, as in
`match g 1 with | i when i < 4 -> f i | _ -> 0`.

## Lemmas

A function whose result is a proposition proves it for every input, by
[chapter 9](../.x/spec/09-types.md#propositions-and-equality):

```lyren
let env.core.array.(array)
let env.core.mem.(ref)
let env.core.num.(nat, u32)
let env.core.proof.(refl)

let positive :=
  | (n : nat) : 0 < n + 1 -> refl

let first :=
  | {n @ 0 : nat} (xs : ref (array u32 n)) {h @ 0 : 0 < n} : u32 -> xs[0]

let head :=
  | {k : nat} (xs : ref (array u32 (k + 1))) : u32 -> first xs {h := positive k}
```

- It has one clause, which writes the type of each input. Each input is a number or a
  proof, as in `| (n : nat) {h @ 0 : 0 < n} : n < n + n -> h`. The body is what a call
  may write for a proof. The prover checks it once, where it is declared, and a body that
  does not show the claim is `rejected type`.
- A lemma stands in a proof alone. The evaluator and the generator take the proof out, so
  the call costs nothing. As any other value it is unsupported `expression`.
- An argument is a number as in a proposition: a numeral, a name, or a sum or a product of
  these. It is exact, so `positive n` speaks of `n + 1` and not of a machine sum that
  wrapped. Any local number may be named, also one that is no input.
- An input of a type with a width holds a promise about that width alone. It takes a
  numeral that fits, or a name of the same type. A `nat` takes no name with a sign.
- A lemma that asks for a proof gets it as any function does, with `rejected evidence` at
  the call if the program does not show it.
- A lemma that leads back to itself is unsupported `recursion`, since nothing here shows
  that such an induction ends.

[RUN.PROG.226–227](../.x/tests/evaluation/programs/proofs.lyr) and
[440–453](../.x/tests/evaluation/programs/lemmas.lyr) show each rule.

## Relation laws

The [laws of chapter 10](../.x/spec/10-elaboration.md#partial-and-full-equality)
apply to an explicit input `r : A -> A -> prop 0` with one integer or Boolean
carrier. [relations.lyr](relations.lyr) looks up local names and declarations
before using the prelude. It checks `partial_eq r` as the product of `symmetric r`
and `transitive r`, and `full_eq r` as the product of `partial_eq r` and
`reflexive r`. Taking these products apart preserves the relation of each law.

The three component laws are opaque here. The checker can pass their witnesses
through a product. They are quantified functions, so applying one as in `h x`, or
writing a clause for one, is `unsupported` and no type error. An instance
`r x y` requires stable natural indices and keeps their order. A call puts its
argument into these [indices](indices.md) as it does in `fin u`, and two instances
agree if the relation is the same and the indices are equal. Neither an
instance nor a law supplies a path for [a cast](#moving-a-value-along-a-proof).
The numeric prover still requires numeric arguments. It checks a written proof
before reporting that limit, so [PRF.REL.010](../.x/tests/evidence/relations/laws.lyr)
fails at the witness. See the [controls](../.x/tests/evidence/relations/witnesses.lyr)
and what [calls](../.x/tests/evidence/relations/calls.lyr) do with an instance.

An explicit `(a : type 0)` introduces a rigid type for the inputs that follow.
Equality at that type has no decision procedure. An independent guard on
`nat`, a machine integer or `bool` keeps its usual decision procedure.

No argument replaces such a type or relation yet. A call gives `unsupported generic`
if what stands behind the input names it, as in `id b x` for
`let id := | (a : type 0) (x : a) : a -> x`. The same holds where such a function
stands for one that binds another name or none, and where a clause of an overload set or
a stage such as `h |> f a` takes the argument. Without this rule
`[pick a, pick b]` would mix two types, see the
[attacks](../../tests/soundness/types/explicit_type_mixed.lyr). Replacing the name needs
a check that no unknown from outside of the function holds it. Only the input itself
can stand in a type: a local that is `a` or `b` has the same universe and may be either.

## Decisions

`decide p` runs the decision of `p` and gives `yes h` with a proof `h` of `p` or `no k`
with a proof `k` of `¬p`, by
[chapter 10](../.x/spec/10-elaboration.md#decidable-guards-and-relation-laws):

```lyren
let env.core.num.(u32)
let env.core.proof.(decide, no, yes)

let known :=
  | (n : u32) {h @ 0 : n = 3} : u32 -> n

let ask : u32 -> u32 :=
  | i -> match decide (i = 3) with
    | yes h -> known i {h := h}
    | no _  -> 0
```

- `p` is what `decide_bool` takes, see [Equality](rules.md), but no order without an
  equality. Its sums wrap as those of a guard do, so `h` proves nothing about an exact
  sum that the program did not compute.
- An arm knows what was decided, also with `_` in the place of the proof.
- `h` and `k` are proofs, so a use of one as a value is `rejected usage`.
- A witness may be a name in parentheses. An [annotation on the name](../../tests/soundness/numbers/witness_ascribed.lyr)
  is `unsupported pattern` until the checker can compare it with the proposition.
- `decide` takes no proof inputs. An [extra proof](../../tests/soundness/numbers/decision_extra_proof.lyr)
  is `unsupported expression` at its opening brace, as for `decide_bool`.
- The match has to stand right at the decision. One that a `let` names, a function returns
  or a product holds is unsupported `expression`, and so are `yes` and `no` as values. No
  type says yet of which values such a decision speaks.
- When the program runs only the choice is left, as with `decide_bool`.

`yes` and `no` have this meaning only before a payload. Alone each is a name like any
other, and a declaration of the unit hides all three words.
[RUN.PROG.221](../.x/tests/evaluation/programs/proofs.lyr) and
[460–473](../.x/tests/evaluation/programs/decisions.lyr) show each rule.

## Proofs in a signature

A signature may ask for the proof. Its only clause then names it with `{h := h}`:

```lyren
let env.core.num.(nat, u32)

let same : {n m @ 0 : nat} -> {h @ 0 : n = m} -> u32 -> u32 :=
  | {h := h} x -> x
```

[signature_proofs.lyr](signature_proofs.lyr) moves the proposition into the clause before
the check, so a call owes this proof as it does any other. Both names have to be the same.
An input in front of the proof keeps the name that the signature gives it, as in
`(i : u32) -> {h @ 0 : i < 4} -> u32` with `| i {h := h} -> i`, or is `_`. Anything else
is unsupported. By [chapter 4](../.x/spec/04-typed-clauses.md#usage-annotations) the
`@ 0` in `{n m @ 0 : nat}` belongs to `m` alone.

## Moving a value along a proof

`cast h t` gives `t` another index by [chapter 27](../.x/spec/27-transport.md#reindexing-a-value):

```lyren
let env.core.num.(nat, u32)
let env.core.proof.(cast)

let token :=
  | (n : nat) -> new u32

let move :
  {n m @ 0 : nat} -> {h @ 0 : n = m} -> (token n, token n) -> (token m, token n) :=
  | {h := h} t -> cast h t
```

[casts.lyr](casts.lyr) compares the type of `t` with the expected one. Where they differ,
the left side of `h` has to stand in the first and the right side in the second. An equal
part stays as it is, so the result above moves one token of the two.

| Call | Verdict |
| --- | --- |
| `h : n = m`, from `token n` to `token m` | Accepted |
| `h : m = n` or `h : n = k`, from `token n` to `token m` | `rejected type` at the call. No proof is read backwards |
| From `(token n, token n)` to `(token m, u32)`, from `array u8 n` to `array u32 m`, or from `result (token n) u32` to `(token m \| u32)` | `rejected type` at the call |
| `let u := cast h t;` without a type for `u` | `rejected ambiguous` at the call. No later use tells the family |
| `h : u32 = u32` or another equation of types | `rejected type` at the call, since such a path can compute |

The walk goes through arrays, `fin`, products, options, results, boxes, vecs and declared
families. `h` is a proof input of the function or an input of type `path n m`. These give
unsupported `expression`:

- a family in braces, as in `cast {p := token} h t`, and `refl`, a lemma or a witness in
  the place of `h`,
- a value that holds a loan, or a type letter that could stand for one, a linear value,
  and a function or a refinement whose index changes,
- a difference inside of a sum or a product, as from `array u8 (n + 1)` to
  `array u8 (m + 1)`,
- a `t` or an expected type that is not known yet.

When the program runs, `cast h t` is `t`. [erased_casts.lyr](../syntax/erased_casts.lyr)
opens the calls for the evaluator, the generator and Coda. It has no scopes, so a unit that
also uses the name `cast` for something else is unsupported there.

An equation of types, as in `(h @ 0 : u32 = u32)`, is the type of an input and nothing
more. No argument proves it yet.

[TYP.PROOF.039–066](../.x/tests/types/proofs/casts.lyr) show each rule.

## Not supported yet

- Apart from the trailing equality on a template and the [signatures](#proofs-in-a-signature)
  above, a proof as an input of a function with several clauses or with a signature, of a
  clause value or of a constant gives `binder` at the braces, or `type` in a signature.
- `{h @ 1 : p}`, `-` in a proposition, and other projections of part of an input, as
  `slice.len p.xs`, or of a capacity: `binder` at the place. So is `t = u` for open function types, and for two types of which
  none is written as a function type, as `u32 = u32`.
- A function that asks for a proof anywhere but at the head of a call with all its
  arguments, as in `map f xs`: `expression` at its name or at the call. Its type does not
  say what it asks for, so nothing would check the proof later.
- A proof other than those of the [list](#what-a-call-gives): `expression` at the proof.
- A lemma with a signature, as `let positive : (n : nat) -> 0 < n + 1`, `type` at the
  proposition, or with an index in braces, `binder` there.
- A proof in front of the arguments where the call gives no other argument, as in
  `3 |> f {h := refl}`, or where `f` is an input or a local: `expression` at the call.
