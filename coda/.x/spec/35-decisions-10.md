# Coda Wire v1 Architecture Decision Records · 10

[← 35-decisions-09](35-decisions-09.md) · [Contents](README.md) · [36-registry →](36-registry.md)

[Coda Wire alpha](contracts.md#extension-proposal) · “Wire v1” here denotes this proposal · Part 10 of 10

These records fit the proposal to the implementation of all of Lyren. They
compare it with [upstream Wire v1][graph] at `1a84ed0f6` and with the Lyren
specification at the same revision. “Upstream” means that repository state.
[Chapter 43](43-lyren.md) has the resulting profile.

## ADR-069: The extensions are forms of upstream Wire v1, and JSON is the exchange format

**Status:** Accepted. Supersedes ADR-036 and amends ADR-003 and ADR-037.

**Context:** This proposal and upstream both have a format called Wire v1.
Upstream has a reader, a verifier, an interpreter, a Wasm compiler, passes, a
lifter from B0 and a machine path. This proposal has none of them. The
[toolchain chapter](https://github.com/ubugeeei-prod/lyren/blob/1a84ed0f6/lyren/.x/spec/32-toolchain.md#lowering-and-coda)
of Lyren names the upstream format and leaves owned memory and other processors
to explicit verification and versioning. The upstream
[execution rules](https://github.com/ubugeeei-prod/lyren/blob/1a84ed0f6/coda/.x/spec/semantics.md#memory)
list what owned memory requires and say that no reader accepts it yet.

**Decision:** Upstream Wire v1 is the base. What this proposal adds arrives as
new types, instructions, endings and module fields of that JSON format, in
the steps of chapter 43. The text syntax of chapter 17 is a notation for these
documents. Its canonical binary form is on hold until an artifact needs one.
Upstream assigns version numbers.

**Rationale:** A second format would need a second reader, verifier, interpreter
and pass driver before it could show anything new. The upstream schema is closed
and refuses an unknown type or instruction with P8, so an added form is never
silently accepted by an old reader. The rejection of JSON in ADR-036 rested on
key order and number formatting. Upstream fixes the order of fields, forbids
fractions and exponents, and writes an `i64` as two halves.

**Consequences:** Feature flags are a table of this proposal and no field of a
module. The byte examples of chapters 17 and 30 to 33 stay as descriptions of
the notation. Chapters 28 and 29 are history, since upstream removed Wire v0.

**Rejected Alternatives:**

1. **Replace the upstream format by this one.** Rejected because it discards
   working and tested tools for a difference in spelling.
2. **Keep both and convert.** Rejected because each rule would exist twice, and
   a converter is one more thing to validate.

**Related Files:** [`17-wire.md`](17-wire.md),
[`25-versioning.md`](25-versioning.md), [`contracts.md`](contracts.md),
[`43-lyren.md`](43-lyren.md).

**References:** ADR-003, ADR-036, ADR-037, ADR-038.

## ADR-070: Only a zero divisor stops a division, and every shift has a result

**Status:** Accepted. Amends ADR-011.

**Context:** This proposal trapped with T2 for the signed minimum divided by −1
and with T3 for a shift by the width or more. Lyren
[defines the division](https://github.com/ubugeeei-prod/lyren/blob/1a84ed0f6/lyren/.x/spec/16-division.md#arithmetic):
the minimum with remainder zero. It asks a lowering to avoid a trapping machine
division. For a shift Lyren requests
[`fail invalid_shift`](https://github.com/ubugeeei-prod/lyren/blob/1a84ed0f6/lyren/.x/spec/30-execution.md#operation-preconditions)
before the operation.

**Decision:** `sdiv` gives the minimum and `srem` gives zero for the signed
minimum and −1. `shl`, `lshr` and `ashr` take the count modulo the width. T1 is
the only trap of integer words. T2 and T3 stay for range types, pointer
arithmetic and allocation sizes, so no code gets a new number.

**Rationale:** The adapter had to branch around a trap that no Lyren program can
want. Total operations may move freely, need no `trap` effect and give the
optimizer more to do. The strict rule of the language remains, as a comparison
with a failure edge that a proof can remove.

**Consequences:** x86-64 and Wasm need a branch around their signed division.
Shifts need no added instruction at 32 and 64 bits. The upstream rules for
division and shifts now hold here unchanged.

**Rejected Alternatives:**

1. **Trap and let the adapter branch.** Rejected because it costs two checks,
   one of which can never fire.
2. **Give a wide shift the result zero.** Rejected because both processors and
   Wasm mask the count, and Lyren never reaches the case.

**Related Files:** [`05-scalar.md`](05-scalar.md),
[`13-execution.md`](13-execution.md), [`22-elf64-02.md`](22-elf64-02.md),
[`36-registry-02.md`](36-registry-02.md).

**References:** ADR-010, ADR-011.

## ADR-071: A trap is one outcome, and its code is a diagnostic

**Status:** Accepted. Amends ADR-011 and ADR-041. Upstream has this as the open
[question Q4][order].

**Context:** This proposal compared trap codes on every target. Upstream records
no reason for a trap. Safe Lyren code
[may not lower a failed check to a trap](https://github.com/ubugeeei-prod/lyren/blob/1a84ed0f6/lyren/.x/spec/30-execution.md#panic-free-safe-code).
A failure that a program can handle has a type and travels as a value.

**Decision:** That a run trapped, and what it did before, is observable. The code
is not. The reference interpreter reports it, a build may report it, and tests
may compare it where both sides do. A pass or backend may merge or reorder traps
with no observable event between them.

**Rationale:** Observable codes forbid one charge for several checks, which
upstream already uses for a segment of B0 code. They give Lyren nothing, since
its failures are values.

**Consequences:** A trap still may not move past an effect, a call that may not
return, or a failure edge. A failure edge is never merged with a trap or with
another failure.

**Rejected Alternatives:**

1. **Keep the codes observable.** Rejected because every pass and target would
   pay for a distinction that no Lyren program can make.
2. **Remove the codes.** Rejected because they help when a producer is wrong.

**Related Files:** [`07-control-02.md`](07-control-02.md),
[`15-validation.md`](15-validation.md), [`21-wasm-02.md`](21-wasm-02.md).

**References:** ADR-011, ADR-029, ADR-041, ADR-067.

## ADR-072: A tail call inside the internal convention always reuses the frame

**Status:** Accepted. Amends ADR-028.

**Context:** This proposal let a backend turn an ineligible tail call into an
ordinary call. Rule
[R044](https://github.com/ubugeeei-prod/lyren/blob/1a84ed0f6/lyren/.x/spec/38-rules.md)
of Lyren is about mutual tail calls, which must not grow the stack with their
depth. Upstream takes down the frame for every tail call, also when the callee has
more inputs than there are registers.

**Decision:** A `tailcall` between functions of the `coda` convention reuses the
frame for every signature. Arguments beyond the registers go to storage that no
caller's frame owns, and the callee owns its aggregate temporaries. A backend
emits a tail call or rejects the module with V706. A foreign convention may be a
reason to reject. The producer writes a call and a return where that is enough.

**Rationale:** A silent ordinary call changes a loop into unbounded recursion.
Nothing in the module shows it, and the failure appears only at depth.

**Consequences:** A call with cleanup after it is no tail call, and the producer
says so. Wasm needs its `tail-call` feature. Constant stack gives no evidence
that a program ends.

**Rejected Alternatives:**

1. **Keep the fallback and record it.** Rejected because a record does not
   prevent the overflow.
2. **Guarantee self tail calls only.** Rejected because Lyren groups mutually
   recursive functions, and state machines need the general form.

**Related Files:** [`07-control-02.md`](07-control-02.md),
[`19-abi.md`](19-abi.md), [`20-lowering-02.md`](20-lowering-02.md).

**References:** ADR-023, ADR-028.

## ADR-073: A program counts its stack and its budget, and running out is no trap

**Status:** Accepted. Amends ADR-034.

**Context:** T19 and T20 ended a run from outside. Lyren requires a stack bound or
a
[capacity check](https://github.com/ubugeeei-prod/lyren/blob/1a84ed0f6/lyren/.x/spec/31-cost.md#stack-capacity)
that decides before growth and can report a failure. Upstream has the actions
`enter`, `leave` and `room`, which count bytes that the program names, and `spend`
for a budget. Fuel is not part of the meaning of a Lyren program.

**Decision:** The upstream actions are the capacity protocol. A producer compares
`room` with what a call needs, takes a failure edge if it is less, and otherwise
charges with `enter`. The lowering sizes the machine stack from the charges and
the real frames, so a call that was admitted has its frame. A build fails if the
target cannot give that much. `spend` is used only where a program asks for a
budget.

**Rationale:** The answer depends on numbers in the module and not on the
optimizer or the target. A test of the machine stack would let a pass that
changes a frame change the result.

**Consequences:** Recursion without a bound costs a comparison and two charges.
A call that a bound covers needs none. T19 and T20 stay for producers that do
neither.

**Rejected Alternatives:**

1. **An instruction that asks for the machine stack.** Rejected because its
   answer differs between targets and optimization levels.
2. **Trap on overflow.** Rejected because safe Lyren code must report it.

**Related Files:** [`13-execution-02.md`](13-execution-02.md),
[`31-resources.md`](31-resources.md), [`43-lyren.md`](43-lyren.md).

**References:** ADR-034, ADR-040.

## ADR-074: Authority over owned memory is checked before the run and leaves nothing behind

**Status:** Accepted. Amends ADR-012, ADR-020 and ADR-056.

**Context:** Chapters 09 to 11 check origins, permissions and initialized bytes
statically where they can and at run time otherwise. The native backend keeps an
origin table and an initialization bitmap for the rest. Lyren
[forbids](https://github.com/ubugeeei-prod/lyren/blob/1a84ed0f6/lyren/.x/spec/23-provenance.md)
a global lookup table, an extra pointer word and a tag by default. Its checker
has already decided ownership.

**Decision:** In a module for Lyren the verifier proves liveness, permission,
initialization and the duty to free, from linear tokens. It refuses an access
that it cannot prove. The tokens have no representation at run time. Bounds may
come from a comparison in the module. What cannot be proved goes to the flat
memory of upstream Wire v1, which is a separate space with its own bounds check.
T6, T7, T8, T10 and T11 remain in the reference interpreter as a test of the
verifier.

**Rationale:** A dynamic check of a rule that the language proved costs time and
can only find errors of the compiler. The verifier finds those too, before the
program ships. Flat memory keeps every program expressible while the proof forms
grow, and it has no undefined case.

**Consequences:** A producer sees refusals where it lacks a proof. Data reached
through pointers in memory needs a rule of its own, which chapter 43 leaves open.

**Rejected Alternatives:**

1. **Trust the checker of Lyren.** Rejected because Coda verifies on its own, and
   a false claim would become undefined behavior.
2. **Keep shadow state in shipped programs.** Rejected because Lyren rules it out
   by default, and it changes size and time of every access.

**Related Files:** [`09-memory.md`](09-memory.md),
[`11-state.md`](11-state.md), [`22-elf64-02.md`](22-elf64-02.md),
[`43-lyren.md`](43-lyren.md).

**References:** ADR-012, ADR-020, ADR-035, ADR-051, ADR-056.

## ADR-075: Lyren needs a small part of the feature set, and only that part gates the work

**Status:** Accepted. Supersedes ADR-064 as a condition for the main backend.

**Context:** ADR-064 made all 30 features and 12 targets a condition for Lyren.
Many of them exist because a source feature has the same name. A front end can
turn an effect handler, a future, a sum or a 200-bit integer into words, calls
and branches before Coda. Lyren has
[no mandatory tracing collector](https://github.com/ubugeeei-prod/lyren/blob/1a84ed0f6/lyren/.x/spec/00-design.md)
and no
[stack unwinding runtime](https://github.com/ubugeeei-prod/lyren/blob/1a84ed0f6/lyren/.x/spec/21-resources.md).

**Decision:** Chapter 43 puts each feature into one of four classes: needed,
lowered before Coda, later, or not used. Only the needed ones and the first
native target are conditions for Coda as the main backend. The adapter may
scalarize, legalize and expand everything in the second class.

**Rationale:** A form belongs in Coda if the machine or the optimizer gains
something that words, calls and branches cannot express. Memory order, floating
arithmetic and owned storage qualify. The rest would enlarge the verifier, the
interpreter, every pass and every backend.

**Consequences:** The designs of all 30 features stay in their chapters. A
feature can move to the first class when a measurement or a counterexample asks
for it. ADR-065 to ADR-067 hold for a producer that uses those features.

**Rejected Alternatives:**

1. **Keep completeness as the gate.** Rejected because nothing could ship before
   a collector and exceptions that Lyren does not use.
2. **Delete the other features.** Rejected because Coda serves other front ends,
   and the designs cost nothing while they wait.

**Related Files:** [`26-lyren-02.md`](26-lyren-02.md),
[`26-lyren-03.md`](26-lyren-03.md), [`27-roadmap.md`](27-roadmap.md),
[`43-lyren.md`](43-lyren.md).

**References:** ADR-058, ADR-064, ADR-065, ADR-066, ADR-067.

## ADR-076: Floating-point arithmetic has one NaN result

**Status:** Accepted.

**Context:** This proposal let each target choose the bits of a NaN. The
[numeric profile](https://github.com/ubugeeei-prod/lyren/blob/1a84ed0f6/lyren/.x/spec/15-numeric.md#floating-semantics)
of Lyren returns the positive quiet NaN with only the high fraction bit set.
Upstream plans one result and one NaN pattern for every operation.

**Decision:** Arithmetic that gives a NaN gives that one. Moves, loads, stores
and reinterpretation keep all bits. Sign operations change the sign bit only.

**Rationale:** Every instruction of a valid module then has one result, so runs
on two targets can be compared bit by bit.

**Consequences:** AArch64 has a mode for it. x86-64 and Wasm need a comparison and
a selection where the bits can be read. A pass removes the others.

**Rejected Alternatives:**

1. **Leave it to the adapter.** Rejected because each front end would add the same
   code, and the interpreter would still have several permitted answers.

**Related Files:** [`05-scalar-02.md`](05-scalar-02.md),
[`21-wasm-02.md`](21-wasm-02.md), [`22-elf64-02.md`](22-elf64-02.md).

**References:** ADR-010, ADR-054.

## ADR-077: Linux x86-64 is the first condition among the targets

**Status:** Accepted. Amends ADR-047 and the target order of ADR-064.

**Context:** The first native profile of
[Lyren](https://github.com/ubugeeei-prod/lyren/blob/1a84ed0f6/lyren/.x/spec/35-abi.md#native)
is Linux x86-64. Upstream already lowers whole programs for macOS on arm64. This
proposal planned Mach-O for its last phase.

**Decision:** Coda can become the main backend once Linux x86-64 works. The arm64
path of upstream continues beside it. Wasm Core32 comes next, since a compiler
for modules without memory exists. The other targets gate nothing.

**Rationale:** The bootstrap, the CI and the ABI of Lyren are on Linux x86-64.
Register choice, moves and the witness are shared with arm64, so the second
processor also tests that they are not tied to the first.

**Consequences:** Phases 4 and 7 of the roadmap are lists of work and no order.

**Rejected Alternatives:**

1. **Ask for all twelve targets.** Rejected with ADR-075.

**Related Files:** [`18-targets.md`](18-targets.md),
[`22-elf64.md`](22-elf64.md), [`27-roadmap-02.md`](27-roadmap-02.md).

**References:** ADR-047, ADR-049, ADR-064.

[graph]: https://github.com/ubugeeei-prod/lyren/blob/1a84ed0f6/coda/graph/README.md
[order]: https://github.com/ubugeeei-prod/lyren/blob/1a84ed0f6/coda/optimizations/order.md#questions
