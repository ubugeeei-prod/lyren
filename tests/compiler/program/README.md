# Programs of a user

The bootstrap job of CI runs [replay.lyr](replay.lyr) with the
[packaged tools](../../../lyren/generate/program.md#packaged-tools). For each
line `$ NAME` of [transcript.txt](transcript.txt) it writes the tree image of
`NAME.lyr`, the table of its declarations and what the checker solved for it, asks
the generator for the [program of a user](../../../lyren/generate/program.md)
with request `P`, binds it with its runtime, links it and runs it. It has 16 MiB, so that
a program soon reaches a limit, and for a line `$ NAME 256` it has 256 MiB, as one of `lyr`
has. The lines up
to the next one are its standard output, its standard error and its exit status.
An output of 4,096 bytes or more shows its length.

| Program | Shows |
| --- | --- |
| [tree](tree.lyr) | A value of a program that completed. |
| [logs](logs.lyr) | Log entries, spelled as values of text are, before the value. |
| [reuse](reuse.lyr) | Slots that serve again after a fold and after a drop. |
| [blocks](blocks.lyr) | The same for the blocks that hold fields of three words. |
| [kept](kept.lyr) | The same for what lies behind such a block in a box, a sum, a cell and a vector. |
| [alternatives](alternatives.lyr) | 200,000 rounds that match, swap, move and leave [sums without a name](../../../lyren/elaborate/results.md#sums-without-a-name) with a list or a box. |
| [captured](captured.lyr) | 200,000 attempts around [storage and an index](../../../lyren/elaborate/results.md#several-failures), of which five of eight fail behind a list. |
| [deep](deep.lyr) | The drop of a list with far more cells than B0 has frames. |
| [elements](elements.lyr) | [Array literals](../../../lyren/generate/arrays.md) and a table where no element tells the type of all, so the checker does. |
| [first_arms](first_arms.lyr) | Matches in a let whose first arm is a constructor without a payload of a [sum with type parameters](../../../lyren/generate/sums.md). |
| [let_types](let_types.lyr) | Results, options and tuples in [lets](../../../lyren/generate/results.md#types-that-a-let-leaves-open) whose type a later use settles, or nothing. |
| [let_parts](let_parts.lyr) | Arms of a match in a let that each tell a part: floats, a wide number, a sum with type parameters, boxes and the letter of a local function. |
| [mut_results](mut_results.lyr) | Writes through a `mut` loan that a function gives back: of a field, a record in a record, one of two inputs, and through functions as values. |
| [lent_results](lent_results.lyr) | Uses of the `mut` loan that a function gives back: a field of it, its value for a `ref` input, a type letter in between, and elements of arrays, also from a search. |
| [lent_exchanges](lent_exchanges.lyr) | `mem.replace` and `mem.swap` of places that a function gives back: elements, fields, whole records and one of two inputs. |
| [mut_parts](mut_parts.lyr) | 100,000 rounds that write parts which a pattern names with a type `mut t`: in a record, an option, a box and a list, whose old owners serve again. |
| [mut_blocks](mut_blocks.lyr) | Writes, pushes and pops through a name with a type `mut t` for an array or a vector, in a record, a tuple, an option, a result and a sum. In 100,000 rounds the old boxes serve again. |
| [written_texts](written_texts.lyr) | Texts in locals, fields, elements and options that assignments, `mem.replace` and `mem.swap` change, and what read them before. |
| [passed_loans](passed_loans.lyr) | Writes through a second name for a `mut` input: from an arm, in a function value, in a recursion, of an element and of a record. |
| [lent](lent.lyr) | 100,000 loans of an element of a [vector](../../../lyren/generate/vectors.md), each of which ends with its call. |
| [output](output.lyr) | An output that is longer than the buffer. |
| [lines](lines.lyr) | 10,000 rounds of a loop that logs before it calls itself. |
| [arena](arena.lyr) | A request that an arena refuses, with the entry before it. |
| [full](full.lyr) | A heap without a slot left, which fails with the same word. With 256 MiB it has enough. |
| [divide](divide.lyr) | A zero divisor after a refused request that was handled. |
| [refined](refined.lyr) | Divisors of [refined types](../../../lyren/elaborate/refinements.md), whose generated program has no test for zero. That of divide has one. |
| [fitting](fitting.lyr) | Conversions that the checker proved, whose evidence the generator reads. |
| [floats](floats.lyr) | Floating numbers, whose program joins their runtime. |
| [nested](nested.lyr) | The last call that has room, with the longest chain of the runtime below it, and one call more. |
| [leaf](leaf.lyr) | The same for a call of a function that asks for no room itself. |
| [endless](endless.lyr) | Functions that never return, in places that need a result. The [lifter](../../../coda/lift/README.md) has to give their callers one. |
| [exit](exit.lyr), [finished](finished.lyr) | The status that an `exit` says, without a value. |
| [raised](raised.lyr) | A failure that leaves such a `main`. |
| [streams](streams.lyr) | A program without an argument and with an empty input that writes to both streams, and to one that it does not have. |
| [files](files.lyr) | A [file](short.txt), one that is missing and a directory. |
| [saved](saved.lyr) | A file that the program writes, reads and removes. |
| [started](started.lyr) | Other programs with their status, a clock and random bytes. |
| [beside](beside.lyr) | Other programs that run at the same time, one of which waits for another. |
| [aside](aside.lyr) | Files that tasks read while another one writes to a pipe with a name. |
| [talking](talking.lyr) | Tasks that talk to each other over TCP, one that gives up, and errors. |
| [constants](constants.lyr) | Two [constant tables](../../../lyren/generate/arrays.md#constant-tables) stay as they are while arrays and texts come and go. |
| [texts](texts.lyr) | A limit of the program, with status 3. |
| [unwritten](unwritten.lyr) | An element of `stack.array` that nothing wrote is 0, also where the block was that of an array before it. |
| [asked](asked.lyr) | 20,000 requests that a handler with a state answers, one of them from inside another handler. |
| [tables](tables.lyr) | Three vectors of 524,288 numbers, and a fourth one that has no room in 16 MiB. |
| [packed](packed.lyr) | A vector of 2,097,152 octets, whose view is read as `bytes` ten times. |
| [shared](shared.lyr) | A vector and texts that grow towards each other in one space, and a text that has no room in 16 MiB. |
| [bits](bits.lyr) | Sums of `&`, `\|` and `^` of 100,000 drawn pairs of 32 bits and of 50,000 pairs of 64 bits. Python's integers gave them. The [linker](../../../lyren/compiler/backends/native/README.md#compact-linux-programs) has to know the function that joins bits. |
| [placed](placed.lyr) | Elements of one, two, four and nine bytes, with and without a sign, in a table, an array and a slice. [Each load and store](../../../lyren/generate/arrays.md#loads-and-stores) stands in place, and the elements beside a store stay. |
| [placed_vectors](placed_vectors.lyr) | The same in a vector, whose index at the length or past it fails with `bounds`. |
| [levels](levels.lyr) | Loads and stores so deep in a function that only a call has room. |
| [spread](spread.lyr) | Tasks that [go to other workers](../../../lyren/generate/turns.md#tasks-on-other-workers): they read a vector, fill an arena of their own, and one gives its worker back. |
| [at_home](at_home.lyr) | Tasks that have to stay on their worker, since they change a place around them or wait, also through a call, a function that they are given or a task of their own. |
| [divisors](divisors.lyr) | 20,098 words divided by 24 numbers of the program, which needs [both forms of factor](../../../lyren/compiler/backends/native/linux_records.lyr) and no division. Python's integers gave the sums. |
| [tags](tags.lyr) | 20,000 trees whose match reads a [tag](../../../lyren/generate/program.md) from a constructor without a payload or from a slot. |

The checker accepts all of them. The
[placement replay](../placement/README.md#value-programs) and the
[conformance shards](../../../lyren/.x/tests/) run programs of a test, whose
events show what happened to each slot.

Each of these changes makes the suite fail:

- A division that does not read what the checker proved: refined tests its divisors.
- A generator or a C0 that writes the digits of `word_and` in another way: the linker
  does not know the function that joins bits. Teach it the new one.
- A load that forgets the sign, a store that keeps the upper bits of its word or puts a
  half in one byte, a wrong place of the first word of a block or a check that takes the
  length for an index: placed or placed_vectors print another number.
- Loads in place at every level, or up to two levels later: C0 refuses levels, whose
  program nests too deep.
- A factor of a divisor that is one off or lacks its last bit: divisors prints other sums.
- A machine that starts without the tags in front of its slots: tags prints another number.
- Calls for all elements: placed calls `octet_signed`.
- A drop that forgets the slot: reuse prints `main failed with oom`.
- A slot from the list that drops nothing: reuse prints the same.
- A slot from the list that keeps its block: blocks says that the array space is full.
- A slot from the list that drops its block before it leaves the list: kept prints
  `main failed with oom`.
- A drop that calls itself for each field: deep prints nothing and ends with
  status 1. Only deep notices it.
- A buffer that starts over when it is full: output prints its last 9 bytes.
- An entry that waits for the end: texts prints no `before`.
- Functions that leave room for 10 calls instead of 20: nested completes.
- Functions that all ask for room: leaf stops before its first entry.
- A call that ends a sequence but gives no tail call: lines ends with status 3
  before its last line.
- A `stack.array` that keeps the words of its block: unwritten ends with `value 6`.
- Texts that do not count the blocks of arrays: shared completes.
- A block that has the word of its size within its power of two: tables stops before
  its first entry.
- A table that takes no space: constants gives another prime.
- Built texts that start where the tables lie: constants gives another prime.
- A worker that serves requests for the arena of its caller: spread gives another count
  for the next vector.
- A task that leaves although it writes to a vector around it: spread counts the tasks
  that may leave.
- A task that leaves although a call of it writes to a place around it or waits: at_home
  prints other numbers and counts more tasks.
