# Storage, failures and instances in the direct compiler

[Direct compiler](README.md) · [Order of work of Coda](../../coda/.x/spec/overview.md#7-order-of-work)

This design covers storage, failures, and generic instances in Program mode (see [supported fragment](README.md#supported-fragment) for what runs today, [suspension.md](suspension.md) for futures/handlers/workers, and [coverage.md](coverage.md) for chapter-by-chapter scope). Remaining steps add no Wire v1 forms and change no language rules; normative chapters win on any conflict.

## 1. Contract requirements

| Contract | Consequence |
| --- | --- |
| Inline arrays, cell places, requested boxes/recursive payloads/vec buffers ([21](../.x/spec/21-resources.md#placement-and-costs), [25](../.x/spec/25-placement.md#finite-representation-and-costs)) | Two storage kinds ([section 2](#2-two-kinds-of-storage)) |
| Function values = code + product of places; no heap promotion ([28](../.x/spec/28-computation.md#functions)) | Captures lie inline |
| Failed request -> `fail oom`, no silent retry ([25](../.x/spec/25-placement.md#finite-representation-and-costs)) | Memory exhaustion is `oom` |
| Panic-free safe code; stack checked before growth ([30](../.x/spec/30-execution.md#panic-free-safe-code), [31](../.x/spec/31-cost.md#stack-capacity)) | Failures are edges; frames charge `room` (exhaustion [open](#10-differences-and-questions)) |
| Every exit cleans up once in reverse acquisition order ([26](../.x/spec/26-destruction.md#exit-paths)) | Per-scope owner list |
| `main` prints failures to stderr (exit 1) or returns `exit` status ([30](../.x/spec/30-execution.md#program-entry)) | `send` and `stop` |
| Type—never proof availability—picks storage; flat memory first ([overview](../../coda/.x/spec/overview.md#5-duties-of-the-lowering)) | Single type-indexed table |
| Specialize type parameters ([overview](../../coda/.x/spec/overview.md#4-how-lyren-reaches-words-calls-and-branches), [F9](../../coda/optimizations/facts.md#f9-one-version-per-type-and-dictionary)) | Monomorphic instances ([section 6](#6-instances)) |
| Tail calls reuse frames; trailing cleanup demotes to ordinary call ([ADR-072](../../coda/.x/spec/decisions.md#adr-072)) | See [Calls](#calls) |
| Target size, alignment, stride, tags ([24](../.x/spec/24-layout.md#a-checked-domain-per-type)) | One [layout](#layout) function |

[Frames](frames.lyr) already hold fixed arrays, cells, and non-escaping captures; [request blocks](requests.lyr) reclaim boxes and vec buffers on drop; Program mode has no bump heap, and what would need one is refused.

## 2. Two kinds of storage

| Type | In registers | In memory | Storage |
| --- | --- | --- | --- |
| [Numbers](coverage.md#numbers) `<= 64` bits, `bool`, `()`, loans, slices, `str` | Words | [Layout](#layout) | None |
| Product, record, `option`, `result`, non-recursive sum | Part words (`<= 16`; larger -> address) | Layout | None |
| `array t n` / `cell t` | Place address | `n` strided elements / contents | Frame |
| `vec t` | Place address | Buffer, len, cap, provider | Frame + request for buffer |
| `box t`, recursive sum | 1-word handle (nullary ctor = one of the [last numbers](nodes.lyr)) | Handle | Request for payload |
| Function | Tag + captures | Same | None |
| `provider` | Counter address | Address | [Arena-ending](../interpret/storage.md) frame, or fixed for const |

* **Frame storage**: scope-lived, no request/effect/failure; fixed size from type or [runtime-sized region](#places-of-a-size-that-is-an-input).
* **Requested storage**: provider-backed, single owner, freed on drop.
* Sums, failures, and function values share typed columns (`i32`, `i64`, `f32`, `f64` max across alternatives). Coda lists cap at 128 entries, so types > 16 words pass by address (purely by type; functions still exceeding limits refuse by name).
* Recursive sums follow [chapter 25](../.x/spec/25-placement.md#finite-representation-and-costs) (recursion only through `box`/`vec`/function stays inline, as [#3588](https://github.com/lyren-lang/lyren/issues/3588) decided). Arrays inside boxes/fields/elements lie inline ([copying](../.x/spec/21-resources.md#copying); only big `nat`/`int` needs [more](coverage.md#numbers)); moves write into the new place (no loans live). `mut e` creates a memory-laid-out frame place so every `mut t` is one address.

### Layout

One function computes size, alignment, stride, offsets, and tags for every memory access and `mem.size_of` ([24](../.x/spec/24-layout.md#addresses-and-offsets)), except for loans, whose [declared size](../elaborate/layouts.md#layouts-of-a-webassembly-module) no address shows: `array u8 4` is 4 bytes (`load8`), `bool` is 1 byte, tags use minimal bytes, `option (fin 255)` is 1 byte; `layout packed`/`c`/`(align n)` are cases of it. Flat-memory addresses are 4-byte offsets; visible addresses use [8-byte machine addresses](hosts.md#2-addresses-in-memory). Frame size `N` is a multiple of 8 (padded if higher alignment is needed).

Frame places/blocks resemble [F2](../../coda/.x/spec/memory.md#2-objects) `slot`/`alloc`, but stay in flat memory until P3 resolves tree/sum ownership ([gap 6](../../coda/.x/spec/overview.md#10-what-is-missing-for-all-of-lyren)), tail-call frame handoff, and multi-loan cell grants.

## 3. Frames

### The address of a frame

The module declares `room`; flat memory reserves a matching region. A function with `N = 64` bytes (region base `1024`) computes its frame address at entry:

```json
[["enter",64],["room"],["const","i32",1024],["add",0,1]]
```

Each thread has its [own room](../../coda/.x/spec/host.md#4-threads), whose size tells its [frames](suspension.md#6-workers) (addresses may also live in [states](suspension.md#3-the-state-of-a-computation)). `leave` ends the frame; no pass alters charges ([rules](../../coda/.x/spec/semantics.md#charges)), keeping addresses disjoint.

* Functions with no memory places/inputs have `N = 0` and no charge unless in a non-tail call cycle, where [stack bounding](../../coda/machine/README.md#the-bound-of-the-stack) requires nonzero `N >= 64` (keeping `room * worst_stack_ratio < 247 MiB`; `N = 8` caused an 8 MiB room refusal).
* **Only cycles compare** ([Coda](../../coda/.x/spec/memory.md#10-stack-capacity)): acyclic call graphs bake their deepest path (including tail-call staging) into `room`. Unknown-callee `switch` edges can close cycles; oversize rooms (e.g., large array beside recursion) are refused by the lowerer.
* In a cycle, callers check `room >= N + W + D` (`W` = deepest acyclic exit, `D` = deepest cleanup frame across drops/destructors/`defer`/`release`; unbounded cleanup is refused). On shortfall, control takes a failure edge: [chapter 31](../.x/spec/31-cost.md#depth-and-effects) specifies `fail stack_full` (running cleanup and catchable by `attempt stack_full`), which a function gets by [naming it](recursion.md#catching-a-full-stack); no checker infers it yet, so elsewhere the check [ends the program](recursion.md) with `Not completed: the call stack is full`, exit `3` (matching the [generator](../generate/program.md)), and no cleanup.
* External re-entry starts with [full room](../../coda/graph/imports.md), so units with re-entrant imports take their frame base as an [extra input](hosts.md#exports) (currently refused by lowerers).
* Disjoint scopes reuse frame bytes (unzeroed; `stack.array` writes element defaults, superseding the [`fill` note](README.md#forms-for-memory)).

### Calls

| Kind | Rule |
| --- | --- |
| Loan | Place address (stays in owner's frame) |
| Owned memory input | Lives at callee frame top; caller checks room, evaluates all args, writes below its frame right before call |
| Memory result | Caller passes fresh destination address; tail calls forward it ([destination passing](../.x/spec/25-placement.md#destination-passing)) |
| Failure | Result place stays uninitialized (undropped); caller passes max-payload failure place (forwarded on tail calls, owned by catching `attempt`) |
| `box.init` / first-time field or element | Destination-passed for `> 16` words or memory types; `box.init` allocates before evaluating body and frees without dropping payload on failure; overwriting assignment computes into fresh place first |

[fr_prepare_tail_args](frame_calls.lyr) moves a single fixed-size place directly if no owners remain, or stages args below the frame, drops remaining owners, copies staged bytes to callee frame, and runs `leave` + `tail`:

```lyren
let turn : u32 -> array u32 3 -> u32 / diverge :=
  | 0 xs -> xs[1]
  | n xs -> turn (n - 1) [xs[1], xs[2], xs[0]]
```

Hand-written (`N = 32`, `room = 96`), `turn` ran 10M iterations on x86-64 Linux in `0.1 s` (ordinary call with `room = 65,536`: 1,000 succeeded, 10M exited `3`; all three preserved across `optimize`). A tail-position call demotes to ordinary if: (1) an argument holds a loan into this frame (including captures, cells, states, [links/providers](suspension.md#links), [lent function captures](#functions-as-values), or local [type descriptions](#types-without-an-instance-of-their-own)); (2) a live [section 5](#who-owns) entry cannot drop before the call (`defer`, destructor, program provider, or borrowed by an arg); or (3) failure rows/orders differ (requiring tag translation). Destructuring a box/node frees its block before the arm runs (e.g., list `len` stays in 1 frame), unless a program provider observes the release.

The analysis takes a `let` name for a loan into this frame unless its value leads out
of it on every path ([arm_names.lyr](arm_names.lyr)). These values do: a text literal,
a text at the top level of a unit, a name of a loan, a slice or a text that does so
itself, a call that lends nothing of this frame, if it names a declared function that
gives a `ref` or a text, or an operation that gives a part of a text, and a `match`
whose arms all do. So if `w` is an input, `let a := w; go (n - 1) a` does not wait
because of `a`. The other conditions above still apply. The analysis does not look into
any other call, as of a local function, a block, a constructor as in `some w`, a name
for an array or a record of loans, or what a `mut` place holds. A call that gets a name
for one of these waits, except in a frame without places and owners, where no argument
is asked for its loans.

### Explicit numbers at a call

In `sizes 2 1 [4, 5, 6]` the array length alone cannot give both `n` and
`m` in `array u8 (n + m)`. [Call matching](inst_match.lyr) takes the two
numbers from the checked arguments. For an input passed on by a caller,
look up its local binder and substitute the caller's index before closing
the callee's instance. A renamed input still has its own number.
See [the index cases](../.x/tests/types/indices/arguments.lyr) and
`explicit_sum`, `explicit_square`, `explicit_bound` and `explicit_forward`
in [the entry programs](../../tests/compiler/coda/next/entry_array_programs.txt).

### Places of a size that is an input

No checked term makes an array for a length that it computes. Each array in a pair such as `(size : nat, array u8 size)` starts with a closed length, so the longest one in the source is known before the first function is lowered. [sized_arrays.lyr](sized_arrays.lyr) turns the type into an array of that length and a count of the elements in use. It has the two words of a slice, always fits its place, and needs neither the region below nor `fail stack_full`. A function that takes `{n : nat}` or `(n : nat)` has one more instance for it, whose `n` nobody knows. A length such as `size + 1` is one that nobody knows, too, and its array has a count of its own. Such an array has at most 4,096 elements. If they own something, the drop goes through those in use. A shared loan in a pair, as in `(size : nat, ref (array u8 size))`, is the address of the elements and gets its count where the pair takes it, or where a pattern opens a tuple such as `(size, xs)`. An array by value that only such a pattern opens moves into a place for the longest one there. Where a pair takes `box xs`, the block has room for the longest one and the count. A box that was made before has none, nor has another type, and the pair is `unsupported memory`. A tuple or an option of the pair is no such type.

The [frame check](type_walks.lyr) follows the element type of an array
whether its length is fixed or comes with the value. In
[`deep_counted_loan`](../../tests/compiler/coda/next/deep_programs.txt),
an element holds a slice of a local array. The caller must wait for the
next call to read that slice before giving up its frame.

Conversely, the slices in an array passed by value can all point outside
the frame while the array itself lives in it. If the next call takes a
reference to the array, its other inputs must leave that place intact.
The [array tests](../../tests/compiler/coda/next/entry_array_programs.txt)
exercise [this check](lent_records.lyr) in `sized_lent_input` and
`fixed_lent_input`.

A projection of an immutable tuple literal can close the length again.
The projected array then needs just its address, including for a length
of zero. If the selected value is a product, [the
lowerer](sized_rows.lyr) gathers its components in order, so the hidden
count of an earlier array cannot become a later field.

In `(h : nat, w : nat, rows : array (array u8 w) h)`, both dimensions
contribute to the required capacity. The outer array can have a fixed
length too. A row in a pair holds its elements and their count. The closed
row contains only its elements. Where the layouts differ, a loop moves
the live rows with the stride of each side. A loan needs the same element
layout on both sides. Projecting a loan to a known length keeps the
address and drops the count. If the height belongs to an inner tuple and
the width to an outer one, selecting the inner tuple closes just the width.
The loop then uses the stored height and leaves that count in place.
When a part moves out of a tuple, the end of the rest still goes by
the count of each array that stays (`sized_left`).

A `fin n` is a word in a tuple. When an array moves into or out of the
tuple, each index takes the width of its destination, even when the array
length stays fixed. Projecting a nested tuple can narrow the indices in
each row while the row keeps its count. Placing a counted array in a
tuple can widen them again. A previously made box still gives `unsupported memory`
when the index widths disagree.

Projecting `p.b` from `(n : nat, b : box (array T n))` to a closed length
gives `unsupported memory`. Unlike a loan, a box must return its block to
the exact power-of-two [size class](requests.lyr) used to allocate it.
The block holds `(array T most, u32)`. Dropping it as `array T n` can select
a smaller class even when the elements stay in place. The lowerer refuses
the projection even when the classes coincide, since another pair in the
module can raise `most`. Matching `let (n := _, b := box xs) := p;` keeps
the counted layout for the release. A box whose type stays the same can
still be projected. See the
`sized_boxed_` cases in [program_refusals.txt](../../tests/compiler/coda/next/program_refusals.txt)
and `sized_boxed_match`, `sized_fixed_boxes`, `indices_in_a_pair`, `sized_fixed_indices`,
`sized_index_rows`, `sized_parts`, `sized_boxed`, `sized_matched`,
`sized_lent`, `sized_matrix`, `sized_after_row` and `sized_partial_rows` in
[entry_array_programs.txt](../../tests/compiler/coda/next/entry_array_programs.txt).

The rest of this section is the design for an array of a computed length, a [step](coverage.md#what-can-be-built-now) that begins in the checker. Runtime-sized values (e.g. `array u8 n` per [ch. 10](../.x/spec/10-elaboration.md#runtime-indices), or sums/pairs/closures containing them) use a dedicated double-ended region behind frames tracked by two [worker](suspension.md#6-workers) words (lower/upper cursors):

| Case | Rule |
| --- | --- |
| Fixed lifetime size | Lower end; reset on scope exit |
| Resizable (`mut` holding `(size, array u8 size)`) | Frame holds handle `(addr, cap, size)`; bytes at upper end (grows `>= 2x`, marking old slot dead; trailing dead slots pop when end dies) |
| Result / failure payload | Callee drops locals, compacts down to entry lower end, resets cursor |
| Owned arg (ordinary / tail) | Ordinary passes address; tail stages all args in parallel above `max(lower, dest_end)` |

Parallel tail-call swap (preventing sequential `copy` clobbering `a = [1, 2], b = [3, 4, 5]` into `[3, 4, 5, 3, 4]`): (1) evaluate args, save addresses/sizes, compute aligned destination offsets with overflow checks; (2) check disjoint staging range fits below upper end minus cleanup reserve (else [full-room](#the-address-of-a-frame) edge before ownership transfer); (3) copy args to staging, drop remaining caller owners, move staged values to final slots, fix addresses, release scratch and vacated upper slots without double-dropping (charge scratch to [bounds](coverage.md#bounds)). Five spare bytes succeed (`[3, 4, 5, 1, 2]`); four fail cleanly before mutation (fixed control: `frame_swap_widths` in [frame_programs.txt](../../tests/compiler/coda/next/frame_programs.txt)).

* Doubling bounds single-place upper-end waste to `< cap`, though nested outer growth can pin inner slots until the outer place ends. A 20,000-random-program model confirmed zero overlap and empty final stack (catching dead-entry leaks).
* Size checks precede writes and use the [full-room](#the-address-of-a-frame) edge even outside cycles ([#3575](https://github.com/lyren-lang/lyren/issues/3575)). Cleanups take values in place without allocating (or reserve `max` destructor/`defer` dynamic size upfront; uncomputable cleanup sizes are refused). Machine stack stays bounded. [States](suspension.md#3-the-state-of-a-computation) allow dynamic sizes derivable from captures only (else refused; use a `vec`).
* Hand-written test nested 400 places (1..400 bytes) cleanly and cleanly tripped the failure edge at 700 (not testing upper end/tail calls).

#### Replaying the swap

Hand-written module testing preflight and staged 5-byte swap (`a` len, scratch bytes -> `refused, b0..b4`; fixed controls `frame_turn_small`/`frame_swap_widths` in [frame_programs.txt](../../tests/compiler/coda/next/frame_programs.txt)):

```json
{"version":1,"memory":1,"data":[[0,"0102030405"]],"exports":["swap"],
 "functions":[{"name":"swap","results":["i32","i32","i32","i32","i32","i32"],
 "blocks":[
   {"args":["i32","i32"],"body":[["const","i32",0],["const","i32",5],
     ["lt_u",3,0],["lt_u",1,3],["or",4,5]],"end":["switch",6,[[0,1]],[2]]},
   {"args":[],"body":[["sub",3,0],["add",3,7],
     ["copy",3,0,7],["copy",8,2,0],["copy",2,3,3]],"end":["jump",[2]]},
   {"args":[],"body":[["const","i32",1],["const","i32",2],["const","i32",3],
     ["const","i32",4],["load8",2],["load8",9],["load8",10],["load8",11],
     ["load8",12]],"end":["return",6,13,14,15,16,17]}
 ]}]}
```

Check with [evaluate](../../coda/graph/README.md#run-a-module) before and after `optimize all`: `100 swap 2 5` -> `return 0 3 4 5 1 2`; `100 swap 3 5` -> `return 0 4 5 1 2 3`; `100 swap 2 4` and `100 swap 6 5` -> `return 1 1 2 3 4 5`. Replacing the three copies with `["copy",2,0,7],["copy",7,2,0]` reproduces sequential clobbering (`return 0 3 4 5 3 4`).

## 4. Requests

Behind frames sits the `8 * 2^k`-byte free-list heap (headerless by default since droppers know [layout](../.x/spec/26-destruction.md#storage-obligations); cursor + per-`k` free lists live in fixed words before frames; `0` = empty): (1) ask provider (`arena` counts slots non-reclaimably per [25](../.x/spec/25-placement.md#destination-passing); `vec` matches [evaluator](../interpret/storage.md#vecs)); (2) pop free list or bump cursor with overflow checks; (3) on either refusal, roll back provider count and yield `oom` (`err (x, oom)` on `push`); (4) drop pushes block onto its free list. `vec` allocates new buffer before freeing old ([43](../.x/spec/43-operations.md#reserve-and-relocation)). Small size classes never coalesce (`<= 50%` internal waste + per-class high-water mark up to 64 KiB).

### Large blocks

In a program each block above 64 KiB is a run of units of 16 KiB. [pages.lyr](pages.lyr) has
the tables for them, [pages_rt.lyr](pages_rt.lyr) the functions and
[buffers_rt.lyr](buffers_rt.lyr) the growth of a vec. Small blocks take their memory from
there too, 1 MiB at a time in a large heap.

- **Free runs join.** A block that comes back becomes one run with the free ones beside it.
  So two vecs that grow in turn leave no block behind for each size that they had.
- **Growth.** `rt_buffer_grow` keeps a buffer whose block has room, or takes free units
  behind it. Only otherwise the items move. Moving frees the old block 1 MiB at a time, so a
  vec has its pages once and not twice. The capacity is always the number of slots that the
  [specification](../.x/spec/43-operations.md#reserve-and-relocation) requests, also if the
  block has room for more.
- **Pages go back.** Linux (`madvise`) and macOS (`mmap`, since its `madvise` promises no
  zeros) get the pages of free runs back. 1 MiB may stay. If a program asks again for a run
  that went back, it works in rounds. Then up to twice that run stays, 32 MiB at most, so
  such rounds make no more calls of the system. A module without a system keeps all pages.
- **Limits.** A native program has 32,000 pages, 2,000 MiB, and one vec can have nearly all
  of that. Unused pages cost nothing. The file of an x86-64 program asks for 256 MiB, and
  its [start](../../coda/arch/x64/linux.lyr) maps the others with `MAP_NORESERVE`, as Linux
  would not start a program that asks for more than the machine has. Texts and boxes still
  have 128 MiB at most. Programs whose container addresses [hold a number](#drops-without-recursion)
  keep 4,096 pages.

- **Small heaps.** A module with 16 pages or fewer has no units. It keeps the lists of all
  classes, and every byte behind the frames is for blocks. Who states so few pages counts
  on them: `lyr fuzz native` fills two pages up to the last 320 bytes. With more pages, up
  to 16 KiB in front of the first unit and 16 bytes for each unit are lost. Small blocks
  take their memory from the units too, so a single vec can double once less in a heap of
  little more than a power of two.

A program whose blocks all have fixed small sizes has none of these functions.

### Other providers

The target [provider dictionary](../.x/spec/25-placement.md#providers-in-a-program) has `reserve` and `release`. Use direct calls for a known provider. For a closed set of providers the planned lowering can use `(tag, addr)` and a unit-wide `switch`.

* **Request/Release**: layout `(size, align)` (`arena` takes 1 slot + free-list block); release reaches the allocating provider ([26](../.x/spec/26-destruction.md#storage-obligations)) via `vec` header or a unit-wide prefix word on non-`vec` blocks.
* **Align > 8**: over-allocate by `align`, align up, store raw start before payload.
* **Arena reset**: in units with reset plus `no_drop` or `rc`, link arena blocks doubly in [headers](#headers) so reset reclaims unleaked/cyclic leftovers.
* **Renewal / capacity / returned provider**: providers may grow in place; capacity overflow fails before multiplication ([43](../.x/spec/43-operations.md#reserve-and-relocation)); returned providers use destination passing for their counter.

### Headers

Unit/type-determined words preceding the user address (innermost to outermost, invisible to views): (1) destructor-consumed mask, if the type is in a [cycle](#drops-without-recursion); (2) arena prev/next links (if unit has reset + `no_drop`/`rc`); (3) provider word (if unit has user provider); (4) raw block start (`align > 8`). Types needing headers with user providers (or exact-slot `vec`s) are refused. [#3598](https://github.com/lyren-lang/lyren/issues/3598) decided that a private header may not [enlarge a request](../.x/spec/25-placement.md#what-the-provider-observes), so such a lowering has to keep that state elsewhere.

### Operations on raw blocks

`mem.reserve` yields `owned_block` `(addr, layout, provider)` whose drop only releases (ended by `mem.release`). Pinned places (e.g., [polled states](suspension.md#3-the-state-of-a-computation)) are never copied; the checker rejects moves/vec growth and lowering refuses any encountered move.

### Counted owners

`rc` and `arc` make one block `[strong, weak, payload]` per payload, see [counted.lyr](counted.lyr): two 32-bit counts, and the payload at byte 8 or at its own alignment if that is more. A handle is the address of the block. All strong handles jointly hold 1 weak count. The last strong one drops the payload, with its [destructor](#destructors), then gives that count up; whoever takes the last weak count frees the block, so a weak handle inside the payload never frees it underneath. `clone`, `downgrade` and `upgrade` check their count before they change it and fail with `out_of_range` when it is full. A handle that is made for one operation ends right behind it, or at the end of the enclosing expression if it uses a loan of the payload. The checker records [where each loan ends](../elaborate/loans.md#owners-without-a-name).

In a program with [workers](suspension.md#6-workers) `arc` counts with atomic operations: a comparison for one more handle, and an `acq_rel` subtraction, so the last handle sees what others wrote before it drops the payload. Elsewhere, and for `rc`, the counts are plain words.

## 5. Drops

### Who owns

The checker marks each use that moves a whole captured local or takes
a field out of a local. `next_coda` reads those marks from
[`M`](../elaborate/requests.md). The evaluator and generator get them
from `E`. The absence of a mark does not establish a loan.

For an owned field move, [parts.lyr](parts.lyr) requires a mark on the
selection and follows its base binding to the drop entry. It removes
only the leaves of that field. Cancellation before the move drops the
intact local. After the move the new owner and the remaining fields
drop separately, as in
[`req_checked_fields`](../../tests/compiler/coda/next/moved_programs.txt).

Each scope tracks a reverse-drop list of request-owning values (and `defer` / destructor types; frame-only values need no entry unless containing owned fields): bindings, owned inputs (transferred on call), and pending temporaries push entries; moves/returns end entries (partial field moves keep remaining fields); branch-conditional moves add a join-block drop flag ([a value](frames.md) in most functions); assignments evaluate, store, then drop old if live and reset flag in place; `no_drop` suppresses / `into_inner` restores an entry; `with defer e` adds an exit action (suspending `e` becomes a [state point](suspension.md#4-scopes-and-cancellation)); unconsumed linear values at exit refuse the unit.

Per-type drop functions run any destructor (taking live parts owned—never a holed loan—and returning/recording partial-consumption masks via [header](#headers) masks; destructors cannot fail/suspend and count in `D`), drop remaining fields in reverse order, and free the block.

### Destructors

[destructors.lyr](destructors.lyr) finds the `drop` of each nominal record or type that `new` makes. The parse filter plans the calls for a local or an input of such a type. An owner in an option, a result, a tuple, a box, a vec or a node has no name, so `rt_drop_<k>` of its type calls the destructor.

- It takes the whole value. Arrays and integers above 1,024 bits in it move to the frame of the destructor, as for any other call. Inside of it, the type stands for what is under it, so its end gives those blocks back and never calls it again.
- A [guarded record](../elaborate/owned_paths.md#return-and-branch) lives in
  a frame place with one flag for the destructor. A move of the whole record
  clears the flag. A [field move](parts.lyr) reads the checked projection
  and clears only its storage. A [box drop](drop_emit.lyr) skips a zero
  address. Even after the [last box](../../tests/compiler/coda/next/guarded_programs.txt)
  moves, cancellation must still run the destructor on the live fields.
- A pattern `file n` copies `n`. The whole ends with the scope of the arm. The checker lets no owner move out of there.
- What a pattern does not name stays in the value until the names are gone.
- The filter plans a call in front of which a step can fail as a match on the outcome. Its
  second arm ends the owner and raises the error again, whichever of several it is. The
  calls that it plans for the elements of an array are left out, since the drop of the array
  makes them in the same order.
- A destructor can log, so its place is visible. A function with such an owner that is still live makes no tail call. The arguments that wait below the frame of a tail call would also lie where a destructor has its own. A loop that keeps such an owner over its last call is a recursion then. The same holds for a last call that lends a place of the frame.
- The last strong handle runs the destructor of a record payload. Inside the destructor, a layout over the record keeps its fields available for cleanup without calling the destructor again. A sum still has planned calls only.

When `main` returns a [result with an inline owner](../../tests/compiler/coda/next/owned_cleanup_programs.txt),
the wrapper runs the drop of the active arm before writing `value`. Both
arms must be built from `bool`, `u32`, unit, products and `new` over
these types. All the words needed for display remain in the return
values. For example, a cancelled child can leave `err (file 2)` for the
wrapper. It prints the destructor's log before that result, once.

An unhandled failure of `main` can carry the same types. Its
selected arm drops the owner before reporting the failure on stderr
and exiting with status 1. Inactive arms have no drop. The result
registers still hold all the words needed to print the failure.

Other returned owners and owned failures that need storage after the drop give
`unsupported memory`. So do an owner that a library gets from its
host without making any, and a type under `new` with an array or a cell in
line.

### Drops without recursion

Because [chapter 31](../.x/spec/31-cost.md#stack-capacity) bounds destruction stack, a type that holds itself (recursive sums, cycles via `box`/`vec`/`rc`/`arc`) drops in one loop, see [owner_trails.lyr](owner_trails.lyr). The loop goes on through a strong handle only if it is the last one. Captures, [packages](#6-instances) and [states](suspension.md) are not in the loop yet.

A *container* is a block or a vec element. A *way* is a handle in it that leads to a container of the same cycle. The loop holds the address of its container and a *trail*: the address of the container above plus the number of the way taken there, or 0 at the end.

- Going down writes the own trail over the followed handle, which nobody reads any more. For a vec that is the provider word, and the length word counts the elements left. So a drop needs no header.
- Tags stay as they are and are read again on the way back, so alternatives share numbers. Only an option has its tag in a handle, and there it is not read, since `none` has no way.
- Nothing in a container drops after its last way. So its block goes back first and its trail passes on. A list writes no trail at all.
- Numbers use the bits that are 0 in each address. If there are more, the address moves up by 4 bits, which gives 64 numbers in the 4,096 pages of a program. A type with more ways is refused.
- Owners outside of the cycle start one loop per field or vec element. Fields outside of the cycle drop via calls of bounded depth.

Fields drop in the order of a recursive drop. Only the block of a last way goes back earlier, which no program sees. Owners with a [destructor](#destructors) in the containers end in this order too. The destructor of a type inside the cycle itself has two functions. One has only its body and leaves what the value holds. The loop calls that when it comes to such a value, before it goes down into its parts. The other one calls the first and then drops the parts, for a value that a name or another drop function ends. A record with parameters has these two functions for each set of arguments. The body can move a field, as `close s.v` does. Then its function also gets the address of the value and [clears what it takes](taken_fields.lyr), and the drop of an empty field does nothing. So the other fields still end in order, whichever way the body went. A field whose empty form would not do is refused: one with a destructor of its own in line, a counted handle, a node, or an option that takes a spare code of its payload for `none`. Zero bytes are `some` of an `option (bool, box u32)`, whose `none` is the code 2 of the bool, and `none` of an `option (box u32)`, which has a tag. Unlike the [generator](../generate/program.md) (which defers child drops until reuse), eager drops run destructors at `drop x` ([21](../.x/spec/21-resources.md#usage-and-lifetime)).

## 6. Instances

Starting from `main` (or library exports), the [worklist](instances.lyr) specializes reachable declarations in discovery order (unused code like [inst_dead_code](../../tests/compiler/coda/next/instance_programs.txt) needs no instance; identical code merging awaits [ch. 32](../.x/spec/32-toolchain.md#optimization-budgets)). Each instance key includes: declaration, resolved type args (minus aliases/regions), build-time type numbers (runtime numbers get a [description](#types-without-an-instance-of-their-own)), canonical effect failures ([21](../.x/spec/21-resources.md#typed-failure-composition)), effect operations/non-returning ops ([links](suspension.md#links)), static interface evidence ([18](../.x/spec/18-interfaces.md)), erased `0`-quantity params ([10](../.x/spec/10-elaboration.md#checking-relevance); effectful args still evaluate), and statically known function-input code ([28](../.x/spec/28-computation.md#functions)).

A pre-pass over the *use graph* detects growing cycles (e.g., `(a, a)`, `box a`, closures) and excludes those type params (using descriptions) and function params (using values) from keys.

Coda does not yet lower `dyn` packages, including packages of functions.
[Chapter 56](../.x/spec/56-dynamic-dispatch.md#cost) gives a handle two words,
the address and a reference to a constant record. A call takes one load and one
indirect call. When the compiler knows the type, it calls directly and the record
goes away. Dropping an owner runs the hidden destructor.

### Functions as values

A finite set of closures can share a tag and space for the largest set
of captures. In [`fn_containers`](../../tests/compiler/coda/next/closure_programs.txt)
an array stores several functions. The interpreter and Coda both give 224.

A closure can also take another function of its own kind. When that
function stays in its caller, Coda can lend the tag and the address of
the captures. The bytes stay in the caller's frame even when ownership
passes to the callee. The call keeps the frame, so it cannot be a tail
call and the stack check bounds recursion.

A record, tuple, option or result of functions that comes by value has no place
that could keep a closure of the caller. A closure that takes such a record
along, or that is passed beside it, therefore leaves its captures in the frame.
[`dictionary_in_lambda`](../../tests/compiler/coda/next/deep_programs.txt)
does so with implicit dictionaries.

In [`made_by_recursion`](../../tests/compiler/coda/next/program_refusals.txt)
each call returns a closure that holds the previous one. The interpreter
gives 16. Coda reports `unsupported memory` at `| x -> f x + n`. No fixed
capture size covers every depth, and returning the address of a departed
frame would leave a dangling loan. The same restriction applies when a
self-referential closure escapes into a cell, block or task.

[Chapter 28](../.x/spec/28-computation.md#functions) rules out hidden
allocation. It requires explicit storage, a lifetime and operations to
call and drop an open package. For example, `box (dyn (a -> b))` owns a
[package of a function](../.x/spec/56-dynamic-dispatch.md#functions).

Polymorphic function inputs (`({a} -> a -> a)`) that a call names get
[copies](links.md#functions-that-work-at-many-types). Coda refuses the
others because they need type descriptions for each alternative.

For a declared function, [preparation](local_functions.lyr) turns
`(add x) y` into `add x y` before planning frames when the prefix holds
plain scalars and the remaining arguments exactly fill the call. These
scalars include fixed integers, booleans and ordinary 16-, 32- and 64-bit
floats. If another partial application follows, it can join the prefix
when all additional captures are also plain scalars. So
`(((digits 1) 2) 3) 4` makes the same direct call as `digits 1 2 3 4`.
A prefix stored before its last call can still need an environment.
The same joining rule applies to `let f := add x; f y` when the call is
the only remaining step and its arguments do not use `f`. In both cases
the arguments run once in order without a wrapper or an environment.

When a top-level constant holds a prefix of numeric or Boolean literals,
each call can take a copy of the function name and those literals.
Parentheses around a literal do not change this rule. A negative numeral
keeps both its sign and its digits, including the sign of floating zero.
An input can also name such a literal through up to 128 constant definitions.
The copy keeps the original binding and type even when a caller uses the
same spelling for a local. The
[constant cases](../../tests/compiler/coda/next/many_programs.txt)
compare these paths with direct calls before optimization. A call can
follow up to 128 constant definitions, including aliases, to find the
prefix. For example, after `let f := digits 1`, `let alias := f` and
`let g := alias 2`, the two calls in `g 3 + g 4` pass different last
inputs. Neither call changes the definition of `g`.
This avoids a chain of closure dispatchers that can look recursive to
frame planning. An input that needs computation keeps the closure path.

A [local prefix](local_prefixes.lyr) holding plain scalars can serve several calls. For
`let f := add x` followed by `f (f y)`, the binding holds the value of
`x` once. Both calls pass that scalar directly. With more inputs, as in
`let f := digits x y`, the original binding holds the first and new
bindings hold the rest in order. A call gets a fresh use of each
binding, so an effect in `y` runs once even for `f (f z)`. Preparation
checks that the new nodes fit and walks at most 128 tree nodes in the
remaining steps before rewriting any of them. Every use must
head a plain call. If it takes fewer inputs than remain, each newly
held input must also be a plain scalar. For example, `let f := digits 1`
followed by `let g := f 2` stores 1 once and builds `g` from the declared
function with both integers. Up to 128 aliases, each naming
the original binding or any earlier alias, can share those inputs.
Each pair of parentheses on the right also spends one of those steps.
An intervening scalar binding can stay between aliases if the walk
finds no use of the prefix or its aliases in the value. Its binding
and the nodes of its value count toward the same limit. For example,
in `let f := digits x y; let z := seen 3; let g := f; g z`, the call
to `seen` runs once after both captures. A call of `f` in place of
`seen` ends the alias scan. The ordinary use check starts after the
last alias, so it also checks any trailing scalar bindings.
A signature as in `let g : u32 -> u32 := (f)` must preserve the
original calling convention, including failure and suspension results.
An effectful block such as `(log "alias"; f)` stays in place.
For `let g := f` followed by either `let h := g` or `let h := f`,
calls to any of `f`, `g` and `h` use the same captured
values. Check every use by binder before dropping the aliases. If any
name escapes, keep the bindings.
Plain parentheses around the callee, as in `((f)) 3`, cost one step
per group in the scan. The arguments follow the outer group. A block
such as `(log "callee"; f) 3` keeps the closure path and the log.
The [grouped cases](../../tests/compiler/coda/next/many_programs.txt)
compare the modules for aliases and computed inputs against direct
calls, and check the order of effects.
A nested function, a use as a value, a pipe
or an incomplete scan keeps the closure path. In `z |> (digits x y)`, for
instance, `z` must run first.
[Suite 75](../../tests/compiler/coda/next/partial_programs.txt) compares
the unoptimized modules byte for byte and checks evaluation order.

For [#232](https://github.com/lyren-lang/lyren/issues/232), use the
`direct_sum` and `immediate_sum` sections with the
[program request](README.md) and the same `aarch64_macos` lowerer.
At `cef2a692a2` on Darwin arm64 with the packed lowerer (tool ID
`f6342da17362`), before optimization, the direct call
took 556 bytes of Wire v2 and 1,678 bytes of Mach-O. The immediate prefix
took 652 and 2,637 bytes, respectively. Both now produce the direct bytes.
At `2a876654ac`, the `named_sum` section (`let f := add 13; f 29`) still
took 652 and 2,637 bytes with the same lowerer. It now produces the
same 556 and 1,678 bytes as `direct_sum`. At `df5a6e40a1`, `named_nested`
took 660 and 2,665 bytes. It now matches `direct_nested` at 560 and
1,718 bytes. With the same lowerer, `alias_pair_reuse` took 700 and
2,725 bytes at `ffd9d17060`. It now matches `direct_pair_reuse` at 584
and 1,758 bytes. The comparison measures module and object sizes.

### Values that can fail

In a program whose function values are single words, a value may fail ([fail_values.lyr](fail_values.lyr)). A call of one gives a tag and the shared columns, as a call of a declared function does. A program takes that form once a function that can fail is a part of another value or comes from a call, as a future does. The function that selects the callee has the row of the call, and an arm whose callee fails with less brings its tag and columns to that. A callee that is known where a function is called still makes an instance and is no value.

The row of such a call comes from the type of what is called, so no letter may hide a failure. The checker marks an argument with what is known of the letters at that moment. Lowering takes the type of an argument that holds functions from the argument itself, and that of a generic function from its place ([wanted_types.lyr](wanted_types.lyr)): an input or a name whose type has no letters, also through a tuple, an array, an arm or the constructor of a sum. A `match` has the type of an arm that may fail with all that each other arm may. A declared function that can fail and is named as a value makes the function values of the program single words. So do a `match` or a scope that gives a function that can fail, a lambda that takes one or that can fail and is called at once, and a constant that holds one. The alternatives of a `match` and of an array get the settled row of the whole first ([joined_rows.lyr](joined_rows.lyr)). What a clause calls can also be another expression, such as a `match` or a part of a record, whose type then says how the call fails. The type of a clause that gives a function comes from its body. The arguments of a call in it count with all functions that their types hold. A clause that gets more inputs than it takes hands the later ones to the function that it gives ([known_over.lyr](known_over.lyr)). A copy of a generic function for the types of a call has the rows of the inputs, or its letters where an input does not show its row ([given_rows.lyr](given_rows.lyr)). Where neither tells the row and a value of the program can fail or [stop](suspension.md#states-on-one-worker), it is refused with `unsupported effects`. An instance for a row with `async` is another one than that without it, since a function that can stop gives a tag too.

### Functions that own

A lambda takes along each owner that its body uses up and is lent the others. A partial application, a `lazy` input included, takes every input that it got. In a unit with such a function, each function value counts as an owner: it is an entry of the [drop list](#who-owns), and a call takes it away from its place, also when it fails. [closure_owners.lyr](closure_owners.lyr) looks for them before lowering, and other units keep the shape of their function values.

- The environment begins with the tag. The code of the function takes over what lies behind it. The drop of a value that nobody called switches over the tags of its type and drops the captures, the one that the body uses first last.
- An owner that is only lent stays with the scope around. The body cannot give it away, which is refused with `unsupported memory`. Likewise, `lent_past_let` in [lent_elements.lyr](lent_elements.lyr) refuses a partial application that borrows a temporary with a custom destructor or lock guard, since keeping that temporary on the maker's drop list would delay cleanup past a completed call.
- A place that the body writes or lends goes in as its address, like an input of type `mut`. So a function value can give the place, as `| _ -> mut x` does. Where only a letter tells that the result is a loan, as in `pick x`, the value is refused. An array that it writes does as well, and so does a record that holds a vec, also if the body only reads it. A record of numbers and arrays that the body only reads goes in as its contents. If the body also uses the owner in it up, the closure owns that one and gives it a place in its own frame ([closure_writers.lyr](closure_writers.lyr)).
- The unit has no [P2](../../coda/graph/references.md) pairs, whose words do not tell a drop what the environment holds.
- A [known callee](known_callees.lyr) has no value, and its name stands for its environment. That word has the type of the function wherever it goes: whoever takes it along owns the environment, and a drop goes directly to the code for its tag. A function that holds two function values of its own type has no such way, and its drop is refused with `unsupported recursion`. There is one environment for each name, also where a lambda that cannot fail goes to an input that allows a failure.
- A call takes the environment before its arguments run, but after the input of a pipe. If an argument fails, the function thus ends first ([`capture_callee_first`](../../tests/compiler/coda/next/capture_programs.txt)).

For `future (future work)`, [futures.lyr](futures.lyr) binds the inner
future in the frame that builds the outer one. The outer future owns it
until it returns it. Neither body runs at construction. The generated
bindings for captured fields can move with the inner future. A prefix
such as `give_turn ()` stays in the outer body. If that prefix uses or
binds locals, the compiler leaves the tree alone because constructing
the inner environment may depend on those locals.

For a sequence ending in a future that captures such a local,
[returned_futures.lyr](returned_futures.lyr) reserves aligned space after
the outer captures. It moves the local only when the outer body reaches
that expression. A failure or cancellation before the move ends the local
in the outer frame. After the move the inner future owns it, even if it
never starts. The reserved space cannot keep a loan of the poll frame alive.

When a named outer future can fail, [known_callees.lyr](known_callees.lyr)
lowers those generated bindings before registering the outer function.
The outer await then has its own failure row. A failure drops the inner
future without polling it. For a choice between futures, the dispatcher
compares failure rows at each arrow and uses the row of the current call.
An over-application whose first call needs a failure tag stays unsupported.
See [returned_futures.txt](../../tests/compiler/coda/next/returned_futures.txt).

See `capture_nested_field_prefix` and `capture_outer_field_failed` in
[the capture tests](../../tests/compiler/coda/next/capture_turns.txt).

### Functions that a call makes

An environment lies in a frame and may not outlive it. So a function whose result holds functions that it makes, as `map f source` of an iterator does, has no body of its own in a program: [inlined.lyr](inlined.lyr) lowers it at each call, as if a `let` bound its inputs. What its functions capture then lies in the frame of the caller, who does the same if its own result holds them. A pipeline of stages thus takes a fixed part of one frame.

- A maker is one with a lambda, a partial application or a call of another maker in its body, and with a function in its result.
- `log`, `print` and `println` have no declaration. As values they are lambdas that write their input ([word_values.lyr](word_values.lyr)). So are scalars such as `u8` where the checker marks a use (a binder of that name has no mark), members such as `str.len`, and constructors of sums that hold themselves, whose values ask for a slot.
- `(_ - _) x` names a function of the second operand. The checker types the call alone, so [named_operators.lyr](named_operators.lyr) gives the clause behind the name its types before anything else reads it.
- A constant whose type holds functions is made again where it is named, so what it makes lies in the frame there.
- [full_inputs.lyr](full_inputs.lyr) rewrites the tree first, so that a function gets all of its inputs at once where it can: `(f a) b` becomes `f a b`, and `| x -> (| y -> e)` becomes `| x y -> e`, also through the arms of a `match`. A maker that calls itself or is a value takes the later inputs too. An input that owns something can be followed by later inputs only if each use of the maker is a call with all of them ([full_uses.lyr](full_uses.lyr)), since a kept function would give the owner away at each call. `(match m with | p -> f a) b` becomes a `match` whose arms are `f a b`. A call of a function value with too few inputs becomes a lambda that takes along what it got.
- Nothing moves over an arrow with an effect, a `let` that does work or a lent value that ends with the call. A maker that calls itself or is called as a value and keeps such a step has no fixed place for its functions. The next paragraph says what it does.
- A tail call that passes functions on stays one as long as the frame holds no environment. They then come from an input, whose places outlive it. A call that passes a function of its own frame waits for the answer, so a recursion through it takes a frame for each turn ([frame_scan.lyr](frame_scan.lyr)). The same holds for a call of a known callee whose own environment lies in the frame.
- An input `ref t` takes the words of a `t` without places, owners and loans, so a tail call can pass a place of the frame there (`lent_words_in_last_call`). A record with more than eight words is the exception, since its input is [an address](lent_records.lyr). `arc.view a` and `rc.view a` of such a record are the address in the block of the handle, and `let r := arc.view a` only names it (`count_views_large_record`). A last call that lends a new one, as `go (ref (make x)) (n - 1)` does, waits like one with `mut`, and a loop of such calls needs a frame for each turn (`last_call_lends_a_record`). It stays in one frame if it takes the record by value or hands an input `ref` on.

A maker that keeps a body of its own returns its functions as it returns an array: the caller has a room for the result, with a slot for the environment of each function in it, and a failure that holds functions takes theirs along ([moved_envs.lyr](moved_envs.lyr)). No caller knows how large the environment behind a function is. So `coda_lower` lowers such a program twice. The first time measures the environments, and the second gives every slot the size of the largest, up to 512 bytes. A program that needs no such room is lowered once. These stay refused with `unsupported memory`: a larger environment, a function value inside of an environment that leaves, and a captured loan of a place that ends with the frame. The checker accepts the last where the body only reads a copyable part, but here the function holds the loan. A library is refused for the loan too. See the `left_` rows of [capture_programs.txt](../../tests/compiler/coda/next/capture_programs.txt) and of [program_refusals.txt](../../tests/compiler/coda/next/program_refusals.txt).

### Functions that outlive a block

In `let f := (let n := 40; add (box n))` the partial application lends a box of the block, and `f` reads it later. The checker and the evaluator take that. So a program puts the steps of such a block in front of the `let` ([kept_blocks.lyr](kept_blocks.lyr)), and what they make lasts as long as `f`. This happens if the block gives a function and some value in it is a loan, a provider or a handler. Names keep their meaning, as the tree says which binder each one has. A program that has a destructor, a guard or the end of a channel could tell that an owner ends later, so there the block stays and such a function is refused.

### Types without an instance of their own

Growing polymorphic recursion (`nest a` -> `nest (a, a)`, `wrap (n - 1) (box x)`) or runtime-sized type args (`array u8 n`) compile once with a runtime **description** `(size, align, copyable, drop_depth, ctor_tag, part_desc_addrs, numbers)`. Callers construct compound descriptions in-frame; copy/drop switch over finite unit constructors; values pass by address in the [runtime-sized region](#places-of-a-size-that-is-an-input); evidence passes as [lent](#functions-as-values) function values; `drop_depth` feeds caller stack checks; escaping closures/packages copy needed descriptions with relative offsets (making their size runtime-determined).

### Several units

Whole-unit lowering is required for closed `switch`es and monomorphization, while type-checking stays modular via [interfaces](../.x/spec/34-artifacts.md) and instance keys enable caching. A program that is too large for that is [built in objects](separate.lyr), whose places in memory the driver knows before, and [`coda_link`](link/main.lyr) joins them. Linking what other builds made awaits a calling convention and relocatable flat data ([gap 3](../../coda/.x/spec/overview.md#10-what-is-missing-for-all-of-lyren)). By [chapter 32](../.x/spec/32-toolchain.md#abi-and-storage-formats) only the members of one build share a memory.

## 7. Failures and memory size

Prelude failures (`zero_divisor`, `bounds`, `invalid_shift`, `out_of_range`, `oom`) become ordinary failures: results start with `tag` (`0` = `ok`, canonical failure tags, [non-returning op](suspension.md#what-a-clause-does) tags) + shared payload columns. `with attempt` builds right-nested sums; `check` remains only for checker-discharged proofs ([overview](../../coda/.x/spec/overview.md#5-duties-of-the-lowering)). Data `result` keeps its own tag (converting at `?`/`attempt`). `main` runs all drops, prints `main failed with <v>` to stderr (ordered after stdout via `send`) and exits `1`, or exits with `exit`'s code.

[Failure columns](failure_columns.lyr) carry an inline sum in the words of its widest
constructor, since only one is there: the tag, then the most words of 32 bits that a
payload has, then the most of 64. A float travels as its bits. A sum with a vector or a
function in a payload keeps its flat form. The way that succeeds has no more registers
or block inputs than that needs, however many constructors the sum has. The outer tag
still identifies the failure. Raising joins the words of all constructors, which are
zero but for one. A forwarding call maps the shared words into its own row after
cleanup, unless a payload lies in the frame of the callee. A handler restores the flat
form with zero in every inactive payload. Successful values and stored sums keep theirs.
See `payload_shared_word` and `payload_widest` in the
[payload tests](../../tests/compiler/coda/next/payload_programs.txt).

Memory page count lives in the module: none if unneeded, else [32,000 pages](#large-blocks) on Linux x86-64 and macOS and 256 MiB (4,096 pages) elsewhere, overridable via the byte after `P`. [Suite 75](../../tests/compiler/coda/next/README.md) requests small sizes (the [interpreter](../../coda/graph/README.md) stores at most 216 pages and allows at most 3,000,000 steps, with no stream 2 or imports).

## 9. Order of work

Steps 1 to 6 are in [Program mode](README.md), followed by
[steps 7 to 12](suspension.md#8-order-of-work). "Refused" names a row of
[program_refusals.txt](../../tests/compiler/coda/next/program_refusals.txt) or
[refusals.txt](../../tests/compiler/coda/next/refusals.txt). The acceptance column is the aim that a step was
given. Its tests are listed in the [suite guide](../../tests/compiler/coda/next/README.md).
There is no step for an ownership input. The passes of section 5 find every owner
from the tree and the marks in `M`, and [suite 93](../../tests/compiler/coda/next/entry_refusals.lyr)
checks a partial move through them. The bounds of loops come with the
[resource contracts](coverage.md#bounds) that read them.

| Step | Adds | Acceptance | State |
| --- | --- | --- | --- |
| 1 | Section 7 failures, `exit` (`send`/`stop`) | Prelude failures match generator text/status; `attempt` catches them | Done |
| 2a | Layout + frame arrays/cells/`mut`/captures (tail recursion only) | `turn` runs 10M turns in 1 frame; Ch. 24 size/stride parity | Done. A `u24`, `u40`, `u48` or `u56` has its own bytes ([#8404](https://github.com/lyren-lang/lyren/issues/8404)) |
| 2b | Frame recursion | Deep array recursion takes failure edge without trapping | Done as [recursion beside frames](recursion.md): the program ends with status 3, or [fails](recursion.md#catching-a-full-stack) where the row has `fail stack_full`. Inferring that row needs [logical growth checks](../.x/spec/31-cost.md#logical-stack-charges) ([#10014](https://github.com/lyren-lang/lyren/issues/10014)) |
| 3 | Reachable instances + growing types/closures/evidence | Evaluator parity for multi-type/row/fn, growing recursion, dual dynamic-size pairs | Reachable instances done, also where the types of a recursion settle after at most 3 changes. Polymorphic recursion that grows with each turn and sizes known only at run time are refused (`poly_rec_direct`, `unsupported generic`) |
| 4 | Section 4 heap + box/vec drops + const providers | Vec alloc/drop loop outlives heap; arena OOM matches evaluator | Done for arenas. Other providers await [dictionary dispatch](#other-providers) ([#10015](https://github.com/lyren-lang/lyren/issues/10015)) |
| 5 | Cyclic drops, [destructors](#destructors) and [counted owners](#counted-owners) | 1M-node list, box-list, vec-tree drop in small room in recursive order | Done. Refused: `kept_wide_cycle`, `owner_shown_text` |
| 6 | Strings, with their [patterns](data.md#text-patterns) and the text library | Same reuse/OOM criteria as step 4 | Done: blocks go back, and a full text space or provider is `oom` ([#3566](https://github.com/lyren-lang/lyren/issues/3566)) |

Each step adds cross-checked cases (evaluator, Coda interpreter for small runs, native Linux for long/stderr runs), free-list leak checks after `main`, and negative controls for missed/double drops.

## 10. Differences and questions

| Subject | State |
| --- | --- |
| Interpolated `string` | [Ch. 14](../.x/spec/14-data.md) asks for `alloc, fail oom` ([#3566](https://github.com/lyren-lang/lyren/issues/3566), decided). The checker asks for them, and both a full text space and a full provider are `oom`. No room for the [digits](data.md) that `debug` prints still exits `3` |
| Heap full, arena not | Decided: `oom` ([#3567](https://github.com/lyren-lang/lyren/issues/3567)). A refused push answers `err`. |
| Step 2 vs. 4 order | Old [README](README.md) assumed call-end freeing (valid for frames, wrong for `mut` vec buffers outliving calls). |
| Room exhausted | [Ch. 31](../.x/spec/31-cost.md#depth-and-effects) names `stack_full` where no bound is proved ([#3575](https://github.com/lyren-lang/lyren/issues/3575)). Its [logical charges](../.x/spec/31-cost.md#logical-stack-charges) need implementation ([#10014](https://github.com/lyren-lang/lyren/issues/10014)). Functions that name the failure [have it](recursion.md#catching-a-full-stack). In others [recursion beside frames](recursion.md) exits `3` without cleanup, frameless recursion exits `2` (`Out of stack`), [work behind `k`](links.md#work-behind-k) exits `3` too, and dynamic-size exhaustion needs the same check. |
| Copying `nat` | The checker lets a number copy only where its range is known ([#3597](https://github.com/lyren-lang/lyren/issues/3597), see [numbers](coverage.md#numbers)). `next_coda` copies the word of a name that takes at most 60 bits (`exact_known`), also into a closure (`exact_captured`). For a wider one it copies the digits if something behind may use the name again (`exact_second_owners`), without a request to the provider in place (`exact_no_request`). A closure that leaves the frame has the digits [in its environment](exact_captures.lyr) (`exact_left_closures`), also where a guard bounds it (`exact_left_closure`). |
| `room` vs. `N` | Measure so suite 75 recursion depth does not regress relative to machine stack (`Out of stack`, exit `2`). |
| macOS | The [system](../../coda/graph/imports.md#services-of-the-process) side has `send`, `stop` and the bound of the stack. A board has no bound yet. |
| Large array arg | Staging copies bytes twice (count both in cost); loans copy nothing. |
