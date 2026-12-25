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
| `env.builtin` | Compiler primitives. Keep this boundary small and expose ordinary library paths for common use. |
| `env.core` | Freestanding definitions. Group numbers under `num`, storage under `mem`, raw operations under `ptr`, vectors under `simd`, atomics under `sync` and handlers under `effect`. Expose `type`, `path`, `proof`, `reflect` and `syntax` through the same mechanism. |
| `env.alloc` | Allocator-dependent operations, usable with a supplied allocator without OS services. |
| `env.std` | Discoverable standard facade including re-exports of core and allocation APIs. Bind `std` from here. |
| `env.package`, `env.module` | Root of the compiling package and current lexical module. |
| `env.parent.module` | Enclosing module. Repeat `parent` to ascend. Lookup cannot climb out of the package. |
| `env.deps`, `env.workspace` | Resolved dependency interfaces and workspace context. Workspace membership grants no implicit import. |
| `env.host`, `env.target` | Build machine and destination properties. Use `env.target.index_bits` for destination indexing and `env.target.find` for a [feature of the processor](35-abi.md#features-of-the-processor). |

```lyren
let env.(std, package, deps)

let std.(
  iter, iter.(from, filter, map, collect), option.(optional_map := map, and_then),
  io.(read_header := read_exact, writer.write_all),
)

let sibling := env.parent.module.lexer
```

`let std.iter.map` is sugar for `let map := std.iter.map`. Evaluate a selected root once. Expand grouped leaves to ordinary bindings. The left side names the local binding and the right side selects the source field. Reject duplicate local names such as `let std.(iter.map, option.map)`. Selecting a module and some of its members together is valid. In value position `player.(position.(x, y), stats.(hp, mp))` produces a nested pair of pairs. Only binding position introduces names. Check moves and borrows for the whole selection.

Imports are the first declarations of a file. Only comments may precede
them, and an import after another declaration is an error. No name is
imported implicitly, so a reader finds the origin of every name at the
top of the file that uses it.

## Encapsulation

A module can be a product computed by ordinary bindings. A local helper stays private unless a value granting access escapes. Return selected fields to a parent. Give another package only its declared public projection. For example, `let {public} check := | input -> run input` publishes `check` while keeping the helper `run` private. A dependency selects `env.deps.compiler.check`. See [binding visibility](18-interfaces.md#binding-visibility). Pass a smaller explicit product to a collaborator. Do not infer structural subtyping.

An alias preserves the original identity and access requirements. Re-exporting a function grants that operation without implicitly publishing captured helpers or a nominal representation. To preserve a nonzero ID invariant, expose a checked constructor, an observer and the nonzero theorem. Keep unchecked construction private. Renaming an export can retain both names during migration. Removing the old field breaks callers even when the implementation survives. Module loading, opaque sealing and coherence are tracked in [#72](https://github.com/ubugeeei-prod/lyren/issues/72).

## Iteration and user types

Use [one traversal protocol](43-operations.md#one-traversal-protocol) across containers and generated sequences. Resolve `from` through an explicit operations argument, a unique applicable local dictionary or the defining origin. Diagnose ambiguity. Keep alternative orderings explicit. Users need only supply the primitive operations and evidence required by the derived functions.

```lyren
let span := (lo : nat, hi : nat)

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

`collect` consumes once into a vector with the default allocator. Use `collect_in arena` to select storage, `collect_as target` to call `target.from_iter` for a set or custom sink, and `fill_into` or a bounded fold for caller-owned storage. Expected return type alone does not silently switch sinks. Expose capacity exhaustion and allocation effects. Known sources and stages should lower to a loop with no mandatory intermediate list, boxing or indirect calls.

## Other services

- `option.map` runs on the present branch. `and_then` avoids nesting the result. Result adapters preserve the untouched error. Use an explicit conversion operation for fallible changes of representation.
- Slice operations borrow the original storage. Split mutable views only with disjointness evidence. A deque may expose two runs. Do not assume contiguous storage or promise stable hash iteration without an ordering contract.
- A reader supplies `read` on a mutable source and mutable byte slice. Bound the reported count by capacity. `read_exact` and `write_all` loop over short transfers, advance only by confirmed progress and handle premature EOF or zero progress. Preserve partial progress where promised. Keep buffering, ownership, cancellation and close failures observable.
- Use [resource contracts](21-resources.md) for smart pointers, synchronization, futures, atomics, memory and SIMD. A facade alias cannot conceal host I/O in `no_std` or allocation in `no_alloc`. A pure `std.iter.map` re-export can be used in either profile when the callback and traversal qualify.

The [method inventory](20-std-crosswalk.md) records the desired breadth of explicitly selectable functions. Per-operation signatures, availability, stabilization and conformance are tracked in [#74](https://github.com/ubugeeei-prod/lyren/issues/74).
