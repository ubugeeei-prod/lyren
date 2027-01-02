# Focus

This page continues the design of the [functional library](functional.md).

A `focus s a` leads from a whole `s` to its parts `a`. Give it a way to
change a part, and it changes the whole.

**Target**

```lyren
let env.core.(
  effect.(effect, fail),
  text.(str),
  universe.(type),
)
let env.std.(list, list.(list))

let focus :=
  | (s a : type) -> ∀ {e : effect} -> (a -> a / e) -> s -> s / e

let address := (
  street : str,
  city   : str,
)

let person := (
  name : str,
  home : address,
)

let company := (
  name  : str,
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
let env.core.(effect.(effect), universe.(type))

let container :=
  | (f : type -> type) -> (
    map   : ∀ {a b : type} {e : effect} -> (a -> b / e) -> f a -> f b / e,
    keeps : ∀ (xs : f a) -> map same xs = xs,
    fuses : ∀ g h (xs : f a) -> map g (map h xs) = map (compose g h) xs,
  )
```

Today [env.std.container](modules.md#containers) has functions that take the
`map` alone, and a test program compares the two sides of its laws.

`fuses` speaks about pure `g` and `h`. With effects the left side runs every
`h` before the first `g`, so the two sides differ.

**State without a state monad.** To number the leaves of a tree, map over it
and count. The counter is local, so the function is pure from outside.

**Target**

```lyren full
let env.core.(mem.(mut), num.(nat))
let env.std.(tree, tree.(tree))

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
let env.core.(text.(str), universe.(type))

let lens :=
  | (s a : type) -> s -> (part : a, close : a -> s)

let city_of : lens address str :=
  | a -> (
    part  := a.city,
    close :=
      | next -> (..a, city := next),
  )

let lawful :=
  | (open : lens s a) -> (
    returns  : ∀ (whole : s) -> (open whole).close (open whole).part = whole,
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
