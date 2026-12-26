# Runtime of a generated program

Every program joins [runtime.lyr](runtime.lyr), which keeps the words, the texts
and the providers of a machine and prints a value,
[runtime_integers.lyr](runtime_integers.lyr),
[runtime_quotients.lyr](runtime_quotients.lyr), which divides numbers of 128 bits,
[runtime_elements.lyr](runtime_elements.lyr) for [elements of less than a
word](arrays.md#elements-of-less-than-a-word),
[runtime_vectors.lyr](runtime_vectors.lyr) for [vectors](vectors.md), and
[runtime_utf8.lyr](runtime_utf8.lyr), which finds where octets stop being UTF-8.
A program that names `f32` or `f64`
says so in its first line and joins the files of [floats.files](floats.files), too:
[runtime_floats.lyr](runtime_floats.lyr) and [runtime_fused.lyr](runtime_fused.lyr).
The second one is `fma`: it adds `z` to the exact product, in two words or, at `f64`, in
four, and rounds once.
C0 leaves out the functions that a program does not reach, so the condition saves
the others no instruction, but 19,400 of the bytes and 5,900 of the tokens that C0
reads.

The rest depends on who runs it. [runtime_events.lyr](runtime_events.lyr) is for a
test and shows what happened to each slot. This page describes it, and
[Programs of a user](program.md) what program.lyr does instead. Either file lays
out the tables of the machine, grants and drops the slots and defines
`machine_write`, `machine_log`, `machine_fault` for a broken rule and
`machine_full` for a full table, which the shared files and the helpers of
[cells.lyr](cells.lyr) call. So a change of the shared part needs both. A test whose
first line ends in `with host` also joins [test_host.lyr](test_host.lyr), which
answers the operations of the host from a
[recorded run](../interpret/record.md#who-reads-it).

A machine holds the providers, the slots they granted and the provider
that serves the next request. The heap is provider zero. A request on a
provider without capacity fails and never falls back to the heap. Each
grant, failed request and payload cleanup prints one event: the
provider's name, `+`, `!` or `-`, then `N` for a payload that holds a
handle or a block, or its first word otherwise. A log entry is an event too, `log`
and its text, in order with the others, so `(log "start"; note 4)`
prints `log start`, then the callee's `log note`. The evaluator's
request `L` lists the same entries, as in `logs start,note`. A log entry
and a reported value spell their text as the evaluator prints it, so
one line holds any text: a quote, a backslash and a `$` take a
backslash, a tab, a line break, a carriage return and NUL take `\t`,
`\n`, `\r` and `\0`, any other control takes `\u{H}`, and every other
byte, UTF-8 beyond ASCII included, stands for itself. A text lives in a
table of 2,048 texts and 32,768 bytes, into which `load_text` copies the text
of each literal before `main` runs, so a literal in a loop takes
no more room. Limit 12 keeps every generated program within the table,
so a full table, which would be a fault, stays out of reach. A text that
the program builds lives in a second table, of 256 texts and 16,384
bytes, and a part that `str.slice` gives takes one of the 256 and none of the bytes. Built texts copy, as every text does, so nothing frees them yet,
and the 257th built text or the 16,385th byte is a fault: `log "${n}"`
builds one text a turn, so 256 turns fit and a 257th stops with
`fault: text space full`. A text that goes on where the newest one ends shares its
bytes. The program of a user, which `exec --native` runs, has
[more room](program.lyr): 4,194,304 built texts with up to 158 MB. A cell keeps its contents in a third table, of
1,024 records, and its drop gives the record back. One cell more at the same
time is a fault: `fault: cell space full`.
[Arrays](arrays.md#runtime) have a space of their own, too, in which the buffers of
[vectors](vectors.md#runtime) lie.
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
prints its reason and traps. The final teardown runs no drops, so it
prints no events. Then the machine prints `heap` with the number of heap
grants, and `success`, `fail oom`, after a division by zero `fail zero_divisor`, after an
index past the end `fail bounds`, after a shift by the width or more
`fail invalid_shift`, after a conversion of a number that does not fit
`fail out_of_range`, or `fail` with the value that `main` fails with.

A local provider takes the next free number when it opens. When it
closes, none of the slots it granted may still be live, and a later
request on it is a fault, so an escape the generator missed would stop
the program. Scopes nest, so the newest provider closes first and frees
its number for the next one. Each number counts its generations, and a
provider's handle is its number plus `machine_provider_limit` times its
generation, so a handle that outlived its provider faults instead of reaching
the one that took its number. The generations of a number start over once a word
has no room for the next one, after 16,777,215 in a program. So the check misses
a handle that is used after exactly 16,777,216 more openings of its number. The
generator refuses a local provider that leaves its scope before that. A loop that opens one arena per step therefore
runs as long as it likes, while at most 15 providers, declared and
local, are open at once. A reserved slot is filled once or returned,
and one left reserved at the end is a fault too.
