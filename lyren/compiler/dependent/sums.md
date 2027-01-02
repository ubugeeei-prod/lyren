# Declared sums

A top-level declaration can introduce a sum with named alternatives and use
it in its own payloads. It can take parameters, and its alternatives can
choose indices. `elim` proves and computes by induction over it.
[Chapter 12](../../.x/spec/12-kernel.md#declared-sums) gives the contract
that [sums.lyr](sums.lyr) and the [kernel](kernel_sums.lyr) implement.
[Clauses with patterns](matches.md) are a shorter way to write most inductions.

```lyren
let env.core.proof.(elim, refl)
let env.core.universe.(type)

let num : type 0 := (
  | zero
  | succ num
)

let plus : num -> num -> num :=
  | m n -> elim (| (x : num) -> num) n (| (x r : num) -> succ r) m

let succ_equal : ∀ (x y : num) -> x = y -> succ x = succ y :=
  | x y h ->
    elim (| (z : num) (q : x = z) -> succ x = succ z) refl h

let plus_zero : ∀ (m : num) -> plus m zero = m :=
  | m ->
    elim (
      | (x : num) -> plus x zero = x
    ) refl (| (x : num) (r : plus x zero = x) -> succ_equal (plus x zero) x r) m
```

`plus zero n` is `n` by computation. `plus m zero = m` needs the induction,
since `m` is no constructor. Its first method proves the equation at `zero`
and its second one takes it from `x` to `succ x`.

- **Declaration.** The universe must be written (E35). An alternative has a
  name and at most one payload, an atom such as `num` or `(tree, tree)`. Every
  name is a top-level name, so no other declaration can have it (E33). A sum
  at any other place is a syntax error (E31).
- **Payload.** It lives in the universe of the sum or a smaller one (E38).
  The sum can be the whole payload, a component of a pair, the result of a
  [function](#functions-into-a-sum) or a parameter of [an older sum](#nested-types).
  Any other use, as in `tree -> nat`, is rejected (E58).
- **Opaque definitions.** A payload and an index can name an
  [opaque definition](README.md#opaque-definitions) at any place, since one that is
  older than the sum cannot mention it. The sum as an input of an opaque function, as
  in `into tree`, is rejected (E58). See the
  [cases](../../.x/tests/evidence/sums/opaque.lyr).
- **Induction.** The motive decides what `elim` is. One that gives a type for
  an element of a declared sum starts an induction over that sum. One that
  takes a path as well is [path induction](paths.md). Then follow one method
  per constructor, in the order of the declaration, and the element.
- **Method.** Without a payload it is a value of `p c`. Otherwise it takes the
  payload and then one hypothesis for each component of the type itself, from
  left to right. A wrong method is a type mismatch (E37). If an input has a wrong type, the
  error points at that type, as in
  [PRF.SUM.167](../../.x/tests/evidence/sums/functions.lyr).
- **Computation.** At a constructor an induction becomes its method. The
  kernel reduces it by the same rule when it replays a call.
- **Large elimination.** A motive can give a universe, as in
  `| (x : num) -> type 0`. So `succ m = zero` leads to `true = false`, see
  [PRF.SUM.013](../../.x/tests/evidence/sums/induction.lyr).
- **Usage.** An induction may run a method any number of times, so neither a
  method nor the element can be an `@ 1` input (E49).
- **Code.** The [specializer](specialize.md) takes no declared sum as input or
  result of `main` (E46). Every other one disappears, since its inductions run
  at compile time.

### Sharing a closed method

Substitution can reuse a motive such as `| (k : num) -> num` and a step
such as `| (k r : num) -> succ r` in the [bounds example](../examples/dependent/bounds.lyr).
The [sum rules](kernel_sums.lyr) follow at most four lambdas or constructor
applications. Every domain in this test must be a declared sum, every
binder unrestricted and the only variable the innermost key. A reference
to an outer `y` in `succ y` needs ordinary substitution, even if its name
matches a binder. The rest of the methods still receive their substitutions.

When the target becomes a variable and the new rule has no hypotheses,
the result is the waiting induction itself. The temporary rule with no
hypotheses and the waiting induction can each reuse a live record with
the same three fields. A constructor still selects its method.
[Suite 35](../../../tests/compiler/evidence/rows.lyr) checks both cases
and a method with a captured variable.

## Booleans

The built-in two-point type follows [boolean
induction](../../.x/spec/12-kernel.md#declared-sums). The methods have no
payloads. For example `elim (| (b : bool) -> nat) 0 1` computes the [code
of a bit](../../std/proof/set.lyr). A neutral result (79) carries the
motive, a pair of methods (53) and the input. Substitution reduces it
only when the input is known. The kernel checks both branches again.

## Parameters and indices

```lyren
let env.core.num.(succ, u32)
let env.core.proof.(elim)
let env.core.universe.(type)

let vec :=
  | (a : type 0) : (num -> type 0) -> (
    | nil : vec a zero
    | cons {n : num} (a, vec a n) : vec a (succ n)
  )

let append :=
  | (a : type 0) (m : num) (ys : vec a m) ->
    elim (| (n : num) (x : vec a n) -> vec a (plus n m)) ys (
      | {n : num} (x : (a, vec a n)) (r : vec a (plus n m)) -> cons (x.0, r)
    )

let one : vec u32 (succ zero) := cons (1, nil)

let two : vec u32 (succ (succ zero)) := append u32 (succ zero) one one
```

- **Parameters.** The inputs of the clause before the alternatives, here `a`.
  The whole declaration has the sum at these alone, so `vec (a, a) n` in a
  payload is rejected (E58) and `vec u32 zero` as a result too (E38). In
  `| (a : type u) : type u -> (| none | some a)` the level `u` is one as well.
  The type can also stand behind the name, as in
  `let option : type 0 -> type 0 := | a -> (| none | some a)`. The alternatives
  use the names of the clause.
- **Indices.** The inputs of the function type before the universe, here the
  number. Each alternative states its own after a colon, and without a
  statement it builds the sum at the parameters alone. An index cannot
  mention the sum (E58) nor live above its universe (E38).
- **Constructors.** They take the parameters as implicit inputs, then those
  that the alternative binds in braces, then the payload. The type expected
  of the whole call [fixes them](implicits.md), or else the type
  of the payload. If neither does, write `nil {a := u32}`.
- **Induction.** The motive takes the indices before the element. The
  parameters are those of the motive's domain. A method takes the inputs of
  its constructor with their braces, and each hypothesis is about a component
  at the index of that component. The element gives its own indices, which
  `elim` takes as implicit inputs.
- **Hypotheses.** The declaration of a constructor decides which components
  are of the sum. The payload of `some` at `option (option nat)` is an option,
  but its declaration says `a`, so the method takes no hypothesis for it.
  After the uniform parameters, a constructor with no further inputs
  selects its method directly. For a single input declared as a type
  variable, apply the method to that input directly. Neither case needs
  the instantiated constructor type during reduction. The [editor
  regression](../../../tests/compiler/lsp/main.lyr) exercises both methods
  with 24 parameters and checks the final equality in the same arena.

## Functions into a sum

A payload can hold a function whose result is the sum. The elements of `ord`
below are ordinal numbers, and `limit` takes the limit of a sequence:

```lyren
let env.core.proof.(elim)
let env.core.universe.(type)

let ord : type 0 := (
  | base
  | next  ord
  | limit (num -> ord)
)

let same :=
  | (x : ord) -> ord

let add_next :=
  | (x r : ord) -> next r

let add_limit :=
  | (f r : num -> ord) -> limit r

let add :=
  | (x : ord) -> elim same x add_next add_limit
```

- **Hypothesis.** For a component `f : e -> t` of the payload the method takes
  `∀ (x : e) -> p (f x)`, a proof for every result. Here the motive gives
  `ord`, so `add_limit` takes `r : num -> ord`.
- **Computation.** `add x (limit f)` is `limit (| (n : num) -> add x (f n))`,
  see [PRF.SUM.044](../../.x/tests/evidence/sums/functions.lyr).
- **Places.** Functions and pairs nest, and a function can have several and
  dependent inputs, as in `∀ (y : a) -> r y x -> acc a r y`. PRF.SUM.045 is
  the recursion over a well-founded relation that this gives. The sum cannot
  occur in an input at any depth, so `(ord -> nat) -> ord` is rejected (E58).

## Groups

Sums that need each other belong together. The checker finds them by their
names, so nothing marks a group, and `forest` below can follow `tree`:

```lyren
let env.core.bool.(bool, false, true)
let env.core.num.(nat)
let env.core.proof.(elim, refl)
let env.core.universe.(type)

let tree :=
  | (a : type 0) : type 0 -> (
    | node (a, forest a)
  )

let forest :=
  | (a : type 0) : type 0 -> (
    | empty
    | grow (tree a, forest a)
  )

let of_tree :=
  | (x : tree nat) -> nat

let of_forest :=
  | (x : forest nat) -> bool

let first_and_empty := elim (of_tree, of_forest) (
  | (x : (nat, forest nat)) (r : bool) -> x.0
) true (| (x : (tree nat, forest nat)) (r : nat) (s : bool) -> false)

let five : first_and_empty.0 (node (5, empty)) = 5 := refl
```

- **Names.** Two sums belong to one group if each needs the other, itself or
  through others. They can stand anywhere in the unit, as [every
  declaration](README.md#checking-rules) can. A group has at most 64 sums (E39).
- **Declaration.** All sums of a group have the same number of parameters and
  occur at the same ones (E58). A payload can hold each of them where it could
  hold its own sum. The type of a family cannot mention the group (E32).
- **Induction.** `elim (p, q)` takes one motive for each sum that it is about,
  in any order, and gives the pair of the two functions. Then follow the
  methods of these sums in the order of the declarations. A method takes a
  hypothesis for each component of a sum with a motive. With `elim p` alone
  the other sums count as any other payload. Two motives for one sum, or one
  for a sum of another group, are no argument of `elim` (E37).

## Nested types

A payload can have the sum in the parameters of an older one. The children of a tree
are a list of trees here:

```lyren
let env.core.num.(nat)
let env.core.proof.(elim, refl)
let env.core.universe.(type)

let list :=
  | (a : type u) : type u -> (
    | nil
    | cons (a, list a)
  )

let tree :=
  | (a : type u) : type u -> (
    | leaf a
    | node (list (tree a))
  )

let of_tree :=
  | (t : tree nat) -> nat

let of_trees :=
  | (ts : list (tree nat)) -> nat

let total := elim (of_tree, of_trees) (| (x : nat) -> x) (
  | (ts : list (tree nat)) (n : nat) -> n
) 0 (| (x : (tree nat, list (tree nat))) (m n : nat) -> m + n)

let last : list (tree nat) := cons (leaf 2, nil)

let five : total.0 (node (cons (leaf 3, last))) = 5 := refl
```

- **Places.** The older sum shows by its constructors where its parameter stands, so
  `code bad` is rejected (E58) for a `code a` with a payload `a -> nat`. The same holds
  for the variable f in `f (fix f)`, which has no constructors. Nested types can stand
  in each other, as in `list (option tree)`, in pairs and in the result of a function.
- **Refused (E58).** The sum in an index or at other parameters, a nested type that
  mentions a constructor of the sum or an input of its own constructor, and a nested
  input that a later input mentions. A group has at most 64 nested types (E39).
- **[Paths](paths.md).** An end can apply an earlier point to inputs, projections,
  pairs or [earlier points](../../.x/tests/evidence/sums/composed_ends.lyr).
- **Older groups.** A `grove` with a `tree grove` can use a motive for the list inside
  the tree. The elaborator follows each stand-in back to its written type. If the
  same list occurs directly too, both use the methods of its first occurrence.
  See [PRF.SUM.075–082](../../.x/tests/evidence/sums/layers.lyr) and
  [paths in a copy](../../.x/tests/evidence/sums/copied_ends.lyr).
- **Induction.** In each family, put the remaining families last or just before
  its first path that builds a nested point. At [`node nil`](../../.x/tests/evidence/sums/fresh_ends.lyr)
  use the result for `nil`. With `elim p` alone, `node` gets no list hypothesis.
- **Computation.** An induction over closed values computes to its methods. For a
  variable `ts` the equations at `node ts` and `cons (t, ts)` hold by `refl` if the
  motives give the same type for each element, as above. Else `refl` fails (E38), since
  the value comes back along a path.
- **Taking apart.** `kids (node ts)` is `ts` by `refl` for a closed list alone.
  [PRF.SUM.058](../../.x/tests/evidence/sums/nested.lyr) has the induction that shows
  it for each list, and PRF.SUM.063 is the refusal without it.

[nested.lyr](nested.lyr) adds a sum for each nested type, here a list of trees with
its own `nil` and `cons`. [nested_maps.lyr](nested_maps.lyr) maps between the two
lists and proves both inverse laws. A [square](#set-quotients) connects any two
proofs of the law at a point. [nested_squares.lyr](nested_squares.lyr) uses the
square to match all four edges, then path induction to recover the two given paths
from their points. See [the methods](../../.x/tests/evidence/sums/copied_squares.lyr).
`node` maps the list in and [induction](nested_inductions.lyr) uses the laws on
the way back. The kernel checks all these terms. Printed types use the source's
names and ` ...` for the parameters of a new sum.

[trees.lyr](../../../tests/dependent/theorems/trees.lyr) imports its list
and proves composition of maps between trees at three independent levels.
An earlier proof at level zero took 146,000 of the 191,557
[records](README.md#diagnostics-and-tests) of a unit. The same proof over
a tree and a forest written as [a group](#groups) took 69,000.

## Sums with paths

An alternative can end in a path between two elements of its sum. The circle has a
point and a path from it to itself, and `elim` takes a value for each:

```lyren
let env.core.proof.(elim)
let env.core.universe.(type)

let circle : type 0 := (
  | base
  | loop : base = base
)

let reverse : circle -> circle := elim (
  | (x : circle) -> circle
) base (| i -> loop (¬i))

let truncated :=
  | (a : type 0) : type 0 -> (
    | point  a
    | squash {x y : truncated a} : x = y
  )

let into :
  ∀ {a b : type 0} -> (a -> b) -> (∀ (x y : b) -> x = y) -> (truncated a -> b) :=
  | f h -> elim (| (x : truncated a) -> b) f (| (r s : b) -> h r s)
```

- **Declaration.** The ends are elements of the sum, made of inputs and of the
  constructors before. Another type is an error (E38), and so is an induction over the
  sum in an end (E58) or a later constructor (E32). An end that is a constructor takes
  the parameters of the declaration.
- **Method.** It is a path over the motive. Its ends are the methods of the constructors
  at the ends, applied to the hypotheses. So `into` needs only that all elements of b
  are equal.
- **Computation.** `reverse (loop i)` is `loop (¬i)` by conversion. A path that runs
  around twice is a [box](paths.md#composition), and `reverse` takes it to a box again.
  [Every point of the circle has a loop](../examples/dependent/circle.lyr), which an
  induction with a motive about the point gives.
- **Set quotient.** An unindexed sum T can have a square
  `flat {x y : T} {c d : x = y} : c = d`. Its method takes the results
  at x and y and paths of results along c and d. For a map into a set,
  the proof that parallel paths in the target are equal supplies this
  method. See the [example](../examples/dependent/quotient.lyr) and the
  [rule](../../.x/spec/12-kernel.md#sums-with-paths). Families with an
  index still have no path constructors.
- **Implementation.** [higher.lyr](higher.lyr) skips all parameters, including
  [levels](../../.x/tests/evidence/sums/levels.lyr), to recognize a
  [path](../../.x/tests/evidence/sums/higher.lyr) or a
  [square](../../.x/tests/evidence/sums/squares.lyr) by the constructor's result.

### Set quotients

After the parameters of an unindexed sum T, a square has exactly four
implicit inputs with no written usage. The checker and kernel check the
shape below, including the order of each pair of endpoints. The name
`flat` is immaterial. Write `s` for the constructor at x, y, c and d.

```text
flat {x y : T} {c d : x = y} : c = d

method : ∀ {x : T} (k : p x) {y : T} (l : p y)
           {c : x = y} (m : path {| i -> p (c i)} k l)
           {d : x = y} (n : path {| i -> p (d i)} k l) ->
         path {| j -> path {| i -> p (s j i)} k l} m n
```

For the induction F with motive p, take k and l to be F x and F y, m to be
`| i -> F (c i)` and n to be `| i -> F (d i)`. Then `F (s j i)` computes
to the method at these arguments, applied to j and i. The four edges are
`s 0 = c`, `s 1 = d`, `s j 0 = x` and `s j 1 = y` by conversion.

If c and d have known faces f and g, the face of the row s j is
`(j = 0 ∧ f) ∨ (j = 1 ∧ g)`. It converts to its points with that face.
With an unknown face on either side, the row stays neutral and path
induction waits. In particular `s 0` has the original face of c, which
an explicit `| i -> c i` can lose.

See the [quotient example](../examples/dependent/quotient.lyr)
and [square cases](../../.x/tests/evidence/sums/squares.lyr).

## Equality as a family

With `equal a x : a -> type 0` and `same : equal a x x` a family can state
equality, see [PRF.SUM.023](../../.x/tests/evidence/sums/families.lyr). A motive
that computes a type from the index, as in PRF.SUM.022, takes the first element
of a vector that is not empty.

## Rechecking

A sum and its constructors are records that conversion compares by identity.
Both hold a closed type, whose first inputs are the parameters. `elim p`
elaborates to a function over methods, indices and the element, so partial
application works as usual. [Mutations](../../../tests/compiler/evidence/mutations.md)
122 to 188 break each premise of the kernel's rules. The cases of
[sums](../../.x/tests/evidence/sums/declared.lyr),
[families](../../.x/tests/evidence/sums/families.lyr),
[functions](../../.x/tests/evidence/sums/functions.lyr),
[groups](../../.x/tests/evidence/sums/groups.lyr) and
[nested types](../../.x/tests/evidence/sums/nested.lyr) pin what the checker accepts.
