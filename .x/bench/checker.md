# What a check of a unit takes · 2026-12-27

Four x86-64 cores under Linux with nothing else on them. The tools before are those of
`ddf7112f6`. Both sets came from the same boot script, ran in turn and gave the same bytes.

`lsp_check` reads the tree of a file with all that it imports and writes the checked image.
41 runs of either, median in milliseconds, and the instructions in millions:

| Program | Before | After | | Instructions | After |
| --- | ---: | ---: | ---: | ---: | ---: |
| [encoding/json/numbers](../../tests/stdlib/encoding/json/numbers.lyr) | 16.20 | 11.69 | 1.39 | 129.0 | 76.1 |
| [hash_maps/groups](../../tests/stdlib/hash_maps/groups.lyr) | 9.02 | 6.36 | 1.42 | 68.8 | 41.4 |
| [map/few](../../tests/stdlib/map/few.lyr) | 6.17 | 4.51 | 1.37 | 44.7 | 27.4 |
| [hello](../../tests/cli/hello.lyr) | 0.71 | 0.64 | 1.11 | 0.31 | 0.15 |

`lsp_settle`, which writes the verdict, takes 3.90 ms in place of 4.35 for the first
program and 2.18 in place of 2.35 for the second, with a sixth fewer instructions. The
others stay.

`lyr exec` also reads the files, runs the program and prints. 21 runs of either in turn, each
in a checkout of its own, since it keeps files that belong to its tools:

| Program | Before | After | |
| --- | ---: | ---: | ---: |
| map/few | 13.2 | 11.5 | 1.14 |
| hash_maps/groups | 21.7 | 19.0 | 1.14 |
| map/many | 16.6 | 15.1 | 1.10 |
| encoding/json/numbers | 79.2 | 72.2 | 1.10 |
| [heaps/walks](../../tests/stdlib/heaps/walks.lyr) | 180.1 | 175.3 | 1.03 |
| hello | 2.9 | 2.9 | 1.00 |

`heaps/walks` spends its time in the evaluator. `lyr build` of three programs takes 52.5 ms
in place of 56.2, 23.4 in place of 24.3 and 24.1 in place of 25.6.

## Where it comes from

Two changes come together. Each alone gives, for `encoding/json/numbers`:

| `lsp_check` with | Median | Instructions | Bytes |
| --- | ---: | ---: | ---: |
| Neither | 16.2 | 129.0 | 1,218,339 |
| The new sources of the checker | 14.2 | 108.4 | 1,224,128 |
| The new passes | 13.5 | 101.1 | 1,191,052 |
| Both | 11.7 | 76.1 | 1,077,008 |

