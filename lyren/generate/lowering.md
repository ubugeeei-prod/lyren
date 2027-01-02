# Lowering

How the [generator](README.md) lowers checked Lyren units to S0 for the
[runtime](runtime.md).

Every generated function takes the machine `m` and returns a triple `(status, word1,
word2)`. Status `1` signals failure with all callee-held resources already unwound; any
other status is success.

## Evaluation, unwinding, and handlers

- **Constructors & sums.** Fields evaluate once left-to-right before requesting one slot
  from the active provider. A slot has 2 payload words; wider fields spill into an
  [array](arrays.md) block referenced by a payload word. Payloadless constructors
  request no slot (immediate tag, valid under `no_alloc`, per chapter 25).
  Non-recursive, non-owning sums copy inline as rows of words ([sums.md](sums.md)).
- **Unwinding & ownership.** Owned fields, owned locals, and installed providers push
  unwind entries. Fallible steps nest the continuation in the success arm; the failure
  arm unwinds live entries newest-first (dropping handles, restoring providers) and
  returns `(1, 0, 0)`. Moving an owned local clears its entry (second use rejected);
  scope exit drops remaining locals; discarded owners drop immediately.
- **Handlers & scopes.** `alloc p` evaluates `p` once into a copyable provider number
  (reaches what `p` reaches; installs nothing); `attempt` holds nothing. Both fit in
  products and closures (`value_region`). `with h (e)` evaluates `h` under the outer
  provider, installs `p` for `e` in place (no thunk), and restores on every exit; `let _
  := with h;` scopes over the remaining sequence; `alloc.in p e` lowers identically.
  Non-handlers reject for `type`.
- **Failure handlers (`attempt`).** Runs the protected expression in its own group;
  inner failures unwind only inner acquisitions and yield a [result](results.md)
  (discarded results drop owned values only on success). When outer locals move between
  fallible steps, the failure's unused value word carries the live outer-entry count so
  the caller drops only unmoved entries
  ([count_attempt.lyr](../../tests/compiler/program/count_attempt.lyr)). If match arms
  or nested attempts conditionally move outer owners, the outermost attempt re-lowers
  with a tracking cell (`1` -> `0`) guarding each outer drop.
- **Calls & pipelines.** Arguments evaluate once left-to-right onto the unwind stack
  (owned live, copyable dead), then transfer ownership to the callee (which drops
  remaining owned inputs right-to-left on exit). Declared providers pass their number.
  Pipeline inputs run before other arguments and wait below them on the unwind stack.
  They also run before a local name gives away a function that owns something
  ([piped_owner.lyr](../../tests/compiler/program/piped_owner.lyr));
  untyped pipeline numerals (`3 |> pick (u8 1)`) take the type established by earlier
  arguments; `4 |> pick 1?` unwraps the function for `4`.
- **Logical demand (`&&`, `||`).** Matches the left operand; the deciding arm returns
  `(0, 0, 0)` or `(0, 1, 0)` while the right operand runs in its own group (omitted if
  infallible; `never` right side takes left's type; may pause; cannot move outer owners;
  counts under `no_heap`/`no_alloc`; calls are non-tail).

## Representation of values

- **Unit, bools, chars.** `()` takes 0 parameters and operand `0` (mismatch with a word
  is a type error). Bools are `0`/`1` (`a > b` -> `b < a`; `a <= b` negates `b < a`;
  `!a` -> `1 - a`). `char` is a 1-word Unicode scalar (`say_char` in
  [runtime_texts.lyr](runtime_texts.lyr)).
- **Options.** `option <word>` uses 2 words `(tag, payload)` with no slot (chapter 25):
  group returns put tag in status (`0`=`none`, `2`=`some`) and payload in word 1. Wider
  copyable options pack `(tag, words...)` like tuples (status `0`, zeroed payload for
  `none`; untyped `none` defaults to `option u32`, reporting unsupported on mismatch).
- **Multi-word values & aliases.** Groups return `(0, w1, w2)` (failure `(1, 0, 0)`);
  word `i + 1` (`i >= 1`) passes via `v1 + keep m i v_k` (returns 0, constant C0
  nesting) and reads via `kept m i` immediately after the failure check (tail calls pass
  triples untouched; waiting tasks/`main` store `w2` in kept word 0).
  [aliases.lyr](aliases.lyr) tracks non-contiguous word operands without copying.
