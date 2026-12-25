# Coda Wire v1 Architecture Decision Records

[← 34-comparison-02](34-comparison-02.md) · [Contents](README.md) · [35-decisions-02 →](35-decisions-02.md)

[Coda Wire alpha](contracts.md#extension-proposal) · “Wire v1” here denotes this proposal · Part 1 of 10

This chapter continues in the following files.

- [35 · ADR-008: Type aliases are transparent and type equality is structural](35-decisions-02.md)
- [35 · ADR-016: Concurrent split/merge requires a certificate or a declared sync protocol](35-decisions-03.md)
- [35 · ADR-024: Effects are split into state effects and control effects](35-decisions-04.md)
- [35 · ADR-033: Globals have static origins and constant-expression initializers](35-decisions-05.md)
- [35 · ADR-042: Translation validation uses proof records and independent checkers](35-decisions-06.md)
- [35 · ADR-050: B0 is the seed image and executor; C0 owns syntax, typing, and ELF; Coda is the optional main backend](35-decisions-07.md)
- [35 · ADR-057: The internal `coda` ABI version is 1 and every artifact carries an ABI version record](35-decisions-08.md)
- [35 · ADR-064: Wire v1 is the complete Lyren 0.15 target; no required feature is deferred to a later wire version](35-decisions-09.md)
- [35 · ADR-069: The extensions are forms of upstream Wire v1, and JSON is the exchange format](35-decisions-10.md)

Status: design record of the Coda Wire v1 proposal, not yet approved by the
project. The [README](README.md) states the approval rule. This file
expands the ADR index in [`36-registry.md`](36-registry.md) into complete
decision records. It does not redefine the normative names, types, opcodes,
attributes, error codes, trap codes, target triples, limits, effects, or
instruction semantics fixed by 36-registry.md. When this ledger and
36-registry.md differ, 36-registry.md is authoritative and this ledger is
corrected.

Wire v0 remains the existing JSON format described in
[`README.md`](../../README.md) and the scalar contract in
[`semantics.md`](semantics.md). Wire v1 is the new typed SSA format
described by the files under `coda/.x/spec/`. The two formats have separate
readers, separate error namespaces, and separate compatibility rules.

## How to read this ledger

Each record has the same fields:

- **Status** states whether the decision is accepted. An accepted decision can
  still have an implementation phase later than the Wire v1 specification; the
  Consequences section identifies that distinction.
- **Context** states the repository fact, external pressure, or constraint that
  forces a decision.
- **Decision** states the rule an implementer must follow.
- **Rationale** explains why that rule is necessary for verification,
  determinism, or interoperability.
- **Consequences** states the obligations created for verifiers, passes,
  backends, tests, and tooling.
- **Rejected Alternatives** lists the alternatives that were considered and
  why each was rejected. Each record lists at least two alternatives.
- **Related Files** links the normative specification files that carry the
  decision into detail.
- **References** links the repository evidence and issue records that motivate
  the decision.

Status vocabulary:

- **Accepted** means the decision is part of the proposed Wire v1 design and
  binds the other files of the proposal. Once the proposal is approved, it is
  normative for new v1 readers, verifiers, passes, and backends.
- **Accepted, implemented for Wire v0** means the decision describes behavior
  that already exists and is frozen. The v1 side of the same record is a new
  contract with its own reader.
- **Superseded by ADR-064** means the record is a historical feature-specific
  restriction that the complete v1 feature set replaces. The record is kept
  for history and does not describe current v1 behavior.

The ledger currently records ADR-001 through ADR-068. The master ledger index
in [`36-registry.md`](36-registry.md) lists the same range.

The project name is **Coda**. **Plectra** is the legacy name used in older
commit messages, branches, and GitHub issue titles. The rename direction in
repository history is `plectra/` to `coda/` (commit `1ca47c67`).

## Cross-cutting invariants

These invariants recur across many records and are stated here once:

1. Wire v0 is frozen. A v0 reader never accepts a v1 module as v0, and a v1
   reader never silently upgrades v0 semantics to v1 semantics.
2. Wire v1 is closed. Unknown type constructors, opcodes, attributes, error
   codes, trap codes, target triples, and features are rejected.
3. Wire v1 has no `undef`, `poison`, or `freeze`. An operation is total in its
   declared domain or has an explicit, ordered trap.
4. Memory and effects are ordered by an explicit linear `state` token. A
   linear value is used exactly once on every continuing path.
5. Every transform pass is validated by translation validation that recomputes
   obligations from both the input and output bodies.
6. Coda is standalone. Other source front ends can use it without a Lyren
   installation or Lyren proof terms.
7. ELF64 is the first native object format. Wasm is a target profile, not the
   internal representation.
8. B0 native is the bootstrap path. Coda is the target main backend, and the
   two paths keep separate verifiers and acceptance evidence.
9. Authority is a range-granular grant set. A control-flow join intersects,
   `state_merge` unions the grants of a matching split or sync, and neither
   operation mints authority.
10. The internal `coda` ABI version is 1. Every ET_REL object, Wasm module, and
    Mach-O/PE object or executable records it with the target descriptor
    digest in the ABI version record, and a linker or host rejects a mismatch.
    An ELF64 ET_EXEC carries the internal ABI version in its runtime block and
    the target descriptor digest in LYRA kind 5 metadata.
11. LTO is a build and link layer. The closed eleven-pass set and its fixed
    order are unchanged; full LTO is an explicit request; summary reads are
    recorded separately from body dependencies.
12. Coda translation validation covers Coda passes. The Lyren-to-Coda adapter
    has separate validation obligations, and a Coda runtime trap is a defense,
    not a source ownership proof.

## ADR-001: Coda is standalone and source-language independent

**Status:** Accepted.

**Context:** Coda is a separate component under `coda/` in a repository whose
compiler stages, proof terms, build driver, and editor are Lyren programs. The
Lyren toolchain contract requires that other language front ends be able to
use Coda without a Lyren installation or Lyren proof terms, and that lowering
from Lyren lower runtime values, explicit cleanup paths, and closures into an
independently verifiable IR. The Coda execution contract in `semantics.md`
states that it is independent of a source language. Issue #16 records the
lowering obligation from checked Lyren terms through a single adapter, and
issue #17 records the IR extension obligation beyond single-block i32.

**Decision:** Coda is a standalone intermediate representation. Its input is a
Wire module, its contracts are defined only by the Coda specification, and
its verifier, interpreter, pass pipeline, and backends operate without Lyren
proof terms, a Lyren installation, or Lyren compiler state. A source front end
is responsible for lowering its checked program into Wire v1 and for
describing any runtime assumption that Wire cannot prove. A fact that Coda
needs at optimization or validation time must arrive as a Coda certificate, a
declared assumption, or an explicit runtime check. The implementation language
of a Coda tool is not a semantic dependency; Coda tools written in Lyren still
produce and consume the same standalone contracts.

**Rationale:** A shared IR that depends on one source language's proof terms
cannot serve as a common backend. It also creates an unverifiable trust
boundary: a Coda verifier would have to trust facts that its own rules cannot
check. The standalone rule keeps the trusted checking surface small and lets a
non-Lyren front end produce verifiable Wire without reproducing Lyren's type
system. This follows the direction in `lyren/.x/spec/32-toolchain.md` that
other front ends use Coda without Lyren proof terms and that LLVM, MLIR, and
Cranelift are studied but not required to build or run Coda.

**Consequences:** Every Coda contract must be understandable without reading a
Lyren specification. Coda artifacts cannot embed Lyren proof terms as
executable semantics. The Lyren-to-Coda lowering must erase evidence before
lowering and must express any remaining fact as a Coda-verifiable certificate
or assumption. Coda's own verifier must reject a module whose required
semantics it cannot establish, even if a front end claims the module is
checked. Tests must include modules produced independently of Lyren, and the
Coda build must remain usable without a Lyren toolchain.

**Rejected Alternatives:**

1. **Make Coda a Lyren dialect and consume Lyren proof terms directly.**
   Rejected because other front ends would need a Lyren installation and would
   have to reconstruct Lyren's dependent types, usage judgments, and proof
   terms. It also moves proof checking into the execution IR, where the
   trusted surface becomes much larger and cannot be verified by a small
   independent checker.
2. **Define Coda as a thin wrapper over LLVM or MLIR and inherit their
   semantics.** Rejected because it makes an external compiler framework a
   build and runtime dependency, imports open-world extensibility, and gives
   up the closed core and the independent translation-validation contract.
   The Lyren toolchain explicitly requires learning from these systems without
   requiring them to build or run Coda.
3. **Keep Coda source-language specific and let each front end target its own
   internal IR.** Rejected because it defeats the purpose of a shared IR,
   duplicates verifier and backend work, and prevents differential testing of
   one IR against multiple front ends.

**Related Files:** [`00-design.md`](00-design.md),
[`34-comparison.md`](34-comparison.md),
[`36-registry.md`](36-registry.md),
[`README.md`](../../README.md),
[`semantics.md`](semantics.md),
[`32-toolchain.md`](../../../lyren/.x/spec/32-toolchain.md).

**References:** MASTER-LEDGER §1 and §16; `lyren/.x/spec/32-toolchain.md`
"Lowering and Coda"; `coda/.x/spec/semantics.md` opening paragraph; issues
[#16](https://github.com/ubugeeei-prod/lyren/issues/16) and
[#17](https://github.com/ubugeeei-prod/lyren/issues/17).

## ADR-002: The current name is Coda; Plectra is the legacy name

**Status:** Accepted.

**Context:** Repository history renamed `plectra/` to `coda/` in commit
`1ca47c67`. The current specification and `lyren/.x/spec/39-open.md` use
**Coda**. GitHub issues #16 and #17 still carry the title word "Plectra", and
some historical branches and generated book pages retain the old name. Issue
#26 moved standalone Coda and its tools into Lyren, but the issue history also
predates the rename.

**Decision:** The canonical project name is **Coda**. All new specification
text, module names, tool names, and diagnostics use Coda. Plectra is recorded
only as the historical name and as the rename source. A document may mention
Plectra when it cites a historical issue or commit, but it must not introduce
a second current name, a compatibility alias in Wire, or a dual-named type.
Wire v0 modules and their diagnostics keep their existing bytes; renaming a
project does not change a v0 encoding or a P code.

**Rationale:** Two current names make it ambiguous whether a new contract
applies to the same format. The repository already treats Coda as canonical in
the spec and in `39-open.md`, while the old name survives only in records that
have not been edited. Keeping one name avoids accidental forking of the
specification and makes searches for the current contract reliable.

**Consequences:** New files use `coda/` and the Coda name. References to old
issues use their titles only as historical evidence and identify the rename.
No Wire v1 header, type, feature, or diagnostic may depend on the old name.
Documentation review must not treat a legacy issue title as a competing name.
Renaming does not by itself justify a Wire major-version change; the Wire
version is governed by ADR-038.

**Rejected Alternatives:**

1. **Keep Plectra as the current name and treat Coda as a nickname.**
   Rejected because the repository directory, specification, and issue queue
   already use Coda. Maintaining the old name in new contracts would force
   every tool and reader to carry an obsolete identity.
2. **Support both names as equivalent wire identifiers or module names.**
   Rejected because Wire identifiers are closed and case-sensitive. A second
   spelling would create an alias that every reader, cache key, and artifact
   producer must handle, and it would make symbol identity depend on a rename
   rather than on content.
3. **Perform a Wire version bump solely to complete the rename.**
   Rejected because a project rename is not a semantic change to a module.
   Versioning is tied to format and feature changes, as fixed in ADR-038.

**Related Files:** [`36-registry.md`](36-registry.md),
[`README.md`](../../README.md),
[`39-open.md`](../../../lyren/.x/spec/39-open.md),
[`25-versioning.md`](25-versioning.md).

**References:** MASTER-LEDGER opening and §16; repository commit `1ca47c67`;
`lyren/.x/spec/39-open.md` implementation list entries #16, #17, and #26;
issues [#16](https://github.com/ubugeeei-prod/lyren/issues/16) and
[#17](https://github.com/ubugeeei-prod/lyren/issues/17).

## ADR-003: Wire v0 is frozen; Wire v1 is a new format with its own reader

**Status:** Accepted, implemented for Wire v0.

**Context:** The existing Wire v0 format is the closed JSON schema with
`version`, `exports`, and `functions`, the P1-P9 verifier, and the existing
Wasm v1 emitter. Its limits are 10,000 functions per module, 10,000
instructions per function, and 128 arguments; each function has one block and
one result, and every value is i32. The scalar execution contract defines v0
behavior, including modulo 2^32 arithmetic and a bounded interpreter. The graph
and memory rules in `semantics.md` are requirements for the next internal
representation and explicitly grant no new v0 encodings. The toolchain contract
says future control flow, memory, target lowering, and pass interfaces require
explicit verification and versioning. Issue #17 asks for typed control flow,
calls, and memory operations beyond single-block i32.

**Decision:** Wire v0 is frozen. It keeps its JSON encoding, its reader, its
verifier error codes P1-P9, its execution semantics, its Wasm v1 emitter, and
its existing input limits. Wire v1 is a new format with its own reader,
verifier, V-code namespace, canonical text and binary encodings, typed SSA,
explicit CFG, explicit memory state, explicit traps, and explicit target
metadata. A v0 reader must never accept a v1 module as v0. A v1 reader may
expose a separate v0 compatibility mode, but that mode must not silently
upgrade v0 semantics to v1 semantics. New v0 encodings, new v0 opcodes, and
new v0 attributes are not permitted.

**Rationale:** Wire v0 is small, proven by an existing corpus, and used by
existing sessions and artifacts. Extending its JSON schema would make old
readers misinterpret new modules and would make v0 behavior depend on optional
fields. A new version with its own reader keeps the v0 contract stable while
allowing v1 to carry constructs that v0 cannot express, including block
parameters, multiple results, memory, and target descriptors. Separate readers
also keep rejection behavior unambiguous: a v0 input fails with P codes and a
v1 input fails with V codes.

**Consequences:** v0 tests, session behavior, exact Wasm fixtures, and P-code
diagnostics remain valid and must not be changed by v1 work. v1 tools must
identify the format before decoding and must reject mismatched versions. A
compatibility mode in a v1 reader is an explicit API and produces v0 behavior,
including v0 error codes and v0 execution limits. Migration from v0 to v1 is
explicit and is covered by ADR-055. Caches must include the wire version, so a
v0 and a v1 module cannot collide.

**Rejected Alternatives:**

1. **Add optional fields to the v0 JSON schema and keep the version at 0.**
   Rejected because old readers would either reject valid new modules or
   ignore fields that change semantics. It also breaks the closed-schema rule
   and makes forward compatibility depend on reader-specific defaults.
2. **Reuse the v0 reader with a feature flag that enables typed SSA and
   memory.** Rejected because the v0 reader's limits, one-block assumption,
   i32-only values, and P-code diagnostics are structural. A feature flag
   would produce a reader whose accepted language depends on a flag, which
   defeats deterministic version negotiation and makes negative tests
   ambiguous.
3. **Replace the v0 reader and silently migrate v0 modules when they are
   opened by v1 tools.** Rejected because silent migration changes observable
   behavior and error codes. The v0 execution contract must remain available
   for existing artifacts and for differential comparison.
4. **Keep only v1 and delete the v0 contract.** Rejected because the existing
   implementation, corpus, sessions, and fixtures are v0 evidence. Deleting
   them would remove the baseline against which v1 is compared.

**Related Files:** [`28-wire-v0.md`](28-wire-v0.md),
[`29-migration.md`](29-migration.md),
[`17-wire.md`](17-wire.md),
[`README.md`](../../README.md),
[`semantics.md`](semantics.md),
[`session.md`](../../native/session.md).

**References:** MASTER-LEDGER §1 and §16; `coda/README.md` "Wire format v0";
`coda/.x/spec/semantics.md` scalar execution and graph extension;
`lyren/.x/spec/32-toolchain.md` "Lowering and Coda" and issue
[#17](https://github.com/ubugeeei-prod/lyren/issues/17).

## ADR-004: Wire v1 uses typed SSA

**Status:** Accepted.

**Context:** Wire v0 has a single block, i32 values, earlier-value operands,
one result, and no control flow or memory. The next internal representation
must carry typed control flow, calls, and memory operations, as recorded in
`semantics.md` and issue #17. The graph extension requires fresh SSA
definitions, dominance, block parameters, and exact edge arity and types. A
target such as Wasm has a stack machine with different validation rules, and
LLVM-style SSA with phi nodes has different parallel-move obligations.

**Decision:** Every Wire v1 function body is in typed SSA form. Each local
value is defined once, has a declared type, and is used only where its
definition dominates the use. Values are instruction results, block
parameters, or function arguments. A block parameter is the only way a value
defined in one block becomes available in a successor. Every instruction
result and block parameter has an explicit type. Untyped values, implicit
conversions, and values that change type without an explicit instruction are
not part of v1.

**Rationale:** Typed SSA gives the verifier a single local rule for each
operand and makes the memory state token and permission flow part of ordinary
dataflow. It also gives translation validation a precise value relation
between input and output bodies. The graph extension in `semantics.md` already
requires fresh definitions, dominance, and exact edge types, so a typed SSA
core follows the repository contract rather than inventing a new one.

**Consequences:** The verifier must check definition uniqueness (V408),
use-before-definition (V409), dominance (V410), operand types (V502), result
types (V503), and block-parameter types (V414). Passes must preserve value
identity and type, and a pass that creates a value must justify its type and
definition point. Backends may use registers, stack slots, or Wasm locals, but
those choices are not part of the Wire v1 value model. Debug information and
source names are not part of the SSA value identity.

**Rejected Alternatives:**

1. **Use an untyped stack machine as the v1 core, as Wasm does.** Rejected
   because stack operations hide dataflow, make dominance and value identity
   implicit, and complicate translation validation against an SSA source.
   Wasm remains a target profile, not the internal representation.
2. **Keep v0's i32-only untyped values and add types only in the backend.**
   Rejected because memory addresses, pointer address spaces, aggregates, and
   float types cannot be represented without types. Backend inference would
   also move verification obligations into an unverified layer.
3. **Use mutable local variables and loads/stores instead of SSA values.**
   Rejected because it makes every optimization depend on alias analysis and
   memory state, and it conflicts with the explicit SSA requirement in the
   graph extension.
4. **Use a high-level typed AST as the shared IR.** Rejected because the
   target is an erased, low-level representation. A high-level AST would keep
   source-language constructs that Coda must not depend on and would weaken
   the small trusted core.

**Related Files:** [`04-values.md`](04-values.md),
[`05-scalar.md`](05-scalar.md),
[`03-types.md`](03-types.md),
[`14-verifier.md`](14-verifier.md),
[`semantics.md`](semantics.md).

**References:** MASTER-LEDGER §3 and §10.4; `coda/.x/spec/semantics.md` graph
extension; issue [#17](https://github.com/ubugeeei-prod/lyren/issues/17).

## ADR-005: Basic blocks use block parameters instead of phi nodes

**Status:** Accepted.

**Context:** The graph extension requires typed block parameters, explicit
terminal edges, exact edge arity and types, and simultaneous evaluation of all
edge operands before any successor parameter is assigned, including loop back
edges. Cranelift and similar IRs use block parameters to avoid phi nodes. The
v0 format has no control flow, so there is no legacy phi convention to
preserve.

**Decision:** A basic block has an ordered list of typed parameters. Each
predecessor edge supplies an ordered argument list. Branch, switch, and jump
edges match their successor parameters by position and type. All edge operands
are evaluated simultaneously before any successor block parameter is assigned.
There are no phi nodes and no implicit edge assignments. A value that is
defined in a block and used in a successor must be passed as a block
parameter. A conditional branch consumes an i1 condition and executes only
the selected edge. A branch that carries a state token passes it to every
successor edge exclusively; the verifier treats those edge uses as mutually
exclusive uses of one linear state, and the state is not duplicated at run
time.

**Rationale:** Block parameters make the dataflow relation between blocks
explicit and local to the edge. Simultaneous edge evaluation prevents the
classic parallel-copy bug in which an assignment overwrites a value needed by
another edge. It also gives the verifier a simple check for arity and type
mismatch and gives the interpreter a deterministic snapshot order. Phi nodes
would require a separate dominance rule, a parallel-move convention, and
special treatment for loop back edges.

**Consequences:** The verifier must check edge arity (V412), edge type (V413),
entry block parameters (V414), branch condition type (V415), switch type
(V416), duplicate switch cases (V417), missing switch default (V418), and
return signature (V419). The interpreter must snapshot all edge operands
before assigning successor parameters. Block fusion and instruction selection
must preserve simultaneous moves. The textual syntax must make the parameter
list and edge argument list unambiguous.

**Rejected Alternatives:**

1. **Use LLVM-style phi nodes.** Rejected because phi nodes introduce a
   parallel-copy obligation at every block boundary and require special
   dominance rules for the incoming values. The graph extension already
   specifies block parameters and simultaneous edge evaluation, so phi nodes
   would duplicate and complicate that contract.
2. **Use mutable variables or memory locations for cross-block values.**
   Rejected because it turns dataflow into memory access, makes optimization
   depend on aliasing and state tokens, and prevents the verifier from
   checking value flow without a full memory model.
3. **Use a single predecessor parameter list with implicit fallthrough.**
   Rejected because implicit fallthrough makes the CFG depend on block order
   and hides which edge carries which arguments. The terminator set is
   explicit, so every edge must be explicit.
4. **Use a stack machine with structured control flow.** Rejected because it
   cannot express arbitrary joins and loops without a structuring pass, and
   it would make block parameters and dominance checks unavailable.

**Related Files:** [`04-values.md`](04-values.md),
[`07-control.md`](07-control.md),
[`14-verifier.md`](14-verifier.md),
[`semantics.md`](semantics.md),
[`34-comparison.md`](34-comparison.md).

**References:** MASTER-LEDGER §6; `coda/.x/spec/semantics.md` graph extension;
`coda/.x/spec/semantics.md` pass obligations on block fusion.

## ADR-006: The CFG and terminators are explicit

**Status:** Accepted.

**Context:** Wire v0 has one block per function and no terminators. The graph
extension requires an explicit entry block with no predecessors, exactly one
terminator per block, all blocks checked including unreachable blocks, and
distinguishable calls, returns, checked traps, and divergent runs. The
closed instruction set includes conditional and unconditional branches,
switches, returns, traps, unreachable, divergence, and tail calls.

**Decision:** Every function body has one or more basic blocks. The first
block is the entry block and has no predecessors. Every block ends with
exactly one terminator from the closed terminator set: `br`, `jmp`, `switch`,
`return`, `trap`, `unreachable`, `diverge`, `tailcall`, or
`tailcall_indirect`. There is no fallthrough, no implicit return, and no
multiple-terminator block. All blocks are verified, including blocks that are
not reachable from the entry. Branch and switch targets must name declared
blocks. A function with no blocks is rejected, and more than one entry is
rejected.

**Rationale:** An explicit CFG gives the verifier a complete list of control
edges before any optimization. Dead-block checking prevents a malformed block
from being hidden by reachability analysis. Explicit terminators separate
ordinary instruction effects from control transfer and make trap and
divergence visible to translation validation. The repository's graph
extension already requires these properties, and issue #17 asks for typed
control flow with invalid joins rejected.

**Consequences:** The verifier must enforce V400-V419, including missing entry,
multiple entry, entry predecessors, missing or multiple terminators,
duplicate or undefined labels, and edge consistency. The interpreter must
execute exactly the selected edge. Passes must not introduce fallthrough or
delete a terminator without proving the replacement preserves return, trap,
call, and divergence behavior. Backends that need structured control flow must
structurize a verified CFG; structurization does not change the Coda
semantics.

**Rejected Alternatives:**

1. **Keep one block per function and model control flow with calls or
   recursion.** Rejected because it cannot express loops, joins, or early
   exits without encoding them in memory or recursion. It also makes
   translation validation of control behavior impractical.
2. **Use structured control flow as the only v1 control form.** Rejected
   because lowerings from arbitrary source control flow would need a
   structurization step before Coda, and structured constructs cannot express
   every CFG without auxiliary state. Explicit blocks and terminators are the
   lower-level contract.
3. **Allow implicit fallthrough from a block to the next block.** Rejected
   because block order would become semantic and a dead-block or reordering
   transform could change control flow. Explicit terminators make edge
   semantics independent of layout.
4. **Verify only reachable blocks.** Rejected because dead blocks can still
   contain malformed types, invalid state use, or unresolved symbols that a
   later transform could make reachable. The contract requires all blocks.

**Related Files:** [`04-values.md`](04-values.md),
[`07-control.md`](07-control.md),
[`14-verifier.md`](14-verifier.md),
[`semantics.md`](semantics.md).

**References:** MASTER-LEDGER §6 and §10.4; `coda/.x/spec/semantics.md` graph
extension; issue [#17](https://github.com/ubugeeei-prod/lyren/issues/17).

## ADR-007: The v1 type set is closed; vector, f128, and arbitrary widths are out of scope

**Status:** Superseded by ADR-064.

**Context:** Wire v0 has only i32 values. Wire v1 must support integer
arithmetic, IEEE 754 floating-point arithmetic, pointers with address spaces,
aggregates, function references, and the linear `state` and `cert` tokens. The
target set includes x86_64, aarch64, and wasm32, which have different native
widths. A closed type set is easier to verify and map to targets than an
extensible type registry. Vector types, f128, arbitrary integer widths,
exceptions, async intrinsics, garbage-collected references, dynamic linking,
niche enum layouts, and core debug information are reserved for later wire
versions.

**Decision:** The v1 type set is closed. Primitive types are `i1` (alias
`bool`), `i8`, `i16`, `i32`, `i64`, `i128`, `f16`, `f32`, `f64`, `ptr<AS>`,
`state`, `cert`, `unit`, `never`, and `fn<...>`. Aggregate constructors are
`struct`, `enum`, and `array`. An unknown type constructor, an unknown alias,
an integer width outside the listed set, or a floating type outside
`f16`/`f32`/`f64` is rejected. Vector and SIMD types, `f128`, arbitrary
integer widths, exception types, async types, and garbage-collected reference
types are not part of v1. A module that uses a reserved construct fails with
the corresponding V3xx or V5xx code.

**Rationale:** A closed type set lets the verifier decide type formation and
layout completely and lets every backend have a total lowering function for
each type. It also keeps the semantic contract stable: adding a type later
requires a wire version and new validation rules. The target set does not
need every possible machine width; `i8` through `i128` and `f16` through `f64`
cover the scalar contracts in the repository's native and Wasm profiles.

**Consequences:** The verifier must reject unknown types (V300), malformed
constructors (V301), invalid array lengths (V302), malformed structs (V303),
malformed enums (V304), malformed function types (V305), undeclared address
spaces (V306), malformed pointers (V307), invalid alignments (V308), layout
overflow (V309), invalid linear placement (V310), invalid `multi` use (V311),
invalid `unit` or `never` use (V312), invalid aggregate fields (V313), invalid
parameters or results (V314), invalid calling conventions (V315), invalid
effect sets (V316), invalid orderings (V317), invalid trap codes (V318), and
invalid target layout overrides (V319). The backend must reject an operation
that requires an unimplemented target feature (V706 or V711).

**Rejected Alternatives:**

1. **Allow arbitrary integer widths as LLVM does.** Rejected because width
   arithmetic, target legalization, alignment, and ABI classification become
   target-specific and much harder to verify. The listed widths cover the
   current native and Wasm profiles.
2. **Include SIMD and vector types in the v1 core.** Rejected because vector
   lane semantics, shuffles, alignment, and target feature selection would
   expand the verifier and the translation-validation relation far beyond the
   v1 scope. They are reserved for a later wire version.
3. **Include `f128` in v1.** Rejected because target support is not uniform and
   the rounding and ABI rules would require a separate profile. `f16`, `f32`,
   and `f64` are the v1 floating types.
4. **Use an extensible type registry or dialect mechanism.** Rejected because
   it creates open-world semantics and lets unknown types reach optimization.
   The v1 core must reject unknown required types before optimization.

**Related Files:** [`03-types.md`](03-types.md),
[`05-scalar.md`](05-scalar.md),
[`14-verifier.md`](14-verifier.md),
[`18-targets.md`](18-targets.md),
[`36-registry.md`](36-registry.md).

**References:** MASTER-LEDGER §1, §3, §11; `lyren/.x/spec/35-abi.md` native
profile scalar set; `lyren/.x/spec/36-freestanding.md` board profile.