**The passes left the largest tools out.** `lsp_check`, `next_generate` and `next_coda` were
too much for some passes, and a boot leaves out [what does not
fit](../../lyren/build/native_darwin.md#a-pass-that-is-too-much). For `lsp_check` that were
all four runs of `thread`, both of `inputs`, `checks` and `frames`. A pass on single
functions now [goes on in the next
request](../../coda/graph/groups.md#a-pass-in-several-requests), so `frames` alone is left
out of it. `given` has room for the inputs of these tools, and knows the address of the checker's
memory in each function. An earlier try found that this
[brings nothing](optimizer.md#numbers-that-every-call-gives--2026-12-26). The passes that use
such a number were among those left out.

| Tool | Instructions | After | Bytes | After |
| --- | ---: | ---: | ---: | ---: |
| `next_generate`, a program with a map | 48.0 | 34.5 | 1,419,778 | 1,214,231 |
| `next_coda`, the same | 31.6 | 25.6 | 1,122,548 | 968,640 |
| `next_groups`, the same | 8.3 | 7.9 | 162,506 | 165,298 |

Their times get 1.19, 1.04 and 1.05 times shorter.

**One number was not known.** `lsp_check` and `lsp_settle` took memory of one of several
sizes, since requests about indices need more. A function that gets one of them knows
neither, and then each access asks for the end of the memory. Both take the largest size
now. On an earlier commit that made 1,055,191 bytes and 79.0 million instructions of
1,159,196 and 88.8. The passes gave up such numbers, too, once
[a function got too large](../../coda/graph/embed.md).

A size that stands behind a long chain of definitions gets lost as well. `inline` takes away
one of them in each run, and five more made 83.5 million of 75.4. So the offsets behind the
arena of the checker [count from one place](../../lyren/elaborate/index_trace.lyr).

**The checker asks less often.** The walks and the [verdicts](../../lyren/elaborate/README.md)
stay the same:

- A walk marked types in a table for 32,768 of them, and every 255 walks all of it was
  cleared. Now only the part that had types since the last time is.
- Most units have no type with a duty, no open numeral in a statement and no failure so far.
  One word tells each of these, where a walk over a type or a list of them did before.
- Each step asked for a verdict, the limit on steps and the stack. A verdict now also puts
  the count of steps past its limit, so one comparison does for two.
- The joins of effects return early where one side is empty or both are the same.

## Comparison

Both sets of tools read the 28,076 tree images that the suites and the files of this
repository gave, and those of the 524 files below [tests/cli](../../tests/cli), for the requests of `lsp_check`, `lsp_settle`, `next_groups`,
`next_coda`, `next_module` and `lsp_names`. No answer differs.

## A unit without the rest of the library

Most of a unit is the library. `map/few` has 0.7 KiB of its own and 29 KiB of four modules,
and the check of these alone took 95 percent of the time. The answers for them could stay in
a store, but a program names a small part of a module. So now
[the driver leaves out](../../lyren/build/commands.md#modules-and-files) what the unit does not
name, which it did before for units of more than 96 KiB. No store has to know when it is out
of date.

The driver before is that of `d5a8c8f06`. The filters are the same bytes in both sets.
101 runs of `lyr exec` in turn, 31 for the last two, median in milliseconds, and the
instructions of `lsp_check` in millions:

| Program | Before | After | | `lsp_check` | After |
| --- | ---: | ---: | ---: | ---: | ---: |
| [heaps/errands](../../tests/stdlib/heaps/errands.lyr) | 11.9 | 6.1 | 1.95 | 25.3 | 4.4 |
| map/few | 11.5 | 8.3 | 1.39 | 28.4 | 14.7 |
| map/many | 15.0 | 12.1 | 1.23 | | |
| hash_maps/groups | 18.2 | 14.8 | 1.23 | 42.1 | 27.3 |
| [text/patterns](../../tests/stdlib/text/patterns.lyr) | 14.3 | 14.1 | 1.02 | | |
| hello | 2.9 | 2.9 | 1.00 | | |
| encoding/json/numbers | 74.9 | 58.4 | 1.28 | 53.1 | 53.1 |
| heaps/walks | 169.6 | 162.4 | 1.04 | | |

The unit of `encoding/json/numbers` was long already. There only the driver is faster: it
takes 48.4 million instructions in place of 297.6. It looks for the words with
[a table of bytes](../../lyren/cli/named.lyr) now and reads each declaration once, where it
read the unit again for each round of names. For `map/few` the driver takes 11.9 million in
place of 7.2, and `lsp_check` alone saves 13.7. `lyr build` of three
programs takes 47.7 ms in place of 49.9, 22.1 in place of 22.1 and 20.6 in place of 23.1,
and writes the same executables.

**What a store could still save.** What is left of the library takes 2.1 of the 2.5 ms of
`lsp_check` for `map/few` and 4.1 of 4.6 for `hash_maps/groups`. A store of the state behind
the library would save less than that, since the state has to be read again, and each program
names other declarations.

`lyr check` gives the same answers for the 802 programs that this repository has in the full
dialect, but for [units/given](../../tests/cli/units/given.lyr), which the driver before
refused: it lost a name that an import changes. So does `lyr exec`, but for 20 programs that
stop at the limit on steps. They stop at a later place, since a unit with fewer definitions
takes fewer steps.

## One verdict for a run or a build · 2026-12-28

`lyr exec` and `lyr build` asked `lsp_settle` twice at the same time: request `W` for the
verdict and request `E` for the solution that the evaluator and the generators read. Both
make the same checks, and `E` writes only for a unit that passes them. So
[the driver](../../lyren/cli/next.lyr) now asks `E` alone and takes its answer for the
verdict. If there is none, `W` runs behind it and says what is wrong. Each change that
`lyr test --mutate` tries in a suite of the full dialect goes the same way.

An Apple M5 Max with macOS 27.2, the driver before is that of `64349513a`, and the filters
are the same bytes in both sets. Instructions of all filters that a command starts, in
millions as `/usr/bin/time -l` counts them, of which 12 start each process:

| Command | Runs of `lsp_settle` | After | Instructions | After | |
| --- | ---: | ---: | ---: | ---: | ---: |
| `lyr exec` of encoding/json/numbers | 2 | 1 | 578.2 | 511.7 | −11.5 % |
| `lyr exec` of map/few | 2 | 1 | 262.6 | 243.3 | −7.3 % |
| `lyr build` of [the flat physics engine](../../lyren/examples/realworld/physics/flat_native.lyr) | 2 | 1 | 1,003.9 | 942.9 | −6.1 % |
| `lyr test --mutate` of [coverage/full/changes](../../tests/coverage/full/changes.lyr) | 122 | 61 | | | |

The two runs were side by side, so this frees a processor and brings little on the clock.
The machine was busy, so there are no times. A unit that fails a check of `lsp_settle` pays
for it, since the second run now waits for the first one. `lyr check` of a unit without
`comptime` and the editor ask for the verdict alone, as before.

## Declarations without questions · 2026-12-28

When any place in a unit asks the prover a question, `prove_unit` read every declaration
body in the unit and called `read_value` over it, even when no node inside asked for a
proof. On units with no refinement types (`type_refined`), `know_inputs`, `know_refined`,
`refines_product`, `ask_refined` and `carrier_of` still checked every node and pattern;
without stepped refinements, `use_name` and `keep_fields` still walked `current_places`;
and `end_passing` walked argument trees in `forget_asked` even when `read_sized` had not
recorded a length step during the call.

[asking.lyr](../../lyren/elaborate/asking.lyr) now checks via `written_child` whether a
declaration holds any note from `want_proofs` or a lemma clause (`clause_claim`) unless a
refinement or step predicate itself holds one, and skips declarations with none. Selected
declarations still read every clause so shared step-buffer limits stay unchanged.
`tell_states` records `has_refined` in its existing type-table scan so refinement hooks
return early when absent; `use_name` and `keep_fields` return early when `stepped_made`
is zero; and `read_sized` counts new length notes (`sized_noted`) so `end_passing` skips
`forget_asked` when no loose binder gained a step during the call.

Instructions of `lsp_settle` in millions as x86-64 code, counted by callgrind of valgrind
3.19. `ed78486b5` stands alone and with these changes on top. All outputs match byte for
byte:

| Workload | Input, SHA-256 | Instructions | Change |
| --- | --- | ---: | ---: |
| [havlak](awfy/havlak.lyr) (joined, `E`) | `d70f64a69a79` | 4.50 → 1.82 | −59.4 % |
| [flat physics engine](../../lyren/examples/realworld/physics/flat_native.lyr) (joined, `E`) | `21b9765cef11` | 26.54 → 13.63 | −48.6 % |
| [encoding/json/numbers](../../tests/stdlib/encoding/json/numbers.lyr) (joined, `E`) | `68aba4027e74` | 31.95 → 25.95 | −18.8 % |
| [heaps/walks](../../tests/stdlib/heaps/walks.lyr) (joined, `E`) | `e4fd0e5875a3` | 2.51 → 2.07 | −17.4 % |
| [budget_between_questions](../../tests/soundness/numbers/budget_between_questions.lyr) (`C`) | `47a220797b88` | 12.16 → 12.33 | +1.4 % |

The last row is a stepped-refinement stress case where every declaration asks proofs, so
the `has_wanted` scan adds 1.4 %. Both builds gave identical output bytes and exit status
across all 12,574 tracked `.lyr` files that parse for requests `E`, `C`, `W` and `P`
(50,296 paired runs, 0 differences).

## Fast paths in `lsp_check` · 2026-12-28

Several hot helpers in `lsp_check` repeated work for common scalar, unborrowed or
unchanged cases:

- [loan_types.lyr](../../lyren/elaborate/loan_types.lyr) did not cache `free_record`
  answers for `shows_none` (`inside = most_word`), and checked `has_room` before cache
  hits and non-recursive leaves. Recording `unsure_free` when a type parameter (`kind 42`)
  is met under `most_word` keeps parameterized records uncached while caching closed ones;
  `has_room` now runs only before recursive walks.
- [ownership.lyr](../../lyren/elaborate/ownership.lyr) ran `lend_argument` projection and
  field lookup even when the callee's parameter was not `ref` or `mut`, allocating
  temporary instantiated record fields in `selects_loan` and discarding them. Checking
  `domain - 8 < 2` first skips that work, and `end_argument` and `end_value` skip
  `loan_free` when no loans were added since `base`.
- [regions.lyr](../../lyren/elaborate/regions.lyr),
  [copies.lyr](../../lyren/elaborate/copies.lyr), and
  [stores.lyr](../../lyren/elaborate/stores.lyr) add scalar and leaf fast paths to
  `used_place_type` (`plain_for_use`), `bring_type`, `copies_as_read`, and
  `keeps_functions`.
- [flow.lyr](../../lyren/elaborate/flow.lyr) specializes `copy_states` when
  `cancel_reading` is zero, [unify.lyr](../../lyren/elaborate/unify.lyr) and
  [alike.lyr](../../lyren/elaborate/alike.lyr) fast-path `first = second` and guard
  `forget_notes` / `start_comparison` on nonzero reason words, and
  [scope.lyr](../../lyren/elaborate/scope.lyr),
  [words.lyr](../../lyren/elaborate/words.lyr),
  [marks.lyr](../../lyren/elaborate/marks.lyr), and
  [records.lyr](../../lyren/elaborate/records.lyr) remove duplicate name lookups.

Instructions of `lsp_check` in millions as x86-64 code, counted by callgrind of valgrind
3.19 on `57c644abb4` alone and with these changes on top. Inputs are full joined tree
images captured from `lyr check --dialect full`:

| Workload | Input, SHA-256 | Instructions | Change |
| --- | --- | ---: | ---: |
| [flat physics engine](../../lyren/examples/realworld/physics/flat_native.lyr) (`C`) | `09ea643d236f` | 97.43 → 90.93 | −6.7 % |
| [encoding/json/numbers](../../tests/stdlib/encoding/json/numbers.lyr) (`C`) | `5196e8c166af` | 138.08 → 128.43 | −7.0 % |
| [hash_maps/groups](../../tests/stdlib/hash_maps/groups.lyr) (`C`) | `3428cfda1a87` | 36.33 → 34.16 | −6.0 % |
| [map/few](../../tests/stdlib/map/few.lyr) (`C`) | `dc511f36ba0f` | 17.89 → 16.85 | −5.8 % |
| [havlak](awfy/havlak.lyr) (`C`) | `66f36a8f73d1` | 59.23 → 29.02 | −51.0 % |
| [heaps/walks](../../tests/stdlib/heaps/walks.lyr) (`C`) | `bd6bff0a377a` | 11.35 → 10.69 | −5.8 % |
| [hello](../../tests/cli/hello.lyr) (`C`) | `084c8aa8fa04` | 0.171 → 0.166 | −2.9 % |

On `havlak`, skipping unnecessary `used_place_type` recursion keeps the first pass inside
the native stack reserve so `elaborate_nested` does not re-check the unit a second time.
The x86-64 `lsp_check` binary grows from 1,234.1 KiB to 1,239.0 KiB (limit 1,280 KiB).
Downstream `lsp_settle` (`C`, `W`, `P`, `E`) and `next_coda` (`P`) outputs match byte for
byte on all workloads (`havlak` `E` stays 1,844 bytes with one-pass type offsets, and its
`C`, `W`, `P`, and `next_coda` outputs match byte for byte). Across all 12,797 tracked
`.lyr` files that parse, `M` headers and downstream `lsp_settle` `C`, `W`, and `P` outputs
matched across all 38,391 paired runs with 0 differences.

## Fast paths in `next_coda` · 2026-12-28

Hot walks in `next_coda` (`lyren/coda/`) repeated type queries, argument scans, and
declaration checks on unchanged leaf types and declarations:

- [ref_plan.lyr](../../lyren/coda/ref_plan.lyr), [types.lyr](../../lyren/coda/types.lyr),
  and [refs.lyr](../../lyren/coda/refs.lyr) skip `coda_subst_resolved` when substitution
  is inactive, skip `coda_type_too_large` and `p2_scan_type` on non-composite leaf kinds
  (`p2_leaf_kind`), bind `fields_of` once in `p2_scan_nominal` and `p2_in_frame`, and
  compute `p2_plain_input` from one `type_kind` load.
- [instances.lyr](../../lyren/coda/instances.lyr),
  [program.lyr](../../lyren/coda/program.lyr), and
  [inst_match.lyr](../../lyren/coda/inst_match.lyr) cache `inst_decl_is_poly` (together
  with its required traversal depth `coda_closed_depth` in bits 5–7, falling back when
  logical depth or stack reserve is near the limit) and `inst_decl_takes_fail_arrow` per
  declaration in the existing `inst_decl_q_pos` table, and skip
  `inst_decl_takes_fail_cached` when `poly` is true.
- [subst.lyr](../../lyren/coda/subst.lyr), [drops.lyr](../../lyren/coda/drops.lyr), and
  [frames.lyr](../../lyren/coda/frames.lyr) fast-path non-recursive leaf kinds before
  `descend_by` in `coda_type_has_open`, `dr_type_has`, and `fr_owned_stats` (preserving
  depth-limit, `slack () < walk_reserve`, and `elaborate_failed` behaviour), fast-path
  `coda_type_too_large`, inline `braced` in `coda_explicit_from`, and eliminate duplicate
  `coda_explicit_from` and `fields_of` calls.
- [frame_scan.lyr](../../lyren/coda/frame_scan.lyr),
  [frame_calls.lyr](../../lyren/coda/frame_calls.lyr),
  [providers.lyr](../../lyren/coda/providers.lyr), and
  [constants.lyr](../../lyren/coda/constants.lyr) guard partial-call bump checks when
  `fr_mod_bump_off` is already set, stop `fr_find_scopes` once `fr_has_scopes` is set,
  and skip `coda_node_type` on zero-argument calls in `fr_call_places`.

Instructions of `next_coda` in millions as x86-64 code, counted by callgrind of valgrind
3.19 on `928b5565e8` alone and with these changes on top. All outputs and exit codes match
byte for byte:

| Workload | Mode / rc | Input, SHA-256 | Instructions | Change |
| --- | --- | --- | ---: | ---: |
| [flat physics engine](../../lyren/examples/realworld/physics/flat_native.lyr) | `P` / 0 | `9b6a19dc6f95` | 60.89 → 53.64 | −11.9 % |
| [physics/flat](../../lyren/examples/realworld/physics/flat.lyr) | lib / 0 | `47b2d97ac198` | 1.69 → 1.59 | −6.1 % |
| [awfy/mandelbrot](awfy/mandelbrot.lyr) | lib / 0 | `995b13e538a5` | 0.91 → 0.82 | −9.6 % |
| [rules/memory/filled_on_both](../../tests/elaboration/rules/memory/filled_on_both.lyr) | `P` / 0 | `18355b1d3000` | 0.457 → 0.450 | −1.6 % |
| [encoding/json/numbers](../../tests/stdlib/encoding/json/numbers.lyr) | `P` / 1 | `bab839755f18` | 12.81 → 11.30 | −11.8 % |
| [hash_maps/groups](../../tests/stdlib/hash_maps/groups.lyr) | `P` / 1 | `a52d120c72b4` | 12.83 → 12.35 | −3.8 % |
| [map/few](../../tests/stdlib/map/few.lyr) | `P` / 1 | `71182f972249` | 23.19 → 23.03 | −0.7 % |
| [hello](../../tests/cli/hello.lyr) | `P` / 1 | `6eeb81094f8b` | 0.047 → 0.047 | −1.4 % |

The x86-64 `next_coda` binary grows from 983.3 KiB to 995.0 KiB (limit 1,184 KiB). Across
all 12,852 tracked `.lyr` files that parse and check, both builds matched byte for byte in
exit status and output across all 25,704 paired runs (`P` and library modes: 2,064 `P`
passes, 2,294 library passes, 0 differences).

## Fast paths in `next_groups` and spelling lookups · 2026-12-28

Hot name-resolution and walk helpers in `next_groups` repeated spelling and scope lookups
multiple times per name and scanned the tree twice for stage marks:

- [spellings.lyr](../../lyren/elaborate/spellings.lyr) and
  [scope.lyr](../../lyren/elaborate/scope.lyr) move the cache-miss paths of `spelling`,
  `find_declaration`, and `prelude_head` into separate helpers (`spelling_miss`,
  `find_declaration_miss`) and pass the node index into `row_in_bucket` without loading
  row 0 on new entries.
- [references.lyr](../../lyren/elaborate/references.lyr) and
  [phases.lyr](../../lyren/elaborate/phases.lyr) resolve locals and unlinked declarations
  from one spelling read in `referent_name`, guard `member_named` on `pass_calls`, reuse
  `refer`'s `found` result in `member_found`, dispatch `labels_field` vs `laid_type` once
  per application, defer `held_call` / `alone` until `stages_read` or `pass_calls` needs
  it, and fuse `has_code` and `has_stage` into one node scan (`scan_stages`, calling
  `stage_mark` on group nodes).
- [needed.lyr](../../lyren/elaborate/needed.lyr) returns early from `note_use` and
  `note_type` when `needed_rows` is zero or outside `pass_references`;
  [stable.lyr](../../lyren/elaborate/stable.lyr) guards `lose_name` and `place_within` on
  `place_count_at = 0` (and `place_reading_at` in `lose_name`); and
  [groups.lyr](../../lyren/elaborate/groups.lyr) checks `braced b given` before
  `word_code` in `detach_region`.

Instructions of `next_groups` in millions as x86-64 code, counted by callgrind of valgrind
3.19 on `ff08a2a66c` alone and with these changes on top. All outputs and exit codes match
byte for byte:

| Workload | Mode | Input, SHA-256 | Instructions | Change |
| --- | --- | --- | ---: | ---: |
| [flat physics engine](../../lyren/examples/realworld/physics/flat_native.lyr) | `W` | `0e50a7ba8740` | 21.32 → 14.96 | −29.8 % |
| [encoding/json/numbers](../../tests/stdlib/encoding/json/numbers.lyr) | `W` | `5afe80bef235` | 17.74 → 12.60 | −29.0 % |
| [hash_maps/groups](../../tests/stdlib/hash_maps/groups.lyr) | `W` | `f90cb796978f` | 7.42 → 5.21 | −29.9 % |
| [havlak](awfy/havlak.lyr) | `W` | `aff99f1671ca` | 6.87 → 4.85 | −29.4 % |
| [map/few](../../tests/stdlib/map/few.lyr) | `W` | `b13541a17139` | 3.52 → 2.47 | −29.9 % |
| [heaps/walks](../../tests/stdlib/heaps/walks.lyr) | `W` | `fc28df7900ef` | 2.76 → 1.92 | −30.7 % |
| [hello](../../tests/cli/hello.lyr) (tiny control) | `W` | `ca150e07e7c4` | 0.208 → 0.198 | −5.0 % |
| [flat physics engine](../../lyren/examples/realworld/physics/flat_native.lyr) | `I` | `9bbefc8c6d41` | 16.74 → 13.13 | −21.6 % |
| [encoding/json/numbers](../../tests/stdlib/encoding/json/numbers.lyr) | `I` | `abc7a4af21cf` | 14.02 → 11.41 | −18.7 % |
| [hash_maps/groups](../../tests/stdlib/hash_maps/groups.lyr) | `I` | `da4aa5bd8ccf` | 9.07 → 7.93 | −12.5 % |
| [havlak](awfy/havlak.lyr) | `I` | `efd2cef96cae` | 4.96 → 3.96 | −20.1 % |
| [map/few](../../tests/stdlib/map/few.lyr) | `I` | `8d1d44d41bdf` | 4.93 → 4.39 | −10.9 % |
| [heaps/walks](../../tests/stdlib/heaps/walks.lyr) | `I` | `dc076de7358b` | 3.28 → 2.85 | −12.9 % |
| [hello](../../tests/cli/hello.lyr) (tiny control) | `I` | `8bad5ebffe4b` | 0.253 → 0.247 | −2.6 % |

On the shared `lsp_check` (`C`) workloads, instructions are unchanged to slightly lower
(−0.00 % to −0.03 % on the six real workloads, +0.03 % on `hello`, all outputs exact). The
x86-64 `next_groups` binary grows from 163.5 KiB to 166.7 KiB (limit 192 KiB), `lsp_names`
is 144.9 KiB (limit 192 KiB), and `lsp_check` grows by 80 bytes from 1,238.6 KiB to
1,238.7 KiB (limit 1,280 KiB). Across all 13,073 tracked `.lyr` files that parse, both
builds matched byte for byte in exit status and output across all 78,438 paired runs
(`next_groups` `G`, `W`, `I`, `P` with 7,970 `W` passes, and `lsp_check` `C`, `W`: 0
differences).

## Fast paths in `lsp_parse` and syntax arena writes · 2026-12-28

Parsing a full-dialect source unit in `lsp_parse` repeated full-tree scans for seven
desugaring passes, read source bytes one at a time, scanned pure-ASCII units again for
combining marks, and wrote token and node headers byte by byte.

- [extractors.lyr](../../lyren/elaborate/extractors.lyr) adds a single conservative
  prescan (`scan_forms`) before the seven passes of `write_forms` (`open_templates`,
  `expand_spreads`, `open_derivations`, `write_chains`, `open_extractors`,
  `open_quotes`, `open_lazies`) returning a 7-bit presence mask so absent passes skip
  their arena walks.
- [quotes.lyr](../../lyren/elaborate/quotes.lyr),
  [derivations.lyr](../../lyren/elaborate/derivations.lyr),
  [lazies.lyr](../../lyren/elaborate/lazies.lyr),
  [stages.lyr](../../lyren/elaborate/stages.lyr), and
  [templates.lyr](../../lyren/elaborate/templates.lyr) switch keyword checks to
  `spelling_name` + fixed-length `text_is` (preserving `name_dictionary` and
  `name_declares` metadata), dispatch on `node_kind` before spelling checks, and simplify
  `spells_lazy` to scan `tree_apply` nodes directly.
- [leaves.lyr](../../lyren/elaborate/leaves.lyr) dispatches `write_fact` on `node_kind`
  before reading spans and guards `find_prelude` on `length - 2 < 12` (all real prelude
  words have length 2..13). [link.lyr](../../lyren/elaborate/link.lyr) skips empty child
  lists in `link_one`. When a module has no imports, `imported_as` returns zero before
  hashing the name.
- [parse_requests.lyr](../../lyren/elaborate/parse_requests.lyr) batches source reads four
  bytes at a time via `put4` while tracking whether any non-ASCII byte appeared, skipping
  `number_names` on pure-ASCII units. [parse.lyr](../../lyren/elaborate/parse.lyr) unrolls
  `write_arena_bytes` to 16 bytes per iteration.
- [groups.lyr](../../lyren/syntax/groups.lyr),
  [tokens.lyr](../../lyren/syntax/tokens.lyr),
  [blocks.lyr](../../lyren/syntax/blocks.lyr), and
  [scopes.lyr](../../lyren/syntax/scopes.lyr) pack the 4-byte node header in `write_node`
  into one `store_word`, write token margin directly in `add_token_margin`, and split
  `block_handler_step` out of `block_handler`.

Callgrind 3.19 counted x86-64 instructions on `d7ea5da602` and with this change.
Each filter read the same saved `I` request, with the request byte included in the
SHA-256 prefix. Each ran once in turn. All seven returned the same `LTI4` bytes and
exit status. The counts in millions describe the filter alone.

| Workload | Mode | Input, SHA-256 | Instructions | Change |
| --- | --- | --- | ---: | ---: |
| [flat physics engine](../../lyren/examples/realworld/physics/flat_native.lyr) | `I` | `8aea96a2a7a4` | 75.78 → 60.40 | −20.3 % |
| [encoding/json/numbers](../../tests/stdlib/encoding/json/numbers.lyr) | `I` | `aacf1b6204f2` | 61.53 → 51.12 | −16.9 % |
| [hash_maps/groups](../../tests/stdlib/hash_maps/groups.lyr) | `I` | `d3e7c9847c73` | 22.26 → 17.81 | −20.0 % |
| [havlak](awfy/havlak.lyr) | `I` | `458b1f233ad2` | 20.34 → 16.18 | −20.4 % |
| [map/few](../../tests/stdlib/map/few.lyr) | `I` | `dab90f49006d` | 10.58 → 8.26 | −21.9 % |
| [heaps/walks](../../tests/stdlib/heaps/walks.lyr) | `I` | `074b1c12fc4b` | 8.76 → 7.03 | −19.7 % |
| [hello](../../tests/cli/hello.lyr) (tiny control) | `I` | `550de5265418` | 0.219 → 0.175 | −20.0 % |

The x86-64 `lsp_parse` binary grows from 542,905 to 547,256 bytes (534.4 KiB of
560 KiB). `lsp_syntax` stays at 321,221 bytes (313.7 KiB of 320 KiB) and `fmt_next`
shrinks by 128 bytes to 259,144 (253.1 KiB of 272 KiB).

The two builds gave the same exit status, standard output and standard error for each
of 13,355 tracked `.lyr` files in both modes. Of the 26,710 pairs, 13,352 produced an
`LTI4` image in `I` and 11,650 succeeded in `E`. Another 100 controls matched at the
source limit, at combining marks and partial words, on rereading with `R` and on
shadowed keywords and aliased imports.

## Places that are literals in lyren/coda · 2027-01-01

The four filters that [lower to Coda](../../lyren/coda/README.md) keep their tables one
behind the other, and each place was a sum with the one before. C0 makes a function of such
a sum. [`inline`](../../coda/graph/README.md#passes-on-calls) takes in the first ones, and
[`answers`](../../coda/graph/answers.md) knows the numbers, but below a recursion the calls
still charge for their frames, so they stay. The last places were 175 calls away, for every
word read there. In `lsp_check`, `lsp_parse` and `optimize` it is at most 17. Now 13 places are
[literals](../../lyren/coda/state.lyr), and none is more than 31 away.

A Linux VM with four x86-64 processors, `c260aa3a` without and with the literals. Millions
of instructions of all runs in one `lyr build` with an empty `.work/next`, as callgrind of
valgrind 3.22 counts them. The programs come out the same, byte for byte:

| Program | `next_coda` | `coda_lower` | `coda_close` | `coda_finish` | All filters |
| --- | ---: | ---: | ---: | ---: | ---: |
| [encoding/json/numbers](../../tests/stdlib/encoding/json/numbers.lyr) | 178.8 → 172.6 | 546.9 → 302.6 | 103.7 → 69.2 | 22.1 → 10.7 | 1,886 → 1,590 |
| [map/few](../../tests/stdlib/map/few.lyr) | 70.6 → 69.3 | 271.1 → 172.4 | 48.1 → 36.0 | 6.2 → 2.8 | 939 → 824 |
| [havlak](awfy/havlak.lyr) | 77.1 → 74.9 | 204.1 → 131.7 | 44.9 → 34.7 | 7.3 → 3.7 | 1,067 → 979 |
| [channel/owner](../../tests/stdlib/channel/owner.lyr) | 32.0 → 29.9 | 73.2 → 52.1 | 126.0 → 38.3 | 11.3 → 4.9 | 972 → 855 |
| [hello](../../tests/cli/hello.lyr) | 18.4 → 18.4 | 36.9 → 36.4 | 18.3 → 18.2 | 1.3 → 0.6 | 103 → 101 |

The same command, median of 21 runs in milliseconds: 208.8 → 171.5, 89.4 → 77.6,
109.0 → 99.6, 98.9 → 89.5 and 13.9 → 13.3. The filters have 443,522 bytes in place of
463,538, 1,060,490 of 1,140,828, 665,873 of 823,262 and 663,358 of 799,276.

What is left in front of `optimize`, which takes 42 to 70 percent of a build of these
programs but `hello`:

- **A second round.** A program with frames and a recursion without a known bound went
  through the first three filters [twice](../../lyren/coda/recursion.md), which took 12 to
  17 percent of the first three programs. Most of them are
  [guessed](#a-guess-in-place-of-a-second-round--2027-01-01) now.
- **Blank tables.** Each of the three filters looked for words in about 9 MB of
  [arenas](../../lyren/elaborate/arena_runs.lyr), which was nearly all that they did for
  `hello`. Now they [stop behind the last row](#the-used-part-of-a-table--2027-01-01).

## A guess in place of a second round · 2027-01-01

Only `coda_close` finds that a program needs a
[checked recursion](../../lyren/coda/recursion.md#guessing-it), so all work in front of it
was done twice. Now `next_coda` guesses it from the tree, and `coda_lower` confirms it.

The same machine, `7b964bb2` without and with the guess, `lyr build` with an empty
`.work/next`, median of 21 runs in milliseconds:

| Program | Requests | Before | After |
| --- | ---: | ---: | ---: |
| [encoding/json/numbers](../../tests/stdlib/encoding/json/numbers.lyr) | 2 → 1 | 173.8 | 151.1 |
| [map/few](../../tests/stdlib/map/few.lyr) | 2 → 1 | 69.1 | 57.6 |
| [havlak](awfy/havlak.lyr) | 2 → 1 | 97.8 | 87.4 |
| [channel/owner](../../tests/stdlib/channel/owner.lyr) | 1 → 1 | 85.1 | 85.0 |
| [hello](../../tests/cli/hello.lyr) | 1 → 1 | 12.8 | 12.6 |
| [queens](awfy/queens.lyr), a wrong guess | 1 → 2 | 17.1 | 21.7 |

Of 3,160 sources with a `main`, 1,509 reach `next_coda`. 152 of these took two requests
before. Now 114 of them take one, 37 still take two and one takes three. Ten that took one
take two. Each source gave the same program, message and status as before.

## The used part of a table · 2027-01-01

The filters hand their tables on as [runs of words](../../lyren/elaborate/arena_runs.lyr).
To find them, each of the three in front of `coda_finish` read its four arenas to the end,
9.1 MB with room for the largest unit, and `coda_lower` did so twice for a program whose
closures may need another round. The first read of a page also asks the kernel for it:
`next_coda` had 2,246 page faults for `hello`, and now has 605. The trees, the types and
the module go in [parts](../../lyren/coda/state.lyr) now that end behind their last row.

The same machine, `488b12c4` without and with the parts, `lyr build` with an empty
`.work/next`, median of 21 runs in milliseconds:

| Program | Before | After |
| --- | ---: | ---: |
| [encoding/json/numbers](../../tests/stdlib/encoding/json/numbers.lyr) | 152.0 | 148.6 |
| [map/few](../../tests/stdlib/map/few.lyr) | 55.7 | 52.1 |
| [havlak](awfy/havlak.lyr) | 89.8 | 86.0 |
| [channel/owner](../../tests/stdlib/channel/owner.lyr) | 86.2 | 82.3 |
| [hello](../../tests/cli/hello.lyr) | 11.9 | 8.1 |

All filters that lower `hello` ran 68.9 million instructions before and run 19.0 now.

What a filter writes behind the last row is lost without a message. So 10,743 sources, of
which 5,319 become a program through Coda, met filters that also looked there and trapped if
they found a word. The first try found the bytes for
[moved captures](../../lyren/elaborate/tree.lyr), which had no part yet. With them, each
source gave the same program and status as before. Suite 93 keeps
[this look](../../tests/compiler/coda/next/state_gaps.lyr) for a few programs.

The tables of the functions, 1.4 MB, still go as a whole.
