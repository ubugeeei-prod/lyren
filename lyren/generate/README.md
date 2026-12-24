# Next-dialect code generation

This library translates a complete next-dialect unit from the
[syntax library](../syntax/) to S0 source, which C0 compiles to B0 and
the native backends to machine code. It covers the fragment that
[construction in place](../.x/spec/25-placement.md) needs: recursive
sums, constructors, functions of typed inputs that may call
themselves, local bindings, integers of 8, 16, 32 and 64 bits, `bool`,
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
arena. Build the parse filter as the [checker](../elaborate/) describes.
Generation runs in two filters, since one unit would not fit C0: the
collect filter reads the image and writes the table of the unit's
declarations, and the generator reads the image and that table and
writes the program. Both units start with the same files:
`lyren/syntax/arena.lyr`, `lyren/elaborate/tree.lyr`,
[arena.lyr](arena.lyr), which holds the registers, tables, limits and
verdicts, [declarations.lyr](declarations.lyr), which finds names and
reads written types, literals and the prelude's words,
[products.lyr](products.lyr), which keeps the types of a product's parts,
[letters.lyr](letters.lyr), which reads what a type parameter stands for and
the names of number types, and [report.lyr](report.lyr), which writes the output and a verdict. These
files follow in this order, one LF between files.

| Collect filter | Generator |
| --- | --- |
| [lyren/syntax/text.lyr](../syntax/text.lyr) and [fragments.lyr](../syntax/fragments.lyr) decode a literal's fragments. | [emit.lyr](emit.lyr) writes the output, a text as an S0 literal, and counts frame words. |
| [collect.lyr](collect.lyr) collects names, reads sums, constructors, their fields and providers, decodes the literals, writes the table and is the filter. | |
| | [expressions.lyr](expressions.lyr) lowers names, literals, groups and sequences, and emits the steps that can fail. |
| | [values.lyr](values.lyr) puts the words of a value in a row and hands on those that a step has no room for. |
| | [tuples.lyr](tuples.lyr) lowers `(e, f)` and an arm that takes every value of one, and writes the helper that prints one. |
| | [applications.lyr](applications.lyr) lowers constructors, options, calls and integer types. |
| | [handlers.lyr](handlers.lyr) lowers handler values, scopes, bindings with a handler and `alloc.in`, installs and restores providers and discards results. |
| | [functions.lyr](functions.lyr) loads the table, types and emits functions and the entry, and provides `generate_unit`. |
| | [recursion.lyr](recursion.lyr) finds the functions that call each other and writes each such group as one S0 function. |
| | [instances.lyr](instances.lyr) finds or makes the instance of a generic function that a call needs. |
| | [closures.lyr](closures.lyr) makes function values, holds what they need and applies them. |
| | [arrows.lyr](arrows.lyr) matches a function value with the arrow that is written for its place. |
| | [futures.lyr](futures.lyr) lowers `.await`, which runs what a future retains. |
| | [regions.lyr](regions.lyr) tracks which providers a value reaches and opens and closes local providers. |
| | [boxes.lyr](boxes.lyr) lowers `box e` and the direct initializer `box.init e`. |
| | [matches.lyr](matches.lyr) lowers matches on an integer, a bool, an option, a product or a sum, read in place or consumed, one group per arm. |
| | [patterns.lyr](patterns.lyr) checks the patterns of a bool, an option, a product or a sum and binds an arm's names. |
| | [decisions.lyr](decisions.lyr) decides between arms that look inside a payload. |
| | [comparisons.lyr](comparisons.lyr) lowers `<`, `>`, `<=` and `>=` of integers, `&&`, `\|\|` and `!`, `decide_bool` of an equality and the guards of match arms. |
| | [bits.lyr](bits.lyr) lowers `&`, `\|`, `^`, `~`, `<<` and `>>` of words and writes the helpers they call. |
| | [integers.lyr](integers.lyr) gives a numeral the type it is checked against and lowers what integers beside `u32` need. |
| | [wide.lyr](wide.lyr) lowers what a `u64` and an `i64` need, whose values are two words. |
| | [floats.lyr](floats.lyr) rounds the numerals of an `f32` and an `f64` with [literals.lyr](../interpret/literals.lyr) of the evaluator, which joins after it, and lowers their orders, `ieee.equal` and `bits.equal`. |
| | [division.lyr](division.lyr) lowers `div`, `mod`, `quot` and `rem` of `u32`s. |
| | [overflow.lyr](overflow.lyr) lowers `checked.add`, `overflowing.add` and `saturating.add` of words and the same forms of `sub` and `mul`. |
| | [cells.lyr](cells.lyr) lowers `cell e`, `cell.set` and the loans of a cell, and writes the helpers they call. |
| | [queries.lyr](queries.lyr) lowers `mem.size_of`, `mem.align_of` and `mem.offset_of` to their numbers, after [extents.lyr](../compiler/layout/extents.lyr) and [layouts.lyr](../elaborate/layouts.lyr), which compute them. |
| | [main.lyr](main.lyr) is the filter. |

