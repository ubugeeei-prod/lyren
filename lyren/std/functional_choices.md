# Choices of the functional library

The [design](functional.md) follows the recommendations on this page. Each
one names the other good option and the reason.

- [Choices](#choices)
- [Names](#names)
- [Questions for the owner](#questions-for-the-owner)

## Choices

**Found or named structures.** Haskell and Scala find an instance by its
type. The caller can also name each one. *Recommendation: name it.* A number
type has many monoids, and a search finds one of them for reasons that the
call does not show. The cost is one word per call. Chapter 9 also has
[defaults](../.x/spec/09-types.md#higher-kinds-and-dictionaries) that the
checker can fill in. This library would not use them, see
[question 1](#questions-for-the-owner).

**Laws inside or beside the operations.** A record can hold operations alone,
and laws are tested or stated elsewhere, as in cats. Or the laws are fields.
*Recommendation: fields.* Whoever holds a `monoid` can rely on it, and proofs
cost nothing at run time. Float addition is not associative, so it is no
monoid, and `gather` refuses it. A plain `iter.fold` with a fixed order still
takes any function.

**A tower of structures or a few.** Agda and cats have a type for each useful
set of laws. *Recommendation: five structures, other laws as inputs.* A
reader learns five names. The price is one more input where a law such as
`commutative` matters, and there it is worth seeing.

**Effects or a monad structure.** A `monad` record would serve code that is
generic over any monad. *Recommendation: none.* Effect variables already
serve the common cases: state, failure, reading, waiting. `option` and
`result` keep `and_then` with proven laws. Search with many answers is an
`iter`. What is lost is code generic over a user's own monad, such as
probability. It writes its own two functions.

**One focus or a family of optics.** Haskell's lens has a hierarchy of kinds
that convert into each other by subtyping. *Recommendation: one function
type, and `lens` for exactly one part.* The type is short enough to read in
an error message. A focus does not say in its type how many parts it has.
Whoever needs exactly one asks for a `lens`.

**Lens as get and set, or as open and close.** Get and set use the whole
twice, so the whole must be copyable. *Recommendation: open and close.* It
works for owned values, does one walk instead of two, and has two laws
instead of three.

**One fold per type or one for all.** Haskell's recursion-schemes describes a
type as the fixed point of a functor and folds every type with one function.
*Recommendation: derive one `fold` per type.* Its inputs have the names of
the constructors, and the checker already knows that it ends. A general
fixed point needs [evidence of positivity](../.x/spec/08-recursion.md#inductive-declarations)
for an unknown functor and gives worse messages.

**Parsers as functions or as data.** A parser as data can be analyzed before
it runs, as parsley does. *Recommendation: functions.* They read like the
grammar, `match` decides without backtracking, and the compiler
[specializes](../../coda/optimizations/facts.md#f9-one-version-per-type-and-dictionary)
known functions. A grammar that needs analysis is data for a separate
generator.

**Shrinking values or choices.** QuickCheck has a shrink function per type,
Hedgehog a tree of smaller values, Hypothesis and falsify shrink the random
choices. *Recommendation: choices.* It needs no code per type and keeps the
invariants of a generator, also when one choice depends on another.
The [sampling library](sample.md) shrinks the sequence of choices.

**Proof steps as functions, syntax or tactics.** Agda chains use mixfix
operators, other systems tactics. *Recommendation: `start` and `to` in a
pipeline.* Every step shows its term, the formatter lays it out like any
pipeline, and errors point at one step. A search can fill in a reason later
without changing the shape.

**Comparison as truth value, three cases or evidence.** `bool` forgets what
was compared, and `less`, `equal`, `greater` still needs a law beside it.
*Recommendation: a sum with evidence, `first` and `second`.* One field gives
the test, totality and stability. Where equality matters, `decide (x = y)`
answers it.

**A type without an order or a proof at each use.** `bag` forgets the order
once, for every function. A list with a `commutative` input to `gather` says
it at each use and needs no new kernel rule. *Recommendation: the proof as an
input now, the type when the kernel admits it.* The callback and the proof
are the same in both, so callers keep their code.

**Ordered effects in one map or a separate parallel map.** Cats has
`traverse` and `parTraverse`. *Recommendation: `map` always runs left to
right.* Parallel work belongs to `task` and is
[asked for](../.x/spec/43-operations.md#partition-parallel-execution-and-simd)
in the source.

## Names

Plain words win where they are as exact as the established name.

| Here | Elsewhere | Why |
| --- | --- | --- |
| `semigroup`, `monoid`, `group` | the same | Kept. They are exact, and no plain word is. |
| `combine`, `empty` | `<>` and `mempty`, `_∙_` and `ε` | The names of cats. They can be read aloud. |
| `left_unit`, `right_unit` | left and right identity | Kept. "Identity" is also a function and a proof. |
| `gather` | `foldMap` | It gathers one value from many items. |
| `fold` | catamorphism, `Fold` of foldl | Kept for both, since both mean the same. |
| `container` | functor, traversable | The plain word for what holds items. The two notions are one here. |
| `focus` | optic, traversal, setter | One word for a path to parts. |
| `lens` | lens | Kept for exactly one part. |
| `keeps`, `fuses` | functor identity, composition | They say what the law permits. |
| `ranking`, `order` | total preorder, total order | Plain, and the shorter word is the stronger one. |
| `parser`, `sample` | the same, generator | "Generator" also means an iterator. |
| `outcome`, `held`, `broken` | `Result`, passed, falsified | "Passed" would claim too much. |
| `bag` | multiset | Plain and exact. |
| `path`, `refl`, `symm`, `trans`, `cong` | the same | Kept from the [proofs about paths](proof/README.md#proofs-about-paths). |
| `same` | `id`, identity | A plain word. "Identity" is also a proof and a unit. |
| `constant`, `flip`, `swap` | `const`, `flip`, `swap` | Kept, in whole words. |
| `curry`, `uncurry` | the same, `curried` and `tupled` in Scala | Kept, as [chapter 2](../.x/spec/02-language.md#curried-calls-and-product-adapters) has them. |
| `compose g f` | `.`, `∘` | Kept, with the last step first, as in `g (f x)`. A pipeline has the first step first. |
| `on part f` | ``f `on` part`` | Kept. The part comes first, as in `by .age nat.ranking`, so `equals \|> on age` reads aloud. |
| `tap` | `tap` in Scala, `inspect` in Rust | Kept. It touches a value and changes nothing. |
| `fold` of an option or a result | `maybe`, `either` | One answer for each constructor, in their order, as in every derived `fold`. |
| `and_then`, `or_else` | `>>=`, `flatMap`, `orElse` | What runs next, and what runs otherwise. Both words are the same for an option and a result. |
| `or_value` | `fromMaybe`, `getOrElse`, `unwrap_or` | `or_else` with a value in place of a function. |
| `map_err` | `first`, `leftMap` | It names the constructor whose payload changes. |
| `from_option`, `to_option` | `note` and `hush`, `toRight` and `toOption` | They say which way a value goes. |
| `transpose` | the same in Rust, `sequence` | Kept. A sequence is the form `a; b` here, and nothing runs. |
| none | monad, applicative, transformer, natural transformation | The idea is an effect, or an ordinary function. |

## Questions for the owner

This page assumes the recommendation in each row until there is an answer.

| # | Question | Recommendation |
| --- | --- | --- |
| 1 | Chapter 9 lets the checker fill in a structure from the local scope or from the module that defines the type. Should this library use that? | No. Every structure is a visible input. Keep the defaults for `default` itself, or drop them from chapter 9 too. |
| 2 | Is there a `monad` structure for generic code? | No. Effects, `and_then` per type, and `iter`. |
| 3 | No chapter has syntax to declare an effect or to write a handler. Tests with a fake clock and probability programs need one. Should it come before step 10? | Yes, as ordinary values, after the host effects have names. |
| 4 | Should a field name such as `.city` also serve as a focus, or is that a derived function? | A derived function `focus.city`. `.city` keeps one meaning. |
| 5 | May the kernel admit `bag`, quotients by a relation and truncation as three fixed types, before general higher inductive types? | Yes, three fixed schemas like the circle. They cover all uses on this page. |
| 6 | Should conversion get `eta` for functions and pairs? | Yes. Composition, products of monoids and lens laws all need it. |
| 7 | Do shared-memory transactions (stm, ZIO STM) belong to `sync`? | Not at first. Owned values and channels cover most uses, and a transaction needs an effect that forbids all others. |
| 8 | Do maps keep old versions, as in Haskell? | No second family. A map has one owner and changes in place. Sharing is explicit through `rc`. |
| 9 | Are the names `container`, `focus`, `gather`, `ranking` right? | Yes, for the reasons under [names](#names). |
| 10 | Do `algebra`, `fold`, `focus`, `parser` and `bag` get modules directly under `env.std`? | Yes. No module named `functional`. |
