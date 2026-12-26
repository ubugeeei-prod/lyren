# Dependent checking through native execution

[One corpus](corpus.lyr) supplies 20 sources and independent expectations.
Each case runs nine observations in order. The native harness checks the exit
status, empty stderr and exact stdout through EOF. A trap alone cannot pass.

| Cases | What changes |
| --- | --- |
| 0–2 | Wrong index in an unused proof after main, or a mistyped witness |
| 3–8 | Level instantiation, non-cumulativity, a wrong level and partial calls |
| 9–13 | Expected domain or argument selects a clause, ambiguity, no match, overlap |
| 14 | Two runtime calls use a value checked against an indexed family |
| 15–17 | Missing main, open type parameter, unavailable implicit I/O |
| 18–19 | One trailing space takes the same valid unit from 65,535 to 65,536 bytes |

The checker accepts 8 sources. The scalar stage accepts 5 and the function
stage accepts 6. Missing main (E45) and unsupported signatures (E46) are
stage errors. All 12 checker failures keep the same code and byte offset.
[The embedded entry](../../../lyren/compiler/dependent/tests/rejection.lyr) requires a recorded failure, no first fact
and empty stdout for all 14 function rejections.

For each successful function the runner joins [scalar.lyr](scalar.lyr) or
[binary.lyr](binary.lyr) with the actual emitted S0, then compiles and runs it.
The scalar driver exposes four full words. The binary driver checks
`8*x - 3*y` on all 65,536 byte pairs and two full-width pairs.

## Native replay

