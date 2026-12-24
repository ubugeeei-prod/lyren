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
  | (m n : num) : num ->
    elim (| (x : num) -> num) n (| (x r : num) -> succ r) m

let succ_equal :=
  | (x y : num) (h : x = y) : succ x = succ y ->
    elim (| (z : num) (q : x = z) -> succ x = succ z) refl h

let plus_zero :=
  | (m : num) : plus m zero = m ->
    elim (| (x : num) -> plus x zero = x) refl
      (| (x : num) (r : plus x zero = x) -> succ_equal (plus x zero) x r) m
```

`plus zero n` is `n` by computation. `plus m zero = m` needs the induction,
since `m` is no constructor. Its first method proves the equation at `zero`
and its second one takes it from `x` to `succ x`.

- **Declaration.** The universe must be written (E35). An alternative has a
  name and at most one payload, an atom such as `num` or `(tree, tree)`. Every
  name is a top-level name, so no other declaration can have it (E33). A sum
  at any other place is a syntax error (E31).
- **Payload.** It lives in the universe of the sum or a smaller one (E38).
  The sum can be the whole payload or a component of a pair. Any other use,
  as in `tree -> nat`, `nat -> tree` or `list tree`, is rejected (E58). A
  function that returns the sum is sound but has no induction here yet.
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

With `equal a x : a -> type 0` and `same : equal a x x` a family can state
equality, see [PRF.SUM.023](../../.x/tests/evidence/sums/families.lyr). A motive
that computes a type from the index, as in PRF.SUM.022, takes the first element
of a vector that is not empty.

## Rechecking

A sum and its constructors are records that conversion compares by identity.
Both hold a closed type, whose first inputs are the parameters. `elim p`
elaborates to a function over the methods, the indices and the element, so
partial application works as for any other function. [The
mutations](../../../tests/compiler/evidence/README.md#rechecking-closed-evidence)
122 to 164 break each premise of the kernel's rules. The cases of
[sums](../../.x/tests/evidence/sums/declared.lyr) and
[families](../../.x/tests/evidence/sums/families.lyr) pin what the checker
accepts.
