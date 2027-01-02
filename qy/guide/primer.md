# Write a small Lyren program

This guide is for **Lyren**. Each code block marked `lyren` is a
complete file. Save one as `main.lyr`. Run `lyr check main.lyr`,
then `lyr exec main.lyr`. A successful check can be silent.
`log` writes a line. The runner shows the result of `main` on a final
`value` line. `()` is the empty value and also the type of that value.

## Start with a function and a call

```lyren full
let env.core.(effect.(log), num.(u32))

let main :=
  | () -> (
    let total := cost 3 7;
    log "total ${total}"
  )

let cost : u32 -> u32 -> u32 :=
  | count price -> count * price
```

```text
total 21
value ()
```

- Use `let name := value`. A signature goes between the name and `:=`.
  The first `->` in the signature separates the first input from the rest.
  A bar begins a clause. Left of its arrow are patterns, one per input.
  `main` takes one empty value, hence `| () ->`.
- Call by putting arguments after a function, separated by spaces.
  `cost 3 (cost 2 7)` gives 42. `cost (3, 7)` passes one pair. Application
  binds tighter than arithmetic. Put parentheses around a computed argument.
- In a sequence, put parentheses around the steps and a semicolon between
  them. The last expression gives the answer. A trailing semicolon makes
  that answer `()`. In a clause with several steps, group the whole body.
  For a call whose answer you mean to discard, write `let _ := call x;`.
- Put one blank line between declarations, except between imports.
  A top-level function may call one declared later. Use `//` for a comment.

## Import the names you use

Even core type names and constructors need imports. Within `env.core`,
`num.(u32, u64)` brings two names into scope. In `let env.std.text`,
`text` is a module, so call `text.trim`. With `let env.std.text.(trim)`
call `trim` directly. Group siblings as in the first program.

| Inside `env.core` | Common names |
| --- | --- |
| `num` | `u8`, `u32`, `u64`, `i32`, `i64`, `f64` |
| `arith` | `div`, `mod` |
| `bool` | `bool`, `true`, `false`, `decide_bool` |
| `effect` | `log`, `state`, `diverge`, `fail`, `attempt` |
| `mem` | `ref`, `mut`, `alloc`, `arena` |
| `failure` | `oom` |
| `text` | `str`, `string` |
| `array` | `array`, `slice`, `vec` |
| `option` | `option`, `some`, `none` |
| `result` | `result`, `ok`, `err` |

A type, its constructors and the effects in a signature are separate
names. An unannotated `main` can infer effects without spelling them.
Import `log` when you use it as an operation.

## Choose a case

```lyren full
let env.core.(
  arith.(div, mod),
  effect.(log),
  num.(u32),
  text.(str),
)

let label : u32 -> str :=
  | 0             -> "empty"
  | n when n < 10 -> "small"
  | _             -> "large"

let main :=
  | () -> (
    let n := u32 19;
    let (pairs, spare) := (div n 2, mod n 2);
    log "${label pairs} ${pairs} + ${spare}"
  )
```

```text
small 9 + 1
value ()
```

Try clauses in order. Each `when` guard must hold before its body runs.
Use `_` to accept anything without naming it. Give every input a case,
including one when all guards fail. Within a body use `match x with` and
the same bars. Parenthesize an inner match if an outer arm follows it.
To compare a match result, bind it first.

Use `=` in a guard, `:=` in a definition or an update, `≤`, `≥`, `∧` and
`∨` in tests. A guard can test equality directly. To turn a decidable
equality into a `bool` use `decide_bool (x = y)`. A bar at clause depth
starts the next clause, so parenthesize bitwise OR.

Keep the widths of arithmetic inputs alike. Set a width with a signature
or a conversion such as `u64 n`. Integers use `div n 2` and `mod n 2`.
A variable divisor needs evidence it is nonzero. Stick to unsigned words
for lengths and indices. Show that subtraction stays in range before
using its result as an index.

## State what a function can do

```lyren full
let env.core.(
  effect.(diverge, fail, log),
  failure.(oom),
  mem.(alloc),
  num.(u32),
)

let main :=
  | () -> visit 2 4

let visit : u32 -> u32 -> () / log, alloc, fail oom, diverge :=
  | step last when step ≤ last -> (
    log "step ${step}";
    visit (step + 1) last
  )
  | _ _ -> ()
```

```text
step 2
step 3
step 4
value ()
```