Drop comments and needless blanks from both units with
[bind_input.lyr](../build/native/bind_input.lyr) as the workspace builder
does. The collect filter reads an image on
standard input and writes the table: the bytes `LTD2`, the numbers of
declarations and of declared providers as words, the declaration
records, the name buckets, the numbers of texts and of their bytes as
words, the text records and the text bytes, as they lie in the
generator's arena. A recovered tree or one without declarations gives an
empty table, so the generator reports it. The generator reads a request byte, the image and
the table, and prints the program. Either filter prints one verdict line
instead and traps, so no partial table or program escapes, and a verdict
of the collect filter is the generator's: the first verdict wins, as in
one filter. The request names the build restriction: `G` none, `H`
`no_heap`, `A` `no_alloc`. `V` has none, and its program also prints
main's value after the outcome, see [Values](#values). These four write
the program of a test. Join [runtime.lyr](runtime.lyr),
[runtime_integers.lyr](runtime_integers.lyr),
[runtime_events.lyr](runtime_events.lyr) and the program with one LF
between them and compile the result with C0. If the first line of the program
ends in `with floats`, also join [runtime_floats.lyr](runtime_floats.lyr)
after runtime_integers.lyr. `P` has no restriction either
and writes the program of a user, which joins
[another runtime](program.md). A malformed image or table is an
unsupported tree, and a table's links are not checked, as an image's are
not.

