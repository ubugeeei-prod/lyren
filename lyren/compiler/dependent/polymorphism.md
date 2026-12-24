# Functions over levels, constructors and polymorphic functions

The [dependent checker](README.md) treats types as values, so one kind of
parameter covers what other languages split into generics, higher kinds
and higher ranks. Each example is a program:

```sh
lyren check tests/dependent/specialize/universes.lyr
lyren exec tests/dependent/specialize/universes.lyr
```

`main` only returns its input. The point is what the program no longer
holds when it runs. The [specializer](specialize.md) removes every level,
type and function argument, and all three programs become this one:

```lyren
let main :=
  | (x0 : u32) : u32 -> x0
```

## A function for every universe

[universes.lyr](../../../tests/dependent/specialize/universes.lyr) uses one
`id` on the type `u32`, which lives in `type 0`, and on a word:

```lyren
let id :=
  | {u : level} {a : type u} (x : a) : a -> x

let apply :=
  | {u v : level} {a : type u} {b : type v} (f : a -> b) (x : a) : b -> f x

let reply :=
  | (version : u32) : type 0 -> u32

let same :=
  | (x : u32) : u32 -> x

let main :=
  | (x : apply reply 7) : id u32 -> apply same (id x)
```

Braces mark the inputs that a call leaves out. The checker reads them off
the next argument, so the first explicit input must fix every implicit one
before it. `f` does so for both levels and both types of `apply`. Without
the level, a function serves one universe.
[universe.lyr](../../../tests/dependent/reject/universe.lyr) passes `type 0`
to an `id` over `type 0` and fails with E37.

## A type constructor as an input

`f : type 0 -> type 0` takes a type and gives a type.
[constructors.lyr](../../../tests/dependent/specialize/constructors.lyr)
writes `map_twice` once for every constructor that has a map:

```lyren
let mapping :=
  | (f : type 0 -> type 0) : type 1 ->
    ∀ (a b : type 0) -> (a -> b) -> f a -> f b

let map_twice :=
  | (f : type 0 -> type 0) (map : mapping f) (a : type 0) (step : a -> a)
    (x : f a) : f a ->
    map a a step (map a a step x)
```

It then passes `plain`, which is the type itself, and `reader`, a value
that depends on a word. A constructor is a function between types, so any
such definition can be one. Write it out at each call, since no argument
determines it. [constructor.lyr](../../../tests/dependent/reject/constructor.lyr)
passes the type `u32` instead and fails with E37.

## A polymorphic function as an input

[polymorphic.lyr](../../../tests/dependent/specialize/polymorphic.lyr) asks
for a function that works at every type, and uses it at two:

```lyren
let apply_both :=
  | (f : ∀ (a : type 0) -> a -> a) (step : u32 -> u32) (x : u32) : u32 ->
    f (u32 -> u32) step (f u32 x)
```

The quantifier belongs to the input, so the body picks the types.
[monomorphic.lyr](../../../tests/dependent/reject/monomorphic.lyr) passes a
function that works for `u32` alone and fails with E37. A quantifier in an
input ranges over types, never over levels.

## Checks

[Suite 20](../../../tests/compiler/evidence/README.md) specializes the three
programs and requires the program above each time. The packaged
[checker tests](../../build/tests/check.lyr) run `lyren check` on the three
rejected files.
