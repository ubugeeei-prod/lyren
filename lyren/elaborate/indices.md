# Indexes of types in the Lyren checker

An index is a number in a type: the length in `array t n` and `slice t n` and
the bound in `fin n`. Two types agree only if their indexes are equal.
[indices.lyr](indices.lyr) computes them, and the
[generator](../generate/indices.lyr) computes the same numbers again.

## What an index may be

| Written | Value |
| --- | --- |
| `4`, `0x4` | The number in decimal or hexadecimal digits. |
| `m + n`, `m - n`, `m * n` | Computed with naturals, whatever the operands are. |
| `size` | The value of a declaration that holds an index, also of one with a written integer type, as `let size : u8 := 200`. |
| `u32 4` | 4, where the type holds it. |
| `(n)`, `comptime n` | That of `n`, as every index is known when the program is built. |

Equal values make one type, so `array u8 (2 + 2)` is `array u8 4`. By
[chapter 42](../.x/spec/42-inference.md#closed-indices) nothing wraps at the
width of a constant: `size + size` is 400 where `size` is the `u8` 200.

## What is refused

- A name that nothing binds, as `n` in `array u8 n`, is `rejected scope`. A value
  index adds no parameter by itself.
- A name of a type, a type parameter, a function or a truth value is
  `rejected type`.
- A [natural difference](../.x/spec/15-numeric.md#natural-subtraction)
  below zero is `rejected type` at the right operand, even if an enclosing
  operation could cancel it. A fixed-width initializer keeps its own
  arithmetic. The stage leaves a wrapped intermediate unsupported.
- A value that no word holds is `unsupported type` at the operator.
  So are a local, a call as in `fin (f 2)` and division.

[TYP.INDEX](../.x/tests/types/indices/closed.lyr) shows each case.

## Endpoints of a path

`path x y` holds two such numbers, and `refl` proves it where they are equal. By
[chapter 10](../.x/spec/10-elaboration.md#proof-boundary) conversion computes with
total, transparent definitions, so an endpoint may also call functions:

```lyren
let env.core.num.(nat, succ)
let env.core.path.(path)
let env.core.proof.(refl)

let double :=
  | (k : nat) -> k + k

let even :=
  | (n : nat) : path (double (succ n)) (2 * n + 2) -> refl
```

[endpoints.lyr](endpoints.lyr) unfolds `succ` and each declared function that takes and
gives `nat` and has no effect. A name in the body is an input of that function or a
declaration, never a local of the caller. Where the body is a `match`, or clauses with
numerals, the first arm that takes the arguments gives the result.

Two kinds of calls stand for a number that nobody knows, and
[call_terms.lyr](call_terms.lyr) keeps them:

```lyren
let env.core.num.(nat)
let env.core.path.(path)
let env.core.proof.(refl)

let pred : nat -> nat :=
  | 0 -> 0
  | n -> n

let zero : path (pred 0) 0 := refl

let waits :=
  | (n : nat) : path (pred n) (pred (0 + n)) -> refl

let unknown :=
  | (f : nat -> nat) (n : nat) : path (f (n + 1)) (f (1 + n)) -> refl
```

- `pred n` waits, since `n` may be zero or not. It equals itself and is neither `n` nor 0.
  `pred (n + 1)` is `n + 1`, as no sum with 1 is zero.
- `f n` for an input `f` equals a call of the same `f` whose arguments are equal. A use
  of `unknown` puts the function that it passes in the place of `f`, as it does with `n`.

| Call in an endpoint | Verdict |
| --- | --- |
| One with an effect, also `diverge` | `rejected type` at the call, since a type runs nothing |
| Of a local that is no input, of a function on another type, with a guard or with too few arguments | `unsupported type` at the call |
| Of two functions by cases that both wait, as `pred n` and `other n`, or of one that waits for a part of its arguments | `unsupported type`, since nobody compares their clauses |

No unknown stands for such a call, as the generator cannot compute one. So
`{n : nat} -> path n n -> u32` takes no proof of `path (f 1) (f 1)`.

An array length may also call an input function that takes and gives `nat` with
no effect beyond digit storage (including multi-argument inputs, as in
`array u8 (f n)` or `array u8 (g n m)`). A call equation `f ?n = 4` waits for
another argument or an explicit `{n := ...}` to solve `?n`; if `?n` remains
unsolved in a call equation, the checker rejects with `blocked_index` (`type`
at the call). Declared calls and `fin` bounds stay rejected or unsupported as
before, since the evaluator and generator compute closed array and `fin` sizes
again. This also applies to calls nested in an input argument or a sum.
For example, with input `f` and declaration `id`, both `f (id 2)` and
`id 2 + f 3` stay unsupported as lengths.
[TYP.TERM](../.x/tests/types/terms/endpoints.lyr) shows each decided case.

For fixed-width integers the checker also reads an equality in a signature,
as in `(n : u16) -> (n = n)` or `(n : u16) -> path n n`.
A named input or a typed decimal or hexadecimal numeral in the index
range can stand at either end. The endpoints must have the same
integer type. The input does not become a natural that could index an array.
The [application](runtime_indices.lyr) substitutes the argument before the
result fixes an unknown type.
[INF.PIPE.009, 045–052 and 097–098](../.x/tests/inference/pipelines/inputs.lyr)
compare pipes and calls, the numbers and their types. These are checks only.

## Fields as lengths

A field of a record can be the length of an array in a later one, also a field of an
unsigned machine integer, as in `(size : u32, items : array u32 size)`. See
[records](products.md#a-field-that-gives-a-length). Only its bare name counts there.
What is computed from a machine integer may wrap, so `array u32 (size + 1)` is
`unsupported type` at `size`. With `size : nat` it is a length.

## Guarded arguments

In `| i when i < 4 -> at i`, a local `i : u32` can supply a `fin 4` input
by value. The [checker](guarded_indices.lyr) uses the same bound as for
an array index. The guard has to cover that binding in this arm. A write
or an exclusive loan prevents the use of the bound. The copy leaves `i`
a `u32`, and the [generator](../generate/guarded_indices.lyr) passes its word.

The bound has to be known at the argument. In `at xs i` below, `xs` can
fix it before the call takes `i`. A guard against 4 says too little if
`n` is still an input. See
[RUN.PROG.222–223 and 230–236](../.x/tests/evaluation/programs/proofs.lyr).

## Lengths that a call finds

`{n : nat}` before the inputs makes `n` an index that no call writes:

```lyren full
let env.core.(
  array.(array),
  mem.(ref),
  num.(fin, nat, u32),
)

let at : {n : nat} -> ref (array u32 n) -> fin n -> u32 :=
  | xs i -> xs[i]
```

- The arguments of a call tell `n`, from the left on. `at more 3` for an array of
  three elements is `rejected type` at `3`, and so is an array of another length where
  an earlier argument has told `n`.
- In the body `n` equals only itself. An index `i : fin n` is below the length of
  `xs`. A numeral or an index of another type is `unsupported expression`, as no
  proof reads such a length yet.
- `at {n := 4}` gives the number itself. An undetermined index can be
  supplied this way at the call.
- `{n @ 0 : nat}` says the same and lets no value of `n` reach the body, see
  [usages](usages.md). `{n @ 1 : nat}` is `unsupported binder`.

The length of a `slice` or of `stack.array` with `n` in it and `n` as a value are
unsupported. [Its cases](../.x/tests/types/indices/inputs.lyr) show what runs.

## Numbers with a name

In `(x : nat) -> path x 8`, in `let n : nat := pick c` and in `(n : nat, fin n)` a name
stands for a number in later types. The checker gives each of these a parameter of its
own, see [open_numbers.lyr](open_numbers.lyr). It is one number that nobody knows here:

- No use solves it, also where the type has parameters that a use does solve. An
  argument takes its place in all that comes behind the input. In
  `need : a -> (x : nat) -> path x 8 -> u32`, `need true 7` takes a `path 7 8`.
- A value has its number to itself. In `| g -> [g, n]` the type of `g` follows from that
  of `n`, and `g` is still any number.
- A pattern that takes a pair apart makes a new one, as two pairs of one type may start
  with different numbers. So an index of one pair does not fit the array of the other.
- A function has other numbers in each run. Its type may not name one that its body made,
  and neither may an unknown from outside. Both are `unsupported generic`.
- A loop has other numbers in each round. So `some i` of an index of one round is no
  value of the next one, see the
  [attack](../../tests/soundness/types/hidden_number_next_round.lyr).
- Some numbers have no name that a guard could read, as the one behind `(n := _, xs)` or
  that of a call. The prover takes each for any natural and never two for the same, so
  they get one mark, see [factors.lyr](factors.lyr).
  A pattern such as `(n, xs)` gives the number that it opens its own name, so the guard
  `2 < n` proves `xs[2]`.
- `(x : nat) -> path x 8` and `(y : nat) -> path y 8` are two types that no rule
  compares yet, so where one meets the other the verdict is `unsupported binder`. So it
  is for two pairs that were written twice, and where a generic function takes the parts
  of one. Where only one of two function types names its number, they do not agree.

The [binder cases](../.x/tests/inference/pipelines/binders.lyr) check these rules
for calls and pipelines with `nat` and `u8` inputs.
[RUN.PROG.911–920](../.x/tests/evaluation/programs/hexadecimal.lyr) use the
value of a literal as the index of an argument or the next part of a pair.

A declaration of a natural numeral can supply that same value. After
`let len : nat := 3`, the second argument of `pick len 2` has bound three
for `pick : (n : nat) -> fin n -> fin n`. The [checker](runtime_indices.lyr)
uses the declaration marked on the argument. A local named `len` keeps its
own identity even if its initializer is also three. Where the input is a `nat`,
`nat.copy x` has the index of `x` and `x + 1` or `x * y` the sum or product of the
indices, as in [PRF.REL.072–075](../.x/tests/evidence/relations/witnesses.lyr). A
machine integer can wrap there, so its sum gets a fresh index, and so does any other
call or expression in value position. See
[TYP.INDEX.132–157](../.x/tests/types/indices/constants.lyr).

The clause that an overload set chooses puts its argument into the result in the same way.
In `h |> f x` the input `h` is checked before `x`, against the type that `f x` takes, so
`c |> f x` and `c |> f y` cannot give one open `c` two lengths. See
[PRF.REL.093–098](../.x/tests/evidence/relations/calls.lyr). A declared number has no mark
before its check, so `h |> f len k` with a local `k` is still refused where `f len k h`
is accepted.

A pipeline reads its written arguments twice, first for the type that `h` meets and then
for the call. That is one evaluation, so in `c |> f (g n) c` both readings give `g n` one
number. The [list of these numbers](open_numbers.lyr) ends with the call. In
`c |> f (g 1)` and then `c |> f (g 2)`, or twice `g n`, each call has its own number and
the second one is `rejected type`. See
[PRF.REL.103–109](../.x/tests/evidence/relations/calls.lyr).

Some arguments tell their types before the call checks them. They meet inputs that still
have the names of the signature, as `option (array u8 u)` for the `c` of `f x c`. An
open `c` would keep `u` and then refuse `x`. So an input tells nothing if it names an
input in front of it:

| Where | What tells |
| --- | --- |
| `tell_round`, `told_overload` in [told.lyr](told.lyr) | The arguments of a call under a clause, as in `(\| v -> v) (f x c)` |
| `meet_later` in [callbacks.lyr](callbacks.lyr) | The arguments behind a callback, as in `run (\| n -> n + 1) x c v` |
| `tell_result` in [told.lyr](told.lyr) | The result of a callback that returns its input, as in `f x (\| ys -> ys) c` |

The other inputs still tell, as `v : a` does there. The same holds for an explicit type or
relation, where the call itself is `unsupported generic`. See
[PRF.REL.099–102](../.x/tests/evidence/relations/calls.lyr) and the
[attacks](../../tests/soundness/types/told_type_open.lyr).

A callback still tells a type that its body makes, as `| xs -> scored (...)` under
`k : array u8 u -> a`. Under `k : (u : nat) -> array u8 u -> a` the callback
`| _ ys -> ys` tells nothing, since each call of `k` has its own `u` and `a` is one type.
It is `unsupported generic`. See
[PRF.REL.110–112](../.x/tests/evidence/relations/calls.lyr) and the
[attack](../../tests/soundness/types/callback_array_escapes.lyr).

A clause under a type with `(n : nat)` or `(f : nat -> nat)` gets a copy of that type
with numbers of its own. When it ends, its type gets those of the other one back, and
then the two are compared. So the number of a run is never the one that a type binds:

- In the body of `bad : (n : nat) -> array u32 n -> t`, the lambda in
  `[bad, | m ys -> e]` has another number for `m` than the clause has for `n`.
- A call of `bad` in its own body puts its argument in the place of the `n` of the
  signature. A type of the caller, as the `a` of a generic function, keeps its own `n`.
- An argument does not reach behind an input of a function in the type that binds the
  same number again.
- A clause of several that takes another first input than the type accepts, as
  `| (g : nat -> nat) -> 1` under `(n : nat) -> u32`, keeps its own numbers. Two function
  types differ where one binds a function and the other an integer.

Under `(n : nat)` in a signature, the input of the clause in that place has the number
that the later inputs name, whatever its own name is and also as `(k : nat)` or `_`. So
`| n xs -> first n xs`
under `(n : nat) -> array u64 n -> u64` gives `first` the length of `xs`, and another
`nat` or a numeral does not. A name that no input binds this way gets a number of
its own, which a message spells with that name.
[Its cases](../.x/tests/types/indices/explicit.lyr) show both.

## Sums and products

`n` may stand in a sum and in a product with a number, as in `array u8 (2 * n + 1)`:

```lyren full
let env.core.(
  array.(array),
  mem.(ref),
  num.(nat, u32),
)

let first : {n : nat} -> ref (array u32 (n + 1)) -> u32 :=
  | xs -> xs[0]
```

- [lengths.lyr](lengths.lyr) keeps such an index as the inputs, each with the number of
  times that it is taken, and a number. So `n + m + m` and `2 * m + n` are one length,
  and `n + 1` and `n + 2` are two.
- A call solves for `n`. An array of three elements gives 2 to `first`, and an empty one
  is `rejected type`. For `array u8 (2 * n)` so is an array with an odd length.
- `array u8 (n + m)` alone does not tell two inputs. The sum waits until another argument
  tells one of them, in either order, or until a second sum with the same two does. What
  remains undetermined in this case is `rejected ambiguous` at the call.
  `n + m = 0` makes both zero.
- No input is below zero. So `xs[0]` is in range where the length is `n + 1`, and so is an
  `i : fin n`. `xs[0]` for the length `n` is `unsupported expression`.
- A difference with an input is `unsupported type`, and so is a sum whose numbers
  no word holds.

### Reading the index of a use

Ask the [settling filter](README.md#run-the-filters-by-hand) for `I` on
the same checked image and tree as for `C`. Given this source, including
the line break between the two declarations,

```lyren full
let env.core.(array.(array), num.(nat, u8))

let shape := {n @ 0 : nat} -> array u8 (n * n) -> array u8 n

let target :=
  | (f : shape) (x : array u8 16) -> f x
```

the reply is

```text
accepted
use@110 n@14 = 4
```

The `f` at byte 110 uses the `n` bound at byte 14. Its input has length
16, so `n * n = 16` fixes `n` at 4. Both offsets count bytes from zero.
The same binder can have a different value at another use.

After acceptance, the filter reads the index rows used by request `E`
in check order, one line per parameter and use. These include values
written in braces. A value may still name an outer parameter, as in
`k + 2`. A value without a complete spelling in 511 bytes appears as `?`.
The rows give the result of inference. They do not record the steps
that led to it. On any other verdict the reply is exactly that of `C`,
even if the checker already knows the indexes of earlier uses.

### Reading the argument equations

Ask the checker for `M` and the [settling filter](README.md#run-the-filters-by-hand)
for `J`. Here the first input gives the area and the second gives one side.

```lyren full
let env.core.(array.(array), num.(nat, u8))

let shape :=
  {n @ 0 : nat} -> {m @ 0 : nat} -> array u8 (n * m) -> array u8 m -> array u8 n

let target :=
  | (f : shape) (x : array u8 12) (y : array u8 3) -> f x y
```

```text
accepted
use@160 m@33 = 3
use@160 n@16 = 4
use@160 argument@162 m * n = 12
use@160 argument@164 m = 3
```

Read the last two rows together. The length of `y` fixes `m` at 3, so
the length of `x` requires `3 * n = 12`. The checker can put factors
in a different order from the source. The offsets name the call and
the argument, in bytes from zero.

After the reply of `I`, [index_arguments.lyr](index_arguments.lyr) walks
direct calls to names. On the left are the callee's parameters. On the
right are lengths or `fin` bounds from the arguments. A name on the right
carries its binder offset, so `n + 1 = n@85 + 3` has two different variables.
For an array literal the filter counts the elements. A row ending in
`given@94 n` points at the label of an explicit argument such as `{n := 2}`.

These rows show the equalities visible in the checked unit. They can
include redundant inputs and give no order of solver steps. The filter
skips an equation if either side lacks a name it needs or the whole
equation exceeds 511 bytes. An image without marks gives just the reply
of `I`. A refusal gives only the verdict of `C`.

### Which argument fixed the index

Ask the checker for `K` and the settling filter for `J`. A third array
gives a length the checker can already predict.

```lyren full
let env.core.(array.(array), num.(nat, u8))

let shape :=
  {n @ 0 : nat} -> {m @ 0 : nat} -> array u8 (n * m) -> array u8 m -> array u8 n -> u8

let call :=
  | (f : shape) (x : array u8 12) (y : array u8 3) (z : array u8 4) -> f x y z
```

```text
accepted
use@181 m@33 = 3
use@181 n@16 = 4
use@181 argument@183 m * n = 12 [solves later]
use@181 argument@185 m = 3 [solves]
use@181 argument@187 n = 4 [confirms]
```

The first equation waits. The second fixes `m`, and retrying the first
gives `n`. The third checks that answer. If the length of `z` is 5,
the call fails even though the checker already found both values.

| Role | What the checker did |
| --- | --- |
| `[solves]` | Assigned an unknown from this equation. |
| `[confirms]` | Checked the equation with the values already available. |
| `[solves later]` | Assigned an unknown after retrying this equation. |
| `[confirms later]` | Checked known values on a retry. |
| `[joint]` | Combined two equations to assign an unknown. Both get this role. |
| `[waited]` | Queued the equation without recording a more specific role. |

For example, `m + n = 16` and `m + 2 * n = 21` together give `n = 5`.
Both rows say `[joint]`. Two copies of the same product can instead
show different roles because the checker retries the newest one first.

The [trace](index_trace.lyr) records what happened on this run. Changing
the order of arguments can change the roles. A confirmation alone says
nothing about whether an argument can be removed. The rows retain their
source order. An explicit index and an equation without a recorded origin
keep the spelling of `J` with `M`.

### Matrix dimensions

The result of a call meets its expected type before the arguments are
checked. Ask for `K` and `J` on this [matrix product](../.x/tests/inference/indices/products.lyr).

```lyren
let env.core.array.(array)
let env.core.num.(f32, nat)

let product :=
  {m @ 0 : nat} -> {k @ 0 : nat} -> {n @ 0 : nat} ->
    array (array f32 k) m -> array (array f32 n) k -> array (array f32 n) m

let target :=
  | (matmul : product) (a : array (array f32 4) 3) (b : array (array f32 8) 4)
    : array (array f32 8) 3 ->
    matmul a b
```

```text
accepted
use@273 n@52 = 8
use@273 k@35 = 4
use@273 m@18 = 3
use@273 result[1] m = 3 [solves]
use@273 result[2] n = 8 [solves]
use@273 argument@280 m = 3 [confirms]
use@273 argument@280[2] k = 4 [solves]
use@273 argument@282 k = 4 [confirms]
use@273 argument@282[2] n = 8 [confirms]
```

The expected matrix has three rows and eight columns. These counts fix
`m` and `n`. The four columns of `a` fix `k`, which the four rows of `b`
confirm. Remove the result annotation and the rows of `a` fix `m`, while
the columns of `b` fix `n`.

Read `[1]` as the outer length and `[2]` as the length of each row.
The outer argument keeps its original label without a number in brackets.
A `fin` in an array contributes its bound at the next dimension.
`result` refers to the type expected at this call, which can come from
a surrounding expression. The offset after `use@` points to the call.
A product in the result can wait for a factor from an argument.
Only direct calls with printable equations have these rows. See the
[trace format and limits](README.md#index-trace-format) for the two
versions of the checked image.

### Why a length fails

The checker reports the constraint that remains after cancellation.
For `2*n + 1 = 6`, it is 5 that must be a multiple of 2. For `n*n = 15`,
the target must be a perfect square. Both failures point at the argument.
The [reason](README.md#reasons) carries these numbers as decimal fields
in request W. Request C keeps the rule and offset.

A product can wait for more information. For `n*m = 12`, another argument
of length `m = 3` gives `n = 4`. Without it the product blocks inference.
For `n*0 = 0` every natural number fits, so the call is ambiguous. An
explicit argument such as `split {n := 4} xs` can supply a missing factor.
For `n*n = k` with arbitrary `k`, the checker needs a square length such as
`j*j` to recover `j`.

See the [affine cases](../.x/tests/types/indices/sums.lyr),
[squares](../.x/tests/inference/indices/squares.lyr),
[systems](../.x/tests/inference/indices/systems.lyr) and
[editor sessions](../../tests/compiler/lsp/next_fixes.lyr).

## Functions for every length

An input of a function may ask for a function that takes every length, as another one
may ask for every type, see
[polymorphic inputs](declarations.md#polymorphic-inputs):

```lyren full
let env.core.(array.(array), num.(nat, u8, u32))

let both : ({n : nat} -> array u8 n -> u32) -> u32 :=
  | f -> f [1, 2, 3] + f [4]
```

Each use of `f` finds its own `n`, and `f {n := 3}` gives it. A function for arrays of
three elements alone does not fit. The generator has no instance for such an input yet.
