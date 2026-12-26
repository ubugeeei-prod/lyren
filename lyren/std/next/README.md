# Library modules in the full dialect

The modules here are written in the [full dialect](../../build/next.md). The
S0 libraries of the same names stay beside them until every user has moved, as
the [plan](../surface.md#when-a-module-is-done) asks. Each file ends with the
header of its module, and a program imports it by that path.

| File | Module |
| --- | --- |
| [function.lyr](function.lyr) | `env.std.function` |
| [option.lyr](option.lyr) | `env.std.option` |
| [result.lyr](result.lyr) | `env.std.result` |
| [container.lyr](container.lyr) | `env.std.container` |
| [host.lyr](host.lyr) | `env.std.host`, see [the host](host.md) |
| [list.lyr](list.lyr) | `env.std.list`, see [lists](list.md) |
| [non_empty.lyr](non_empty.lyr) | `env.std.non_empty`, see [lists that have an item](non_empty.md) |
| [queue.lyr](queue.lyr) | `env.std.queue`, see [queues](queue.md) |
| [tree.lyr](tree.lyr) | `env.std.tree`, see [trees in order](tree.md) |
| [map.lyr](map.lyr) | `env.std.map`, see [maps and sets](map.md) |
| [set.lyr](set.lyr) | `env.std.set`, see [maps and sets](map.md) |
| [num.lyr](num.lyr) | `env.std.num` |
| [num/u8.lyr](num/u8.lyr) and its neighbors | `env.std.num.u8` to `u64`, also for [bits](#bits-of-a-word), and `env.std.num.i8` to `i64` |
| [num/arithmetic.lyr](num/arithmetic.lyr) | `env.std.num.arithmetic`, see [steps that fail](#steps-that-fail) |
| [text.lyr](text.lyr) and [three below it](text/) | `env.std.text`, and in it `ascii`, `place` and `utf8`, see [texts](text.md) |
| [parse.lyr](parse.lyr) | `env.std.parse`, see [numbers from texts](parse.md) |
| [fmt.lyr](fmt.lyr) | `env.std.fmt`, see [numbers as texts](fmt.md) |
| [fs.lyr](fs.lyr) | `env.std.fs`, see [files and directories](fs.md) |
| [fs/path.lyr](fs/path.lyr) | `env.std.fs.path`, see [paths of files](path.md) |
| [process.lyr](process.lyr) | `env.std.process`, see [programs beside the tasks](process.md) |
| [net/tcp.lyr](net/tcp.lyr) | `env.std.net.tcp`, see [connections over TCP](tcp.md) |
| [cmp.lyr](cmp.lyr) | `env.std.cmp` |
| [algebra.lyr](algebra.lyr) | `env.std.algebra`, see [monoids](algebra.md) |
| [iter.lyr](iter.lyr) | `env.std.iter`, see [fold consumers](iter.md) |
| [num/f64.lyr](num/f64.lyr) | `env.std.num.f64`, see [floating numbers](#floating-numbers) |
| [math.lyr](math.lyr) and [math/angle.lyr](math/angle.lyr) | `env.std.math` and `env.std.math.angle`, see [mathematics](math.md) |
| [num/rational.lyr](num/rational.lyr) and [num/decimal.lyr](num/decimal.lyr) | `env.std.num.rational` and `env.std.num.decimal`, see [exact numbers](exact.md) |
| [num/u128.lyr](num/u128.lyr) | `env.std.num.u128`, sizes of 128 bits for the two |
| [num/complex.lyr](num/complex.lyr) | `env.std.num.complex`, see [complex numbers](math.md#complex-numbers) |
| [num/vector.lyr](num/vector.lyr) | `env.std.num.vector`, see [vectors](math.md#vectors) |
| [num/wide.lyr](num/wide.lyr) | `env.std.num.wide`, see [pairs](math.md#pairs) |
| [stats.lyr](stats.lyr) | `env.std.stats`, see [statistics](stats.md) |
| [hash.lyr](hash.lyr) | `env.std.hash`, see [hashes](hash.md) |
| [encoding/hex.lyr](encoding/hex.lyr) | `env.std.encoding.hex`, see [hexadecimal digits](encoding.md#hexadecimal-digits) |
| [time/calendar.lyr](time/calendar.lyr) | `env.std.time.calendar`, see [dates and times](time.md) |
| [random.lyr](random.lyr) | `env.std.random`, see [random numbers](random.md) |
| [time.lyr](time.lyr) | `env.std.time`, see [dates and times](time.md#instants) |
| [size.lyr](size.lyr) | `env.std.size`, see [sizes in bytes](size.md) |
| [random/items.lyr](random/items.lyr) | `env.std.random.items`, see [items of a list](random.md#items-of-a-list) |
| [color.lyr](color.lyr) | `env.std.color`, see [colors](color.md) |
| [state.lyr](state.lyr), [reader.lyr](reader.lyr) and [writer.lyr](writer.lyr) | `env.std.state`, `env.std.reader` and `env.std.writer`, see [state, readers and writers](handlers.md) |
| [testing.lyr](testing.lyr) | `env.std.testing`, see [tests](testing.md) |

`let env.std.sized.(len)` needs no file, since the stages have the
[general `len`](../../elaborate/slices.md#general-length).

`lyr` [finds the files](../../build/next.md#modules-and-files) of what a program imports:

```text
$ cat name.lyr
let env.std.option

let user := (
  age  : u32,
  name : string,
)

let grown : ref user -> bool :=
  | u -> 17 < u.age

let name : user -> string :=
  | u -> u.name

let shown : option user -> string :=
  | found ->
    found
      |> option.filter grown
      |> option.map name
      |> option.or_value "nobody"

let main :=
  | () -> shown (some (user (age := 30, name := "Ada")))
$ lyr exec name.lyr
value "Ada"
```

A function that takes another one passes on its effects, as the letter `e` says
in `map : (a -> b / e) -> option a -> option b / e`. So `shown` above is pure,
and with a `name` that writes to the log its type would have to say
`string / log`.

A small function can stand where it is needed. It writes the type of its input
and may use the names around it, as `n` here:

```text
$ cat add.lyr
let env.std.option

let add : u32 -> option u32 -> u32 :=
  | n found ->
    found
      |> option.map (| (x : u32) -> x + n)
      |> option.or_value n

let main :=
  | () -> some 3 |> add 4
$ lyr exec add.lyr
value 7
```

## Functions

A stage of a pipeline is a function. These functions make one from the functions
that a program has. [Chapter 43](../../.x/spec/43-operations.md#functions) has the
signatures and the laws.

| Function | Answer |
| --- | --- |
| `same` | Its input |
| `map_first f` | (f x, y) |
| `map_second g` | (x, g y) |
| `bimap f g` | (f x, g y), left to right |
| `swap` | (y, x) |
| `constant x` | `x`, whatever its input is |
| `compose g f` | `g (f x)` for the input `x` |
| `flip f` | `f` with its first two inputs in the other order |
| `curry f` | `f (x, y)` for the inputs `x` and `y` |
| `uncurry f` | `f x y` for the input `(x, y)` |
| `on part f` | `f (part x) (part y)` for the inputs `x` and `y` |
| `tap look` | Its input, after `look` has read it |

```text
$ cat tea.lyr
let env.std.function.(flip, tap)

let order := (
  item  : string,
  price : u32,
)

let main :=
  | () ->
    order (item := "tea", price := 10)
      |> tap show
      |> price
      |> flip minus 3

let show : ref order -> () / log :=
  | o -> log "${o.item} for ${o.price}"

let price : order -> u32 :=
  | o -> o.price

let minus : u32 -> u32 -> u32 :=
  | x y -> x - y
$ lyr exec tea.lyr
tea for 10
value 7
```

- `flip` makes a stage of a function that takes its data first.
- `uncurry` makes one that takes a pair, as in `(10, 3) |> uncurry minus`.
  `curry` goes the other way.
- `compose` runs its last function first, so `measure |> compose weigh` measures
  and then weighs.
- `on age older` compares two people by their age. An `age` that takes a
  `ref user` leaves both with their owner.
- `same` and `constant` fill a place that asks for a function.
  `result.map_err (constant "not found")` gives every failure one cause, and
  `result.fold same recover` leaves a value as it is.
- `tap` lends its input, which may be an owner. What `look` does counts for the
  whole pipeline, so a function with a pure signature cannot hide it.

The [transcript](../../../tests/next/transcript.txt) has a run of the
[laws](../../../tests/next/function_laws.lyr) and one of a
[false law](../../../tests/next/law_broken.lyr). Then it shows the error for
`compose` in the wrong order and the one for a hidden log.

## Optional values

An option holds one value or none, and the caller has to say what happens
without one. The option comes last in every function, so a pipeline reads in the
order in which it runs. [Chapter 43](../../.x/spec/43-operations.md#optional-values)
has the signatures and the laws.

| Function | Answer |
| --- | --- |
| `fold x f` | `x` without a value, `f y` for the value `y` |
| `map f` | An option of `f y` |
| `and_then f` | `f y`, where `f` may find nothing itself |
| `flatten` | The option inside an option |
| `filter keep` | The same option if `keep` admits its value, which it only reads |
| `or_value x` | The value, or `x` without one |
| `or_else f` | The same option, or `f ()` without a value |

A function that is passed runs at most once. A value that the answer does not
hold is dropped, so an option may hold a file or another owner. An input runs
before the call, so `or_value (spare ())` runs `spare` in any case. `or_else`
takes the function itself and runs it only without a value. In
[option_effects.lyr](../../../tests/next/option_effects.lyr) the log shows which
functions ran.

No function joins two options, since a match reads both:

```lyren
let sum : option u32 -> option u32 -> option u32 :=
  | x y -> match (x, y) with
    | (some a, some b) -> some (a + b)
    | _                -> none
```

`map` with a function that may find nothing gives an option in an option. The
type check rejects it where one option is expected, and `and_then` is what the
program wants. The [transcript](../../../tests/next/transcript.txt) shows that
error after a run of the [laws](../../../tests/next/option_laws.lyr).

## Results

A result holds the value of a step or the cause of its failure. It comes last in
every function, as an option does. [Chapter 43](../../.x/spec/43-operations.md#results)
has the signatures and the laws.

| Function | Answer |
| --- | --- |
| `fold f g` | `f x` for the value `x`, `g cause` after a failure |
| `map f` | A result of `f x` |
| `map_err f` | The same value, or `f cause` as the cause |
| `and_then f` | `f x`, where `f` may fail itself |
| `or_else f` | The same value, or `f cause`, where `f` may find a value |
| `flatten` | The result inside a result |
| `or_value x` | The value, or `x` after a failure |
| `swap` | The value as the cause, and the cause as the value |
| `to_option` | An option of the value |
| `from_option cause` | The value of an option, or `cause` without one |
| `transpose` | A result of an option for an option of a result |

```text
$ cat shop.lyr
let env.std.result
let env.std.result.(err, ok)

let main :=
  | () -> order 2

let order : u32 -> result u32 string :=
  | shelf ->
    price shelf
      |> result.from_option "empty shelf"
      |> result.and_then affordable

let price : u32 -> option u32 :=
  | shelf -> match shelf with
    | 1 -> some 3
    | 2 -> some 12
    | _ -> none

let affordable : u32 -> result u32 string :=
  | n -> match n with
    | _ when n < 10 -> ok n
    | _             -> err "too much"
$ lyr exec shop.lyr
value err "too much"
```

`and_then` joins steps whose causes have one type, and `map_err` gives them one
first. The [transcript](../../../tests/next/transcript.txt) shows the error
without it, after a run of the [laws](../../../tests/next/result_laws.lyr).

`transpose` is for a step on a value that may be missing. After
`option.map parse` it gives `ok none` for a missing value, which is no failure,
and the cause for a value that `parse` refused. So
`(text |> option.map parse |> result.transpose)?` passes that cause on, which
`?` cannot do with an option of a result.

`swap` turns each function into its mirror, so only the two mirrors that
programs need often have a name, `map_err` and `or_else`. What a short pipeline
says has no name either:

- `fold same recover` gives the value, or the one that `recover` makes of the
  cause.
- `swap` and then `to_option` give an option of the cause.
- `from_option ()` and then `fold same make` give the value of an option or,
  without one, what `make ()` gives. Only then does `make` run.
- `fold (option.map ok) (compose some err)` is the way back from `transpose`.

## Containers

An option, a result with one cause and a list can change what they hold, and
some functions need no more than that. Such a function works for any type `f`
that takes a type, and the caller gives it the `map` of that `f`. Inside, one
call uses the `map` from `a` to `b` and the next one from `b` to `a`, so its
type has parameters of its own:

```lyren
let via :
  {f : type -> type} -> ({a b : type} -> (a -> b) -> f a -> f b / e) -> (a -> b) ->
    (b -> a) -> (f b -> f b / e) -> f a -> f a / e
```

| Function | Answer |
| --- | --- |
| `both move` | The pair with `move` applied to each part, which may hold different types |
| `via map there back work` | What `work` makes of the items as another type, in their own type again |
| `keeps map make` | Both sides of `map same = same` |
| `fuses map g h make` | Both sides of `compose (map g) (map h) = map (compose g h)` |
| `moves map_from map_to move h make` | Both sides of `compose move (map_from h) = compose (map_to h) move` |

```text
$ cat admit.lyr
let env.std.container
let env.std.option
let env.std.result

let user := (
  name : string,
  age  : u32,
)

let named : (string, u32) -> user :=
  | (name, age) -> user (name := name, age := age)

let plain : user -> (string, u32) :=
  | u -> (u.name, u.age)

let grown : ref user -> bool :=
  | u -> 17 < u.age

let admitted : (string, u32) -> option (string, u32) :=
  | entry -> some entry |> container.via option.map named plain (option.filter grown)

let main :=
  | () ->
    (
      admitted ("Ada", 30),
      admitted ("Bob", 9)
    ) |> container.both (result.from_option "too young")
$ lyr exec admit.lyr
value (ok ("Ada", 30), err "too young")
```

- Nobody names the `f`. The type of the data tells it, or the function that is
  passed: `result.map` tells that `f a` is `result a string`, although `a` is
  not the last argument there.
- A clause value may be the function too, as `both (| x -> (x, 1))`.
- A `map` that allocates fits as well. Its effects `e` are those of the call.
- The last three are laws. `make` gives the value that both sides start from,
  so an owner is made twice and never copied. A program compares the sides, as
  [container_laws.lyr](../../../tests/next/container_laws.lyr) does for an
  option, a result, an option in an option and a list. That finds a broken law
  and proves none.
- A function that keeps the type of its item is no `map`. The
  [transcript](../../../tests/next/transcript.txt) shows the error.

## Numbers

Each integer type has a module of its own name, so the functions of `u64` read as
`u64.gcd` beside the type. All eight have the same words. An answer is exact, or it
is a cause that names the side on which the type ends. None wraps around, fails or
allocates. [Chapter 43](../../.x/spec/43-operations.md#integers) has the signatures
and the laws.

```text
$ cat gear.lyr
let env.std.num.(overflow, too_large)
let env.std.num.u64

let ratio : u64 -> u64 -> (u64, u64) :=
  | front back -> match u64.gcd front back with
    | 0 -> (front, back)
    | n -> (div front n, div back n)

let main :=
  | () -> (
    log "${10 |> u64.clamp 12 53} teeth, root ${u64.root 2000000}";
    (ratio 48 18, u64.lcm 48 18, 10 |> u64.power 20)
  )
$ lyr exec gear.lyr
12 teeth, root 1414
value ((8, 3), ok 144, err too_large)
```

| Function | Answer |
| --- | --- |
| `lowest`, `highest` | The ends of the type |
| `least x`, `greatest x` | The smaller or the larger one of two numbers |
| `clamp a b` | The number between `a` and `b` that is nearest to the last input |
| `distance x` | How far two numbers are from each other, without a sign |
| `power n` | The last input multiplied by itself `n` times, or `overflow` |
| `gcd x`, `lcm x` | The greatest common divisor, and the least common multiple or `overflow`. Only without a sign. |
| `root` | The whole square root, rounded down. Only without a sign. |
| `digits` | How many decimal digits the number has. Only without a sign. |
| `size` | The number without its sign. Only with a sign. |

- `clamp` takes its two ends in either order, so no pair of them is wrong.
- `distance` and `size` of an `i64` are a `u64`, which has room for each of them. A
  divisor of two such numbers is one of their sizes, as in
  `u64.gcd (i64.size x) (i64.size y)`.
- Zero is a multiple of every number. So `gcd 0 x` is `x`, `lcm 0 x` is 0, and
  `gcd` gives 0 only for two zeros. A match on that 0 makes the division above
  safe, and the checker asks for it.
- `power 0` of every number is 1. The number of products grows with the bits of `n`.
- `overflow` of [num.lyr](num.lyr) is `too_large` or `too_small`. All eight modules
  share it, so steps on two types join with `result.and_then` or `?`.
- Sums, differences and products are in the prelude, as `checked.add`.
  `result.from_option too_large` gives such a sum the same cause, and
  [`arithmetic.within`](#steps-that-fail) fails with it.

The [programs](../../../tests/next/num/) call each function on the ends of its type.
Their [transcript](../../../tests/next/num/transcript.txt) has the runs in the
evaluator and as native programs, with the lines that Python's integers give. Two
more try the laws on all pairs of a `u8` and of an `i8`.

### Steps that fail

A longer calculation has many steps that may leave the type, and a match after each of
them hides what it computes. `env.std.num.arithmetic` has `plus`, `less` and `times` for
a `u32` that fail with an `overflow` instead:

```lyren
let bitmap : u32 -> u32 -> u32 / fail overflow :=
  | width height -> width |> times height |> times 4 |> plus 54
```

The row says once what may go wrong. `with attempt (bitmap 640 480)` is
`ok 1228854`, and `with attempt (bitmap 40000 30000)` is `err too_large`. Without the row
the checker rejects `bitmap`. `x |> less y` is `x - y`.

`within side` does this for a step of any type: `checked.add x y |> within too_large`
is the number, or it fails with `too_large`. The
[programs](../../../tests/next/arithmetic/) try the ends of a `u32`.

## Orders

An order is a pure function that says what the first of two values is to the second:
`less`, `equal` or `greater`. `env.std.cmp` has the orders of a word, a text and a
`bool`, and makes new ones from them.

```text
$ cat winner.lyr
let env.std.cmp.(by, larger, ordering, reversed, texts, then, words)

let player := (
  name  : string,
  score : u32,
)

let main :=
  | () -> (
    let ada    := player (name := "Ada", score := 90);
    let grace  := player (name := "Grace", score := 90);
    let winner := larger rank ada grace;
    winner.name
  )

let rank : ref player -> ref player -> ordering :=
  | x y -> (words |> by score |> then (texts |> reversed |> by name)) x y

let score : ref player -> u32 :=
  | p -> p.score

let name : ref player -> str :=
  | p -> string.view p.name
$ lyr exec winner.lyr
value "Ada"
```

Both have 90 points, so `then` asks for the name. The reversed order puts `"Grace"`
first and `"Ada"` last, and `larger` gives the last one.

| Function | Answer |
| --- | --- |
| `words`, `texts`, `flags` | The order of two `u32`, two `str` or two `bool` |
| `by key order` | `order` for what `key` gives for each value |
| `reversed order` | The same order from the other end |
| `first \|> then second` | `first`, and `second` for two values that are equal there |
| `pairs first second` | The first parts of two pairs, then the second parts |
| `options order` | No value first, then `order` for two values |
| `before order x y` | Whether `x` comes before `y` |
| `smaller order x y`, `larger order x y` | One of both values |

- The caller names the order. Nothing looks one up by a type, since most types have
  several: players may stand by score or by name.
- `texts` compares bytes, so `"Z"` comes before `"a"` and `"10"` before `"9"`. It
  knows no language.
- `then` asks twice about the same values, and `smaller` and `larger` give back what
  they compared. So these three take orders of loans, as `by score` with a `score` that
  takes a `ref player`. For two plain numbers `env.std.num` has its own functions.
- Of two equal values `smaller` gives the first and `larger` the second. So both
  together give each value once.
- An order of floating numbers is missing. A NaN is neither less than a number nor
  equal to itself, so it has no place in one.

These laws hold for all total orders `o`, `p` and `r`, as the three of the module are.
The [orders](../../../tests/next/cmp/orders.lyr), the
[laws](../../../tests/next/cmp/laws.lyr) and the
[choices](../../../tests/next/cmp/choices.lyr) run on every pair or triple of twelve
values as native programs.

```text
reversed (reversed o) = o
o |> then p |> then r = o |> then (p |> then r)
reversed (o |> then p) = reversed o |> then (reversed p)
```

The lines of the [table](../../../tests/next/cmp/table.lyr) come from the order of
tuples in Python. An order of teams does not compare
[players](../../../tests/next/cmp/mixed.lyr), which the type check says.

## Bits of a word

These functions of `env.std.num.u32` answer for every word and request no effect. The
word comes last, as in the [S0 module](../num/README.md#bits-of-a-word).

```text
$ cat turn.lyr
let env.std.num.u32

let main :=
  | () -> u32.rotate_left 1 2147483648 + u32.count_ones 7
$ lyr exec turn.lyr
value 4
```

| Function | Answer |
| --- | --- |
| `count_ones` | How many bits are 1 |
| `width` | How many bits the word needs, 0 for zero |
| `leading_zeros`, `trailing_zeros` | Zeros above the highest 1 and below the lowest 1, 32 for zero |
| `rotate_left by`, `rotate_right by` | The bits moved in a circle, by any count |
| `reverse_bits`, `reverse_bytes` | The bits or the bytes in the other order |

The operators `&`, `|`, `^`, `~`, `<<` and `>>` are the rest of the S0 module. The count
of a shift has to be below the width, as `by & 31` is.

[u32.lyr](../../../tests/next/bits/u32.lyr) calls each function on edge words. Its
[transcript](../../../tests/next/bits/transcript.txt) has what the reference evaluator
and the native program print.

`env.std.num.u8`, `u16` and `u64` have the same functions with 8, 16 or 64 in the place
of 32. They work on the halves or the word around the number, so
[num/u32.lyr](num/u32.lyr) stands before them. For a byte `reverse_bytes` changes
nothing.

```text
$ cat rook.lyr
let env.std.num.u64

// The squares of a chessboard that a rook on a1 attacks: its file and its rank.
let rook : u64 :=
  72340172838076673 ^ 255

let main :=
  | () -> (
    u64.count_ones rook,
    u64.trailing_zeros rook,
    u64.reverse_bits rook |> u64.leading_zeros,
    rook |> u64.rotate_left 1 |> u64.count_ones
  )
$ lyr exec rook.lyr
value (14, 1, 1, 14)
```

Python's integers give the lines of their [programs](../../../tests/next/bits/). One
more tries six laws on every `u16`.

All these modules, `i8` to `i64` and `f64` also give the [bytes of a number](bytes.md)
and [read one from a text](parse.md#the-numbers-of-a-type).

## Floating numbers

`env.std.num.f64` tells what an `f64` is made of. It answers for every number,
and what has no answer gives `none`.

```text
$ cat sum.lyr
let env.std.num.f64

let sum := f64 0.1 + 0.2

let main :=
  | () -> (
    f64.split 10,
    sum |> f64.near 1 0.3,
    2.5 |> f64.to_i64,
    sum |> f64.to_f32
  )
$ lyr exec sum.lyr
value (some (0x1.4p+0, 3), true, none, 0x1.333334p-2)
```

| Function | Answer |
| --- | --- |
| `class_of x` | `nan`, `infinite`, `normal`, `subnormal` or `zero` |
| `sign_of x`, `signed s x` | `minus` or `plus`, also of a zero, and the number with that sign |
| `split x` | The digits from 1 up to 2 with the sign of `x`, and the power of two beside them |
| `scale n x` | `x * 2^n`, rounded once |
| `above x`, `below x` | The next number up and the next one down |
| `steps x y` | How many numbers one passes from `x` to `y`, `none` with a NaN |
| `near n x y` | Whether `y` is at most `n` steps from `x` |
| `of_i64 n`, `of_f32 x` | The nearest `f64`, which is always `x` itself for an `f32` |
| `to_i64 x` | The `i64` that `x` is, or `none` |
| `to_f32 x` | The nearest `f32` |

These laws hold for every finite number:

- `scale n m` is `x` for the `m` and the `n` that `split x` gives.
- `below (above x)` is `x`, up to the sign of a zero, and `steps x (above x)` is
  `some 1`.
- `to_f32 (of_f32 y)` is `y`, and `to_i64 (of_i64 n)` is `some n` where 53 bits
  hold `n`.

`near` counts numbers and not a distance, so it means the same for tiny and for
huge ones. It suits a test whose rounding is known. For a measured value compare
the difference with what the measurement allows.

Three programs show it: the [edges](../../../tests/next/floats/float_edges.lyr) of `f64`,
the [scales, steps and conversions](../../../tests/next/floats/float_moves.lyr), both
against Python's `math` module, and the [laws](../../../tests/next/floats/float_laws.lyr) on
2,000 numbers each. The [transcript](../../../tests/next/floats/transcript.txt) runs them
as native programs, and the first two in the reference evaluator.

## Still missing

- **The types themselves.** `option` and `result` are words of the prelude, and
  the modules pass them on with their constructors. `checked.add` and
  `slice.get` answer with an option and `attempt` with a result, so a sum of a
  module's own would be a second type of the same name. A type can move here
  once these answer with the declared sum, and once the cases and test programs
  that write its constructors without an import have one, as
  [chapter 17](../../.x/spec/17-library.md#discovery-and-scope) asks. About 200
  of them write `some`.
- **Finding the file.** No command looks for the file of an import yet, so
  the command line names it.
- **Functions without a type.** As an argument, the operator `(_ - _)` and the
  projection `.age` are unsupported. So is `(| x -> x + 1)` in a call such as
  `option.map (| x -> x + 1)`, where the type of the input is not known yet,
  although it is fine where a function takes a `u32 -> u32`. Write the type of
  the input, or give the function a name, as in
  `let minus : u32 -> u32 -> u32 := (_ - _)`.
- **A loan in an option.** With an `age` that takes a `ref user`, the checker
  lends `ada` in `some ada |> option.map age`. The evaluator still moves it into
  the option. A run that uses `ada` again ends with `N37`, which says that
  checker and evaluator disagree.
- **Functions that run once.** `constant file` gives the file away in its first
  call. The checker does not count the calls yet, so a second one ends the run
  with `N37`.
- **Texts and truth values behind a loan.** The test of `filter` and the look of `tap`
  get a loan. An operator and a hole of a text read a number through it, as in
  `option.filter (| (n : ref u32) -> n < 10)`. They do not read a `ref string` or a
  `ref bool` yet. A field of a record reads as usual, as in `grown` above.
- **A container as a value.** The [design](../functional_focus.md) puts `map` and
  the proofs of its laws into one record over `f`. The checker reads no record
  with a parameter of the kind `type -> type`, and no field whose type has
  parameters of its own. So each call names its `map`.
- **The `map` with effects.** The parameters of an input are types, so an input
  cannot say that it holds for every effect. A `map` that is passed gets pure
  functions, as in `via`. A caller that wants effects uses `option.map` itself.
- **All causes.** `and_then` stops at the first failure. A function that joins
  the causes of two steps needs a
  [semigroup](../functional.md#structures) of them, and the checker does not
  read such a record.
- **Native code.** `lyr build` runs `env.std.function`, all but `curry`,
  `uncurry` and `tap`, and `env.std.option`, all but `filter` and `flatten`. An
  option holds a `u32` alone there, a loan is one of a cell, and a function
  takes no pair and no result. A call of any other function is unsupported, and
  so is all of `env.std.container`, since the generator makes no instance for a
  parameter that takes a type. The reference evaluator runs every module.
