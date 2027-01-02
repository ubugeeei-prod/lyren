# Inputs that nothing tells

An untyped input takes its type from a signature, surrounding function, or [polymorphic use](declarations.md#polymorphic-inputs). Otherwise [its clause may prove a type](#what-the-clause-proves) (`| n -> n + a` for `a : u32`), or if it proves only a number (`let twice := | x -> x * 2`), [the calls fix it](#a-number-that-the-calls-fix). When neither settles it, the unit fails with `unsupported binder` at the first such input, and [awaited.lyr](awaited.lyr) infers a suggestion for the [diagnostic](../lsp/README.md#an-input-without-a-type).

## Context from clauses and calls

- **Shared clause types**: top-level clauses without a signature form [one function](../.x/spec/04-typed-clauses.md#one-lexical-overload-set) when each position has at least one written type and all written types at that position agree (`_` becomes `nat` in `| (n : nat) when n = 0 -> true | _ -> false`). Clauses of names without any type, or with a parameter letter in one, become one clause by [arms.lyr](arms.lyr) and generalize as a whole ([TYP.CLAUSE.370–374](../.x/tests/types/clauses/named.lyr)). Dependent types naming an input (`array u8 n`) are not shared; differing heads form an overload set ([TYP.CLAUSE.104–108](../.x/tests/types/clauses/shared.lyr)).
- **Match arguments**: an arm binding no names can supply the argument's result type (`(| n -> n + 1) (match b with | true -> 1 | false -> u8 2)` fixes `u8`). If still open, an arm directly returning its payload (`some x -> x`, `ok`, `err`, `inl`, `inr`) supplies the payload side from a known option/result/sum (not loans, open payloads, or larger expressions). Arms, guards, and coverage still check in place ([matches.lyr](../.x/tests/inference/application/matches.lyr)).
- **Later arguments to generic calls**: a callback passed to a generic function can take its input from the last argument (checked first unless locals appear on both sides, preserving evaluation/move order; see [declarations.md](declarations.md)). Locals, fields, indexed elements (setting width even with local numeral `k` in `apply (| n -> n + k) xs[1]`, index still checked in place; [INF.APP.427–432](../.x/tests/inference/application/order.lyr)), literals, constructors (`cons`, `some`, `none`, `ok`, `err`), tuples, and records all supply types across arguments (`zip_with f olds news`, `fold f (u32 0) rules`; [INF.APP.114–126, 138](../.x/tests/inference/application/constructions.lyr)). When the last argument checked first (e.g. `apply_two (| x y -> (x, y)) false (u8 255)`), `meet_middle` ([applied_inputs.lyr](applied_inputs.lyr)) reads intervening argument types without moving or lending ([INF.APP.490–506](../.x/tests/inference/application/domains.lyr)).
- **Calls, records, and generic function args**: already-checked calls (`keep p rules`), monomorphic locals (`pick rules`), record-constructing callbacks (`| (id := i, level := l) -> scored (...)`), and function names (`to_scored`) supply types ([INF.APP.127–133, 139–142](../.x/tests/inference/application/calls.lyr)). Generic function arguments meet after other arguments (`map same rules`) and once more at the end (`compose same rule_of`; [INF.APP.143–147, 157–158](../.x/tests/inference/application/functions.lyr)).
- **Returned inputs**: a single unguarded clause with plain names returning an input, field, or element (`(| p -> p.age) person`, `apply (| p -> p.age) person`, `(apply (| p -> p.age)) person`) supplies its result type from the argument or callback domain (ignoring outer same-named locals, without checking indexes or moving owners; [told_returns.lyr](told_returns.lyr), [selections.lyr](../.x/tests/inference/application/selections.lyr)).
- **Interpolated text bodies**: a callback with name/tuple first input whose body, sequence tail, or any `match`/joined-clause arm ends in an interpolated string tells `string` (e.g. `line` in `fold (| line name -> "${line} ${name}") "voters:" names`; not after `let _ := with attempt;` or handler requests; [INF.APP.620–636](../.x/tests/inference/application/texts.lyr), [637–638](../.x/tests/inference/application/text_clauses.lyr)).
- **Forward declarations and head mismatches**: an argument calling a later declaration `f : u8 -> u8` checks `f` in its own scope first (fresh instance if generic; recursive calls cannot re-enter or tell open types; evaluation order, moves, and loans stay intact; [order.lyr](../.x/tests/inference/application/order.lyr)). A local with an incompatible known head (e.g. text for `list a`) is a type error at the argument even while `n` is untyped ([INF.APP.029–033, 097–113](../.x/tests/inference/application/locals.lyr)).
- **Grouped and nested calls**: parentheses around a partial call keep arguments together (`(apply pick) (u32 7)`, `((apply) pick) (u32 7)`; [INF.APP.283–286](../.x/tests/inference/application/nested.lyr); local aliases like `let ap := apply` share an instance unknown, [INF.APP.290–294](../.x/tests/inference/application/functions.lyr)). A `let` binding ends the choice (`let bad := apply pick` is ambiguous unless given an expected arrow, [INF.APP.011–012](../.x/tests/inference/application/constraints.lyr); capture/move order in [shapes.lyr](../.x/tests/inference/application/shapes.lyr)). Nested callbacks propagate domains through heads and arguments: `apply_to (compose (| x -> x + 1) g) (u32 2)` ([INF.APP.260–264](../.x/tests/inference/application/nested.lyr)), `(compose (| x -> x + 1) g) (u32 2)` and `(keep (| x -> x + 1)) (u32 2)` ([INF.APP.265–278](../.x/tests/inference/application/nested.lyr)), overload selection in `(id_fn pick) (u32 7)`, [`(f pick) (u32 7) true`](../../tests/compiler/inference/cases/prefix_trailing.lyr), lowered [`(apply pick) (u32 7)`](../../tests/compiler/inference/cases/prefix_curried.lyr) ([INF.APP.279–282](../.x/tests/inference/application/nested.lyr)), and [`run (apply pick) (u32 7)`](../../tests/compiler/inference/cases/prefix_argument.lyr) ([INF.APP.287–289](../.x/tests/inference/application/nested.lyr)).

## Contradictions, generalization, and suggestions

Before reporting `unsupported binder`, the checker detects three contradictions:
1. **Self-application**: `x x` is a type error at the call unless a signature or whole-function use gives `x` a polymorphic type ([TYP.TERM.015–016](../.x/tests/types/terms/steps.lyr)). Passing `x` whole to a local, input, or call result may hide a polymorphic demand, leaving `unsupported binder`.
2. **Incompatible bare calls in a tuple**: calling a sole bare input on distinct definite types (booleans, fixed-width decimal constructors) requires a written domain per [chapter 10](../.x/spec/10-elaboration.md#higher-rank-parameters) unless a whole-function use supplies one.
3. **Two proved types**: if every use so far [proves](#what-the-clause-proves) its type and a
   use takes another one that shares no value with it, as `u32` and `bool`, it is a type error
   at that use, also where two clauses tell one column
   ([TYP.CLAUSE.362–366](../.x/tests/types/clauses/columns.lyr), [clashes.lyr](clashes.lyr)).
   Loans, refinements, functions and types with parts still leave the input waiting.

While an input waits, checking continues with an unknown only to produce a suggestion: every later verdict (or `elaborate_whole` at unit end) refuses the waiting input, and deferred settling checks are dropped from that point on unless the clause [proves the type](#what-the-clause-proves).

**Generalization** ([chapter 10](../.x/spec/10-elaboration.md#which-names-can-be-omitted), [letters.lyr](letters.lyr)): a signature-free single-clause function whose inputs are names or products of names generalizes each open unknown into a type parameter (`same : a -> a`, `swap : a -> b -> (b, a)`, `apply : (a -> b / e) -> a -> b / e`, `compose : (g -> f) -> (x -> g) -> x -> f`; tuples give per-element parameters in [inputs.lyr](../.x/tests/inference/pipelines/inputs.lyr)). Proven types and open numbers coexist with free parameters (`left : u32 -> m -> u32`, `app : u32 -> (u32 -> f) -> f`; [INF.NAME.188–195](../.x/tests/inference/names/inferred.lyr)). Body constraints attach to parameters: `| x -> (x, x)` marks copy ([copied.lyr](copied.lyr)); calling an input marks it a function ([calls.lyr](calls.lyr), `state_inputs` in [sorts.lyr](sorts.lyr)), so `apply` takes once-functions while `twice := | f x -> f (f x)` rejects them ([limits.lyr](limits.lyr)).

**Inferred effect rows**: for a single clause calling its first callback input (`apply`, `twice`, `x |> f`, computed/fixed args, or first step of a sequence — actual head only; [INF.NAME.080–082, 229–232, 237–238](../.x/tests/inference/names/functions.lyr), [243–264](../.x/tests/inference/names/callbacks.lyr)), the checker opens an effect row parameter `e` (shared across repeated calls of that input). Any other input whose first call runs in the body itself, as each of `f` and `g` in `both := | f g x -> g (f x)`, gets a row of its own, and the function has the union ([INF.NAME.660–662](../.x/tests/inference/names/rows.lyr), `later_row` in [forwarding.lyr](forwarding.lyr)). Reusable [locals](local_types.lyr) generalize inputs and rows (parameters cannot escape; [INF.NAME.233–236, 239–240](../.x/tests/inference/names/locals.lyr)); once-locals (e.g. `mapped := | f -> map f xs`) do not generalize ([INF.NAME.600–615](../.x/tests/inference/names/once_locals.lyr)). Forwarding `via := | f x -> twice f x` preserves `f`'s row letter via `call_name` ([rows.lyr](rows.lyr)), while partial-application locals keep it rigid via `bound_here` ([effects.lyr](effects.lyr); [INF.NAME.265–286](../.x/tests/inference/names/forwarded.lyr), [forwarded_partial.lyr](../../tests/soundness/effects/forwarded_partial.lyr), [forwarded_alias.lyr](../../tests/soundness/effects/forwarded_alias.lyr)). An input that only a returned clause or a delayed computation calls needs a written row, and borrowed first inputs still need written types ([INF.NAME.053–072](../.x/tests/inference/names/inferred.lyr), [073–086](../.x/tests/inference/names/functions.lyr), [183–187](../.x/tests/inference/names/locals.lyr)).

| Use of waiting input | Suggested type (becomes `ref T` if non-copyable and only projected/lent) |
| --- | --- |
| Known function/operator/pattern | That known type |
| `x * 2` or numeral pattern | Open number |
| `x / 2`, `ieee.equal x y` | `f64` (unless earlier use fixes another) |
| `p.age` (unique record in unit) | That record |
| `f x` / `xs[i]` | Function from `x`'s type / Slice |
| Self-call or later declaration call | Argument type passed (self-calls compare at declaration end) |
| Text hole or conversion / No constraints | None / Any type (`a`) |

## What the clause proves

Without a polymorphic demand, [chapter 10](../.x/spec/10-elaboration.md#infer-from-a-whole-function-use) uses monomorphic inference. At clause end, [told_inputs.lyr](told_inputs.lyr) checks whether uses proved each input's type (after self-call comparison for declarations; [TYP.TERM.036–047](../.x/tests/types/terms/inputs.lyr)): e.g. `| n -> n + a` (`a : u32`) proves `u32`, `| n m -> (n + a, m + n)` proves `u32` for both, `| r -> level_of r + bonus` proves `rule`.

- **What proves**: operands beside a known type, arguments to known-type functions, constructor patterns, and numeric operators/numeral patterns proving an open number (`| a b -> a + b + bonus`, `| n -> 2 * n + a`; [TYP.TERM.046–047, 068–071](../.x/tests/types/terms/inputs.lyr)). Suggestions (`p.age`, `xs[i]`, `x / 2`, `!x`, lending calls), non-name patterns, waiting overloads, text holes, and conversions prove nothing.
- **Open numbers and nested inputs**: an open number settles via [calls](#a-number-that-the-calls-fix) for declarations or via later uses for locals (`let twice := | n -> 2 * n; twice (u32 4)`, numerals checked at declaration end; [TYP.TERM.072–076](../.x/tests/types/terms/inputs.lyr)). Outer waiting inputs (`| a -> (| b -> (| c -> a + b + c))`) must also settle (unused returned inputs take a letter beside a number; up to 5 tracked; [TYP.TERM.082–090](../.x/tests/types/terms/returned.lyr), [099–113](../.x/tests/types/terms/returned_free.lyr)).
- **Restrictions**: types holding functions or non-text loans need written types (neither surrounding inputs nor open pairs may generalize around them: `awaits_input`, `hides_use`, [untold_function_outside](../../tests/soundness/ownership/untold_function_outside.lyr), [untold_result_twice](../../tests/soundness/ownership/untold_result_twice.lyr), [untold_loan_open](../../tests/soundness/ownership/untold_loan_open.lyr)). Only inputs in the value's span count. Any error while waiting (e.g. double move in [told_owner_twice](../../tests/soundness/ownership/told_owner_twice.lyr)) stays `unsupported binder`.
- **Clauses held in locals/tables**: `told_local` / `told_within` ([told_inputs.lyr](told_inputs.lyr)) settles open numbers in locals holding closures (`cons`, fields, `some`, partial calls like `map (| n -> n * 10)`), destructured bindings, and declaration tables (`let ops := (inc := (| n -> n + 1), ...)`). Uses of a held local share one monomorphic width (a second width is a type error), and an uncalled numeric input whose value never escapes its declaration takes its `u32` default when the declaration ends; generic calls that discard an uncalled numeric clause (`keep (| n -> n + 1)`) default the same way via `told_after_call` ([TYP.TERM.120–134](../.x/tests/types/terms/held.lyr), [214–229](../.x/tests/types/terms/held_numbers.lyr), [190–213](../.x/tests/types/terms/tables.lyr)).
- **Arrow held in a local**: before block exit, `told_after_uses` retries proving an unknown arrow input for `let fs := ((| s -> s), true); let (f, x) := fs; f x` and `let (f, x) := ((| s -> s), true); f x` (`open_local` in [openings.lyr](openings.lyr)). Input and result must be complete, copyable, and free of loans/functions, with no second waiting input or suggestion; binding stays monomorphic ([TYP.TERM.131, 135–152](../.x/tests/types/terms/held.lyr)).

## The numbers of a table

The value of a declaration may hold clause values and be none itself, as in

```lyren
let ops := (
  inc := (| n -> n + 1),
  dbl := (| n -> n * 2)
)
```

Its uses fix the number of `n` in each field as calls fix that of a function, but such a
value is not general. So all uses of the unit share the number, no use copies it, and
what does not fit it is a type error, see
[TYP.TERM.190–213](../.x/tests/types/terms/tables.lyr).
[table_numbers.lyr](table_numbers.lyr) marks each number of the table and what it knows
about it.

| Uses of `ops` | Verdict |
| --- | --- |
| `ops.inc (u8 5)` and `ops.dbl (u16 5)` | Accepted, since each field has a number of its own |
| `ops.inc (u8 5)` and `ops.inc (u16 5)`, also through `let bump := \| n -> ops.inc n` | A type error at the second argument |
| `ops.inc (u8 5)` where the field is `\| n -> n + 300` or `\| n -> n + (-1)` | A type error at the numeral |
| None of `ops.inc` | Accepted. Its number takes the default, a `u32` |
| Only `ops.inc 5`, or `ops.inc x` for `let x := 5` [in front of](../../tests/soundness/types/number_before_table.lyr) or behind the table | `unsupported binder` at `n` |
| One with the number of a local such as `let n := 5`, and one at another width | [`unsupported generic`](../../tests/soundness/types/table_number_local.lyr), since full Lyren generalizes the local |

The default needs care. Full Lyren computes at it with exact integers, and a `u32`
wraps. So a number takes it only if no run computes with it: a clause of the table takes
the number, and [no call gives it one](../../tests/soundness/types/table_number_given.lyr).
Nor may the table have such a number without a call, [as a part
of its value](../../tests/soundness/types/table_number_beside.lyr), from
[a clause without inputs](../../tests/soundness/types/table_number_made.lyr) or from
[a computation of the value](../../tests/soundness/types/table_number_computed.lyr). A
numeral that no `u32` holds, as `4294967296` or `-1` in a clause that nothing uses, is
[`unsupported expression`](../../tests/soundness/types/table_number_past_default.lyr) as
for any other default, and never a type error.

A constant such as `let x := 5` keeps its number open for its uses too. Once it met one that
calls fix, of a table or [of a function](../../tests/soundness/types/number_before_function.lyr),
`close_kept` leaves it to `close_held`, which decides both. A default given before would
look like a type that a call told. So a number has the same verdict in any order of the
declarations. A use as [a length](../../tests/soundness/types/number_before_length.lyr)
gives the default at once (`constant_now` in [numerals.lyr](numerals.lyr)), and is
`unsupported expression` where a computation has already taken the number.

## A number that the calls fix

In `let dbl := | n m -> n * 2`, `n`'s open number stays open (`hold_numbers` in [told_inputs.lyr](told_inputs.lyr)) and copies per use (before or after declaration). After the last declaration, [number_uses.lyr](number_uses.lyr) inspects all uses: uniform uses fix that concrete type; distinct widths generalize `n` into a type parameter instantiated per width (forwarded by callers like `quad`; [INF.NAME.209–228](../.x/tests/inference/names/numbers.lyr), [619–638](../.x/tests/inference/names/widths.lyr)).

| Uses of `dbl` | Verdict |
| --- | --- |
| `dbl (u8 200) true`, `dbl (u16 200) "b"` (incl. [two declarations](../../tests/elaboration/untyped/widths.lyr)) | Accepted (`144`, `400`) |
| `dbl (u32 3) true`, `dbl 4 "b"` | Accepted (second takes `u32`) |
| `dbl 200 true`, `dbl (u8 3) true`, `dbl (u16 3) true` | `unsupported generic` at first ([unchosen width](../../tests/soundness/types/number_width_unchosen.lyr)) |
| `dbl true true` | Type error at first `true` |
| None | Accepted. The number takes [the default](#a-function-that-nothing-calls), a `u32` |
| Only `dbl 3 true`, or a call that gives no number ([behind a let](../../tests/soundness/types/number_behind_let.lyr)) | `unsupported binder` at `n` |
| `dbl (u32 3) true` and `u8 300` (any order) | Type error at `300` |

Body numerals must fit every call width (`far (u8 1)` for `n + 300` is a type error at `far`, even via [another function](../../tests/soundness/types/number_width_hidden.lyr)); cross-use width propagation failing range gives `unsupported generic` ([number_held_past_range](../../tests/soundness/types/number_held_past_range.lyr)). Multiple widths also give `unsupported generic` when: only the result has the number ([`start := \| m -> 200`](../../tests/soundness/types/number_width_result.lyr), [answers.lyr](answers.lyr)); input is not a plain name or body needs one width for layout/range/proof (`needs_width`); any type lacks fixed width (`nat`, `int`); or a non-clause local aliases it (`let f := dbl;`). Per-use copies (`stand_for` in [numerals.lyr](numerals.lyr)) isolate cross-use width choices ([tied](../../tests/soundness/types/number_held_tied.lyr) vs [apart](../../tests/soundness/types/number_held_apart.lyr) / [local apart](../../tests/soundness/types/number_local_apart.lyr)), and open-number computations require fixed widths (rejecting allocating `nat`, [number_held_requests](../../tests/soundness/types/number_held_requests.lyr)). Self-recursive or merely suggested functions still need written types.

### A function that nothing calls

No call fixes the number of `let twice := | n -> n * 2` in a unit that never uses
`twice`. Every width fits, and no run computes with the number, so it takes the default,
a `u32` ([INF.NAME.642–645](../.x/tests/inference/names/idle.lyr)).
[idle_numbers.lyr](idle_numbers.lyr) asks for three things:

- An input has the number. A function without inputs, as `main`, may run as it stands.
- Each numeral and name with the number stands in the value of the function, and no call
  outside passes it. The `k` of `let k := 7; let add := | n -> n + k` may have another use,
  which tells the number.
- A `u32` holds each numeral. Otherwise the source writes the type.

The same holds of a local at the end of its sequence.

**Literal patterns**: numeral patterns defer width to calls (`let wrap := | 0xff -> 0 | n -> n + 1`, incl. negative, > `u32`, guards, constructor payloads; [numbers.lyr](../.x/tests/types/clauses/numbers.lyr)). Character patterns fix `char` (even in guards or [match](guards.md) subjects/payloads, e.g. `| ok 'λ' -> none`). [Text patterns](guards.md#text-patterns) default to `str` from their guard comparison (write `string -> bool` for an owner; [shared.lyr](../.x/tests/types/clauses/shared.lyr)).

## Immediately applied clauses

For `(| n -> n + 1) (u32 2)`, [applied_inputs.lyr](applied_inputs.lyr) gives each named input the whole type from [told.lyr](told.lyr): `u32`, `bool`, [character literals](../.x/spec/14-data.md#text-representations) (`char`, `'λ'`, [INF.APP.174–177](../.x/tests/inference/application/heads.lyr)), `()` (unit, parens preserve it), interpolated `string` ([literal ownership](../.x/spec/14-data.md#literal-ownership), checked at argument, borrowable, not double-moved, INF.APP.189–190; plain text waits), loans of whole types, and reusable functions between whole types (once-functions still wait).

- **Multi-group & curried clauses**: `((| n m -> n + m) 255) (u8 1)` and `((| n -> (| m -> n + m)) 255) (u8 1)` propagate later argument types back across [one application](../.x/spec/42-inference.md#inference-across-an-application) in caller scope while keeping source evaluation order and open effects ([INF.APP.507–523](../.x/tests/inference/application/domains.lyr)).
- **Expressions supplying types**: fixed-width `+`/`-`/`*`/`&`/`|`/`^` (from whichever operand sets width), `<<`/`>>` (left operand only), ordering/`∧`/`∨`/`¬` (`bool`), `~` (operand width/sign), fields, array/slice/vec elements (also through loans; ranges do not), calls through fields/elements (`p.f ()`), known constructor calls (`some (u8 3 + 1)`), nested applied clauses (`| n -> (| m -> m + n) a`), tuples/arrays/labeled products (`([u8 1], u8 2)`, `(age := u8 7,)`), projections (`(age := u8 255, name := "A").age`), and combined array elements ([constraints.lyr](../.x/tests/inference/application/constraints.lyr), [boundaries.lyr](../.x/tests/inference/application/boundaries.lyr), [loans.lyr](../.x/tests/inference/application/loans.lyr), [selections.lyr](../.x/tests/inference/application/selections.lyr), [arguments.lyr](../.x/tests/inference/application/arguments.lyr), [shapes.lyr](../.x/tests/inference/application/shapes.lyr), [order.lyr](../.x/tests/inference/application/order.lyr)). Arguments still check in place after head (no move travels back; [applied_owner_twice](../../tests/soundness/ownership/applied_owner_twice.lyr)).
- **Pattern clauses, locals, callbacks, and overloads**: pattern-choosing applied clauses, local sets (`let pick := | 0 -> 1 | n -> n`, TYP.CLAUSE.150–154; not in tuples, [nameless.lyr](../../tests/elaboration/untyped/nameless.lyr)), and record fields under signatures ([INF.DICT.063–066](../.x/tests/inference/evidence/selection.lyr)) join into matches (`join_arguments` in [arms.lyr](arms.lyr), `join_fields`/`join_local_set` in [parse.lyr](parse.lyr)). A clause-value argument supplies a fresh function shape + rigid effect letter `e` (`(| f -> map f xs) (| x -> x + 1)`; call-count/capture rules apply; loans from head, returned `f`, or inner waiting applied clauses still wait; [INF.APP.642–654](../.x/tests/inference/application/applied_callbacks.lyr)). Overloaded calls (`pick (u8 254)`) supply their selected clause's result (bare numeral works only if one numeric candidate exists; later arguments never disambiguate input 1; [INF.APP.421–426, 433–436](../.x/tests/inference/application/order.lyr)).

In `(| f -> f (ref first)) (| r -> r.level)`, the call tells the callback
what it borrows. For a single bare input and a known whole type, the checker
can supply `ref rule` without copying the call's region into the callback.
The callback infers its own result and effects. The usual
[region comparison](function_regions.lyr) still applies to that result
([INF.APP.653, 667](../.x/tests/inference/application/applied_callbacks.lyr)).

## A blocked choice

`apply pick 7` (two numeric clauses in `pick`) is `rejected ambiguous` at `pick` ([chapter 42](../.x/spec/42-inference.md#inference-across-an-application)): neither numeral range nor result disambiguates, and without proof that nothing else can tell the type it stays `unsupported`.

- [callbacks.lyr](callbacks.lyr) checks for an independent type first (`first_of pick (u8 3) 7` picks `u8` in either order; range errors like `300` still report even if unused).
- In a single-bare-input clause, `+`/`-`/`*` operands tell each other through numeric locals, explicit literals, tuples, calls, and operators without entering a new scope, moving, or lending (`apply (| n -> (pick n, n + u8 1)) 7`).
- With only bare numerals, `apply (| n -> pick n) 7` continues provisionally; if the unit ends without another verdict and `n` remains an open numeral, it rejects `ambiguous` ([INF.APP.034–061](../.x/tests/inference/application/numerals.lyr)).

## Binder diagnostic reasons

The [reason](README.md#reasons) emits a keyword, the input type, and (if read) the surrounding clause/product type (function types up to 150 bytes), e.g. `unsupported binder@15 untold\tnumber\tnumber -> _ -> () / log`:

| Word | Meaning |
| --- | --- |
| `untold` | A `_` or `number` part remained open when checking ended. |
| `free` | Whole declaration was read; each `_` fits any type. |
| `lends` | Type is known, but is or may be a loan (must be written). |
| `shape` | A pattern stands for a name; shown type is the function's. |
