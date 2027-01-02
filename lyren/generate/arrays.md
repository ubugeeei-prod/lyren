# Arrays, slices and proven indices

`array t n` holds `n` elements of `t`; `fin n` holds an integer `< n` ([chapter
21](../.x/spec/21-resources.md), [chapter 30](../.x/spec/30-execution.md#indexing)).

```lyren full
let env.core.(
  array.(array),
  effect.(diverge),
  mem.(ref),
  num.(u32),
)

let sum : ref (array u32 3) -> u32 -> u32 / diverge :=
  | xs n -> match n with
    | k when k < 3 -> xs[k] + sum xs (k + 1)
    | _            -> 0

let main :=
  | () -> (
    let xs := [7, 5, 12];
    sum xs 0
  )
```

`main` returns `24`; the guard proves `k < 3`, so `xs[k]` skips bounds checks.

## Types

- `n` is computed by [indices.lyr](indices.lyr) (e.g. `4`, `2 * size`). Copyable
  elements reach no provider (numbers, `fin`, `bool`, `()`, `str`, `string`,
  [functions](stored.md), or options/tuples/records of these). Owning elements: `box t`,
  `option (box t)`, a record/tuple of one copyable word plus a box (`(n : u32, b : box
  u32)`), nested arrays of these, or `cell t`. A type letter in `array a n` binds `a`
  while checking `n`.
- Arrays and `fin`s work as inputs, results, bindings, constructor fields,
  [boxes](holders.md), tuples, options, and `ref (array t n)`. `cell` holds arrays whose
  elements own no storage (`cell [u8 1, 2, 3]`).
- An immutable local tuple can give its length in an earlier component.
  For example, in `let p : (n : nat, array u8 n, fin n) := (0x2, [4, 6], 1);`,
  the first component binds the length and the index bound. A labeled tuple
  can give several lengths, as in `(n : nat, m : nat, xs : array u8 (n + m))`.
  [The generator](indices.lyr) reads literal natural components while
  it reads the annotation. An inner tuple can hide an outer length. A name in
  another declaration still has its original meaning. The initializer and
  the next binding keep their own scopes. The layout must be known at build
  time. See [RUN.PROG.913–936](../.x/tests/evaluation/programs/hexadecimal.lyr).
- Indices may be hexadecimal numerals
  ([RUN.PROG.814](../.x/tests/evaluation/programs/hexadecimal.lyr)).
- Numerals `>= n` against `fin n` are type errors.
  [guarded_indices.lyr](guarded_indices.lyr) lets a guarded `u32` local supply `fin n`
  as the same word ([RUN.PROG.222, 230](../.x/tests/evaluation/programs/proofs.lyr)); no
  operator, match, or hole reads `fin` yet.
- `mut (array t n)` and `mut (slice t n)` are exclusive loans ([Writes](#writes));
  `slice t n` and `slice t` borrow elements ([Slices](#slices)).
  [composed.lyr](composed.lyr) interns these types in [products.lyr](products.lyr).
- A record field can give the length of a later one, as in
  `(size : u32, items : array u32 size)`. No type of a program says that length, so
  [own_lengths.lyr](own_lengths.lyr) marks it as hidden. The array is a block behind a
  handle as any other one, and an index that the checker proved reads it. Any other index
  is compared with the field while the program runs. So
  [kept_lengths.lyr](kept_lengths.lyr) keeps the word of that field for each array that a
  pattern names. What else has to know the length is `unsupported field` at the index in
  the type: a copy or a comparison of the array, a checked index into an array in a slot
  of a sum or behind an exclusive loan, such an array as an element and a field of
  `fin size`. See [RUN.PROG.560–576](../.x/tests/evaluation/programs/own_lengths.lyr).

## Values

- **Owning literals & drops.** [Owning array
  literals](../elaborate/owned_paths.md#array-elements) of values with a
  custom destructor use block drop kind `5`. Examples include nominal owners,
  numerals such as `[6, 7]` at `array file 2`, wrapped holders, records, tuples
  and nested arrays. A trailing `kept_row` tag word (`1 + place`, `0` when
  vacated) follows the flat element words. On release `drop_array_items`
  walks backwards by element width and drops each element. During construction
  elements wait on the unwind stack so failure or cancellation drops only constructed
  elements right-to-left (matching [evaluator task
  resumption](../interpret/ownership.md#turns-of-tasks)). Block header drop kinds:
  stride 1 for `box`, stride 2 for `option (box t)` or `(word, box)`, kind `3` for
  `cell`, kind `4` for `vec`, kind `5` for custom-drop elements; `block_drop` walks
  backwards skipping empty slots via `slot_drop`, `drop_cell_word`, `drop_vec_word`, and
  `drop_array_items`
  ([runtime_elements.lyr](runtime_elements.lyr),
  [array.txt](../../tests/compiler/placement/lists/array.txt)).
- **Literals.** `[x, y, z]` evaluates left-to-right onto the unwind stack before
  `block_new`/`block_put` builds the block. Expected types check element count and
  types; otherwise [told.lyr](told.lyr) supplies checker-inferred composite types (`[err
  true, ok (u64 1)]`), or the first closed element types the rest. Literals using `>= 6`
  function word names release them and keep only the handle unless an element can fail
  (`end_literal` in [arrays.lyr](arrays.lyr)).
- **Copying vs moving.** Copyable arrays ([chapter
  21](../.x/spec/21-resources.md#copying)) move their block on last use (result, or no
  later use beyond prior element reads/writes or `vec.append` slices; sibling arguments
  in the same call count as uses) and call `block_copy` otherwise
  ([moves.lyr](moves.lyr)). Arrays of boxes/cells move wholesale (mutable locals keep an
  empty block for later writes). Clauses reading an array by value capture a copy (and
  copy on each call); writing clauses borrow it and copy on value reads (`copies_lent`
  in [lending.lyr](lending.lyr)); reading a field (`total p.xs`) or fixed row captures a
  copy of that field/row alone. Composites (option/tuple/result/sum/record) with arrays
  move on last use when unaliased, else copy blocks
  ([value_copies.lyr](value_copies.lyr)); unit sums with arrays use per-sum copy helpers
  (`copy_u2 m v6`) and read in place during matches unless an arm binds an owner.
- **Cells.** Hold the array block directly: `cell.get` copies before temporary drop;
  `cell.replace` returns old block; `cell.set` drops it
  ([held.lyr](../.x/tests/types/arrays/held.lyr),
  [reads.lyr](../.x/tests/effects/state/reads.lyr)).
- **Ownership & last calls.** Blocks drop via `block_drop`, use no provider slots, print
  no events, and ignore `no_heap`/`no_alloc`; `main` prints `[7, 5, 12]`. Arrays without
  boxes/cells (and `string`s) end before a tail call ([last_calls.lyr](last_calls.lyr))
  unless an event-bearing owner lives beside them or the call may alias them (closures
  count by captured/input types;
  [RUN.UNIT.408–410](../.x/tests/evaluation/units/functions.lyr)). In [user
  programs](program.md) (no events), boxes, [vecs](vecs.md), and
  options/results/tuples/records/sums of them, also lists, end before tail calls, as does
  a part that `_` takes ([last_calls.lyr](last_calls.lyr)). A custom destructor
  still runs in order. A recursive field borrowed from a shared sum input can
  outlive an inline record update. [guards.lyr](guards.lyr) marks that field
  so the call can release the emptied text cells before passing it on.
- **Loans & elements.** `ref`/`mut (array t n)` passes `(block, start_index)` like a
  [cell loan](lowering.md). `xs[i]` lends `xs`, evaluates `i`, and reads: boxes/optional
  boxes stay lent (also via `slice.get`/`slice.at`); temporaries borrowing boxes (`peek
  [[box 1], [box 2]][1][0]`) keep the block until call end (or inside
  partial-application closures via `hold_words` in [whole_arrays.lyr](whole_arrays.lyr);
  [RUN.UNIT.359, 364, 619, 620](../.x/tests/evaluation/units/lent_parts.lyr)). Temporary
  vec rows (`[row 1, row 2][1][0]`) drop after read while locals drop at scope exit
  ([vecs.md](../../tests/compiler/placement/vecs.md)). Copyable elements from temporary
  arrays drop immediately; `xs[i].n` copies beside boxes
  ([owners.lyr](../.x/tests/types/arrays/owners.lyr)); `p.xs[i]` keeps `p.xs` in place;
  `string` elements are lent (`lent_texts`).

## Slices

`xs[a..b]` borrows elements `[a, b)` from a local/input array, [vec](vecs.md), or slice
([slices.lyr](slices.lyr)):

```lyren full
let env.core.(array.(array, slice), num.(u32))

let last : slice u32 2 -> u32 :=
  | s -> s[1]

let main :=
  | () -> (
    let xs : array u32 4 := [7, 5, 12, 9];
    let middle := xs[1..3];
    last middle + last xs[2..4]
  )
```

- **Representation.** Three copyable words `(block, start, len)` (`ref (slice t n)` is
  identical); zero-copy creation, no drops (checker proves lifetime; test machine checks
  stale handles). For compatible owned [vec](vecs.md) elements (`box t`, 2-word
  `boxed_item` `option (box t)`/`(u32, box u32)` with `owns = 6`, `vec t`, `cell t`,
  slot sums, and vec-only `has_block` rows), the vec buffer matches slice layout
  directly (`slice_has_block` dereferences the 1-word `kept_row` handle). Incompatible
  vec layouts (`owns_texts > 8`, `result` with `string`, `lies_flat`, zero-storage types
  with words like `fin 1`, or `has_block` rows with an `array`) cannot form buffer
  slices/ranges, though [direct `len`](general.lyr) and [`slice.get i (vec.view
  xs)`](octets.lyr) work.
- **Parts, length, lookup, bounds.** `p.xs[a..b]`, `g[i][a..b]`, `cs[i].xs[a..b]`
  evaluate path indices once before `a` and `b`. `slice.len s` reads word 3; `slice t n`
  coerces to `slice t`; [general `len`](../elaborate/slices.md#general-length) uses
  [general.lyr](general.lyr). `slice.get i s` checks bounds and returns an option;
  `slice.at i s` omits checks via `fin n`. Hidden-length `s[i]` (`slice t` word 3 or
  `bytes` word 2 via `length_from` in [arrays.lyr](arrays.lyr)) checks bounds and raises
  `fail bounds`. Ranges beyond length or backwards are type errors; unproved ranges
  check `b <= len` and `a <= b` with `fail bounds`.
- **Octets (`bytes` = `slice u8`).** Two words `(addr, len)` referencing literals, host
  data, or packed arrays without copying (`get (m, v1 + v3)`). Block `0` indicates an
  already-resolved address ([packet_header.lyr](../../tests/programs/packet_header.lyr),
  [octets.lyr](octets.lyr)). `mut (slice u8)` requires a real block.
- **Captures.** Closures and futures keep all 3 words of an exclusive slice (such tasks
  stay local; [EFF.TASK.870–880](../.x/tests/effects/tasks/generic.lyr)). Escaping
  closures reading only literal paths (`s[1]`, `s[1].n`, `s[1..3][0]`) capture a copy
  (never a box), prefixed by a presence tag on hidden-length slices to raise `bounds`
  ([checked_parts.lyr](checked_parts.lyr)), or keep a private block for copyable rows
  (`mut s[1]` in [new_places.lyr](../.x/tests/types/arrays/new_places.lyr));
  non-escaping direct-call clauses read behind the loan
  ([captured.lyr](../.x/tests/types/arrays/captured.lyr),
  [hidden_captures.lyr](../.x/tests/types/arrays/hidden_captures.lyr),
  [leaving_rows.lyr](../.x/tests/types/arrays/leaving_rows.lyr)).

## Inner arrays

Nested arrays lie flat in the outer block (`array (array u8 3) 2` = 6 bytes;
[nested.lyr](nested.lyr)).

- **Copy/drop/owners.** Outer block copy/drop handles all rows. `array (array (box t) n)
  m` (`boxed_array`) owns all inner slots via `give_boxes`; row overwrites trade slots
  and drop old boxes right-to-left; exchanges move slots (`slice.at`/`slice.get` on
  owning rows unsupported; [replaced.lyr](../.x/tests/types/arrays/replaced.lyr)).
- **Reads/writes/stores.** `g[i][j]` lowers `g[i]` as a 3-word slice (also for `mut`
  element loans); `g[i]` by value calls `block_part` (likewise `slice.at`/`slice.get` on
  copyable rows); literal-index closures capture a row copy while computed-index
  closures borrow ([nested.lyr](../.x/tests/types/arrays/nested.lyr)). Literals and
  `g[i] := e;` build the inner array then call `block_fill` (exact byte count). `g[i][j]
  := e;` checks `i`, `j`, evaluates `e`, and stores.
- **Loans & results.** Borrowing `g[i]`, `g[i][j]`, or `cs[i].xs` as `ref`/`mut (array t
  n)` passes `(outer_block, row_start)` directly in place. Functions returning `mut {r}
  (array t n)` return `(block, start)` via `lend_place` in [pointers.lyr](pointers.lyr)
  ([TYP.ARRAY.216, 416](../.x/tests/types/arrays/fields.lyr)).

## Records with arrays as elements

Records/tuples containing arrays (e.g. `array crate 2` where `crate := (tag : u8, cells
: array u32 3)`) lie flat in the outer block; locals, arguments, and [vecs](vecs.md)
keep per-array blocks, converted by [flat_elements.lyr](flat_elements.lyr).

- `cs[i].cells[j]` reads directly with no block allocation; `cs[i]`, `cs[i].cells`,
  `slice.get i s`, and `mem.replace cs[i] e` allocate independent blocks (never [late
  reads](late.lyr)).
- `cs[i].cells[j] := e;` and `cs[i].tag := e;` write into the outer block (whole
  array/record uses `block_fill` then drops its blocks).
- `f cs[i].cells` borrows `(block, start)` in place; `f cs[i]` (`ref`/`mut` record)
  copies array fields into temporary blocks and copies back for `mut` even on failure
  (returning loans into such copies is unsupported; [lent_rows.lyr](lent_rows.lyr)).
  Literal-path closures (`cs[1].cells[0]`) capture the scalar copy.

## Whole arrays

`a := e;`, `mem.replace a e`, and `mem.swap a b` on locals/`mut` inputs copy elements
into the existing block ([whole_arrays.lyr](whole_arrays.lyr)):

- Existing block handles and loans remain valid. `e` runs before writing (keeping `a` on
  failure). `e`'s block drops afterward (dropping replaced boxes right-to-left;
  `mem.replace`/`mem.swap` transfer without dropping).
- **Fields.** `p.xs := e;`, `mem.replace p.xs e`, and `mem.swap p.xs q.xs` swap block
  handles inside `p`'s record ([owners.md](owners.md#places)). Reading `p.xs` or `p.r`
  by value copies blocks unless borrowing or projecting (`field_value`/`expect_lent` in
  [records.lyr](records.lyr)). `p.xs[i] := e;` checks `i`, runs `e`, then re-reads `p`'s
  record (same for `p.g[i][j] := e;` and `p.xs[i].y := e;`). Row
  `mem.replace`/`mem.swap` (`g[i]`, `p.g[i]`, `p.xs[i]`) copy rows in/out of the pre-`e`
  block.
- **Reporting.** [shown_arrays.lyr](shown_arrays.lyr) prints arrays in tuples, records,
  and sum slots; slots claim their own blocks (including active option/result arms)
  until reporting finishes.

## Writes

`xs[i] := e;` mutates elements in place ([writes.lyr](writes.lyr)):

- **Order & drops.** Evaluates/checks `i`, evaluates `e`, writes all element words in
  one `let _ :=`; owned elements (boxes, vecs, cells, slot sums, `string`,
  `text_layout`, `slice_has_block`) drop the old value after storing the new one
  (`end_row` for `slice_has_block`).
- **Places & exclusive loans.** Requires a `let xs := mut e;` local or `mut` loan
  (writing immutable locals is `ownership`; writing `ref` is `type`). `mut (array t n)`
  and `mut (slice t n)` coerce to `ref` (never vice versa), fit inside options/results
  ([RUN.UNIT.305, 376](../.x/tests/evaluation/units/passed_places.lyr); shared array
  loans there are `unsupported input`), and instantiate type parameters `a` including
  forwarding clauses ([RUN.UNIT.304, 377,
  411–414](../.x/tests/evaluation/units/passed_places.lyr); shared loans are
  `unsupported instance`).
- **Element loans.** `mut` inputs receive in-place word addresses for `xs[i]`/`xs[i].y`
  ([lent_elements.lyr](lent_elements.lyr), allowing tail calls and pauses); 1–2-byte
  elements copy to/from a temporary cell record (even on failure; pausing or partial
  apps holding them are unsupported). Works on `p.xs` and closures; `xs[i].y := e;`
  checks `i`, runs `e`, stores words (empty fields, array/loan parts unsupported).
  `mem.swap xs[i].x xs[i].y` and `mem.replace xs[i].x e` mutate in place. Named loans
  (`let q := mut xs[i];`, `let q := mut xs[i].y;`) alias block words directly
  (`name_element`, [MEM.PLACE.050, 055,
  123](../.x/tests/ownership/places/reborrows.lyr)). `(a; b;)` yields `()` (owning
  discarded last values unsupported).

## Storage

`let buf := mut (stack.array u32 4);` allocates a zero-initialized ([chapter
21](../.x/spec/21-resources.md#placement-and-costs)) array block dropped at scope exit
with no provider requests ([storage.lyr](storage.lyr)). Copies, moves, slices, loans,
and writes behave like literal arrays.

## Elements of less than a word

Per [chapter 24](../.x/spec/24-layout.md), `u8`/`i8`/`bool` take 1 byte, `u16`/`i16`
take 2 bytes, and `fin n` takes 1–2 bytes when fitting (across arrays, slices, tables,
`stack.array`, and [vecs](vecs.md)); other elements take full value words
([elements.lyr](elements.lyr), [runtime_elements.lyr](runtime_elements.lyr)).

- Slices, loans, and index proofs still count elements; signed loads sign-extend; 64-bit
  numbers in [user programs](program.md) use `wide_at`/`wide_put` (lifted by Coda to
  [single accesses](../../coda/lift/README.md#words-of-64-bits)).
- Returned `mut {r} u8` loans encode byte/half-word index, width, and sign
  ([small_places.lyr](small_places.lyr)).
- **Cost.** 100,000 `u8` take 100,000 bytes (down from 400,000). Guarded slice-sum loop
  costs 1,441 B0 instructions per `u8`, 1,618 per `u16`, 1,614 per `u32`.
- **Not yet.** Tuples, records, options, sums use a word per part/tag; `fin`
  65,537–16,777,216 uses a word; `fin 1` takes 1 byte in arrays.

### Loads and stores

User programs inline loads/stores for block `v1` and index `v3` (signed loads
sign-extend afterward):

| Bytes | Load | Store of `v5` |
| ---: | --- | --- |
| 4 | `get4 (m, word_spot (v3) v1)` | `put4 (m, word_spot (v3) v1, v5)` |
| 1 | `get (m, octet_spot (v3) v1)` | `put (m, octet_spot (v3) v1, v5 % 256)` |
| 2 | `get4 (m, half_spot (v3) v1) % 65536` | One `put` per byte |

Block numbers count machine words before the block. `word_spot`/`octet_spot`/`half_spot`
([program_machine.lyr](program_machine.lyr)) take index first so C0 [inlines
them](../bootstrap/c0/core/calling-convention.md#copies-of-small-functions) (3
instructions for address checks on [Linux
x86-64](../compiler/backends/native/README.md#compact-linux-programs)). Multi-word
elements add `+ 4`, `+ 8` (`emit_word_spot`) so Coda
[`checks`](../../coda/graph/checks.md) tests only the last word. At expression depth `>=
40` (C0 cap 48), `reads_in_place` falls back to `block_word`/`octet_word`; test programs
always call those helpers to check freed/out-of-bounds blocks.

### Bytes of an element

Array/vec element sizes at `26414f566` vs chapter 24 (`mem.size_of` matches chapter 24
for numbers, `fin`, `bool`, declared sums, and their options):

| Element | Chapter 24 | Here |
| --- | ---: | ---: |
| `bool`, `u8`, `u16`, `u32`, `f32`, `u64`, `fin 200`, `fin 60000` | 1, 1, 2, 4, 4, 8, 1, 2 | same |
| `fin 1` | 0 | 1 (array), 0 (vec) |
| `fin 70000` | 3 | 4 |
| `option bool`, `option (fin 254)`, `option u8`, `option (fin 256)`, `option (fin 70000)`, `option i16`, `option u32` | 1, 1, 2, 2, 3, 4, 8 | 8 |
| `option (option bool)`, `option (option (fin 254))`, `option (option u32)` | 1, 1, 8 | 12 |
| `option u64` | 16 | 12 |
| 3-variant enum, `option` of it | 1, 1 | 4, 8 |
| `(u8, u8)`, `(u8, u32)`, `(u32, u64)` | 2, 8, 16 | 8, 8, 12 |
| Record of 4 `bool`, record of `(u8, u64, u8)` | 4, 16 | 16, 16 |
| `option (u8, u8)`, `result u8 u8`, `result u32 u8` | 3, 2, 8 | 12, 8, 8 |
| `dot \| circle u32 \| square (u16, u16)` | 8 | 12 |

A 4-element table of `option (fin 254)` took 32 bytes at `645eef556`. `option u64` and
`(u32, u64)` would grow from 12 to 16 bytes when aligning `u64`.

## Constant tables

Top-level array values (and [comptime-folded literals](../interpret/stages.md)) whose
elements are numerals, typed numerals (`u8 7`, `bits.f64 7`), bools, hole-free strings,
unit functions/clauses, or non-slotted tuples/records/options/results/sums of these
become prefilled constant tables ([tables.lyr](tables.lyr), [choices.lyr](choices.lyr)):

- Filled once before `main` (8 words per line; four `u8` packed per word); reads lower
  to a single load (`get4 (m, word_spot (3) (32 + block_zero))`).
- Records must list fields in declaration order and tables containing functions in
  composite parts need a written table type (else built on demand; untyped non-function
  tables use checker types).
- Tables live in block space before runtime blocks (built texts follow in user
  programs), never mutate, can be lent/sliced forever, and share array space (256-entry
  table matches the 256-declaration limit).

## What proves an index

Checker request `E` marks every proved index and range
([conversions.lyr](conversions.lyr)), omitting runtime checks. Unproved indices check
upper words = 0 and `i < len`, raising `noted_failure m 771` (`bounds`). Without `E`,
[evidence.lyr](evidence.lyr) proves:
- non-negative numerals `< len` (out-of-range/negative numerals are type errors),
- `fin k` with `k <= len`,
- `x & c` or `c & x` for numeral `c < len`,
- an immutable local guarded by `n < 3`, `n <= 2`, `n = 2` (or flipped, or under `&&`,
  plus `0 <= n` for signed locals).

## Lengths that a call finds

`{n : nat}` functions instantiate per length (`n` stored as `fin n` in the instance row;
[indices.lyr](indices.lyr)). Checker `E` supplies each call's inferred length
([indices.md](../elaborate/indices.md)); without `E` or if overflowing `u32`,
implicit-index calls are `unsupported instance`. Explicit `(n : nat)` still passes `n` at
runtime. In a checked call a numeral, a name for one or an index from the
caller can specialize the later inputs immediately. For example, `read 3 2 xs`
can check the second argument against `fin 3` before it sees the array. This
works for a function held in a local, a partial call, and a later input
such as `(array u8 n, fin n)` or `array u8 (n * n)`.

[The loader](usages.lyr) keeps the signature name of a dependent input
with its pattern and local binder. A clause can rename or discard it.
[The generator](array_lengths.lyr) takes a forwarded argument from the
caller's instance and binds the number in the callee's instance.
See [TYP.INDEX.080–099](../.x/tests/types/indices/arguments.lyr).

A clause can also write `| (n : nat) (i : fin n) -> i` without a
signature. Mark the uses of `n` in later input types and the result
before erasing usage annotations. A marked name points to its input
pattern. The pattern supplies its own name until a signature [gives
it another](named_products.lyr). This lets the first argument settle
the bound before an array is available, even if an outer constant has
the same spelling. To decide whether to wait for an argument, inspect
only the current instance. An enclosing function may bind a different
number under that name.
See [TYP.INDEX.158–197](../.x/tests/types/indices/clauses.lyr).

In a local type such as `let ys : array u8 k := xs`, [look up the
binder](known.lyr) of `k` before asking the instance for its value. The
names of two inputs can trade places. A reference in a signature still
belongs to that signature, including a constant in the type of another
function. The caller's locals apply only inside its body.

An erased `(n @ 0 : nat)` also fixes later bounds. Its empty pattern
keeps the spelling of the binder for type lookup. A literal or a forwarded
index can [fill the row](applications.lyr) without adding a runtime word.
The checker still rejects a runtime read of an erased input.
See [TYP.INDEX.100–131](../.x/tests/types/indices/locals.lyr).

When the argument names a declared numeral, [the generator](known.lyr)
checks for a local or an erased input that hides the declaration.
A [tuple initializer](indices.lyr) can supply a length the same way.
[Direct Coda](../coda/inst_match.lyr) follows the declaration in the
checker's marks. See [TYP.INDEX.132–157](../.x/tests/types/indices/constants.lyr).

An array can also give a missing length, including a `ref` or `mut` input
or an empty literal. Read the type of the place or call result before
borrowing it. The ordinary call evaluates the argument once. For
`scale * n + rest`, the scale must be positive and the difference must
divide exactly. The terms can use sums, products by a constant and indices
already supplied by earlier arguments. A second unknown, a zero scale or
an array inside a tuple, option or box cannot give a missing length.
Missing lengths give `unsupported input`.
See [TYP.INDEX.064–079](../.x/tests/types/indices/explicit.lyr).

`xs[1]` or `xs[0..2]` may fail `bounds` in one instance and
succeed in another; signature `n` shadows constants
([TYP.INDEX.056–058](../.x/tests/types/indices/explicit.lyr)).

[Closed indices](../.x/spec/42-inference.md#closed-indices) use [checked natural
arithmetic](indices/words.lyr) (negative or `> max u32` yields `none`, also in
[uses.lyr](uses.lyr); pre-instantiation placeholders still wrap; [Suite
41](../../tests/compiler/placement/lists/index.txt) tests raw bounds).

## Runtime

An array block holds a header and a power-of-two-word element space (freed blocks are
reused by size). User programs have [158 MB](program.md) shared with built texts; tests
have 64 KiB for blocks. Required allocations stop with `array space full`, while
[growing a vec](vecs.md#runtime) can return `oom`. Headers are never read before
initialization (tested by [ended.lyr](../../tests/stdlib/text/ended.lyr)); test headers
count generations so stale handles, overruns, and leaks fault in [placement
replay](../../tests/compiler/placement/README.md).

## Limits

- Literals consume 1 of 512 unwind entries per element word.
- Limit 15: 96 distinct checked array/`fin` types; limit 14: 2,048-word type table.

## Not yet

- Matching on arrays; attempts moving arrays follow [general owner
  limits](README.md#not-yet).
- Tail calls potentially aliasing local arrays wait for return (linear stack depth in
  loops).
- Arrays in options/results/sums returned by `main`.
- Borrowing temporary-array elements inside a waiting tuple closure.
- Arrays of boxes in element records, returning them from `main`, `[mk 1, mk 2][0].n`,
  or owning element layouts beyond generated scalar cleanup (`(box u32, u32)`, `(box
  u32, box u32)`, 64-bit word before box).
- `mem.swap`/`mem.replace` of `cs[i].xs`; returning arrays of flat records with arrays
  from `main`; borrowing `cs[i]` and returning a loan into it.
- Non-integer, moved, or unbound `stack.array`; slicing unnamed/non-table arrays.
- Storing slices in options, tuples, records, cells, or `a` (`bytes` works in
  options/tuples/records/`a`; `slice a` takes any slice).
