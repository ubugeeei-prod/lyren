# Source files of next_coda

[Checked Lyren terms in Coda](README.md#files)

The printer shares [runtime_marks.lyr](../generate/runtime_marks.lyr) with the
observer. Both consume validated text. Joining the UTF-8 scanner and pattern
search here exhausted the wide C0 instruction table after
[#8228](https://github.com/lyren-lang/lyren/pull/8228), since C0 counts unused
functions too. The line `--used` in [coda.files](coda.files),
[lower.files](lower.files), [command.files](command.files), [close.files](close.files) and [finish.files](finish.files) leaves them out of each
unit now, see [Room for next_coda](README.md#room-for-next_coda).

[parts.files](parts.files) lists the sources for the four stages in binding order.
Behind them stands [main.lyr](main.lyr) for `next_coda`, [lower_main.lyr](lower_main.lyr) for
`coda_lower` or `coda_command`,
[close.lyr](close.lyr) for `coda_close` or [finish.lyr](finish.lyr) for `coda_finish`:

1. [memory.lyr](memory.lyr) sets the 15 MiB arena budget.
2. [output.lyr](output.lyr) keeps what the module needs, such as its pages of memory and
   the room for frames, and validates and buffers names.
3. [subst.lyr](subst.lyr) substitutes types, indices, effects and known callees per
   instance, even for [marks](../elaborate/marked.lyr). [lambda_fails.lyr](lambda_fails.lyr)
   reads what a lambda fails with from its body.
   [staged.lyr](staged.lyr) goes over the tree before all else and gives the nodes of a
   `comptime` value the marks that the checker would have made. A clause that the value
   leads back to is copied for each use, since its letters may have other types there.
   [named_operators.lyr](named_operators.lyr) does the same for the function that `(_ - _)`
   stands for in `(_ - _) 7`, which the checker types without looking into it.
4. [extents.lyr](../compiler/layout/extents.lyr), [layouts.lyr](../elaborate/layouts.lyr),
   [layout.lyr](layout.lyr), [layout_load.lyr](layout_load.lyr), and
   [layout_store.lyr](layout_store.lyr) implement Chapter 24 layout queries
   (`mem.size_of`/`align_of`/`offset_of`, `layout c/packed/(align n)`), niche-encoded
   options, and compact in-memory loads, stores, and overlap-safe copies.
5. [types.lyr](types.lyr) checks and flattens supported types, sums, records and effects.
   Record counts and signatures share a tail walk after checking the first
   field. Fixed scalars contribute one typed word and units contribute none.
   Validation behind handles or arrows discards the count. Avoid quadratic
   P2 width checks on plain arrows with an empty tag table by testing the
   [condition](ref_plan.lyr) once. Still charge four frames per arrow and
   check effects and scalars in order. Other width queries can settle open
   bounds in tag comparisons or allocate fields in depth queries.
6. [instances.lyr](instances.lyr) and [inst_match.lyr](inst_match.lyr) implement the
   reachable-only worklist, monomorphic instance interning (`gi_<k>`), call-site
   type/index/effect/known-callee extraction, and growing polymorphic recursion detection.
   [applied.lyr](applied.lyr) guesses which constructor `f` stands for in `f a` from the
   outermost type of an input, and then compares the type of the instance with the one
   that the checker noted at the call. Where `a` is known and is not in that input, the
   guess is one type for any, as `(| _ -> option u8)` gives. A call whose types
   differ from both guesses refuses with `unsupported generic`.
   When summing structural sizes, fold numeric indices and nominal owners
   into the bucket key in binding order. An array in the first binding
   contributes its length. Skip later lengths because settling another
   index can allocate. Other types contribute zero. Equal types may have
   different addresses. Then fold each known callee's target id.
   Within a bucket, calls of [TCP connect](command.md#connections)
   also distinguish local retries, possible DNS lookups and
   [local errors](../../tests/compiler/wasm/command/rejected_calls.lyr).
   When all ordinary local dials use
   [one literal](../../tests/compiler/wasm/command/repeated_peers.lyr), each
   instance can pack the address once and take the port at run time.
   [Check every spelling](socket_lookup.lyr) even past the inline limit.
   Different spellings leave shared instances on the runtime parser.
   While preparing [groups](futures.lyr), mark calls in the bodies of
   direct and [saved children](socket_inline.lyr) in the empty edge table.
   The text scan skips these dials when counting sites. A join or race
   has its own waits, so
   [a dial before it](../../tests/compiler/wasm/command/before_join.lyr)
   can still inline. The [frame scan](frame_scan.lyr) reuses the table.
   For a word `a + 1031*b + 1031²*c` with `a` and `b` below 1,031, take
   `32*key + a + b³ + c` modulo 1,031. Cubing permutes these residues
   because 3 and 1,030 are coprime. It separates strides of 1,031 without
   cancelling the low digit at stride 1,030. The sum fits in a word.
   A pair of values below 32 fits without collisions, and a fixed suffix
   preserves distinct residues. Add the declaration to 31 times the key
   modulo 1,031. Compare full keys in insertion order so the first matching
   row keeps its id. A miss gives the empty link to fill once the depth
   and pool checks pass.
   The 32 constructor flags per declaration take four bytes.
   Each module gets a fresh arena. [S0 allocation](../.x/spec/s0/README.md)
   gives every link, queue flag and counter its initial zero.
7. [builder.lyr](builder.lyr) builds per-function SSA/CFG blocks (including `enter`,
   `room`, `leave`, `fill`, `load16`, `store16`).
   [value_lists.lyr](value_lists.lyr) reserves each prefix. Links in prefixes
   of at least three words let the last one collect all values in linear time.
   The tables above the builder in `f` survive `ir_reset`. In the
   [closure](closures.lyr), [frame](frames.lyr), [P2](refs.lyr) and
   [instance](instances.lyr) regions, each `_pos` counts bytes from
   the start of its region. Add the region base to get an address in `f`.
   The next region starts at the current base plus the region's byte count. C0 evaluates
   [computed values](../.x/spec/s0/README.md#computed-values) at each use. A local sum
   of table sizes lets the optimizer fold it without following every table address.
8. [wire2_code.lyr](wire2_code.lyr) renumbers their values and blocks in
   dominance-preserving emission order, and writes their bodies. Before that
   [wire2_unused.lyr](wire2_unused.lyr) takes out each instruction that only makes a value
   and whose value nobody reads. The last case of a `match` over all constructors is the
   default of its `switch`, so no block with a `trap` stands behind it.
9. [vec_copies.lyr](vec_copies.lyr) lowers `vec.repeat`, `vec.copy_within` and `slice.copy`.
   [requests.lyr](requests.lyr) implements the free-list heap of boxes and vecs
   (`rt_req_alloc`, `rt_req_free`, and `rt_req_class` from
   [request_classes.lyr](request_classes.lyr)), blocks of a wider alignment, and
   the pages of the module. A native [file view](native_maps.lyr) needs a request
   block even when the program allocates no boxes or vecs. An empty file still
   needs space for its view.
   [pages.lyr](pages.lyr) has the [large blocks](programs.md#large-blocks)
   of a program, which are runs of units of 16 KiB. [pages_rt.lyr](pages_rt.lyr) takes, joins
   and gives back these runs, and [buffers_rt.lyr](buffers_rt.lyr) lets the buffer of a vec
   grow, where it is if the memory behind it is free. `vec.shrink` gives the end of a block
   back there, and `rt_buffer_fill` makes copies of an item. [arena_pages.lyr](arena_pages.lyr)
   finds the functions whose blocks all end with them, [arena_ends.lyr](arena_ends.lyr)
   calls what opens and closes the heap there, and
   [arena_pages_rt.lyr](arena_pages_rt.lyr) gives these back at once, see
   [providers.md](providers.md#an-arena-with-pages-of-its-own).
10. [drops.lyr](drops.lyr) and [drop_emit.lyr](drop_emit.lyr) keep the owners of a function,
   the flags of those that only one arm moves, `box p` patterns and the drops of a failure,
   and emit one `rt_drop_<k>` for each type. An entry stands for a whole value, and
   [parts.lyr](parts.lyr) keeps up to 64 live bits in the last two words of an
   entry. Across branches a value with more than 32 leaves uses two frame flags.
   Test the high word first even if the low word is empty. A write after a move drops
   only the live leaves under the target. It sets their bits and those of the leaves
   it restores, keeping the other fields as they were.
   [counted.lyr](counted.lyr) keeps the two counts of an `rc` or `arc` block.
   [The refill cases](../../tests/compiler/coda/next/place_programs.txt) cover
   assignments inside and after a branch. An element
   that owns requests and moves out of an array refuses with `unsupported memory@<offset>`.
   A name that lost its value keeps its entry, since an assignment can fill the place again,
   also in one arm of a `match` only. `lower_lent` records [an owner without a
   name](../elaborate/loans.md#owners-without-a-name) on the drop stack. It ends
   with the borrowing call or at the expression the checker recorded in the marked
   image. Either way it stays on the stack for an earlier exit.
   [owned_types.lyr](owned_types.lyr) finds the types that own,
   [nodes.lyr](nodes.lyr) has the nodes of a [command](command.md#nodes) and
   [owner_cycles.lyr](owner_cycles.lyr) finds the types that hold themselves. Each
   declaration starts at most one search per module. Keep its answer in two bits. Every four
   declarations share a visit mask and the index of the last root to touch it. A new root
   ignores the old mask, so each search pays only for the parts it reaches. A type can lead
   to a cycle without belonging to it. Only cache the answer for the root.
11. [heap.lyr](heap.lyr) implements the flat-memory bump allocator, `cell`/`box` operations, and recursive-sum nodes.
   [layout.lyr](layout.lyr), [layout_load.lyr](layout_load.lyr) and
   [layout_store.lyr](layout_store.lyr) place values as chapter 24 says, and
   [frames.lyr](frames.lyr), [frame_slots.lyr](frame_slots.lyr),
   [frame_calls.lyr](frame_calls.lyr), [frame_scan.lyr](frame_scan.lyr) and
   [frame_graph.lyr](frame_graph.lyr) give each
   function its frame, move owned arrays and cells between frames, and find the `"room"` of
   the whole graph of calls. Once a function is lowered,
   [frame_places.lyr](frame_places.lyr) finds the small places that only loads and stores
   use, and [frame_values.lyr](frame_values.lyr)
   [turns them into values](frames.md). When a library or world uses frames, the tree scan marks each
   strongly connected component that contains a non-tail call between its members. Every
   member can reach that call and return along graph edges. No closed walk can leave the
   component. The scan borrows the heads, edges and search stack of the later Wire graph.
   Each walk of the tree stops at a name of another module, since
   [linked_names.lyr](linked_names.lyr) takes the declaration away that hangs behind it.
   Both traversals have 16,384 rows of 12 bytes for edges. The tree scan resets
   the edge count before Wire uses the table. Only the flags survive.
   A name from another module leads the scan into its whole
   declaration. It goes there once and copies the edges for each later use, unless that one
   lies deeper or they pass the limit. Both searches store the parent and next edge in the
   table so a long path uses constant host stack space. After the last function, use the
   space for depth-first search to index the function ids. Replace each call target with its
   row once, so the search, cycle checks and frame sums all use the same rows. [Suite
   75](../../tests/compiler/coda/next/README.md) checks intersecting cycles, a deep chain
   and forward calls whose ids share buckets with the two synthetic rows.
12. [atomics.lyr](atomics.lyr) lowers `atomic t`, `atomic.new`, `load`, `store`,
   `swap`, `fetch_{add,sub,and,or,xor,min,max}` (CAS loop for min/max), the two
   comparisons and `fence` to Flat F3 atomic forms.
13. [data.lyr](data.lyr) interns deduplicated static string records and emits the
   F0 `data` segment. [data.md](data.md) tells how it finds a record and where the
   records stand in each mode.
14. [arrays.lyr](arrays.lyr) implements arrays in frames (`[a, b]`,
   `stack.array`), places (`x`, `p.f`, `xs[i]`, assignments), and slices
   (`xs[a..b]`, `slice.len`/`get`/`at`). [exchanges.lyr](exchanges.lyr) lowers
   `mem.replace` and `mem.swap` for the same places.
   [made_places.lyr](made_places.lyr) lets an array literal or an empty vec in the first
   value of a `mut` place, or in another literal, write its items where they stay. A program
   with states copies them from a slot of their own, since it keeps no address over a stop.
   [header_words.lyr](header_words.lyr) keeps the buffer and the length of a vec over a
   store of a number, as in `xs[i] := a; xs[i + 1] := b`. The types tell that such a store
   never writes a header, which Coda cannot see. It looks at one block at a time.
15. [vecs.lyr](vecs.lyr) implements arena providers (`arena n`),
    growable vecs (`vec.empty_in`/`push`/`append`/`pop`/`truncate`/`len`/`capacity`/`view`),
    and general `len`. [vec_turns.lyr](vec_turns.lyr) has `vec.turn` and `vec.pour`, and
    [providers.lyr](providers.lyr) selects the provider of a `box`.
    [links.lyr](links.lyr) lowers [handlers](links.md), and
    [link_requests.lyr](link_requests.lyr) their requests. [link_exits.lyr](link_exits.lyr)
    has the requests that never come back, and [link_work.lyr](link_work.lyr) the work
    behind `k`. [futures.lyr](futures.lyr) makes functions of futures.
    [stops.lyr](stops.lyr) cuts [functions that can stop](suspension.md#states-on-one-worker),
    [stop_values.lyr](stop_values.lyr) finds what lives over a stop,
    [stop_code.lyr](stop_code.lyr) writes the parts and the second polls,
    [stop_loops.lyr](stop_loops.lyr) the functions that stay whole for their loop,
    [stop_sizes.lyr](stop_sizes.lyr) the sizes of the states, and
    [stop_calls.lyr](stop_calls.lyr) the calls of function values and the inputs in memory.
    [stop_works.lyr](stop_works.lyr) runs the work of a `defer`, and
    [lost_works.lyr](lost_works.lyr) keeps what it failed with.
    [turns.lyr](turns.lyr) polls the children of `join` and `race`, and
    [turn_owners.lyr](turn_owners.lyr) finds the owners that they take along.
    [ask_turns.lyr](ask_turns.lyr) finds clauses that give turns, and
    [ask_queues.lyr](ask_queues.lyr) lets requests wait for them, and
    [ask_holds.lyr](ask_holds.lyr) holds the box of a handler meanwhile.
    [scopes.lyr](scopes.lyr) lowers `with scope`, `spawn` and the `await` of a task, and
    [scope_loops.lyr](scope_loops.lyr) finds the tasks that each turn of a loop ends, and
    [scope_turns.lyr](scope_turns.lyr) gives turns to tasks and closes them, and
    [group_tasks.lyr](group_tasks.lyr) has those that a group waits for.
    [workers.lyr](workers.lyr) decides whether a program has [workers](suspension.md#6-workers),
    [worker_turns.lyr](worker_turns.lyr) hands tasks over,
    [worker_runs.lyr](worker_runs.lyr) runs them on a worker, and
    [worker_starts.lyr](worker_starts.lyr) starts the threads, calls them for a
    scope and joins them behind `main`. [locks.lyr](locks.lyr) makes cells of `mutex` and
    `rw_lock`, and [lock_calls.lyr](lock_calls.lyr) has their operations.
    [channels.lyr](channels.lyr) lowers [typed channels](channels.md), and
    [channel_wakes.lyr](channel_wakes.lyr) wakes threads whose tasks wait for them.
    [shared_places.lyr](shared_places.lyr) lets one thread fill the place of a constant.
16. [strings.lyr](strings.lyr) lowers plain and interpolated string literals (via
    [text.lyr](../syntax/text.lyr) and [fragments.lyr](../syntax/fragments.lyr)),
    dynamic `log`, string equality/ordering, and
    `string.view`/`str.len`/`str.get`/`str.bytes`. [text_rt.lyr](text_rt.lyr) has `str.slice`
    and `str.from_utf8`. WASI commands scan 16 ASCII bytes at a time and
    use the character loop for the last 0 to 15 bytes.
17. [str_rt.lyr](str_rt.lyr) emits on-demand `rt_str_*` helpers for
    allocation, copying, decimal formatting, byte comparison and spelled printing.
    [WASI commands](joined_texts.lyr) use `copy` for a dynamic text of four
    bytes or more. Other targets use it above 32 bytes. Check the cursor
    after [mixed copies](../../tests/compiler/wasm/command/text_copies.lyr).
    [long_decimal.lyr](long_decimal.lyr) handles 128-bit integer holes.
    [float_text.lyr](float_text.lyr) shares a frame buffer for strict
    floating holes. See [interpolation](data.md) for the helpers.
18. [err_rt.lyr](err_rt.lyr) emits on-demand `rt_err_*` helpers for
    Program-mode stderr formatting via `send` (stream 2). [aside.lyr](aside.lyr) lowers
    `debug` and gives the printers for stdout a twin that writes there.
    [command.lyr](command.lyr) has the output of a command, and [files.md](files.md) names
    the parts for its files. [front_frames.lyr](front_frames.lyr) finds the place for its
    frames, and [low_frames.lyr](low_frames.lyr) puts them in order from the leaves up.
19. [numerals.lyr](numerals.lyr) parses 64-bit integer literals and dispatches float literals.
    [scaled_numerals.lyr](scaled_numerals.lyr) reads the integers among them that have a
    point or an exponent.
20. [floats.lyr](floats.lyr) lowers strict `f32`/`f64` literals (rounding once via [literals.lyr](../interpret/literals.lyr)), arithmetic, ordering, `ieee.equal`/`bits.equal`, `bits.*`, and conversions to F1 instructions.
    The [rounding members](../syntax/rounding_members.lyr) select the same integer
    conversion as a bare cast. The checker permits a wider input for `round`. Convert
    directly to the requested precision, since a step through `f64` can turn an integer
    above a tie into the tie itself. See
    [float_round](../../tests/compiler/coda/next/float_programs.txt).
21. [lane_ops.lyr](lane_ops.lyr) holds the vector forms as rows of the builder,
    [lanes.lyr](lanes.lyr) lowers operations on [vectors and masks](README.md#vectors-of-lanes),
    [lane_moves.lyr](lane_moves.lyr) loads, stores and shuffles, and
    [lane_print.lyr](lane_print.lyr) prints. [features.lyr](features.lyr)
    lowers the [tests for a processor](README.md#features-of-the-processor).
22. [ops.lyr](ops.lyr) lowers arithmetic, bitwise, shift (with guards), division,
    comparison, logical and checked conversion operations. [products.lyr](products.lyr) has
    the upper half of a product and the division by a power of two,
    [exact_ints.lyr](exact_ints.lyr) `nat` and `int`, [exact_convert.lyr](exact_convert.lyr)
    their conversions, [exact_captures.lyr](exact_captures.lyr) those in closures,
    [exact_rt.lyr](exact_rt.lyr), [exact_digits_rt.lyr](exact_digits_rt.lyr) and
    [exact_words_rt.lyr](exact_words_rt.lyr) their helpers,
    [ratios.lyr](ratios.lyr) `rational` and [ratio_rt.lyr](ratio_rt.lyr) its helpers,
    [ratio_text.lyr](ratio_text.lyr) its text,
    [tall_ints.lyr](tall_ints.lyr) integers of more than 1024 bits and
    [tall_rt.lyr](tall_rt.lyr) their helpers,
    [long_ints.lyr](long_ints.lyr) `u128` and `i128`, and [long_divide.lyr](long_divide.lyr)
    division of both. Negating a pair of words wraps, so the least signed value
    has a representable unsigned magnitude. Only a nonzero remainder and different
    signs take the extra step from truncating to floor division.
23. [bounded.lyr](bounded.lyr) lowers `checked`/`overflowing`/`saturating` arithmetic
    and plain-literal `log "..."`, whose text [spelled.lyr](spelled.lyr) spells.
    [long_bounded.lyr](long_bounded.lyr) compares both words of a sum or difference
    and checks the cross products and the carry for a product. The signed test
    admits a magnitude of 2^127 only for a negative result.
24. [adts.lyr](adts.lyr) lowers zero fillers, options, results, sums, records
    and patterns. Defaults reuse earlier scalar bindings until the first changes.
    Projections count fixed scalar words directly after the first depth check.
25. [columns.lyr](columns.lyr) borrows the value number table to count words by
    kind for the result and each failure. It keeps the largest count of each kind
    and takes consecutive columns in field order for packing and unpacking.
    [failure_columns.lyr](failure_columns.lyr) sends an inline failure sum in
    the words of its widest variant and expands them at the handler.
26. [failures.lyr](failures.lyr) implements canonical failure-row sorting
    and structural type equality.
27. [effects.lyr](effects.lyr) lowers catchable `fail e`, prelude failures,
    multi-failure rows, `with attempt` / `with (attempt E)` / `let _ := with attempt;`,
    `x?`, and tagged-return calling/propagation conventions.
    [bare_failures.lyr](bare_failures.lyr) names what a row with a plain `fail` fails with.
    [joined_rows.lyr](joined_rows.lyr) gives the arms of a `match` and the elements of an
    array the row of the whole.
28. [matches.lyr](matches.lyr) lowers patterns and `match` expressions.
    [arm_names.lyr](arm_names.lyr) lets the name of a clause mean an input that lends.
    A name for a part of such an input lies in no frame here, so a tail call passes it on.
    So does one of a `let` whose value is a loan from elsewhere.
    A `mut` name inside the pattern of a sum or of a record points into that input. In an
    inline sum
    the payload follows the tag at the alignment of all alternatives. A single
    constructor needs no tag. The word offsets for testing patterns in
    [matches.lyr](matches.lyr) are not byte offsets into the input.
    [match_cases.lyr](match_cases.lyr) merges the two halves of a switch
    in signed word order. Each half keeps the first arm of each key. On a tie across halves
    the earlier arm is on the left. Adjacent halves already in strict order need no copying.
    Each ordering of n rows takes O(n log n) work and at most ten splits along a path for
    1,024 keys. If a switch or the stack of nested switches fills up, compact duplicate keys
    before checking room for the next arm. Merges use at most 8 KiB of the value number
    table. The writer assigns those numbers only after lowering the function.
    For a wide integer, 16 or more consecutive increasing keys in the unsigned
    32-bit range can share a switch if every arm is unguarded and there is a
    catch-all. Adjacent arms with identical body text keep sequential tests
    so the optimizer can remove redundant branches. A single check sends values
    with a nonzero high word to the catch-all before the switch. Both misses
    bind the original subject. See
    [`word_run`](../../tests/compiler/coda/next/row_programs.txt) and the
    [joined TCP dials](../../tests/compiler/wasm/command/peer_attempts.mjs).
29. [closures.lyr](closures.lyr) collects captures and lowers lambdas, first-class
    function references, partial/over-applications, and closure dispatch calls.
    [returned_futures.lyr](returned_futures.lyr) lays out the space for a future
    returned from a poll alongside the captures of the enclosing future.
    [partials.lyr](partials.lyr) has the known partial applications that can fail, and
    [type_walks.lyr](type_walks.lyr) finds the types that can hold a closure or a loan.
    [captures.lyr](captures.lyr) marks the sole clause and all its descendants
    on the first local reference. Every further membership test in this scan
    takes two word reads. The [P2 plan](ref_plan.lyr) clears the clause
    mark on entry and still visits every outside reference. Lowering marks
    each outside binder on first use, so the capture list stays in source
    order. A [reader](../../tests/compiler/coda/next/joined_programs.txt)
    on the frame may borrow a string if every use passes the name directly
    to the prelude `string.view` and `cl_takes_copy` holds. Other owners move
    in or are lent, see [closure_owners.lyr](closure_owners.lyr), which also
    has the drop of a function value. [moved_envs.lyr](moved_envs.lyr) gives an
    environment that leaves with a result a slot in the frame of the caller, see
    [Functions that a call makes](programs.md#functions-that-a-call-makes).
    [closure_writers.lyr](closure_writers.lyr) finds the captures that a closure writes
    or lends. It holds the address of such a place, or gives one to an owner of its own.
    An immediately applied P2 lambda with all its inputs can name its
    [lifted function](closure_emit.lyr) directly when closures own no captures.
    It still passes the environment first. Taking a reference would make this
    lambda a candidate for [every indirect call](frame_graph.lyr), including
    [its own callback](../../tests/compiler/coda/next/partial_programs.txt).
    Use a fresh tag for each instance of the same lambda, including
    the [two nested lambdas](../../tests/compiler/coda/next/instance_programs.txt)
    in `inst_captures`. Scanning a clause with N nodes and R local references
    now takes O(N + R) work for membership and duplicate checks. Each nested
    lambda has its own scan.
    Registration searches a chain of tags by declaration id, lambda and
    enclosing instance, or partial target, supplied arity and failure status.
    A target can be a declaration or a tag with the same number. Check the full key on
    every hit. [`fn_targets`](../../tests/compiler/coda/next/closure_programs.txt)
    exercises both targets in one bucket. Each new entry takes the next tag
    and goes at the head of its chain. Each dispatcher stores its argument
    count and arrow key in two halfwords. The [node limit](../syntax/arena_layout.lyr)
    bounds the number of explicit arguments. A call through a returned
    function takes only the remaining arguments. The saved word per
    dispatcher leaves room for the heads and links.
    Dispatcher registration also has an index. Two halfwords in a closure
    entry hold either the start and count of its captures or the number of
    arguments supplied and the target flag of a partial application. Each
    row now takes 28 bytes. The last 2 KiB of the original 16 KiB hold 512
    heads and 512 links without moving the capture table.
    For a known key, take the high nine bits of its product with 40503
    modulo 65536, add 31 times the argument count and reduce modulo 511.
    This spreads consecutive keys and strides such as 512. Keep each chain
    in insertion order. A matching key and arity still require the full
    type comparison. An unknown key needs the original ordered scan.
    Registering one sets a flag in slot zero so every subsequent search
    also takes that path. [`ref_registry`](../../tests/compiler/coda/next/ref_programs.txt)
    exercises two keys in one bucket and two different types under one key.
30. [closure_emit.lyr](closure_emit.lyr) emits lifted `cl_<id>` closures,
    partial-application wrappers, and `cl_apply_<d>` dispatchers.
    Closing and emitting dispatchers both visit entries in tag order.
    Each dispatcher keeps a key for its arrow type. Each closure
    keeps its key or an exclusion flag beside the fallible-lambda flag.
    The [P2 plan](ref_plan.lyr) is fixed by then. Reuse a decision only
    when it spent no checker steps and allocated no types. Open bounds
    and matching keys still require a full comparison. The
    [collision test](../../tests/compiler/coda/next/ref_programs.txt)
    pairs closures with different result widths under one key.
    Once all lambdas have been lowered, [dispatch.lyr](dispatch.lyr)
    reuses 6 KiB of the capture table for chains in ascending tag order.
    With at least eight entries and eight dispatchers, the first dispatcher
    in each round can index the tags present when its walk began. A missing
    entry key disables the index. A dispatcher without a key scans all tags.
    For a known key, visit its chain and then every tag added since that
    snapshot up to the start of this walk. Rebuild after the prefix grows.
    Up to 512 keys fit in 1,024 slots. Triangular offsets visit every slot
    modulo 1,024, even when several keys start at the same slot.
31. [refs.lyr](refs.lyr) interns Coda P2 `fn` signatures and emits
    `ref` / `call_ref` / `tail_ref` indirect calls, declaration trampolines,
    and `cl_trap_<k>` placeholder functions.
    [Wire v2](wire2_code.lyr) interns every function in the same table.
    Each row holds the start of its inputs and two 16-bit counts. The
    8,192-code pool bounds both counts. Copy the results immediately after
    the inputs so [type ordering](wire2_tables.lyr) can visit both at once.
    The 512 rows leave 4 KiB for 1,024 slots in the original 8 KiB.
    Use the high ten bits of the hash as the first slot and probe by
    triangular offsets. Each occupied slot stores the other 22 bits and
    the row number plus one. Check both lengths and both lists on a match.
    Only a miss can consume a row or type codes, even at either limit.
    The [collision case](../../tests/compiler/coda/next/ref_programs.txt)
    exercises two different callbacks with the same hash.
32. [ref_plan.lyr](ref_plan.lyr) runs the P2 eligibility analysis over exports,
    flat-memory containers, captures, and curried arities. [The planner](main.lyr)
    runs it once behind the declarations. So it is not run again for a possible second
    lowering, and its code does not count for `coda_lower`, which has the least room.
    Outside flat memory, a prefix of plain inputs cannot move a frame
    or contain another function. Find the first arrow that needs a frame
    check once. Repeat that check for each skipped input because looking
    up fields can allocate types. Mark the whole arrow at each step when
    the call moves an array or a cell. A function stored in memory still
    needs a tag even if all its inputs and its result are plain.
    When [measuring signature depth](refs.lyr), count a curried arrow
    once. Its inputs and result all have the same remaining depth budget.
    The visit table uses two bits per declaration. Scanning a nominal type
    or a sum outside flat memory cannot rule out another visit inside it,
    where a stored function needs a tag. Set the bit before following fields
    or constructors. Keep the first 512 distinct pairs and continue walking
    uncached pairs in the same order after that.
    The separate table of 512 arrows that need tags and the dispatchers
    use [the same filter](refs.lyr). Skip at most 16 plain inputs
    whose comparison cannot spend checker steps. Stop at the first
    other input or the result. Group nominal types and sums by declaration,
    arrays and finite integers by closed bound. For other fixed results
    use the number of inputs. The depth cap bounds the work of computing
    a key. Every possible match still needs a full type comparison.
    In the table, slot zero holds the prefix length and slot one holds
    the chain for key one. For other keys, subtract two and divide by 254.
    The remainder selects one of the other 254 buckets. The quotient
    `q` is its hint. For `q` from 1 to 63, adding `q` to the remainder
    modulo 254 gives a second choice with hint `q + 63`. For a fixed
    remainder the 63 nonzero quotients have distinct second choices.
    Take the first bucket whose chain is empty or starts with the
    corresponding hint. If both heads belong to other keys, search
    the first bucket and append there on a miss.
    A live head stays put until the prefix covers every chain, so a repeat
    finds the same bucket. A bucket and hint recover the key in either
    position. Pack the hint above the nine-bit row, then add one to
    reserve zero. The largest link is `126 * 512 + 511 + 1 = 65024`.
    Each bucket lists the first row of each key. Rows with the same
    key form their own list in insertion order. A type address in
    [the marked image](../elaborate/marks.lyr) fits in 20 bits. The
    remaining bits of each word hold the next row plus one, or zero.
    The [planner](ref_plan.lyr) masks off those bits even on a full scan.
    Settling an open bound can spend checker steps, so search every row
    for an unclassified arrow and always check the prefix through the last
    such row first. The remaining chains keep insertion order.
33. [loans.lyr](loans.lyr) tells the place that a name or a call of type `mut t` lends
    from the value in it, reads the value for a use or for a closure, moves arrays and
    cells out of a place, [lent_ends.lyr](lent_ends.lyr) does the first for the ends of
    a match or a block, [lent_elements.lyr](lent_elements.lyr) copies what a pattern names
    of an element that owns something,
    [lent_records.lyr](lent_records.lyr) passes the address of a large record for an
    input `ref r`, [used_once.lyr](used_once.lyr) lets the array of a name that has no
    other use go along without a copy,
    [unread_zeros.lyr](unread_zeros.lyr) lowers `stack.array` and leaves out zeros that
    nobody reads, and
    [expressions.lyr](expressions.lyr) lowers expressions, sequences, `let` bindings,
    tuples and calls. [node_forms.source.lyr](node_forms.source.lyr) picks what lowers a
    node by its form in `coda_lower`, and
    [node_forms.names.lyr](node_forms.names.lyr) knows only names in the two
    filters behind it. [known_callees.lyr](known_callees.lyr) has names for what can fail,
    and [evidence.lyr](evidence.lyr) for a constant dictionary.
    [field_inputs.lyr](field_inputs.lyr) looks at a direct callee before writing
    the call. For an ordinary or layout record of up to 32 like scalars it tracks
    the fields read by a simple expression, including the arguments of a call.
    A shared loan of a small record passes the same words as the record, and one of
    a large record its address. An exclusive loan of a record passes an address and
    ends the walk.
    The call can repeat a needed word in place of
    an unused one. This leaves [wire2_unused.lyr](wire2_unused.lyr) free to omit
    loads at their source. A whole-record use or an unknown expression keeps
    all the words. The [core library test](../../tests/compiler/wasm/core/library.test.mjs)
    compares the Wasm with direct projections and checks a read across a write.
34. [unions.lyr](unions.lyr) lowers anonymous sums `(a | b)` (`inl`/`inr`),
    copies of values that hold flat-memory arrays, and nominal types with
    constructor clauses.
35. [shown_types.lyr](shown_types.lyr) tells which types Program mode can print, and
    [program_print.lyr](program_print.lyr) emits CFG/SSA value-printing IR (for stdout and stderr) for scalars (including `f32`/`f64`),
    `string`/`str`, tuples, labeled products, `new t` (including constructor
    clauses), records, record families, boxes, `bytes`, sums that hold themselves (one
    function for each type and stream), `option`, `result`, `(a | b)`, copy sums,
    and prelude failures. A number of more than a word prints through a text, which ends
    in the arm that writes it.
36. [float_rt.lyr](float_rt.lyr) emits on-demand memory-free `rt_f32`
    and `rt_f64` formatting helpers for Program mode.
37. [host.lyr](host.lyr) emits the imports of a program and lowers operations of the host
    and the end of a `main : () -> exit`. The functions behind them are in
    [host_rt.lyr](host_rt.lyr) and [arguments_rt.lyr](arguments_rt.lyr), see [host.md](host.md).
38. [world.lyr](world.lyr) implements World mode (`W`): what the source offers, the
    functions around those with a string, and the end of a call.
    [world_border.lyr](world_border.lyr) builds these functions from the same records as
    all others.
39. [reach.lyr](reach.lyr) finds the roots in the user's world.
40. [program.lyr](program.lyr) implements Program mode (`P`), entry validation,
    stderr failure reporting (`send` + `stop 1`),
    and the choice of runtime helpers and the `main` wrapper.
41. [core_library.lyr](core_library.lyr) writes raw declarations for `B` and `A`. [core_abi.lyr](core_abi.lyr) prefixes `A` and `G` with the [source field map](../build/web/core.md#read-the-source-field-map).
    For `G`, [core_js.lyr](core_js.lyr) writes the [JS API types](../build/web/core.md#use-the-generated-module).
42. [int_rt.lyr](int_rt.lyr) emits on-demand helpers that print integers and truth values.
43. [wire2.lyr](wire2.lyr) holds the tables of a module in [Wire v2](README.md#wire-v2),
    [wire/numbers.lyr](wire/numbers.lyr) computes integer widths, signed
    keys and the order of constants in the full dialect. The module writer
    lowers it before the rest of the filter joins it.
    [wire2_code.lyr](wire2_code.lyr) writes the bodies,
    [wire2_lanes.lyr](wire2_lanes.lyr) what [lane_ops.lyr](lane_ops.lyr) and
    [features.lyr](features.lyr) put into them,
    [wire2_tables.lyr](wire2_tables.lyr) puts names, types and constants in order, and
    [wire2_write.lyr](wire2_write.lyr) fills the gaps and writes the sections. A new
    operation of [builder.lyr](builder.lyr) needs a line in `wire2_code.lyr`, or in
    `wire2_lanes.lyr` if it is about vectors.
44. [lower_main.lyr](lower_main.lyr) closes the dispatchers and lowers the request wrappers with
    [closure_emit.lyr](closure_emit.lyr) after the last reachable lambda.
    [later.lyr](later.lyr) lists what follows them and needs no expression of the
    source. `coda_close` emits that at the number which `coda_lower` keeps for it.
    [closing.lyr](closing.lyr) adds drops, the program entry and frame space in
    `coda_close`.
45. [kept_functions.lyr](kept_functions.lyr) lists the tables that each function carries
    across the pipe. [added.kept.lyr](added.kept.lyr) saves them in `coda_lower`.
    [added.written.lyr](added.written.lyr) adds each function to the module in
    `coda_close`.
46. [state.lyr](state.lyr) hands the tables of each filter to the next one. A table that
    [output.lyr](output.lyr) or [builder.lyr](builder.lyr) gives a new place goes along
    without a change there.
