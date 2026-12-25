# Decisions

[Contents](README.md) · [Overview](overview.md) · [Instructions](instructions.md)

Status: proposed. This page says what each decision means now, after ADR-069 to ADR-077.
It replaces chapter 35 and the index in chapter 36.

An accepted decision binds this proposal only. It takes effect in the project after
review. A number never changes and is never used again. A new decision gets the next
number, and the record that it changes is rewritten here.

The word behind each title compares the decision with [main][graph]:

| Word | Meaning |
| --- | --- |
| Main | Main follows it already |
| Partly | Main has a part of it. The text says which |
| Proposed | No tool follows it yet |

Records that no longer stand on their own are in the [table at the
end](#replaced-or-not-needed-now).

## Scope and format

### ADR-001

**Coda is standalone and knows no source language.** Main.

A module, its rules and its tools work without a Lyren installation and without the
state of a compiler. A front end lowers its checked program and says what it assumes. An
IR that has to trust one type system cannot serve others and cannot check itself.
Rejected: a thin layer over LLVM or MLIR. It would make a large framework necessary for
every build and bring its open set of operations along.

### ADR-002

**The name is Coda.** Main.

Plectra is the old name. It appears only where old commits and issues are cited. No
format field, tool or message uses it.
Rejected: both names as equal. Every reader and every cache key would need the second
spelling.

### ADR-038

**A reader refuses what it does not know.** Main.

A module has one version number, and upstream assigns it. An unknown version, field,
type, instruction or ending is refused. Nothing is skipped, guessed or converted
silently. The minor version and the list of required features of the old text have no
field in a module any more (ADR-069).
Rejected: accept a newer module and ignore the unknown parts. The reader would run
another program than the one that was written.

### ADR-039

**A refusal and a trap are different things.** Main.

A refusal comes before the run, has a code and leaves no trace of a run. The codes are
P1 to P9 for the text and G1 to G9 for the graph. Upstream gives the new forms their
codes. A trap belongs to a run, and its reason is only a diagnostic (ADR-071). The V and
T numbers of this proposal are old names that help to find a rule.
Rejected: one list of codes for both. A test could not tell whether the program had
started.

### ADR-040

**Limits are part of the format.** Main.

Each limit has a number and a refusal, and it is checked before memory is taken for the
data. Nothing is cut off to make it fit. A tool may be able to do less. Then it says
`unsupported size`, which is no verdict about the module.
Rejected: let each tool choose. The same module would be valid on one machine and
invalid on another.

### ADR-069

**The extensions are forms of upstream Wire v1, and JSON is the exchange format.**
Partly.

Main has the base. This proposal adds types, instructions, endings and module fields to
it, step by step. The text syntax of the old chapters is only a notation, and a
canonical binary form waits until an artifact needs one. Upstream has a reader, a
verifier, an interpreter and passes, and the closed format refuses a new form until a
tool knows it.
Rejected: a second format with a converter. Every rule would exist twice.

### ADR-075

**Only the features that Lyren needs are a condition.** Proposed.

Each of the 30 features is needed, lowered before Coda, later or not used. The needed
ones are `core`, `memory`, `sync`, `atomics` and `fnptr`. A form belongs in Coda only if
words, calls and branches lose something that the machine or the optimizer could use.
The other designs stay available, and a measurement or a counterexample can move a
feature.
Rejected: all features as a condition. Coda would wait for a collector and for
exceptions that Lyren does not use.

## Values and control flow

### ADR-004

**Values are in typed SSA form.** Main.

Each value is defined once, has a type and is used only where its definition dominates.
No type changes without an instruction. The verifier can check each operand on its own,
and a check of a pass can relate the values before and after it.
Rejected: a stack machine such as Wasm. It hides which value goes where, and a pass
would have to find that out first.

### ADR-005

**Blocks have inputs, and there are no phi nodes.** Main.

An edge lists one operand for each input of its target. All operands are read before the
first input is set, also on an edge back to the same block. So two inputs can be swapped
without a special rule.
Rejected: phi nodes. They need their own rule for dominance and hide the parallel move
at the edge.

### ADR-006

**Every block has exactly one ending, and every block is checked.** Main.

Nothing falls through to the next block. Block 0 is the entry, and no edge leads to it.
Blocks that no path reaches are checked too, since a pass could make them reachable. The
endings are `return`, `jump`, `switch`, `tail` and `trap`. The proposal adds `tail_ref`
and `alloc`.
Rejected: structured control flow only. Front ends would need extra variables for a
graph that does not nest.

### ADR-008

**Types are equal if their structure is equal.** Proposed.

This matters for `["fn",[in],[out]]`: two function types are the same if their lists are
the same. A module has no named types and no aliases, so the rules for alias cycles have
no subject.
Rejected: named types that differ. Names are a matter of the source language, and calls
between separately compiled units would depend on them.

### ADR-026

**A function has a list of results.** Main.

A call defines one value for each result, in order. The list is no value: it cannot be
stored or passed on as a whole. Failures use it for a tag beside the value.
Rejected: a tuple type. It would need a layout, equality and storage of its own.

### ADR-027

**Functions can be called through typed references.** Proposed.

`ref` makes a reference, `call_ref` and `tail_ref` use it. Its type is checked before
the run. It is never null, and no word becomes a reference, so the call adds no trap. A
closure passes its captured values as ordinary inputs.
Rejected: one closure format with two words for all. It fixes a layout that known calls
do not need and hides the captured values from passes.

### ADR-028

**Tail calls are endings.** Main.

A tail call has the result types of the function that it leaves. Nothing can follow it,
so a call with cleanup behind it is an ordinary call. ADR-072 says what happens to the
frame.
Rejected: only loops and ordinary calls. Mutual recursion and state machines would need
a loop around a stored next step.

### ADR-072

**A tail call inside the internal convention always reuses the frame.** Main.

This holds for every signature, also with more inputs than registers. A backend that
cannot do it for a foreign convention refuses the module. An ordinary call in its place
would turn a loop into recursion without a bound, and nobody would see it before the
stack is full.
Rejected: a guarantee for calls of a function to itself only. Lyren promises it for
groups of functions too.

## Meaning of a run

### ADR-010

**No operation is undefined.** Main.

There is no `undef`, `poison` or `freeze` and no flag that promises something. For each
input an instruction gives a result or a trap. What needs a proof is refused without it.
A pass may use only what the module shows or what the verifier can check again.
Rejected: flags such as `notrap` that a producer sets. A wrong flag would let a correct
pass break the program.

### ADR-011

**A trap comes before any effect of its instruction and ends the run.** Main.

What the run did before stays. Nobody catches a trap, and no cleanup runs after it.
Failures that a program can handle are values and edges.
Rejected: traps that a handler can catch. Every trapping instruction would become a
hidden edge.

### ADR-070

**Only a zero divisor stops a division, and every shift has a result.** Main.

The signed minimum divided by −1 is the minimum with remainder 0. A shift takes its
count modulo the width. Lyren defines the division in the same way and compares the
count before a shift, so a trap would never help it. A shift can move freely, and so can
a division with a divisor known not to be 0.
Rejected: a wide shift that gives 0. Both processors and Wasm mask the count.

### ADR-071

**All traps are one outcome, and the reason is a diagnostic.** Proposed.

This answers the open [question Q4][order] of upstream. That a run trapped and what it
did before can be observed. The reason cannot be read by any program. So a pass may join
or reorder two traps if nothing observable stands between them. It never moves a trap
past an effect, a call that may not return, or a failure edge.
Rejected: codes that every target must keep. Each pass would pay for a difference that
no Lyren program can see.

### ADR-073

**A program counts its stack and its budget, and running out is no trap.** Partly.

Main has the actions. The lowering of Lyren that uses them is proposed. A producer
compares `room` with what a call needs, takes a failure edge if it is less, and else
charges with `enter`. The image reserves enough machine stack for every admitted call,
or the build fails. `spend` is used only if the program asks for a budget. The answer
depends on numbers in the module, so no pass and no target changes it.
Rejected: an instruction that asks for the machine stack. Its answer would change with
the optimization level.

### ADR-034

**Limits on resources are checked against the finished code, and they are no types.**
Proposed.

Frames and spills are known only after registers are chosen. So a stack bound is checked
after that, and a required bound that fails stops the build. ADR-073 decides stack and
budget. The other limits of the old text, such as the number of allocations or
suspensions, have no field in a module.
Rejected: limits as a part of the type. Two functions with equal signatures would stop
being interchangeable.

### ADR-076

**Floating-point arithmetic has one NaN result.** Proposed.

An operation that gives a NaN gives the positive quiet one with only the high fraction
bit set. Moves, loads, stores and reinterpretation keep all bits. Then runs on two
targets agree bit by bit. x86-64 and Wasm need a comparison and a selection where the
bits can be read.
Rejected: leave it to the front end. Each one would add the same code, and the
interpreter would have several permitted answers.

## Owned memory

These records are about the separate space of owned objects. Flat memory in main needs
no tokens. Its actions keep their order because of where they stand.

### ADR-012

**The order of memory effects and the authority for them are a linear value.** Proposed.

A `state` is used exactly once on each path. An access takes one and gives back the
next. It has no bits at run time and is stored nowhere. The verifier sees order and
permission in the operands and needs no analysis of aliases.
Rejected: attributes such as `readonly` on functions. Nobody checks them, and they do
not order two accesses inside one function.

### ADR-014

**Different edges may pass the same state.** Proposed.

Only one edge is taken, so this is one use for each path, and nothing is copied. A path
may not lose the state either.
Rejected: a split before each branch. A branch creates no second user, so there would be
nothing to prove.

### ADR-015

**A join and a merge follow different rules, and neither creates a grant.** Proposed.

At a join of edges each edge brings exactly the grants that the block input names.
`merge` gives the union of two states without an overlap. The old rule took the
intersection at a join. Now edges that disagree are refused.
Rejected: a union at a join. A path would get the right to write that it never had.

### ADR-016

**Authority is divided by bytes or by a declared protocol.** Proposed.

`split` divides a state by a range, so its parts never overlap and need no certificate.
`share` allows only atomic access. What a lock protects follows a protocol that the
module declares and people review. The verifier records that assumption and does not
call it proved.
Rejected: find races at run time. A pass may have moved the access before such a check
could see it.

### ADR-020

**A pointer belongs to the object that it came from.** Proposed.

Each `alloc` and `slot` makes a new object, also at an address that was used before.
`offset` stays in its object. The verifier knows the object, the range, the mode and
which bytes have values. No table, tag or second pointer word exists at run time.
Rejected: check only addresses and bounds. An old pointer to a reused address would
pass.

### ADR-021

**There is one pointer type, without the type of what it points to.** Proposed.

The access names the type. The address spaces of the old text are gone: functions have
references, and device memory is a declared mapping. Pointers are compared through
`address`, and nothing makes a pointer from a word.
Rejected: a pointer type for each kind of target. Types would become recursive, and
different views of the same bytes would need casts.

### ADR-025

**Only a function that uses owned memory has a `state` in its signature.** Proposed.

A function without one touches no owned object. It may still use flat memory and trap.
What a call may touch is written as the [grants of its `state`](memory.md). The old rule
wanted the state first among the inputs and last among the results. Now its place is
free, since a grant names its neighbours in the list.
Rejected: a state for every function. Pure functions would look as if they used memory.

### ADR-032

**The layout of data in memory follows one fixed rule.** Proposed.

Fields keep the declared order and their natural alignment, and no backend changes this.
A module has no aggregate types, so the producer writes the offsets. Padding has no
defined value. In owned memory a copy reads all bytes of its range, so the producer
fills the padding first or copies field by field.
Rejected: a layout that each backend chooses. Separately compiled code would disagree
about offsets.

### ADR-035

**Source ownership is checked by the front end, and Coda checks its own tokens.**
Proposed.

Loans, regions and drop order do not reach a module. Destructors arrive as calls. The
verifier proves its own smaller claims: the object lives, the bytes are granted and have
values, and the duty to free is used once.
Rejected: trust the word “checked” of the front end. A mistake in the lowering would
become a wrong access that nobody finds.

### ADR-056

**A grant covers a range of bytes in one object.** Proposed.

It says whether these bytes may be read or written and whether they have values: `r`,
`w` or `rw`. A shared grant allows atomic access and nothing else. The duty to free is
not a grant but a value of type `own`, and `free` needs both that value and all grants
of the object.
Rejected: grants for whole objects. Two halves of an array could not go to two threads.

### ADR-074

**Authority is proved before the run and leaves nothing behind.** Proposed.

The verifier refuses an access that it cannot prove. A comparison in the module can
supply a bound. Data without a proof goes to flat memory, which checks its own bounds.
The reference interpreter still tracks objects, but only as a test of the verifier.
Lyren excludes tables and tags at run time by default.
Rejected: trust the checker of Lyren. A false claim would be undefined behavior.

## Atomic and device access

### ADR-017

**Every atomic access names its order.** Proposed.

Load, store, read-modify-write, compare-and-swap and fence are separate instructions,
because each permits other orders. The lists of orders, types and operations are closed.
A backend that cannot provide an order refuses the module.
Rejected: `seq_cst` where nothing is written. Weaker programs could not be expressed,
and nobody would see the cost.

### ADR-018

**Volatile access has its own instructions and needs a declared mapping.** Proposed.

Each access can be observed, keeps its order and is never joined or dropped, even if
nobody reads the result. The module declares the address, the size and the permitted
widths. Volatile access orders nothing between threads.
Rejected: decide by the address alone. A pass would need knowledge of the target to know
what it may remove.

## Passes and validation

### ADR-041

**Every pass has a written contract.** Partly.

It says what the pass needs, what it guarantees, which observations it keeps, what it
may spend and whether a failure stops the build. Main has [common obligations][passes]
for all passes. The contract for each pass is proposed.
Rejected: a test suite as the proof. Tests cover some inputs, and a pass has to be right
for all.

### ADR-042

**A second program checks what a pass did.** Partly.

Main runs the verifier after each pass and keeps the old function if it refuses the new
one. That finds an invalid module but no valid one that computes something else. A
witness checks its choice of registers. The proposed checker reads both bodies and a
proof record and trusts no claim of the pass. The record stays outside of the program.
If a required check fails, nothing is published.
Rejected: validate only the final file. An early mistake would be found late, and nobody
could say which pass made it.

### ADR-043

**The same input gives the same code.** Partly.

Passes compare candidates by declared costs and break ties by a fixed rule. A budget
counts work, not seconds. If a time limit stops a build, it reports that and never
publishes another result. The passes in main count their work, and declared costs for
each target are proposed.
Rejected: measured profiles as an input. The code would depend on one workload. The
[plan](optimization.md) asks to open this again.

### ADR-044

**Every pass is known by name, and an unknown one is refused.** Main.

A pass can enter only together with its contract and its check. The old text fixed
eleven passes in one order. Main has other passes and runs some of them twice, so that
list no longer holds. Which passes come next is an [open point](#open-points).
Rejected: passes from plugins. Nobody could check what they do.

### ADR-059

**Link-time optimization selects bodies and is no pass.** Proposed.

The profiles are `dev`, `release`, `size` and `full`. A summary of each function tells
the build which bodies to load. A summary that was read and a body that was loaded are
recorded as different dependencies. `full` runs only on request. Exports, functions with
a reference to them and registered functions always stay.
Rejected: one more pass for the whole program. It would need a proof about all units at
once.

### ADR-054

**The interpreter is the reference, and wrong modules are tests too.** Main.

Each backend is compared with the reference interpreter. Each refusal has a module that
causes it. Refused, trapped, exhausted, unsupported and inconclusive are counted as
different results. A run that stops for lack of fuel proves nothing about its end.
Rejected: the Wasm validator as the reference. It checks types and stacks of Wasm, not
the meaning of the module.

### ADR-063

**The lowering from Lyren needs its own evidence.** Proposed.

A valid module says nothing about whether it means the same as the source. So the
adapter is compared with the evaluator of Lyren, gives the same module in an independent
build, lists what it erased, and has source programs that must be refused. Its layout
and calls are checked too. An assumption is never reported as a proof.
Rejected: let the Coda checker cover the adapter. It would have to know the types and
proofs of Lyren.

## Place beside Lyren

### ADR-050

**The bootstrap stays independent, and Coda becomes the main backend when it has earned
it.** Proposed.

B0 is the seed image and its executor. C0 owns syntax, types and output for its subset.
The path from B0 to machine code stays beside Coda. Coda replaces it for ordinary
programs only under the [conditions](overview.md) for the main backend. A second
generation that equals the first shows that the build is reproducible, not that it is
correct.
Rejected: replace B0 now. The seed would depend on the compiler that it has to build.

### ADR-051

**No proof term of Lyren enters a module.** Main.

Lyren checks first, then erases the evidence. What Coda needs arrives as a comparison,
as a token that the verifier checks, or as a declared assumption about a protocol or
foreign code. Without one of them the check stays in the program. Certificates may
follow once Coda has its own checker for them.
Rejected: send the proof terms along. Every other front end would need the kernel of
Lyren.

### ADR-053

**Nothing runs before it is verified.** Partly.

Main verifies each module before it runs, compiles or changes it. For artifacts and
caches the rule is proposed: a digest identifies bytes and says nothing about their
meaning, so a remote cache is not trusted by default. Imports and device access must be
declared.
Rejected: rely on the sandbox of the host. It cannot show which services a module will
ask for.

### ADR-045

**A cache is keyed by content, and a hit equals a fresh build.** Proposed.

The key has everything that can change the output, such as the module, the target, the
options, the versions of the tools and the summaries that were read. A failed update
leaves the published state as it was. Inputs in use, output of the user, lock files and
seeds are never evicted. Upstream has removed the sessions that existed for Wire v0.
Rejected: paths and time stamps as the key. They differ between machines and miss
changes of a tool.

### ADR-046

**The LYRA container wraps a module and does not replace its reader.** Proposed.

Code, source maps, evidence and dependencies are sections beside the module. Who takes a
module out of a container verifies it as usual. Evidence never goes into the executable
file. The section for the IR was meant for the binary form that ADR-069 has put on hold.
Rejected: put all of it into the module. Its identity would change with a source map.

## Targets and calls

### ADR-022

**A freestanding target gets nothing that the module does not declare.** Proposed.

There is no hidden libc, start code, allocator or thread runtime. A service of the host
is an import. Otherwise the module is refused before any optimization. Compiler and seed
need this for themselves.
Rejected: a small hidden start routine. Boards without an operating system could not use
it, and nobody would see it in the module.

### ADR-023

**Internal and foreign calls have separate conventions.** Proposed.

Functions inside a program use the convention `coda`, which can change if everything is
built again. An import or export names a platform convention, its symbol and its
signature, and that boundary stays stable. No failure unwinds across it.
Rejected: one convention for both. Either internal calls could not improve, or foreign
code would break with each change.

### ADR-048

**Wasm is a target and not the IR.** Partly.

Main compiles modules without actions to Wasm. Core32 with memory and actions comes next
after Linux x86-64. WASI Preview 1 uses only imports that the module declares, and the
component model comes later. Wasm has no jump to any place and does not know owned
memory.
Rejected: a valid Wasm file as proof of a correct compilation. Its validator never sees
the module that it came from.

### ADR-057

**Each artifact says which internal ABI it uses.** Proposed.

The version is 1. It changes with the physical convention and not with each compiler. A
record of 42 bytes, `CABI`, holds it together with the version of the format, the digest
of the target and the extension flags. A linker or a host refuses a mismatch.
Rejected: the revision of the compiler as the version. Each change in the optimizer
would force a complete new build.

### ADR-062

**A foreign view fixes five things.** Proposed.

They are the address, the length, the owner, whether it may be written, and the function
that releases it. A view is read-only unless the declaration says otherwise. An owned
view is writable and is released exactly once. A generated C header that differs is
refused. The digest of the declaration is part of the interface.
Rejected: writable by default. Foreign code could change data that Lyren has only lent
for reading.

### ADR-068

**The identity of a target covers everything that can change code or layout.** Proposed.

It includes the triple, conventions, features, object format, relocation, code model,
alignments and the settings for loading, unwinding, debugging, Wasm and boards. Its
digest is in each artifact and each cache key. Flags in the `CABI` record announce
extensions, and a loader refuses one that it does not know. The flags for features that
are not needed now stay unset.
Rejected: only the triple and the basic properties. Two builds with different settings
would share one cache entry.

### ADR-077

**Linux x86-64 is the first condition among the targets.** Proposed.

The bootstrap, the tests and the ABI of Lyren are there. Main lowers programs to arm64
on macOS, and that path goes on beside it. The register choice and its witness are
shared, so the second processor also tests them. Wasm Core32 follows, and no other
target is a condition.
Rejected: all twelve targets at once, for the reason of ADR-075.

## Replaced or not needed now

“Superseded” names the record that decides now. For a feature the last column gives its
class. The [later features](later.md) have what is left of their designs.

| Record | Decision | Now |
| --- | --- | --- |
| <a id="adr-003"></a>ADR-003 | Wire v0 is frozen, and v1 is a new format with its own reader | Superseded by ADR-069. Upstream has removed Wire v0 |
| <a id="adr-007"></a>ADR-007 | The type set is closed, without vectors, `f128` and other widths | Superseded by ADR-064, then by ADR-075. Needed are words, floats, `ptr`, `own`, `state` and function references |
| <a id="adr-009"></a>ADR-009 | An enum is a tag with a payload, without niche layouts | Superseded by ADR-064. Lowered: a sum is a tag and words, or a compact code that the producer chooses |
| <a id="adr-013"></a>ADR-013 | A linear certificate proves that two ranges do not overlap | Feature `cert`, lowered. `split` needs none, see ADR-016 |
| <a id="adr-019"></a>ADR-019 | A trace event is an instruction with a number | Not used. `write` or a foreign call does it |
| <a id="adr-024"></a>ADR-024 | A function declares its effects, divided into state effects and control effects | Superseded by ADR-069 and ADR-075. A module has no effect list. See ADR-025 |
| <a id="adr-029"></a>ADR-029 | There are no exceptions, and a trap is final | Superseded by ADR-064. Both parts hold again: `exceptions` is not used, and ADR-011 has the rule for traps |
| <a id="adr-030"></a>ADR-030 | There are no `async` instructions, and the front end builds state machines | Superseded by ADR-064. Holds again by ADR-075: `async` is lowered |
| <a id="adr-031"></a>ADR-031 | Vectors wait for a later version | Superseded by ADR-064. Holds again by ADR-075: `simd` is later, and vector code of the source becomes scalar code |
| <a id="adr-033"></a>ADR-033 | A global has a constant initializer and its own origin | No form yet. Constants and globals live in flat memory, see [open points](instructions.md#12-open-points) |
| <a id="adr-036"></a>ADR-036 | The format has a text and a binary form and no JSON | Superseded by ADR-069 |
| <a id="adr-037"></a>ADR-037 | The binary form is canonical, and its bytes are the identity of a module | On hold by ADR-069 until an artifact needs it |
| <a id="adr-047"></a>ADR-047 | ELF64 for x86-64 and AArch64 comes first, linked statically | Superseded by ADR-064, then by ADR-077 |
| <a id="adr-049"></a>ADR-049 | Mach-O and PE/COFF come later | Superseded by ADR-064, then by ADR-077. Main writes programs for macOS on arm64 |
| <a id="adr-052"></a>ADR-052 | Debug data is stored beside the module | Superseded by ADR-064. Feature `debug`, later |
| <a id="adr-055"></a>ADR-055 | A module of v0 is converted only on request | Superseded by ADR-069. Nothing is left to convert |
| <a id="adr-058"></a>ADR-058 | The core stays closed, and a table says how Lyren is lowered to it | Superseded by ADR-064. ADR-075 returns to this idea with other classes |
| <a id="adr-060"></a>ADR-060 | A function has no suspension points | Superseded by ADR-064. Feature `async`, lowered, so the limit has no field |
| <a id="adr-061"></a>ADR-061 | A certificate is used by a split in the same block, and that split cannot trap | Feature `cert`, lowered. `split` cannot trap either |
| <a id="adr-064"></a>ADR-064 | All 30 features and twelve targets belong to v1 | Superseded by ADR-075 and ADR-077 as a condition. The designs remain |
| <a id="adr-065"></a>ADR-065 | Effects are open rows over 20 tokens, with variables and limits | Feature `effect_rows`, lowered. The front end checks its rows |
| <a id="adr-066"></a>ADR-066 | Each thread has its own state, and handles of threads, tasks and handlers are linear | Features `threads`, `channels`, `tls`, `async`, `handlers` and `state_regions`, lowered to foreign calls, atomics and state machines |
| <a id="adr-067"></a>ADR-067 | Collected references, exceptions and `fail` are three separate mechanisms | `gc` and `exceptions` are not used. `fail` is lowered to a tag in the results |

## Open points

Points about the forms of tokens are in [types](types.md) and [memory](memory.md).

| Question | State |
| --- | --- |
| Which passes follow, and in which order? (ADR-044) | The [plan](optimization.md) needs passes for checks, loops and vectors. Each one needs a contract and a check first |
| May a profile be an input? (ADR-043) | No, until that decision changes. Then the profile has to be part of the cache key |
| Do limits on allocations or work need a field? (ADR-034) | The old text had seven fields for each function. The new forms have none |
| How many `state` values may one signature have? (ADR-025) | The old text allowed one. The new forms set no number |
| What does the IR section of a container hold? (ADR-046) | JSON or a later binary form. Nobody has decided |

[graph]: https://github.com/ubugeeei-prod/lyren/blob/1a84ed0f6/coda/graph/README.md
[order]: https://github.com/ubugeeei-prod/lyren/blob/1a84ed0f6/coda/optimizations/order.md#questions
[passes]: https://github.com/ubugeeei-prod/lyren/blob/1a84ed0f6/coda/.x/spec/semantics.md#pass-obligations
