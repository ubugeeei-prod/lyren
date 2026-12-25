# Declared sums

A top-level declaration can introduce a sum with named alternatives and use
it in its own payloads. It can take parameters, and its alternatives can
choose indices. `elim` proves and computes by induction over it.
[Chapter 12](../../.x/spec/12-kernel.md#declared-sums) gives the contract
that [sums.lyr](sums.lyr) and the [kernel](kernel_sums.lyr) implement.

```lyren
let num : type 0 := (
  | zero
  | succ num
)

let plus :=
  | (m n : num) : num -> elim (| (x : num) -> num) n (| (x r : num) -> succ r) m

let succ_equal :=
  | (x y : num) (h : x = y) : succ x = succ y ->
    elim (| (z : num) (q : x = z) -> succ x = succ z) refl h

let plus_zero :=
  | (m : num) : plus m zero = m ->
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
  The sum can be the whole payload, a component of a pair or the result of a
  [function](#functions-into-a-sum). Any other use, as in `tree -> nat` or
  `list tree`, is rejected (E58).
- **Induction.** The motive decides what `elim` is. One that gives a type for
  an element of a declared sum starts an induction over that sum. One that
  takes a path as well is [path induction](paths.md). Then follow one method
  per constructor, in the order of the declaration, and the element.
- **Method.** Without a payload it is a value of `p c`. Otherwise it takes the
  payload and then one hypothesis for each component of the type itself, from
  left to right. A wrong method is a type mismatch (E37).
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

## Parameters and indices

```lyren
let vec :=
  | (a : type 0) : (num -> type 0) -> (
    | nil : vec a zero
    | cons {n : num} (a, vec a n) : vec a (succ n)
  )

let append :=
  | (a : type 0) (m : num) (ys : vec a m) ->
    elim (
      | (n : num) (x : vec a n) -> vec a (plus n m)
    ) ys (| {n : num} (x : (a, vec a n)) (r : vec a (plus n m)) -> cons (x.0, r))

let one : vec u32 (succ zero) := cons (1, nil)

let two : vec u32 (succ (succ zero)) := append u32 (succ zero) one one
```

- **Parameters.** The inputs of the clause before the alternatives, here `a`.
  The whole declaration has the sum at these alone, so `vec (a, a) n` in a
  payload is rejected (E58) and `vec u32 zero` as a result too (E38). In
  `| (a : type u) : type u -> (| none | some a)` the level `u` is one as well.
- **Indices.** The inputs of the function type before the universe, here the
  number. Each alternative states its own after a colon, and without a
  statement it builds the sum at the parameters alone. An index cannot
  mention the sum (E58) nor live above its universe (E38).
- **Constructors.** They take the parameters as implicit inputs, then those
  that the alternative binds in braces, then the payload. The type expected
  of the whole call [fixes them](README.md#implicit-inputs), or else the type
  of the payload. If neither does, write `nil {a := u32}`.
- **Induction.** The motive takes the indices before the element. The
  parameters are those of the motive's domain. A method takes the inputs of
  its constructor with their braces, and each hypothesis is about a component
  at the index of that component. The element gives its own indices, which
  `elim` takes as implicit inputs.
- **Hypotheses.** The declaration of a constructor decides which components
  are of the sum. The payload of `some` at `option (option nat)` is an option,
  but its declaration says `a`, so the method takes no hypothesis for it.

## Functions into a sum

A payload can hold a function whose result is the sum. The elements of `ord`
below are ordinal numbers, and `limit` takes the limit of a sequence:

```lyren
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

let first_and_empty := elim (
  of_tree,
  of_forest
) (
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

## Sums with paths

An alternative can end in a path between two elements of its sum. The circle has a
point and a path from it to itself, and `elim` takes a value for each:

```lyren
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

let into :=
  | {a b : type 0} (f : a -> b) (h : ∀ (x y : b) -> x = y) : (truncated a -> b) ->
    elim (| (x : truncated a) -> b) f (| (r s : b) -> h r s)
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
- **What is missing.** Families with an index have no paths, and there are no paths
  between paths. [The plan](cubical.md) has them for quotients.
- **Implementation.** [higher.lyr](higher.lyr) has the rules, and
  [PRF.HIGHER](../../.x/tests/evidence/sums/higher.lyr) the cases.

## Equality as a family

With `equal a x : a -> type 0` and `same : equal a x x` a family can state
equality, see [PRF.SUM.023](../../.x/tests/evidence/sums/families.lyr). A motive
that computes a type from the index, as in PRF.SUM.022, takes the first element
of a vector that is not empty.

## Rechecking

A sum and its constructors are records that conversion compares by identity.
Both hold a closed type, whose first inputs are the parameters. `elim p`
elaborates to a function over the methods, the indices and the element, so
partial application works as for any other function. [The
mutations](../../../tests/compiler/evidence/mutations.md)
122 to 188 break each premise of the kernel's rules. The cases of
[sums](../../.x/tests/evidence/sums/declared.lyr),
[families](../../.x/tests/evidence/sums/families.lyr),
[functions](../../.x/tests/evidence/sums/functions.lyr) and
[groups](../../.x/tests/evidence/sums/groups.lyr) pin what the checker accepts.
