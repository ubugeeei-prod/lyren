# Polymorphic inputs

An input may take a function that works for every type, see what the
[checker](../elaborate/declarations.md#polymorphic-inputs) says of
`{a : type} -> a -> a`:

```lyren
let use : ({a : type} -> a -> a) -> (u32, bool) :=
  | f -> (f (u32 7), f true)

let main :=
  | () -> use (| x -> x)
```

- The type of a function value names its code, see [function values](lowering.md), and
  that of a generic function stays open until something tells its types. An arrow would
  tell them here, once for all uses. A binder in braces tells none, so the function
  stays open in the body, and each call of the input finds the instance for its own
  arguments. `use` above calls two instances of `| x -> x`.
- The input may be handed on to another such input, also by a function to itself. It
  holds what any function value holds, but no owner of its own.
- The binder may name several parameters, as `{a b : type}`, and several may follow each
  other.

[arrows.lyr](arrows.lyr) decides this in `take_function`.

## Local functions

A [local function](../elaborate/declarations.md#local-functions) with letters of its own
stays open in the same way, and each use finds its instance:

```lyren
let main : () -> (u32, bool) :=
  | () -> (
    let base := 5;
    let count : a -> u32 := | _ -> base;
    let same  : a -> a := | x -> x;
    (count "x" + same 3, same true)
  )
```

The local holds the words that its clause reads from around it, here `base`, and all
instances take the same words. A local that no use names has no code. `is_general` in
[locals.lyr](locals.lyr) tells such a local from one whose letters the function around
has bound, which has one instance in each instance of that function.

## Not yet

- A function that is one instance already is unsupported `instance`. The checker calls
  it a type error.
- So is an input whose type also names a parameter of the function around it, as `b` in
  `({a : type} -> a -> b) -> b`: only a call in the body could tell it.
- A name for such a type, as `let poly := {a : type} -> a -> a`, is unsupported
  `declaration`.
- `let g := f;` of such an input or local is unsupported `instance`, as for any generic
  function.
- A clause that writes no type for its input, as `| x -> x`, takes no owner, so
  `f (box 1)` needs a declared function.

The [programs](../../tests/compiler/placement/polymorphic.md) show most of these.