- **Tuples, records, newtypes, unit values.** Tuples `(e, f)` and records pack field
  words in declaration order with zero allocation; patterns bind words directly; omitted
  record fields run initializers in declaration order seeing prior fields; moving a
  field drops sibling fields or uses [field records](owners.md#fields-that-move). `new
  u16` is transparent at runtime (`port 80` = `80`). Type/function aliases add nothing;
  pure unit values (`let limit : u32 := next 5`) inline at each use (doubling chains hit
  limit 7 at depth 6).

## Numbers, operations, and text

- **Integers (1–128 bits & exact).** `u8`/`u16`/`i8`/`i16`/`i32` occupy 1 word (signed
  values sign-extended: `-3` = `4294967293`), wrapping via `% 256` or `(x + 128) % 256 -
  128`; signed `<` shifts both operands by `+ 2147483648`. `u64`/`i64` use 2 words `(lo,
  hi)` with `wide_sum`/`wide_difference`/`wide_product`/`wide_below`/`signed_below`
  (lifted by Coda to [64-bit instructions](../../coda/lift/README.md#words-of-64-bits));
  `box` holds `<= 2` words (`box u128` unsupported). `u128`/`i128` use 4 words with
  per-type emitted helpers (`sum_u128`, `row_4`, `below_4`, `divide_words`). See
  [exact.md](exact.md) for other widths, `nat`, and `int`.
- **Floats.** IEEE 754 bits, low word first. Numerals round once
  (nearest, ties to even) via [interpret/literals.lyr](../interpret/literals.lyr) (`f32
  0.1` = `1036831949`; 2,000 digits fit, 4,000 hit limit 4). `f32_order`/`f64_order`
  return `0` (`<`), `1` (`=`), `2` (`>`), `3` (`NaN`); `f64_at_most` preserves NaN
  semantics; `bits.*` is a no-op except on numerals. A numeral as a pattern compares the
  words of the bits in a [decision](decisions.lyr), where only the
  [sign of a zero](floats.lyr) needs care, see `word_form`. Software ops in B0 (lifted to
  [single instructions in Coda](../../coda/lift/README.md#floating-numbers)) use
  offset-4096 exponents and sticky rounding (8-bit `f32` / 11-bit `f64` division steps):
  order ~1,060 / 3,040 B0 insns, add/sub ~5,900 / 11,500, mul ~6,700 / 17,600 (vs `u64`
  `wide_product` 2,000), div ~6,900 / 34,500; code size overhead +1,050 (`f64` add/mul),
  +1,310 (div), +740 (print).
- **Numerals & conversions.** Signs apply before range checks (`i8 (-128)` ok; `i8 128`,
  `u8 256`, `u8 (-1)` type errors). Checked against expected types or checker `E`
  answers (unanswered numerals default to `u32`, turning subsequent width
  mismatches/negatives into unsupported). Conversions rely on checker `E`
  [evidence](../elaborate/conversions.lyr): widening sign/zero-extends; checked
  narrowing emits `noted_failure m 773`. For `T.trunc`, `T.floor`, `T.ceil` and
  `T.nearest`, [floats.lyr](floats.lyr) folds typed literals. For dynamic inputs of all
  four strict formats the [runtime](runtime_fused.lyr) rounds before testing
  the integer range. A `float 16` widens exactly to `f32` or `f64`, as does an
  `f32` to `f64`. Narrowing with `f32.round` or `f64.round` keeps the rounding
  and sticky bits even from a `float 128`. Arithmetic on the two additional
  formats covers half subtraction and quadruple division for the
  [conversion cases](../.x/tests/types/arithmetic/float_conversions.lyr).
  The checker marks the member when the conversion
  can fail. A proved conversion stays pure even in a function used by another
  [guard](../.x/tests/types/arithmetic/rounding_guards.lyr).
- **Bits, equality, overflow, division.** `~a` -> `4294967295 - a` (`255 - a` for `u8`),
  literal shifts -> `*`/`/` powers of 2, low masks -> `%`; general `&` uses `word_and`
  (16 2-bit digits via `177 % (a * b + 1) % 4`; [single instruction on
  Linux](limits.md)); `|` = `a + b - (a & b)`; `^` = `a + b - 2*(a & b)`. Unproved
  variable shifts check width (`invalid_shift`, `mark_places` in
  [conversions.lyr](conversions.lyr)); signed right shifts sign-extend. `decide_bool (a
  = b)` compares integer/bool words; [guards.md](guards.md) handles propositions.
  `checked`/`overflowing`/`saturating` arithmetic tests bounds without division by zero
  (`wide_sum_side` in [runtime_integers.lyr](runtime_integers.lyr), `row_8` for 128-bit
  mul; pipelines run input first). `div`/`mod`/`quot`/`rem` reject literal `0`, check
  unproved divisors with `zero_failed m` (machine word 52; [chapter
  16](../.x/spec/16-division.md#failure-and-evidence)), and call
  `signed_*`/`wide_*`/`quad_divided` ([runtime_quotients.lyr](runtime_quotients.lyr)).
- **Text, octets, interpolation, `debug`.** `string` is an owned handle (literals
  numbered from `65,536`, loaded once via `load_texts_N` in `<= 8,192`-byte chunks;
  decoded by [fragments.lyr](../syntax/fragments.lyr); built strings [freed on
  drop](runtime.md#room-of-texts)). `bytes` is `(addr, len)`
  ([slices](arrays.md#slices)); `say_bytes` escapes non-printable ASCII as `\xHH`. `str`
  is `(addr, len)` (zero-copy `str.slice`;
  `text_moved`/`text_span`/`text_byte`/`text_part`/`text_checked`;
  `part_same`/`part_order` compare 4 bytes at a time). Interpolated strings evaluate
  holes left-to-right, then build via `text_open`/`text_put`/`put_*`/`text_closed` (using
  `text_extend` on last-use leading string holes to avoid quadratic copies). A
  `rational` and [`fixed k`](../elaborate/characters.md#what-a-hole-shows) arrive as the
  digits that [request `K`](../interpret/stages.md#what-a-text-shows) wrote;
  `str`-expected contexts lend plain literals (and matching arms). `debug e` prints and
  returns `e` ([shown_sums.lyr](shown_sums.lyr), [nested.lyr](nested.lyr);
  functions/cells unsupported; pass as `| x -> debug x`).

## Functions, generics, closures, and control

- **Typing & drafts.** Functions type lazily on first call, writing a
  [draft](drafts.lyr) reused if dependencies remain unchanged. Written result types
  check bodies (including match arms).
- **Generic instances.** Generic functions (and unannotated-input clauses) monomorphize
  per concrete argument types (`lr1_same`, `lr2_same`), skipping unit parameters and
  reading tuples/loans part-by-part (`gives_letter_loan`; untyped `u32`/`string`
  inference mismatches degrade to `unsupported expression`). Nested instantiation depth
  > 12 (e.g. `grow (some x) (n - 1)`) reports `unsupported recursion`.
- **Function values & closures.** Represented inline with zero allocation by their
  captured words (at most 8 values / 40 words): `inc` = 0 words, `(| x -> x + k)` = `k`,
  `add 4` = `4`. Captures copy plain locals, keep place records for mutated/`mut` locals
  ([lending.lyr](lending.lyr)), borrow written arrays, copy literal-indexed array/slice
  elements ([copied_parts.lyr](copied_parts.lyr)), borrow outer owners—or take them by
  re-lowering if moved ([taken.lyr](taken.lyr), [owners.md](owners.md#function-values);
  providers/handlers/escaping temporaries unsupported; see [counts.md](counts.md) for
  tasks). Higher-order functions monomorphize per function value; partial apps wait
  until saturated; extra args apply to the result.
  [Capture discovery](copied_parts.lyr) skips the declaration walk when
  the local range is empty and no earlier pass recorded a path by spelling.
  The [placement replay](../../tests/compiler/placement/programs.lyr)
  exercises 512 such clauses in one function.
- **Arrows & multi-function results.** Function values type immediately against expected
  arrows (open generics defer until the last argument or binding use; unresolved stays
  `unsupported instance`; higher-order parameters like `run (| h -> h 1) next` wait for
  call sites via [instances.lyr](instances.lyr),
  [parameters.lyr](../.x/tests/effects/rows/parameters.lyr)). Match arms returning
  different functions use [tagged stored
  places](stored.md#arms-that-give-different-functions); recursive function-returning
  functions iterate passes until arms agree.
- **Futures, tasks, joins.** `future e` lowers like a nullary closure; `.await` runs it
  under the await-site provider (tail call unless pausing; unused futures drop
  captures). `spawn f` in `with scope (e)` runs statically in spawn order or uses a
  [queue](turns.md#tasks-that-pause) for pauses/conditional awaits/owning results
  (`spawn` outside a scope = `unsupported handler`; escaping task = `rejected region`;
  supports [selected handles](turns.md#selected-handles)). `join`/`race` run children in
  order, returning a tuple or first report ([pausing](turns.md#children-that-pause),
  [mixed](turns.md#mixed-groups), [nested](turns.md#nested-groups),
  [returned](turns.md#returned-groups); mismatched race arm types = `unsupported
  expression`).
- **Boxed futures.** `box (future e)` puts the captures of the future in the slot, also
  none. They move to a block like any payload that is wider than two words or owns
  something ([boxed_futures.lyr](boxed_futures.lyr)). `.await` reads them, runs the code
  and returns the slot after the run, also on a failure or a cancellation. What a
  capture owns goes with the run, so the slot returns without a drop of its own. Boxes of
  `join` and `race` and arms that give boxes of different futures are `unsupported
  expression`.
- **Recursion, infallible calls, tail calls, mutual groups.** Recursive calls require a
  written result type (else `unsupported recursion`) and iterate typing until
  first-request/region summaries converge (limit 4 at 40 passes; termination unchecked
  per [chapter 08](../.x/spec/08-recursion.md)). [calls.lyr](calls.lyr) omits failure
  checks on non-pausing infallible callees and re-lowers callers if a later pass finds a
  failure. Unprotected final calls/matches emit constant-stack S0 tail calls
  ([R044](../.x/spec/rules/04-metaprogramming-and-staging.json#L48)). Mutually recursive
  functions merge into one S0 function dispatched on `v0` (widest input list,
  zero-padded):

  ```lyren
  let lr_even :=
    | (m : bytes) (v0 v1 : u32) : (u32, u32, u32) -> match v0 with
      // even
      | 0 -> ...
      // odd
      | _ -> ...
  ```

## Restrictions, regions, state, pointers, and boxes

- **Restrictions (`no_heap`, `no_alloc`).** Checked on functions reachable from `main`
  via first-request summaries (`rejected effect` on violation).
- **Regions.** Local providers close on every scope exit; unnamed `arena 1` lives for
  its `with` scope, remaining sequence (`let h := alloc (arena 1);`), or call argument
  (other unnamed arenas unsupported). Each variable tracks reachable providers (locals,
  inputs, caller's provider); escaping a local provider rejects for `region`.
  Multi-owner products keep per-word masks ([result_places.lyr](result_places.lyr));
  direct calls matching [word arms](../elaborate/regions.md#boxes-returned-in-a-product)
  use [literal_arms.lyr](../elaborate/literal_arms.lyr) countdown/guard simulation
  (compound guards, decisive conjuncts, negation, right shifts, XOR, periodic/sparse
  low-bit masks, multi-offset cycles, dual-word products, mutual stops:
  [call_compound.lyr](../../tests/compiler/placement/values/call_compound.lyr),
  [call_decisive.lyr](../../tests/compiler/placement/values/call_decisive.lyr),
  [call_negated_range.lyr](../../tests/compiler/placement/values/call_negated_range.lyr),
  [call_bits_shift.lyr](../../tests/compiler/placement/values/call_bits_shift.lyr),
  [call_bits_xor.lyr](../../tests/compiler/placement/values/call_bits_xor.lyr),
  [call_periodic.lyr](../../tests/compiler/placement/values/call_periodic.lyr),
  [call_sparse.lyr](../../tests/compiler/placement/values/call_sparse.lyr),
  [call_sparse_four.lyr](../../tests/compiler/placement/values/call_sparse_four.lyr),
  [call_sparse_offset.lyr](../../tests/compiler/placement/values/call_sparse_offset.lyr),
  [call_sparse_cycle.lyr](../../tests/compiler/placement/values/call_sparse_cycle.lyr),
  [call_sparse_both.lyr](../../tests/compiler/placement/values/call_sparse_both.lyr),
  [call_square.lyr](../../tests/compiler/placement/values/call_square.lyr),
  [call_mutual_stop.lyr](../../tests/compiler/placement/values/call_mutual_stop.lyr)) to
  select exact arm masks, falling back to arm unions when unknown.
- **Cells & owner loans.** `cell e` allocates a cell table record (no slots/events;
  ignores `no_heap`/`no_alloc`); `cell.set`/`cell.replace`/`cell.get` operate in place
  (pipelines run input first,
  [RUN.PROG.733–736](../.x/tests/evaluation/programs/owned_paths.lyr)). `ref` cells pass
  the record ID (call-made cells drop after return, non-tail; owned arg before
  handle-holding cell unsupported); `{r}`/`state r` erase. `ref list`/`mut (box t)` pass
  slot handles (functions may return caller loans,
  [free_seats.lyr](../../tests/programs/free_seats.lyr), not temporary loans). Cells
  retain initial reachable providers; writes expanding to another local/input/caller
  provider are unsupported (declared providers like `r` live forever and are always
  allowed).
- **Pointers & writes.** `with unsafe (e)` lowers to `e`. Writable locals allocate one
  cell record per word; `mut t` passes those [record IDs](places.lyr) (forwarding
  preserves IDs via `passes_loan` in [conversions.lyr](conversions.lyr); `ptr.from_mut
  xs[i]` uses [element](lent_elements.lyr)/[small](small_places.lyr) places). Without
  address observation, `ptr.from_ref` keeps the read scalar. With address observation,
  a call that lends a place gives that place to `ptr.from_ref`, also for a field
  of its result ([MEM.ADDR.192, 205–206](../.x/tests/ownership/pointers/functions.lyr)).
  Any other input that takes a place gets one from a field of what a call, a block or a
  `match` lends. A new value gets records of the body around the call
  ([kept_temps.lyr](kept_temps.lyr)), as
  [chapter 26](../.x/spec/26-destruction.md) lets it live that long: two copies never
  share an address, and no call in tail position takes one along. A part of a tuple or an
  option can be such a place, too
  ([MEM.ADDR.230–241](../.x/tests/ownership/pointers/lent_results.lyr)).
  A path through a `ref` or `mut` field goes on at the place that the field lends, also
  from a record that a call gives, or through several such fields
  ([loan_fields.lyr](loan_fields.lyr),
  [MEM.ADDR.261–268](../.x/tests/ownership/pointers/function_loans.lyr)). What such a
  record owns ends once the field is read, before the call that takes it. Records that
  wrap the record and names of aliases lead there too
  ([MEM.ADDR.269–275](../.x/tests/ownership/pointers/wrapped_loans.lyr)).
  The words that copy a loan have the type of a value, but an address of them would be
  wrong. So a path that ends in a field which the source writes as a loan, yet which has
  no place, is unsupported. So is an address of what a function value gives
  ([a place](../../tests/compiler/placement/values/pointer_copied_loan.lyr),
  [a tuple](../../tests/compiler/placement/values/pointer_copied_part.lyr)) if some
  declaration of the unit may copy a loan. One with loans that no address asks for does,
  unless it writes a result without any. Each part of that type counts, also the
  argument of a generic one or a tuple
  nine levels deep
  ([MEM.ADDR.276](../.x/tests/ownership/pointers/wrapped_loans.lyr)). A
  closure or a local that
  [reads](../../tests/compiler/placement/values/pointer_read_loan.lyr) such a field has a
  copy as well. So has one that takes the loan out by
  [a pattern](../../tests/compiler/placement/values/pointer_read_part.lyr),
  [an arm](../../tests/compiler/placement/values/pointer_read_arm.lyr), an index or
  [a letter](../../tests/compiler/placement/values/pointer_read_letter.lyr).
  [loan_values.lyr](loan_values.lyr) asks what binds each name there, and what it cannot
  tell counts as a loan.
  The label of a field, a type and a constructor in a pattern
  [bind no name](../../tests/compiler/placement/values/pointer_label_step.lyr), and
  neither do `true`, `false` and `none` in an arm, even if
  [a local has that name](../../tests/compiler/placement/values/pointer_word_arm.lyr).
  Such a local hides a constructor, which is a binder then.
  `ref v.r.b` gives the place at the end of its path, if `v.r` is a loan or `v` is one
  ([a program](../../tests/compiler/placement/values/pointer_lent_path.lyr),
  [MEM.ADDR.277](../.x/tests/ownership/pointers/wrapped_loans.lyr)). Without such a place
  it is unsupported in a unit that asks for addresses.
  A name in a block or an arm stands for what binds it last there. Only the value of a
  step that binds this name alone tells whether it is a copy or a loan. Any other pattern
  that hides the name leaves the place unsupported
  ([MEM.ADDR.242–253, 255](../.x/tests/ownership/pointers/hidden_names.lyr)).
  When a match opens a local option of a scalar, the payload can have a
  place of its own for the life of the arm. The binding must give a concrete
  scalar type in its signature or in the checker's answer for the local
  ([MEM.ADDR.212](../.x/tests/ownership/pointers/callbacks.lyr)).
  [MEM.ADDR.281](../.x/tests/ownership/pointers/hidden_names.lyr) compares
  that address with a loan of the original field, even when both patterns
  hide the names of their options.
  A helper passing loans to a literal callback must preserve the caller's
  places when a parameter of the callback reaches an address observation.
  Check the formal at that call and trace the callback's own bindings.
  This covers a tuple, an option and a call after partial application
  ([MEM.ADDR.193, 197 and 204](../.x/tests/ownership/pointers/callbacks.lyr)).
  [MEM.ADDR.283](../.x/tests/ownership/pointers/later_functions.lyr) checks
  which of two equal fields each callback receives.
  A callback in a record initializer gets its arrow from the field with
  that label. An address observation through its borrowed inputs reaches
  the record declaration, including when the callback is curried
  ([MEM.ADDR.195 and 209](../.x/tests/ownership/pointers/callbacks.lyr)).
  [MEM.ADDR.284](../.x/tests/ownership/pointers/function_loans.lyr)
  checks a record storing a copying callback alongside a borrowing one.
  For a callback stored directly in a record initializer, a written
  application of the same record type can supply its single type argument.
  Each part of the callback domain must be an owned type or that parameter
  instantiated with an owned type. The parts get distinct places even when
  they come from the same source field
  ([MEM.ADDR.202](../.x/tests/ownership/pointers/callbacks.lyr),
  [MEM.ADDR.282](../.x/tests/ownership/pointers/later_functions.lyr)).
  The single input of a callback gets its own places when the receiving arrow
  names a concrete scalar or product free of loans, including destructured
  inputs ([MEM.ADDR.199](../.x/tests/ownership/pointers/callbacks.lyr),
  [207](../.x/tests/ownership/pointers/functions.lyr)).
  A curried callback can also return a loan of its second argument.
  [MEM.ADDR.196 and 280](../.x/tests/ownership/pointers/callbacks.lyr) check
  that its field has the address of the same field lent through an option.
  The control gives every field the same value and distinguishes both
  another field and the same field of another record. The record arms in
  MEM.ADDR.198 and the writes in MEM.ADDR.203 and 211 keep their loan paths too.
  Declarations deriving or forwarding pointers from a concrete `ref t` of a scalar or a
  plain product pass place records ([sharers.lyr](sharers.lyr)), so each loan of a live
  field names one record. Only a local that holds no loan gets records for this. A copy
  in their place may not leave a pure callee, or else the program is unsupported
  ([MEM.ADDR.172, 175–180](../.x/tests/ownership/pointers/reads.lyr)).
  `ptr t`/`ptr_mut t` carry place records + byte
  offset ([pointer_addresses.lyr](pointer_addresses.lyr));
  `ptr.address`/`offset`/`with_address`/`map_address`/`as_const` check `[0, stride]`
  (`fail bounds`). Invalid accesses ([evaluator](../interpret/pointers.md)) are
  unchecked; tuples/records/options hold pointers, `ptr a` infers `a`, unaligned =
  aligned, ownerless functions work. Unsupported: other non-scalar/unnamed pointees,
  pointers in arrays/`main`, labeled-tuple writes, generic `ref a` with addresses.
- **Direct initialization & matches.** `box e` evaluates `e` then allocates a slot;
  `box.init e` reserves the slot first and releases it silently on failure of `e`
  (block-backed payloads like arrays/strings unsupported). See [matches.md](matches.md)
  for match lowering.
