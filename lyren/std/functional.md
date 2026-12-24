# Functional library

This page designs the part of the standard library that people know from
Haskell, Agda and Scala: algebra with laws, folds, optics, streams, parsers,
property tests and proofs by calculation. It keeps few ideas and makes them
fit together. It does not port names.

- [Six ideas](#six-ideas), then one section for each.
- [Modules and order of work](#modules-and-order-of-work): what each one
  needs, and what runs today.
- [How laws pay off](#how-laws-pay-off) in the optimizer.
- [Choices](functional_choices.md): where two designs are good, the
  recommendation and its reason, the names, and the
  [questions for the owner](functional_choices.md#questions-for-the-owner).
- [Inventory](functional_index.md): each library that we read, what people
  love it for, and what takes its place here.

Each example has a mark. **Checked** means that `lyren check --dependent`
accepts it today. These examples are in the library, as
[operations with laws](algebra/README.md#operations-with-laws) after the
[proofs about paths](proof/README.md#proofs-about-paths). **Target** means target
notation. The formatter lays it out, but the next-dialect checker cannot read
all of it yet. A target example shows a plan and proves nothing.

## Six ideas

| Idea | In one line | What it replaces |
| --- | --- | --- |
| [Law](#laws) | A law is a type, and its proof is a value. | Laws in comments, law tests |
| [Structure](#structures) | A record of operations and their laws, passed by name. | Type classes, instances, newtype wrappers |
| [Fold](#folds) | A summary that has not met its data yet. | `Foldable`, writers, recursion schemes |
| [Focus](#focus) | Change a part, and you have changed the whole. One type for every effect. | `Functor`, `Traversable`, lenses, prisms, traversals |
| [Reader](#readers) | A function that takes what it needs from a cursor. | Parser and generator combinators |
| [Quotient](#quotients) | A type that cannot tell two values apart, so no function can. | Rules such as "do not rely on the order" |

Three things that need a library elsewhere belong to the language here:

- **Effects** take the place of monads and their transformers. A function
  type says `/ net, fail lookup_error`, and code keeps its direct style.
- **Ownership** takes the place of resource classes. A stream that owns its
  file closes it once, also after a failure or an early end.
- **Dependent types** take the place of refinement libraries. `fin n`, or a
  value next to a proof, is an ordinary type.

## Laws

A law about an operation is a type. A proof of the law is a value of that
type, so a function can ask for it as an input.

**Checked**

```lyren
let associative :=
  | {u : level} {a : type u} (f : a -> a -> a) : type u ->
    ∀ (x y z : a) -> f (f x y) z = f x (f y z)

let left_unit :=
  | {u : level} {a : type u} (f : a -> a -> a) (e : a) : type u ->
    ∀ (x : a) -> f e x = x

let right_unit :=
  | {u : level} {a : type u} (f : a -> a -> a) (e : a) : type u ->
    ∀ (x : a) -> f x e = x
```

A proof by calculation is a pipeline. `start x` begins a chain, and
`to y reason` names the next term and says why it equals the last one. The
result is a proof that both ends are equal. This one shows that an operation
has one unit at most. A left unit `e` and a right unit `i` are the same.

**Checked**

```lyren
let units_agree :=
  | {u : level} {a : type u} {f : a -> a -> a} {e : a} (left : left_unit f e) {i : a}
    (right : right_unit f i) : e = i ->
    start e
      |> to (f e i) (symm (right e))
      |> to i (left i)
```

`start` and `to` are two ordinary functions over `refl` and `trans`. The
language needs no syntax for them. A reader follows the terms down the left
side and skips the reasons, as in a calculation on paper.

A proof about a recursive type is a recursive function. The recursive call
is the induction hypothesis.

**Target**

```lyren
let list :=
  | a -> (
    | nil
    | cons (a, list a)
  )

let map : (a -> b) -> list a -> list b :=
  | f nil              -> nil
  | f (cons (x, rest)) -> cons (f x, map f rest)

let map_fuses : ∀ g f (xs : list a) -> map g (map f xs) = map (compose g f) xs :=
  | g f nil              -> refl
  | g f (cons (x, rest)) -> cong (prepend (g (f x))) (map_fuses g f rest)
```

The checker computes both cases. In the second one both sides start with
`g (f x)`, and `cong` carries the equality of the rests under it. The
termination check accepts the proof today, the type checker does not read it
yet.

## Structures

A structure is a record of operations together with proofs of their laws.

**Target**

```lyren
let semigroup :=
  | (a : type) -> (combine : a -> a -> a, assoc : associative combine,)

let monoid :=
  | (a : type) -> (
    ..semigroup a,
    empty : a,
    left : left_unit combine empty,
    right : right_unit combine empty,
  )

let group :=
  | (a : type) -> (
    ..monoid a,
    undo : a -> a,
    undone : ∀ (x : a) -> combine (undo x) x = empty,
  )
```

There are five of them: `semigroup`, `monoid`, `group`, and `ranking` and
`order` [below](#order). A `lattice` follows when an analysis or a database
needs it. Every other law stays a separate input. A function that reorders
its items asks for `commutative m.combine`, and there is no type for each
combination of laws.

**Values, not instances.** A structure is an ordinary value with a name. It
lives in the module of its type, and a caller writes it down.

**Target**

```lyren
let env.std.fold.gather

let env.std.nat

let item := (
  name : str,
  price : nat,
  count : nat,
)

let cost : item -> nat :=
  | x -> x.price * x.count

let total : list item -> nat :=
  | cart -> cart |> gather nat.sum cost

let dearest : list item -> nat :=
  | cart -> cart |> gather nat.max .price
```

`nat` has at least three monoids: `nat.sum`, `nat.product` and `nat.max`. A
language that looks for *the* monoid of a type needs a wrapper type for each
one. Here the call says which one it means. There is no search, so there is
no orphan instance, and no import changes the meaning of a program.

Dependent pairs carry the same structures through the checker today. This is
a semigroup whose law is true by computation.

**Checked**

```lyren
let semigroup :=
  | {u : level} (a : type u) : type u -> (f : a -> a -> a, associative f)

let first :=
  | {u : level} (a : type u) : semigroup a -> (
    | (x y : a)   -> x,
    | (x y z : a) -> refl
  )
```

### Order

Sorting asks one question: which of two items comes first? The answer
carries its evidence.

**Target**

```lyren
let ranked :=
  | (before : a -> a -> prop) (x y : a) -> (
    | first (before x y)
    | second (before y x, ¬(before x y))
  )

let ranking :=
  | (a : type) -> (
    before : a -> a -> prop,
    rank : ∀ (x y : a) -> ranked before x y,
    trans : transitive before,
  )

let order :=
  | (a : type) -> (
    ..ranking a,
    antisym : ∀ (x y : a) -> before x y -> before y x -> x = y,
  )
```

- `rank` is the comparison and the proof that the relation is total, in one
  field. The evidence is erased, so it compiles to the comparison alone.
- `second` also says that `x` does not come first. So a merge that keeps `x`
  on `first` is stable.
- Sorting needs a `ranking`. A sorted set or map needs an `order`, because
  two keys at the same place have to be the same key.

Rankings combine like values, since they are values:

**Target**

```lyren
let roster :=
  | people -> (
    let by_age := by .age nat.ranking |> then (by .name text.ranking);
    people |> sort by_age
  )
```

A sorted set names its order in its type, as in `set text.order`. Two sets
with different orders are two types, so a union never mixes them. Haskell
needs one order per type for the same guarantee.

## Folds

`gather` turns each item into a value of a monoid and combines the values.
It is `foldMap`, and it works for every effect `e` of the callback.

**Target**

```lyren
let gather : monoid b -> (a -> b / e) -> list a -> b / e :=
  | m f nil              -> m.empty
  | m f (cons (x, rest)) -> m.combine (f x) (gather m f rest)
```

A `fold` is the same thing as data: a state, a step and a last look. Two
folds run side by side in one pass, and the caller sees no pair of states.

**Target**

```lyren
let fold :=
  | (a b : type) -> (
    state : type,
    start : state,
    step : state -> a -> state,
    finish : state -> b,
  )

let both : fold a b -> fold a c -> fold a (b, c) :=
  | f g -> (
    state := (f.state, g.state),
    start := (f.start, g.start),
    step :=
      | (s, t) x -> (f.step s x, g.step t x),
    finish :=
      | (s, t) -> (f.finish s, g.finish t),
  )

let receipt : fold item (nat, nat) := both (gathered nat.sum cost) count

let main :=
  | (cart : list item) -> cart |> run receipt
```

The law of `both` is the reason to have it:
`run (both f g) xs = (run f xs, run g xs)`. The left side reads `xs` once.

**Recursion.** Plain recursion on a part of the input is total, and the
[rules for recursive groups](../.x/spec/08-recursion.md) accept it. So a
tree needs no library to be folded. Each recursive type also gets one
derived function `fold`, which takes a value or a function for each
constructor by name.

**Target**

```lyren
let expr := (
  | number nat
  | add (expr, expr)
  | times (expr, expr)
)

let value : expr -> nat :=
  | (number n)     -> n
  | (add (x, y))   -> value x + value y
  | (times (x, y)) -> value x * value y

let depth : expr -> nat :=
  | e -> (
    let deeper :=
      | (x, y) -> 1 + max x y;
    e |> expr.fold (
      number :=
        | _ -> 1,
      add := deeper,
      times := deeper
    )
  )
```

| Recursion scheme | Here |
| --- | --- |
| Catamorphism | the derived `fold` of a type |
| Paramorphism, zygomorphism, histomorphism | plain structural recursion, where every part is at hand |
| Anamorphism | [`derive advance`](../.x/spec/43-operations.md#implementing-a-source) of `iter`, one step per pull |
| Hylomorphism | a source, then a fold. It is total if the source shrinks a [measure](../.x/spec/08-recursion.md) |

## Focus

A `focus s a` leads from a whole `s` to its parts `a`. Give it a way to
change a part, and it changes the whole.

**Target**

```lyren
let focus :=
  | (s a : type) -> ∀ {e : effect} -> (a -> a / e) -> s -> s / e

let address := (
  street : str,
  city : str,
)

let person := (
  name : str,
  home : address,
)

let company := (
  name : str,
  staff : list person,
)

let staff : focus company person :=
  | step c -> (..c, staff := list.map step c.staff)

let home : focus person address :=
  | step p -> (..p, home := step p.home)

let city : focus address str :=
  | step a -> (..a, city := step a.city)

let towns : focus company str :=
  | step -> staff (home (city step))

let shout : company -> company :=
  | c -> c |> staff (home (city upper))

let corrected : company -> company / net, fail lookup_error :=
  | c -> c |> towns look_up
```

- **Composition is application.** `staff (home (city upper))` reads from the
  whole to the part. No operator joins two of them.
- **One path, every effect.** `upper` is pure and `look_up` asks a server.
  The path is the same. The effect variable `e` does the work of the
  applicative functor in `Traversable` and in the type of a Haskell lens.
- **One type for four.** A focus with exactly one part does the work of a
  lens, with zero or one part of a prism, with many of a traversal. The `map`
  of a list is a focus too. The other half of a prism, which builds the whole
  from a part, is the constructor itself.
- **Reading is a step that keeps the part.** `c |> parts towns` lists the
  cities and `c |> through towns nat.sum size` sums over them. Both run the
  focus and collect on the way.

A `map` that may change the type of its items is a `container`. Its two laws
are the ones of a functor:

**Target**

```lyren
let container :=
  | (f : type -> type) -> (
    map : ∀ {a b : type} {e : effect} -> (a -> b / e) -> f a -> f b / e,
    keeps : ∀ (xs : f a) -> map identity xs = xs,
    fuses : ∀ g h (xs : f a) -> map g (map h xs) = map (compose g h) xs,
  )
```

`fuses` speaks about pure `g` and `h`. With effects the left side runs every
`h` before the first `g`, so the two sides differ.

**State without a state monad.** To number the leaves of a tree, map over it
and count. The counter is local, so the function is pure from outside.

**Target**

```lyren
let numbered : tree a -> tree (nat, a) :=
  | t -> (
    let next := mut (nat 0);
    t |> tree.map (
      | x -> (
        let n : nat := next;
        next := n + 1;
        (n, x)
      )
    )
  )
```

**One part, opened.** A `lens` opens a whole into the part and a function
that closes it again. Each is used once, so it also works for a part that
cannot be copied, such as an open file.

**Target**

```lyren
let lens :=
  | (s a : type) -> s -> (part : a, close : a -> s)

let city_of : lens address str :=
  | a -> (
    part := a.city,
    close :=
      | next -> (..a, city := next)
  )

let lawful :=
  | (open : lens s a) -> (
    returns : ∀ (whole : s) -> (open whole).close (open whole).part = whole,
    replaces : ∀ whole x -> open ((open whole).close x) = (x, (open whole).close),
  )

let focus_of : lens s a -> focus s a :=
  | open step whole -> (
    let (part, close) := open whole;
    close (step part)
  )
```

Two laws are enough. Closing what you opened gives the whole back. Opening
what you closed gives the new part and the same `close`. The second one
covers the usual laws *put-get* and *put-put* together.

## Readers

A parser is a function that reads from a cursor and may fail. Choice is
`match` on the next character. Recursion is recursion.

**Target**

```lyren
let env.std.parser.(chain, number, parse, parser, peek, symbol, within)

let atom : parser nat :=
  | input -> match peek input with
    | '(' -> input |> within "(" ")" sum
    | _   -> number input

let product : parser nat := atom |> chain (symbol "*" (_ * _))

let sum : parser nat := product |> chain (symbol "+" (_ + _))

let main := parse sum "2 * (3 + 4)"
```

(The parser cannot read character literals such as `'('` yet.)

`parser a` stands for `mut cursor -> a / fail syntax_error`. The library adds
only what the language does not say already: tokens, `many`, `chain` for
operators, `within` for brackets, and positions for messages.

A test generator has the same shape. It reads from a sequence of recorded
choices instead of a text: `sample a` stands for `mut choices -> a`. This
gives shrinking for free. To simplify a failing input, replay the generator
on a shorter or smaller sequence. No type needs a shrink function, and a
shrunk value still satisfies whatever the generator guarantees.

**Target**

```lyren
let outcome :=
  | (claim : a -> prop) -> (
    | held nat
    | broken (x : a, ¬(claim x))
  )

let reversed_twice :=
  | (xs : list u8) -> reverse (reverse xs) = xs

let tested := check 100 (lists any_byte) (
  | xs -> decide (reversed_twice xs)
)

let proven : ∀ (xs : list u8) -> reversed_twice xs := reverse_reverse
```

- The claim is a proposition. The test decides it for each sample with
  [`decide`](../.x/spec/09-types.md#propositions-and-equality).
- `broken` holds the smallest failing input that the replay found, and the
  proof that it fails.
  `held 100` only says that 100 samples passed. It is no proof, and no
  function turns it into one.
- A proof of the same claim replaces the test. The claim does not change, so
  a project can start with tests and prove its laws one by one.

## Streams

Streams need no design of their own. The specification has
[one traversal protocol](../.x/spec/43-operations.md#one-traversal-protocol),
and it already does what conduit, streaming, fs2 and ZIO streams are for.

**Target**

```lyren
let first_errors : fs.path -> () / fs.read, log, fail io_error :=
  | path ->
    fs.open path
      |> lines
      |> filter (starts_with "error")
      |> take 10
      |> each log
```

The stream owns the file. It reads one line per pull, so memory stays
constant. It closes the file after the tenth match, at the end of the file
and after a failure. No bracket, scope or resource type appears. The sinks
of a stream are the folds above, so `run receipt` takes a stream of items as
it takes a list.

## Quotients

A bag is a list without an order. A higher inductive type says exactly this.
Its constructor `swap` makes two bags equal that differ in the order of two
items, and `flat` makes any two proofs of one such equality equal.

**Target**

```lyren
let bag :=
  | (a : type) -> (
    | empty
    | add (a, bag a)
    | swap (x : a, y : a, r : bag a) : add (x, add (y, r)) = add (y, add (x, r))
    | flat (x : bag a, y : bag a, p : x = y, q : x = y) : p = q
  )
```

A function out of a bag has to respect both. For `swap`, `gather` takes one
more input than for a list, a proof of `commutative m.combine`. Without it
the checker rejects the function, because it could see the order. For
`flat`, its result must be plain data and not a type. The same idea covers
finite sets, the items of a hashed map, and fractions.

The kernel admits
[the circle, suspensions and pushouts](../.x/spec/12-kernel.md#cubical-core)
and no other higher inductive type, so the checker rejects `swap` today.
Until it admits `bag`, a map with no fixed order offers the same `gather`.
It takes the proof and hides the order, so callers will not notice when the
type arrives.

## Modules and order of work

*Step* is the step of the [plan](surface.md#order-of-work) after which the
module can be written for programs. *Needs* uses the
[feature names](surface.md#missing-language-features) of the plan and four
more:

- `proofs`: the next-dialect checker accepts paths, proofs by recursion and
  proof fields in records.
- `effects`: a type can bind an effect variable, as `∀ {e : effect} ->`.
- `eta`: `| x -> f x` converts to `f`, and a pair to the pair of its
  projections. Without it, function composition is not a checked monoid.
- `quotients`: the kernel admits higher inductive types such as `bag`.

| Module | Holds | Needs | Step | Today |
| --- | --- | --- | --- | --- |
| `path` | `symm`, `trans`, `cong`, `start`, `to` | `base`, `proofs` | 6 | [Library](proof/README.md#proofs-about-paths) for the dependent checker |
| `algebra` | laws, `semigroup`, `monoid`, `group` and what follows from them | `dictionaries`, `proofs` | 6 | [Library](algebra/README.md#operations-with-laws) for the dependent checker, without `group` |
| `cmp` | `ranking`, `order`, `by`, `then` | `dictionaries`, `proofs` | 6 | None |
| `fold` | `gather`, `fold`, `both`, `run`, `count` | `dictionaries`, `closures` | 6 | None |
| `focus` | `focus`, `container`, `lens` | `effects`, `closures` | 6 | None |
| `iter` | sources, stages and sinks | see the [plan](surface.md#collections-iteration-and-sorting) | 6 | [Word traversals](iter/README.md) in S0 |
| `parser` | `parser`, tokens, `many`, `chain`, `within` | `failure`, `views`, `closures` | 8 | None |
| `testing.sample` | `sample`, `check`, `outcome` | `random` of step 8, `proofs` for the refutation | 9 | None |
| `text.layout` | documents that fit a width, joined by a monoid | `storage`, `dictionaries` | 9 | A tool: the [formatter](../fmt/README.md) |
| derived `fold`, derived focus of a field | code from the description of a type | `comptime` | 16 | None |
| `bag` | `bag`, finite sets, quotients by a relation | `quotients`, `proofs` | after 17 | None |

What works on 2026-12-24:

- **Checked.** Laws, structures as dependent pairs and proofs by
  calculation, for any type and level. The fragment has no recursion, so no law
  about `nat` or `list` can be proved in it yet.
- **Read, not checked.** The termination rules accept `gather` and `value` as
  written with written input types. The next checker stops there with
  `unsupported recursion` and `unsupported binder`.
- **Run.** A program for the dependent checker may use a structure, because
  the structure [reduces away](../compiler/dependent/pairs.md). In the next
  dialect nothing of this page runs.

## How laws pay off

A law is evidence that the optimizer may use. The specification lists
[what each change needs](../.x/spec/02-language.md#laws-and-optimization),
and the [plan of optimizations](../../coda/optimizations.md) names the passes.

| Law in the library | What it permits | Pass |
| --- | --- | --- |
| `assoc` | Regroup: an accumulator loop, lanes, blocks that run in parallel on request | [C10](../../coda/optimizations/values.md#control-flow), [V1](../../coda/optimizations/loops.md#vectors-and-parallel-work), [F11](../../coda/optimizations/facts.md#f11-other-proven-equations) |
| `left`, `right` | Start each block with `empty`, allow empty blocks, drop a step with `empty` | [V1](../../coda/optimizations/loops.md#vectors-and-parallel-work), [F11](../../coda/optimizations/facts.md#f11-other-proven-equations) |
| `commutative` | Take blocks as they finish, or items in storage order | [F11](../../coda/optimizations/facts.md#f11-other-proven-equations) |
| `idempotent` | See an item twice, as with overlapping blocks | [F11](../../coda/optimizations/facts.md#f11-other-proven-equations) |
| `fuses` | Two maps become one loop, no list in between | [F10](../../coda/optimizations/facts.md#f10-fused-traversals), [L9](../../coda/optimizations/loops.md#loops) |
| `keeps` | Remove a map that changes nothing | [F10](../../coda/optimizations/facts.md#f10-fused-traversals) |
| law of `both` | Two passes over one input become one | [L9](../../coda/optimizations/loops.md#loops) |
| `gather` over `append` | Split the input, gather each part, combine | [V1](../../coda/optimizations/loops.md#vectors-and-parallel-work) |
| `replaces` of a lens | Drop the first of two writes to one part | [M7](../../coda/optimizations/memory.md) |
| a map that preserves `combine` | Move the map out of the loop, as in `length (append x y)` | [I19](../../coda/optimizations/program.md) |

Limits that hold for every row:

- **A law speaks about values.** The optimizer checks effects, the first
  failure, loans and the order of destructors
  [separately](../.x/spec/02-language.md#laws-and-optimization). So `fuses`
  applies to pure steps, or after a proof that their effects commute.
- **No law, no change.** The program stays correct and keeps its order.
- **Parallel work is explicit.** `assoc` permits a parallel gather. The
  source still has to [ask for it](../../coda/optimizations/order.md#questions).
- **Proofs disappear.** They have usage 0 where they are only evidence, so
  [erasure](../../coda/optimizations/facts.md#f3-erased-evidence) removes
  them. The structure itself disappears when it is known
  [at the call](../../coda/optimizations/facts.md#f9-one-version-per-type-and-dictionary).
- **How a law reaches the optimizer is open**: Q12 of the
  [order of work](../../coda/optimizations/order.md#questions) there. This
  library offers an answer: a law is a field of a named record, so the
  resolved structure at a call leads to its proof.
