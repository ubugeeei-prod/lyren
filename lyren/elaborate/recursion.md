# Recursive groups

[Lyren checking](README.md) · [08 · Recursive groups and productivity](../.x/spec/08-recursion.md) · [Recursion replay](../../tests/compiler/recursion/)

The group filter runs after name resolution and before type checking: it checks [binding scopes](README.md#binding-scopes), identifies strongly connected recursive groups, verifies strict positivity of types, and checks termination or stream productivity of functions. Only accepted units proceed to the checker.

When checking an export, [the filter](recursion.lyr) follows names to their
terminal expression within the declaration count. It shares the shape of
that expression across exports and checks visibility for each export.
A [typed constant](../../tests/compiler/inference/cases/long_values.lyr)
can use private values in its body. A [public alias](../../tests/compiler/inference/cases/long_refinement.lyr)
still exposes the private refinement it names.

## Pipeline and requests

[groups.files](groups.files) joins the [syntax arena](../syntax/arena.files)
and [node traversal](node_layout.lyr) with the tree reader and the shared
checker passes. It then joins the passes below, [recursion.lyr](recursion.lyr)
and [grouping.lyr](grouping.lyr). The editor uses
[occurrences.lyr](../lsp/occurrences.lyr) in place of the last file to record
`note_use`, `note_binder` and `note_label`.

| Pass | Role |
| --- | --- |
| [groups.lyr](groups.lyr), [denoted.lyr](denoted.lyr) | Classifies declarations (sum + constructors, record, nominal, transparent type alias, function, value) and separates types from values (`option meters` vs `meters 3`). |
| [references.lyr](references.lyr), [misnamed.lyr](misnamed.lyr), [phases.lyr](phases.lyr) | Collects declaration references (shadowed by locals/patterns/fields; skips labels, effect names except `fail T`/row aliases, regions; constructors map to sums); rejects unbound pattern heads; checks public-binding interfaces and [build-time phases](stages.md) (`rejected stage`). |
| [components.lyr](components.lyr) | Iterative Tarjan SCC (explicit stack, avoiding S0 [call-depth limits](../.x/spec/s0/nested-calls.md)) and size-change graph closure. |
| [positivity.lyr](positivity.lyr) | Checks strict positivity and coinductive status of type groups. |
| [termination.lyr](termination.lyr), [facts.lyr](facts.lyr), [view_sizes.lyr](view_sizes.lyr), [counted.lyr](counted.lyr), [steps.lyr](steps.lyr), [stable.lyr](stable.lyr) | Builds size-change graphs from structural/numeric/length descents and tracks exclusive-loan stability. |

**Requests**: `G` prints `accepted` + decided groups (e.g. `accepted inductive nat total even,odd`, `accepted coinductive stream productive ones`, trailing ` comptime` if present) or a verdict (`rejected positivity@142` for TYP.REC.003 in [fields.lyr](../.x/tests/types/recursion/fields.lyr)).

`W` and the final line of `N` append a reason when available. For example,
an unknown name gets `unknown`. For a positivity error, `function_input`
identifies a recursive occurrence in a function domain. `opaque_parameter`
and a tab-separated constructor name identify a parameter without a checked
strict-positivity summary, as in `rc tree`. Computing a parameter summary
alone cannot attach a reason to a later error. The [editor](../lsp/value_words.lyr)
uses the same words for CLI and LSP diagnostics.

## Strict positivity and type groups

Every sum constructor field, stated record field type, and nominal representation may reference its group only strictly positively (offending offset reported):

- **Direct & product**: a group member, a member applied to group-free arguments (`tree a`), and products (including labeled fields) are positive; `tree (tree a)` is rejected. The arguments may differ from the parameters, as in `node (nest (a, a))` for `nest a`, whether or not the clause writes its sorts. The kernel checker asks for uniform parameters and refuses these ([PRF.SUM.025, 040 and 041](../.x/tests/evidence/sums/)).
- **Functions**: domains must be group-free (`tree -> nat` and `(tree -> nat) -> nat` are rejected); codomains and failure payloads (`/ fail (knot -> u32)`) are checked positively; other effect arguments are opaque.
- **Aliases**: transparent aliases referencing the group join it and expand in place (`(tree, tree)`, `| (a : type) -> (a, a)`, constructor aliases like `let maybe := option`); bare-param clauses stay functions.
- **Summaries**: applied type constructors must keep the argument's parameter strictly positive (`option`, `result`, `array`, `box`, `vec`, `future`, `lazy` per [chapter 08](../.x/spec/08-recursion.md#inductive-declarations); `ref`, `mut`, `cell`, non-type declarations, and type-constructor params like `f` have no summary). Only the first 4 parameters store a 1-byte summary (later param -> `unsupported recursion`; value-indexed family param -> `unsupported type`).
- **Coinduction**: occurrences under `lazy` (directly or via a summary recording `lazy`, e.g. `wrap tree` for `w (lazy a)`) make the group coinductive (else inductive); total functions cannot shrink coinductive values.
  The [parser](lazies.lyr) marks the arrow it generates for a delayed payload
  with `arrow_once`. The group filter retains the delay in the parameter summary
  and follows the body of the generated unit clause when checking productivity.
  A written function type with the same domain and result carries no such mark.
- **Stated results & initializers**: constructor results must name the declaring family and preserve its leading type parameters in order (violations reject `type`); indices may refine results but cannot name the group. Multi-clause type families yielding sums (e.g. D04 index-split clauses) give `unsupported type`. Typed field initializers (`next := (none : option link)`) check as field types; untyped initializers reject any group reference. Groups mixing types and functions/values give `unsupported recursion` at the first value/function.

## Termination and size-change graphs

A function group is `total` if certified, else it retains `diverge` (runnable, not reduced during conversion). Any member whose saturated written arrow omits `diverge` (or any top-level value in a group, e.g. `let count : u32 := count`) rejects `termination` if uncertified.

### Without a signature

A clause annotating all inputs and its result (or guarded single-input clauses of one named type omitting rows, [annotated.lyr](annotated.lyr)) can recurse with the same descent and [productivity](../.x/tests/types/recursion/guards.lyr) checks (unless writing `/ diverge`):

```lyren full
let env.core.(
  array.(array),
  mem.(ref),
  num.(nat, u32),
)

let sum :=
  | {n @ 0 : nat} (xs : ref (array u32 n)) (stop i total : u32) {h @ 0 : stop ≤ n}
    : u32 -> match i with
      | k when k < stop -> sum xs stop (k + 1) (total + xs[k])
      | _               -> total
```

[interfaces.lyr](interfaces.lyr) initially assumes the written or empty row; if the inferred row differs after numeral settling, [callees.lyr](callees.lyr) re-checks the unit (provisional verdicts from changed rows do not stick; cyclic `attempt` needs an expected error type, else `unsupported recursion`; see [functions.lyr](../.x/tests/evaluation/programs/functions.lyr), [claims.lyr](../.x/tests/evaluation/programs/claims.lyr), [chapter 28](../.x/spec/28-computation.md)). Masks, host ops, parameterless ops, and fixed-address failures survive re-readings; other inferred rows, local regions (a written `state s` of an input is fine), effect variables, function inputs, or loan/arena/function results give `unsupported recursion`.

A single clause, also one that the parse filter joined, may leave types out
([INF.NAME.646–652](../.x/tests/inference/names/recursive.lyr)):

```lyren full
let env.core.num.(u32)

let fact :=
  | n -> match n with
    | 0 -> u32 1
    | _ -> n * fact (n - 1)
```

A recursive call then has the types that the inputs have so far and an unknown result
([interfaces.lyr](interfaces.lyr)). All recursive calls share them, also those of other
functions in the group, and the end of the clause compares them with what the body gives.
Each input and the result has to be a plain value as above, and the result has to copy:
whether the body [uses an owner twice](../../tests/soundness/ownership/inferred_recursion_capture.lyr)
was decided before its type was known. A number that the calls fix has one width for all
of them. A type parameter, as the element of a list in `len`, still needs a signature.

Such a clause has to end, as one with a signature does, unless its result writes
`/ diverge`. The group filter knows no type, so it takes an input that the clause matches
against a numeral for unsigned. Once all types are known, [signed_cycles.lyr](signed_cycles.lyr)
refuses a cycle with [another type there](../../tests/soundness/types/inferred_recursion_signed.lyr).
A cycle that lacks a proof where the clause computes with an input without a type is
`unsupported recursion`. An input that is only handed on is no smaller for any type, so
such a cycle is rejected.

### Sizes, bounds, and graphs

- **Structural sizes**: inputs carry sizes; inductive constructor patterns (`match`, clause input, `let`, and component-wise on inline products) yield strictly smaller payloads; whole aliases preserve size; coinductive payloads and rebuilt/call values carry none. A capture of a [text pattern](guards.md#text-captures) is smaller than the subject if a fixed piece of it is not empty ([view_sizes.lyr](view_sizes.lyr), [cases](../.x/tests/types/recursion/texts.lyr)); what an extractor in a hole gives carries none. Typed bindings like `(cons : t)` bind even over constructors.
- **Numeric & binary-search bounds**: integer comparisons from arms, guards, and `∧`/`∨` left operands prove descents toward decimal or [hexadecimal bounds](../.x/tests/evaluation/programs/hexadecimal.lyr) or inputs ([chapter 08](../.x/spec/08-recursion.md#recursion-on-numbers); signedness respected; upward and downward steps do not compose). For unsigned `lo < hi`, `let mid := lo + div (hi - lo) 2;` (prelude `div`, exact guard pair) proves `lo ≤ mid < hi`, covering both `mid` (decreasing upper) and `mid + 1` (increasing lower without wrap) in [RUN.PROG.207](../.x/tests/evaluation/programs/lengths.lyr), while `mid` as lower fails (RUN.PROG.208).
- **Input & length bounds**: `i + 1` under `i < n`, `i < slice.len xs`, `i < str.len xs`, or `i < vec.len xs` (including `ref`/`ref {r}`/fields, and `mut` [while stable](#behind-an-exclusive-loan)) certifies single-function loops passing the bound unchanged (changing bounds, multi-function loops, negative literals or literals wider than 32 bits -> `unsupported recursion`).
- **Graphs, composition & escapes**: each call tracks the first 8 inputs (`smaller`, `closer_to_bound`, `equal`, `unknown`; omitted rotating args like [ninth_rotated](../.x/tests/types/recursion/loops.lyr) -> `unsupported recursion`). Every idempotent self-loop in the transitive closure must shrink a diagonal entry. Because each output row has <= 1 source input, [components.lyr](components.lyr) composes in <= 2 row reads per output row (still charging 1 step per entry). Non-full calls (partial applications, arguments, incomplete pipelines; parens around full calls/callees allowed) escape and fail certification.

### Behind an exclusive loan

`mut t` inputs and their pattern parts track [stable projections](../.x/spec/08-recursion.md#stable-projections) until a possible write:

```lyren full
let env.core.(
  effect.(state),
  mem.(mut),
  num.(u32),
)

let double : mut list -> u32 / state :=
  | nil -> 0
  | cons ((x : mut u32), (rest : mut list)) -> (
    x := x * 2;
    1 + double rest
  )
```

Writes invalidate a place, its ancestors, and its descendants; disjoint pattern bindings (`x` vs `rest`) stay independent, while separate patterns on one place alias. Without types, any use except match subject, `let` alias, index base, length arg, operand of arithmetic or a comparison, or recursive-call arg (checked before invalidating its own args) counts as a write; guards only read. `xs[i] := e` invalidates `xs`'s size but preserves its length; match arms branch and intersect; closures invalidate outer sizes and count as writes. Gaps: `p.n := e`, `ref` reads, and `match (xs, n)` invalidate the whole place; max 32 tracked places.

A direct update such as `m := m - 1` under `0 < m` can establish a
[new, smaller size](stable.lyr) for an exclusive integer input. So can
`m := m + 1` under `m < stop`, if each call passes `stop` on, and a name that
holds such a number, as `less` behind `let less := m - 1`. The
[ordinary numeric rule](steps.lyr) checks the value against the
entry value before the write invalidates its aliases. Only the assigned
name gets the new size, only for the rest of this sequence and only
while stable. A later write can invalidate it again. A second step such as
`m := m - 1; m := m - 1` proves nothing, since no guard speaks of the number in
between. A transition predicate alone allows a path without a write. See the
[decreasing and idle calls](../.x/tests/ownership/evidence/stores.lyr), the
[other steps](../.x/tests/ownership/evidence/descents.lyr)
and the [branch that skips the write](../../tests/soundness/types/ends_store_branch.lyr).

## Coinductive productivity

Groups whose members all have written coinductive sum results/types check **productivity** instead of termination (D56; failing total functions or values reject `productivity`):

- **Returned place & guards**: flows through groups, sequence tails, and match arms. Coinductive constructors/records/plain nominals (not `with` constructors) delay `lazy` fields (including labeled args); recursive calls/values inside delayed fields are guarded (no graph edge), while unguarded tail calls form edges.
- **Consumers & cycles**: any other use (`let`, match subject, function arg even if `lazy`, non-group constructor like `some (ones ())`, or `let` inside a lazy field like `cons (1, (let r := ones (); r))`) consumes the stream and fails like an escape. Unguarded edges must form zero cycles (even shrinking ones). Diverging calls before constructors are ordinary effects.

## States that hold themselves

An `async` function keeps its locals and what is left to do in a state, and whoever awaits it has that state within its own one. [retained.lyr](retained.lyr) rejects `frame` where a member of a recursive group awaits another one with something left to do, if both write `async` in their row ([chapter 28](../.x/spec/28-computation.md#recursive-suspension), [#3582](https://github.com/lyren-lang/lyren/issues/3582)):

| Call of a member | Verdict |
| --- | --- |
| `1 + (future (down (n - 1))).await`, `(down (n - 1); 3)`, below `with defer`, `with scope` or an argument | `rejected frame` at the `.await` or the call |
| `down (n - 1)` or `(future (down (n - 1))).await` in the [returned place](#coinductive-productivity) | Accepted. It takes the state of its caller |
| `let later := future (down (n - 1));`, then `1 + later.await`, also by another name for it, a part of a product or a future around that await | `rejected frame` at the `.await` |
| The same with `later.await` in the returned place, or without an await | Accepted |
| In a future that `spawn`, `join` or `race` takes | Accepted here even with work left. The [target rule](../.x/spec/28-computation.md#boxed-futures) requires a cut in every retained cycle ([#10069](https://github.com/lyren-lang/lyren/issues/10069)) |

A name counts if its value is such a future, a sequence or a match that gives one, or another such name. A box around the future cuts the cycle.

The walk marks a future and each use of its name while that name is in scope.
A sequence or match can then return a local after its binding has gone away.
Once the reference pass finishes, its 8 KiB of marks suffice for one bit per
syntax node, even when several calls belong to a single future.

A row of `async` that is only inferred, an owner that is dropped behind a call in the returned place, a member used as a value, and a future that a lambda gives back are not seen. The lowering refuses what is left ([task_recursion](../../tests/compiler/coda/next/program_refusals.txt)).

Examples: [EFF.TASK.867 and 885–890](../.x/tests/effects/tasks/retention.lyr), and [083–086 and 826–832](../.x/tests/effects/tasks/held_futures.lyr) for names.

## Tasks for the scope of a caller

A function may `spawn` outside of any `with scope` in it. Then each call gives the task to the scope around that call, with its effects and failures ([chapter 29](../.x/spec/29-concurrency.md#scope-requirements), [#3582](https://github.com/lyren-lang/lyren/issues/3582)). [submissions.lyr](submissions.lyr) reads from the source which functions do so, themselves or by a call, and checks each body with a scope that stands for that of the caller. The type does not tell, so what a use needs is checked where the function is named:

| Use or body | Verdict |
| --- | --- |
| A direct call with all inputs, below `with scope` or in another such function | Accepted. Each call has [places of its own](../coda/suspension.md#tasks-of-a-scope) for the tasks |
| A `spawn` or such a call in `main` without a scope | `rejected submission` |
| A call back into the group while a task of this level may run | `rejected capacity`, since each level would need another place |
| A call of itself in the returned place after each task was awaited | Accepted. The next level is a [turn of a loop](../coda/inlined.lyr) and uses the same places |
| Such a call with something left to do | `rejected frame`, as in the table above |
| Such a call in a loop, below `with alloc`, of another member of the group, or in a function that leaves a task in another arm | `unsupported recursion` |
| The function as an argument of a [declaration that only calls it](#functions-handed-to-a-call) | Accepted. The call of that declaration needs the scope |
| The function as another value, a call without its last inputs, or one in a future, a lambda or the clause of a handler | `unsupported expression` |
| A generic function whose tasks have fixed effects | Accepted. What a type parameter stands for may hold no loan if a task takes it ([type parameters without loans](loans.md)) |
| A task whose effects have a variable | `unsupported generic` |
| A task that takes a loan, or a function, future or other value that may hold one | `unsupported region`. Move the value into the task or await it in the scope of the owner |
| A task that allocates, or takes what an arena may serve, where an arena inside the scope serves the call or a name | `unclear region` |
| A result that is a task | `unclear region` |
| Any such function in a program that needs [separate compilation](../build/commands.md) | Refused by `next_split`, since an interface has only the type |

Examples: [EFF.TASK.892–897 and 907–909](../.x/tests/effects/tasks/retention.lyr), and [820–825](../.x/tests/effects/tasks/submitted.lyr) for the turns and failures of such tasks ([native code](../generate/turns.md#tasks-for-the-scope-of-a-caller)).

### Functions handed to a call

In `twice submit` the body of `twice` calls `submit` by the name of its input, so the task goes to the scope around the call of `twice`. [handed_submissions.lyr](handed_submissions.lyr) accepts that if the callee is a declaration of the unit with one clause and without type parameters, its clause names the input, and the body does nothing with that name but call it with all inputs. The call may stand in an arm, but not in a future, a lambda, a loop or below `with`, and nothing may bind the name again. Any other way to hand on such a function is `unsupported expression`, since no type says what the callee does with it.

Examples: [EFF.TASK.052–054](../.x/tests/effects/tasks/task_slots.lyr), and 868 and 869.

### A limit of the tasks in a scope

A build may cap how many tasks a scope holds at a time. Request `L` takes that number and a line break in front of the image and answers as `C` does, unless a scope may need more: then `rejected capacity` at the call or the `spawn` that first may pass the limit. Without a limit nothing is counted. The limit never changes what an accepted program does. No field of a configuration gives it yet ([#10249](https://github.com/lyren-lang/lyren/issues/10249)), so only the [conformance adapter](../.x/runner/environments.lyr) sends it.

[slots.lyr](slots.lyr) walks each body once the other checks have passed. For a function that spawns for its caller it keeps two numbers, the most places that a call needs at a time and the places that it leaves taken ([chapter 29](../.x/spec/29-concurrency.md#scope-requirements)):

| Source | Count |
| --- | --- |
| `spawn` | One more. Dropping the handle gives back nothing |
| `.await` of a task, also by another name, or of a `join` or `race` of tasks | Gives back their places |
| `match`, and the right side of `&&` and `||` | The most of all ways through, for both numbers |
| A loop | Walked again if a turn leaves more than it found. Each later turn adds as many again, so the walk goes on with the first turn that passes the limit, whatever the limit is |
| `with scope` | Counts from zero. Its end changes nothing outside |
| A call with functions that spawn among its arguments | The body of the callee is walked with these functions |
| A failure that `with attempt` may catch | The most that any place leaves that may fail |

The walk does not follow a task into a product that a pattern takes apart, a field, a result or a future. An await there gives back no place. If the limit is then passed, the verdict is `unsupported expression` and not a refusal that may be wrong.

A count ends at 65,534, which stands for that many or more. It proves that a lower limit is passed. Against this limit or a higher one it proves nothing, so the verdict is [`limit tasks`](limits.md). A program whose counts stay below is checked against any limit.

Examples: [EFF.TASK.868, 869 and 894–896](../.x/tests/effects/tasks/retention.lyr), and [842–849 and 080–082](../.x/tests/effects/tasks/task_slots.lyr). [Suite 45](../../tests/compiler/judgments/tasks.lyr) asks for the limits around the last count.

## Limits and cost

- **References**: [groups.lyr](groups.lyr) allocates 65,520 2-byte slots (131,040 bytes at arena end, followed by editor [occurrences](../lsp/occurrences.lyr)), recording each target once per declaration; [Suite 43](../../tests/compiler/recursion/README.md) verifies a recursive edge after 8,192 leaf references.
- **Closure & hash index**: per group, max 512 graphs and 65,536 closure steps (reusing 4,096 bytes for caller/callee hash probing in insertion order and 12 KiB of 16 KiB for caller/callee adjacency lists so self-calls and earliest diagnostics stay deterministic; limits report at group root). Non-total groups keep `diverge` when limits hit instead of failing.
- **Depth & timing**: alias chains up to 23 pass (24 -> `limit depth`); chained summaries up to 15 pass (16 -> `limit depth`, preventing the old native stack overflow at 22). A 10-function ring retains `diverge` in 0.18 s; a 14-function total ring hits `limit calls` in 0.19 s.
