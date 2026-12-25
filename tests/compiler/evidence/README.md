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
`terms.lyr`, `faces.lyr`, `substitution.lyr`, `kernel.lyr`, `kernel_paths.lyr`,
`kernel_sums.lyr`, `paths.lyr`, `pairs.lyr`, `sums.lyr`, `groups.lyr`, `check.lyr`,
`declarations.lyr`, `facts.lyr` and `display.lyr` in that order. The pass adds
`specialize.lyr`.

| Filter | Files in order |
| --- | --- |
| check | core, `main.lyr` |
| stage | pass, `specialize_main.lyr` |
| function | pass, `tests/function_entry.lyr` |
| rejection | pass, `tests/rejection.lyr` |
| cli | `dialect.lyr`, pass, `executable.lyr` |
| render | editor prefix, core, `lyren/lsp/render.lyr` |

The editor prefix joins `lyren/lsp/common.lyr` and `lyren/lsp/response.lyr`.

Every part of the replay and every case runs in a child process. A process
never frees its 1 MiB arena. Case 19 fills nearly half of one with its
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
T prints `i : ∀ (n : nat) -> u32`. Six adjacent sources check the
inference under D: the chain itself and an erased argument for such an
input are accepted, while the same argument through a function parameter
or a declared signature reports E49. A common input of two clauses
accepts an erased argument when neither clause uses it and reports E49
when the clause selected later returns it.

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
[changed evidence](#rechecking-closed-evidence) below cannot show it. The ten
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

## Goals at a cursor

Suite 37 builds the [goal reporter](../../../lyren/compiler/dependent/goals.md)
from the same core as the acceptance rows with the
[wide compiler](../../../lyren/bootstrap/c0/core/README.md#units-with-more-tokens).
Then [goals.lyr](goals.lyr) sends every row of
[cases.jsonl](../../dependent/goals/cases.jsonl). A row
names a fixture or carries its source, gives the cursor byte offset and
ends with the exact JSON object that the reporter must write. Each run
must exit 0 with empty stderr. All 40 rows must pass. With the acceptance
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
| `s0` | Source that selects S0 reports no goals. |

A unit of 65,535 bytes checks and one byte more reports E39 at offset
65,535 without a scope. A request of three bytes and a cursor past the
source each exit 1 with empty stdout. Built with the checker before the
probe, the first row already reports a scope of garbage and fails.

Two more parts bound what follows an error. At the source limit `let b := u32`
at the end still has its header after a rejected first declaration. In 65,600
bytes, with `b` past the limit, nothing is checked. 606 identity declarations
need more records than the arena has, and the reply must keep that capacity
error (E39) without a recovery, wherever the arena fills.

## The VS Code companion

Then [companion.lyr](companion.lyr) builds the
[companion](../../../lyren/goals/) from this checkout. The suite's
wide C0 compiles the reporter, and the shared wasm1 emitter lowers it twice
to the same `goals.wasm`. The module must start with the wasm1 header and
import exactly `env.read` and `env.write`, and it must fit 1 MiB. Every
generator runs twice per file with identical output: `package.json` and
`worker.js` within 2 KiB each, and the two parts of `extension.js`
within 16 KiB together. Any other request to the files generator exits 1
without output.

The manifest must name `extension.js`, the `lyrenGoals.view` view and the
`lyrenGoals.copy` command and support untrusted workspaces. It may
contribute no setting, language, grammar or command under `lyren.`.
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
and one LF. A row runs when [tests/dependent/atomic](../../dependent/atomic/)
holds a source named by its id. An accepted row must return D with status
0. A rejected row must exit 1 with E37 at the evidence `trivial`, so no
other error can stand in for the order rule. Exactly six rows run.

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

## Rechecking closed evidence

[The kernel probe](../../../lyren/compiler/dependent/tests/mutations.lyr)
takes a single raw byte. Compile the core followed by the probe's cases and the
probe. The module `cases` has four variants:
[cases.kernel.lyr](../../../lyren/compiler/dependent/tests/cases.kernel.lyr)
imports `pairs.lyr` and has the bytes below 122,
[cases.sums.lyr](../../../lyren/compiler/dependent/tests/cases.sums.lyr)
imports `sums.lyr`, `groups.lyr` and `functions.lyr` for the others,
[cases.records.lyr](../../../lyren/compiler/dependent/tests/cases.records.lyr)
has the evidence that no source leads to and
[cases.paths.lyr](../../../lyren/compiler/dependent/tests/cases.paths.lyr) that of
paths. First the source must elaborate and pass
[the rechecker](../../../lyren/compiler/dependent/kernel.lyr). Then the probe
can change the resulting graph before checking it again. Each rejection hides all
occurrences and every run must restore the original arena cursor.

| Byte | Evidence | Exit and stdout |
| --- | --- | --- |
| 0–2 | Identity, two symbolic levels, indexed witness | 0, K |
| 3–4 | Free variable or reused binder identity | 1, E38@4 and LF |
| 5–6 | Wrong result index or wrong argument | 1, E38@4 and LF |
| 7–9 | Bad second arm, escaped level, wrong universe | 1, E38@4 and LF |
| 10–11 | Syntax node or cyclic binder | 1, E38@4 and LF |
| 12 | Application with itself as head | 1, E39@37 and LF |
| 13 | Substitution exposes a type family redex | 0, K |
| 14 | Application reused outside the scope of its head | 1, E38@39 and LF |
| 15 | Recheck 512 unused six-parameter functions twice | 0, K |
| 16 | Both main and a later unused declaration are invalid | 1, E38@4 and LF |
| 17 | Only the unused declaration is invalid | 1, E38@18 and LF |
| 18–19 | Ignored argument has the wrong type or a free level | 1, E38@4 and LF |
| 20 | Ignored argument has a locally bound type | 0, K |
| 21 | Free variable in place of the ignored parameter | 1, E38@4 and LF |
| 22 | Wrong input after specializing the domain to u32 | 1, E38@4 and LF |
| 23 | Level argument refers to an enclosing binder | 0, K |
| 24 | Invalid input in a later unused declaration | 1, E38@18 and LF |
| 25 | Recheck 5,800 calls with a constant u32 result type | 0, K |
| 26 | Change the argument of identity from zero to one | 1, E38@4 and LF |
| 27 | Change an intermediate result discarded by its caller | 1, E38@4 and LF |
| 28 | Partially apply two level binders | 0, K |
| 29 | Replace a constant function by identity | 1, E38@4 and LF |
| 30 | Substitute a function into the head of an application | 0, K |
| 31 | Lose a level variable before applying its binder to zero | 1, E38@4 and LF |
| 32 | Select the wrong remaining parameter | 1, E38@4 and LF |
| 33 | Reuse a binder identity under a pending substitution | 0, K |
| 34 | Replace both fields of the second arm with the first | 1, E38@4 and LF |
| 35–36 | Move the split before or after the first difference | 1, E38@4 and LF |
| 37–38 | Rename type and level binders in common prefixes | 0, K |
| 39 | Supply the largest u32 as the split index | 1, E38@4 and LF |
| 40 | Recheck 320 overloads with five common inputs | 0, K |
| 41 | Record a discarded number as a boolean | 1, E38@4 and LF |
| 42 | Record a partially applied level schema as a number | 1, E38@4 and LF |
| 43 | Return a witness of a locally bound family at zero | 0, K |
| 44 | Change only the recorded result index to one | 1, E38@4 and LF |
| 45 | Put a boolean value in a function domain | 1, E38@4 and LF |
| 46 | Use the bound number as the result type | 1, E38@4 and LF |
| 47 | A signature of depth 40 disagrees with the number | 1, E38@4 and LF |
| 48 | One more binder exhausts the depth budget | 1, E39@13 and LF |
| 49 | The function type `u32 -> type 0` inhabits `type 1` | 0, K |
| 50 | Claim that same function type inhabits `type 0` | 1, E38@4 and LF |
| 51 | Replace the lambda's parameter by the literal zero | 1, E38@4 and LF |
| 52–53 | Reuse an enclosing value or level identity | 1, E38@4 and LF |
| 54 | Shadow a name with a distinct identity | 0, K |
| 55 | Use a parsed name as the level parameter | 1, E38@4 and LF |
| 56 | Apply a constant function to zero | 0, K |
| 57–58 | Change zero to a boolean or a free variable | 1, E38@4 and LF |
| 59 | Apply a function on `type (u + 1)` to `type u` | 0, K |
| 60 | Use `type 0` before specializing `u` to zero | 1, E38@4 and LF |
| 61 | Give the second call to the same lambda a boolean | 1, E38@30 and LF |
| 62 | Hide a mistyped result by sharing the next call's entry | 1, E38@30 and LF |
| 63 | Assign the inner result to the outer call | 1, E38@30 and LF |
| 64 | Keep distinct entries for two identical results | 0, K |
| 65 | Hide the only call as an ordinary substitution | 1, E38@0 and LF |
| 66 | Hide a call inside an unused declaration | 1, E38@0 and LF |
| 67 | Hide a call before another declaration | 1, E38@0 and LF |
| 68 | Clear the result link and hide the call | 1, E38@0 and LF |
| 69–70 | Change a global to a local, without and with a call | 1, E38@0 and LF |
| 71 | Change a call into a declaration | 1, E38@0 and LF |
| 72 | Clear the registration of a nested call | 1, E38@0 and LF |
| 73 | Clear the registration of a global | 1, E38@0 and LF |
| 74 | Append a call with no enclosing declaration | 1, E38@0 and LF |
| 75 | Recheck 4,294,967,295 with a full arena | 0, K |
| 76 | Raise that number to 4,294,967,296 | 1, E38@4 and LF |
| 77–78 | Recheck each boolean literal with a full arena | 0, K |
| 79 | Replace true with the successor syntax tag | 1, E38@4 and LF |
| 80 | Recheck 4,294,967,296 at `nat` | 0, K |
| 81 | Remove the `nat` mark from `7` declared as `nat` | 1, E38@4 and LF |
| 82 | Mark the `u32` result of a function as `nat` | 1, E38@4 and LF |
| 83 | Form `path x y` in `type 0` for two nats | 0, K |
| 84 | Claim that this path type lives in `type 1` | 1, E38@4 and LF |
| 85–86 | End it in a boolean or give it the carrier `u32` | 1, E38@4 and LF |
| 87 | Start it at a free variable | 1, E38@4 and LF |
| 88 | Return an assumed path from x to y | 0, K |
| 89 | Return `refl` at x in its place | 1, E38@4 and LF |
| 90 | Check `refl` at `path x x` | 0, K |
| 91 | Give that `refl` the carrier `u32` | 1, E38@4 and LF |
| 92 | Claim that `refl` is a nat | 1, E38@4 and LF |
| 93 | Carry a witness of `f x` along a path to `f y` | 0, K |
| 94–96 | Start the motive's paths elsewhere, return a number or ignore the path | 1, E38@4 and LF |
| 97 | Replace the witness by a nat | 1, E38@4 and LF |
| 98–99 | Replace the path by a nat or by `refl` at x | 1, E38@4 and LF |
| 100 | Claim that the result still inhabits `f x` | 1, E38@4 and LF |
| 101 | Carry `type 0` in the family that is always `type 1` | 0, K |
| 102 | Carry `type 1` in its place | 1, E38@4 and LF |
| 103 | An induction along `refl` reduces to `true` | 0, K |
| 104–106 | Change its discarded path, method or motive | 1, E38@32 and LF |
| 107 | Pair x with a witness of `f x` | 0, K |
| 108–110 | Pair it with y, with the witness or the witness with x | 1, E38@4 and LF |
| 111 | Give the pair the type `(z : nat, f x)` instead of `(z : nat, f z)` | 1, E38@4 and LF |
| 112 | Return `p.1` at `f p.0` | 0, K |
| 113–114 | Return `p.0` there or claim `f 0` | 1, E38@4 and LF |
| 115 | Project from the number `p.0` | 1, E38@4 and LF |
| 116 | Drop the label from the declared result of `p` | 1, E38@4 and LF |
| 117 | Hide a well-typed projection in a discarded function | 0, K |
| 118 | Give its pair a fiber that is a type only at the first component | 1, E38@4 and LF |
| 119 | Project the number from `(3, true)` | 0, K |
| 120–121 | Change the component that a projection drops | 1, E38@37 and LF |
| 122 | Induction over an assumed element of a declared sum | 0, K |
| 123–125 | Swap its two methods, drop the last or repeat one | 1, E38@49 and LF |
| 126–128 | Change its motive, its element or the declared result | 1, E38@49 and LF |
| 129 | Give it a constant motive with a method and result for that | 0, K |
| 130 | Let that motive take a number instead of the sum | 1, E38@49 and LF |
| 131 | A sum whose second constructor holds the sum and a number | 0, K |
| 132 | Change that payload to `main -> nat` | 1, E38@4 and LF |
| 133 | Change it to `nat -> main` | 0, K |
| 134–135 | Change it to `type 0` or to the number 3 | 1, E38@4 and LF |
| 136–137 | Drop all constructors or the universe of the sum | 1, E38@4 and LF |
| 138 | Clear the sum's obligation byte | 1, E38@0 and LF |
| 139 | Let the second constructor name another type as its sum | 1, E38@4 and LF |
| 140 | A constructor as a value | 0, K |
| 141 | Replace it by one that its sum does not list | 1, E38@33 and LF |
| 142 | Vectors, a family with the parameter a and a number as index | 0, K |
| 143 | Let `nil` take its parameter from `type 1` | 1, E38@46 and LF |
| 144–145 | Let `nil` build `main num zero` or `num` | 1, E38@46 and LF |
| 146 | Count no parameters, so the element type is an index | 1, E38@46 and LF |
| 147 | Let `cons` hold a vector with another parameter | 1, E38@46 and LF |
| 148 | Let it hold `main a n -> num` | 1, E38@46 and LF |
| 149 | Let it hold `num -> main a n` | 0, K |
| 150 | Let it hold `type 0` | 1, E38@46 and LF |
| 151 | A family in `type 1` whose index is a type of `type 0` | 0, K |
| 152 | Lower that family to `type 0` | 1, E38@4 and LF |
| 153 | Take the parameter of a family from a sum declared after it | 1, E38@4 and LF |
| 154 | A constructor with an implicit element of its own family | 0, K |
| 155 | Give its result an index that is stuck and mentions the family | 1, E38@41 and LF |
| 156 | Induction over a vector of any length | 0, K |
| 157 | Let its motive take vectors of length zero only | 1, E38@163 and LF |
| 158 | Apply a family to a level that its type does not mention | 0, K |
| 159 | Replace this level by one that nothing binds | 1, E38@60 and LF |
| 160 | A family over a level as a value | 0, K |
| 161 | A constructor as a value | 0, K |
| 162 | Replace it by one whose sum is a pair type that holds it | 1, E38@33 and LF |
| 163 | Declare no family, but keep one whose parameter inhabits 0 | 1, E38@4 and LF |
| 164 | Declare no constructor, but keep one whose parameter is a level | 1, E38@4 and LF |
| 165 | Replace the value of case 161 by one that its sum does not list, but mark it like those | 1, E38@33 and LF |
| 166 | Two sums over a number that need each other | 0, K |
| 167 | Let the first take a function from the second | 1, E38@30 and LF |
| 168 | Let it take the second at the number 3 | 1, E38@30 and LF |
| 169 | Count no parameters in the second | 1, E38@93 and LF |
| 170 | List the constructors of the second, younger sum first | 1, E38@30 and LF |
| 171 | List one of a sum that is not in the group as well | 1, E38@30 and LF |
| 172 | A sum and a family over numbers that need each other | 0, K |
| 173 | Take the index of the family from the other sum | 1, E38@63 and LF |
| 174 | Induction over two sums with a motive for each | 0, K |
| 175–176 | Drop its last method or swap the sums of its motives | 1, E38@131 and LF |
| 177 | Induction over the same sums with one motive | 0, K |
| 178 | Give it a method for a constructor of the other sum | 1, E38@131 and LF |
| 179 | A method that needs a proof about an older sum, as an input | 0, K |
| 180 | Use it in an induction with a motive for the older sum | 1, E38@131 and LF |
| 181 | A sum that holds a sequence of its own elements | 0, K |
| 182 | Let it hold `main -> main` | 1, E38@4 and LF |
| 183 | Let it hold `(nat -> main) -> main` | 1, E38@4 and LF |
| 184 | Let it hold `nat -> main -> nat` | 1, E38@4 and LF |
| 185 | Induction with a hypothesis for each element of the sequence | 0, K |
| 186 | Give the method one about the whole element instead | 1, E38@56 and LF |
| 187 | A call that computes an induction at a sequence | 0, K |
| 188 | Take its result at the first element for all of them | 1, E38@156 and LF |
| 189 | Three sums in a ring next to a type that needs most of the arena | 0, K |

Cases 84–87, 89, 91 and 92 build new path nodes, since the retained result
of the call `path x y` shares the original one. Without the kernel's check
of a left endpoint case 87 gives K, and without that of a right one case 85.
Cases 94 to 102 build a new induction for the same reason. Without the
check of the motive case 94 gives K, and without that of the method cases
97 and 102. In cases 104 to 106 the result `true` hides the change, which
the retained call still holds.

[pairs.lyr](../../../lyren/compiler/dependent/tests/pairs.lyr) holds the changes 107 to 121. Without the check that the
pair's type is well formed case 118 gives K, without that of the first
component case 121 and without that of the second 108, 110 and 120.
Without labels in conversion case 116 does.

[sums.lyr](../../../lyren/compiler/dependent/tests/sums.lyr) holds the changes 122 to 141. Case 130 gives K without
the check of the motive's type, case 123 without that of a method and case
125 without that of their number. Case 141 does if the mark of a listed
constructor is not required. Without the check of the payload's universe, of
strict positivity, of a constructor's sum or of an empty list, cases 134,
132, 139 and 136 fail only at a later declaration.

[groups.lyr](../../../lyren/compiler/dependent/tests/groups.lyr) holds the changes 166 to 180. Case 167 gives K if a
sum of the group counts as older, 168 without the check of its parameters,
169 without that of their number, 170 without that of the order, 171 without
that of the constructor's group and 173 without the search in the family's
type. Case 178 does without the check of the number of methods. Case 180 does
if a motive may be about any sum, and would then prove what case 179 assumes.
Case 189 changes nothing. Its last type leaves little of the arena, and only if
substitution can leave old terms alone. The walk over the records must not turn
that off for the steps (62) in which the elaborator found the ring.

[functions.lyr](../../../lyren/compiler/dependent/tests/functions.lyr) holds the changes 181 to 188. Without the check
of a function's input cases 182 to 184 give K, and without that of its result
case 184. Case 186 does without the check of a method's type and case 188
without the comparison of a call with its result, whose type is right.

[cases.sums.lyr](../../../lyren/compiler/dependent/tests/cases.sums.lyr) holds the changes 142 to 165. Each case that fails
gives K without one check: 144, 145, 147 and 148 without that of the
places of the sum, 150 and 152 without those of the universe of an input and
of an index, 153 without the search for the sum in its own family, 155
without that in an index, 157 without that of the motive, 159 without that
of a level argument, 162 without the mark of a listed constructor, 163
without that of the family's type, 164 without that of the kind of a
parameter and 165 if a mark from before the check counts.
Without the comparison of the parameters case 143 fails only at the
declaration of `nil`. Several checks refuse case 146.

A filter of its own holds [evidence that no source leads to](../../../lyren/compiler/dependent/tests/cases.records.lyr), so
that a fault of the elaborator could not pass either. Each run must exit 1 with
E38 at the position that [replay.lyr](replay.lyr) lists and LF.

| Byte | Evidence |
| --- | --- |
| 0 | Prove `q 0` from `p k` by a term that is older than its key |
| 1 | Declare a sum of type `∀ (a : type 0) -> a` in the group of another |
| 2 | Declare one whose type is a pair of that type and `type 0` |
| 3 | State `type 5294967295 : type 1000000000` with a limb above a billion |
| 4 | Hide the limb of a `u32` |
| 5 | State `5 : u32` for a numeral that bears the mark of a `nat` |
| 6 | Mark a numeral with a hidden `nat` |
| 7 | Give a binder a usage that lies in the source text |
| 8 | Prove `∀ (a : type 0) -> a` with a hidden sum of that type |
| 9–11 | Hide the entry of `main`, the argument of a call or the type of a constructor |
| 12–13 | Hide the entry of a local at a call or an argument in a type |
| 14–16 | Take a limb for the entry of `main`, of an overload or of a local at a call |
| 17–18 | Take the sum of case 8 or the limb of case 4 from above the end of the records |
| 19 | Apply a lambda in a value that should be normal |
| 20 | Give a numeral the type of an overload |
| 21–22 | Let both arms of an overload take a `u32`, and give one result or two |
| 23 | Put 4,294,967,296 into `p 5`, where p takes a `u32` |
| 24–25 | Leave the binder of u or of v out of `type (max u v)` |
| 26 | Take a numeral for the 1 of `type (max 1 v)` |
| 27 | Let a level schema bind a `nat` |
| 28–29 | Give such a schema a function of a `nat` or no function at all |
| 30 | Let a call apply the type of a function |

Case 0 starts from a rule `p k -> q k` for each k and a proof of `p k` for one k.
It makes a new key for k and stores it in the older application `p k`.
Substitution leaves a term alone that is older than the key it replaces, so the
rule at 0 would still ask for `p k`. The kernel turns this shortcut off when it
finds a term with a newer part. Without that the case gives K.

The sums of cases 1 and 2 have no constructor of their own. Both cases give K if
only the constructors of a sum have its family checked, and case 2 if a pair
type can take a parameter.

The kernel finds each declaration, sum and call by a walk over all records. A
hidden record starts inside of another one, so the walk does not come to it and
no rule would check a hidden sum. That is why each reference has to name a
record below the end. The walk looks at them, so most of these cases fail before
the first declaration, at offset 0. A limb counts modulo a billion. Otherwise the
sum of two could wrap around, which case 3 needs for its small type. A rule that
takes a value and its type from a record asks whether it is an entry. Each case
from 3 on gives K without the one check that it is for.

Another filter holds the
[evidence of paths](../../../lyren/compiler/dependent/tests/cases.paths.lyr). Its
first cases are about a path from f to the clause `| (n : nat) -> f n`.

| Byte | Evidence | Exit and stdout |
| --- | --- | --- |
| 0 | The path as it is | 0, K |
| 1 | Let the clause call another variable g | 1, E38@4 and LF |
| 2 | Let it call f at 0 | 1, E38@4 and LF |
| 3 | Let it take a `u32` | 1, E38@4 and LF |

Case 1 gives K if a clause converts to every function, case 2 if both are
compared at 0 instead of a fresh input and case 3 without the check of the
declared type, since conversion does not look at the domain of the clause.

The others are about [paths by points](../../../lyren/.x/spec/12-kernel.md#paths-by-points)
and lines of types. Each accepted case stands before the changes to it.

| Byte | Evidence | Exit and stdout |
| --- | --- | --- |
| 4 | The path `\| i -> p i` from x to y along a path p | 0, K |
| 5 | Let the point `p i` keep the ends y and x, and claim a path from y to x | 1, E38@4 and LF |
| 6 | Let it keep the clause `\| (z : x) -> ends z` in place of its ends, and claim the path that this gives | 1, E38@0 and LF |
| 7 | Let the path claim to be constant | 1, E38@4 and LF |
| 8 | Compare the dimension of the point with a third end | 1, E38@0 and LF |
| 9–10 | Put a link in place of the first atom or the first cell of the dimension | 1, E38@0 and LF |
| 11–12 | Let another atom or another cell follow that is a link | 1, E38@0 and LF |
| 13 | Let a cell name an atom that is younger than it | 1, E38@0 and LF |
| 14 | A call that discards the point `p i` | 0, K |
| 15 | Let nothing bind the dimension of that point | 1, E38@4 and LF |
| 16 | The type `path {\| i -> w i} x y` of the paths over a line w from a to b | 0, K |
| 17–18 | Let both ends be y, or both x | 1, E38@4 and LF |
| 19 | The same type over a line w from `type 0` to `type 0` | 0, K |
| 20 | Claim that it is in `type 0` and not in `type 1` | 1, E38@4 and LF |
| 21 | Give back a path from x to x over a line w | 0, K |
| 22 | Give refl for it | 1, E38@4 and LF |
| 23 | Induction along a path from x to x in one type | 0, K |
| 24 | Follow the path over the line w with it | 1, E38@4 and LF |
| 25 | The diagonal `\| i -> s i i` of a square s, a path from x to z | 0, K |
| 26 | Let its left end `p i` keep a wrong left end, and claim a path from there | 1, E38@4 and LF |

A dimension is a list of cells, each a list of atoms, as in
[faces.md](../../../lyren/compiler/dependent/faces.md). The first walk over the
records checks the kind of each part, and that it is older than the record that names
it. Otherwise a list could lead back into itself.

A point keeps the two ends of its path, since a substitution for the dimension takes
one of them. The kernel compares them with the ends in the type of the path, which
case 5 is for. In case 6 a clause converts to the ends by eta, although its first two
fields are z and x. So the walk asks for real ends. Case 26 gives K if conversion
compares two points by their paths and dimensions alone and not by their ends.

The path of case 7 is x at both ends and p in between. Only transport will use such a
claim, so the kernel accepts none yet. A kernel that put each line in `type 0` would
refuse case 19. Every other rejected case gives K without the check that it is for.

The kernel checks both arms before comparing their signatures. It opens
the right prefix under the left binder identities, including named levels.
The recorded split must distinguish `u32` from `bool`. The normal signatures
alone cannot distinguish a declared input from a function in a result.
The elaborator still checks the declared arities.

Case 40 keeps all 320 overloads live. Renaming both prefixes to fresh
variables would cost two extra records per shared input, or 64,000
bytes across the unit. That would exceed the arena before rechecking.

The rechecker reconstructs types from binder identities and domains. It
shares the arena representation, natural numbers, substitution and
conversion with the elaborator. It discards previous application caches
and checks the signature separately before comparing it with the derived
type. Cases 18–24 all reduce the call to `true`. They exercise argument
checks that cannot be recovered from that result alone. The kernel checks
the supplied context and argument against the retained lambda domain.
It then repeats substitution and compares the result by conversion.
Case 31 needs a fresh symbolic level during comparison. Replacing that
level with zero would make the changed function appear correct.

Cases 41–44 keep both the argument and the normal value intact. The
kernel must validate the recorded result type in the call's own scope
and compare it with the type derived from that value.

Checking that a function type is well formed requires a domain and
a codomain that each inhabit a universe. Check the codomain under
the new binder. When the function type is itself a value, the kernel
also needs the maximum of those two universe levels. Cases 49 and 50
exercise that distinction.

In cases 56–58 the supplied function ignores its argument and returns
`true`. After substitution the normal result hides both mutations.
In case 60 the two levels coincide only after substitution. Checking the
open body catches each error while the parameter is still symbolic.

Cases 65–74 change the records used to discover obligations. Each
declaration, declared sum or reducing call reserves a second byte beside
its tag. The kernel checks their agreement while rebuilding the list. It
cannot detect coordinated changes that erase both bytes. It has no declaration
at hand then, so the diagnostic uses offset zero.

The input is a graph of records in memory, whose references and numbers the
kernel checks. It takes the end of the records from the header. This check does
not validate serialized bytes, prove that every source call was recorded, or
check effects or ownership.
