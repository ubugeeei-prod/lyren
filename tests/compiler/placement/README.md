# Placement replay

Suite 41 replays [placement.jsonl](../../../lyren/.x/tests/placement.jsonl), [cases.jsonl](cases.jsonl), [handlers.jsonl](../../../lyren/.x/tests/placement/handlers.jsonl), and the [value programs](#value-programs) through the [Lyren code generator](../../../lyren/generate/). [replay.lyr](replay.lyr) builds the parse filter (parser + `lyren/syntax/integers.lyr` + `modules.lyr`, `link.lyr`, `columns.lyr`, `arms.lyr`, `parse.lyr` of `lyren/elaborate`), the collect filter, and the generator (parser arena + `lyren/elaborate/tree.lyr` + `lyren/generate`), stripped via `trim_main.lyr`.

Before replaying rows, the suite generates `let main := | () -> 2`, then corrupts the table (mid-decl), image (mid-source/mid-nodes), and root/end off a [node boundary](../../../lyren/elaborate/images.md); each malformed request must return `unsupported tree@0\n`.

For each expression row, the suite builds a unit from [tree.lyr](../../../lyren/.x/tests/placement/tree.lyr), `let r := arena N` (`capacity_r`, default 64), `let s := arena 64`, any case `declarations`, and `main`. The pipeline parses, collects, generates S0 (under `no_heap` or `no_alloc` if set), compiles with C0 + runtime, and runs natively. Output must match expected events, `heap` count, and outcome; refused rows must match exact verdict words (listing pins the offset token, e.g. `rejected region at a`, in [rows.txt](rows.txt)).

[scenarios.jsonl](scenarios.jsonl) gives executable realizations for prose scenario expectations (stage rows keep `alloc.in r e`; realizations/cases use `with (alloc r) (e)` and `let _ := with (alloc r);`). Unmatched rows are `pending`; unsupported rows list the missing feature; no id-based dispatch.

| Row | Words | Realization | Observed |
| --- | --- | --- | --- |
| `restore` | only `s` supplies final leaf | `with (alloc s);`, `attempt` around empty-`r` `sample ()`, then `leaf 7` | `r!1 s+7`, heap 0, success |
| `strict` | one `s` slot before entry to `store` | `with (alloc s);`, `store r (leaf 42)` building `node (t, leaf 0)` in `r` | `s+42 r+0 r+N`, heap 0, success |
| `provider_once` | one event before any child request | `with (alloc (pick ())) (sample ())` (`pick` fails on empty `probe`, returns `r`) | `probe!0 r+1 r+2 r+N`, heap 0, success |
| `no_heap` | accept with capacity & failure tracked | `with (alloc r) (sample ())` under `no_heap`; `no_heap_full` with 2 slots | `r+1 r+2 r+N`, heap 0, success; 2 slots `fail oom` |
| `no_alloc` | reject dynamic slot request | `with (alloc r) (sample ())` under `no_alloc` | `rejected effect` |
| `escape`, `rehome` | reject region escape | `let a := arena 1;` root in `r` with child in `a`; leaf in `a` then `with (alloc r) (x)` | `rejected region` |
| `lifetime` | retain dependency on caller region | `build r` (`let _ := with (alloc p); sample ()`); `lifetime_local` passes local arena | `r+1 r+2 r+N`, heap 0, success; local `rejected region` |
| `reserve` | initializer not entered | `with (alloc r) (box.init (with (alloc s) (leaf 1)))`, empty `r`; `strict_reserve` uses `box` | `r!N`, heap 0, `fail oom`; `box` gives `s+1 r!N s-1` |

## Collection restrictions

Suite 41 runs [three Full programs](lists/library.txt) with the actual
`env.std.iter.pull` module. Request V checks the values and every grant and
release. Requests H and A check `no_heap` and `no_alloc` on the same units.

| Traversal | V | H | A |
| --- | --- | --- | --- |
| [Fixed slots](values/library_pull_fixed.lyr) | Two slots hold 4 and 16. The remaining source yields 36. No requests. | Pass | Pass |
| [Dynamic collect](values/library_pull_collect.lyr) | Three items. The heap grants 1, 2 and 4 slots. | Reject | Reject |
| [Explicit arena](values/library_pull_arena.lyr) | The arena grants the same sizes. No heap requests. | Pass | Reject |

The two `no_heap_saved` rows in [cases.jsonl](cases.jsonl) pass a mutable
vec to a helper. An arena around the call cannot redirect growth of a vec
created on the heap. A vec created in the arena still grows there when
the caller installs no handler.

## Handler cases

Listed under `handlers/`, testing [first-class handlers](../../../lyren/.x/spec/28-computation.md#handler-values) for [Ch. 25](../../../lyren/.x/spec/25-placement.md):

| Row | Expression | Observed |
| --- | --- | --- |
| `direct`, `block`, `call`, `reuse` | `with (alloc r) (leaf 42)`; `let _ := with (alloc r); sample ()`; bound `local`; 3 scopes of 1 handler | `r+42` / `r+1 r+2 r+N`, heap 0, success |
| `nested`, `existing`, `parent` | `s` leaf 1 inside `r`; `with (alloc r) (x)` (`x` in `s`); 2-slot `r` | `s+1 r+2 r+N` / `s+42` (success); `r+1 r+2 r!N r-2 r-1` (`fail oom`) |
| `escape_handler`, `not_handler`, `missing_body` | `alloc a` escaping local `a`; `with (u32 3) (leaf 42)`; `with (alloc r)` | `rejected region` at `a`; `rejected type` at `u32`; `rejected syntax` at `with` |

[readings.jsonl](readings.jsonl) maps each handler rejection rule verbatim (`escaping local provider` -> `rejected region` at `a`; `handler type` -> `rejected type` at value; `missing body` -> `rejected syntax` at `with` for `(scope (group (app alloc r)) (missing body))`). Other recovered trees stay unsupported except broken [operator rules](../../../lyren/elaborate/notation.md#what-the-errors-say).

## Adjacent cases

Sibling cases are grouped by family while preserving every case name, baseline, and outcome.

| Cases | Next to | Shows |
| --- | --- | --- |
| `moved_cleanup`, `scope_end`, `held`, `discarded`, `subtree` | `children`, `existing`, `first`, `parent` | Moved args drop right-to-left on failure; owned local drops at scope end/failure/discard; failed subtree drops whole right-to-left. |
| `heap`, `restored`, `widest`, `range`, `twice`, `unknown`, `payload`, `instance` | `direct`, `nested`, `children`, `call` | Unscoped heap counts grants and restores after scope; max `u32` fits, +1 unsupported; double move/unknown/bad payload rejected; nested `tree` owns inner (`r+1 r+N`). |
| `block_nested`, `block_failure`, `attempt_ok`, `attempt_box`, `attempt_box_ok`, `named_handler`, `other_handler`, `result_value` | `block`, `restore` | Nested/failing blocks restore heap; discarded `attempt` drops ok value/box (`r+1 r-1 heap+2`, failed `r!1 heap+2`); named/unknown handlers and `result` from `main` unsupported. |
| `callee_failure`, `unused_input`, `word_input`, `provider_argument`, `partial`, `provider_field` | `strict`, `provider_once` | Failing `store` drops owned input (`s-42`); unused owned input drops; `u32` copies; word-as-provider `rejected type`; partial `store r` and `provider` field unsupported. |
| `no_heap_full`, `no_heap_block`, `no_heap_ambient`, `no_heap_unreached`, `no_alloc_word`, `no_alloc_unreached` | `no_heap`, `no_alloc` | `no_heap` arena fails/cleans (`r+1 r+2 r!N r-2 r-1`), block installs provider, ambient heap `rejected effect`; unreached fns and `with (alloc r) (u32 3)` accepted. |
| `local_use`, `local_tree`, `local_failure`, `arena_argument`, `arena_misspelled`, `provider_escape`, `ambient_escape`, `lifetime_local` | `escape`, `rehome`, `lifetime` | Local arena drops leaf (`a+1 a-1 r+2`), tree, or held leaf before closing; unnamed arena, local provider, ambient `a`, and `build a` `rejected region`; misspelled stays out of scope. |
| `strict_reserve`, `init_order`, `strict_order`, `init_failure`, `boxed_word`, `init_word` | `reserve` | `box.init` reserves first (`r+N r+1`, failed init returns reservation silently, `box.init 3` -> `r+N`); `box` evaluates first (`r+1 r+N`, `box 3` -> `r+3`, `strict_reserve` cleans up `s`). |
| `handler_once`, `block_value`, `attempt_scope`, `scope_failure`, `reuse_scoped`, `handler_failure` | `handlers/call`, `block`, `parent`, `reuse` | Call-returned handler runs once (`probe!0 r+1 r+2 r+N`; failing skips body); `let _ := with local;`, `with attempt (e)`, failed scope restores heap; unbound reuse uses heap (`r+1 r+2 heap+N`). |
| `local_handler`, `handler_result`, `provider_handler`, `handler_input`, `unknown_handler`, `empty_body`, `bracket_body`, `missing_handler`, `binding_body` | `handlers/escape_handler`, `not_handler`, `missing_body` | Local handler works inside arena (`a+1 a-1`), call-returned still escapes; provider!=handler, `alloc` takes provider, unknown unsupported; `with h ()` succeeds, bracket/missing handler rejected, lone binding unsupported. |
| `nil_tag`, `nil_full`, `nil_no_alloc`, `nil_payload`, `thirteen_scopes`, `fourteen_scopes` | `direct`, `second`, `no_alloc`, `payload`, `handlers/nested` | Nullary `nil` is immediate (0 slots, accepted by `no_alloc`, payload `rejected type`); 13 nested scopes fit (`r+1`), 14th hits `limit 7`. |
| `match_arm`, `match_first`, `match_name`, `arm_failure`, `arm_held`, `arm_types`, `arm_coverage`, `arm_twice` | `reserve`, `direct`, `parent`, `held`, `payload` | `box.init` match reserves then builds arm (`r+N r+1`); numeral/name arms (`r+7`, `r+5`); arm failure cleans only arm (`s-7` dropped once); mismatch `rejected type`, missing default `rejected coverage`, duplicate numeral unsupported. |
| `match_tree`, `arm_moves`, `match_leaf`, `match_cons`, `match_nil`, `variant_coverage`, `variant_foreign`, `moved_subject` | `instance`, `existing`, `nil_tag`, `arm_coverage`, `arm_types`, `twice` | Handle-field binding consumes (`heap+1 heap-1`); moving arm ([arms.md](arms.md)) gives `s+1`; word-field read keeps/drops subject (`r+5 s+5 r-5`, `r+N s+3 r-N`, `s+9`); variant coverage/foreign/moved rejected. |
| `add_wraps`, `add_field`, `add_tree`, `sub_wraps`, `mul_wraps`, `mul_binds`, `mul_tree`, `divide`, `stated_result`, `stated_mismatch` | `widest`, `match_leaf`, `payload`, `word_input` | Wrapping `+`/`-`/`*` (`r+0`, `r+4294967295`, `r+3`), tree rejected, `/` disallowed on integers (Ch. 16); stated result checked (`r+7` / `rejected type`). |
| `recursion`, `recursion_failure`, `recursion_nested`, `recursion_word`, `recursion_regions`, `recursion_dropped`, `recursion_unstated`, `recursion_mutual`, `mutual_no_heap`, `count_down` | `call`, `parent`, `lifetime_local` | Annotated direct/nested/mutual recursion (`r+0..3 r+N×3`, `r+5`, `r+4`, `r+2..0 r+N×2`), cleanup on OOM, 3rd-pass rotated-provider region check (`rejected region` at `a`, or dropped `a+0 a-0 heap+5`), unstated unsupported, mutual `no_heap` `rejected effect` at `start`. |
| `tail_deep`, `tail_failure`, `tail_held`, `tail_input`, `tail_main` | `recursion_word`, `recursion_failure`, `unused_input`, `call` | 100,000 tail calls (`r+100000`), 1,000-deep OOM (`r!1000`), `main` tail call (`heap+1 heap+2 heap+N`); held local/owned input disables tail drop until after call. |
| `match_value`, `match_option`, `match_none`, `match_value_failure`, `arena_loop` | `match_leaf`, `arm_failure`, `local_use` | Match owns/drops call result (`heap+9 heap-N heap-2 heap-1`; failure `r!9 r-N r-2 r-1`); copying `some 6`/`none` take 0 slots (`r+7`, `r+0`); 16-step tail arena loop reuses provider slot (`a+16 a-16`..`a+1 a-1`). |
| `providers_fifteen`, `providers_sixteen`, `nesting_four`, `nesting_five`, `locals_sixteen`, `locals_seventeen` | `provider`, `call`, `local_use` | 15 providers fit (`p13+1`), 16th `limit 9`; 4- and 5-deep fn typing (`heap+1`); 16 local providers fit, 17th `limit 11`. |
| `mirror`, `total`, `mirror_failure`, `take_left`, `consumed_subject`, `take_nested`, `take_failure` | `match_tree`, `recursion_failure`, `match_value`, `moved_subject` | Consuming match frees node silently (`r+2 r-2 r+1 r-1 r+N`), drops leaves (`heap-1 heap-2 heap+3`), unnamed field (`r-2`), nested fields (`r-2 r-1 r-3`), or newest-first on failure (`r!1 r-1 r-2`, `r!9 r-2 r-1`); reuse `rejected ownership`. |
| `logical_skip`, `logical_failure`, `logical_attempt`, `logical_held`, `logical_moves`, `logical_left`, `logical_wide`, `logical_wider` | `local_failure`, `arm_held`, `held`, `arm_moves`, `fourteen_scopes` | Short-circuit skips RHS (`r!3`); RHS failure cleans up (`r!N r-2 r-1 s-7`; under `attempt` `s+7 r!1`), drops RHS local (`heap+5 heap-5 heap+6`); LHS may move (`heap+1 heap-1 heap+2`), RHS move unsupported; 28 `∧` operands fit, 29th `limit 6`. |
| `typed_local`, `typed_moved`, `given_early`, `given_late`, `given_none`, `counted_result`, `weak_result` | `scope_end`, `twice`, `arm_moves` | Typed local drops/moves normally (`s+7 r+1 s-7`, `rejected ownership`); arm owns `b` from start (`r!9 heap-2 heap-1` regardless of move timing); returned `rc` box prints 3 grants, weak handle keeps slot while last strong drops box first. |

## Value programs

Files in [lists/](lists/) list units in [values/](values/) (`main : () -> ...`) and expected outcomes; request `V` prints `main`'s value and must match `values/NAME.out` (`2048 * heap-N` abbreviates 2,048 lines). [values.md](values.md) documents each program plus checker/evaluator comparisons. `library_` programs prepend [lyren/std](../../../lyren/std/modules.md) via [programs.lyr](programs.lyr). Lists are grouped by the prefix before `_` in ascending order; [lists.lyr](lists.lyr) validates sorting and completeness. Four parallel workers process contiguous list slices in private scratch dirs sharing the generator, then the parent merges and diffs against expected lists.

To add a program: create `values/NAME.lyr` (and `values/NAME.out` unless refused) and insert its sorted line into `lists/WORD.txt`.

The [index programs](lists/index.txt) test [type indices](../../../lyren/generate/arrays.md#lengths-that-a-call-finds) without the checker: `index_closed` reads the 3rd element via equivalent bounds; `index_negative` (−1), `index_product` (2³²), and `index_sum` (2³²) are refused at expression start.

## Depth of a drop

Recursive types allow values up to slot capacity; `drop_list`, `drop_chain`, and `drop_tree` drop deep values node-before-fields, last-field-before-first (`drop_tree` drops 128 nodes outside-in, then leaves inside-out).

| Stage | Deepest value (list cells / tree nodes) | One level more |
| --- | --- | --- |
| Checker | Unbounded (accepts 4,097 cells) | |
| Reference evaluator | 63 cells or nodes ([sum_deepest](../execution/cases/sum_deepest.lyr)) | `limit 7` |
| Test program drop & final check | 4,096 cells or 2,047 nodes (all slots) | `fail oom` |

Single-expression literals stop earlier: generator at 11 nodes (`limit 7`), parser at 14 cells/nodes (`L4`). `slot_drop` and `claim` in [runtime_events.lyr](../../../lyren/generate/runtime_events.lyr) iterate using the unused last word of each slot as an intrusive waitlist ([nested-calls.md](../../../lyren/.x/spec/s0/nested-calls.md)); [user programs](../../../lyren/generate/program.md) link dropped slots lazily ([deep.lyr](../program/deep.lyr) drops 196,608 cells). Recursing on one field saves up to 8% B0 instructions but traps after 803 cells.

## Controls

Mutations verified to fail replay:
- **Values & basics**: `V` omitting value (`add_call` short); catch-all arm dispatching by head (`bool_spare` -> `log 2 5 4`, `value 10`); passing 0 for unit (`unit_input` C0 error); `none` using tag 1 (`option_empty` -> `fail oom`); status!=0 treated as failure (`option_wrap` -> `fail oom`); literal not lending to `str` (`text_value` rejected); 255-text cap (`text_table` -> `fault: text table full`); unchecked local type (`typed_mismatch` -> `value 4`).
- **Sums & arithmetic**: single sum instance (`applied_either`/`held`/`three` rejected, `applied_lists` unsupported); unnoted `u32` param guess (`applied_guessed` rejected); stale inline-sum row (`applied_mark` rejected); unsigned truncation of signed (`int_wrap` -> `200`); unsigned signed-cmp (`int_order` -> `false`); rejecting any differing int types (`int_guessed`); rejecting wide numerals (`int_outside`/`int_below`, `wide_word`); `wide_sum` carry (`wide_wrap` -> `0`), signed high-half cmp (`wide_order` -> `false`), low-half-only `wide_same` (`wide_match` -> `10 20 10`), broken `keep` (`wide_flow` -> `5`); `word_sum` 2nd carry (`quad_unsigned`/`quad_flow`), signed product row stop (`quad_signed` -> `none`).
- **Arrays, slices, results, floats**: `<=` or unsigned-only index guard (`array_guard_wide`/`array_signed` -> `fault: index past the end of an array`); array-start slice range (`slice_ranges` -> `(20, 20, 30, 20, 60)`), word-counted slice start (`slice_kinds`); unleaked temporary/failure array drop (`array_order`/`array_held` -> `fault: a live array has no owner`), unlinked dropped array block (`array_turns` -> `fault: array space full`); `err` payload miss (`result_order`), 2-word result confusion (`result_levels`), first failure naming both (`result_mixed`), attempt keeping body vars (`result_parts` -> `limit 6`); `f32_key`/`f64_key` sign (`float_order`), `jammed` (`float_arithmetic`), `f64_multiplied` low word (`float_arithmetic`), `f64_digits` summed remainder (`float_quotient`).
- **Providers, handlers, unwinding, drops**: `attempt_box` treating result as box (`fault: drop of a slot that is not live`); zero-capacity grant (`first`); un-restored provider (`nested`/`handlers/nested`); `alloc a` escaping via var (`handlers/escape_handler`); all recovered trees as `rejected syntax` (`binding_body`); arm/`attempt`/RHS-`∧` keeping outer unwind floor (`arm_held`/`restore`/`logical_failure` -> double-drop fault); match moving instead of reading (`match_leaf`), not dropping temporary sum (`match_value`), arm keeping/not freeing node (`match_tree`/`mirror`) -> `fault: a live slot has no owner`; left-to-right field drop (`subtree`); dropping result on failure (`restore`), double-dropping callee arg (`callee_failure`); uncounted provider (`no_heap`); unchecked local escape (`escape`/`recursion_regions`/`cycle_region` -> `fault: a closed provider still holds a live slot`); unreturned failed `box.init` (`init_failure` -> `fault: a reserved slot was never filled`); un-restored nested callee typing (`recursion_nested`), un-tail-called loops (`tail_deep`/`cycle_deep`/`cycle_forward`/`tail_steps` trap), wrong word op (`sub_wraps`), closed provider keeping slot (`arena_loop` -> `fault: provider table full`).
- **Guards, patterns, drops, bools**: always-false guard (`equal_guards`/`equal_options`), guard typed as body (`equal_typed`), effectful guard (`equal_effect`), uncounted condition depth (`equal_deep` exit 1), scope-only guard entries (`equal_held`/`equal_arm`); constructor match past `_` (`pattern_order`), fieldless arm not owning (`pattern_last`), uncounted pattern depth/steps (`pattern_deeper`/`pattern_steps`), decl hiding constructor (`pattern_missed`); missing zero-padding in cycle calls (`cycle_inputs`); recursive `slot_drop` (`drop_chain`/`drop_list` trap at 803), first-field-first drop (`drop_tree`); un-negated `≤`/`≥` (`bool_order`), broken `∧`/`∨` (`bool_demand`).
- **Cells, generics, closures, tails**: cell write leaking old tree (`cell_owned`), un-reused cell (`cell_reuse` -> `fault: cell space full`), forgotten temp cell (`cell_temporary`), escaping cell write (`cell_region_escape`), tail-call temp cell (`cell_tail`), missing/misordered cell helpers (`cell_unmade`/`cell_absent`), moved piped cell (`cell_piped`), piped failure drop (`cell_piped_fails`), piped write order (`cell_piped_write`); template reusing 1st instance (`generic_same`), unchecked foreign letter (`generic_foreign`), caller-instance cycle/plain (`generic_cycle`/`generic_plain`), unnoted `u32`/piped/cell/loan param (`generic_literal`/`piped`/`cell`/`loan`); closure missing locals (`closure_held`), capturing own inputs/rebound names (`closure_apart`/`closure_rebound`), stale recursive call (`closure_inner`/`swapped`/`instance`), arm call returning value for place (`chosen_call`), dead instance (`closure_same`), unchecked arrow result (`closure_widths`), one-shot arrow (`closure_later`), unnoted text param (`closure_literal`), 2-word fn return (`closure_wide`), unprefixed module fn (`closure_module`), non-tail body/named match (`tail_steps`/`tail_typed`).

## Run on Apple silicon

Build `bind`, `link` ([native_darwin.md](../../../lyren/build/native_darwin.md)), and native C0 from the seed. In a private copy of [run.lyr](../native/run.lyr), swap `compile` for C0, lowerer, and `/usr/bin/ld` (keep Linux `build`'s allocation bytes so the shared 1 MiB B0 arena catches regressions—87 rows exhausted it before per-row children).

```text
bash .x/join.sh tests/compiler/native/{elf,units}.lyr run_darwin.lyr \
  tests/compiler/placement/{programs,replay}.lyr > suite.lyr
bind < suite.lyr > suite.link
link < suite.link > suite.o
ld -arch arm64 -platform_version macos 13.0 13.0 \
  -syslibroot "$sdk" -lSystem -o suite suite.o
./suite LOWER0 "$PWD/work"
```

With 150 programs on `darwin-01`, runs took 1m22s–3m34s wall (21–25s user; the rest is `ld`, first-run Mach-O overhead, and process startup).
