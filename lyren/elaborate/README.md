# Lyren checking

This library checks a complete Lyren tree from [syntax](../syntax/) without executing it, covering the fragment needed by [pure guards](../.x/spec/06-guards.md): typed clauses, nominal types, options, shared and exclusive loans, effects, and ownership. S0, C0, and the [dependent checker](../compiler/dependent/) keep separate rules. [`lyr check`](../build/commands.md) runs the filter pipeline on one or more joined files.

## Pipeline and filters

1. **Parse filter** ([parse.files](parse.files)): builds the tree image ([images.md](images.md)), reads [notation and typed macros](notation.md), links [modules](modules.md), joins [clauses by pattern](declarations.md), resolves scopes, `comptime`, [operations](host.md), and [handlers](handlers.md), desugars [text patterns](guards.md#text-patterns) into guards, [templates](templates.md), [extractors](guards.md#extractors), comparison chains, [spreads](products.md#spreads), [derived functions](derivations.md), [lazy inputs](calls.md#lazy-inputs), [typed quotations](quotes.md), [destructor scopes](declarations.md#destructors), and [dictionary inputs](dictionaries.md), and takes `∀` out of `∀ (n : nat) -> n = n` so the checker reads the type `(n : nat) -> n = n` that [chapter 04](../.x/spec/04-typed-clauses.md#canonical-input-spelling) makes it ([quantifiers.lyr](quantifiers.lyr)). [`lyr expand`](expansions.md) prints its output; [rereading.lyr](rereading.lyr) identifies declarations unaffected by an [edit](../syntax/reread.md).
2. **Group filter** ([groups.files](groups.files)): checks [binding scopes](#binding-scopes) and [recursive groups](#recursive-groups) before type checking.
3. **Checker** ([check.files](check.files), see [Add a file](#add-a-file)): checks scopes, types, effects, and ownership, emitting a *checked image* (`LTC1` for `C` and for `L`, which also [limits the tasks of a scope](recursion.md#a-limit-of-the-tasks-in-a-scope), `LTM1` + [marks](marks.lyr) for `M`, or `LTK1`/`LTK2` for `K`; on refusal `M`/`K` fall back to `C` while keeping marks needed by the prover or [linear capture check](usages.md#passing-a-callback-to-a-traversal)).
4. **Settling filter** ([settle.files](settle.files)): reads the checked image and tree image, runs deferred checks that depend only on finished types, and prints the verdict (`C`), declaration type (`T`), evaluator/generator data (`E`), or reason (`W`) — see [requests.md](requests.md). The split keeps each unit within the [wide compiler](../bootstrap/c0/core/README.md#units-with-more-tokens) limit (2,883,583 bytes / 585,982 tokens): checker = 1,367,200 bytes / 261,100 tokens, settling + prover = 733,300 bytes / 153,400 tokens, parse = 384,000 bytes / 76,200 tokens.

**Leading field paths**: a written function type gives a leading field path its receiver (`let side : mut (left : u32, right : u32) -> mut u32 := .right` checks as `| p -> p.right`; chains like `.user.name` preserve loans; see [places.lyr](../.x/tests/ownership/projections/places.lyr)). [Direct calls](../.x/tests/inference/patterns/projections.lyr) (`apply .age p`) and [pipelines](../.x/tests/inference/pipelines/inputs.lyr) (`p |> apply .age`) pass `| x -> x.age` with receiver inferred from signature and arguments; `p |> .age` ([chains.lyr](chains.lyr)) binds `p` once and reads `.age`. Parentheses around the full path (`apply (.user.name) p`, `p |> (.user.name)`) work the same; in `(.user).name`, `.name` selects from the function itself.

### Checker and settling modules

Both units start with [the syntax arena](../syntax/arena.files), [tree.lyr](tree.lyr), and the shared foundation below.

| Stage | Files and roles |
| --- | --- |
| Foundation | [arena.lyr](arena.lyr) (shared tables/limits with group filter), [unsettled.lyr](unsettled.lyr) (`unsettled` sum), [refusals.lyr](refusals.lyr), [verdicts.lyr](verdicts.lyr), [allowance.lyr](allowance.lyr) (step/depth/stack budget), [words.lyr](words.lyr) (shared with [evaluator](../interpret/)), [leaves.lyr](leaves.lyr) (`install_prelude`), [members.lyr](members.lyr) (`str.len`), [exits.lyr](exits.lyr), [print.lyr](print.lyr) |
| Types & marks | [types.lyr](types.lyr) (`holds_kind`), [shared_types.lyr](shared_types.lyr), [families.lyr](families.lyr), [record_families.lyr](record_families.lyr), [contents.lyr](contents.lyr) (cells/mutexes/locks/guards/duties/functions inside declared types), [copies.lyr](copies.lyr), [copied.lyr](copied.lyr), [bare_functions.lyr](bare_functions.lyr), [loanless.lyr](loanless.lyr), [sent.lyr](sent.lyr), [decided.lyr](decided.lyr), [lengths.lyr](lengths.lyr), [carriers.lyr](carriers.lyr), [tags.lyr](tags.lyr), [code_types.lyr](code_types.lyr), [nodes.lyr](nodes.lyr), [bindings.lyr](bindings.lyr), [effect_names.lyr](effect_names.lyr), [masks.lyr](masks.lyr), [marks.lyr](marks.lyr)/[marked.lyr](marked.lyr), [rows.lyr](rows.lyr), [captures.lyr](captures.lyr) |
| Unification & regions | [unify.lyr](unify.lyr), [walks.lyr](walks.lyr), [function_regions.lyr](function_regions.lyr), [region_calls.lyr](region_calls.lyr), [inner_regions.lyr](inner_regions.lyr), [letter_regions.lyr](letter_regions.lyr), [region_names.lyr](region_names.lyr), [numerals.lyr](numerals.lyr), [open_texts.lyr](open_texts.lyr), [candidates.lyr](candidates.lyr), [literals.lyr](literals.lyr), [char_types.lyr](char_types.lyr) |
| Scope, flow & loans | [scope.lyr](scope.lyr) (lookup), [declaring.lyr](declaring.lyr) (declarations, bindings), [spellings.lyr](spellings.lyr), [names_alike.lyr](names_alike.lyr) ([names](names.md)), [flow.lyr](flow.lyr), [iterations.lyr](iterations.lyr) ([loop headers](updates.md#loop-headers)), [loan_types.lyr](loan_types.lyr), [loans.lyr](loans.lyr), [lasting.lyr](lasting.lyr), [lasting_ends.lyr](lasting_ends.lyr) ([unnamed owners](loans.md#owners-without-a-name)), [uses.lyr](uses.lyr), [usages.lyr](usages.lyr), [erasure.lyr](erasure.lyr), [claims.lyr](claims.lyr), [function_claims.lyr](function_claims.lyr), [lemmas.lyr](lemmas.lyr) ([propositions](propositions.md)), [parts.lyr](parts.lyr), [passing.lyr](passing.lyr), [through_functions.lyr](through_functions.lyr) ([functions among inputs](loans.md#functions-among-the-inputs)), [stores.lyr](stores.lyr), [stored_regions.lyr](stored_regions.lyr), [local_regions.lyr](local_regions.lyr), [arm_losses.lyr](arm_losses.lyr), [owed_regions.lyr](owed_regions.lyr) ([stores](loans.md#what-a-call-stores)), [payloads.lyr](payloads.lyr), [caught_loans.lyr](caught_loans.lyr), [ownership.lyr](ownership.lyr), [callbacks.lyr](callbacks.lyr) |
| Expressions & numeric | [effects.lyr](effects.lyr), [input_rows.lyr](input_rows.lyr), [allowed.lyr](allowed.lyr) ([checks](effects.md#checks)), [expressions.lyr](expressions.lyr), [operators.lyr](operators.lyr), [conditions.lyr](conditions.lyr) ([guards](guards.md#guards)), [decisions.lyr](decisions.lyr) ([`decide`](propositions.md#decisions)), [exact.lyr](exact.lyr), [fractions.lyr](fractions.lyr) ([decimals](fractions.md)), [bits.lyr](bits.lyr), [division.lyr](division.lyr), [fused.lyr](fused.lyr), [lane_words.lyr](lane_words.lyr)/[lanes.lyr](lanes.lyr) ([vectors](lanes.md)), [conversions.lyr](conversions.lyr), [guarded_indices.lyr](guarded_indices.lyr), [refinements.lyr](refinements.lyr), [stepped.lyr](stepped.lyr) ([transitions](transitions.md)) |
| Arrays, slices & binders | [arrays.lyr](arrays.lyr), [places.lyr](places.lyr), [elements.lyr](elements.lyr), [slices.lyr](slices.lyr), [lent_literals.lyr](lent_literals.lyr), [part_ranges.lyr](part_ranges.lyr), [views.lyr](views.lyr) ([array-as-slice](slices.md#what-is-missing)), [guards.lyr](guards.lyr), [marked_patterns.lyr](marked_patterns.lyr), [joins.lyr](joins.lyr), [forms.lyr](forms.lyr), [holes.lyr](holes.lyr), [calls.lyr](calls.lyr)/[limits.lyr](limits.lyr)/[alone.lyr](alone.lyr) ([call limits](calls.md)), [kinds.lyr](kinds.lyr), [index_terms.lyr](index_terms.lyr)/[index_links.lyr](index_links.lyr) ([families with an index](declarations.md#families-with-an-index)), [polymorphic.lyr](polymorphic.lyr) ([polymorphic inputs](declarations.md#polymorphic-inputs)), [patterns.lyr](patterns.lyr), [whole_uses.lyr](whole_uses.lyr), [local_types.lyr](local_types.lyr) ([local functions](declarations.md#local-functions)), [arguments.lyr](arguments.lyr), [forwarding.lyr](forwarding.lyr), [binders.lyr](binders.lyr), [awaited.lyr](awaited.lyr) ([awaited inputs](awaited.md)), [told_inputs.lyr](told_inputs.lyr) ([proved inputs](awaited.md#what-the-clause-proves)), [number_uses.lyr](number_uses.lyr), [table_numbers.lyr](table_numbers.lyr) ([table numbers](awaited.md#the-numbers-of-a-table)), [letters.lyr](letters.lyr), [declarations.lyr](declarations.lyr), [unused_effects.lyr](unused_effects.lyr) ([effects named in vain](effects.md#effects-named-in-vain)), [callees.lyr](callees.lyr) ([extra readings](limits.md#a-second-reading), [waiting groups](limits.md#a-third-reading)) |
| Data, concurrency & updates | [records.lyr](records.lyr), [own_lengths.lyr](own_lengths.lyr) ([lengths in fields](products.md#a-field-that-gives-a-length)), [record_literals.lyr](record_literals.lyr) ([expected records](products.md#expected-records)), [field_moves.lyr](field_moves.lyr), [capture_paths.lyr](capture_paths.lyr) ([captures](owned_paths.md#fields-in-futures-and-closures)), [demands.lyr](demands.lyr), [taken.lyr](taken.lyr), [foreign.lyr](foreign.lyr) ([foreign](bindings.md#foreign-functions)), [sums.lyr](sums.lyr), [sum_inputs.lyr](sum_inputs.lyr), [variants.lyr](variants.lyr), [results.lyr](results.lyr), [products.lyr](products.lyr), [futures.lyr](futures.lyr), [tasks.lyr](tasks.lyr), [submissions.lyr](submissions.lyr) ([tasks for a caller](recursion.md#tasks-for-the-scope-of-a-caller)), [handed_submissions.lyr](handed_submissions.lyr) ([functions handed to a call](recursion.md#functions-handed-to-a-call)), [crossing.lyr](crossing.lyr), [homebound.lyr](homebound.lyr), [relays.lyr](relays.lyr), [duties.lyr](duties.lyr), [destructors.lyr](destructors.lyr), [atomics.lyr](atomics.lyr), [pointers.lyr](pointers.lyr), [derived_results.lyr](derived_results.lyr) ([pointers from C](bindings.md#raw-results-and-their-extent)), [mutexes.lyr](mutexes.lyr) ([sharing](sharing.md)), [channels.lyr](channels.lyr) with [channel_words.lyr](channel_words.lyr) ([channels](channels.md)), [vecs.lyr](vecs.lyr), [vec_storage.lyr](vec_storage.lyr), [vec_room.lyr](vec_room.lyr), [general.lyr](general.lyr) ([general `len`](slices.md#general-length)), [dictionaries.lyr](dictionaries.lyr), [features.lyr](features.lyr) ([processor features](features.md)), [cells.lyr](cells.lyr), [exchanges.lyr](exchanges.lyr) ([replace/swap](updates.md#replacing-and-swapping)), [updates.lyr](updates.lyr) ([writes](updates.md)), [promises.lyr](promises.lyr) ([state at return](promises.md)), [together.lyr](together.lyr), [empty_places.lyr](empty_places.lyr) ([uninit](updates.md#places-without-a-first-value)), [spans.lyr](spans.lyr), [bit_fields.lyr](bit_fields.lyr) ([shared bytes](loans.md#fields-of-one-byte)) |
| Storage, indices & handlers | [regions.lyr](regions.lyr), [storage.lyr](storage.lyr), [unread.lyr](unread.lyr), [writes.lyr](writes.lyr), [arenas.lyr](arenas.lyr), [owners.lyr](owners.lyr), [product_regions.lyr](product_regions.lyr), [raises.lyr](raises.lyr) (strict order, plus `.await`), [constants.lyr](constants.lyr), [indices.lyr](indices.lyr), [endpoints.lyr](endpoints.lyr) ([path endpoints](indices.md#endpoints-of-a-path)), [call_terms.lyr](call_terms.lyr), [host_words.lyr](host_words.lyr), [host.lyr](host.lyr), [requests.lyr](requests.lyr), [lent_requests.lyr](lent_requests.lyr), [contracts.lyr](contracts.lyr)/[count_inputs.lyr](count_inputs.lyr) with [request_counts.lyr](request_counts.lyr) and [request_bounds.lyr](request_bounds.lyr) ([resource contracts](contracts.md)), [scoped.lyr](scoped.lyr), [handler_heads.lyr](handler_heads.lyr), [settled.lyr](settled.lyr), [slot_counts.lyr](slot_counts.lyr)/[slots.lyr](slots.lyr) ([limit of tasks](recursion.md#a-limit-of-the-tasks-in-a-scope)), [exposed.lyr](exposed.lyr), [main.lyr](main.lyr) (entry, `default` checks, image output) |
| Settling filter | [reading.lyr](reading.lyr) (imports [prover](../prove/README.md)), [asking.lyr](asking.lyr) (`internal` on proof doubt), [declared.lyr](declared.lyr), [measured.lyr](measured.lyr), [sized.lyr](sized.lyr), [field_lengths.lyr](field_lengths.lyr), [field_writes.lyr](field_writes.lyr), [predicates.lyr](predicates.lyr), [cases.lyr](cases.lyr), [current.lyr](current.lyr), [returned.lyr](returned.lyr) with [return_exits.lyr](return_exits.lyr) ([state at return](promises.md)), [place_paths.lyr](place_paths.lyr), [starts.lyr](starts.lyr), [written.lyr](written.lyr) ([written.md](written.md)), [observations.lyr](observations.lyr) ([evidence across mutation](updates.md#evidence-across-mutation)); after `masks.lyr`: `scope.lyr`/`spellings.lyr`, [report.lyr](report.lyr), [residues.lyr](residues.lyr), [escapes.lyr](escapes.lyr), [coverage.lyr](coverage.lyr), [external.lyr](external.lyr)/[crossing_loans.lyr](crossing_loans.lyr) ([borrowed results](bindings.md#borrowed-results))/[result_extents.lyr](result_extents.lyr) ([extents](bindings.md#raw-results-and-their-extent))/[status_results.lyr](status_results.lyr) ([statuses and owners](bindings.md#status-results-and-owners))/[code_entries.lyr](code_entries.lyr) ([addresses of code](../std/code.md))/[profiles.lyr](profiles.lyr) ([shared profiles](bindings.md#shared-profiles))/[defined_bits.lyr](defined_bits.lyr)/[closed.lyr](closed.lyr)/[pairs.lyr](pairs.lyr)/[pair_loans.lyr](pair_loans.lyr)/[same_types.lyr](same_types.lyr)/[target_arms.lyr](target_arms.lyr) ([target arms](bindings.md#arms-for-targets)), [bounds.lyr](bounds.lyr), [spelling.lyr](spelling.lyr)/[spelled_sums.lyr](spelled_sums.lyr)/[code_spelling.lyr](code_spelling.lyr), [extents.lyr](../compiler/layout/extents.lyr)/[layouts.lyr](layouts.lyr)/[packed.lyr](packed.lyr), [answers.lyr](answers.lyr), [settle.lyr](settle.lyr)/[settling.lyr](settling.lyr), [unstarted.lyr](unstarted.lyr) ([race arms](effects.md#race-arms-that-never-start), and the lines for [effects named in vain](effects.md#effects-named-in-vain)) |

Place a rule in the settling filter when it reads only finished types and no later check depends on it: add a constructor to `unsettled`, call `defer` in the checker, and match it in `settle_check`. Because the earliest failing check wins even over a later checker verdict, splitting preserves error priority.

### Index trace format

Checker request `K` appends an [index trace](index_trace.lyr) to `M` on success (on failure `K` matches `M`). After the 8-byte marks come one role byte per mark in node order (`0` = none).

- `LTK1`: role bytes only.
- `LTK2`: adds [result or inner dimensions](indices.md#matrix-dimensions) via a little-endian word row count followed by 12-byte rows (up to 4,096 rows/unit and 64 dimensions; beyond either bound checking continues without extra detail). Both versions are read by the settling filter.

| Row bytes | Meaning (little-endian words) |
| --- | --- |
| 0–1 | One-based syntax node number of call head or argument |
| 2 / 3 | Dimension from outside in (starting at 1) / Role (as outer length) |
| 4–7 / 8–11 | Index from instantiated function type before solving / Index from context or argument |

### Run the filters by hand

A boot installs all filters and the [reference evaluator](../interpret/) into `workspace-tools` beside `lyr`. From the repository root:

```bash
t=$(dirname "$(cat .work/boot-path)")/workspace-tools
printf I | cat - lyren/.x/tests/guards/fallback.lyr | "$t/lsp_parse" > image
printf G | cat - image | "$t/next_groups"
printf C | cat - image | "$t/lsp_check" > checked
printf C | cat - checked image | "$t/lsp_settle"
printf I | cat - checked image | "$t/lsp_settle"
printf M | cat - image | "$t/lsp_check" > marked
printf J | cat - marked image | "$t/lsp_settle"
printf K | cat - image | "$t/lsp_check" > traced
printf J | cat - traced image | "$t/lsp_settle"
printf E | cat - checked image | "$t/lsp_settle" > solved
printf L | cat - image solved | "$t/next_run" | "$t/next_observe"
```

Without a full boot, join the changed filter list (e.g. `bash .x/join.sh lyren/elaborate/check.files`), compile with the wide compiler, lower, and link.

### Add a file

Each filter's `*.files` list gives source paths in join order for [join.sh](../../.x/join.sh) (boot, suites, manual builds). A line may include another list (`shared.files`, [parser.files](../syntax/parser.files)), `--` opens the last module, and `//` comments. The line `--called` in [check.files](check.files) and [generate.files](../generate/generate.files) makes `load_word` and the single lines that read or write one word functions, which [called.awk](../../.x/called.awk) does at the join. C0 copies them otherwise, and the checker took 88,000 instructions more of the 653,000 that [C0 has for a unit](../coda/README.md#room-for-next_coda). Coda copies them anyway, so the packaged filter costs a few percent, and 35 % where only the direct lowerer makes it. CI's `check` job rejects unlisted sources in these directories.

| Lists | Filters |
| --- | --- |
| [parse](parse.files), [groups](groups.files), [check](check.files), [settle](settle.files) | `lsp_parse`, `next_groups`, `lsp_check`, `lsp_settle` |
| [run](../interpret/run.files), [observe](../interpret/observe.files) | `next_run`, `next_observe` |
| [collect](../generate/collect.files), [load](../generate/load.files), [generate](../generate/generate.files), [finish](../generate/finish.files), [program](../generate/program.files) | `next_collect`, `next_load`, `next_generate`, `next_finish`, generated-program runtime |
| [module](../modules/module.files) | `next_module` |
| [syntax](../lsp/syntax.files), [hover](../lsp/hover.files), [occurrences](../lsp/occurrences.files), [pattern_types](../lsp/pattern_types.files), [next](../fmt/next.files) | `lsp_syntax`, `lsp_hover`, `lsp_names`, `lsp_types`, `fmt_next` |

[Bootstrap](../../.x/join.sh) joins the parser, group checker, checker,
settling filter and module writer as raw S0. Those five tools lower the
first Full source. This includes helpers reached through the checker and
settling lists, even if a helper itself only reads a word. When splitting
one of these files, check the list before adding an S0 import. Keep arena
operations with their existing readers. Later filters can put independent
calculations in Full, as in [generator ownership](../generate/scalars/ownership.lyr).

The [effect name decoder](effect_names.lyr) uses the syntax shared by both dialects.
The two checker passes read its ranges directly through [tree.files](tree.files).
[Masks](masks.lyr) keeps the arena reads and the S0 division operators.
After a boot, check that the same source also passes Full and can be written
back to S0 without making the bootstrap depend on its own module writer.
Run the check outside the S0 workspace so the driver defaults to Full.

```bash
lyr=$(cat .work/boot-path)
source_file=lyren/elaborate/effect_names.lyr
(
  scratch=$(mktemp -d) || exit 1
  trap 'rm -f "$scratch/effect_names.lyr" && rmdir "$scratch"' EXIT
  cp "$source_file" "$scratch/" && cd "$scratch" && "$lyr" check effect_names.lyr
)
bash .x/join.sh --lower-file "$(dirname "$lyr")/workspace-tools" "$source_file"
```

## Rules and bytes

See [fragment.md](fragment.md) for accepted syntax, [rules.md](rules.md) for core checking rules, [declarations.md](declarations.md) for signatures/clauses/generics/sums/records/overloads, [limits.md](limits.md) for checker limits and costs, [modules.md](modules.md) for module linking, and topic docs for [results](results.md), [products](products.md), [arrays](arrays.md), [slices](slices.md), [indexes](indices.md), [usages](usages.md), [propositions](propositions.md), [characters](characters.md), [vecs](vecs.md), [regions](regions.md), [atomics](atomics.md), [mutexes](mutexes.md), [pointers](pointers.md), [operators](operators.md), [stages](stages.md), [resource contracts](contracts.md), and [quotes](quotes.md).

**`bytes`**: `bytes "..."` has type `bytes` = `slice u8` ([chapter 14](../.x/spec/14-data.md#text-representations)), borrowing literal octets without allocation (`\xHH` octet, `\u{H}` UTF-8 scalar, `bytes raw "..."` verbatim). Distinct from `str` (use `bytes "abc"` or `str.bytes s`, never text literals); a local/declaration named `bytes` shadows it. Copies like a loan, accepts array slices like `xs[1..4]`, follows [kept loans](loans.md) in results; interpolation, equality, and patterns on `bytes` are unsupported ([TYP.BYTES](../.x/tests/types/text/bytes.lyr), [TYP.SLICE](../.x/tests/types/slice/lengths.lyr)).

## Verdicts

The first verdict wins with its source offset. Recovered trees, missing features, limits, and internal errors are never rejections (except [operator rules](notation.md#what-the-errors-say) no valid unit breaks).

| Verdict | Details |
| --- | --- |
| `rejected` | `effect`, `ownership`, `type`, `scope`, `coverage`, `positivity`, `literal`, `termination`, `ambiguous`, `productivity`, `region`, `decision`, `operator`, `stage`, `usage`, `storage`, `evidence`, `frame` |
| `unsupported` | `tree`, `binder`, `recursion`, `clauses`, `pattern`, `expression`, `type`, `effects`, `sync`, `import`, `generic`, `visibility`, `region` |
| `limit` | `declarations`, `bindings`, `types`, `steps`, `depth`, `snapshots`, `nesting`, `solutions`, `resolutions`, `references`, `calls`, `candidates`, `checks`, `loans`, `questions`, `proofs` |
| `internal` | `proof` (the two [replays](../audit/README.md) disagree — a bug in Lyren) |

### Reasons

Beside a verdict, the checker and settling filter record a reason word ([refusals.lyr](refusals.lyr)) and up to two types (`reject_because`, `note_reason` as in `meets_expected` in [unify.lyr](unify.lyr); first verdict keeps its note; type-mismatch notes apply to `type` only). Request `W` appends the reason word and TAB-separated types to `C`'s output (e.g. `rejected type@39 expects\tu32\tstring`; [reasons.lyr](reasons.lyr) writes it and [the editor filter](../lsp/reasons.lyr) formats prose). `C` itself is unchanged. Types without spelling or > 64 bytes stay empty; `xs[i]` gives types of `xs` and `i`; `stated` gives the equality source; `part` lists available fields (space-separated, count of omitted fields past 120 bytes, excluding unreadable fields via `hidden_part` in [parts.lyr](parts.lyr)). Adding a reason requires a sequential number, word, and editor sentence verified against all rejected corpus programs.

- **Effects & handlers**: `row_argument` ([argument_rows.lyr](argument_rows.lyr)) replaces `row` when an argument has effects that the callee's own input does not name; it gives that input, the argument type and the name at the call, as in `row_argument\tu32 -> u32\tu32 -> u32 / log\tapply`. `unlisted` gives missing effect (with type args if fully spelled, e.g. `ask u32`), call name, and [whole row](whole_rows.lyr) (signature offset; recorded after substitution in [writes.lyr](writes.lyr); [effects.lyr](effects.lyr) saves/restores across nested computations; falls back to `row` e.g. for payload failures; `-` replaces advised row if ambiguous, shadowed by another unit operation, or private to another module — imports are already gone). `open` names unhandled program operations in `main` ([host.lyr](host.lyr), no row advised). In handler clauses ([handlers.lyr](handlers.lyr)): `resumed` (second rest use), `dropped` (uncalled rest path), `hole_rest` (`_` for rest), `lost_rest` (named rest for non-returning op), `few` (missing handler input), `no_final` (no clause takes the final value; gives the inputs of the first clause, [finals.lyr](finals.lyr)), `rest_count` (call of the rest with too many arguments; gives both counts, [afters.lyr](afters.lyr)), `spends` (outer consumed value), `cancelled` (a clause may wait behind the use of an owner that its handler wants back; the owner and the function that took it, or neither if a pattern opened the box, [spent_owners.lyr](spent_owners.lyr)), `leaves` (clause failures or non-returning op, advises local handling), `late_leaves` (the same of work after the rest, beside `unsupported effects`, [settled.lyr](settled.lyr)), `lacks` (unhandled op not in computation row; `*` host op, `+` unknown entry type args), `letter_has`/`letter_may` (effect letter conflicting with named op/failure, same `*`/`+` marks). `partial` (a handler answers only some operations of a host effect, so the effect stays in its row; gives the effect and the clause, in the fields of `open`; taken before `row` in `told_partial`, [handler_reasons.lyr](handler_reasons.lyr)).
- **Concurrency & atomics**: `kept` (non-crossing value type, non-crossing part, captured name; `?` if too long) and `kept_arc`/`kept_weak` (computed after verdict via [stays.lyr](stays.lyr)). `order` queries [atomics.lyr](atomics.lyr) for target, failed-CAS success order, and valid orders. In [barred.lyr](barred.lyr): `waits_*`/`relock_*` (lock holders), `*_copy` (`get` copies), `lost_text`/`lost_loan` (locals lent past end).
- **Types, dictionaries & ownership**: `numeral_dictionary` (a numeral alone cannot choose an implementation), `no_dictionary`/`two_dictionaries`/`same_dictionary`/`foreign_dictionary`; `high` (above `type 0`); `brief` (unnamed owner ending early, [lasting.lyr](lasting.lyr)); `no_room` (`vec` at `put`); `outlived` (`leave_from` in [loans.lyr](loans.lyr)); `not_result` (`?` operand, keeps expectation even if unprintable); `no_case` (missing `derive` field case); `fixed_call` (adds ungeneralized local call to `expects`, [local_types.lyr](local_types.lyr)); `value_letter` (type letter bound to top-level value, [forms.lyr](forms.lyr)); [why.lyr](why.lyr) (`escaping`, `coinciding`, `outsider`, `unraised`); [shown.lyr](shown.lyr) (`not_a_proof`, `proof_short`); [homes.lyr](homes.lyr) (disambiguates lookalike types); `packed_place` (lent packed field). [called.lyr](called.lyr) gives `called` the first constructor of a sum called as a function. `unnamed_row` (name of a declaration without a value whose row does not name it, [operations.lyr](operations.lyr)). `arity` gives how many parts a pattern has and how many the value, and `sized` the same of a value and its type ([products.lyr](products.lyr)); `payloads` gives 0 or 1, how many payloads a constructor takes, where a pattern has more; `unnamed_array` an array that a slice cannot lend, `dotted` is a pattern `.name`, and `unscoped` a computation behind `attempt` where a type belongs, all in [why.lyr](why.lyr). `unstarted` is a value behind `spawn` where a future belongs ([tasks.lyr](tasks.lyr)). Of a [contract](contracts.md), `requests` is a bound that some run exceeds and `free_requests` names an input that may ask any number of times. `index`, `divisor`, `count`, `fits` and `difference` also stand beside `unsupported expression` where a check needs a row that nobody wrote, see [allowed.lyr](allowed.lyr).
- **Regions**: when types differ only in regions ([alike.lyr](alike.lyr), [apart.lyr](apart.lyr), never deciding verdicts or advising unifying regions): `apart` (wanted, found), `apart_bare` (wanted only, when found is unnamed/local/joined), `apart_held` (captured loan region), `apart_between` (symmetric/function comparison), `apart_functions` (no name), `apart_place` (place lent to named region), `apart_ungiven` (result region absent from inputs/scope). For [regions.md](regions.md): `unclear_region` reports unproven lifetimes as `unsupported region` (e.g. `local_arena` for [editor/CLI](../lsp/verdicts.lyr)); only proven escapes give `rejected region` (`arena`). [demands.lyr](demands.lyr) reports `local_field` when an owned local's field cannot supply a named-region borrow.

## Recursive groups

After name resolution, the [group filter](recursion.md) checks [binding scopes](#binding-scopes), finds [recursive groups](../.x/spec/08-recursion.md), checks strict positivity of types, and checks termination or stream productivity of functions before type checking runs.

### Binding scopes

Module bindings default to `self` ([binding visibility](../.x/spec/18-interfaces.md#binding-visibility)), controlling which [modules](modules.md#scopes) may import them. Within a module visibility does not change lookup, but a binding's interface must only reference names visible to its entire audience (e.g. no private name in `{pub}`, no `{super}` in `{package}`; [constructors](modules.md#types-without-their-constructors) inherit their sum's visibility unless sealed; bodies may call private helpers). Violating names are rejected `scope` (including [exported overloads](../.x/spec/42-inference.md#interface-and-editing) with private input heads).

| Public binding | Checked interface |
| --- | --- |
| `let {pub} f : t := ...` | Written type `t`. |
| `let {pub} f := \| (x : a) : r -> ...` | Each clause's input types and result annotation. |
| `let {pub} distance := meters` | Full aliased type (transparent alias). |
| Omitted type/row (`let {pub} f := g`, `\| (x : a) -> ...`, `: r -> ...`) | Inferred by [exposed.lyr](exposed.lyr) after checking ([public inference](../.x/spec/42-inference.md#producer-owned-public-inference)); private types/failures/ops reject `scope` at binding name (catching private failure to raise public type is allowed). |

Scope keywords are contextual (`let pub := ...` leaves `{pub}` as visibility). The following stop as `unsupported visibility` (never rejected): unknown chapter-18 scopes or non-`{self}` scopes outside bindings/import lists; inferred types with private refinements or unfixed parts (`let {pub} v := none`); dependent type binders (`(n : u32) -> array u8 n`) that may shadow declarations; private names inside public sums/records/nominals/`layout`/`refine` (which may seal them). See [inference replay](../../tests/compiler/inference/README.md).

## Selecting a clause by a later input

A top-level function without a signature can distinguish unguarded clauses
at a [later input](declarations.md#data-types-records-and-overloads).
Write the same number of typed inputs in each clause. Their type heads must
agree before the distinguishing input and differ at that position.
A [shared callback](told.lyr) in that prefix must have the same type in
each clause, including its effects and usage. The callback is checked
against the selected clause like any other argument. See
[INF.PIPE.115–117](../.x/tests/inference/pipelines/overloads.lyr).

The [selection check](candidates.lyr) can tell `option` from `result` and
distinguish [two declared sums](../.x/tests/inference/pipelines/overloads.lyr)
like `parcel u32` and `message u32` by their declarations (INF.PIPE.127–131).
A common prefix must agree on the payload types too. For example,
`option u32` and `option bool` neither select different clauses nor
establish a shared prefix. The ordinary argument check catches a wrong
payload after selection. See
[INF.PIPE.118–121](../.x/tests/inference/pipelines/overloads.lyr).

A later input can also distinguish `future u32` from `u32`. Only the
clause that awaits its input needs `async`. Selecting it still checks
the future's result and latent effects and moves the future into the
call. Two futures share a head regardless of their result types. See
[INF.PIPE.132–137](../.x/tests/inference/pipelines/effects.lyr).

In `x |> pick flag`, both clauses can take a `bool` first. The type of
`x` at the second input then selects the clause. See
[INF.PIPE.101 and INF.PIPE.106](../.x/tests/inference/pipelines/overloads.lyr)
for the `u8` and `u32` clauses and the rejection of a `u16`. If the checker
cannot read the distinguishing head ahead of the call, it reports
`unsupported clauses`.

## Effects of guarded clauses

A call must allow the effects of every clause it can select. A pure
clause and a clause that logs give the same inferred row, `/ log`,
in either order. A written pure signature fails at the annotation.
Only the selected clause runs. In
[TYP.CLAUSE.356–361](../.x/tests/types/clauses/guarded.lyr), the first
call is silent and the second logs `selected` after `between`.

## Not yet

Missing features (often accepted by the parser, producing `unsupported` rather than rejection):

- **Types & generics**: an input row with [several variables](effects.md) whose split no argument tells; [recursion without a signature](recursion.md#without-a-signature) over type parameters or with an owner as its result; sums/records over [type constructors](declarations.md#higher-kinds); type parameters on clause values and on values that are no functions; copy/drop obligations on parameters; abstract types with default evidence; clauses by pattern untyped by signature or call; build-computed indexes; joining effects inside [functions returned by clauses](../../tests/compiler/inference/cases/group_inner_effects.lyr); [refinements](refinements.md) outside integers and [sums](transitions.md); some [open numeral](rules.md) cases.
- **Data, records & syntax**: parameterized records holding loans or cells by declaration; updates on unlabeled-record [labeled products](products.md); spreads with [unshown labels](products.md#spreads); a leading-dot stage whose input type nothing tells; import-list selections; non-constructor selected names in patterns; multi-module or local binding scopes.
- **Ownership, effects & concurrency**: group-filter certificates in checker; `cell.get`/`cell.replace` on contents holding loans or functions; `sync` obligation; written [future types](fragment.md) with latent effects; kept `attempt` of multiple failure types or unfixed numeral `attempt a`; tasks outside products; provider regions; randomness; usage annotations; linear values in fields/sums/containers/captures/awaits; [destructors](declarations.md#destructors) beyond locals and direct unary calls; kept loans beyond one clause or per-field (results keep loans by type alone, see [loans.md](loans.md)).

The checker never executes programs; the [reference evaluator](../interpret/) runs accepted programs (except some pointer ops). Replays using both: [guard](../../tests/compiler/guards/README.md), [construction](../../tests/compiler/defaults/README.md), [judgment](../../tests/compiler/judgments/README.md), [destruction](../../tests/compiler/destruction/README.md), and [inference](../../tests/compiler/inference/README.md) (group filter + checker, running two cases).