```text
$ printf I | cat - unit.lyr | parse > unit.image
$ collect < unit.image > unit.table
$ printf G | cat - unit.image unit.table | generate > program.lyr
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

The program prints `heap 0`, `success` and `value 5`. A value is
reported as the evaluator prints it, an integer in decimal, a bool as `true`
or `false`, unit as `()`,
text between quotes, as `value "hello Lyren"` for RUN.UNIT.002, an
option of a word as its constructor applies, `none` or `some 3`, and a
tuple as its parts between parentheses, `(74, (true, ()))` or `(3,)`, but
only after a success. A value of another type has no report yet, so `V`
leaves such a `result` unsupported. Requests `G`, `H` and `A` print no
value, and the programs they give are the same as before `V` existed.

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
| `let t := \| a -> ( \| c a \| d (t a, t a) )` | A sum with at most one type parameter. |
| `let f := \| -> body` | A nullary function. |
| `let f := \| () -> body` | A function of the unit input, which binds nothing. |
| `let f := \| (p : provider) (t : tree u32) -> body` | A function with typed inputs. |
| `let f := \| (n : u32) : tree u32 -> body` | A function that writes its result type, so a call may lead back to it. |
| `let f : u32 -> string := \| n -> body` | A function whose signature types its one clause, so a call may lead back to it too. |
| `let same := \| (x : a) : a -> x` | A generic function, written once for each set of types that calls use it at. |
| `let apply := \| (f : a -> b) (x : a) : b -> f x` | A function that takes one, written once for each function that calls pass it. |
| `let r := arena 3` | A preallocated counting provider with three slots. |
| `let header := (magic : u32, flags : u8,)`, `let port := new u16`, `let wire := layout packed header` | A type that a layout query may name. No value of it is lowered yet. |
| `let main := \| () -> body` | The entry, a function of no input or of the unit input. |

Any of these may have a [module](../elaborate/modules.md) of its
own and write its binding scope, as `let {public} f := ...` does.

An input's type is `u8`, `u16`, `u32`, `u64`, `i8`, `i16`, `i32`, `i64`,
`f32`, `f64`, `float 32`, `float 64`, `bool`, `str`, `string`, `option u32`,
`provider`, a cell `cell t`, a loan of one, `ref (cell t)` or `ref {r} (cell t)`, or a declared sum, applied or
not, or the input is `()`, which matches unit. The prelude's other types
take no argument, so `str u32` is unsupported, as the checker reads it. An
option, a `u64`, an `i64` and an `f64` take two words, unit none and any other input
one, and each input starts within the first 14 words of a function.

The parts of a tuple type, `(t, u)` or `(t,)`, are numbers, `bool`, `()`,
`str`, `string`, `option u32` and tuples of these, in at most 15 words. An input
may name the parts: `((x, y) : (u32, bool))` and `(x : u32, y : bool)` write
their types, and `(x, y)` has those of the signature.

A letter that no declaration names, as `a` in `(x : a)`, is a type
parameter in the inputs, the result and the signature of a function with
one clause. It stands for a number type, `bool`, `str`, `string`, unit,
`provider`, an option of a word, a tuple, a sum, a box or a cell, as the
argument tells, and `option a` takes `u32` alone, as every option does. The
parts of a tuple may name several, as in `(a, b) -> (b, a)`. `cell a` needs
an `a` that an earlier argument gave its type, as in
`(x : a) (c : ref {r} (cell a))`. See [instances](lowering.md) for how a call
chooses. Each instance is typed at its own types, and a generic function that
nothing calls is not typed at all. So a body that holds at one type only, as
the one of `let inc := | (x : a) : a -> true` at `inc false`, passes here, and
only the checker rejects it.

An input whose type is an arrow, as `(f : u32 -> u32)`, takes a function value:
the name of a function, a clause in parentheses, as `(| (x : u32) -> x + k)`, or
a call with too few arguments, as `add 4`. A result, a binding, an arm of a match
and the end of a sequence may be one too, and a local or an expression in
parentheses is applied like a function. [Function values](lowering.md) says what
one may hold and what is unsupported.

`future e` runs nothing and is a value as a clause without an input is. `f.await`
runs its `e`, as in `let later := future (log "body"; k + 1); later.await`. See
[futures](lowering.md).

A signature is an arrow from each input's type, `()` for a unit input, to
the result, as `string -> string` for `| (t : string) -> body`. An input
that is a name alone and a clause that writes no result have the types of
the signature, which the parse filter put into the image. The collect
filter compares the signature with what the clause writes, and the
generator checks the body against the result, so
`let f : u32 -> string := | x -> x` is rejected for type at the body, where
the checker rejects it too. The result may name the effects `log`, `state`,
`state r`, `async`, `diverge`, `io` and `fs.read` and effect parameters, one or
several, as in `ref {r} (cell u32) -> u32 / log, state r` or
`(a -> b / e) -> a -> b / e`. The generator only reads them: the checker decides
whether the body stays within them. A signature that differs from its clause,
one with another effect, one of several clauses without a pattern and one of
anything but a function are unsupported. When such a signature names a type
parameter, only a use of its function is, as of
`uncurry : (a -> b -> c) -> (a, b) -> c`. So a unit may join a library for the
functions whose types are read here.

Every constructor has no payload, one field or a parenthesized pair of
them, as in `( | nil | cons (a, list a) )`. A field is the type
parameter, `u32` or a declared sum, applied or not. A field of the
parameter holds one word, so the parameter is instantiated at `u32`
only, and a written type such as `tree bool` is unsupported.

An expression is an integer literal, a text literal, ordinary, multiline or
raw, whose holes hold an integer or a text, a `string`, `()`, a local, a
declared provider,
`c e` or `c (e, e)` for a constructor, `none` and `some e` of a word
`e`, a tuple `(e, e)` or `(e,)`, `log t` of a string `t`, whose value is unit,
`f ()` or `f a b` with every argument and no more,
as `f () 3` for a nullary `f` would apply a word, a pipeline `b |> f a`,
which runs `b` before `a`,
`u32 e` of a `u32` `e` and so on for each number type, `a + b`, `a - b`
and `a * b` of two integers of one type, which wrap at its width as
chapter 14 asks, so `0 - 1` is 4294967295 and `i8 100 + 100` is -56,
`checked.add a b`, `overflowing.add a b` and `saturating.add a b` of two
`u32`s and the same forms of `sub` and `mul`, `div a b`, `mod a b`, `quot a b`
and `rem a b` of two `u32`s, whose `b` is no numeral 0, a
[layout query](../elaborate/README.md#layout-queries) as `mem.size_of t`,
which is a `u64` numeral in the program, `a & b`, `(a | b)`, `a ^ b` and
`~a` of `u32`s, `a << 3` and `a >> 3` by a numeral below 32,
`a < b`, `a > b`, `a <= b` and `a >= b` of two numbers of one type,
`ieee.equal a b` and `bits.equal a b` of two `f32`s or two `f64`s, `true`,
`false`, `a && b`, `a || b` and `!a` of bools, `decide_bool (a = b)` of two
integers of one type or two bools, `cell e`, `cell.set c e`,
`box e`, `box.init e`, the handler `alloc p` for
any provider expression `p`, the handler `attempt`, a scope `with h (e)`
for any handler expression `h`, `alloc.in p e`, a parenthesized
expression or a sequence of `let x := e;` and `let _ := e;` bindings and
discarded expressions that ends with an expression. `let x : t := e;`
checks `e` against the written type `t`, as a body is checked against a
written result, so `let b : bool := 3;` is rejected for type at `3` and
`let s : str := "a";` lends the literal's text. In a sequence,
`let _ := with h;` protects the rest of the sequence with the handler
`h`, as `let _ := with (alloc r);` and `let _ := with attempt;` do, and
`let a := arena 3;` opens a local provider for the rest. A match takes an
integer subject and arms, guarded or not: numerals of its type that no
earlier arm without a guard names, then a final `_` or name, which binds
the value for its arm, as
in `match k with | 0 -> leaf 7 | n -> leaf n`. A match on a local of a
declared sum reads it through a shared loan, as in
`match t with | leaf x -> leaf x | node (_, _) -> leaf 0`: each arm
names a constructor of the sum with a pattern for each field, or is a
final `_` or name. A word field's pattern is a `u32` numeral, a name or
`_`, and a handle field's one a pattern of its sum, a name or `_`, to any
depth, in parentheses or not. A word field's name binds a copy. A handle's
name takes the field, or the whole sum for a final name, so the match
consumes its subject, as `mirror` does:

```lyren
let mirror :=
  | (t : tree u32) : tree u32 -> match t with
    | leaf x -> leaf x
    | node (l, r) -> node (mirror r, mirror l)
