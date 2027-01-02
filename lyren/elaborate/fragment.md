# Fragment

A unit is a sequence of declarations, and each name is visible in the
whole unit. A declaration is checked on first use, so a clause can call a
later declaration. A use of a declaration whose check is still running
is recursive, and only a declaration with a written signature may be
used that way.

| Declaration | Meaning |
| --- | --- |
| `let handle := new u32` | A nominal type. `handle 1` constructs one. |
| `let retry_count := new u8 with \| () -> 3 \| (n : u8) -> n` | A nominal type built only by its constructor clauses. |
| `let token := \| (n : nat) -> new u32` | A nominal type for each number `n`. `token 2 (u32 3)` constructs a `token 2`. |
| `let alias := retry_count` | The same nominal type and constructors. |
| `let word := u32`, `let maybe := option` | A transparent alias of a scalar type, so `word 3` is `u32 3`, or of a [constructor](declarations.md#higher-kinds), so `maybe u8` is `option u8`. |
| `let quad := simd f32 4`, `let row := array u32 64` | A transparent alias of a [vector](lanes.md) or an array with all its inputs. The count is a numeral or a constant that is one. |
| `let small := refine u32 (\| x -> x < 10)` | A [refinement](refinements.md): the `u32` values for which the predicate has a proof. |
| `let step : type := u32 -> u32` | A transparent alias of a function type, effects included. It names no type parameter and no region, which are unsupported `generic` and `region`, and as a value it is unsupported `type`. One such as `{a : type} -> a -> a` is the type of a [polymorphic input](declarations.md#polymorphic-inputs). |
| `let f := \| (x : t) : r -> body` | One clause with typed inputs. |
| `let subtract := \| (x y : u32) -> x - y` | One clause with two inputs of the same type. |
| `let shape := \| a -> ( \| leaf a \| empty )` | A sum with a type parameter. It may have none or several. Each constructor has no payload or one, which may be a product. |
| `let size : option a -> u32 := \| none -> 0 \| some x -> 1` | [Clauses by pattern](declarations.md): one function that matches its input. |
| `let same := \| (x : a) : a -> x` | A generic function: its one clause introduces the type parameter `a`, which each use instantiates. |
| `let same : a -> a := \| x -> x` | The same with a written signature, which introduces `a` for the whole declaration and gives `x` its type. A [binder](declarations.md) in braces, as in `{item : type} -> item -> item`, may give a longer name. |
| `let run : (a -> b / e) -> a -> b / e := \| f x -> f x` | A function that passes on the effects `e` of the one that it takes. |
| `let describe := \| (m : meters) -> 1 \| (s : seconds) -> true` | An overload set: one candidate per head of the first input, selected by it. |
| `let v : t := e` | A value, also where `e` is `(x := 1, y := 2)`, which declares a record without `: t`, see [products](products.md). Top-level initialization has no effect. |
| `let env.std.default.(default)` | Imports `default`, which no module of the unit has to declare. |
| `let env.std.sized.(len)` | Imports the [general `len`](slices.md#general-length) of slices, arrays, vecs and texts. |
| `let env.std.cpu`, `let env.std.cpu.(avx2, has)` | Import the test for a [feature of the processor](features.md). |
| `let env.module := env.std.option` | Closes the module of the declarations before it, see [modules](modules.md). |
| `let env.std.option.(some, map)`, `let env.std.option` | Import names of a closed module, or the module itself for `option.map`. |
| `let {pub} seconds := new u32` | A public binding. Its interface may name only public declarations, see [binding scopes](README.md#binding-scopes). `{self}` is the scope of a binding without one. |
| `let size := (width : u32 := 3, height : u32 := width,)` | A record: a nominal type over labeled fields, each with an optional initializer. |
| `let order := \| a -> (compare : a -> a -> u32, name : string)` | A record with a type parameter. It may have several, and a call may read a function from a field, as `o.compare x y`. |
| `let wire_header := layout packed header` | The explicit packed layout of the record `header`: a different type with no implicit conversion. |
| `let c_header := layout c header`, `let line := layout (align 64) header` | The record laid out as in C, and aligned to a power of two: see [explicit layouts](layouts.md#explicit-layouts). |

A type is `bool`, an integer type, a floating type, `str`, `string`, `bytes`,
`()`, a [product](products.md) `(t, u)` or `(t,)`, a nominal type, `option t`,
`result t e`, `(t | e)`, `never`, which has no value, `ref t`, `mut t`, `cell t`,
`atomic t`, `array t n`, `slice t`, `slice t n`, `box t`, `vec t`, `ptr t`,
`ptr_mut t`, a declared sum with its argument, `provider`, `fin n`,
`layout packed t`, `layout c t` or `layout (align n) t` for a record `t` or a
function `a -> b`. `ref {r} t` and `mut {r} t` name the region of a loan, which
the effect `state r` may name after it.
A function may name the effects of the call that saturates it after its
result: `a -> b / log`. The effect names are `log`, `state`, `state r`,
`async`, `fail`, `fail e`, `diverge`, `random`, `alloc`, `unsafe`, `sync`, `io`,
`fs.read`, `fs.write`, `process` and `clock`, and a row names several, as in
`a -> b / log, fail`. The [operations of the host](host.md) request `random` and the
last five. The prelude
supplies `true`, `false`, `some`, `none`, `ok : t -> result t e`,
`err : e -> result t e`, `inl : t -> (t | e)`, `inr : e -> (t | e)`,
`cell : a -> cell a`,
`cell.set : ref (cell a) -> a -> () / state`, with all their arguments
`cell.get : ref (cell a) -> a / state`, for an `a` that copies, and
`cell.replace : ref (cell a) -> a -> a / state`,
`mem.replace : mut a -> a -> a / state`, `mem.swap : mut a -> mut a -> () / state`, `str.len`, `str.get`, `str.slice`,
`str.bytes`, `str.from_utf8` and `string.view` on [texts](../.x/spec/14-data.md#operations-of-the-prelude),
`string.copy : str -> string / alloc, fail oom`, whose result
[keeps no loan](../.x/spec/14-data.md#literal-ownership),
`atomic.new`, `atomic.load` and
the other operations on [atomic cells](atomics.md),
`log : string -> () / log`, whose call reads a `str` too, and with an import of
`env.core.io` `print` and `println` of the same type and `debug : a -> a / log`,
`fail : a -> b / fail a`, which
raises its input and never returns, a constructor for each integer type, such as
`u8 : u8 -> u8` in `u8 3`, the constructors `f32 : f32 -> f32` and `f64 : f64 -> f64`,
`checked.add`, `overflowing.add` and `saturating.add` on two integers of one type and
the same forms of `sub` and `mul`, `ieee.equal` and `bits.equal` on two numbers of one
floating type, [`fma`](rules.md) on three, [`sqrt`](../.x/spec/15-numeric.md#square-root)
on one `f32` or `f64`, `bits.u32`, `bits.u64`, `bits.f32` and `bits.f64`, which join a
number and its bits, the storage words `box` and
`box.init : a -> box a / alloc, fail oom`, `arena : u32 -> provider` and `alloc`, which
makes a handler of a provider, the types and constructors `oom`, `zero_divisor`,
`bounds`, `invalid_shift`, `out_of_range` and `stack_full` of [what these fail with](effects.md), the
members of `ptr`, see [raw pointers](pointers.md), the failure handler `attempt` and the
boundary `unsafe`. The integer types are `u8`, `u16`, `u32`, `u64`, `u128`, `i8`, `i16`,
`i32`, `i64` and `i128`, and `u<width>` and `i<width>` for any other width from 1 to
65535, as in `u24 3` or `i7 (-64)`. Each width and sign is a type of its own. The
floating types are `float 16`, `float 32`, `float 64` and `float 128`; `f32` and `f64`
are short names of the middle two. `fast f32` is another type, and so is `fast` of each
of the four, see the [rules](rules.md).

An implicit input `{e : effect}` binds an effect variable, which a
function type in the same clause may name: `(f : a -> b / e)` and the
result `: b / e` or `: b / log, e`. The variable takes no argument. A
signature binds one for each unbound letter after a slash, as
[declarations.md](declarations.md) says. A row may hold several variables, the
states of several regions and several types of failure, as in
`/ log, state r, fail u8, fail u16, e`.

An expression is a name, a number, a string, an application, also with
[type arguments](declarations.md#higher-kinds) in braces, a pipeline
`x |> f a`, a sum, difference or product `a + b`, `a - b` or `a * b`, a
quotient `a / b` of floating numbers, a bit operation `a & b`, `(a | b)`,
`a ^ b` or `~a`, a shift `a << 3` or `a >> n`, a division
`div a 3`, `mod a 3`, `quot a 3` or `rem a 3` by one that is not zero or by
[an input](rules.md), an array `[7, 5, 12]`, its element `xs[i]`, its slice
`xs[a..b]`, or `mut xs[a..b]` for an exclusive one, a comparison
with `<`, `>`, `≤` or `≥`, a conjunction `a ∧ b`, a disjunction `a ∨ b`, a
negation `¬a`, the decision `decide_bool (a = b)` or, right behind `match`,
[`decide (a = b)`](propositions.md#decisions), `()`, a parenthesized
expression, a product `(a, b)` or `(a,)`, a sequence `(a; b)`, a clause value
such as `(| (h : ref handle) -> true)`, a future `future e`, `join (f, g)` or
`race (f, g)`, a task `spawn f`, the postfix await `f.await`, the propagation
`e?` of a result, a field projection `p.name`, a match, a handler scope
`with h (e)` or a [layout query](layouts.md#layout-queries). An arm's pattern is a name
for what it matches, `_`, `none`, `true`, `false`, `some p` with a pattern `p` for the
payload, as in `some (some n)` or `some none`, `ok p` or `err p` for a result,
[`box p`](guards.md#the-pattern-of-a-box) for a box, `()` for unit,
a numeral such as `0xff` or `(-5)` for a subject of an integer type, a
constructor of a declared sum with a pattern for its payload, a pattern
`(p, q)` or `(p,)` for each component of a product, or a record pattern such as
`(width := w, height := _)`, and parentheses change none of them. A type may
follow a pattern, as in `(n : u32, _)`, and has to be the type there. Any arm
may have a guard, whose condition may also state an equality `x = y` or join
such statements with `∧`, `∨` and `¬`. The ASCII spellings `<=`, `>=`, `&&`,
`||` and `!` mean the same. A subject that is a `ref` or `mut` loan matches a
name, which binds the loan. Any other pattern looks
[through the loan](guards.md#patterns-through-a-loan), and a name
below it is a loan of its part, or the part itself where that copies.

[Postfix await](../.x/spec/02-language.md#stage-boundaries-and-partial-application)
needs its own receiver. In `x |> f.await`, the future holds the function.
In `(x |> f).await`, the function returns the future. Neither `x |> .await`
nor `x |> (.await)` supplies that receiver. The checker rejects both at the
dot. [INF.PIPE.109–114](../.x/tests/inference/pipelines/effects.lyr) use
inferred futures. INF.PIPE.016–020 check the same boundaries with written
types. In a type annotation, `future t` names a future that yields `t` with
an empty latent effect row. Awaiting it still requires `async`. A future
that logs when polled cannot flow into this type. See INF.PIPE.122–125
for a call, a second await, a latent effect mismatch and a captured loan.
[Native calls](../generate/README.md) specialize a written future input
for its code and captures. INF.PIPE.126 passes two different futures to
the same function.

A stage of a pipeline may be a clause value that names locals, as in
`x |> (| y -> y + z)`. The input runs first. Where it is more than a name, no
local of the clause value may be mutable, and none that the clause value would
take may stand in the input too ([steady_stage](arguments.lyr)). That is still
`unsupported expression`, and a name for the input helps.

[layouts.md](layouts.md) has the rules for explicit layouts and layout queries.
