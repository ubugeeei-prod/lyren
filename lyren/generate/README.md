# Next-dialect code generation

This library translates a complete next-dialect unit from the
[syntax library](../syntax/) to S0 source, which C0 compiles to B0 and
the native backends to machine code. It covers the fragment that
[construction in place](../.x/spec/25-placement.md) needs: recursive
sums, constructors, functions of typed inputs that may call
themselves, local bindings, integers of 8, 16, 32, 64 and 128 bits, `bool`,
unit, providers as values, preallocated providers and the
[first-class handlers](../.x/spec/28-computation.md#handler-values)
`alloc p` and `attempt` with their scopes `with h (e)` and
`let _ := with h;`. The generated program requests each payload slot
from the selected provider, in evaluation order, and undoes what it
holds on every failure. The [next-dialect checker](../elaborate/)
reads only a part of this fragment, for one no function that calls itself
without a written signature, so the generator resolves it itself and refuses
everything else.

`alloc.in p e` is the earlier stage spelling of `with (alloc p) (e)`.
[placement.jsonl](../.x/tests/placement.jsonl) still uses it, and it
lowers the same way.

The generator does not parse. The checker's parse filter writes a tree
image and the generator loads it, so its units carry only the parser's
arena. Generation runs in two filters, since one unit would not fit C0: the
collect filter reads the image and writes the table of the unit's
declarations, and the generator reads the image and that table and
writes the program. The lists [collect.files](collect.files) and
[generate.files](generate.files) [name their files](../elaborate/README.md#add-a-file).
Both start with the parser's arena, the tree loader and [shared.files](shared.files):
[arena.lyr](arena.lyr), which holds the registers, tables, limits and
verdicts, [names.lyr](names.lyr), which finds names and reads numerals and the
prelude's words, [declarations.lyr](declarations.lyr), which reads written types,
[rows.lyr](rows.lyr), which keeps what type parameters stand for,
[applied.lyr](applied.lyr), which makes the instances of sums with type parameters,
[products.lyr](products.lyr), which keeps the types of tuples and records,
[composed.lyr](composed.lyr), which reads the types of cells, arrays and `fin`s,
[indices.lyr](indices.lyr), which computes the lengths in them,
[usages.lyr](usages.lyr) and [proofs.lyr](../syntax/proofs.lyr), which take erased inputs out,
[letters.lyr](letters.lyr), which reads what a type parameter stands for and
the names of number types, and [report.lyr](report.lyr), which writes the
output and a verdict. These files follow.

| Collect filter | Generator |
| --- | --- |
| [lyren/syntax/text.lyr](../syntax/text.lyr) and [fragments.lyr](../syntax/fragments.lyr) decode a literal's fragments. | [emit.lyr](emit.lyr) writes the output, a text as an S0 literal, and counts frame words. |
| [literals.lyr](literals.lyr) decodes the literals of texts and of `bytes`. | |
| [sums.lyr](sums.lyr) reads the [sums](sums.md), their constructors and fields and finds those that copy. | |
| [reach.lyr](reach.lyr) finds the declarations that `main` needs, and [collect.lyr](collect.lyr) collects their names, reads providers, writes the table and is the filter. | |
| | [expressions.lyr](expressions.lyr) lowers names, literals, groups and sequences, and emits the steps that can fail. |
| | [values.lyr](values.lyr) puts the words of a value in a row and hands on those that a step has no room for. |
| | [tuples.lyr](tuples.lyr) lowers `(e, f)` and an arm that takes every value of a product, and writes the helper that prints one. [owners.lyr](owners.lyr) drops and takes apart those that [own something](owners.md). |
| | [records.lyr](records.lyr) constructs a record and reads its fields. |
| | [options.lyr](options.lyr) lowers `some e` and `none`, finds the type of a `none` and prints an option or a result. |
| | [results.lyr](results.lyr) lowers `ok e` and `err e` of a [result](results.md). |
| | [variants.lyr](variants.lyr) lowers and prints a constructor of a sum that copies. |
| | [constructors.lyr](constructors.lyr) finds the instance of a sum that a constructor belongs to. |
| | [failures.lyr](failures.lyr) lowers `fail e`, `x?` and the result of an attempt. [raised.lyr](raised.lyr) tracks the types that a function raises and passes on those that `attempt e` leaves. |
| | [applications.lyr](applications.lyr) lowers constructors, calls and integer types. |
| | [handlers.lyr](handlers.lyr) lowers handler values, scopes, also those of a function that takes the body, bindings with a handler and `alloc.in`, installs and restores providers and runs what `attempt` protects. |
| | [functions.lyr](functions.lyr) loads the table, types and emits functions and provides `generate_unit`. |
| | [entry.lyr](entry.lyr) finds `main`, writes the entry of the program and decides which value it prints. |
| | [recursion.lyr](recursion.lyr) finds the functions that call each other and writes each such group as one S0 function. |
| | [instances.lyr](instances.lyr) finds or makes the instance of a generic function that a call needs. |
| | [closures.lyr](closures.lyr) makes function values, holds what they need and applies them. |
| | [arrows.lyr](arrows.lyr) matches a function value with the arrow that is written for its place, or leaves it open for a [polymorphic input](polymorphic.md). |
| | [stored.lyr](stored.lyr) reads the arrow of a [place that keeps functions](stored.md), and [dispatch.lyr](dispatch.lyr) puts them there and calls them. |
| | [futures.lyr](futures.lyr) lowers `.await`, which runs what a future retains. |
| | [regions.lyr](regions.lyr) tracks which providers a value reaches and opens and closes local providers. |
| | [boxes.lyr](boxes.lyr) lowers `box e` and the direct initializer `box.init e`. |
| | [matches.lyr](matches.lyr) lowers matches on an integer, a text, a bool, an option, a result, a product or a sum, read in place or consumed, one group per arm. |
| | [given.lyr](given.lyr) gives the arms of a match what one of them moves from outside. |
| | [taken.lyr](taken.lyr) finds the owners that clauses take and lowers the unit again. |
| | [patterns.lyr](patterns.lyr) checks the patterns of a bool, an option, a result, a product or a sum and binds an arm's names. |
| | [decisions.lyr](decisions.lyr) decides between arms that look inside a payload. |
| | [comparisons.lyr](comparisons.lyr) lowers `<`, `>`, `<=` and `>=` of integers, `&&`, `\|\|` and `!`, `decide_bool` of an equality and the guards of match arms. |
| | [bits.lyr](bits.lyr) lowers `&`, `\|`, `^`, `~`, `<<` and `>>` of integers and writes the helpers they call. |
| | [integers.lyr](integers.lyr) gives a numeral the type it is checked against and lowers what integers beside `u32` need. |
| | [conversions.lyr](conversions.lyr) lowers an integer type applied to a number, as the checker proved it. |
| | [wide.lyr](wide.lyr) reads the numerals of numbers of more than one word and lowers what these numbers need. |
| | [helpers.lyr](helpers.lyr) lists the functions that the operations of long integers call, and writes each once. |
| | [bounds.lyr](bounds.lyr) writes those that add, subtract and multiply. |
| | [floats.lyr](floats.lyr) rounds the numerals of an `f32` and an `f64` with [literals.lyr](../interpret/literals.lyr) of the evaluator, which joins after it, and lowers `+`, `-`, `*`, `/`, `fma`, the orders, `ieee.equal` and `bits.equal`. `bits.u64 x` and its siblings give the variables of the number another type. |
| | [division.lyr](division.lyr) lowers `div`, `mod`, `quot` and `rem` of integers. |
| | [overflow.lyr](overflow.lyr) lowers `checked.add`, `overflowing.add` and `saturating.add` of integers and the same forms of `sub` and `mul`. |
| | [cells.lyr](cells.lyr) lowers `cell e`, `cell.set` and the loans of a cell, and writes the helpers they call. |
| | [host.lyr](host.lyr) calls the [operations of the host](../elaborate/host.md), which [host_words.lyr](../elaborate/host_words.lyr) lists, and finds the `exit` of a `main`. [requests.lyr](requests.lyr) does so for [those of the program](../elaborate/handlers.md#in-native-code) and finds their handlers, [leaving.lyr](leaving.lyr) for one that never comes back, and [settled.lyr](settled.lyr) for what a clause does after the rest. |
| | [pointers.lyr](pointers.lyr) lowers the members of `ptr` and keeps the locals that they write. |
| | [arrays.lyr](arrays.lyr) lowers `[x, y]` and `xs[i]` and writes the helper that prints an [array](arrays.md). |
| | [slices.lyr](slices.lyr) lowers `xs[a..b]`, [octets.lyr](octets.lyr) `bytes`, `slice.len` and `slice.get`, and [vectors.lyr](vectors.lyr) what a program does with a [vector](vectors.md). |
| | [writes.lyr](writes.lyr) lowers `xs[i] := e;` and `mut xs[a..b]`, and [storage.lyr](storage.lyr) lowers `stack.array t n`. |
| | [texts.lyr](texts.lyr) lowers the operations of `str` and `string.view` and literals with holes. |
| | [evidence.lyr](evidence.lyr) proves an index by the guards around it. |
| | [queries.lyr](queries.lyr) lowers `mem.size_of`, `mem.align_of` and `mem.offset_of` to their numbers, after [extents.lyr](../compiler/layout/extents.lyr) and [layouts.lyr](../elaborate/layouts.lyr), which compute them. |
| | [main.lyr](main.lyr) is the filter. |

Join both units with [join.sh](../../.x/join.sh), as the workspace builder does. The
collect filter reads an image on standard input and writes the table: the bytes `LTD4`,
the numbers of declarations and of declared providers as words, the declaration records,
the name buckets, the numbers of texts and of their bytes as words, the text records,
the text bytes, the product types of the constructors' fields and the types that the
parameters of sums stand for, as they lie in the generator's arena. A recovered tree or
one without declarations gives an empty table, so the generator reports it. The
generator reads a request byte, the image and the table, and prints the program. What
request `E` of the [settling filter](../elaborate/settle.lyr) wrote for the same unit
may follow the table. It names the types that the checker found for numerals, the
records that products make, the conversions whose numbers fit and the lengths of calls.
Without it a numeral that no written type meets is a `u32` and only a conversion of a
number to its own type runs, and a unit whose `main` needs a refinement is an
`unsupported declaration`. Either filter prints one verdict line instead and traps, so
no partial table or program escapes, and a verdict of the collect filter is the
generator's: the first verdict wins, as in one filter. The request names the build
restriction: `G` none, `H` `no_heap`, `A` `no_alloc`. `V` has none, and its program also
prints main's value after the outcome, see [Values](#values). These four write the
program of a test. Join [runtime.lyr](runtime.lyr),
[runtime_integers.lyr](runtime_integers.lyr),
[runtime_quotients.lyr](runtime_quotients.lyr), [runtime_utf8.lyr](runtime_utf8.lyr),
[runtime_vectors.lyr](runtime_vectors.lyr), [runtime_events.lyr](runtime_events.lyr)
and the program with one LF between them and compile the result with C0. If the first
line of the program says `with floats`, also join
the files of [floats.files](floats.files) after runtime_quotients.lyr, and if it ends in
`with host` the files of a [recorded run](../interpret/record.md#who-reads-it) before
the program. `P` has no restriction either and writes the program of a user, which joins
[another runtime](program.md). A malformed image, table or answer of `E` is an
unsupported tree, and a table's links are not checked, as an image's are not.

```text
$ printf I | cat - unit.lyr | parse > unit.image
$ collect < unit.image > unit.table
$ printf C | cat - unit.image | elaborate > unit.checked
$ printf E | cat - unit.checked unit.image | settle > unit.solved
$ printf G | cat - unit.image unit.table unit.solved | generate > program.lyr
```

A unit whose group line ends in ` comptime` first goes through request `K`
of the [evaluator](../interpret/stages.md), which puts
the values of its `comptime` expressions into the image that both filters
read. The collect filter refuses an image that still has one as an
`unsupported expression`.

```text
$ printf K | cat - unit.image | interpret > unit.staged
```

## Example

The chapter's tree, with a counting arena of three slots:

```lyren
let tree :=
  | a -> (
    | leaf a
    | node (tree a, tree a)
  )

let sample :=
  | -> node (leaf 1, leaf 2)

let r := arena 3

let main :=
  | -> with (alloc r) (sample ())
```

`sample` becomes this function. Both leaves are built before the parent
requests its slot, and a failed request drops the fields it held right to
left. A comment names the constructor of each request, so the layout and
tag codes that `slot_place` takes need no lookup. A name of S0 has only
lowercase letters, digits and underscores. So a function with another name, as
`readFile` or `α`, is `lrx_` and the offset of that name.

```lyren
let lr_sample :=
  | (m : bytes) : (u32, u32) -> (
    // leaf
    let (v1, v2) := slot_place m 1 0 1 0;
    match v1 with
      | 1 -> (1, 0)
      | _ -> (
        // leaf
        let (v3, v4) := slot_place m 1 0 2 0;
        match v3 with
          | 1 -> (
            let _ := slot_drop m v2;
            (1, 0)
          )
          | _ -> (
            // node
            let (v5, v6) := slot_place m 15 1 v2 v4;
            match v5 with
              | 1 -> (
                let _ := slot_drop m v4;
                let _ := slot_drop m v2;
                (1, 0)
              )
              | _ -> (
                (0, v6)
              )
          )
      )
  )
```

The program prints `r+1`, `r+2`, `r+N`, `heap 0` and `success`. With
two slots it prints `r+1`, `r+2`, `r!N`, `r-2`, `r-1`, `heap 0` and
`fail oom`.

A function that writes its result type may call itself, and functions may
call each other:

```lyren
let build :=
  | (n : u32) : tree u32 -> match n with
    | 3 -> leaf 3
    | _ -> node (leaf n, build (n + 1))
```

With seven slots in `r`, `with (alloc r) (build 0)` prints `r+0`,
`r+1`, `r+2`, `r+3`, then `r+N` three times, each parent after its
children. With five, the second parent fails, and each call drops what
it holds: `r-N`, `r-3`, `r-2`, then `r-1` and `r-0`.

## Values

The [next-dialect checker](../elaborate/) and the
[reference evaluator](../interpret/) read a program whose `main` takes
unit. The same image runs natively:

```lyren
let add :=
  | (a : u32) (b : u32) : u32 -> a + b

let main :=
  | () -> add 2 3
```

```text
$ printf C | cat - add_call.image | elaborate > add_call.checked
$ printf C | cat - add_call.checked add_call.image | settle
accepted
$ printf R | cat - add_call.image | interpret | observe
entries 0 body - drops - value 5
$ collect < add_call.image > add_call.table
$ printf V | cat - add_call.image add_call.table | generate > add_call.s0
```

A unit input binds nothing and takes no parameter, so `lr_main` takes
the machine alone. Request `V` ends the entry with a report:

```lyren
let main :=
  | (_ : u32) -> (
    let m := machine_new 0;
    let (outcome, result) := lr_main m;
    let _ := machine_finish m outcome result 0;
    report_word m outcome result
  )
```

The program prints `heap 0`, `success` and `value 5`. A value is reported as
the evaluator prints it, an integer in decimal, a bool as `true` or `false`,
unit as `()`, text between quotes, as `value "hello Lyren"` for RUN.UNIT.002,
an option as its constructor applies, `none`, `some 3` or `some (some 3)`, a
result as `ok 7` or `err "zero"`, a tuple as its parts between parentheses,
`(74, (true, ()))` or `(3,)`, a record with its name and labels,
`point (x 3, y 4)`, and an array as its literal, but only after a success. A
value of another type has no report yet, so `V` leaves such a `result`
unsupported. No request makes a product with labels, as `(a := 1, b := 2)`. Requests
`G`, `H` and `A` print no value, and the programs they give are the same as before `V`
existed.

The evaluator's [panic-free fallback](../.x/tests/execution/interpret/panic_free_fallback.lyr)
matches an option of a word, and its `payload none` reports `value 0`
natively too. An option is a value, never a slot:

```lyren
let lr_payload :=
  | (m : bytes) (v1 v2 : u32) : (u32, u32) -> (
    match v1 with
      | 2 -> (
        (0, v2)
      )
      | _ -> (
        (0, 0)
      )
  )
```

Its input `o` is the parameters `v1`, the tag, and `v2`, the payload,
and the arm `some x` reads `x` from `v2`, as [Lowering](lowering.md)
describes for options.

## Fragment

| Declaration | Meaning |
| --- | --- |
| `let t := \| a -> ( \| c a \| d (t a, t a) )` | A sum with any number of type parameters, at [any types](sums.md#type-parameters). |
| `let f := \| -> body` | A nullary function. |
| `let f := \| () -> body` | A function of the unit input, which binds nothing. |
| `let f := \| (p : provider) (t : tree u32) -> body` | A function with typed inputs. |
| `let f := \| (n : u32) : tree u32 -> body` | A function that writes its result type, so a call may lead back to it. |
| `let f : u32 -> string := \| n -> body` | A function whose signature types its one clause, so a call may lead back to it too. |
| `let same := \| (x : a) : a -> x` | A generic function, written once for each set of types that calls use it at. |
| `let apply := \| (f : a -> b) (x : a) : b -> f x` | A function that takes one, written once for each function that calls pass it. |
| `let r := arena 3` | A preallocated counting provider with three slots. |
| `let header := (magic : u32, flags : u8 := 0)` | A record, whose fields hold what a part of a tuple may. |
| `let word := u32`, `let start := next` | Another name for a type, a function or a value. |
| `let positive := refine u32 (\| x -> x > 0)` | A [refinement](../elaborate/refinements.md), another name for its carrier. The predicate leaves no code. |
| `let limit : u32 := next 5` | A value without effects, which a use computes where it stands. |
| `let port := new u16` | A type of its own around what a part of a tuple may be. |
| `let wire := layout packed header` | A type that a layout query may name. No value of it is lowered yet. |
| `let main := \| () -> body` | The entry, a function of no input or of the unit input. |

Any of these may have a [module](../elaborate/modules.md) of its
own and write its binding scope, as `let {public} f := ...` does.

An input's type is `u8`, `u16`, `u32`, `u64`, `u128`, `i8`, `i16`, `i32`, `i64`, `i128`,
`f32`, `f64`, `float 32`, `float 64`, `bool`, `str`, `string`, `option t`, `provider`, a
cell `cell t`, a box `box t` of a number, an enumeration or an owner, or a declared sum,
applied or not, or the input is `()`, which matches unit. A loan is `ref t` or `ref {r}
t`, or `mut t` of anything but a cell. The prelude's other types take no argument, so
`str u32` is unsupported, as the checker reads it. A `u64`, an `i64` and an `f64` take
two words, a `u128` and an `i128` four, an option one more than what it holds, unit none
and any other input one, and each input starts within the first 14 words of a function.
The types `array t n`, `slice t` and `fin n`, the literal `[x, y]`, the index `xs[i]`
and the range `xs[a..b]` have [a page of their own](arrays.md), and so have [`result t
e`, `ok x`, `err x`, `fail e` and `x?`](results.md) and [`vector t`](vectors.md).

The parts of a tuple type, `(t, u)` or `(t,)`, and the fields of a record, as `let point
:= (x : u32, y : u32)`, are numbers, `bool`, `()`, `str`, `string`, options, results,
tuples and records of these, in at most 15 words. An option takes one word for its tag
beside those of what it holds, which may be the same types. An input may name the parts:
`((x, y) : (u32, bool))` and `(x : u32, y : bool)` write their types, and `(x, y)` or
`(x := a, y := b)` has those of the signature. A loan `ref t` of a type that copies, as
a word or a record is, takes a copy, and so does `mut t` unless `t` is a number or a
bool.

A letter that no declaration names, as `a` in `(x : a)`, is a type parameter in
the inputs, the result and the signature of a function with one clause. It
stands for a number type, `bool`, `str`, `string`, unit, `provider`, an option,
a tuple, a record, a sum, a box or a cell, as the argument tells. In `option a`
it stands for what an option may hold. The parts of a tuple may name several, as
in `(a, b) -> (b, a)`. `cell a` needs an `a` that an earlier argument gave its
type, as in `(x : a) (c : ref {r} (cell a))`. See [instances](lowering.md) for
how a call chooses. Each instance is typed at its own types, and a generic
function that nothing calls is not typed at all. So a body that holds at one
type only, as the one of `let inc := | (x : a) : a -> true` at `inc false`,
passes here, and only the checker rejects it.

An input whose type neither the clause nor a signature writes, as `n` in
`(| n -> n * 3)` or `let double := | n -> n + n`, has the type that an arrow says
where the function meets one, as `u32` for `(f : u32 -> u32)`, and that of the
argument otherwise. The argument alone tells no type that owns storage, since only
the checker knows whether the body takes the value or borrows it.

An input whose type is an arrow, as `(f : u32 -> u32)`, takes a function value:
the name of a function, a clause in parentheses, as `(| (x : u32) -> x + k)`, or
a call with too few arguments, as `add 4`. A result, a binding, an arm of a match
and the end of a sequence may be one too, and a local or an expression in
parentheses is applied like a function. [Function values](lowering.md) says what
one may hold and what is unsupported.

`future e` runs nothing and is a value as a clause without an input is. `f.await`
runs its `e`, as in `let later := future (log "body"; k + 1); later.await`. See
[futures](lowering.md).

`with scope (e)` runs `e`, and `fork f` in `e` gives the scope the future `f` to
run, as in `with scope (let a := fork (future (f 1)); a.await)`. The awaits of tasks
and the end of their scope run them, one after the other. `join (f, g)` and
`race (f, g)` make one future of several futures and tasks. See
[tasks and joins](lowering.md) for which ones are unsupported.

`with unsafe (e)` runs `e`, which may read and write through pointers, as `ptr.read p`
and `ptr.write p 7`. See [pointers](lowering.md).

A signature is an arrow from each input's type, `()` for a unit input, to the
result, as `string -> string` for `| (t : string) -> body`. An input that is a
name alone and a clause that writes no result have the types of the signature,
which the parse filter put into the image. The collect filter compares the
signature with what the clause writes, and the generator checks the body
against the result, so `let f : u32 -> string := | x -> x` is rejected for type
at the body, where the checker rejects it too. The result may name the effects
`log`, `state`, `state r`, `fail e`, `async`, `diverge`, `alloc`, `unsafe`, those of
the [host](../elaborate/host.md) and effect parameters, one or several, as in
`ref {r} (cell u32) -> u32 / log, state r` or `(a -> b / e) -> a -> b / e`. The
generator only takes the type of a failure from them: the checker decides
whether the body stays within them. A signature that differs from its clause,
one with another effect, one of several clauses without a pattern and one of
anything but a function are unsupported. When such a signature names a type
parameter, only a use of its function is, as of
`uncurry : (a -> b -> c) -> (a, b) -> c`. So a unit may join a library for the
functions whose types are read here. One with `{n : nat}` has an instance for
[each length](arrays.md#lengths-that-a-call-finds), and one with a longer name of a
type, as `item` in `{item : type} -> item -> item`, has none yet, so its use waits.

Every constructor of a sum has no payload, one field or a parenthesized pair of
them, as in `( | nil | cons (a, list a) )`. A sum that names itself, or that holds
one that does, owns a slot. Any other sum copies and requests nothing, so a tuple, a
record, an option, a result, an array and a failure may hold it, and `main` may give
it. The page on [sums](sums.md) says what a field may be and how a value lies.

An expression is an integer literal, a text literal, ordinary, multiline or
raw, whose holes hold an integer or a text, a `string`, `()`, a local, a
declared provider, `c e` or `c (e, e)` for a constructor, `none` and `some e` of a word
`e`, a tuple `(e, e)` or `(e,)`, `log t` of a string `t`, whose value is unit,
`f ()` or `f a b` with every argument and no more,
as `f () 3` for a nullary `f` would apply a word, a pipeline `b |> f a`,
which runs `b` before `a`, `u32 e` of a `u32` `e` and so on for each number type, `a + b`, `a - b`
and `a * b` of two integers of one type, which wrap at its width as
chapter 14 asks, so `0 - 1` is 4294967295 and `i8 100 + 100` is -56,
`checked.add a b`, `overflowing.add a b` and `saturating.add a b` of two
integers of one type and the same forms of `sub` and `mul`, `div a b`,
`mod a b`, `quot a b` and `rem a b`, whose `b` is no numeral 0, a
[layout query](../elaborate/layouts.md#layout-queries) as `mem.size_of t`,
which is a `u64` numeral in the program, `a & b`, `(a | b)`, `a ^ b` and
`~a` of two integers of one type, `a << 3` and, where they have no sign, `a >> 3`
by a numeral below the width,
`a < b`, `a > b`, `a <= b` and `a >= b` of two numbers of one type,
`ieee.equal a b` and `bits.equal a b` of two `f32`s or two `f64`s,
`bits.u32 x`, `bits.u64 x`, `bits.f32 n` and `bits.f64 n`, `true`,
`false`, `a && b`, `a || b` and `!a` of bools, `decide_bool (a = b)` of two
integers of one type or two bools, `cell e`, `cell.set c e`, `cell.replace c e`,
`cell.get c` of one word, `box e`, `box.init e`, the handler `alloc p` for
any provider expression `p`, the handler `attempt`, a scope `with h (e)`
for any handler expression `h`, `alloc.in p e`, a parenthesized
expression or a sequence of `let x := e;` and `let _ := e;` bindings and
discarded expressions that ends with an expression. `let x : t := e;`
checks `e` against the written type `t`, as a body is checked against a
written result, so `let b : bool := 3;` is rejected for type at `3` and
`let s : str := "a";` lends the literal's text. In a sequence,
`let _ := with h;` protects the rest of the sequence with the handler
`h`, as `let _ := with (alloc r);` and `let _ := with attempt;` do, and
`let a := arena 3;` opens a [local provider](lowering.md) for the rest. A match takes an
integer subject and arms, guarded or not: numerals of its type that no
earlier arm without a guard names, then a final `_` or name, which binds
the value for its arm, as in `match k with | 0 -> leaf 7 | n -> leaf n`. A text and a
function take names alone, and so does a loan of anything but a declared sum. A match on
a local of a declared sum or on a loan of one reads it through a shared loan, as in
`match t with | leaf x -> leaf x | node (_, _) -> leaf 0`: each arm
names a constructor of the sum with a pattern for each field, or is a
final `_` or name. The pattern of a field is what its type takes, to any
depth, in parentheses or not: a numeral of one word, `some n`, a pattern for
each part of a tuple or a record, a constructor of its sum, a name or `_`. The
name of a field without a handle binds a copy of its words. A handle's
name takes the field, or the whole sum for a final name, so the match
consumes its subject, as `mirror` does:

```lyren
let mirror :=
  | (t : tree u32) : tree u32 -> match t with
    | leaf x -> leaf x
    | node (l, r) -> node (mirror r, mirror l)
```

A sum that no local holds, such as `find 3` in
`match find 3 with | some x -> leaf x | none -> leaf 0`, is matched the same
way. A match on an option takes `some` with a pattern for the payload, `none`
and a final `_` or name. A match on a bool takes `true`, `false` and a final
`_` or name, one on a result `ok` and `err` with a pattern each, and one on a
tuple or a record a pattern for each part, as `(0, (_, some n))` or
`(x := a, y := _)`, a name or `_`. Any arm of these may have a guard. A
constructor of another type is a type error in any of them and in a match on a
word. Arms are tried in order, so several may name one constructor:

```lyren
let last :=
  | (l : list u32) : u32 -> match l with
    | cons (x, nil)  -> x
    | cons (_, rest) -> last rest
    | nil            -> 0
```

The arms of a bool, an option, a product and a sum must cover every value, or
the match is rejected for coverage where the checker rejects it: `leaf 0`
leaves `leaf 1` over, and `cons (x, nil)` a list of two. A guarded arm
covers nothing. A local that has a constructor's name hides the constructor
in a pattern, as in the checker.
A function, a provider or a sum of that name does not. The prelude gives
`option`, `some` and `none`, unless the unit declares constructors of these
names, as the cases of the
[placement replay](../../tests/compiler/placement/README.md) do.

## Lowering

Every generated function takes the machine and returns a status and a
value. [Lowering](lowering.md) gives the rules: the order of evaluation,
unwinding, calls, matches and handlers.

## Runtime

Every program joins the shared files of a [runtime](runtime.md), which holds the
machine with its slots, texts and providers and checks each drop in a test.

## Verdicts

The first verdict wins and the filter prints it with its source offset,
as in `rejected type@312`. A missing feature or an exhausted limit is
never a rejection, and neither is a recovered tree, since a construct
that the parser does not read yet leaves repairs too. The one exception
is a scope without its body: chapter 28 gives every scope a
parenthesized body, and the parser keeps a missing body where the
handler is not followed by one, as in `with (alloc r)`. Such a tree is
rejected for `syntax` at the first such scope, whatever else the parser
repaired, while `(let x := with (alloc r))`, a binding without the rest
it scopes over, stays an unsupported tree.

A name that no local, declaration or word of this generator gives a
meaning is rejected for `scope`, as `missing 3` is, at the same offset
where the checker rejects it. A word of the
[prelude](../elaborate/words.lyr) that this generator does not read yet,
as `nat` or `await`, is unsupported `name` instead, never out of
scope, and so is an integer type of another width, as `u24`. The parse filter
leaves the code of its prelude word with each name, so a new word is
unsupported here without a list to extend. Only a word that means nothing
where it stands, as `add` alone or `some` as a type, stays out of scope.
A type parameter that no argument gives a type, as `a` in
`let empty := | () : option a -> none`, is unsupported `instance`, and so
is an argument that does not fit what earlier ones gave, as `true` in
`unwrap none true`: the checker may know the type from what surrounds the
call, so the generator does not reject it. A function that an
[import](../elaborate/bindings.md#calls) binds is unsupported `expression`
where a program names it, since no call of foreign code is lowered yet.

| Verdict | Detail |
| --- | --- |
| `rejected` | `scope`, `type`, `ownership`, `effect`, `region`, `syntax` or `coverage` |
| `unsupported` | `tree`, `declaration`, `recursion`, `input`, `field`, `expression`, `instance`, `entry`, `result`, `name` or `handler` |
| `limit` | the number of the exceeded limit below |

## Limits and cost

| Limit | Bound |
| --- | --- |
| 1 | 256 declarations that `main` names, itself or through others, constructors and the instances of sums with theirs included, in 256 name buckets |
| 2 | 128 locals in scope |
| 3 | 256 unwind entries |
| 4 | 800,000 steps |
| 5 | depth 64: nested expressions and bindings, also of functions typed within one another |
| 6 | 57 words of names per generated function, its inputs and wildcards included |
| 7 | 43 levels per generated function: its bindings and open groups, with the places that a decision tests |
| 8 | 262,144 bytes of output |
| 9 | 15 providers |
| 10 | 24 functions typed within one another, which only a cycle, what stands above it and a chain of generic functions need |
| 11 | 16 local providers per function |
| 12 | 256 decoded text literals with 16,384 bytes of text |
| 13 | 256 arms of a match on a bool, an option, a result or a sum, whose patterns look at 128 places |
| 14 | 64 instances of functions and sums and calls choosing one, with 8 type parameters and functions each, 128 kinds of function values, 128 functions in places and 2,048 words for the types of tuples and records |
| 15 | 96 types of options, results, [arrays and `fin`s](arrays.md#limits) that a `none` and literals are checked against |

A level of depth nests at most six calls and a nested typing about eight, so
the depth and nesting limits keep the generator clear of a silent native
trap, see [nested calls](../.x/spec/s0/nested-calls.md). C0 gives the names of a
function 62 words, of which the machine takes two, and reads expressions up to a
depth of 48. A `let` stands inside the one before it, so each binding takes a level
as each open group does, however many words it binds. Limits 6 and 7 keep a
generated function within both.
A tail call in a generated program takes no frame, but every other call takes
one. The program of a user [asks for their room](program.md), and that of a test
does not: `down (n - 1) + 1` from `2301` down to `0` under `main` returned,
and one level more trapped silently with exit status 1.
A scope holds its handler, the previous provider and a live entry that
restores it, and thirteen nested scopes around a leaf fit one function
before limit 7 ends a fourteenth. A local provider takes two words and two
levels, its binding and the wildcard of its close, so all sixteen of limit
11 fit. The arms of a match share their words and levels, since only one of
them runs, so its widest arm counts. A step that can fail takes two words
and two levels, its binding and the group behind its failure arm. So 21
calls in a row fit one function.
A comparison or `!` takes one variable and `&&` or `||` two and a group,
so a function that only joins names with `&&` fits twenty of them, or
thirteen comparisons. A guard takes its own word beside its comparison's: a
match on a word fits twenty arms such as `m when m = 3`, and one more
reaches limit 7.
A shift by a numeral, `~` and a low mask take two B0 instructions beside
the read of their operand. A call of `word_and` takes 1,516 and one of
`word_or` or `word_xor` about 1,790, where an addition takes 34, because
C0 reads a word from memory in some 30 and each digit reads both. A loop
of 1,000,000 calls took about 2.4 µs for each on Linux x86-64, a shared
machine. A table of 256 nibble pairs in the machine took as long, and a
loop over the 32 bits more than ten times as many instructions. So a
format that packs disjoint fields is much cheaper with `+` than with `|`.
The three helpers take 1.2 KB of the output, and `word_and` 371 B0
instructions of a program that calls it. Bits of a `u128` call it four times.
Each value of a `u128` takes four words of its function, so one of three such
inputs has room for eleven results.
Fifteen declared providers fit, and a sixteenth reaches limit 9 at its
capacity. A function is typed on its first call, within its caller, unless a
chain of calls is longer than four. Then the functions are typed from the last
callee up. Only a cycle has no last one, so its fifth function reaches limit
10 at its name. The collect filter leaves out what `main` does not name, itself or
through others, unless the unit has no `main`, see [reach.lyr](reach.lyr). So a module
costs a program what it uses of it. The filter counts every literal of the rest that
decodes, run or not, before any program is written, so limit 12 is its verdict: 256
texts of 64 bytes fit, and a 257th text or a 16,385th byte reaches it at that literal.

A decision takes a level of depth for each place that it tests one inside
another, and one variable however deep it is. Limit 7 counts those places
and the depth of the next one with the open groups, since C0 reads them on
the same stack: a pattern of seven list cells with their numerals fits the
body of a function, and an eighth cell reaches the limit.

Work without output takes steps too. Each walk from an arm down to a place
that a decision asks about counts as four steps for every pattern on the way,
so fourteen arms that each test other places of three levels reach limit 4. Each
numeral arm of a match is compared with every earlier one, which counts as
eight steps. A match of 256 arms, the most that limit 13 allows, takes a third
of the steps.

[memory.lyr](memory.lyr) asks for 4 MiB, which bring 20 billion instructions.
The generator keeps the program and copies each text that goes into it, so one
as large as limit 8 allows takes at most 512 KiB of them. A unit of 240 small
functions gives 98 KB. The arena takes 60 KiB beside the syntax arena in each
filter, and the program follows it in the generator. The
generator's joined unit has about 54 % of the 1,310,719 input bytes and 44 % of
the 327,678 tokens that the [wide compiler](../bootstrap/c0/core/README.md#units-with-more-tokens)
reads, and the collect filter's 13 % and 11 %, with the text and fragment
decoders. In one unit, before the collect filter took the declarations,
generation had 81,152 bytes and 21,964
tokens, so the next feature had no room. The parser's node builders,
which took 1,626 bytes and 525 tokens of each, stay out of the syntax
arena that both join, and so do the registers and the token table of a
parse in progress, 1,917 bytes and 565 tokens, which live in
lyren/syntax/tokens.lyr. The second filter reads the image again: on
darwin-01 a unit of 240 functions, a 77,824-byte image, took 0.07 s to
collect and 0.15 s to generate, as long as one filter took for both.
The runtime of a test holds 4,096 slots, 256 literal texts, 256 built ones and
64 KiB of arrays in 183,488 bytes and walks trees recursively for drops and the
final check.

## Not yet

Other handlers, naming a handler's input as in `let x := with h;`, a written type of a
local provider, as in `let p : provider := arena 3;`, inputs of handler type, a value
of `layout t`, a type with constructor clauses, as in `new u8 with | (n : u8) -> n`,
several clauses without a pattern, what [function values](lowering.md) and
[their places](stored.md#not-yet) lack, what [products with owners](owners.md#not-yet)
lack, a product in a box, a field whose type only its initializer tells,
what [tasks and joins](lowering.md) lack, a constructor or a prelude word as a
function, a parameter of a sum that only a later argument or a later use tells, a
record with type parameters, a type parameter that stands for a loan, `cell a` before an argument gives `a` its type, guarded arms of a
sum that owns a slot, `decide`, an equality of anything but integers and bools or as a
value, an arm that moves an owned value from outside the match where another arm keeps
it for what follows, `>>` of a signed integer, `==` and `!=`, since [chapter
10](../.x/spec/10-elaboration.md#binding-update-and-equality) gives this dialect no
default `==`, a chain such as `a < b < c`, an order on anything but numbers and the
other operators, `/` of integers, `float 16` and `float 128`, a floating number in a
hole, `cell.get` of contents that take a slot, a function that
gives a loan of a cell back, a cell in a cell or in a field, new contents of a cell
that reach a provider which its first ones do not, a piped write `e |> cell.set c` to
a `c` that is no name, a guard that calls a function with a cell of its own, a letter
that a loan of an owner would give its type, a pointer to an owner, explicit region
annotations, a direct initializer that names its destination, pinning, cancellation
and what [arrays](arrays.md), [vectors](vectors.md#not-yet) and [results](results.md#what-is-missing) lack are
missing, and so are an option of an array or of another value that is owned, a `none`
whose type only a later arm or argument tells, a report of a value other than a
number, a bool, unit, text or an option, a result, a product, an array or a sum of
these, the other prelude words that the checker reads, as `nat`, an integer with a
point or an exponent, a box of `()`, a `u128`, a product or an option but `option u32`, a
match or a sequence checked against `str`, a hole of another type than an integer or a
text, as a bool, a product with labels and freeing a built text. Recursion through a
function without a written result type is unsupported, as is an effect other than `log`,
`state`, `fail e`, `async`, `diverge`, `unsafe`, those of the host and a parameter that
a signature writes, and an implicit input `{e : effect}`. The checker asks for
`diverge`, as in `u32 -> u32 / diverge`, of recursion that nothing certifies.
Termination is not checked here, and the program of a test does not bound its call
depth. See the [placement replay](../../tests/compiler/placement/README.md).
