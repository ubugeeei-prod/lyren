# Runtime of a generated program

Every program joins [runtime.lyr](runtime.lyr), which keeps the words, the texts
and the providers of a machine and prints a value,
[runtime_integers.lyr](runtime_integers.lyr),
[runtime_quotients.lyr](runtime_quotients.lyr), which divides numbers of 128 bits,
[runtime_elements.lyr](runtime_elements.lyr) for [elements of less than a
word](arrays.md#elements-of-less-than-a-word),
[runtime_vecs.lyr](runtime_vecs.lyr) and [runtime_turns.lyr](runtime_turns.lyr) for
[vecs](vecs.md),
[runtime_counts.lyr](runtime_counts.lyr) for [counted owners](counts.md),
[runtime_marks.lyr](runtime_marks.lyr) for printing reordering marks, and
[runtime_utf8.lyr](runtime_utf8.lyr), which finds where octets stop being UTF-8. It
checks a first group of 16 octets. If all are ASCII, it takes two groups
at a time while at least 32 octets remain. Each read fits both the borrowed
slice and the memory. Reading eight adjacent words together lets
[Coda](../../coda/graph/checks.md) check their addresses once. The two
masks are tested in order. The word scanner starts at the first group
with a high bit, even if a scalar extends into the second group.
After a multibyte scalar it
looks ahead four bytes when the slice has that many left. The same
word supplies the next lead and its continuations. For four-byte
scalars the last two bytes must each start with the bits `10`.
A shorter tail goes through the byte reader.
[The boundary test](../../tests/stdlib/text/utf8/windows.lyr) checks a scalar cut
at bytes 32 and 80, a scalar across two groups and errors in both groups.
A program that uses floats says so in its first line and joins
[floats.files](floats.files). [runtime_floats.lyr](runtime_floats.lyr)
implements single and double arithmetic. [runtime_fused.lyr](runtime_fused.lyr)
adds fused operations and conversions. Both the literal reader and quadruple
division round with [binary128.lyr](binary128.lyr).
[runtime_float_text.lyr](runtime_float_text.lyr) writes a hole that shows a
`float 16`, an `f32` or an `f64`. It finds the digits with the
[file](../interpret/float_digits.lyr) that the evaluator uses. C0 leaves out functions that the program does not reach.

The rest depends on who runs it. [runtime_events.lyr](runtime_events.lyr) supplies
the bounded machine. Tests join [runtime_trace.lyr](runtime_trace.lyr) to show
what happened to each slot. The [Wasm poll build](../build/web/poll.md) joins
[runtime_rest.lyr](runtime_rest.lyr) for Coda or
[runtime_poll.lyr](runtime_poll.lyr) for host calls, workers and units
Coda refuses. When all external requests
have poll bindings, [emit_title](functions.lyr) writes `// Poll imports.`
on the second line. [promises.lyr](promises.lyr) adds one `//+` line per
reachable named import. The CLI keeps these signatures with the cached
Wasm for [declaration generation](../build/web/promises.md). The [poll driver](../cli/poll.lyr) selects
[poll_promises.lyr](poll_promises.lyr) for these units and
[poll_timer.lyr](poll_timer.lyr) for the other units using runtime_poll.lyr.

The [collector](literals.lyr) stores each named import with the string
literals. The driver sends its name from that table. Evaluating an S0
byte literal for every request would exhaust memory in a
[long-running loop](../build/web/poll.md#long-running-loops).

The Promise driver knows the reply length and fills a free text room
directly. It returns the room on malformed UTF-8. A [streaming read](../build/web/promises.md#read-a-stream)
can therefore reuse storage as soon as a previous piece goes out of scope.

This page describes the test machine, and
[Programs of a user](program.md) what [program_machine.lyr](program_machine.lyr) does instead.
Either file lays out the tables of the machine, grants and drops the slots and defines
`machine_write`, `log_start`, `log_end`, `print_part`, `machine_fault` for a broken rule
and `machine_full` for a full table, which the shared files and the helpers of
[cells.lyr](cells.lyr) call. So a change of the shared part needs both. A test whose
first line ends in `with host` also joins [test_host.lyr](test_host.lyr), which
answers the operations of the host from a
[recorded run](../interpret/record.md#who-reads-it). If the record has a
[line that is alive](../interpret/record.md#a-line-that-is-alive), the files of
[test_lines.files](test_lines.files) stand in front of the runtime. They hold the
queue of a user's program and the calls of a process, so bind and link build such a
test. Any other joins [test_no_lines.lyr](test_no_lines.lyr).

[runtime_rooms.lyr](runtime_rooms.lyr) says how much room the machine has for built
texts and arrays. In a test with a live line [test_rooms.lyr](test_rooms.lyr) stands in
its place, with 524,288 bytes of built texts and 256 KiB of arrays. A text that the
queue of a line cannot hold is longer than all built texts of another test.

A machine holds the providers, the slots they granted and the provider
that serves the next request. The heap is provider zero. A request on a
provider without capacity fails and never falls back to the heap. Each
grant, failed request and payload cleanup prints one event: the
provider's name, `+`, `!` or `-`, then `N` for a payload that holds a
handle or a block, or its first word otherwise. A log entry is an event too, `log`
and its text, in order with the others, so `(log "start"; note 4)`
prints `log start`, then the callee's `log note`. So is a text of `print` or `println`,
and only `print_part` of program.lyr writes its octets as they are. `debug` gives an
event `log value 3`, as its line has it. The evaluator's
request `L` lists the same entries, as in `logs start,note`. A log entry
and a reported value spell their text as the evaluator prints it, so
one line holds any text: a quote, a backslash and a `$` take a
backslash, a tab, a line break, a carriage return and NUL take `\t`,
`\n`, `\r` and `\0`, any other control takes `\u{H}`, and every other
byte, UTF-8 beyond ASCII included, stands for itself. A text lives in a
table of 2,048 texts and 32,768 bytes, into which `load_texts` copies the text
of each literal before `main` runs, so a literal in a loop takes
no more room. Limit 12 keeps every generated program within the table,
so a full table, which would be a fault, stays out of reach. A text that
the program builds lives in a second table, of 256 texts and 16,384
bytes. Its value is one word, the key of its record. A `str` is two words, where its
bytes start and how many there are, so `string.view` reads the record once and a part that
`str.slice` gives takes neither a record nor bytes. The end of its owner gives the record
and the bytes [back](#room-of-texts), so 256 built texts can live at once, and one more or
too many bytes is a fault, `fault: text space full`. The program of a user, which
`exec --native` runs, has
[more room](room.lyr): 4,194,304 built texts with up to 158 MB. A cell keeps its contents in a third table, of
1,024 records, and its drop gives the record back. One cell more at the same
time is a fault: `fault: cell space full`.
[Arrays](arrays.md#runtime) have a space of their own, too, in which the buffers of
[vecs](vecs.md#runtime) lie.
Dropping a node reports it, gives back the blocks of its fields and drops
the fields right to left. A
constructor without a payload stores
nothing: its value is an immediate tag from `tag_immediate`, above every
slot's handle, which no provider grants and whose drop prints nothing.
A match reads a value's tag with `slot_tag` and its fields with
`slot_first` and `slot_second`, and reading a slot that is not live is a fault. A match
that took a node's fields frees the node with `slot_free`, which gives back
its blocks and prints nothing.

Slots are never reused, so the machine checks ownership as it runs. A
request fills a fresh slot exactly once, and dropping a slot that is not
live is a fault. At the end the result must own every live slot exactly
once after a success, and no slot may be live after a failure. A fault
prints its reason and traps. The final check walks the result as a claim.
It accounts for each handle, including two sharing the same slot, without
printing release events. The block of a field in a slot, as a record, a str or a string,
stays readable for the report of the value and no longer counts as live, and so does a
text, see `left_block`. Then the machine prints `heap` with the number of heap
grants, and `success`, `fail oom`, after a division by zero `fail zero_divisor`, after an
index past the end `fail bounds`, after a shift by the width or more
`fail invalid_shift`, after a conversion of a number that does not fit
`fail out_of_range`, or `fail` with the value that `main` fails with.

A local provider takes the lowest free number when it opens. When it
closes, none of the slots it granted may still be live, and a later
request on it is a fault, so an escape the generator missed would stop
the program. The scopes of one task nest, but a task that [waits](turns.md) keeps its
provider while another one closes an older one. So any number may become free before
those behind it. Each number counts its generations, and a
provider's handle is its number plus `machine_provider_limit` times its
generation, so in a test a handle that outlived its provider faults instead of reaching
the one that took its number. The generations of a number start over once a word
has no room for the next one, so the check misses a handle that is used after exactly as
many more openings of its number. The program of a user only checks if its tasks run on
[other workers](turns.md#tasks-on-other-workers): there every declared provider has a new
generation, so a task that asks one for room ends and starts again at home. The
generator refuses a local provider that leaves its scope before that. A loop that opens one arena per step therefore
runs as long as it likes, while at most 15 providers, declared and
local, are open at once. A reserved slot is filled once or returned,
and one left reserved at the end is a fault too.

## Resuming tasks

After [resumes.lyr](resumes.lyr) visits the [pause points](turns.md), `emit_runtime_points` reads
the pause registers once for the reserved arms and the runtime functions they
need. A program can use all six together, as in
[mixed_scopes.lyr](../../tests/compiler/program/mixed_scopes.lyr).

## Room of texts

[runtime_texts.lyr](runtime_texts.lyr) says where the bytes of a built text lie.

- **Owner.** A `string` owns its text. Its entry on the unwind stack is `text_drop`, so
  whatever ends another owner ends a text too: a scope, a failure, a write over it, a
  cell or a vec around it. No event tells of it. The text of a literal stays.
- **Rooms.** A text takes a room of 16 bytes or of a power of two times that. A room that
  comes back is in the list of its size, and the next text of this size takes it. The last
  room of all goes back to the free space behind it. So a text can take almost twice its
  bytes, and a room never serves a text of another size.
- **Copies.** A literal that is only a text in a hole, as `"${part}"`, takes its room first
  and gets the bytes once, by `text_of`. Any other literal with holes is written behind all
  rooms, since nobody knows its length before, and moves to a free room of its size.
- **Requests.** `string.copy` calls `text_moved`, which asks the selected provider for one
  slot. If that refuses, or no record or room is left, it fails with `oom`, which a program
  can catch. A literal with holes does the same in `text_closed` once all its bytes are
  there, so a text that grows pays again. A text without bytes asks for nothing. Only a
  program with `alloc p` asks for the slot of a literal, see `selects_provider` in
  [handlers.lyr](handlers.lyr), since the heap refuses no slot.
- **Handlers.** Only a program that selects a provider, declares a destructor or has a
  handler that may take `oom` checks each literal, see `texts_answer` in
  [texts.lyr](texts.lyr). In any other one the runtime itself ends the program with
  `main failed with oom`, so its functions need no steps for that.
- **No room.** A dropped slot keeps what it owns until it is taken again. So a text or
  an array without room first calls `settle_slots`, which drops all of that, and tries
  again. A part that then still finds no room behind the others calls `text_cut`, so all
  after it are left out and `text_closed` gives the failure. That drops the bytes and the
  older text that this one grew from. In a [worker](turns.md#tasks-on-other-workers) whose
  task can run again, a full text space ends the worker instead, for the whole program
  may have the room at home. A text from the host has no place for the failure and ends the
  program with `Not completed: the text space is full`.
- **Records.** A free record has 4,294,967,295 as its length. The table takes no more
  records than the most texts that lived at once.
- **Rare cases.** A new text nearly always finds a free record and a free room.
  What is rare, such as a new record, a full table or a new block, is the last call of
  `text_kept`, `bytes_sized`, `block_drop` and `slot_place`. They keep no register over
  a call and need no frame. Coda writes a function with a single call in its place, so
  two places lead to `slot_granted`: another provider and a full table.
- **Reuse.** [reused.lyr](../../tests/stdlib/vecs/reused.lyr) changes and reads values
  that own texts, slots and blocks, and turns over more of each than the machine holds.
- **Growth.** `"${made}…"` at the last use of `made` keeps the room and the record of `made`
  if the new text still fits. The last room can grow in place, but a free room of the
  new size comes first. [text_reuse](../../tests/compiler/placement/values/text_reuse.lyr)
  keeps one text while building the next. The two take turns in the same two rooms.
  The new part is written behind all rooms first and needs free space there.
- **Tests.** The runtime of a test writes `#` over the bytes of a text that ends, and
  a read by its old key is `a text is read behind its end`, until a new text takes the
  record.
- **Workers.** A worker starts with a copy of the texts. `text_spawn` keeps those there
  whatever drops them, since a result may name one by its key.

Some of them end late or only with the program:

- what a task gives that nobody awaits,
- a text in a field of a slot, until another value takes the slot,
- the elements of an array of texts (overwriting an element drops the old text, while
  dropping the whole array still leaves them),
- a text made for `string.view` alone.

No operation of the host gives `bytes`. One that reads them puts them in a vec.
