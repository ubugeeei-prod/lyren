# Programs of a user

The bootstrap job of CI runs [replay.lyr](replay.lyr) with the
[packaged tools](../../../lyren/generate/program.md#packaged-tools). For each
program `NAME.lyr` of this directory it writes the tree image, the table of its
declarations and what the checker solved for it, asks the generator for the
[program of a user](../../../lyren/generate/program.md) with request `P`, binds it with
its runtime, links it and runs it. `NAME.out` has its standard output, its standard error
and its exit status. An output of 4,096 bytes or more shows its length.

The replay asks for 16 MiB so that programs soon reach a limit. A program with
workers gets [15 MiB](../../../lyren/generate/room.lyr). To reproduce
[full_before_spawn.lyr](full_before_spawn.lyr), omit `--generator`. An explicit
`--generator 16` leaves enough room to start a worker that waits for a caller.
`NAME.256.out` is for a run with 256 MiB. The comment at the top of a program says what it
shows. To add one, write both files. A program without its `.out` and an `.out` without
its program stop the replay, and it prints how many runs passed.

[record_marks.lyr](record_marks.lyr) reads all eight bytes of [short.txt](short.txt)
and adds one through each of 97 distinct records. The totals after 96 and 97
records must be 104 and 105. The checker gives each tuple its own declaration.
Both generator passes used to stop at limit 15 before executing the read.

`expect_call_chain` in [replay.lyr](replay.lyr) generates a chain of 2,048
functions. The entry calls `f1046`, so only the last 1,002 are reachable.
With the entry the old [name table](../../../lyren/generate/reach.lyr)
overflowed by one. Collecting the whole chain then hit `limit 1@46963`.
Both draft modes must agree, omit `f0` and give `value 1002` natively.
`expect_folded_chain` lists the even functions of a second chain in increasing
order and the odd ones in decreasing order before the last function. Each
of the 999 tail calls adds 12 to its input. Both draft modes must produce
the same text and the program must print `value 11989` from an input of 1.
`expect_filler_chain` passes a mutable box through 750 calls to a function
that replaces it. The callers follow the writer in the source. Both draft
modes must agree and the caller must see the replacement, `value 756`.

`expect_shadowed` reads the input `aa` seven times for each of 511 bindings
of `bB`. Both names occupy the same [bucket](../../../lyren/generate/limits.md#local-names).
The caller `first` comes before `pick` and keeps one local during the first
attempt. Even with four reads the last binding in `pick` used to hit
`limit 2@18982`. Both draft
modes must [retry in rank order](../../../lyren/generate/limits.md#local-names)
and emit the same text. Scanning every remaining name for each part used
to stop the run without drafts at `limit 4@18041`. The last expression
adds the input 7 to the last binding 50, giving `value 57`.
A second run keeps `zz := aa + 2` across 510 bindings of `bB`.
Only the final expression reads `zz`, adding 9 to 50 to give 59.
Walking to that expression from every split exhausted the step limit.
A third run names the bindings `b0` through `b509`. The first and
last values add to 100. Reading all seven operands of every remaining
binding at every split exceeded the step limit without drafts.
A fourth run reads the preceding result in place of the first `aa`
after `b0`. Each of 509 steps adds six sevens and one. The last value
plus the first is 50 + 509 × 43 + 50 = 21,987. With just the shared
table of names, this stopped at `limit 4@25042` without drafts.

[part_reads.lyr](part_reads.lyr) reads the colliding inputs in different
parts. Counting a second read of `aa` as a new name can leave `bB` behind,
although the final expression adds it to 3 + 16 × 12 to give 206.

[arguments.lyr](arguments.lyr) receives a 144-byte word, `x`, an empty word and
`end`. Repeated reads used to fill the name area after 2,218 copies of that
first argument. Both native backends receive the same words.

[dns.txt](dns.txt) is an S0 test of the packed runtime itself. Two sockets on
ephemeral UDP ports exchange DNS packets on loopback. The replay checks server families,
port and address widths, both question types, interrupted storage, a short record,
a different family, the answer limit and the resulting text without an external
name server. The generated [bits](bits.lyr) program supplies the memory layout and
drop routines. A TCP listener splits the length and payload across reads. The
[transcript](dns.expected) has one Y per check, including reuse of the answer block
after success, cancellation and early close.

Keep each program self-contained. The replay passes one image straight to the
checker, without resolving package imports. For example, [brimful](brimful.lyr)
and [overfull](overfull.lyr) grow a string by 16 bytes at a time. Doubling it
instead leaves free rooms that the later texts can reuse, moving the boundary
that the two programs measure. With 16 MiB, brimful can push one more
word. Overfull gets the word back with `oom` and reads both ends of the
original vec. At the same limit the fifth vec in [tables](tables.lyr)
stops at 131,072 elements. With 256 MiB the push succeeds and the
fifth vec grows to 524,288 elements.

With 16 MiB the first run of a program has
[fuel](../../../lyren/generate/program.md) for 80 billion instructions. If it needs
more, the run through Coda is compared with `NAME.256.out`, and the replay asks for that
file.

On Linux on x86-64 each program is built a second time
[through Coda](../../../lyren/generate/program.md#through-coda) and has to do the same.
The suite fails if fewer than 121 runs go through Coda. Raise the number in replay.lyr
when new programs do.

The generator writes each program twice, with request `P` and with `p`, which takes no
[draft](../../../lyren/generate/drafts.lyr) of an earlier pass. The two have to be the
same. The [conformance shards](../../../lyren/.x/tests/) compare `V` and `v` in the same
way.

The binder gets each program twice, too: with the marks in front of the declarations of
its runtime, where it keeps [what the program
uses](../../../lyren/build/native/README.md#a-library-in-front-of-a-unit), and without
them. The two images have to be the same.

The checker accepts all of them. The
[placement replay](../placement/README.md#value-programs) and the
[conformance shards](../../../lyren/.x/tests/) run programs of a test, whose
events show what happened to each slot.

Each of these changes makes the suite fail:

- A program that loads all of its texts in one function: `optimize` refuses long with
  `G9`. One that begins a new text for each part of a long one: long prints
  other texts.
- A draft that stays although a function of its group was found later: drafts differs
  from the program without drafts. One that forgets which helpers it uses: fitting does.
- A division that does not read what the checker proved: refined tests its divisors.
- A generator or a C0 that writes the digits of `word_and` in another way: the linker
  does not know the function that joins bits. Teach it the new one.
- A load that forgets the sign, a store that keeps the upper bits of its word or puts a
  half in one byte, a wrong place of the first word of a block or a check that takes the
  length for an index: placed or placed_vecs print another number.
- Loads in place at every level, or up to two levels later: C0 refuses levels, whose
  program nests too deep.
- A factor of a divisor that is one off or lacks its last bit: divisors prints other sums.
- A machine that starts without the tags in front of its slots: tags prints another number.
- Calls for all elements: placed calls `octet_signed`.
- A drop that forgets the slot: reuse prints `main failed with oom`.
- [atomic_tasks.lyr](atomic_tasks.lyr) checks that tasks which operate on an
  atomic cell stay on its worker, where no update is lost. The replay counts
  the one task beside them that may leave.
- [atomic_states.lyr](atomic_states.lyr) does the same for a cell of named
  states, where one of two tasks takes the step.
- [mutex_tasks.lyr](mutex_tasks.lyr) makes two children add to the same
  protected word. All three children can leave. With one or four
  workers the parent must see both additions.
- [mutex_held.lyr](mutex_held.lyr) reaches the mutex through a field of a
  record that the children share. Both stay on its worker.
- [shared_mutex.lyr](shared_mutex.lyr) checks both words after two updates
  through cloned handles and a final strong release on a worker.
- [mutex_poison.lyr](mutex_poison.lyr) fails with a dirty guard inside a
  tuple. The next worker and the parent must both see the poison.
- [mutex_busy.lyr](mutex_busy.lyr) counts successful writes by two children.
  A competing `try_lock` can report `busy`. Reentry would be an error.
- [mutex_repair.lyr](mutex_repair.lyr) passes the mutex between workers.
  A failed check leaves the new value poisoned. A successful one gives
  the next worker an ordinary guard.
- [rw_tasks.lyr](rw_tasks.lyr) lets two readers observe the same word,
  then checks that two writers see each other's updates in either order.
- [rw_repair.lyr](rw_repair.lyr) requests a read of a poisoned lock.
  The worker gets exclusive access to repair it before readers return.
- [mutex_cell.lyr](mutex_cell.lyr) keeps a borrower local because the
  protected cell belongs to the parent's heap.
- [count_mutex.lyr](count_mutex.lyr) checks the two releases after a
  `mutex.write`. The old handle ends in the caller and the new one ends
  with the mutex. Each calls its destructor once.
- [counted.lyr](counted.lyr) checks immediate release under a box, slot reuse
  after the final weak release and local execution for two layers of boxes.
- [count_cleanup.lyr](count_cleanup.lyr) retires a nested handle before
  the child tries to upgrade it, with and without a spare worker. It also
  checks a single boxed payload.
- [count_drop.lyr](count_drop.lyr) moves the final owner of a receiver
  with a declared destructor to a child. The replay checks that the
  generator allows its frame to leave.
- [count_inputs.lyr](count_inputs.lyr) moves a field out of a record input
  and promotes a scalar input for `ptr.from_ref`. The next input ends before
  the rest of the record in the log, and the replay checks that `probe` drops
  the later input before freeing the scalar's cell on both return and failure.
- [piped_owner.lyr](piped_owner.lyr) pipes an input that fails into functions
  that own a file. The input runs before the function is taken, so each file
  ends once, last name first.
- [count_fields.lyr](count_fields.lyr) checks the order of the destructor
  calls when the two fields of a constructor hold counted handles, another
  constructor or a record.
- [count_logs.lyr](count_logs.lyr) checks the child's own log and its
  destructor log before a text result, with and without a spare worker.
- [count_cancel.lyr](count_cancel.lyr) checks that a sibling failure
  discards the result but keeps the final release and its log.
- [count_race.lyr](count_race.lyr) checks that a paused loser drops its
  handle before the caller gets the winner. A weak upgrade succeeds until
  the caller drops the returned handle.
- [count_submitted.lyr](count_submitted.lyr) gives a submitted task a turn
  before a local future wins a race or fails a join. Its log and the last
  release must precede publication with one worker and with a spare worker.
- [mixed_scopes.lyr](mixed_scopes.lyr) joins a task that can leave with a
  mixed race. The local scope must resume before the losing task gets a
  second turn, with one worker and with two.
- [count_join.lyr](count_join.lyr) checks that a sibling failure releases
  a held result, a suspended child and an unstarted child in input order.
  A weak upgrade of the held result must fail after the join closes.
- [count_row.lyr](count_row.lyr) checks that a join releases both handles
  of a nine-word result in reverse order and preserves a two-word error.
- [count_attempt.lyr](count_attempt.lyr) checks all four exits of one
  function. Each failure leaves a different set of handles for the caller
  to release after its log.
- [shared_counts.lyr](shared_counts.lyr) races a weak upgrade against final
  release. After both joins no strong handle may remain. The program also
  checks a live and a dead payload separately and transfers two strong handles
  for the same slot. The replay counts the tasks eligible for another worker.
- A local arena that takes memory for its name: arenas prints nothing and ends with
  status 1.
- Generations of a provider that do not start over: generations breaks the rule that a
  provider handle must not outlive its provider.
- A provider that takes the number behind the last one in use, even if one before it is
  free: waiting_arenas ends with status 3 and a full provider table.
- A slot from the list that drops nothing: reuse prints the same.
- A slot from the list that keeps its block: blocks says that the array space is full.
- A slot from the list that drops its block before it leaves the list: kept prints
  `main failed with oom`.
- A drop that calls itself for each field: deep prints nothing and ends with
  status 1. Only deep notices it.
- A last call that keeps the frame since the function owns a vec or a box: last_calls
  ends with status 3 and a full call stack.
- A pass of Coda that takes a count that nobody knows for a number: moved_halves prints
  1608028106 and 1 in its third line.
- A buffer that starts over when it is full: output prints its last 9 bytes.
- An entry that waits for the end: texts prints no `before`.
- Functions that leave room for 10 calls instead of 20: nested completes.
- Functions that all ask for room: leaf stops before its first entry.
- A call that ends a sequence but gives no tail call: lines ends with status 3
  before its last line.
- A text that stays although its owner ends: freed_texts, freed_states, freed_items,
  freed_rows or shown_texts stops with a full text space.
- A field of an element that is read as a value and no loan: freed_rows ends the text of
  the element with the reader, and its next read never ends.
- A `stack.array` that keeps the words of its block: unwritten ends with `value 6`.
- Texts that do not count the blocks of arrays: shared completes.
- A block that has the word of its size within its power of two: tables stops before
  its second line.
- A [four-word row](inline_vecs.lyr) that takes a second block, or a header
  whose size word was not restored on release, exhausts 16 MiB before both
  batches of 128,000 rows finish. A three-slot arena must still reject
  the third push after granting one and then two slots.
- A buffer that always moves to another block when it grows: tables stops there, too.
- A buffer that grows in its place although a free block has the new size: regrown says
  that the array space is full.
- If growth asks for one word too many, brimful keeps its old length.
  If it asks for four words too few, overfull accepts the last word.
- A table that takes no space: constants gives another prime.
- Built texts that start where the tables lie: constants gives another prime.
- A task that leaves despite naming a declared arena through a call:
  [arena_grants](arena_grants.lyr) lets the second vec grow to 64 before
  the first one can. The first must get 64 and the second 32 with one,
  two and three workers. Only the separate task with its own arena can
  leave. In [spread](spread.lyr), the calls of `shared` and `parts` stay
  on the worker of the scope too. See [worker selection](../../../lyren/generate/turns.md#tasks-on-other-workers).
- An array without a value whose block keeps the words of the array before it:
  [empty_arrays](empty_arrays.lyr) ends boxes twice.
- Exact rational literals alongside pure and instantiated polymorphic effect rows:
  [rational_literals](rational_literals.lyr) checks reduced decimals, signed extremes,
  options and effectful helpers. [rational_limits](rational_limits.lyr) checks the
  reduced denominator and both signed and unsigned 64-bit boundaries.
- A text of a worker that keeps its key, or octets that the caller does not take: spread_texts
  prints another text. If it leaves a file open, `again` runs out of descriptors.
- A worker with a loop that keeps its queue, or a caller that keeps a pipe for it:
  spread_talks runs out of descriptors. One that nobody stops: it never ends.
- A worker that reads a different port before accepting a caller on Linux:
  spread_talks prints `same port no`.
- A result block allocated after the worker starts: full_before_spawn prints the
  array-space error but times out joining the idle worker instead of exiting with 3.
- A task with connections that starts again at home when its worker is full: full_beside
  waits for a second caller.
- A task that leaves although it writes to a vec around it: spread counts the tasks
  that may leave.
- A task that leaves although a call of it writes to a place around it or waits: at_home
  prints other numbers and counts more tasks.
- A generator that finds only in the last pass that a function waits for its tasks, so that
  its callers have no check for them: moved_task is an unsupported expression.
- A generator that takes a write of a number for one of a whole input: written_numbers is
  an unsupported instance.
- A program with tasks on other workers, with files or with other programs that does not
  say so in its [second line](../../../lyren/generate/program.md), or one with log entries
  alone that does: the replay names it.
