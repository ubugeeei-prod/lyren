# Later features, caches and artifacts

[Contents](README.md) · [Overview](overview.md) · [Instructions](instructions.md) ·
[Decisions](decisions.md) · [Verification](verification.md)

Status: proposed. This page keeps what was decided about 25 features that Lyren does not
need in Coda now, and about sessions, caches and artifacts. It replaces chapters 24, 25
and 30 to 33 and the sections on these features in all other chapters. The
[old text][old] has the full designs.

## 1. Rules for a return

[ADR-075](decisions.md#adr-075) sorts the features. The tables below have three kinds of
entries: what the feature adds, what is decided if it returns, and what has to be
settled before.

1. A feature returns for a measurement or for a program that the present forms cannot
   express. Being in the old design is no reason.
2. It comes as new forms of the JSON. An old reader refuses them with P8, so a module
   has no list of features ([ADR-069](decisions.md#adr-069)).
3. It brings its rule in the verifier, its meaning in the interpreter, its duties for
   each pass and one refused module for each reason.
4. Each input has one result or one trap. A failure that a program can handle is a value
   or an edge, never a trap.
5. A target that cannot do it refuses the module. It never uses another meaning.
6. Every handle that stands for a duty, such as a thread to join, is linear. It is used
   exactly once on each path, and it is never stored in flat memory.
7. A pass keeps the order of its actions, and cleanup runs once on every way out.

Old trap and refusal codes of the features have no meaning any more. Where the old
chapters contradicted each other, the entry under *Settle first* says so.

## 2. Written by the lowering

The front end writes these 17 features with the needed forms. The
[overview](overview.md#4-how-lyren-reaches-words-calls-and-branches) says how. A form of
its own can only make them faster or easier to check.

### 2.1 Numbers

| Feature | Adds | Decided | Settle first |
| --- | --- | --- | --- |
| `wideint` | Types `int<N>` and `uint<N>` for N from 1 to 65,535 | The sign is part of the type, and `int<32>` is not `i32`. Results are modulo 2^N, a shift count is modulo N, and only a zero divisor traps. In memory ceil(N / 8) bytes, aligned to the largest power of two that divides this size, up to the limit of the target. Unused high bits are 0, and other codes are invalid | Which loss a sequence of words has, for example in long additions. An operation with a carry may be enough |
| `f128` | binary128 with the operations of `f64` | 16 bytes, aligned to 16 or to the limit of the target. One rounding, ties to even, one NaN ([ADR-076](decisions.md#adr-076)). It never becomes a shorter float silently. It crosses a foreign boundary only if the ABI of the target has the type | A target with hardware for it, or a program in which the library is too slow. The old text kept the payload of a NaN, and ADR-076 decides against that |
| `fin` | Types `fin<N>`, the numbers from 0 to N − 1, and `range<T,L,H>` | N is 1 to 2^64 − 1. The layout is that of the smallest word for N − 1. Leaving the type is exact, entering it is checked, and so is every operation that can leave the range | Only the fact is useful, not the type: a list beside `blocks` that names a value and its range. A reader has to be able to check it. The old chapters had three different traps for a value outside |

### 2.2 Memory and data

| Feature | Adds | Decided | Settle first |
| --- | --- | --- | --- |
| `cert` | A linear value that proves two ranges disjoint | Nothing at run time. `split` needs none, since its first part is defined as the interval ([ADR-016](decisions.md#adr-016)) | A bound that the verifier cannot derive. Then the producer sends a proof, and a small checker reads it. That checker does not exist |
| `state_regions` | A named part of a state, with create, split, join | A region is a state for one range. It belongs to one thread, is not stored, and all parts are joined before the object ends | Nothing. `split`, `merge` and grants in a type do the same |
| `arena` | Objects that end together | The library takes one large object and hands out parts. Reset needs the grants of all parts. A reservation inside counts as an allocation, also without a general heap | How the parts come back to one state if their number is not constant |
| `collections` | Slices, spans, owned spans, vectors and tuples as types | A view has five properties: address, length, owner, whether it is writable, and the release function ([ADR-062](decisions.md#adr-062)). Read-only is the default. The rules at a boundary stand in [machine code](machine.md) | A loop in which separate values for address and length hide a fact |
| `mutable_views` | Writable views as other types | A writable view can become a read-only one. The way back does not exist | Nothing. The mode of a grant says it |
| `niche` | Sums without a tag | Exactly one alternative has a payload, and the others use its unused codes. [Types](types.md) has the present rule for the producer. No unused code comes from a pointer. A code that no alternative uses has no meaning, and a match sends it to its last edge | A pass that needs to know that a word is such a code |

### 2.3 Threads

Lyren's [memory model][l22] and its [structured concurrency][l29] decide what a program
means. Coda sees foreign calls, atomics and shared grants.

| Feature | Adds | Decided |
| --- | --- | --- |
| `threads` | Forms to start, join, await, race and detach a thread, and to yield | The handle is linear and keeps the last state of the child until the join |
| `tls` | One object for each thread | It starts with a constant when the thread starts and ends with the thread. Only that thread uses it, and no `free` ends it. A target without it refuses |
| `channels` | A queue with a fixed capacity | First in, first out. Capacity 0 means that both sides meet. A handle can be copied, and closing it closes the channel for all |

If threads get forms, these rules hold:

- Each thread has its own state. The state of a child comes from a `split`, and the join
  merges what is left. A join never makes a new grant.
- The start makes earlier writes of the parent visible to the child. The end of the
  child does the same for whoever joins it. Time, `yield`, scheduling and volatile
  access make nothing visible.
- A race cancels the loser and waits for it. A detached child must not reach the stack
  or the thread storage of its parent.
- A failure of a child arrives at the join as a value. A failure of a detached child
  ends that thread and does not reach the parent.
- The interpreter takes the threads in turn by number. Another order is an input of the
  run, so a run can be repeated.

For channels:

- An element is never `state`, `own` or another linear value.
- A send happens before the receive that takes its element.
- Close keeps the elements that wait. A receive gives them first and then says *closed*.
- A send on a closed channel is an error. The old text had a trap here, which rule 4 of
  section 1 excludes.
- A send that does not wait says whether there was room.

Settle first: who names the platform calls, and a form that gives two threads grants for
the same bytes. Both are open for the present forms too. For channels it is also open
what happens to an element that found no room. The old text dropped it.

### 2.4 Control

| Feature | Adds | Settle first |
| --- | --- | --- |
| `async` | Futures and tasks, `suspend`, wakers, cancellation | A measurement in which the state machine of the front end is larger or slower than one that a pass could build |
| `handlers` | Installing a handler, `perform`, `resume`, `abort` | Whether a continuation is a second stack or a function that the compiler splits. Without that choice no cost can be stated. Then the two points below |
| `effect_rows` | A list of effects in each function type, with a variable for the rest | Whether an optimizer loses something that a [summary](optimization.md) of the function cannot say |
| `fail` | An ending `fail`, and a call with an edge for failures | A measurement of the tag and its `switch`. An ending like `alloc` with two edges is the likely form |

**`async`.**

- Creating a future does not run its body. A future has one owner, and polling gives it
  back.
- The state goes into each poll and comes out of it. It is never stored in the future.
- No linear value except the state lives across `suspend`.
- Cancellation arrives only at `suspend` and at a declared check. Effects before the
  last suspension stay.
- Cleanup runs in the reverse order of acquisition and cannot be cancelled. What a
  failing cleanup does to the outcome is fixed by [Lyren][l29], and so are the order of
  events in one batch and the history of 16 events.
- Waking something that has ended does nothing.
- A path has a finite bound for its suspensions, or it is *unknown*.

**`handlers`.**

- A continuation is linear: a clause resumes it or aborts it, exactly once. It is valid
  while its handler is installed, and only in its own thread.
- `abort` runs the cleanup of the part that is given up.
- A handler sees operations only. It does not catch traps and cancellation.
- Each thread has its own stack of handlers.
- Open: who gets the value of `abort`. The old text gave it to the place of `perform`,
  but with the type of the whole handled expression.
- Open: an operation without a handler. The old text had a trap, which rule 4 excludes.

**`effect_rows`.**

- A row may promise too much, never too little. A function with fewer effects can stand
  where more are allowed.
- A handler removes exactly the operations that it names. It cannot remove an effect
  that a row variable hides.
- A row says which kinds of effects occur, not how often. Amounts are
  [bounds](types.md#7-resource-bounds).
- The old design had 20 tokens, up to 1,024 entries in a row and up to 64 variables in a
  function.

**`fail`.**

- A failure is a value of a known type. It does not unwind a stack.
- The cleanup of a function has run before its caller sees the failure. The state goes
  on to the caller.
- A failure that nobody handles ends the program. This is another outcome than a trap.

### 2.5 Choosing code by processor

`feature_dispatch` adds a test for a feature of the processor and tables of variants.

- A feature is present or absent for a whole run.
- The variants of a function have one signature and one meaning. They differ in speed.
- The first variant in the order of priority whose features are all present is taken.
  The old text had a trap if none fits. A variant for the base of the target avoids it.
- Code that needs a feature is reached only behind its test. Inlining and linking keep
  the test. The linker refuses a call around it.
- On x86-64 the answer comes from `cpuid` and `xgetbv`, since the system has to save the
  registers too. On AArch64 it comes from the `ID_AA64` registers. In Wasm it is an
  immutable import.

Settle first: which programs gain more from a choice at run time than from a build for
one processor. Without variants in one module a foreign call and a `switch` are enough.

## 3. Later

### 3.1 Vectors (`simd`)

| Subject | Decided |
| --- | --- |
| Types | `vector<T,N>` with a word or a float as T, and `mask<N>`. N is 1 to 65,535, and a vector has at most 65,536 bits |
| Meaning | Each lane has the result of the scalar operation |
| Memory | Lanes without padding, lane 0 first. Bit i of a mask is bit i mod 8 of byte i / 8, and unused bits are 0 |
| Access | The whole range is checked before any lane is read or written. No access goes past the last element, not even one whose result is dropped. The tail uses a mask or scalar code |
| Reductions | The instruction fixes the order, and each step rounds once. Another order gives other floats |
| Shuffles | The indices are literals. A lane number that is a value has to be proved to be below N |

Settle first:

- One width of 128 bits, which every target has, or widths of the target. Registers
  whose size is known only at run time have no answer here.
- Whether a conversion or an insertion may trap. The old text had both.
- The order of a reduction: from lane 0 up, or a fixed tree. The old chapters had both.
- Which loops of the pinned workloads gain. The [optimization plan](optimization.md) has
  the passes that would write such code.
- Results of NaN lanes follow [ADR-076](decisions.md#adr-076), not the old rule that
  kept the payload.

### 3.2 Relaxed floats (`fastmath`)

`fmuladd` is the only relaxed form now. It covers what the `fast` profile of
[Lyren][l15] permits: joining a multiplication with the one addition that uses it.

The old design had seven flags on an instruction.

| Flag | Problem |
| --- | --- |
| `nnan`, `ninf` | They promise that no NaN or infinity occurs. If one does, something has to happen, and Coda has nothing undefined |
| `nsz` | The sign of a zero becomes free. The old text also said that the sign is kept |
| `arcp`, `reassoc`, `afn` | The result depends on what the compiler chose. Lyren forbids them |
| `contract` | This is `fmuladd` |

A relaxation is a finite set of results for each input. It never adds or removes a trap
and never changes the order of memory actions. Settle first: which set, and a program of
Lyren that is allowed to use it.

### 3.3 Debug data (`debug`)

| Subject | Decided |
| --- | --- |
| Content | Function, block or value, with file, line, column and the name in the source |
| Effect | None. A module without the data gives the same machine code |
| Formats | DWARF 5 for ELF, Mach-O and boards, CodeView for Windows, the `name` section for Wasm |
| Image | Debug sections are not loaded. Stripping them changes no loaded byte |

A raw flash image has no debug sections. Its data is a separate artifact.

Settle first: whether the records stand in the module or beside it, since old decisions
chose both. Then how a pass carries the name of a value along, and what a debugger shows
for a value that a pass has removed.

### 3.4 Dynamic linking (`dynamic`)

| Subject | Decided |
| --- | --- |
| At start | Imports and exports with a symbol and, on ELF, a version. The loader resolves them before the first instruction |
| At run time | Load a library, find a symbol, unload. Each of them can fail, and the failure is a value |
| Trust | The loader is an assumption with a name. It compares target and ABI version before it looks up a symbol |
| Visibility | *Hidden* is not exported. *Protected* is exported, and no other library can replace it. A *default* symbol of ELF can be replaced |
| Unloading | Ends all objects of the library |
| Formats | ELF with PLT and GOT, Mach-O with stubs, Windows with its import table, Wasm with imports |

Settle first:

- What shows the type of a found function. A `ref` has always the right type, and a
  symbol has only a name. A record of the signature beside the symbol is the likely
  answer.
- What shows that nobody uses the library when it is unloaded. The old handle could be
  copied, and a later access was a trap.
- Whether a static program loses anything. Lyren's ordinary programs have no loader.

### 3.5 Component Model (`component`)

The rules of [Lyren][l35] come first: version-locked worlds, the Canonical ABI, no
silent use of Preview 1. These decisions add to them.

| Subject | Decided |
| --- | --- |
| Target | The old name is `wasm32-component` |
| Identity | World, version, digest of the world and revision of the Canonical ABI are part of the target. Another one of these is another target |
| Result | A component whose version word is `0d 00 01 00`, with one core module inside |
| Names | `foo_bar` becomes `foo-bar`. Two names that become equal are refused |
| Words | The boundary declaration says for each `i32` which WIT integer it is. The old table took `s32` for all of them, which loses `u32` |
| Records, sums, lists | `record`, `variant`, and an address with a length |
| Calls | Up to 16 flat inputs and one flat result. Beyond this, a pointer to memory 0 |
| Incoming data | UTF-8, lengths, tags, characters, alignment and handles are checked before a value exists |
| Handles | `borrow` is valid during the call. `own` is dropped exactly once |
| Allocation | The adapter has its own `realloc` and `post-return`. `post-return` frees the result after the host has copied it and never traps |
| Refused | 64-bit memory, asynchronous functions, a world without a version, `state`, `own` and references as values of an interface |

The limits were 64 levels of types, 16,777,216 bytes in one string or list, and 65,536
handles. Settle first: the [Core profile](wasm.md) with memory works, and a host for the
tests is pinned.

### 3.6 Boards (`board`)

The [board contract of Lyren][l36] decides reset, vectors, memory and faults for a
Cortex-M3. These decisions add to it.

| Subject | Decided |
| --- | --- |
| Description | Base and size of flash and of RAM, top of the stack, vector table, reset function, number of interrupts up to 240, and the output: ELF32, raw flash or both |
| Vector table | 16 entries of the system and one for each interrupt, 4 bytes each. Entry 0 is the top of the stack and entry 1 the reset function |
| Handlers | No inputs, no results, no suspension. They follow AAPCS32 |
| Absent | Imports, thread storage, a general heap, a loader |
| Stack | Aligned to 8 bytes. Its size comes from the [charges](memory.md) |

Settle first:

- `ptr` has 32 bits there, and `address` gives an `i64`.
- The old text aligned the vector table to 16 bytes. Lyren asks for at least 128 and for
  the next power of two that covers the table. Lyren's rule holds.
- The old name of the target was `thumbv7m-unknown-none-eabi`. Lyren's is
  `thumbv7m-none-eabi`.
- A header `CODAFLSH` of 64 bytes in raw flash was our own invention. No loader reads
  it, so it needs a user first.

### 3.7 Targets without an operating system

These are `x86_64-unknown-none` and `aarch64-unknown-none`, with ELF64, static linking
and the C convention and first feature of the [Linux target](machine.md#12-targets).
A [board](#36-boards-board) follows the same rules.

| Subject | Decided |
| --- | --- |
| Imports | None. A module with one is refused, also behind a C boundary |
| Memory | `slot` and flat memory. `alloc` is refused, because nobody serves it |
| Absent | libc, start code of a system, loader, thread storage, `read` and `write` |
| Exports | In the C convention, called by the code that starts the image |
| Release of owned bytes | A function that the caller passes or that the module defines |
| Stack | The image gives the bounds. No limit of a system stands behind it |

Settle first: who starts the image and with which stack, and what a trap does there. The
old text had an entry `coda_entry` and a trap for a full stack.

## 4. Not used

### 4.1 Garbage collection (`gc`)

Lyren has no mandatory tracing collector. The design is for other front ends.

| Subject | Decided |
| --- | --- |
| Reference | A type of its own, `gc`. No arithmetic and no way to a word. So a collector can move objects |
| Lifetime | No owner and no `free` |
| Roots | Live values at a safepoint, marked slots, globals, thread storage, buffers of channels |
| Collection | Only at a safepoint, while all threads stand at one |
| Barrier | After a reference is stored in an object, in the same block and without a safepoint between |
| Foreign code | Gets a handle or a pinned object, never a bare reference. A pin has an end |
| Interpreter | Marks and sweeps in the order of object numbers and moves nothing |

Settle first: a front end that needs it. The old chapters disagreed on two points. Some
allowed offsets, loads and stores with a reference and one did not. The table takes the
strict rule, so an access needs forms of its own. One chapter put the barrier after the
store, another one before the store ends.

### 4.2 Exceptions (`exceptions`)

Lyren has no runtime that unwinds a stack. The design is for other front ends too.

| Subject | Decided |
| --- | --- |
| Value | A tag that the module declares, and a payload of its type |
| Forms | Throwing, a call with an edge for exceptions, and passing an exception on |
| Order | The code for cleanup runs before the objects of the frame end |
| Boundary | An exception never crosses foreign frames that are not prepared for it. A foreign function throws nothing unless its declaration says so |
| Traps | A trap is no exception. It runs no cleanup, and nothing catches it |
| Threads | An exception ends at the start of its thread and arrives at the join as a value |
| Formats | Itanium tables for ELF and Mach-O, SEH for Windows, exception handling of Wasm, ARM EHABI |

Settle first: a front end that needs it, and what happens if cleanup throws. One old
chapter replaced the first exception, another one ended the program.

## 5. Sessions

A session keeps results between two builds of one process. The sessions of Wire v0 were
removed upstream at `21b7b071`, and their interface goes with them. A new one follows
these rules. Lyren decides [storage and leases][storage].

1. A session owns one published generation: a module that was accepted, and the results
   that belong to it.
2. An update prepares everything aside and publishes it in one step. If it fails, the
   published module, results, counters and leases are as before.
3. An update that started from an older generation cannot replace a newer one.
4. A reader takes a lease together with the generation that it selects. Nothing of this
   generation is reused or freed before the last lease ends.
5. An answer from a session has the same bytes as the answer of a new process.
6. The answers *done*, *refused*, *too large* and *missing* are different.

The operations were open, update, query, lease, release, publish, evict and close.

## 6. Artifacts

### 6.1 Keys

Lyren fixes the [form of a key][query]. A key for a result of Coda holds these inputs. A
missing one means that a wrong result can be used.

| Group | Inputs |
| --- | --- |
| Question | Kind and version of the query |
| Tools | Revisions of the reader, verifier, pass, checker and code generator |
| Subject | Name, signature and digest of the function or module. Digests of the functions that its calls name |
| Target | Target, ABI version, limits, device mappings, protocols |
| Options | Profile of the build, order of passes, budgets, positions on or off |
| Observations | What was read, in order, with lookups that found nothing |
| Summaries | Which summaries were read, apart from the bodies that were copied |

- Time, number of workers and the path of the checkout are never in a key. A name of a
  file is relative to a logical root.
- An empty list of observations and an unknown one are different.
- Functions that call each other in a circle have one key together.
- Bodies may be shared if representation, operations, cleanup and effects are equal and
  nobody can see the address.
- Two types with one layout may share machine code. The names that Lyren gives them stay
  in the key of the interface.
- A cached module or machine code is [checked](verification.md) like a new one.
- Optimization over the whole program happens only on request
  ([ADR-059](decisions.md#adr-059)).

### 6.2 Eviction

The [rules of Lyren][storage] hold. Coda's results fall in two classes.

| Class | Examples | On pressure |
| --- | --- | --- |
| Can be computed again | Optimized modules, machine code, summaries, positions | Goes first |
| Belongs to a public contract | Checked interface, released output | Stays. The old text let the interface go last, but Lyren evicts only what can be computed again |

A full cache ends no build. The build goes on without storing.

### 6.3 Container

The [container of Lyren][container] is the only one, and it holds Coda's data in its
sections ([ADR-046](decisions.md#adr-046)).

| Kind | Content for Coda |
| ---: | --- |
| 3 | Records of the [checks of passes](verification.md) |
| 4 | The module |
| 5 | Object file or Wasm |
| 6 | Positions |
| 7 | Observations for keys |

- The reader checks header, order, bounds and digests before it decodes anything. The
  module inside then goes through its own verifier.
- A digest shows that bytes are the same. It shows neither who made them nor that they
  are right.
- The digest of the target in the header covers the fields that Lyren lists. The old
  text hashed a longer list, which would make another container of the same version.
- The container is never part of an executable.
- The old text took kinds 8 to 14 for collection, unwinding, debug data, components,
  boards, dynamic linking and ABI records. Lyren has not defined them. A feature that
  returns asks for its number, as an optional section.

### 6.4 Positions

A map connects forms of a module with places in the source. One entry has these fields:

| Field | Rule |
| --- | --- |
| Function, block, instruction | Numbers in the module. The ending counts as the instruction after the last one |
| File | Relative path with `/`, without empty parts, `.` or `..`. A digest of the content, and whether it is UTF-8 |
| Ranges | Offset and length in bytes, in the text of the module and in the file |
| Line and column | From 1. 0 means unknown |
| Kind | Whole instruction, operand, ending, head of a block, type, head of a function, or name |

Entries are sorted by function, block, instruction and offset, without duplicates. The
map names the digest of its module and is useless for another one. It is a claim: no
check and no pass may rely on it. The old format `CSM1` had this content in binary
records.

## 7. Security and versions

| Subject | Rule |
| --- | --- |
| Limits | A tool may have lower limits than the format. It then refuses with a message of its own, and never cuts or changes the input |
| Input | A module, a cache entry and a container from elsewhere are data of an attacker. Counts and lengths are checked before memory is taken |
| Remote results | Not used by default. A policy has to name the producer, and pin, digest and verifier are still needed |
| Processes | One request gets a fresh process with declared inputs only. Its output is private until it ends with status 0 |
| Host | What was not declared does not exist for the tool. A missing permission is an error |
| Digests | SHA-256 for all of them |
| Cryptographic code | Linked statically and pinned with source, release, digest, license and build options. It is tested with published vectors and against a second implementation |

Each of these has its own version, and none follows from another: format of the module,
container, codec of a section, target, ABI, library, compiler, edition of the source.

- A change is judged from an old client. A stronger promise in a result is compatible. A
  new demand on an input is not.
- A reader refuses a version that it does not know. It never guesses and never rewrites.
- Before the first stable release a format is replaced, and old caches are thrown away.

## 8. Refused modules

[refusals.jsonl](../tests/refusals.jsonl) has one module for each reason, one object in a
line.

| Field | Content |
| --- | --- |
| `id` | Name of the case |
| `module` | The text of the module, exactly as a tool gets it |
| `refused` | The reason |
| `status` | `main`: upstream refuses it for this reason. `proposed`: the reason belongs to a new form |
| `code` | Only for `main`: the answer of the verifier, built at `0db93f3f5` |

For a proposed case upstream answers P8 at the first new form. When a step of the
[order of work](overview.md#7-order-of-work) adds the form, the case gets its code. Each
module has one fault. The rest of it follows the rules, so a reader that accepts too
much is found.

## 9. Open points

| Question | State |
| --- | --- |
| Which bytes does the digest of a module cover? | The JSON allows free white space. Either a writer has one form, or the digest covers the cells after reading. The binary form that had one form is on hold |
| Which codec has section 4 of the container? | The JSON is the obvious one. Lyren only says “IR” |
| Do the sessions of upstream come back for Wire v1? | Unknown. Nothing on this page needs them |
| When is a feature of section 2 dropped for good? | No rule. Suggestion: when the lowering is complete and its measurement shows no loss |

[old]: https://github.com/ubugeeei-prod/lyren/tree/683260f6e/coda/.x/spec
[l15]: https://github.com/ubugeeei-prod/lyren/blob/1a84ed0f6/lyren/.x/spec/15-numeric.md#floating-semantics
[l22]: https://github.com/ubugeeei-prod/lyren/blob/1a84ed0f6/lyren/.x/spec/22-memory.md#operations
[l29]: https://github.com/ubugeeei-prod/lyren/blob/1a84ed0f6/lyren/.x/spec/29-concurrency.md
[l35]: https://github.com/ubugeeei-prod/lyren/blob/1a84ed0f6/lyren/.x/spec/35-abi.md#webassembly
[l36]: https://github.com/ubugeeei-prod/lyren/blob/1a84ed0f6/lyren/.x/spec/36-freestanding.md#board-contract
[container]: https://github.com/ubugeeei-prod/lyren/blob/1a84ed0f6/lyren/.x/spec/34-artifacts.md#container-10
[query]: https://github.com/ubugeeei-prod/lyren/blob/1a84ed0f6/lyren/.x/spec/34-artifacts.md#query-identity
[storage]: https://github.com/ubugeeei-prod/lyren/blob/1a84ed0f6/lyren/.x/spec/34-artifacts.md#storage-pressure