```

A sum that no local holds, such as `find 3` in
`match find 3 with | some x -> leaf x | none -> leaf 0`, is matched the
same way. A match on an option of a word takes `some` with a numeral, a
name or `_` for the payload, `none` and a final `_` or name. A match on a
bool takes `true`, `false` and a final `_` or name, and one on a tuple a
pattern for each part, as `(0, (_, some n))`, a name or `_`. Any arm of these
may have a guard. A constructor of another type is a type error in any of them
and in a match on a word. Arms are tried in order, so several may name one
constructor:

```lyren
let last :=
  | (l : list u32) : u32 -> match l with
    | cons (x, nil)  -> x
    | cons (_, rest) -> last rest
    | nil            -> 0
```

The arms of a bool, an option, a tuple and a sum must cover every value, or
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

Every program joins runtime.lyr, which keeps the words, the texts and the
providers of a machine and prints a value, and runtime_integers.lyr. A program
that names `f32` or `f64` says so in its first line and joins
runtime_floats.lyr, too. C0 leaves out the functions that a program does not
reach, so the condition saves the others no instruction, but 3,700 of the bytes
and 1,100 of the tokens that C0 reads. The rest depends on who runs it. runtime_events.lyr is for a test and shows what
happened to each slot. This section describes it, and
[Programs of a user](program.md) what program.lyr does instead. Either
file lays out the tables of the machine, grants and drops the slots and
defines `machine_write`, `machine_log`, `machine_fault` for a broken rule and
`machine_full` for a full table, which the shared files and the helpers of
[cells.lyr](cells.lyr) call. So a change of the shared part needs both.

A machine holds the providers, the slots they granted and the provider
that serves the next request. The heap is provider zero. A request on a
provider without capacity fails and never falls back to the heap. Each
grant, failed request and payload cleanup prints one event: the
provider's name, `+`, `!` or `-`, then `N` for a payload that holds a
handle or its first word otherwise. A log entry is an event too, `log`
and its text, in order with the others, so `(log "start"; note 4)`
prints `log start`, then the callee's `log note`. The evaluator's
request `L` lists the same entries, as in `logs start,note`. A log entry
and a reported value spell their text as the evaluator prints it, so
one line holds any text: a quote, a backslash and a `$` take a
backslash, a tab, a line break, a carriage return and NUL take `\t`,
`\n`, `\r` and `\0`, any other control takes `\u{H}`, and every other
byte, UTF-8 beyond ASCII included, stands for itself. A text lives in a
table of 64 texts and 4,096 bytes, in which `text_of` copies a literal's
text the first time it runs, so a literal that a loop runs again takes
no more room. Limit 12 keeps every generated program within the table,
so a full table, which would be a fault, stays out of reach. A text that
the program builds lives in a second table, of 256 texts and 16,384
bytes. Built texts copy, as every text does, so nothing frees them yet,
and the 257th built text or the 16,385th byte is a fault: `log "${n}"`
builds two texts a turn, so 128 turns fit and a 129th stops with
`fault: text space full`. A cell keeps its contents in a third table, of
1,024 records, and its drop gives the record back. One cell more at the same
time is a fault: `fault: cell space full`.
Dropping a node reports it, then drops its fields right to left. A
constructor without a payload stores
nothing: its value is an immediate tag from `tag_immediate`, above every
slot's handle, which no provider grants and whose drop prints nothing.
A match reads a value's tag with `slot_tag` and its fields with
`slot_word`, and reading a slot that is not live is a fault. A match
that took a node's fields frees the node with `slot_free`, which prints
nothing.

Slots are never reused, so the machine checks ownership as it runs. A
request fills a fresh slot exactly once, and dropping a slot that is not
live is a fault. At the end the result must own every live slot exactly
once after a success, and no slot may be live after a failure. A fault
prints its reason and traps. The final teardown runs no drops, so it
prints no events. Then the machine prints `heap` with the number of heap
grants, and `success`, `fail oom` or, after a division by zero,
`fail zero_divisor`.

A local provider takes the next free number when it opens. When it
closes, none of the slots it granted may still be live, and a later
request on it is a fault, so an escape the generator missed would stop
the program. Scopes nest, so the newest provider closes first and frees
its number for the next one. Each number counts its generations, and a
provider's handle is its number plus 16 times its generation, so a
handle that outlived its provider faults instead of reaching the one
that took its number. A loop that opens one arena per step therefore
runs as long as it likes, while at most 15 providers, declared and
local, are open at once. A reserved slot is filled once or returned,
and one left reserved at the end is a fault too.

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
as `u128` or `await`, is unsupported `name` instead, never out of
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
| 1 | 256 declarations, constructors included, in 256 name buckets |
| 2 | 128 locals in scope |
| 3 | 256 unwind entries |
| 4 | 200,000 steps |
| 5 | depth 28: nested expressions and bindings |
| 6 | 56 frame words per generated function, counting every binding |
| 7 | 24 open groups per generated function, with the places that a decision tests |
| 8 | 49,152 bytes of output |
| 9 | 15 providers |
| 10 | 4 functions typed within one another, those of a cycle included |
| 11 | 16 local providers per function |
| 12 | 64 decoded text literals with 4,096 bytes of text |
| 13 | 256 arms of a match on a bool, an option or a sum, whose patterns look at 128 places |
| 14 | 64 instances and calls choosing one, with 8 type parameters and functions each, 128 kinds of function values and 2,048 words for the types of tuples |

B0 code has 255 native frames. A level of depth takes at most six and a
nested typing about eight, so the depth and nesting limits keep the
generator clear of a silent native trap. The frame-word and group limits
keep each generated function within C0's 62 frame words and nesting.
A generated program runs in the same 255 frames. A tail call takes none, but
every other call takes one. That of a user
[asks for their room](program.md), and that of a test does not: on
Apple silicon `count (n + 1) + 0` from `0` up to `252` under `main`
returned, and one level more trapped silently with exit status 1.
A scope holds its handler, the previous provider and a live entry that
restores it, so eight nested scopes around a leaf fit one function and
a ninth reaches limit 6 before any output. A local provider takes two
frame words, its binding and the wildcard of its close, so thirteen fit
one function and a fourteenth reaches limit 6 at the first one, whose
close comes last. Limit 11 is a bound that limit 6 keeps out of reach.
The arms of a match share their frame words, since only one of them runs,
so its widest arm counts.
A comparison or `!` takes one variable and `&&` or `||` two and a group,
so a function that only joins names with `&&` fits thirteen of them, or
nine comparisons. A guard takes its own word beside its comparison's: a
match on a word fits twelve arms such as `m when m = 3`, and a thirteenth
reaches limit 6.
A shift by a numeral, `~` and a low mask take two B0 instructions beside
the read of their operand. A call of `word_and` takes 1,516 and one of
`word_or` or `word_xor` about 1,790, where an addition takes 34, because
C0 reads a word from memory in some 30 and each digit reads both. A loop
of 1,000,000 calls took about 2.4 µs for each on Linux x86-64, a shared
machine. A table of 256 nibble pairs in the machine took as long, and a
loop over the 32 bits more than ten times as many instructions. So a
format that packs disjoint fields is much cheaper with `+` than with `|`.
The three helpers take 1.2 KB of the output, and `word_and` 371 B0
instructions of a program that calls it.
Fifteen declared providers fit, and a sixteenth reaches limit 9 at its
capacity. Four functions typed within one another fit, and a fifth
reaches limit 10 at its name. The collect filter counts every literal of
the tree that decodes, run or not, before any program is written, so
limit 12 is its verdict: 64 texts of 64 bytes fit, and a 65th text or a
4,097th byte reaches it at that literal.

A decision takes a level of depth for each place that it tests one inside
another, and one variable however deep it is. Limit 7 counts those places
and the depth of the next one with the open groups, since C0 reads them on
the same stack: a pattern of seven list cells with their numerals fits the
body of a function, and an eighth cell reaches the limit.

Work without output takes steps too. Each walk from an arm down to a place
that a decision asks about counts as four steps for every pattern on the way,
so eight arms that each test other places of three levels reach limit 4. Each
numeral arm of a match is compared with every earlier one, which counts as
eight steps, so 158 of them generate and one more reaches limit 4.

The arena takes 106,700 bytes beside the syntax arena in each filter.
The generator's trimmed unit has 234,000 of the 655,359 input bytes and
about 61,900 of the 163,838 tokens that the [wide compiler](../bootstrap/c0/core/README.md#units-with-more-tokens)
reads, and the collect filter's 60,600 bytes and about 16,500 tokens with the
text and fragment decoders. In one unit, before the collect filter took the declarations,
generation had 81,152 bytes and 21,964
tokens, so the next feature had no room. The parser's node builders,
which took 1,626 bytes and 525 tokens of each, stay out of the syntax
arena that both join, and so do the registers and the token table of a
parse in progress, 1,917 bytes and 565 tokens, which live in
lyren/syntax/tokens.lyr. The second filter reads the image again: on
darwin-01 a unit of 240 functions, a 77,824-byte image, took 0.07 s to
collect and 0.15 s to generate, as long as one filter took for both.
While it still parsed its input, before the trim dropped spaces between
tokens, it had 81,179 bytes and 19,799 tokens.
The runtime of a test holds 4,096 slots, 64 literal texts and 256 built ones in
97,664 bytes, 8,192 of them the records of cells, and walks trees
recursively for drops and the final check.

## Not yet

Other handlers, naming a handler's input as in `let x := with h;`,
a written type of a local provider, as in `let p : provider := arena 3;`,
inputs of handler type, a value of a record, of `new t` or of `layout t`,
a declaration that only names a type, as `let word := u16`, results kept or
returned, several clauses without a pattern, what [function values](lowering.md)
lack, a tuple with a part that is owned, a provider or a function, one of more
than 15 words and one in an option, a field or a box, `join`, `race`, `fork` and
the handler `scope`, which make and run futures
beside others, a constructor or a prelude word as a function, other instantiations of
a sum's type parameter, an instance chosen by the type around a call, as
`greet (same "Lyren")` for a `str` input, a type parameter that stands for a
loan, `cell a` before an argument gives `a` its type, guarded arms of a sum,
`decide`, an equality of anything but integers and bools or as a value, an
arm that moves an owned value from outside the match, reading a handle field
through a loan without consuming the value, a division of integers other than
`u32`,
`==` and `!=`, since [chapter 10](../.x/spec/10-elaboration.md#binding-update-and-equality)
gives this dialect no default `==`, a chain such as `a < b < c`, an order
on anything but numbers and the other operators, `+`, `-`, `*` and `/` of
floating numbers, `float 16` and `float 128`, a floating number in a hole, an
option or a field, `checked.add` and its
siblings on another integer than a `u32`,
reading a cell, for which no chapter names an operation yet, a function
that gives a loan of a cell back, a cell in a cell or in a field, new
contents of a cell that reach a provider which its first ones do not, a
piped write `e |> cell.set c` to a `c` that is no name, a guard that calls
a function with a cell of its own, a loan of anything but a cell, explicit
region annotations, a direct initializer that names its
destination, pinning, cancellation and direct arrays are missing, and so
are options of anything but a `u32`, as `some (some 3)` and
`some (u8 3)`, which the checker accepts, a report of a value other than an
number, a bool, unit, text, an option of a word or a tuple of these,
the other prelude words that the checker reads, as `u128`, an integer in hex
or with a point or an exponent, a field of `bool`, `str`, `string` or an
integer type beside `u32`, a box of one, a match or a sequence checked
against `str`, a hole of another type than an integer or a text, as a
bool, and freeing a built text.
Recursion through a function without a written result type is
unsupported, as is an effect other than `log`, `state`, `async`, `diverge`, `io`,
`fs.read` and a parameter that a signature writes, and an implicit input
`{e : effect}`. The checker asks for `diverge`, as in `u32 -> u32 / diverge`, of
recursion that nothing certifies. Termination is not checked here, and the
program of a test does not bound its call depth. See the
[placement replay](../../tests/compiler/placement/README.md).
