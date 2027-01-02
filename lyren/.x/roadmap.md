# Roadmap: finish ownership, dependent types and effects, then use them

[The ticks](tests/finish.md) say when each of the three systems is finished,
and one command counts them. This page says in which order the work goes, what
each step has to show, and which rules hold for all of it. It was written on 25
December 2026 from three plans that were tried on the code. Main changes every
few minutes, so look for a step in the recent commits and in the open pull
requests before you start it.

S0 is the bootstrap dialect used to build the compiler. New modules use
Lyren by default. The [workspace settings](../build/commands.md#dialects)
select the dialect for each package.

## The way in short

1. **Modules first.** A file of an S0 tool becomes a file of Lyren,
   one at a time. The filters of Lyren check it, and one more, the
   writer, prints it as S0. The tool around it stays S0 and does not notice. So
   each feature has a real user on the day it lands.
2. **Types in the checker, numbers in a prover.** Proofs about indexes,
   divisors, shifts and lengths get a filter of their own. The checker only
   assumes them. The prover reads the tree and the types, finds the places
   itself and asks [Tono](../../tono/). [Chapter 13](spec/13-solver.md) asks for
   this split.
3. **One table of marks joins all filters.** The checker writes for each node
   its type and what a name denotes. The writer, the prover and later the
   kernel read this table. Nobody computes a type again.
4. **The source trimmer is the first whole tool.** It takes comments and blanks
   out of a source. It is small, each boot runs it over the runtime of native
   tests, and a proof can say that it never writes behind its buffer. No unit
   needs it before C0 reads it, so the units of the trimmer itself can have
   modules of Lyren.
5. **The generator of whole programs goes on with what needs its machine**:
   tasks, cells, arenas and handlers. The writer takes plain functions, module
   by module, and later the two become one.
6. **The bootstrap circle stays S0**: C0, the binder, the lowerers, the linkers
   and the packer. The filters move last, with their written S0 checked in as a
   seed.

The critical path is the room of C0, the writer, the build that knows the
dialect of a file, and the first ports. All else runs beside it.

## First wave: the parts

| Part | What it adds | Ticks | Visible result |
| --- | --- | --- | --- |
| C0 | Done: room for one unit of 1.3 MB, tail calls between two functions, and an evaluator with room for loops | use.2 | A state of a scanner is a function that calls the next state, and `lyr exec` ends a loop of 100,000 turns with its value |
| Marks and writer | The table of marks, and a filter that prints one Lyren module as S0 | use.1 | `text/ascii` in Lyren, used by the formatter |
| Build | A library in an S0 workspace selects `dialect := full` in `.config.lyr` | use.1 | `./x boot` builds a tool with a Lyren module, and nobody sees a second copy |
| Ports | `text/ascii`, the words of `cmp`, the registers of Coda, `num/digits`, `time/calendar`, then the trimmer. Each port deletes its S0 file | use.1, use.2 | `lyr fmt`, `lint`, `docs` and the editor run Lyren code |
| Plain values | A value copies when all its parts copy. `let` takes a value apart | own.5, own.6 | `calendar` and `digits` take pairs apart with `let` |
| Loans | Numbers and patterns look through a loan. `cell.get` and `cell.replace` | own.2, own.3, own.4 | A list is summed without giving it away |
| Slices | `slice.len`, parts, the bytes of a text, text patterns, and the guard `i < slice.len xs` | own.11 | `text/scan` reads a source under proved indexes |
| Prover | The filter of its own for each index, divisor, shift and conversion | dep.1 | `lyr check` names each place that a program does not prove |
| Rows | A row becomes a list. Allocation is visible as `/ alloc, fail oom` | eff.1, eff.3, eff.4, eff.5 | `num/arithmetic` says `/ fail overflow` in place of a mark |
| Host | An operation is declared without a value and has an effect of its own. The evaluator answers from a table | eff.6, eff.7, eff.13 | `cat` reads files, writes bytes, and leaves with 1 if a file is missing |
| Soundness | Drawn programs with a model of ownership in CI, and only what may cross a task crosses it | own.1, own.14 | The log of CI says how many programs were drawn, accepted, refused and wrong |
| Lengths | A number in a type may have a name, be computed or be an erased input | dep.5, dep.6 | One `sum : {n : nat} -> ref (array u32 n) -> u32` for all lengths |
| Generator | Failures that carry a sum, loans of owners, `join` and `race`, captured owners | eff.2, eff.11 | The everyday programs of [RUN.PROG](tests/evaluation/programs/) run natively |
| Kernel | Proofs about unsigned words, and a suite that replays the evidence of the prover | dep.10 | CI checks each proof of a tool a second time |

At the end of this wave four modules of the standard library, one of Coda and
the trimmer run in Lyren in each build. The examples of the chapters
[8](spec/08-recursion.md) and [26](spec/26-destruction.md) run in all stages. A
program reads a file and says so in its type. Tono proves the indexes of the
trimmer.

## Second wave: the base of all tools

| Part | What it adds | Ticks |
| --- | --- | --- |
| Texts | `text/scan`, `find`, `split`, `lines`, `utf8`, `copy` and `encoding/little` as Lyren modules | use.1 |
| Prover joined | A site without a proof adds `bounds?` to the row. A second run of the checker takes it out or makes it `fail bounds`. There is never a third run | dep.2, use.4 |
| Failures in modules | The writer prints `/ fail e`, `?` and `attempt`. `num/division`, `encoding/json` and `flags` lose their marks for "nothing" | use.5 |
| Places | `let mut`, `p.x := v`, `ref e`, `mut e`, one field moved or lent, loans as results | own.7 to own.10 |
| Endings | A destructor of a type, `linear`, `defer`, and `let _ := with h;` | own.13, eff.9, eff.10 |
| Host tools | The host module, `fs` and `io` with rows. Each open file has one owner | use.6, use.7 |
| Measures | The group filter asks the prover whether `hi - lo` shrinks | dep.4 |
| A proof in a tool | An erased count of the bytes that may still come, so the trimmer needs no guard before a write | use.8 |

## Third wave: whole tools, proofs and handlers

- **Whole tools.** `lint` first, then `docs` and `fmt`, module by module.
- **Propositions** (dep.7, dep.8). First user: `text/find` gives a place that is
  inside of the text, and its caller needs no guard.
- **Lemmas** (dep.9). A recursive function whose result is a proposition,
  checked by the kernel and closed by `opaque`. See [which proofs reach a
  program](proof_work.md) for the first call to check and the order of work.
- **Plain handlers** (eff.8). Declared operations with handlers that go on at
  once or never. First users: the findings of `lint`, and the output of `docs`
  that a test catches.
- **Facts and writes** (own.17). A write forgets the facts of the places that it
  can touch, and no others.
- **Containers and sharing** (own.12, own.15). Arrays and vecs own their
  elements. `mutex`, `arc` and `rc` follow the table of
  [chapter 21](spec/21-resources.md#sharing-and-asynchronous-work).
- **The rest of the standard library.**

## Fourth wave: one lowering

- The generator prints plain functions with the writer. Its machine stays for
  cells, arenas and futures.
- Atomics, pointers and layout values run natively (own.16), and so do tasks
  that wait inside an arm or own storage (eff.11).
- The kernel replays each proof of the tools in CI (dep.10).
- A second analysis of ownership reads the same marks and judges the accepted
  programs again. Two opinions that differ stop CI.
- Coda, `lsp`, `cli`, `build` and `document` move.

## Fifth wave: the filters, and what is left of the language

- The filters, the writer, the prover and Tono move (use.3). Their written S0 is
  checked in as a seed, as `compiler.b0` is, and CI compares it with a fresh one.
- Families with an index (dep.12), levels (dep.11), handlers that wait,
  `retry` and `timeout` (eff.12), owners along a proof (own.18) and rows in the
  kernel (eff.14).

## The order of modules and tools

Each imports only what stands above it.

| | Module or tool | What the S0 file could not say |
| --- | --- | --- |
| 1 | `text/ascii` | `u8`, `option` |
| 2 | `cmp`, the words of `num/digits` | Sums as answers, no mark for "no digit" |
| 3 | The registers of Coda | A register or a slot, as a sum |
| 4 | `time/calendar` | Records, `let` with a pattern |
| 5 | The source trimmer | States as sums, proved reads and writes |
| 6 | `text/scan`, `find`, `lines`, `split`, `utf8` | Slices, facts that a function gives back |
| 7 | `encoding/little`, `text/copy`, the rest of `digits` | Element writes with proofs |
| 8 | The places and cells of Coda | A type for each kind of row, `fin rows` |
| 9 | `num/arithmetic`, `division`, `encoding/json`, `flags`, `checksum` | `/ fail e` in place of marks |
| 10 | The host module, `fs`, `io` | Rows, owners with a destructor |
| 11 | `collections` | Vecs that own |
| 12 | `lint`, `docs`, `fmt`, `document`, `fuzz` | Records of buffers, lent field by field |
| 13 | `cli`, `build`, `lsp`, Coda | Tasks, locks, handlers |
| 14 | The filters, the writer, the prover, Tono | All of it |

## Rules for every step

1. **Both sides.** Each change has a case that is accepted and runs, and a near
   one that is refused at a named place. `unsupported` is never a pass.
2. **An accepted program that is wrong is the worst result.** An honest
   `unsupported` with a place is better.
3. **One step, one landing**, as [small pull requests](../../.github/CONTRIBUTING.md#commit-and-merge-policy).
4. **New code goes into new files**, since many files of the checker are nearly
   as long as a file may be.
5. **The checker may grow to 200,000 tokens.** An image holds 262,144
   instructions, and the checker needs 1.12 for each token. Above that, the
   ownership pass becomes a filter of its own that reads the marks. A new
   analysis starts as its own filter.
6. **The boot.** 25 seconds is the end, 10 seconds is the goal.
7. **A port deletes its S0 file** in the same pull request. No wrapper, no
   second copy. The tool prints the same bytes, or the pull request says why not.
8. **The checks of S0 stay** in the written text. A wrong proof can stop a tool.
   It cannot read outside of a buffer.
9. **Nothing dangerous crosses to S0**: no owner, no proof input, and no two
   buffers of which one is `mut`.
10. **A port uses the new forms.** One that reads like S0 is not done.
11. **The specification first.** Where a chapter is silent, the step writes the
    sentence and its case in the same pull request.

## Decisions behind the order

Each can be turned around. Write the reason here if you do.

- The prover is a filter of its own. With Tono and the facts inside, the checker
  would pass the 262,144 instructions of an image.
- The checker runs at most twice for a unit, and a search that ends at a limit
  is `open`, never `refuted`, as [chapter 30](spec/30-execution.md#indexing)
  asks.
- The dialect of a file stands in the graph of the build, not in the file and
  not in its name.
- Written S0 is made in the boot and never checked in, but for the filters in
  the fifth wave.
- A value copies when its parts copy. A `new` type never does, not even one
  around a number.
- `let drop := | (s : t) -> …` is the destructor of a type. It may have effects,
  but it neither fails nor waits.
- Host operations are declarations without a value. Rows are lists, and brackets
  group them. Plain handlers come before those that wait.
- The length of a slice is `slice.len xs : u32`, as chapter 43 names that of a
  vec. For texts the names of [chapter 14](spec/14-data.md) stay.
- The difference of two `nat` stays unsupported, and allocation stays visible in
  a signature.
- A state machine in Lyren is a function for each state, since a call in
  last position takes over the frame. Sums stay the style for states that
  something keeps.

## Risks

| Risk | First sign | Answer |
| --- | --- | --- |
| The checker is full | 200,000 tokens | The ownership pass becomes a filter of its own |
| The second run of the checker changes more than rows | Two runs differ in the type of a node | Compare the marks of both. A difference is a bug and stops the unit |
| Tono takes long on real modules | A goal above 50 ms, a module above 300 ms | Keep the answers under the digest of the goal, and cut the facts to its names |
| The written text is slow | `fmt` is above 3% slower | Keep state in inputs, not in results |
| Two people port the same file | A conflict in a deleted file | Open the pull request as a draft before the port starts |
| The writer and the generator disagree | The suite of the writer | The evaluator decides. Both are compared with it on each accepted program |
| A fact is trusted that S0 broke | A trap in a written module | Checks at the entry of a module |
