# Destruction scenario replay

Suite 48 checks the
[destruction scenarios](../../../lyren/.x/tests/destruction.jsonl) of
[partial moves and destruction](../../../lyren/.x/spec/26-destruction.md)
as a user would. [replay.lr](replay.lr) builds the parse filter, the
[next-dialect checker](../../../lyren/elaborate/README.md)'s two filters, the
[reference evaluator](../../../lyren/interpret/)'s filter and a
comparator made of the parser, the shared row reading of
[rows.lr](../guards/rows.lr) and [check.lr](check.lr). Each unit goes
through `bind_input.lr`, which drops indentation and whole-line comments.

For every [scenario program](../../../lyren/.x/tests/destruction/) and
[adjacent program](cases/), the suite writes its tree image with request
`I` of the parse filter and checks it with request `C`. When the checker
accepts, the evaluator runs the program with request `D`, which also
names the declaration of each value destroyed, in order. When the
checker rejects it for ownership, the evaluator runs it anyway, after
`; `, as an independent witness of what the rule prevents. The line keeps
the verdict and the run:

```text
destruction_reserve accepted entries 0 body - drops grow,grow,grow destroys file_stream,byte_buffer,file_handle value 4
outer_reader rejected ownership@530; invalid 6@530
```

A witness shows a violation only where the fragment can observe one, and
it stops at the first event that breaks a rule, as
[checked execution](../../../lyren/.x/spec/30-execution.md#integrated-mode)
asks. A place that moves while a loan of it is pending for a call that
has not started, as `close stream` inside `measure stream (close stream)`
in outer_reader, stops the run with invalid 6 at the move, the place
where the checker rejects it too, even when no call would read the
place later. A call whose `mut` input lends a resource that another of
its inputs holds too, as in destruction_overlap, never starts: invalid 6
at the call. So does an argument's own call that takes a resource
exclusively while the call around it holds a pending loan of it, as in
nested_writer.

The comparator reads those lines, the scenario rows, the adjacent
[cases.jsonl](cases.jsonl) and the programs, and its output must match
[rows.txt](rows.txt). It never chooses a program or an answer by id: for
each row it reads `expect` and the line of the program whose first line
names that id. A row without a program is listed as pending, and a
program without a row fails the replay.

- The verdict must spell the status. A recovered tree, a missing feature
  and an exhausted limit never pass as a rejection.
- An adjacent case may also name the rule of a rejection, the missing
  feature of an unsupported program or the exhausted limit.
- Every accepted program must also complete its run. An adjacent case
  may name what its run destroyed, in order, after `destroys`, and a
  rejected one the outcome of its witness, as `"witness": "invalid 5"`.
- A row states its observation in words, which the replay does not
  parse. The listing keeps each verdict without its offset and names the
  line, the column and the name where it arose, as in
  `rejected ownership at 18:51 stream`, so rows.txt pins which use of a
  place each rejection found, even where one call names it twice.

## Adjacent cases

Each of the first thirteen programs lends one stream, one cell, one
option, one handle or one count to a single call. idle_reserve, unlike
nested_move, never uses its exclusive loan, so only the move itself
shows the violation. The next five pass an exclusive loan on:
a `ref` input reborrows it for reading until its call returns, so the
reader conflicts with an exclusive loan to the same call, a shared loan
never becomes exclusive, and an input of type `ref (mut t)` takes the
exclusive loan whole. wide_readers lends the stream to eight nested
calls of 21 arguments, which the checker walks without a native frame
for each argument, and three_places lends three places to one call, all
of whose loans end when it returns. So do those of mixed_arguments,
whose later arguments lend nothing new. middle_writer and
implicit_writer lend another stream, before or after the exclusive loan
of the stream, to the call that also reads the stream. implicit_writer
also has an implicit input, which takes no argument, so the run must
tell which input holds which stream. lent_partial gives `measure stream`,
a partial application that keeps its loan, to a call that never calls
it, and the stream is still destroyed once, by its owner. added_reader
and added_move lend a handle to `measure` and add an octet inside its
argument, the result of a group that reads the handle or of a set that
takes it, whose clauses all write `u8`, so the evaluator knows the width
and reaches the move. In returned_loan `same` gives back the handle lent
to it as a loan, since its input became a view when it started. The
next four
show the order of destruction that destruction_order starts from, with
no custom destructor: an owner's own resource first, then its fields
from the last one declared, a call's owners from the last one acquired,
and an option's payload in its option's turn. parenthesized_readers
runs two shared loans of one stream, one of them in parentheses. The
next four consume a buffer on one path only. A frame drops the buffer
only where an arm kept it, as destruction_conditional asks of a field.
After two matches whose inner arm consumed it, the buffer is not
definitely live, as destruction_join asks. released_snapshots runs forty
matches in a row over 64 bindings, each of whose snapshots is released
before the next one starts, and in reused_snapshot a later match reuses
the bytes of an earlier one and starts from its own bindings' states.
The next three fail before and after the
stream is published, next to destruction_partial. The next two write a
cell, as chapter 26 writes a field: the write destroys the old contents
once, where it runs, and new contents that fail store and drop nothing.
The last ten check the owners of the other uses: a match owns its
subject, whose arm's binder may move it on once no loan of it is
pending, a declared value is shared by every use, and a future or a
clause value owns what its body takes from the moment it is made. The
evaluator cannot run a declared value that holds a resource, so those
witnesses read `unsupported 1`. A future or a clause value takes the
handle its body consumes, as the checker moves it, so the witnesses of
future_move and closure_move read `invalid 1` at the use the checker
rejects. In captured_move that move, inside the argument of
`reserve h`, meets `reserve`'s pending loan: invalid 6 at the clause
value's bar, on the line of the `h` that the checker rejects. The last
three surround destruction_cancel: a cancelled future
destroys what it took where it is dropped, an awaited one leaves that to
its body, and one that only reads takes nothing.

The eight `binding_` cases drop the
[locals of a sequence](../../../lyren/interpret/README.md#local-bindings).
Their expected orders were worked out by hand from the
[exit paths](../../../lyren/.x/spec/26-destruction.md#exit-paths) of
chapter 26, reverse order of acquisition, where a move gives the value to
a new owner.

| Case | Next to | Shows |
| --- | --- | --- |
| [readers](cases/readers.lr) | overlap | Two `ref` inputs of one call share the stream. |
| [writers](cases/writers.lr) | overlap | Two `mut` inputs of one call conflict at the second. Run anyway, `swap` never starts: invalid 6. |
| [reader_first](cases/reader_first.lr) | overlap | A `mut` input after a `ref` one conflicts too. Run anyway: invalid 6. |
| [parenthesized](cases/parenthesized.lr) | overlap | `(stream)` lends the same place as `stream`. Run anyway: invalid 6. |
| [moved_while_lent](cases/moved_while_lent.lr) | borrow | The stream cannot move into the call it is lent to. Run anyway, the second `stream` moves while the first one's loan is pending: invalid 6 there. |
| [cell_while_lent](cases/cell_while_lent.lr) | borrow | Nor can a cell. Run anyway: invalid 6 at the second `c`. |
| [option_while_lent](cases/option_while_lent.lr) | borrow | Nor can an option. Run anyway: invalid 6 at the second `o`. |
| [nested_writer](cases/nested_writer.lr) | reserve | An argument's own call may not lend the reserved stream exclusively. Run anyway, `refill` never starts: invalid 6. |
| [nested_move](cases/nested_move.lr) | reserve | Nor may it take the stream. Run anyway, `close stream` takes it while `reserve`'s loan is pending: invalid 6 at that `stream`. |
| [idle_reserve](cases/idle_reserve.lr) | nested_move | `reserve h (close h)` where `reserve` never uses its loan. Run anyway: invalid 6 at the inner `h`. Before moves asked for pending loans, the run completed with `value 8`. |
| [copied_count](cases/copied_count.lr) | reserve | Copying a reserved `u32` only reads it. |
| [sequenced](cases/sequenced.lr) | reserve | After `size stream` returns, `close stream` may take the stream. |
| [outer_reader](cases/outer_reader.lr) | reserve | A stream lent to `measure` cannot move inside its argument. Run anyway: invalid 6 at the inner `stream`. |
| [reborrowed_reader](cases/reborrowed_reader.lr) | reserve | `grow` holds the stream exclusively, and `size stream` reborrows it for reading. |
| [read_then_write](cases/read_then_write.lr) | reserve | After that reader returns, `append stream` takes the exclusive loan on. |
| [reborrowed_overlap](cases/reborrowed_overlap.lr) | overlap | `append stream stream` lends the exclusive loan exclusively, then reads it: rejected at the second `stream`. Run anyway: invalid 6. |
| [strengthened](cases/strengthened.lr) | overlap | A shared loan given to a `mut` input is a type error. |
| [whole_loan](cases/whole_loan.lr) | overlap | `inspect`'s input `ref (mut file_stream)` takes `grow`'s exclusive loan as it is. |
| [wide_readers](cases/wide_readers.lr) | reserve | Eight nested checks of calls of 21 arguments end with a verdict. Before the walk was a tail call, the checker trapped without one. |
| [three_places](cases/three_places.lr) | reserve | `swap a b c` lends three handles, and after it returns `close` may take each one. |
| [mixed_arguments](cases/mixed_arguments.lr) | reserve | `look stream 1 count stream` lends the stream, then passes a numeral, a copied count and the stream lent already, and `close stream` may take it after the call. |
| [middle_writer](cases/middle_writer.lr) | overlap | `merge other stream stream` lends another stream, then the stream exclusively and for reading: rejected at the last `stream`. Run anyway: invalid 6. |
| [implicit_writer](cases/implicit_writer.lr) | middle_writer | `merge stream other stream` after an implicit `{e : effect}`, which takes no argument: rejected and invalid 6 the same way. |
| [lent_partial](cases/lent_partial.lr) | nested_writer | `ignore (measure stream)` drops a partial application that lends the stream, and `read` destroys the stream once. |
| [added_reader](cases/added_reader.lr) | reserve | `measure h (size h + 1)`: the group `size` reads `h` and ends before `measure` starts, and its octet 255 plus 1 is 0. |
| [added_move](cases/added_move.lr) | added_reader | `measure h (take h + 1)`, where the set `take` takes `h`. Run anyway: invalid 6 at the inner `h`. Before set results had a width the run stopped as unsupported 1 at the addition, and then completed, since `measure` never reads `h`. |
| [returned_loan](cases/returned_loan.lr) | lent_partial | `size (same h)`: `same` returns its input, a view once it started, so the result is a loan and only `checked` destroys `h`. |
| [field_order](cases/field_order.lr) | order | `pair` with fields `a` then `b` destroys `pair`, then `b`, then `a`. |
| [nested_fields](cases/nested_fields.lr) | order | A field that owns fields drops them the same way: `outer,third,inner,second,first`. |
| [inputs_order](cases/inputs_order.lr) | order | `keep (first 1) (second 2)` destroys `second`, then `first`. |
| [dropped_option](cases/dropped_option.lr) | order | `keep (some (file_handle 1)) (byte_buffer 2)` destroys the buffer, then the handle in the option. |
| [parenthesized_readers](cases/parenthesized_readers.lr) | overlap | `compare (stream) stream` runs and destroys the stream once. |
| [retained_buffer](cases/retained_buffer.lr) | conditional | The arm that keeps the buffer leaves it to the frame, which destroys the later file first: `file_handle,byte_buffer`. |
| [consumed_buffer](cases/consumed_buffer.lr) | conditional | The arm that consumes the buffer destroys it in `consume`, and the frame destroys only the file: `byte_buffer,file_handle`. |
| [nested_join](cases/nested_join.lr) | join | An inner arm consumed the buffer, so consuming it after both matches is rejected. Run anyway down that arm: invalid 1. |
| [nested_paths](cases/nested_paths.lr) | join | Every path through both matches consumes the buffer once. |
| [released_snapshots](cases/released_snapshots.lr) | join | Forty matches in a row, each saving 128 bytes of moved states, fit the 4,096 bytes of snapshots one at a time. |
| [reused_snapshot](cases/reused_snapshot.lr) | join | The second inner match reuses the snapshot bytes in which the first one's arm moved `a`, and `b`, bound at the same place, is still live after it. |
| [failing_initializer](cases/failing_initializer.lr) | partial | The buffer's initializer fails: the record's frame destroys only the file. |
| [published_failure](cases/published_failure.lr) | partial | A failure after construction destroys the whole stream, then its buffer and its file. |
| [failing_third](cases/failing_third.lr) | partial | Two fields are made before the third fails: they are released from the last one made, `second,first`, and no `triple` is destroyed. |
| [replaced_contents](cases/replaced_contents.lr) | restore | `cell.set` destroys the old handle in `swap`, where it runs, and the cell destroys the new one with `own`: drops `swap,own`. |
| [failed_replacement](cases/failed_replacement.lr) | restore | New contents that fail leave the old handle in the cell, which `own`'s frame destroys as the failure unwinds: `first,reason`. |
| [lent_subject](cases/lent_subject.lr) | borrow | A match in an argument takes the stream lent to the call. Run anyway: invalid 6 at the subject. |
| [moved_subject](cases/moved_subject.lr) | lent_subject | Without the call around it, the match takes `h` and its binder moves it on to `close`, while the match's own binding still names `h`. |
| [declared_move](cases/declared_move.lr) | borrow | A declared handle cannot move into `consume`. |
| [declared_exclusive](cases/declared_exclusive.lr) | overlap | Nor can it be lent to a `mut` input. |
| [future_move](cases/future_move.lr) | cancel | `future (close h)` takes `h` when it is made, though never awaited, so `size h` after it is rejected. |
| [closure_move](cases/closure_move.lr) | cancel | A clause value whose body closes `h` takes it when it is made, though never called. |
| [captured_move](cases/captured_move.lr) | closure_move | Made inside the argument of `reserve h`, such a clause value takes `h` while `reserve`'s loan is pending. Run anyway: invalid 6 where it is made. Before the capture asked for pending loans, the run completed with `value 8`. |
| [cancelled_part](cases/cancelled_part.lr) | cancel | The cancelled future destroys the file it took at `;`, before the frame destroys the buffer acquired later: `file_handle,byte_buffer`. |
| [cancelled_owners](cases/cancelled_owners.lr) | cancelled_part | A cancelled future that took the file and then the buffer, in the order its body first uses them, releases them in reverse: `byte_buffer,file_handle`. Before several owners could move in: `unsupported 5`. |
| [abandoned_owners](cases/abandoned_owners.lr) | cancel | So does a clause value that never runs, by its body's first uses even against its maker's bindings: `shut buffer file` after `(file) (buffer)` builds the buffer first and releases `file_handle,byte_buffer` where `discard`'s frame drops it. Before owned captures followed first uses: `unsupported 5`. |
| [awaited_owner](cases/awaited_owner.lr) | cancel | Awaited, the future's body consumes the stream, and `close` destroys it once. |
| [cancelled_view](cases/cancelled_view.lr) | cancel | A future that only reads the stream takes no duty: cancelling it destroys nothing, and `start`'s frame destroys the stream once. |
| [binding_order](cases/binding_order.lr) | order | Locals `x` then `y` drop `y`'s value, then `x`'s. |
| [binding_shadow](cases/binding_shadow.lr) | binding_order | A hidden `x` still lives until the sequence ends and drops after the `x` that hides it. |
| [binding_moved](cases/binding_moved.lr) | binding_order | `let z := x;` makes `z` the last owner, so x's value drops before `y`'s. |
| [binding_discarded](cases/binding_discarded.lr) | binding_order | `let _ := x;` drops the value before `y` is made. |
| [binding_reused](cases/binding_reused.lr) | binding_moved | A use of `x` after `let z := x;` is rejected. Run anyway: invalid 1 at that `x`. |
| [binding_reserved](cases/binding_reserved.lr) | idle_reserve | `reserve h (let k := h; u32 1)` moves the reserved `h` into a local: rejected. Run anyway: invalid 6 at the inner `h`. |
| [binding_unwound](cases/binding_unwound.lr) | binding_order | A failure inside `with attempt` drops the locals of its sequence, then the scope's payload, and the outer local last. |
| [binding_captured](cases/binding_captured.lr) | binding_order | A local clause value that consumes `x` but never runs drops it in its own turn, before `y`. |

## Coverage boundary

The [borrow contract](../../../lyren/.x/spec/26-destruction.md#borrow-checking)
requires non-lexical regions and checks through storage release. Rows with
`nll_` and `storage_` prefixes record pending expectations. Promote each
by adding a program, checking its observation and updating the listing.
[nll_reserved_move](../../../lyren/.x/tests/destruction/nll_reserved_move.lr)
is the first: `reserve stream (close stream)` moves the stream while
`reserve`'s exclusive reservation is pending, which the checker rejects
at the inner `stream`, and its witness stops there with invalid 6.
nll_last_use and nll_later_use put a write after a shared read, and
inside its argument, nll_reborrow and nll_parent a parent's use after a
child reborrow, and inside its argument. Each loan of these lives as
long as its call, which every loan of the fragment does, so none of
them tests a region that ends between two calls.
[storage_double](../../../lyren/.x/tests/destruction/storage_double.lr) and
[storage_raw](../../../lyren/.x/tests/destruction/storage_raw.lr) are the
first two `storage_` rows: a box moves into the call that releases it, so
a second release is rejected, and a copied address is no box. A single
release is MEM.ALLOC.004 of the
[storage shard](../../../lyren/.x/tests/ownership/allocation/storage.lr),
since the evaluator cannot run a box here yet.
The [writers case](cases/writers.lr) already rejects two exclusive inputs
to one call. Compare [readers](cases/readers.lr) and [reservation](../../../lyren/.x/tests/destruction/destruction_reserve.lr).
A passing call matrix alone does not verify region solving or reclamation.

## Location-sensitive model

[Part 7 of Rust Challenge](https://github.com/ubugeeei/rust-challenge-2026/blob/81465c869e524a5bdbc476fc470061c28bbc5bb4/rust-semantics-quiz.md#part-7-polonius-new)
motivates conditional return, loop and signature cases. The normative
reference is the [Lyren contract](../../../lyren/.x/spec/26-destruction.md#location-sensitive-loans-and-non-lexical-regions).

Suite 48 also compiles [origins.lr](origins.lr). Each bit of
[origins.txt](origins.txt) answers whether a conflicting loan reaches
a write. The graph starts with one issued loan. In order, check a miss
after conditional return (0), a retained reader (1), an early transfer
to the return origin (1), a clean retry (0), a retained retry (1), a
loan carried around a back edge (1) and a kill on that edge (0).
A missing hit-to-return path emits 2 and fails the comparison.
This finite model tests propagation over supplied edges. It does not
extract facts from source, validate foreign assumptions or prove the
full checker correct.

## Loan matrix

The rows and cases are single examples. [loans.lr](loans.lr) checks the
loan rules over every program that lends one handle `h` to a call of one
or two arguments, each `h` for a `ref`, a `mut` or an owned input, or
`(peek h)`, `(bump h)` or `(close h)`, whose own call reads, writes or
takes `h`: 42 programs. A model written from the specification, not from
the checker, follows `h` through the arguments: a direct argument lends
it until the call returns, an exclusive loan takes effect as the call
starts, and an argument's own call ends before that. It names the first
argument that breaks a rule. The checker must print `accepted` when
there is none, and otherwise `rejected ownership` at that argument's `h`.
Each program runs in a child of the suite, since the suite's arena never
frees. The model rejects 21 of the 42 programs: it accepts all 6 with
one argument and 15 with two.

- The same 42 shapes run again with `h` a `u32`, which copies. An owned
  input and `(take h)` then copy `h`, a read that ends at once, so they
  pass while `h` is lent, even exclusively by the same call, and nothing
  moves `h`. The model rejects 5 of these: it accepts 6 and 31.
- With `h` an exclusive loan, `(h : mut handle)`, the 20 shapes whose
  arguments only lend it run again: `h` for a `ref` or a `mut` input,
  `(peek h)` and `(bump h)`. A `ref` input reborrows `h` for reading and
  a `mut` input reborrows it exclusively, by the rules of an owner's
  loans, so the model is the same and rejects 5 of them, all with two
  arguments.
- With `h` a declared handle, `let h : handle := handle 1`, the 42 shapes
  run again in a probe without inputs. Every use shares a declared value,
  so only `h` for a `ref` input and `(peek h)` pass, nothing records a
  loan of it, and the model rejects every other form at its `h`: 36 of
  the 42.
- Matches add 198 programs: one or two arguments, at least one of them
  `(match flag with | true -> A | false -> B)` with each arm `0`,
  `peek h` or `close h`. The arms are alternatives that both start from
  what `h` held before the match, and `h` counts as moved after it when
  either arm took it. The model rejects 96 of them.

Every state of `h` that a call can reach, nothing, shared, reserved or
moved, is reached after one argument. A third argument, which #824 and
#831 tried with 432 more programs, added little but 5 seconds to a
native CI job that runs within a minute of its 8-minute limit. The
suite prints the counts:

```text
42 programs lending a handle, 21 of them rejected, 42 programs lending a u32, 5 of them rejected, 20 programs reborrowing a mut handle, 5 of them rejected, 42 programs lending a declared handle, 36 of them rejected, and 198 programs with a match, 96 of them rejected, agree with the model
```

## Controls

Each of these changes made the replay fail. Dropping a record's fields
in declaration order, as the evaluator did before request `D` existed,
stops at case field_order with `run: destroyed another order`. Lending
only a bare name, as the evaluator did before, makes
parenthesized_readers drop the stream twice, `run: did not complete`.
An option that never drops its payload stops the replay at
dropped_option, which then leaks the handle, `run: did not complete`.
Giving an exclusive loan to a `ref` input whole, as the checker did
before it reborrowed one, rejects case reborrowed_reader as a type
error, and letting a shared loan pass to a `mut` input accepts case
strengthened: both stop with `verdict: differs from the status`. Each
change to the evaluator's check of a call that starts with an exclusive
loan, or of a move while a loan is pending, stops the replay too.

Since a witness stops at a move under a pending loan, no witness here
reads a dropped resource through a view any more. Using a view without
asking whether its resource lives, and not looking inside a cell or an
option for it, now fail
[suite 47](../execution/README.md#controls) instead, at partial_dangling,
partial_option and partial_cell. Before, they let moved_while_lent,
cell_while_lent and option_while_lent run to completion here.

- Never finding a conflict: case writers runs to `value 0`, `witness:
  differs from the run`.
- Comparing values that hold no resource: case copied_count stops with
  invalid 6, `run: did not complete`.
- Finding the `mut` input's own binding: row destruction_reserve stops
  with invalid 6 the same way.
- Testing `ref` inputs instead of `mut` ones: case readers stops the same
  way.
- Not stepping to the next binding after an input, or stepping past an
  implicit one: case middle_writer or implicit_writer runs to `value 0`,
  `witness: differs from the run`.
- Binding a lent place as a view at once, or not counting a loan pending
  for a call around: case moved_while_lent then ends with invalid 5,
  `witness: differs from the run`. Before moves asked for pending loans,
  nested_writer ran to `value 8` the same way.
- Not asking for a pending loan when a place moves: case moved_while_lent
  ends with invalid 5 again, and idle_reserve and added_move complete.
- Not asking for one when an owner moves into a clause value: case
  captured_move completes, `witness: differs from the run`.
- Counting every other binding that holds the value, not only pending
  loans: case moved_subject stops with invalid 6, `run: did not
  complete`, since the match's own binding still names the handle.
- Not turning the pending loans into views as the call starts: case
  returned_loan moves the handle out of `same`'s input, and the handle is
  destroyed twice, `run: did not complete`.
- Nor as it becomes a partial application: case lent_partial destroys the
  stream twice, `run: did not complete`.
- Building owned captures in the order of their bindings instead of
  their first uses: case abandoned_owners destroys the buffer first,
  `byte_buffer,file_handle`.

The other changes below are to `lend_argument`, `end_loans` and the
snapshots.

- Leaving a snapshot's union row as an earlier match left it: case
  reused_snapshot is rejected at `consume b`, `verdict: differs from the
  status`.
- Never releasing a match's snapshot: case released_snapshots ends with
  `limit snapshots` at its 33rd match, `verdict: differs from the
  status`.
- Losing a call's earlier loans at an argument that lends nothing new,
  a numeral, a copied count or a place lent already: case
  mixed_arguments is rejected at `close stream`, `verdict: differs from
  the status`.
- Ending only the newest loan of a call: case three_places is rejected
  at `close a`, `verdict: differs from the status`.
- Reborrowing an exclusive loan for reading before trying it whole: case
  whole_loan is a type error, `verdict: differs from the status`.
- Never rejecting a shared loan to the call that holds the exclusive
  one: row overlap is accepted, `verdict: differs from the status`.
- Rejecting every loan of a place that is lent already, the reader
  inside an argument's own call included: row reserve is rejected,
  `verdict: differs from the status`.
- Never ending a loan: case sequenced is rejected, `verdict: differs
  from the status`.
- Not looking inside parentheses: case parenthesized is accepted,
  `verdict: differs from the status`.

The matrix runs after the rows, so these changes stop the replay at a
row first. Run before the rows, it fails on its own at the first program
that disagrees and prints that program. Without the same-call conflict,
`call h h` for a `mut` and a `ref` input is accepted, while the model
says `rejected ownership@263`. Rejecting every second loan rejects
`call h h` for two `ref` inputs, which the model accepts. Without the
rule that a copyable place copies, the handle programs pass and the first
`u32` program the model accepts is rejected. When `copy_states` never adds
an arm's moves to the union, a match whose arm closes `h` followed by `h`
is accepted, while the model says `rejected ownership@317`. Without the
reborrow for reading, the handle and `u32` programs pass and the first
reborrow program, `call h` for a `ref` input with `h` a `mut handle`, is
a type error, while the model accepts it. When a declared value cannot
be lent shared, the first declared program, `call h` for a `ref` input,
is rejected, while the model accepts it.

## Run on Apple silicon

Build each unit like any C0 unit after trimming it, then run the filters
on one program.

```text
cat lyren/syntax/{arena,tokens,lexer,expressions,groups,clauses}.lr > parser.lr
cat lyren/syntax/arena.lr lyren/elaborate/{tree,words,print}.lr > loader.lr
cat parser.lr lyren/syntax/integers.lr lyren/elaborate/parse.lr | trim > parse.lr
cat loader.lr lyren/elaborate/{arena,types,literals,scope,ownership,effects}.lr \
  lyren/elaborate/{expressions,guards,forms,declarations,report,records,sums,variants,main}.lr \
  | trim > checker.lr
cat loader.lr lyren/interpret/{arena,values,evaluate,guards,numerals,records}.lr \
  lyren/interpret/{handlers,operators,overflow,bits,locals,sums,run,main}.lr | trim > evaluator.lr
cat loader.lr lyren/interpret/arena.lr lyren/syntax/{text,fragments}.lr \
  lyren/interpret/{observe,report}.lr | trim > observer.lr
# c0, lower and ld each unit, then:
printf I | cat - lyren/.x/tests/destruction/destruction_overlap.lr | ./parse > image
printf C | cat - image | ./checker
printf D | cat - image | ./evaluator | ./observer
```

On darwin-01 a replica of the suite's harness, whose `build` links
Mach-O objects with the system linker, ran the whole suite, five
compilations, 64 programs and the 344 of the loan matrix included, in
14.2 s of wall time while other builds shared the machine. On Linux CI
the 516 programs of #831 took the suite from
3.7 to 8.9 seconds.

The comparator reads at most 65,536 bytes, the limit of the shared
[row reading](../guards/rows.lr), and the filters' lines, the rows and
the whole programs take 62,321 of them. Keep a new case's program
short, as idle_reserve's handle in place of nested_move's stream.
