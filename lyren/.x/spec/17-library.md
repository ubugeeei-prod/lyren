# Modules and library contracts

[16 · Integer division](16-division.md) · [Contents](README.md) · [18 · Modules, layout and access](18-interfaces.md)

[Specification](README.md) · Book pp. 102–116, 130–199 · [Rust trait crosswalk](20-std-crosswalk.md)

## Default construction

Import `env.std.default.(default)` for generic construction. See the
[origin and effect rules](07-defaults.md#generic-default).

## Discovery and scope

Start completion at `env.`. A path describes where to find a binding. Availability depends on the selected target, effects, services and allocation budget. Completion should report these conditions.

| Path | Meaning |
| --- | --- |
| `env.builtin` | The primitives of the compiler. Only the modules of `env.core` read it, see [below](#declared-words). |
| `env.core` | Freestanding definitions. It [declares each word of the language](#declared-words) that is no syntax, grouped by what a reader looks for. |
| `env.s0` | What only [S0](s0/README.md) has: `env.s0.io` and `env.s0.mem`. An import of it in the full dialect is an error that says so. |
| `env.alloc` | Allocator-dependent operations, usable with a supplied allocator without OS services. |
| `env.std` | Discoverable standard facade including re-exports of core and allocation APIs. Bind `std` from here. |
| `env.package`, `env.module` | Root of the compiling package and current lexical module. |
| `env.parent.module` | Enclosing module. Repeat `parent` to ascend. Lookup cannot climb out of the package. |
| `env.deps`, `env.workspace` | Resolved dependency interfaces and workspace context. Workspace membership grants no implicit import. |
| `env.host`, `env.target` | Build machine and destination properties. Use `env.target.index_bits` for destination indexing and `env.target.find` for a [feature of the processor](35-abi.md#features-of-the-processor). |

```lyren
let env.(std, package, deps)

let std.(
  iter,
  iter.(from, filter, map, collect),
  option.(optional_map := map, and_then),
  io.(read_header := read_exact, writer.write_all),
)

let sibling := env.parent.module.lexer
```

`let std.iter.map` is sugar for `let map := std.iter.map`. Evaluate a selected root once. Expand grouped leaves to ordinary bindings. The left side names the local binding and the right side selects the source field. Reject duplicate local names such as `let std.(iter.map, option.map)`. Selecting a module and some of its members together is valid. In value position `player.(position.(x, y), stats.(hp, mp))` produces a nested pair of pairs. Only binding position introduces names. Check moves and borrows for the whole selection.

Imports are the first declarations of a file. Only comments may precede
them, and an import after another declaration is an error. No name is
imported implicitly, so a reader finds the origin of every name at the
top of the file that uses it.

### Lists of imports

A list of an import may hold a list of its own for each of several modules, to any depth.
So one line says what a file takes of `env.core`, and one what it takes of `env.std`:

```lyren
let env.core.(
  io.(println),
  num.(u32),
  option.(none, some),
)
let env.std.(list, list.(list, sum_of := fold), option.(or_value))
```

From three modules on, each list has a line of its own.
[lyr fmt](../../fmt/README.md#imports-that-become-one) gathers imports in this way:

```lyren
let env.core.(
  array.(slice, vec),
  effect.(fail, state),
  mem.(alloc, box, mut, ref),
  num.(u8, u32, u64),
  option.(none, option, some),
)
```

Each element stands for the import that has the path in front of the list and the element
behind it:

| Element | Meaning |
| --- | --- |
| `name` | That name of the module in front of the list |
| `local := name` | The same name, called `local` in this file |
| `path.(name, …)` | A list for the module below, as an import of its own |
| `first.second` | The whole module `first.second`, called `second` |
| `name` behind `env`, `env.core`, `env.std` or `env.deps` | The whole module `name` |

The last row is the only one that depends on the path. Those four hold modules and have no
names of their own, so `env.std.(list)` can mean nothing else than the module. Anywhere
else a plain name is a name of the module in front, and `env.demo.(right)` is an error if
only a module `env.demo.right` exists.

An error stands at the element and not at the import. A new name for a whole module, or
for a list, is not supported yet. Neither are these lists in S0 and in the files of the
dependent checker, where each module has an import of its own.

### Declared words

A program meets `u32`, `some` or `log` and has to find where it comes from. So each such
word is declared once, with its type and a comment, in a module of `env.core`:

```lyren
let env.core.universe.(type)

// A value that may be missing.
let {pub} option : type 0 -> type 0 := env.builtin.option

// The value is there.
let {pub} some : a -> option a := env.builtin.some

let env.module := env.core.option
```

A file imports what it uses, as `let env.core.option.(none, option, some)`, and may give a
word another name there. Such a declaration is an alias: its name stands for the primitive
itself, in patterns, layouts and types too, and nothing of it is left when the program
runs. The type is checked against the primitive, and a wrong one is an error, never an
axiom. Where the language cannot state the type yet, as for `attempt`, the declaration has
none, and its comment gives the rule.

Each of these modules is a file of [std/core](../../std/core/), as `env.core.num` is
`core/num.lyr`. The table lists current stage spellings. Under the
[text contract](14-data.md#text-representations), `str` names the owner and
`ref str` its view. The old owner spelling `string` then leaves the table.

| Module | Words |
| --- | --- |
| `env.core.abi` | `owned`, `status`, `from_code`, `code` |
| `env.core.arith` | `div`, `mod`, `quot`, `rem`, `fma`, `sqrt`, `fast`, `checked`, `overflowing`, `saturating`, `ieee`, `bits` |
| `env.core.array` | `array`, `slice`, `vec` |
| `env.core.bool` | `bool`, `true`, `false`, `decide_bool` |
| `env.core.effect` | `effect`, `log`, `state`, `fail`, `diverge`, `attempt` |
| `env.core.failure` | `oom`, `zero_divisor`, `bounds`, `invalid_shift`, `out_of_range`, `stack_full` |
| `env.core.io` | `print`, `println`, `debug` |
| `env.core.lazy` | `lazy` |
| `env.core.mem` | `ref`, `mut`, `cell`, `box`, `alloc`, `provider`, `arena`, `stack`, `mem`, `drop`, `linear`. Target also [`serves`, `reservation`](25-placement.md#providers-in-a-program) |
| `env.core.num` | `u8`, `u16`, `u32`, `u64`, `u128`, `i8`, `i16`, `i32`, `i64`, `i128`, `uint`, `int`, `f32`, `f64`, `float`, `rational`, `nat`, `succ`, `fin` |
| `env.core.option` | `option`, `some`, `none` |
| `env.core.path` | `path`, `transport`, `ua`, `glue`, `unglue`. `env.std.proof.path` re-exports the same `transport` |
| `env.core.proof` | `refl`, `elim`, [`omega`, `simp`, `grind`](12-kernel.md#search-by-omega-simp-and-grind), `refine`, `decide`, `yes`, `no`, [`cast`](27-transport.md#reindexing-a-value) |
| `env.core.ptr` | `ptr`, `ptr_mut`, `unsafe` |
| `env.core.reflect` | `derive` |
| `env.core.result` | `result`, `ok`, `err`, `inl`, `inr` |
| `env.core.simd` | `simd`, `select_lanes` |
| `env.core.sync` | `atomic`, `relaxed`, `acquire`, `release`, `acq_rel`, `seq_cst` |
| `env.core.syntax` | `expr`, `quote`, `splice` |
| `env.core.task` | `async`, `future`, `join`, `race`, `scope`, `spawn` |
| `env.core.text` | `string`, `str`, `bytes`, `char`, `template` |
| `env.core.unit` | `unit`, `never` |
| `env.core.universe` | `type`, `level`, `usage`, `max` |

Most of these words are primitives, so an import of one adds nothing to a unit. Only
[`env.core.abi`](../../std/core/abi.lyr) has a source that a unit takes: `owned` is a
primitive there, while [`status`](35-abi.md#native-status-results) is an ordinary sealed
type over `i32`, with `from_code` and `code` as its only ways in and out.

A row that names [`stack_full`](31-cost.md#depth-and-effects) is checked like any other.
The checker does not [infer it](../../elaborate/effects.md#a-full-stack) at a growth
without a bound yet.

Only syntax needs no import: the keywords, `env`, `new`, `opaque`, `foreign`, `layout` and
its modifiers. A word behind a dot, as `await` in `job.await`, belongs to the type in front
of it. The words that
[declare an operator](02-language.md#declaring-operator-groups), as `precedence` and `sum`,
have their meaning in that declaration alone.

The [modules of a unit](../../elaborate/modules.md#declared-words) say what the full
dialect has of this. `lyr` refuses a file that uses a word without its import. The filters
behind it know the words without one, so the short cases of this specification leave the
imports out. `print`, `println` and `debug` never were in scope: without the import the
names belong to the unit.

## Encapsulation

A module can be a product computed by ordinary bindings. A local helper stays private unless a value granting access escapes. Return selected fields to a parent. Give another package only its declared public projection. For example, `let {pub} check := | input -> run input` publishes `check` while keeping the helper `run` private. A dependency selects `env.deps.compiler.check`. See [binding visibility](18-interfaces.md#binding-visibility). Pass a smaller explicit product to a collaborator. Do not infer structural subtyping.

An alias preserves the original identity and access requirements. Re-exporting a function grants that operation without implicitly publishing captured helpers or a nominal representation. To preserve a nonzero ID invariant, expose a checked constructor, an observer and the nonzero theorem. Keep unchecked construction private. Renaming an export can retain both names during migration. Removing the old field breaks callers even when the implementation survives. See [loading and coherence](18-interfaces.md#loading-and-coherence) and [types without their constructors](18-interfaces.md#types-without-their-constructors).

## Iteration and user types

Use [one traversal protocol](43-operations.md#one-traversal-protocol) across containers and generated sequences. Resolve `from` through an explicit operations argument, a unique applicable local dictionary or the defining origin. Diagnose ambiguity. Keep alternative orderings explicit. Users need only supply the primitive operations and evidence required by the derived functions.

```lyren
let env.core.num.(nat)

let span := (
  lo : nat,
  hi : nat,
)

let advance_span : span -> step span nat :=
  | s when s.lo < s.hi -> emit (s.lo, span (lo := s.lo + 1, hi := s.hi))
  | _                  -> done

let traversal := std.iter.derive advance_span

let squares :=
  span (lo := 2, hi := 7)
    |> from {ops := traversal}
    |> filter even
    |> map square
    |> collect
```

With the usual `even` and `square`, consume 2 through 6 and produce 4, 16 and 36. Publishing the unique traversal in the type's operations permits plain `from`. A traversal packages state and an advance function. `done` ends consumption, `skip next` advances without yielding and `emit (item, next)` yields once. Deriving iteration does not prove termination. For this span use the remaining distance to the upper bound on live states. A potentially endless chain of skips cannot claim productivity.

`|>` evaluates the left input once before evaluating the stage and supplies it last. Thus `acquire () |> select (config ())` acquires before configuring. Pipelines bind below arithmetic and above sequencing. Lazy stages pull only on demand. `take` must not fetch an extra item after reaching its limit. `filter` may advance without producing anything. `map` transforms only emitted items. `zip` stops at the shorter side. `fold` threads its accumulator in traversal order. Short-circuit terminals stop pulling on a decisive result. Release the unconsumed state on every exit.

`collect` consumes once into a vec with the default allocator. Use `collect_in arena` to select storage, `collect_as target` to call `target.from_iter` for a set or custom sink, and `fill_into` or a bounded fold for caller-owned storage. Expected return type alone does not silently switch sinks. Expose capacity exhaustion and allocation effects. Known sources and stages should lower to a loop with no mandatory intermediate list, boxing or indirect calls.

## Other services

- `option.map` runs on the present branch. `and_then` avoids nesting the result. Result adapters preserve the untouched error. Use an explicit conversion operation for fallible changes of representation.
- Slice operations borrow the original storage. Split mutable views only with disjointness evidence. A deque may expose two runs. Do not assume contiguous storage or promise stable hash iteration without an ordering contract.
- A reader supplies `read` on a mutable source and mutable byte slice. Bound the reported count by capacity. `read_exact` and `write_all` loop over short transfers, advance only by confirmed progress and handle premature EOF or zero progress. Preserve partial progress where promised. Keep buffering, ownership, cancellation and close failures observable.
- Use [resource contracts](21-resources.md) for smart pointers, synchronization, futures, atomics, memory and SIMD. A facade alias cannot conceal host I/O in `no_std` or allocation in `no_alloc`. A pure `std.iter.map` re-export can be used in either profile when the callback and traversal qualify.

The [method inventory](20-std-crosswalk.md) records the desired breadth of explicitly selectable functions. Per-operation signatures, availability, stabilization and conformance are tracked in [#74](https://github.com/lyren-lang/lyren/issues/74).