An effectful signature ends in `/` and the effects the call can have.
Include those of helpers too. Building the string for `log` can fail.

| Operation | What a written signature may need |
| --- | --- |
| Print a line with `log` | `log` |
| Build text with holes such as `"x=${x}"` | `alloc, fail oom` |
| Write through a mutable input | `state` |
| Repeat with `loop` or recurse without a termination proof | `diverge` |

For a pure helper, omit the slash and the effects. For a small experiment,
leave the result and effects to the checker by writing typed inputs, as
in `square` below. In recursion give the full signature. A call that
obviously stops to a human can need `diverge`. Carry that effect up to
its callers.

## Give data a shape

```lyren full
let env.core.(
  effect.(log),
  num.(u32),
  option.(none, option, some),
  text.(str),
)

let item := (
  tag   : str,
  count : u32,
)

let change := (
  | reset
  | add u32
)

let apply : item -> change -> item :=
  | it reset   -> item (tag := it.tag, count := 0)
  | it (add n) -> item (tag := it.tag, count := it.count + n)

let find : str -> option item :=
  | "pear" -> some (item (tag := "pear", count := 2))
  | _      -> none

let main :=
  | () -> match find "pear" with
    | some it -> (
      let more := apply it (add 3);
      log "${more.tag} ${more.count}"
    )
    | none    -> log "missing"
```

```text
pear 5
value ()
```

A record uses `:` for a field type and `:=` for a field value. Use the
type name to construct it. Put a sum's alternatives inside parentheses.
An alternative with a payload takes a pattern for that payload, even
when it is `_`. In a multi-input clause group a pattern such as `(add n)`.

`option a` distinguishes `some x` from `none`. For a reason on failure
use `result a b` with `ok x` or `err reason`. Match both branches. A match
returns a single type, so logging on a branch that should yield a number
needs another step to supply the number.

## Keep a view inside its owner's lifetime

```lyren full
let env.core.(
  effect.(fail, log),
  failure.(oom),
  mem.(alloc, ref),
  num.(u32),
  text.(str, string),
)
let env.std.text

let tag : u32 -> string / alloc, fail oom :=
  | n -> "room-${n}"

let width : ref string -> u32 :=
  | name -> str.len (string.view name)

let main :=
  | () -> (
    let name  := tag 7;
    let size  := width name;
    let upper := text.replace "room" "ROOM" (string.view name);
    log "${name} ${size} ${upper}"
  )
```

```text
room-7 6 ROOM-7
value ()
```

`string` owns its storage. `str` is a view. A literal without holes can
supply a `str`. Interpolation builds a `string`. To read a computed string,
bind the owner to a name first and use `string.view name`. A function
that builds fresh text should return `string`. A view into one of its
locals would lose its owner on return.

A by-value call can move an owner. For example, taking `name` by value
in `width` would consume the caller's string. Write `ref string` to read
it and let the caller use it again. The call is still `width name`.
Let a read finish before borrowing the same place for writing. With two
owners, work out which call gets each one before you pass them around.

## Split and parse text

```lyren full
let env.core.(
  effect.(log),
  num.(u64),
  option.(none, some),
  result.(err, ok),
  text.(str),
)
let env.std.(parse, text)

let count : u64 -> str -> u64 :=
  | total word -> match parse.natural 100 (text.trim word) with
    | ok n  -> total + n
    | err _ -> total

let main :=
  | () -> match text.cut ":" "scores: 8, 13, ?, 5" with
    | some (title, rest) -> (
      let sum := text.split "," count 0 rest;
      log "${title} ${sum}"
    )
    | none -> log "missing separator"
```

```text
scores 26
value ()
```

`text.cut delimiter source` returns an optional pair of views around the
first delimiter. `text.split delimiter step start source` folds over
pieces, calling `step accumulator piece`. Its result is the final
accumulator. `text.words step start source` folds over words, skipping
empty ones. To retain a borrowed piece beyond the call, make an owned
copy such as `"${piece}"` and account for its allocation.

`parse.natural max text` accepts an unsigned number up to that bound
and returns a result with a `u64` on success. `parse.whole low high text`
accepts a sign and returns an `i64` on success. Use `err why` and
`parse.message why` when the caller needs an explanation.

`str.len` counts UTF-8 bytes. For a count of Unicode scalars, import
`let env.std.text.utf8` and use `utf8.count s`. A byte offset may land
inside a scalar.

