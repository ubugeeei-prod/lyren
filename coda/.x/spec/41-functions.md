# Whole program, machine code and JIT techniques

[← 40-loops](40-loops.md) · [Contents](README.md) · [42-order →](42-order.md)

[Coda Wire alpha](contracts.md#extension-proposal) · “Wire v1” here denotes this proposal · Part 1 of 1

Status: informative. This chapter assigns the 55 rows of the upstream pages on
the [whole program][program], [machine code][machine] and
[JIT techniques][jit] to the passes of this proposal. The pages name the pass
in each project and link its source.
[Chapter 37](37-plan.md#4-how-to-read-a-row) explains the columns, and F1 to F15
are the [facts](38-facts.md). The upstream state is that of `a12ed0e2`. It says
nothing about an implementation of this proposal. A mark † names a
[candidate pass](37-plan.md#5-pipeline). Its rows wait for the
[decisions](42-order.md#5-decisions-that-are-needed) in chapter 42.


## 1. Whole program

These rows look at several functions. They read a
[summary record](24-sessions.md#81-summary-lto-and-specialization-identity) per
function, not every body.

| # | Optimization | Needs | Owner | Assumption and its replacement | Upstream | Size |
| --- | --- | --- | --- | --- | --- | --- |
| I1 | Inlining: bottom-up, with a cost and a growth budget | SSA, summary | `inline` | None. | Partial: `inline` of `coda/graph` for leaves of one block, and the B0 inliner, leaves of up to 48 records, opt-in | M |
| I2 | Hot part inlined, cold part outlined: also as separate functions | SSA, profile | `profile-specialize`† | None. | Missing | M |
| I3 | Constants across calls: a copy of the function per constant | SSA, summary | `interprocedural-opt`† | None. | Partial: the specializer, for types and known functions | M |
| I4 | Unused inputs and results: removed from the signature | summary | `interprocedural-opt`† | LLVM passes `poison` where it cannot change the signature. In Coda the input disappears or stays. | Partial: the specializer erases types, levels and proofs (F3) | S |
| I5 | Inputs by value or by reference: whichever is cheaper | types, summary | `interprocedural-opt`† | LLVM needs `dereferenceable` to load earlier. A `ref` input is live and readable for the whole call (F2). | Missing | S |
| I6 | Function summaries: effects, failure, size, termination | SSA | LTO layer | Hand-written attributes are trusted there. Coda recomputes a summary from the body and compares it with the row (F6). | Partial: cost reports list effects and arena bytes of S0 functions | S |
| I7 | Unreachable functions and data: from the exports | – | `reachability` | None. | Exists: `uncalled` of `coda/graph`, the Wasm compiler and C0 emit what the exports reach | S |
| I8 | Equal functions merged: after specialization | summary | `interprocedural-opt`† | LLVM reads `unnamed_addr`. A function whose address is observable is not merged (ADR-059). | Missing | S |
| I9 | Repeated code outlined: for size | target | `interprocedural-opt`† | None. | Missing | M |
| I10 | Indirect calls made direct: one possible callee | summary | `interprocedural-opt`† | LLVM relies on type tests that the front end asserts. In Lyren a dictionary is an argument, so its function is known when the dictionary is (F9). | Partial: the specializer leaves no static higher-order call | S |
| I11 | Selected bodies from other modules: by summary, or all bodies on request | summary | LTO layer | None. | Missing: tracked in #21 | L |
| I12 | Profiles: collected, stored, read back | profile | `profile-specialize`† | None. See Q3 for its place among the build inputs. | Partial: entry traces count function entries exactly | M |
| I13 | Expected callee or size first: a test, then the special case | profile | `profile-specialize`† | None. The test stays. | Missing | M |
| I14 | Hot and cold code and data apart: fewer branches on hot paths | profile, target | `profile-specialize`† | None. | Missing | M |
| I15 | Constant data: folded, shared, addressed from one base | types | `layout-optimization` | Sharing needs data whose address nobody compares. | Missing | S |
| I16 | Evaluation at compile time: calls with known inputs | SSA, summary | `fold-constants` | Zig reports illegal behaviour that it meets at compile time. Coda keeps the call when a check fails or the budget ends (F13). | Partial: the specializer reduces transparent definitions | M |
| I17 | Generic code per representation: shared when nothing differs | types | adapter | None. | Partial: the specializer, one copy per use (F9) | M |
| I18 | Coroutines: split at suspensions, frame in the caller | SSA, state | `interprocedural-opt`† | None. The owner of a future bounds the life of its frame (F12). | Missing | L |
| I19 | Library calls with known meaning: by name in C, by law here | facts | `interprocedural-opt`† | LLVM trusts that a function with a C name is that function. Coda rewrites by a law of the resolved definition (F11). | Missing | S |
| I20 | Call sites split by known facts: one call per case | SSA, facts | `interprocedural-opt`† | None. | Missing | S |
| I21 | Allocator chosen from a heap profile: per calling context | – | – | None. | No subject: the source chooses the provider | – |
| I22 | Compiled functions reused: between builds | – | [sessions](24-sessions.md) | None. | Exists: sessions keep fragments of unchanged functions | S |
| I23 | Code generated in parallel: one worker per function group | – | build layer | None. The output must not depend on the order of the workers. | Missing | M |

## 2. Machine code

These rows start where the IR of Coda ends. The native lowerers upstream read
B0 and not Coda, so only their techniques carry over. Here the stages of the
[lowering pipeline](20-lowering.md#2-stage-overview) receive them.

| # | Optimization | Needs | Owner | Assumption and its replacement | Upstream | Size |
| --- | --- | --- | --- | --- | --- | --- |
| G1 | Instruction selection by rules: largest matching pattern first | target | `instruction-selection` | LLVM patterns may use the flags. Here each rule carries obligations (O-ISEL-1 to O-ISEL-7). | Partial: Darwin frame access and Linux match fixed B0 sequences | L |
| G2 | Addresses and immediates: folded into the instruction | target | `instruction-selection` | A folded address must wrap or be checked exactly as before. | Partial: Darwin segments use 12-bit immediates | S |
| G3 | Compare with branch: flags used once, or reused | target | `instruction-selection` | None. | Missing | S |
| G4 | Multiply-add: and multiply-subtract | target | `instruction-selection` | Always for integers. For floats only with an `fma` instruction or the `contract` flag. | Missing | S |
| G5 | Operations the target lacks: wide integers, narrow types | types, target | `instruction-selection` | None. [Legalization](20-lowering.md#4-stage-1-legalization) does it first. | Missing | M |
| G6 | Scheduling: before and after register allocation | target | `machine-schedule`† | None. State tokens keep the order of effects. | Missing | M |
| G7 | Software pipelining: overlapped iterations | loops, target | `machine-schedule`† | Loads of a later iteration run early. They need the proof that the iteration happens. | Missing | L |
| G8 | Register allocation: global, with splitting and spill weights | target | `register-allocation` | None. Each result is checked against a witness. | Partial: Darwin segments cache nine stack positions | L |
| G9 | Fast register allocation: one pass, for development builds | target | `register-allocation` | None. | Missing | M |
| G10 | Fewer moves: coalescing, parallel copies | target | `register-allocation` | None. | Missing | M |
| G11 | Values recomputed or placed once: instead of a spill | target | `register-allocation` | None. | Missing | S |
| G12 | Spill clean-up: fewer reloads, later stores | target | `register-allocation` | None. | Missing | S |
| G13 | Frames only where needed: shrink-wrapping, leaf functions | target | [frame construction](20-lowering-02.md#8-stage-5-stack-frame-construction) | None. | Partial: slot helpers run as leaves | S |
| G14 | Clobbered registers known to callers: and private calling conventions | summary, target | `register-allocation` | None. Exported functions keep the stable form. The `coda` convention fixes its callee-saved set, so this needs a change in [chapter 19](19-abi.md). | Missing | M |
| G15 | Block order: likely successor next | SSA | `layout-optimization` | None. | Missing | S |
| G16 | Short branches: exact lengths, islands, compact tables | target | `layout-optimization` | None. | Exists: Linux and Darwin lay out exact lengths | S |
| G17 | Late motion, sharing and sinking: on machine instructions | loops, target | `machine-schedule`† | None. | Missing | S |
| G18 | Conditional moves: or branches, by predictability | target | `machine-schedule`† | None. Fixed guesses stand in until there is a profile. | Missing | S |
| G19 | Processor details: partial registers, false dependences, store forwarding | target | `machine-schedule`† | None. | Missing | S |

## 3. Techniques of JIT compilers

A JIT compiler watches a program, bets on what it sees and can take the bet
back. Coda compiles ahead of time and never takes back code. Three parts
remain useful: a profile, a specialized version and the check before it. Passes
that V8 and JavaScriptCore share with other projects are in the other tables.

| # | Technique | Relies on at run time | Form for a compiler ahead of time | Owner | Needs | Upstream | Size |
| --- | --- | --- | --- | --- | --- | --- | --- |
| J1 | Tiers: start fast, compile hot code better | Counters in running code. | Two pipelines: development builds with the fast allocator, release builds with every pass. Here these are the [build profiles](27-roadmap-03.md#711-build-profiles-and-lto) `dev` and `release`. | build layer | none | Partial: the B0 interpreter and the native lowerers are two such stages | M |
| J2 | Baseline code: one pass, no graph | Nothing. | As is, for development builds. | `instruction-selection` | target | Exists: the Darwin and Linux lowerers, from B0 | S |
| J3 | Speculation with deoptimization: compile the expected case only | Feedback, and an exit that rebuilds interpreter state. | A version chosen by a profile, behind a checked guard at the function or loop entry. The ordinary version is always complete, so no state is rebuilt. | `profile-specialize`† | SSA, loops, profile | Missing | M |
| J4 | On-stack replacement: switch code inside a running loop | Two frame layouts and a map. | A loop header with the same block parameters in both versions. The switch is a plain edge. | `profile-specialize`† | loops, profile | Missing | S |
| J5 | Several expected callees: inlined one after another | Feedback per call. | Tests on the tag of a closed set of functions, most frequent first, then the ordinary call. A tag, since a program may not observe addresses. | `profile-specialize`† | SSA, profile | Missing | M |
| J6 | Inline caches: field offset or method per object shape | Shapes that appear at run time. | No use: the type fixes every offset, and a known dictionary fixes the method (F9). | – | – | No subject: offsets are static | – |
| J7 | Shape checks and watchpoints: code invalidated later | The right to discard compiled code. | No use: a layout or a definition never changes after the build. | – | – | No subject: layouts are closed | – |
| J8 | Tags removed from numbers: integers and floats unboxed | Feedback on number kinds. | No use: the width is in the type. The tag of a sum remains (F8). | – | – | No subject: words are never boxed | – |
| J9 | Bookkeeping for exits: removed when no exit reads it | Deoptimization state. | No use without deoptimization. | – | – | No subject: there is no exit state | – |
| J10 | Argument objects: forwarded without an allocation | Nothing. | Partial applications: a call that has all its inputs builds no closure. | adapter | SSA, summary | Partial: the specializer resolves partial applications | S |
| J11 | String trees: concatenations that only feed others | Nothing. | Parts of a text that are only joined write once, into the final buffer (F1, F10). | `sroa-and-slot-reuse`† | state, summary | Missing | M |
| J12 | Compressed pointers: offsets from a base | One heap base. | A handle that stays in one region is a 32-bit offset (F8, F12). | adapter | types, state | Partial: the generator uses word handles in one arena | M |
| J13 | Bytecode peepholes: fewer register moves | Nothing. | As is, if an interpreter for Coda needs speed. | on hold | SSA | Partial: the B0 folder and the B0 inliner work on the B0 interpreter | S |

## 4. Contract in this proposal

- **Inlining (I1).** `max_growth_code_bytes` and `max_depth` bound its growth.
  O-INL-8 refuses inlining that raises a stack bound.
- **Bodies from other modules (I6, I11).** `inline` stays inside one module.
  The LTO layer selects and imports bodies. It records the summaries it read
  apart from the bodies it depends on.
- **Roots (I7, I8).** Exports, functions with a taken address, table entries
  and external registrations stay. Functions with equal bytes are not merged
  if an address is observable.
- **Signatures (I4, I5).** Only a function that is not exported can change,
  together with all its calls. The
  [entry ABI](16-passes.md#4-preserved-observable-properties) is fixed.
- **Register allocation (G8–G12).** The algorithm is free. Its witness places
  every live value at every boundary, and the validator checks it. State tokens
  and certificates are never spilled (O-REG-6, O-REG-8).
- **Instruction selection (G1–G5).** The
  [patterns](20-lowering-02.md#62-selection-patterns) form a deterministic
  table, and each entry maps its traps. O-ISEL-6 refuses a pattern that reads
  more than the source access.
- **Checks in development builds (J1, J2).** `dev` leaves out optimizations,
  not checks. `verify`, `instruction-selection` and `register-allocation`
  always run.

### 4.1 A version chosen by a profile (J3)

The guard is an ordinary branch, and its other side has the complete version.
A wrong profile changes speed only.

```text
^entry(%n: i32, %expected: i32):
  %hit = icmp eq i32 %n, %expected
  br %hit, ^special(), ^general(%n)
```

The proposal can express this form. It has no pass that lets a profile choose
`%expected`, since ADR-043 rejects that. Today the source or the adapter has to
state the branch.

[program]: https://github.com/ubugeeei-prod/lyren/blob/a12ed0e2/coda/optimizations/program.md
[machine]: https://github.com/ubugeeei-prod/lyren/blob/a12ed0e2/coda/optimizations/machine.md
[jit]: https://github.com/ubugeeei-prod/lyren/blob/a12ed0e2/coda/optimizations/jit.md
