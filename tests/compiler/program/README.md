# Programs of a user

The bootstrap job of CI runs [replay.lyr](replay.lyr) with the
[packaged tools](../../../lyren/generate/program.md#packaged-tools). For each
program `NAME.lyr` of this directory it writes the tree image, the table of its
declarations and what the checker solved for it, asks the generator for the
[program of a user](../../../lyren/generate/program.md) with request `P`, binds it with
its runtime, links it and runs it. `NAME.out` has its standard output, its standard error
and its exit status. An output of 4,096 bytes or more shows its length.

The program has 16 MiB, so that it soon reaches a limit. `NAME.256.out` is for a run with
256 MiB, as a program of `lyr` has. The comment at the top of a program says what it
shows. To add one, write both files. A program without its `.out` and an `.out` without
its program stop the replay, and it prints how many runs passed.

On Linux on x86-64 each program is built a second time [through
Coda](../../../lyren/generate/program.md#through-coda) and has to do the same, if it only
writes and ends. The others also read files or arguments, start programs or use workers, so
the lifter has to refuse them. The suite fails if fewer than 52 runs go through Coda. Raise
the number in replay.lyr when new programs do.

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
- A text of a worker that keeps its key, or octets that the caller does not take: spread_texts
  prints another text. If it leaves a file open, `again` runs out of descriptors.
- A worker with a loop that keeps its queue, or a caller that keeps a pipe for it:
  spread_talks runs out of descriptors. One that nobody stops: it never ends.
- A task with connections that starts again at home when its worker is full: full_beside
  waits for a second caller.
- A task that leaves although it writes to a vector around it: spread counts the tasks
  that may leave.
- A task that leaves although a call of it writes to a place around it or waits: at_home
  prints other numbers and counts more tasks.
- A program with tasks on other workers, with files or with other programs that does not
  say so in its [second line](../../../lyren/generate/program.md), or one with log entries
  alone that does: the replay names it.