## Read and update an array

```lyren full
let env.core.(
  array.(array, slice),
  effect.(diverge, log, state),
  mem.(mut),
  num.(u32),
)

let increase : mut (array u32 3) -> u32 -> () / state :=
  | xs i when i < 3 -> (
    let old := xs[i];
    xs[i] := old + 1;
  )
  | _ _ -> ()

let total : slice u32 -> u32 / diverge :=
  | xs -> loop (u32 0, u32 0) with
    | (i, sum) when i < slice.len xs -> next (i + 1, sum + xs[i])
    | (_, sum) -> sum

let main :=
  | () -> (
    let data := mut [u32 5, 1, 2];
    increase data 1;
    increase data 9;
    log "${total data[0..3]}"
  )
```

```text
9
value ()
```

`array u32 3` has three items. Positions start at zero. `data[0..3]`
borrows a slice up to, but excluding, position 3. A dynamic read or
write needs a proof of the bound. Put the guard on the clause that does
the work. Write `i < slice.len xs` for a slice and `i < vec.len xs` for
a vector. A helper returning a Boolean can hide the needed evidence.

`mut` on the local makes its storage writable. `mut` on a parameter
gives the callee an exclusive loan. To swap entries, save a copy of one
number before the first assignment. Keep the bounds of both indices
visible at each access. Pass the array itself to a mutable array input.

A loop starts with a value. Its clauses pattern-match the current state.
`next` passes a new state of the same type to the next iteration.
An ordinary expression finishes the loop. In the example, the initial
pair is the position and sum, while the final result is a single number.

## Grow a vector and check a request

```lyren full
let env.core.(
  array.(vec),
  effect.(log),
  mem.(arena, mut),
  num.(u32),
  option.(none, some),
  result.(err, ok),
)

let space := arena 256

let main :=
  | () -> (
    let stack := mut (vec.empty_in space ());
    match vec.push (u32 17) stack with
      | err _ -> log "full"
      | ok _  -> match vec.pop stack with
        | some n -> log "got ${n}"
        | none   -> log "empty"
  )
```

```text
got 17
value ()
```

The first push sets the item type here. A `vec` stores items in a
growable buffer. `vec.empty ()` uses the current provider.
`vec.empty_in space ()` asks the chosen arena for storage as it grows.
Handle the result of a push before assuming the item is present.
`vec.view stack` lends the current items as a slice. Finish using that
slice before a push or pop.

## Pass a function to a traversal

```lyren full
let env.core.(effect.(log), num.(u32))
let env.std.(list, list.(cons, nil))

let square :=
  | (x : u32) -> x * x

let main :=
  | () -> (
    let inputs := cons (2, cons (3, cons (4, nil)));
    let sum    :=
      inputs
        |> list.map square
        |> list.fold (| (s : u32) (x : u32) -> s + x) 0;
    log "${sum}"
  )
```

```text
29
value ()
```

`xs |> list.map f` supplies `xs` as the last argument. `list.map` and
`list.fold` consume the list. For a traversal that keeps the list,
`list.look` passes each item by shared loan. `cons (x, rest)` builds
one link. `nil` ends a list. The brackets in `[2, 3, 4]` build an array.

A callback is a clause expression in parentheses. Type its inputs if
inference stalls. A parameter of type `(u32 -> u32)` expects a pure
function. A callback that prints needs an effect on its own arrow, and
the code calling it must allow that effect.

## Repair the first error

1. Check the imports. A diagnostic about an unknown type can be a
   missing name in a group, even when its constructors are in scope.
2. Check the nearest bar, arrow and parentheses. A sequence needs a
   result. A comma builds a product. A sum needs its enclosing group.
3. At an unexpected type, check argument order and width. Give the
   helper a signature. For `Expected str, found string` keep the owner
   and pass a view.
4. At a missing effect, start in the innermost call. Check for string
   holes, writing, logging and recursion separately. A caller with a
   written signature needs to allow effects left by its callees.
5. For a moved value, identify the last call that took ownership.
   If that call only reads, borrow. For a failing index proof, put
   the length comparison next to the access and keep the fallback arm.
6. `Not checked yet` (exit 2) identifies a limit of the current checker.
   Reduce to a small example. Try a named function, an explicit type,
   or a match with simpler patterns before changing the algorithm.