The [suite registry](../suites.lyr) runs [replay.lyr](replay.lyr) under `--all`
with the third-generation compiler and lowerer. The editor tests share the
[same assembly](../native/dependent.lyr) of the dependent checker and renderer.
Each unit goes through [join.sh](../../../.x/join.sh), which closes every file as a
module, and then through the
[wide compiler](../../../lyren/bootstrap/c0/core/README.md#units-with-more-tokens).
Under `lyren/compiler/dependent/`, core consists of `arena.lyr`, `syntax.lyr`,
`terms.lyr`, `faces.lyr`, `substitution.lyr`, `arithmetic.lyr`,
`composition.lyr`, `transport.lyr`, `glue.lyr`, `kernel.lyr`, `kernel_paths.lyr`,
`kernel_sums.lyr`, `higher.lyr`, `kernel_glue.lyr`, `uses.lyr`, `numbers.lyr`,
`paths.lyr`, `univalence.lyr`, `modules.lyr`, `pairs.lyr`, `sums.lyr`, `groups.lyr`,
`check.lyr`, `declarations.lyr`, `facts.lyr` and `display.lyr` in that order. The pass
adds `specialize.lyr`.

| Filter | Files in order |
| --- | --- |
| check | core, `main.lyr` |
| stage | pass, `specialize_main.lyr` |
| function | pass, `tests/function_entry.lyr` |
| rejection | pass, `tests/rejection.lyr` |
| cli | `dialect.lyr`, pass, `executable.lyr` |
| render | editor prefix, core, `lyren/lsp/render.lyr` |
| drawn | core, `tests/arithmetic.lyr` |

The editor prefix joins `lyren/lsp/common.lyr` and `lyren/lsp/response.lyr`.

Every part of the replay and every case runs in a child process. A process
never frees its 1 MiB of memory. Case 19 fills nearly half of one with its
requests of 64 KiB, and checking the image of each compiled program takes
another 8 KiB.

For a stream probe, compile the host, native run and ELF helpers followed by
`corpus.lyr`, `editor.lyr`, `observations.lyr` and `probe.lyr` with C0.
Send three raw bytes for case (0–19), observation and direction. Direction 0
returns stdin, or the driver filename for execution. Direction 1 returns
the expected decimal exit status, LF and all expected stdout bytes.

Observations 0–8 are checker, scalar stage, auto check, forced check, types,
hover row, diagnostics, function stage and execution or silent rejection.
Observations 2–4 invoke the CLI filter. The next two invoke the editor
renderer. Both run without transport or a packaged driver. They cover
explicit arguments, inferred results and ordinary proof terms. Ownership,
implicit insertion and tactics remain outside this checker. Supplied
operations must be pure.

## Usage annotations

The acceptance rows run as suite 35, apart from the corpus, which fills
C0's instruction budget. [rows.lyr](rows.lyr) builds the same CLI filter
with the bootstrap toolchain. The binder rows are the cases TYP.USAGE.001
to 019 of the [usage shards](../../../lyren/.x/tests/types/usage/), which
keep their former IDs as `legacy`. The
[conformance runner](../../../lyren/.x/tests/README.md#the-dependent-checker)
sends each one to the same filter, so they no longer run here.

[binders.lyr](binders.lyr) keeps thirteen adjacent sources, which check the code
of each rejection: calls into erased and ordinary inputs, a linear input
used twice or at `q`, an unused linear input in an overload arm, usage in
conversion, a positional implicit argument, an implicit split, a level or
global name after `@`, the literal 2, a result type or a typed input after a
name without a type and an alternative with three payloads. The
[usage fixture](../../dependent/usage.lyr) must check and print braces and
each written usage in its interface.

## Erasure

The erasure rows are the cases TYP.ERASE.001 to 022 of the
[erasure shards](../../../lyren/.x/tests/types/erasure/), which keep
their former IDs as `legacy`. The
[conformance runner](../../../lyren/.x/tests/README.md#the-dependent-checker)
sends each one to the CLI filter with its request X and compares the
`zero` list of target from the expanded type. The old `previous` and
`client` modules of `freeze` and `regression` are now three modules of
their own: the client against the previous target, the frozen one and
the regressed one, which reports E49.

[erasure.lyr](erasure.lyr) keeps the adjacent checks. The expanded preview
must print `f : ∀ (k @ 0 : nat) -> u32` when
`f` only forwards `k` to an unannotated `i` that ignores its input, while
T prints `i : ∀ (n : nat) -> u32`. Ten adjacent sources check the
inference under D: the chain itself and an erased argument for such an
input are accepted, while the same argument through a function parameter
or a declared signature reports E49. A common input of two clauses
accepts an erased argument when neither clause uses it and reports E49
when the clause selected later returns it. The last four sources give the type
of `i` to a function that keeps its input: inside a pair, as a result and at the
other end of a path from `i`.

A call that leaves out an implicit argument demands the locals in it as well.
The rows for that add one declaration to a [fixture](../../dependent/inserted.lyr).
Each covers one kind of term in such an argument, or one usage of its input.

Two automatic requests check grammar selection. The same chain has no
`@` or braces, yet T must print `f : ∀ (k : nat) -> u32`. A unit
that binds `nat := u32` itself must answer A with S. Two more end a comment at a
lone CR. A false claim behind it reports E38, since editors show it as a line of its
own, and a dependent declaration there selects its grammar.

Six more sources check numerals under D. An expected `nat` accepts
4,294,967,296 and an argument takes the type of its domain. The same
literal at `u32` reports E30. A `nat` value, a call returning `nat` and a
numeral defaulted to `u32` without an expected type each report E38 in
the other type.

## Code of both halves

The elaborator and [the kernel](../../../lyren/compiler/dependent/kernel.lyr) share
numbers, names, substitution and conversion. A fault there deceives both, and the
[changed evidence](mutations.md) cannot show it. The eleven
sources of [shared.lyr](shared.lyr) have to fail under D at an exact place:

| Source | Code | What it is for |
| --- | --- | --- |
| `p 4000000001` for `p 5000000001`, and such levels | E38 | The upper digits of a number count |
| An input `derived_mac` for the declaration `random_half` | E38 | Names with one length and one hash differ |
| An input `unused_branch` for the declaration `copy_fields` | E38 | So do names with one hash and two lengths |
| `(x : 5)` and `let f : 5 := 5` | E35 | A value is no type. The kernel alone would say E38 |
| `forall {v : nat} -> nat` for `forall (v : nat) -> nat` | E37 | Braces belong to the type |
| `\| (v @ 0 : nat) -> 7` for `nat -> u32` | E37 | So does the usage of an input |
| `p n` for `p 3` below an input `n`, with a declaration `n := 3` | E38 | The input hides the declaration |
| `q p.0` for `q p.1` | E38 | The components of a pair differ |
| `let far : u32 := 5000000000` | E30 | Only the upper digits show that the number is too large |

The conformance cases cover the rest. PRF.POINT.027 tells the points of a path at two
dimensions apart. [The trusted base](../../../lyren/compiler/dependent/trusted.md) lists
the shared code with a false statement for each part.

## Blocks

[blocks.lyr](blocks.lyr) sends one program to the filter in both spellings.
[One](../../dependent/blocks.lyr) opens a block at each place that can have one, and
[the other](../../dependent/blocks_equiv.lyr) has parentheses there. Both select the
dependent checker, and they give the same types and the same S0. Then these layouts
fail under D at an exact place:

| Layout | Code |
| --- | --- |
| A second line at the column of the block, an operator there or a line at the column of no block | E65 at its first token |
| A `let` as a step, which this fragment does not have | E31 at the `let` |
| A semicolon in a block | E30 at the semicolon |
| A value behind `:=` or a body that is missing | E31 at the next `let` |

The last source has each token on a line of its own at column 0, as the
[editor contract](../../../lyren/.x/spec/05-bars.md#editor-contract) asks for. No
block opens there.

## Goals at a cursor

Suite 37 builds the [goal reporter](../../../lyren/compiler/dependent/goals.md)
from the same core as the acceptance rows with the
[wide compiler](../../../lyren/bootstrap/c0/core/README.md#units-with-more-tokens).
Then [goals.lyr](goals.lyr) sends every row of
[cases.jsonl](../../dependent/goals/cases.jsonl). A row
names a fixture or carries its source, gives the cursor byte offset and
ends with the exact JSON object that the reporter must write. Each run
must exit 0 with empty stderr. Every row must run and pass. With the acceptance
rows these checks would pass the 81,919 bytes that C0 once bound, so
[reports.lyr](reports.lyr) runs them in a unit of their own, with the row
helpers of [binders.lyr](binders.lyr).

| Rows | What they pin |
| --- | --- |
| `argument`, `head` | An argument expects its instantiated domain. A call head defers to the body's goal. |
| `binder`, `group_binder`, `group_domain` | A binder sees earlier binders only. A shared domain sees none of its group. |
| `declaration`, `keyword`, `between`, `commented_keyword` | A declaration's header, from its `let`, has an empty scope, also with a comment between `let` and the name. Spacing before `let` leaves the previous declaration in place. |
| `declared`, `signed_binder`, `introduced` | A written signature is the declaration's goal. Each binder of its clause expects the rest of it. |
| `group_body`, `usage`, `shadowed`, `second_arm` | Grouped lines, written usage, a hidden outer binder and a fresh clause scope |
| `inserted_level` | A level that a clause inserts stands before the input that names it. |
| `used_before`, `used_above`, `read_ahead` | A name that stands further down has its type at a use above it. |
| `dimension` | A dimension stands in the context with the type `dimension`. Its term can have ASCII signs. |
| `mismatch`, `within_error`, `unparsed`, `comment` | Partial state after E38, E31 and E30 in the cursor's own declaration |
| `skipped`, `cascade`, `unparsed_before`, `skipped_byte`, `skipped_depth` | A declaration rejected before the cursor's one, with E38, E32 for a rejected name, E31, E30 and nesting E39, leaves the goal complete. |
| `later_error`, `duplicate`, `unread_name` | A rejected declaration after the cursor, a second one of the same name (E33) and an unknown name next to a part that was not read |
| `skipped_reference`, `mutual`, `own_first` | The error of the cursor's own declaration follows the others, also when two functions use each other or when it is the first one in the text. |
| `eight_skips`, `ninth_skip` | Eight rejected declarations are listed. A ninth one is not and the goal stays complete. |
| `full_arena` | A declaration that fills the arena ends the check with E39. Nothing after it is checked, so the reply has no recovery. |
| `s0` | Source that selects S0 reports no goals. |

A unit of 65,535 bytes checks and one byte more reports E39 at offset
65,535 without a scope. A request of three bytes and a cursor past the
source each exit 1 with empty stdout. Built with the checker before the
probe, the first row already reports a scope of garbage and fails.

One more part bounds what follows an error. At the source limit `let b := u32`
at the end still has its header after a rejected first declaration. In 65,600
bytes, with `b` past the limit, nothing is checked.

## The VS Code companion

Then [companion.lyr](companion.lyr) builds the
[companion](../../../lyren/goals/) from this checkout. The suite's
wide C0 compiles the reporter, and Coda (`lift` then `compile`) lowers it
twice to the same `goals.wasm`. The module must start with the wasm header
and import exactly `env.read` and `env.write`, and it must fit 1 MiB. Every
generator runs twice per file with identical output: `package.json` and
`worker.js` within 2 KiB each, and the two parts of `extension.js`
within 16 KiB together. Any other request to the files generator exits 1
without output.

The manifest must name `extension.js`, the `lyrenGoals.view` view and the
`lyrenGoals.copy` command and support untrusted workspaces. It may
contribute no setting, language, grammar or command under `lyr.`.
Neither script may mention a webview, `innerHTML`, `child_process`, `fs`,
`http`, `net`, `fetch`, settings or evaluated code. `extension.js` must
carry the source, output and time limits from `limits.lyr`, the worker
heap cap, the byte-stream import check, the checker's E38 title and the
ticket test that keeps an old reply out of the view. Its reveal command
must check that the offset is a natural number and that the editor
still shows the answer's version. With other rejected declarations only the
error of the cursor's own one may label the goal as where checking stopped.
The others get a branch, and that error follows it unless the view shows it
already as the first one of the unit. Appending one `innerHTML` assignment
makes the check fail, and so does the tree from before recovery.

Finally [vsix.lyr](vsix.lyr) packs those files as a VSIX twice with
identical bytes. A CRC tool built from the packager's `crc.lyr` and
[crc_main.lyr](crc_main.lyr) must first print the published CRC-32 of
`123456789`, the empty input, `a` and the quick brown fox. It reads up to
the 1 MiB module budget into one buffer without copying it. A ZIP reader
of the test's own then walks back from the end record, one piece of the
archive at a time: six stored entries in order, the fixed time and date,
matching local and central headers, contiguous data ending at the
directory, each extension file byte for byte, the identity in both
manifests and each entry's CRC as the tool computes it. A count over
budget, a missing count, wasm version 2, a short module and a trailing
byte each exit 1 with no output. Changing one byte of the module inside
the archive fails the read.

These are static checks. No editor or JavaScript engine runs here, so the
companion's README lists the steps to try it in an editor.

## Proofs about paths

[library.lyr](library.lyr) puts [lyren/std/proof/path.lyr](../../../lyren/std/proof/path.lyr)
and one LF before each source of [tests/dependent/path](../../dependent/path/)
and checks it with request D. The sources of
[tests/dependent/algebra](../../dependent/algebra/) follow
[lyren/std/algebra/algebra.lyr](../../../lyren/std/algebra/algebra.lyr) too. `carry`, `regroup`
and `undo` must check. The specialized S0 of the first two must equal the
file with `_s0` in its name, where no proof is left. The other sources must
fail at the place that is wrong:

| Source | Observation |
| --- | --- |
| `path/backward` | E37 at the value, since the proof leads the other way |
| `path/order` | E37 at the second path, since the two do not meet |
| `path/erased` | E49 at the binder of an `@ 0` path that transport uses |
| `path/assumed` | E38, since transport along an assumed path does not reduce. Along a proof that is `refl` it does. |
| `algebra/gap` | E37 at the reason of the second stage, which is about another term |
| `algebra/not_a_unit` | E37 at the laws of a monoid whose value is no unit |
| `algebra/no_law` | E37 at `refl` for an operation that is not known to be associative |

## Memory rows

[memory.lyr](memory.lyr) replays the
[memory scenarios](../../../lyren/.x/tests/memory.jsonl) through the same
CLI filter with request byte D. The fragment has no imports, so each
source follows the [atomic interface](../../../lyren/std/sync/atomic.lyr)
and one LF. The program lists the ids of the rows that run, and each has a
source of that name in [tests/dependent/atomic](../../dependent/atomic/). An
accepted row must return D with status 0. A rejected row must exit 1 with E37
at the evidence `trivial`, so no other error can stand in for the order rule.

| Rows | Observation |
| --- | --- |
| `memory_invalid_load`, `memory_invalid_store`, `memory_bad_fence` | E37 for a release load, an acquire store and a relaxed fence |
| `memory_cas_release` | E37 for an acquire failure after a release success |
| `memory_cas_sc` | D for an acquire failure after a seq_cst success |
| `memory_order` | E37, since the table of an unknown order does not reduce |

Two adjacent sources forward the evidence of a generic load. The caller
choosing seq_cst checks, and the one choosing release reports E37 at its
`trivial`.

The replay then compiles and runs the independent
[order model](../../../lyren/.x/tests/orders.lyr) and checks all 45 of its
combinations: load, store, the type shared by every read-modify-write,
fence, and each success order of a comparison against every failure
order. Each forbidden combination is a unit of its own and must report
E37, because the first error ends a check. The 25 permitted ones share
one unit, which must check. On Darwin arm64 the whole replay takes about
2.4 s.

The other 21 rows stay pending.

- Executions with reads-from, modification order and happens-before:
  `memory_cas_weak`, `memory_cas_strong`, `memory_cas_read`,
  `memory_mixed`, `memory_width`, `memory_read_pair`, `memory_publish`,
  `memory_relaxed`, `memory_sequence`, `memory_break`, `memory_fences`,
  `memory_sb`, `memory_sb_sc`, `memory_coherence`, `memory_cycle` and
  `memory_volatile`
- Storage lifetimes shared with foreign threads: `memory_reuse` and
  `memory_ffi`
- Target support, address spaces and progress: `memory_irq`,
  `memory_device` and `memory_progress`

## Damaged evidence

[A page of its own](mutations.md) lists the changes to closed evidence that the
kernel must refuse.

## Numbers of the kernel

[arithmetic.lyr](../../../lyren/compiler/dependent/tests/arithmetic.lyr) draws trees of
sums and products over three factors and small numerals. [The
library](../../../lyren/compiler/dependent/numbers.md) builds the normal form of a tree,
and the program computes the value of the tree itself. It reads one byte, checks that
part and writes K.

| Part | Cases |
| --- | --- |
| 0–21 | 30 pairs of trees each, as below |
| 22 | 60 pairs of numerals with up to seven limbs: their sums and products modulo 65521 and 251, and each numeral against its successor |
| 23 | A factor that stands alone, then the squares of a numeral until the arena is full. Each square before that is right, and the last one is E39 |
| 24–27 | 12 pairs of orders each, for the rules of their proofs |

- **Equal.** Two trees are one number if and only if they agree at three drawn points
  modulo 65521.
- **Below.** The two answers then hold at all 64 points that give each factor a number
  up to 3. So equal numbers have equal values there, and where one number has all that
  the other has, it is not less.
- **Order.** A tree that is built in another order is the same number, and each normal
  form has the value of its tree.
- **Damage.** Records that are no normal form can come from damaged evidence alone. The
  library may miss that two of these are one number, but it must not say so of different
  ones.

- **Proofs.** Where two drawn orders hold at one of the 64 points, so do the order of
  their sum and that of their product. An order that follows from another one holds
  where that one does, and an order with a refutation holds at no point.

The parts were tried on 22 faults written by hand, such as a carry that is lost, a count
that is dropped, a product that takes the place of another one or a factor that is used
twice. Each is noticed. So is each of 9 faults in the rules for proofs that let one prove
too much.

The rules of the kernel for these numbers have [damaged
evidence](mutations.md#rechecking-closed-evidence) and the sources of
[PRF.NUMBER](../../../lyren/.x/tests/evidence/numbers/terms.lyr).
