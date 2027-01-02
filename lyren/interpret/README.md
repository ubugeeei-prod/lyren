# Reference evaluator

Runs a Lyren unit accepted by the [Lyren checker](../elaborate/) and
records guard entries, selected arms, and resource destructions ([pure
guards](../.x/spec/06-guards.md), [checked execution](../.x/spec/30-execution.md)).
Trusts the checker's verdict—run the checker first. So no rule stands in two places: the
evaluator does not look for a conflict of loans, and `lyr run --interpret` stops at one
before a run starts. [MEM.BORROW.850–853](../.x/tests/ownership/borrows/through_letters.lyr)
have exclusive loans that go through type letters, closures and function values.

## Filter architecture and requests

Split into two C0-sized filters reading the parse filter's tree image: `interpret`
([run.files](run.files)) runs the unit and emits a binary trace, and `observe`
([observe.files](observe.files)) formats the trace in one line. Both begin with
[memory.lyr](memory.lyr) and [shared.files](shared.files) (after [module
writer](../modules/README.md) lowers [formats.lyr](words/formats.lyr) and
[widths.lyr](words/widths.lyr)), including [arena.lyr](arena.lyr),
[numbers.lyr](numbers.lyr), and [trace.lyr](trace.lyr).

- **`interpret` modules (in join order):**
  1. *Core & caching:* [spelled.lyr](spelled.lyr), [values.lyr](values.lyr),
     [evaluate.lyr](evaluate.lyr), [snapshots.lyr](snapshots.lyr),
     [facts.lyr](facts.lyr), [shapes.lyr](shapes.lyr), [calls.lyr](calls.lyr),
     [selections.lyr](selections.lyr), [plain.lyr](plain.lyr), [frames.lyr](frames.lyr)
     ([tail calls](calls.md#calls-in-last-position)), [guards.lyr](guards.lyr),
     [lent_patterns.lyr](lent_patterns.lyr).
  2. *Numbers & floats:* [numerals.lyr](numerals.lyr), [floats.lyr](floats.lyr),
     [literals.lyr](literals.lyr) ([floats.md](floats.md); shared with
     [generator](../generate/lowering.md)), [reals.lyr](reals.lyr),
     [rationals.lyr](rationals.lyr) ([fractions.md](../elaborate/fractions.md)),
     [operators.lyr](operators.lyr) ([arithmetic.lyr](words/arithmetic.lyr)),
     [overflow.lyr](overflow.lyr), [bits.lyr](bits.lyr) ([bits.lyr](words/bits.lyr)),
     [division.lyr](division.lyr), [wide.lyr](wide.lyr), [quotients.lyr](quotients.lyr),
     [quadruple.lyr](quadruple.lyr) ([quotient.lyr](words/quotient.lyr)),
     [fused.lyr](fused.lyr), [roots.lyr](roots.lyr), [lanes.lyr](lanes.lyr)
     ([lanes](operators.md#lanes)).
  3. *Records, handlers, memory:* [nominals.lyr](nominals.lyr), [records.lyr](records.lyr), [cells.lyr](cells.lyr),
     [updates.lyr](updates.lyr), [exchanges.lyr](exchanges.lyr),
     [empty_places.lyr](empty_places.lyr) ([places.md](places.md)),
     [handlers.lyr](handlers.lyr), [caught_types.lyr](caught_types.lyr) ([several
     failures](../elaborate/results.md#several-failures)), [requests.lyr](requests.lyr)
     ([handlers.md](../elaborate/handlers.md)), [settled.lyr](settled.lyr),
     [storage.lyr](storage.lyr), [pointers.lyr](pointers.lyr),
     [kept_numbers.lyr](kept_numbers.lyr),
     [addresses.lyr](addresses.lyr), [part_places.lyr](part_places.lyr),
     [lent_types.lyr](lent_types.lyr), [lent_results.lyr](lent_results.lyr),
     [lent_functions.lyr](lent_functions.lyr), [lent_writes.lyr](lent_writes.lyr).
  4. *Collections & binders:* [arrays.lyr](arrays.lyr),
     [array_copies.lyr](array_copies.lyr), [stored_arrays.lyr](stored_arrays.lyr)
     (sparse 16-way trie for `stack.array`), [array_loans.lyr](array_loans.lyr),
     [lent_parts.lyr](lent_parts.lyr), [lent_names.lyr](lent_names.lyr),
     [slices.lyr](slices.lyr), [locals.lyr](locals.lyr), [retained.lyr](retained.lyr)
     ([calls.md](calls.md)), [sums.lyr](sums.lyr), [results.lyr](results.lyr),
     [products.lyr](products.lyr), [letters.lyr](letters.lyr).
  5. *Concurrency, storage, staging, text, entry:* [futures.lyr](futures.lyr),
     [joins.lyr](joins.lyr), [tasks.lyr](tasks.lyr), [pauses.lyr](pauses.lyr)
     ([turns](ownership.md#turns-of-tasks)), [loops.lyr](loops.lyr),
     [atomics.lyr](atomics.lyr), [mutexes.lyr](mutexes.lyr), [channels.lyr](channels.lyr),
     [counts.lyr](counts.lyr)
     ([sharing.md](../elaborate/sharing.md#strong-and-weak-handles)),
     [vecs.lyr](vecs.lyr), [vec_storage.lyr](vec_storage.lyr),
     [appends.lyr](appends.lyr), [vec_turns.lyr](vec_turns.lyr),
     [general.lyr](general.lyr), [features.lyr](features.lyr)
     ([features.md](../elaborate/features.md)), [stages.lyr](stages.lyr)
     ([stages.md](stages.md)), [lasting.lyr](lasting.lyr)
     ([owners](stages.md#owners-that-live-on)),
     [extents.lyr](../compiler/layout/extents.lyr),
     [layouts.lyr](../elaborate/layouts.lyr), [queries.lyr](queries.lyr),
     [text.lyr](../syntax/text.lyr), [fragments.lyr](../syntax/fragments.lyr),
     [texts.lyr](texts.lyr), [octet_texts.lyr](octet_texts.lyr)
     ([texts.md](texts.md#how-a-program-reads-a-text)), [run.lyr](run.lyr),
     [watch.lyr](watch.lyr) ([stops.md](stops.md)), [main.lyr](main.lyr),
     [written.lyr](written.lyr).
- **`observe` modules:** [text.lyr](../syntax/text.lyr),
  [fragments.lyr](../syntax/fragments.lyr), [digits.lyr](digits.lyr),
  [observe.lyr](observe.lyr), [report.lyr](report.lyr). Both filters must match on
  `arena.lyr` and `trace.lyr`.

| Request | Output |
| --- | --- |
| `R` | One-line trace: `entries <n> body <names> drops <names> value <v>` |
| `L` | Same as `R`, plus `logs <entries>` |
| `D` | Same as `L`, plus `destroys <declarations>` in drop order before `logs` |
| `P`, `N` | [CLI reports for `lyr`](#reports-for-lyr) |
| `T` | [`lyr test --coverage`](../test/coverage.md#lyren) header (`T`, LE u32 steps, LE u32 source length, per-byte clause-entry flags) before `P` output (not accepted by `observe`) |
| `C` | That header alone, for the expressions at build time. `lyr test --coverage` adds it to what a native program told |

Checker `E` answers may follow the image: up to 1,024 `default` and
[dictionary](../elaborate/dictionaries.md) resolutions, [untyped numeral
types](operators.md), [expected records](../elaborate/products.md#expected-records), and
conversions (missing `E` makes `default` and untyped-numeral ops `unsupported 1`;
malformed rows/tails run nothing and `observe` prints `unsupported tree`).
Truncated/oversized traces or unknown requests print nothing.

[The writer](written.lyr) selects the tables to send after evaluation.
This leaves step accounting unchanged.

- `P` reads events only to print output. It keeps them through the last
  `log`, `print`, `println` or `debug`, omitting later guards, arms and drops.
  `T` writes its steps and coverage marks before the same `P` trace.
- For `invalid`, `unsupported` and `limit`, `D` sends empty declaration, event,
  value and text tables. So does `P` when the program produced no output.
  The tree, registers and text header remain. An explicit `fail` keeps its
  payload. `D` also keeps the full drop history of an explicit failure.

[Suite 47](../../tests/compiler/execution/replay.lyr) checks log order,
a final drop, a value limit and truncated traces. Its `L` runs still write
the full tables for the fuel checks.

```text
$ printf I | cat - lyren/.x/tests/guards/fallback.lyr | parse > fallback.image
$ printf C | cat - fallback.image | elaborate > fallback.checked
$ printf C | cat - fallback.checked fallback.image | settle
accepted
$ printf R | cat - fallback.image | interpret | observe
entries 1 body recover drops recover value 2
```

## Ownership at run time

See [ownership.md](ownership.md) for moves, loans, drops, temporaries, and task turns.

## Local bindings

`let x := e;` evaluates `e` once before binding `x` ([chapter
02](../.x/spec/02-language.md)); `let x : t := e;` applies width `t`; `let _ := e;`
drops immediately; shadowing hides earlier bindings. Locals own values like inputs
(borrowed locals become views; using a dropped view is `invalid 5`). On sequence exit or
failure, all still-held locals (including hidden ones) drop in reverse binding order;
futures move even when empty (`let _ := f;` ends retained loans). `let (a, b) := e;`
drops unnamed parts at sequence end
([rules.md](../elaborate/rules.md#bindings-of-a-pattern)), as does an opened [`box
p`](storage.md).

## Calls

Evaluates the callee, then arguments left-to-right in caller scope, then runs the clause
in its own frame; see [calls.md](calls.md). Operators (`+`, `-`, `*`, `&`, `|`, `^`,
`~`, shifts, comparisons, `∧`, `∨`, `¬`, overflow ops, division, and [float
equality](floats.md#equality)) are in [operators.md](operators.md); arrays and slices in
[arrays.md](arrays.md); boxes, arenas, and vecs in [storage.md](storage.md); `ptr`
provenance checks (`invalid 7`/`8`/`9`) in [pointers.md](pointers.md).

## Text

A text literal stores its literal and hole values; interpolation, printing, and `other`
fallbacks are in [texts.md](texts.md).

## Places that change

Assignments, `mem.replace`, `mem.swap`, and `mut` loans are in [places.md](places.md).
For [loops](../elaborate/updates.md#loop-headers), [guards.lyr](guards.lyr) holds new
state until arm cleanup and reuses the frame; [pauses.lyr](pauses.lyr) separates
state-computation vs arm pauses for single-unwind cancellation.

## Captures

Closure and future captures, lending walks, and unsupported cases are in
[captures.md](captures.md).

## Construction

- **Nominal types (`new`).** Plain `new u32` wraps its representation with written
  width; constructor clauses dispatch like [overloads](calls.md) in a nominal frame
  (ambiguous untyped numeral heads report unsupported rather than guessing; single-head
  clauses form guarded groups). Resolved `default ()` calls the unit constructor
  directly (else unsupported). Prints as `value retry_count 3`.
  The constructor of a [type with an
  index](../elaborate/declarations.md) evaluates each index in front of the content and
  drops it. `token 2` without the content is unsupported.
- **Records.** Two-pass construction: explicit fields evaluate left-to-right in caller
  scope, then fields initialize in declaration order seeing only prior fields
  (overridden initializers never run; written field types set numeric widths). Records
  own while any field owns; [local
  destructors](../elaborate/declarations.md#destructors) come from the parse filter;
  remaining fields drop last-to-first ([chapter
  26](../.x/spec/26-destruction.md#exit-paths)). [Counted
  payloads](../elaborate/sharing.md#payload-destruction) store `destructor_id + 1` in
  the upper half of [counts.lyr](counts.lyr)'s kind word (`0` = structural), detaching
  payload before calling `drop` and preserving pending failures.
- **Printing & projection.** `main` prints records (`value size (width 512, height
  512)`), products (`(3, (true, ()))`, `(3,)`, `(a := 1, b := 2)`), options (`none`,
  `some 5000000000`, `some -1`, `some (some 255)`), and `other` for functions/cells.
  `p.name` ([chapter 26](../.x/spec/26-destruction.md#field-projection-functions)) lends
  places/paths in place (including `ref`/`mut` arguments like `peek s.h` in
  INF.PROJ.027); temporary receivers drop after read or [call
  end](ownership.md#parts-of-temporaries); copying an owning field by value or from a
  temporary is `unsupported 1`.

## Failure

`fail x` ([chapter 21](../.x/spec/21-resources.md#effects-and-handlers), [chapter
30](../.x/spec/30-execution.md#integrated-mode)) halts evaluation, unwinds frames
newest-first (including already-evaluated call arguments and partial record fields),
owns `x` (dropped after `main` if uncaught: `drops end failed reason 7@199`), and
reports `failed <value>@<offset>`. Invalid drops/leaks during unwind still report
`invalid`.

- **`with attempt (e)` and `e?`.** Catches failures in `e` and yields `ok v` / `err x`
  (discarded scopes drop the inner payload directly). Binding/returning `attempt`,
  `attempt t`, or `alloc p` installs nothing; `| (x : a) -> attempt a` keeps type
  class/head without retaining `x` ([EFF.HANDLE.238,
  240](../.x/tests/effects/handlers/selected.lyr)). `e?` unwraps `ok` or re-raises `err`
  at `e`'s offset (EFF.FAIL.141–145). `let _ := with attempt;` scopes over the remaining
  sequence, keeping the last call's frame ([EFF.FAIL.240–249, 264–265,
  349–352](../.x/tests/effects/failure/selected.lyr)).
- **Typed failure sums & selective `attempt t`.** Multi-type sums ([EFF.FAIL.121–127,
  292–300](../.x/tests/effects/failure/held.lyr)) wrap payloads in `inl`/`inr` using
  checker order and remembered argument heads (ambiguous cases report `unsupported 1`,
  [EFF.FAIL.344, 392–394](../.x/tests/effects/failure/held.lyr)). `str` vs `string`
  distinguishes [checker-marked literals](../elaborate/answers.lyr) and `string.view`
  ([EFF.FAIL.364–367](../.x/tests/effects/failure/texts.lyr)). `with (attempt t) (e)`
  matches by head, tuple parts, `some` payloads, and [constructor
  aliases](../elaborate/declarations.md#higher-kinds)
  ([EFF.FAIL.404](../.x/tests/effects/failure/selected.lyr) follows 65 `option` and 8
  `u8` aliases); `none`, functions, parameterized types, labeled products, and untyped
  numbers stay `unsupported 1`.

## Outcomes

Printed as `<outcome> <detail>@<offset>` (prefixed with `comptime` for
[comptime](stages.md) runs). `invalid` indicates a checker soundness bug.

| Outcome | Detail |
| --- | --- |
| `invalid` | `1` use after move; `2` double drop; `3` leak; `4` non-exhaustive match; `5` use of view after owner drop; `6` loan conflict (aliased `mut` input, pending loan move, or live future reader); `7`/`8`/`9` [pointer misuse](pointers.md) |
| `unsupported` | `1` expression; `2` call (incl. [foreign](../elaborate/bindings.md#foreign-functions)); `3` stored loan; `4` missing/foreign `main`; `5` owning/future capture or cross-task [pointer](pointers.md#tasks); `6` unrecorded [host op](record.md); `7` unprintable `debug` value |
| `limit` | `1` declarations, `2` bindings, `3` events, `4` resources, `5` values, `6` steps, `7` depth |

## Reports for lyr

`lyr run --interpret` uses request `P`: writes `log` lines, raw `print`/`println`
[output](../.x/spec/30-execution.md#output), `value <v>` (omitted for
[`exit`](../.x/spec/30-execution.md#program-entry)), `debug` lines behind `\0d` (escaped
`\0` -> `\0\0`), then after final `\0`: `exit <n>` and diagnostic lines (`N34@81 main
failed with "too large"`):

| Code | Severity | Meaning |
| --- | --- | --- |
| `N34` | Error | Uncaught failure from `main` or `comptime` |
| `N35` | Warning | `unsupported` (`Not evaluated yet: ...`) |
| `N36` | Warning | `limit` on steps or [output](texts.md#limits) |
| `N37` | Error | `invalid` run |

## Limits and cost

| Limit | Bound |
| --- | --- |
| Declarations | 4,096 (including constructors, in 1,024 hash buckets) |
| Bindings | 512 |
| Events | 262,144 (105,000 alongside max values) |
| Resources | 262,144 (two states per byte in [storage.lyr](storage.lyr)) |
| Values | 640,000 16-byte records (522,000 alongside max events; never freed; unit/bools/`none`/prelude/unit vals shared; wide numbers take +1 per 4 words, so `2^65535 - 1` = 513) |
| Steps | 2,000,000 ([Steps](#steps)) |
| Depth | 120 minus `ceil(max_value_levels / 2)` (64 value levels max; direct `cons (n, box (build (n - 1)))` fits 19 boxes, `let rest := ...` fits 31) |
| Resolutions | 1,024 rows shared by defaults, dictionaries, lifetime ends and field captures |

Both filters use 32 MiB, including a 13,304,224-byte run arena and 2,052,608 bytes
through the last syntax node. The evaluator reserves another 262,080 bytes for its
[literal index](floats.lyr). The observer keeps about 240,000 bytes for output text.
Hash-bucket name
lookup + cached local slots cost ~520,000 B0 records/turn (1,000 function calls: 0.18 s
user time on `darwin-01`). Joined sizes: `interpret` = 736,600 / 2,883,583 bytes
(~145,600 / 585,982 [wide C0](../bootstrap/c0/core/README.md#units-with-more-tokens)
tokens); `observe` = 111,900 bytes (~23,200 tokens); `lookup_cost` = 0.28 s run + 0.03 s
observe on `darwin-01`.

The debugger and coverage share a [bit per source position](watch.lyr).
A debugger request sets breakpoints directly in the fresh arena, before
build-time evaluation. Only coverage records the bodies entered during
that evaluation. [Request T](written.lyr) expands the bits to one byte
per position when it writes its reply.

### What a run keeps

Memoized tables speed runs to 0.2–0.9× baseline
([evaluator.md](../../.x/bench/evaluator.md)) while preserving search step counts
(`pass_search`):

| Table | Entry | Cached answers |
| --- | --- | --- |
| [facts.lyr](facts.lyr) | 2 words / node | Declaration, alias target, local slot, scalar, numeral value, [call](calls.lyr)/[selection](selections.lyr) form, arm guard flag |
| [shapes.lyr](shapes.lyr) | 1 byte / node | Pattern head, input passing mode, in-place read flag |
| [plain.lyr](plain.lyr) | 1 word / 32,768 values | Moves/drops flag, contains-array flag, needs-type flag |
| [plain.lyr](plain.lyr) | 2 words / 512 values | No nested value dropped yet |

Value caches invalidate via `place_takes` (after non-trivial writes) and `count_drop`
(on drops/arena end/handle release), and disable completely in units naming
`ptr`/`ptr_mut`.

### Steps

One step charges each evaluation, hash-bucket comparison, capture check, 8 stack frames,
4 partial-app inputs, failed match arm, clause selection, 3 named inputs, [batched
countdown](calls.md#counting-down-in-one-frame) call/edge, type-letter scan arg, capture
source byte, lending walk node, 8 value-walk pairs, half of `mem.replace`/`mem.swap`,
[layout query](../elaborate/layouts.md#layout-queries) step, and
float/[wide](operators.md#wide-numbers) op.

B0 fuel is 160 billion records (32 MiB): plain call step ~29,000 records;
owning-vec/record step up to 36,300; unit read ~18,000/node (nodes past 32,760 charge as
steps); trace write 230/byte up to 14 MB (past 1,880,000 steps, charges 1 step per 128
trace bytes, then per 40 bytes past 8 MiB). Margins:
[call_budget.lyr](../../tests/compiler/execution/cases/call_budget.lyr) about half left
([fuel.lyr](../../tests/compiler/execution/fuel.lyr) fails `< 3%`);
[trace_budget.lyr](../../tests/compiler/execution/cases/trace_budget.lyr) (10 MB) ~60%
left; full budget ~1 s on `darwin-01`. A 100,000-turn loop completes at `<= 20`
steps/turn (30 steps/turn hits limit at 66,000 turns).

## Not yet

- Captures of owning resources/futures outside [captures.md](captures.md); partial apps
  of owning closures; capturing future views; suspension itself.
- Loans stored in values outside [ownership.md](ownership.md)
  (array/shared-owner/exclusive-scalar loans in options, shared-owner loans in
  results/unnamed sums); braced loan calls beyond checker-marked complete calls.
- Unregistered labeled-product patterns; moving non-copyable fields by value; untyped
  leading-dot projections; unsupported [program handlers](../elaborate/handlers.md);
  destructors after partial moves or constructor clauses.
- Overload selection between same-class heads (`u8` vs `u32`) for untyped numerals or
  other integer widths; [scaled integers](floats.md#literals) `> 64` bits.
