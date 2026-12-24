# Inventory for the functional library

What people love in the functional libraries of Haskell, Agda and Scala, and
what takes its place in Lyren. The [design](functional.md) explains the
ideas, and the [plan](surface.md) lists the modules.

- [Haskell](#haskell), [Agda](#agda), [Scala](#scala).
- [What the language already has](#what-the-language-already-has).

The versions are the newest ones on 2026-12-24. *Here* names a module under
`env.std`, a language feature, or a reason to have neither. "What people
love" is a summary of each project's own pages and is meant as a guide to
the design, not as a survey.

## Haskell

| Library | What people love | Lyren already has | Here |
| --- | --- | --- | --- |
| [base 4.22.1.0](https://hackage.haskell.org/package/base-4.22.1.0), `Semigroup` and `Monoid` | One small interface combines sums, texts, orders and settings | Records and proofs | `algebra`. Structures are named, so `Sum` and `Product` wrappers go away. |
| base, `Foldable` | One set of summaries for every collection | `iter` over each collection | `fold.gather` and folds |
| base, `Functor`, `Applicative`, `Traversable` | Map with any effect and keep the shape | Effect variables, as in `a -> b / e` | `focus.container`. Its `map` is `fmap` and `traverse` in one. |
| base, `Monad`, `do` | Steps in order, with failure or state handled out of sight | Effects, direct style, `?` | No module. `option` and `result` have `and_then`. |
| [containers 0.8.1](https://hackage.haskell.org/package/containers-0.8.1) | Sorted maps, sets and sequences that keep old versions | Ownership, so an update can happen in place | `map`, `set`, `deque`. The type of a set names its order. |
| [vector 0.13.2.0](https://hackage.haskell.org/package/vector-0.13.2.0) | Flat arrays, and pipelines that fuse into one loop | Slices, layouts, `iter` | `vector`, `slice`. Fusion follows from [laws](functional.md#how-laws-pay-off). |
| [mtl 2.3.2](https://hackage.haskell.org/package/mtl-2.3.2) | Ask only for the abilities that a function uses | Effect rows, as in `/ state, fail e` | No module |
| [lens 5.3.6](https://hackage.haskell.org/package/lens-5.3.6), [optics 0.5](https://hackage.haskell.org/package/optics-0.5) | Reach deep into nested data, read or change it, with paths that compose. optics adds clearer types and messages. | Spread and override, field functions | `focus` |
| [profunctors 5.6.3](https://hackage.haskell.org/package/profunctors-5.6.3) | The theory that unifies optics | – | No module. `focus` needs only functions. |
| [recursion-schemes 5.2.3](https://hackage.haskell.org/package/recursion-schemes-5.2.3) | Recursion written once, steps written alone | Recursion that the checker accepts as total | A derived `fold` for each type |
| [foldl 1.4.18](https://hackage.haskell.org/package/foldl-1.4.18) | Several summaries in one pass, in constant memory | – | `fold.fold`, `fold.both` |
| [conduit 1.3.6.1](https://hackage.haskell.org/package/conduit-1.3.6.1), [streaming 0.2.4.0](https://hackage.haskell.org/package/streaming-0.2.4.0) | Large data in constant memory, files closed on time | One traversal protocol, ownership | `iter` |
| [megaparsec 9.8.3](https://hackage.haskell.org/package/megaparsec-9.8.3) | A parser that reads like the grammar, with good messages | `match`, failure effects | `parser` |
| [prettyprinter 1.7.2](https://hackage.haskell.org/package/prettyprinter-1.7.2) | Layout that adapts to the width | – | `text.layout` |
| [QuickCheck 2.19.0.0](https://hackage.haskell.org/package/QuickCheck-2.19.0.0) | State a law, get a small counterexample | Propositions and `decide` | `testing.sample` |
| [hedgehog 1.7](https://hackage.haskell.org/package/hedgehog-1.7), [falsify 0.4.0](https://hackage.haskell.org/package/falsify-0.4.0) | Shrinking without a function per type. falsify also shrinks well when one choice depends on another. | – | `testing.sample` works like falsify |
| [free 5.2](https://hackage.haskell.org/package/free-5.2) | Programs as data, with several interpreters | Effects with handlers as values | No module. A sum type and its `fold` serve a program that is data. |
| [stm 2.5.3.1](https://hackage.haskell.org/package/stm-2.5.3.1) | Shared-memory steps that compose | Ownership rules out most shared memory | [Question 7](functional_choices.md#questions-for-the-owner) |
| [async 2.2.6](https://hackage.haskell.org/package/async-2.2.6) | Start work, wait for it, cancel it with its parent | Structured scopes in [chapter 29](../.x/spec/29-concurrency.md) | `task` |

## Agda

| Library | What people love | Lyren already has | Here |
| --- | --- | --- | --- |
| [Standard library 2.4.1](https://github.com/agda/agda-stdlib), [`Algebra`](https://agda.github.io/agda-stdlib/v2.4.1/Algebra.Bundles.html) | Laws are part of the structure, not a comment | Dependent pairs and paths | `algebra`, with five structures instead of the full tower |
| [`Relation.Binary`](https://agda.github.io/agda-stdlib/v2.4.1/Relation.Binary.Bundles.html) | Orders and equivalences with their proofs | [Relation laws](../.x/spec/10-elaboration.md#partial-and-full-equality) | `cmp.ranking`, `cmp.order` |
| [`Relation.Nullary.Decidable`](https://agda.github.io/agda-stdlib/v2.4.1/Relation.Nullary.Decidable.html) | A test that returns a proof | [`decide`, `yes`, `no`](../.x/spec/09-types.md#propositions-and-equality) | The language |
| [Reasoning](https://agda.github.io/agda-stdlib/v2.4.1/Relation.Binary.Reasoning.Setoid.html) | Proofs that read like a calculation on paper | `\|>` | `path.start`, `path.to` |
| [`Data.Container`](https://agda.github.io/agda-stdlib/v2.4.1/Data.Container.html) | All strictly positive types at once | Positivity check | No module. `focus.container` is the everyday half. |
| [`Tactic.RingSolver`](https://agda.github.io/agda-stdlib/v2.4.1/Tactic.RingSolver.html) | Boring equations prove themselves | [Proof search](../.x/spec/12-kernel.md#search-profile-1), Tono | A later function of `algebra` that returns a checked proof |
| [Cubical library 0.9](https://agda.github.io/cubical/Cubical.Everything.html), [set quotients](https://agda.github.io/cubical/Cubical.HITs.SetQuotients.html) | Equality fits the meaning of the data | Paths, [three higher inductive forms](../.x/spec/12-kernel.md#cubical-core) | [Quotients](functional.md#quotients), once the kernel admits them |
| Cubical, [finite multisets](https://agda.github.io/cubical/Cubical.HITs.FiniteMultiset.html) and [finite sets](https://agda.github.io/cubical/Cubical.HITs.ListedFiniteSet.html) | Collections without an order, by type | – | `bag` |
| Cubical, [truncation](https://agda.github.io/cubical/Cubical.HITs.PropositionalTruncation.html) | Say that something exists without saying which | `∃` | The language |
| Cubical, [univalence](https://agda.github.io/cubical/Cubical.Foundations.Univalence.html) and [structure identity](https://agda.github.io/cubical/Cubical.Foundations.SIP.html) | Move a proof from one representation to another | [`ua`](../.x/spec/09-types.md#cubical-boundary) in the specification | No module yet. First use: a fast and a simple version of one type share their laws. |

## Scala

| Library | What people love | Lyren already has | Here |
| --- | --- | --- | --- |
| [cats 2.13.0](https://typelevel.org/cats/) | Small abstractions with [tested laws](https://typelevel.org/cats/typeclasses/lawtesting.html) and readable names | Records and proofs | `algebra`, `fold`, `focus` |
| cats, [`Validated`](https://typelevel.org/cats/datatypes/validated.html) | Report all errors, not the first | – | `result.gather`, which joins errors with a semigroup |
| [cats-effect 3.7.1](https://typelevel.org/cats-effect/) | Millions of fibers, safe cancellation, [`Resource`](https://typelevel.org/cats-effect/docs/std/resource) | Futures, scopes, ownership | `task`. No resource type. |
| [fs2 3.16.0](https://fs2.io) | Streams with effects, chunks and concurrency | One traversal protocol | `iter`, with `task` for concurrency |
| [ZIO 2.1.28](https://zio.dev) | One type shows what a program needs, how it fails and what it returns | A function type with effects shows the same three | No module. Services are effects of [chapter 19](../.x/spec/19-services.md). |
| [Monocle 3.3.0](https://www.optics.dev/Monocle/) | `user.focus(_.address.street)` | Field functions | `focus`. The name comes from here. |
| [shapeless 2.3.13](https://github.com/milessabin/shapeless), [shapeless-3 3.6.0](https://github.com/typelevel/shapeless-3) | Write code once for all records and sums | [Descriptions of types](../.x/spec/40-reflection.md) | `reflect` |
| [scalacheck 1.20.0](https://scalacheck.org) | QuickCheck for Scala and Java code | Propositions and `decide` | `testing.sample` |
| [iron 3.4.1](https://iltotore.github.io/iron/docs/), [refined 0.11.4](https://github.com/fthomas/refined) | A type such as "positive number", checked early | Dependent types, guards that give evidence | The language |
| [parsley 4.6.2](https://j-mie6.github.io/parsley/) | Fast parsers with great messages, no stack overflow | – | `parser` |

## What the language already has

Most of these libraries exist to work around one missing feature. Lyren has
the feature, so it needs no library:

| The library adds | because the language lacks | Lyren |
| --- | --- | --- |
| Monad transformers, mtl, ZIO's three type parameters | effects in types | `a -> b / fs.read, fail e` |
| `bracket`, `Resource`, `ResourceT`, scopes | ownership | A value that is closed once |
| refined, iron, much of shapeless | types that depend on values | `fin n`, `(x : a, p x)` |
| Newtype wrappers, orphan rules, instance priorities | structures as values | `gather nat.sum` |
| Law tests, rewrite rules that nobody verifies | proofs | Fields of a structure |

Sources that shaped the design beyond these pages:

- [A Representation Theorem for Second-Order Functionals](https://arxiv.org/abs/1402.1699)
  shows that traversable functors are containers with finitely many places,
  and that a well-behaved lens is one coalgebra. Hence one word `container`,
  and a `lens` as one function with two laws.
- [Parsing Randomness](https://arxiv.org/abs/2203.00652) shows that a test
  generator is a parser of random choices. Hence one shape for both.
