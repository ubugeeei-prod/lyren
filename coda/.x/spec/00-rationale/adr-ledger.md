# Coda Wire v1 Architecture Decision Records

Status: design record of the Coda Wire v1 proposal, not yet approved by the
project. The [README](../README.md) states the approval rule. This file
expands the ADR index in [MASTER-LEDGER.md](../MASTER-LEDGER.md) into complete
decision records. It does not redefine the normative names, types, opcodes,
attributes, error codes, trap codes, target triples, limits, effects, or
instruction semantics fixed by MASTER-LEDGER.md. When this ledger and
MASTER-LEDGER.md differ, MASTER-LEDGER.md is authoritative and this ledger is
corrected.

Wire v0 remains the existing JSON format described in
[coda/README.md](../../../README.md) and the scalar contract in
[semantics.md](../semantics.md). Wire v1 is the new typed SSA format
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
in [MASTER-LEDGER.md](../MASTER-LEDGER.md) lists the same range.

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

**Related Files:** [design-philosophy.md](./design-philosophy.md),
[comparison-with-other-irs.md](./comparison-with-other-irs.md),
[MASTER-LEDGER.md](../MASTER-LEDGER.md),
[coda/README.md](../../../README.md),
[semantics.md](../semantics.md),
[32-toolchain.md](../../../../lyren/.x/spec/32-toolchain.md).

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

**Related Files:** [MASTER-LEDGER.md](../MASTER-LEDGER.md),
[coda/README.md](../../../README.md),
[39-open.md](../../../../lyren/.x/spec/39-open.md),
[versioning-and-security.md](../06-sessions-and-ops/versioning-and-security.md).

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

**Related Files:** [normative-v0.md](../01-wire-v0/normative-v0.md),
[v0-to-v1-migration.md](../01-wire-v0/v0-to-v1-migration.md),
[wire-format.md](../02-ir-v1/wire-format.md),
[coda/README.md](../../../README.md),
[semantics.md](../semantics.md),
[session.md](../../../native/session.md).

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

**Related Files:** [cfg-and-ssa.md](../02-ir-v1/cfg-and-ssa.md),
[instructions-scalar.md](../02-ir-v1/instructions-scalar.md),
[type-system.md](../02-ir-v1/type-system.md),
[static-verifier.md](../04-verification/static-verifier.md),
[semantics.md](../semantics.md).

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

**Related Files:** [cfg-and-ssa.md](../02-ir-v1/cfg-and-ssa.md),
[instructions-control.md](../02-ir-v1/instructions-control.md),
[static-verifier.md](../04-verification/static-verifier.md),
[semantics.md](../semantics.md),
[comparison-with-other-irs.md](./comparison-with-other-irs.md).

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

**Related Files:** [cfg-and-ssa.md](../02-ir-v1/cfg-and-ssa.md),
[instructions-control.md](../02-ir-v1/instructions-control.md),
[static-verifier.md](../04-verification/static-verifier.md),
[semantics.md](../semantics.md).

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

**Related Files:** [type-system.md](../02-ir-v1/type-system.md),
[instructions-scalar.md](../02-ir-v1/instructions-scalar.md),
[static-verifier.md](../04-verification/static-verifier.md),
[target-descriptor.md](../05-targets-and-abi/target-descriptor.md),
[MASTER-LEDGER.md](../MASTER-LEDGER.md).

**References:** MASTER-LEDGER §1, §3, §11; `lyren/.x/spec/35-abi.md` native
profile scalar set; `lyren/.x/spec/36-freestanding.md` board profile.

## ADR-008: Type aliases are transparent and type equality is structural

**Status:** Accepted.

**Context:** Wire v1 has type aliases and aggregates, and no nominal type
constructs are listed in the master ledger. Source languages have nominal
types and distinct aliases, but Coda's erased IR receives runtime
representations rather than source identities. The layout algorithm and
aggregate rules need a stable equality relation. Type aliases may refer to
other aliases and may forward-reference declarations.

**Decision:** `type @name = <type>` defines a transparent alias. Aliases are
expanded before equality and layout checks. Two types are equal when their
expanded forms are structurally equal. There are no nominal types in v1, and
two distinct aliases with the same expanded type are interchangeable. The
alias dependency graph must be acyclic; a cycle is rejected with V219. A
forward reference is allowed and is resolved before checking. An alias that
refers to an unknown type is rejected with V218.

**Rationale:** Erased runtime representations should be compared by
structure, not by source-language identity. Transparent aliases let a front
end name a layout once without creating a new type identity that would
complicate calls, casts, and cache keys. Acyclic alias expansion is simple to
check and prevents infinite layout recursion.

**Consequences:** The verifier must expand aliases before type checks and
layout. Duplicate alias names are rejected with V204, and duplicate symbols
with V202. Cache keys that include types must use the expanded form or a
stable canonical representation, so two spelling-equivalent modules cannot
produce different code. Diagnostics may report the source alias, but the
semantic type is the expanded type. There is no nominal identity to carry
across separate compilation.

**Rejected Alternatives:**

1. **Use nominal types so distinct aliases are distinct types.** Rejected
   because Coda is an erased runtime IR; source nominal identity is a
   frontend concern. Nominal types would force runtime representation and
   calling-convention decisions to depend on declarations that the backend
   cannot observe.
2. **Make aliases opaque and require explicit casts between aliases.**
   Rejected because it adds a type-level conversion that has no runtime
   meaning and would make structurally identical values fail to match at
   calls and joins. The v1 cast instructions are explicit runtime operations,
   not nominal coercions.
3. **Reject all type aliases and require inline expansion at every use.**
   Rejected because repeated layout declarations become error-prone and
   module size grows. Transparent aliases preserve readability without
   changing semantics.
4. **Allow recursive aliases and detect cycles during layout.** Rejected
   because recursive type definitions are explicitly rejected and a cycle
   cannot be laid out finitely. The acyclic check belongs at verification
   time.

**Related Files:** [type-system.md](../02-ir-v1/type-system.md),
[modules-and-symbols.md](../02-ir-v1/modules-and-symbols.md),
[static-verifier.md](../04-verification/static-verifier.md),
[MASTER-LEDGER.md](../MASTER-LEDGER.md).

**References:** MASTER-LEDGER §3.4 and §10.2; `lyren/.x/spec/24-layout.md`
layout identity and transparent definitions.

## ADR-009: Enums are tagged; niche layouts are not in v1

**Status:** Superseded by ADR-064.

**Context:** Wire v1 needs sum types for erased variants and error results. The
master ledger defines `enum { @variant: T, ... }`, `enum_make`, `enum_tag`, and
`enum_payload`, with `enum_payload` trapping T12 when the current tag is not
the requested variant. The layout algorithm is deterministic and based on a
tag followed by a payload union. Lyren's own layout chapter explores checked
niche optimizations, but those depend on a checked invariant and a
target-specific codec that Coda v1 does not carry. Recursive aggregate
definitions are rejected; recursion through a pointer uses an opaque pointer.

**Decision:** Every v1 enum is a tagged sum. The tag identifies the active
variant, and the payload area is laid out as a union of the variant payloads
with the maximum payload size and alignment. `enum_tag` returns the zero-based
variant index as `i32`. `enum_payload` requires the requested variant and traps
with T12 otherwise. Niche layouts, pointer tagging, untagged unions, and
implicit discriminant reuse are not part of v1. Enum layout is deterministic
and follows the rules in `type-system.md`. A recursive aggregate definition is
rejected; a recursive value must use a pointer indirection.

**Rationale:** A tagged enum has a layout that any target can implement and any
verifier can compute without a target-specific proof. Niche layouts can save
space, but they require a checked exclusion invariant, a left-inverse codec,
and target-specific validity rules. Those are precisely the obligations that
Lyren's layout chapter assigns to checked source representations, not to an
erased wire format. Keeping v1 tagged avoids making every enum observation
depend on a niche witness that Coda cannot validate from the module alone.

**Consequences:** The verifier must reject an enum with no variants (V304),
duplicate variant names (V215), invalid variant indices (V517), and invalid
payload extraction types (V516). The interpreter must check the active tag
before extracting a payload and must trap before returning a value. Backends
must use the specified tag and payload layout and must not apply their own
niche optimization. A future wire version can add a checked niche descriptor
with its own feature flag and validation rule.

**Rejected Alternatives:**

1. **Adopt Lyren's checked niche layout in v1.** Rejected because niche reuse
   requires a checked invariant that the enum value satisfies at every
   construction, mutation, and foreign entry. Coda v1 has no representation
   proof for this, and a target-specific codec would make layout depend on
   target metadata rather than on the module alone.
2. **Use an untagged union with a separate discriminant value.** Rejected
   because the discriminant and payload could become inconsistent, and the
   verifier would have to track a relation between two independent SSA values.
   A tagged enum makes the active variant part of one value.
3. **Use pointer tagging for option-like enums.** Rejected because pointer
   tagging depends on target alignment and on a valid null or tagged-bit
   convention. It also makes pointer provenance and address-space rules
   harder to state uniformly.
4. **Allow recursive enum definitions and break cycles during layout.**
   Rejected because recursive aggregates are rejected in v1. Recursion through
   a pointer is already representable with `ptr<AS>`, which does not require a
   pointee type.

**Related Files:** [type-system.md](../02-ir-v1/type-system.md),
[instructions-aggregate.md](../02-ir-v1/instructions-aggregate.md),
[static-verifier.md](../04-verification/static-verifier.md),
[MASTER-LEDGER.md](../MASTER-LEDGER.md),
[24-layout.md](../../../../lyren/.x/spec/24-layout.md).

**References:** MASTER-LEDGER §3.2 and §5.6; `lyren/.x/spec/24-layout.md`
niche rules; `lyren/.x/spec/37-decisions.md` D67 on internal layout versus
fixed external representation.

## ADR-010: There is no undef, poison, or freeze; invalid operations trap or are rejected

**Status:** Accepted.

**Context:** LLVM uses `undef`, `poison`, and `freeze` to defer undefined
behavior, and flags such as `nsw`, `nuw`, and `inbounds` assert conditions that
the verifier does not prove. Cranelift uses flags such as `notrap` whose
preconditions are supplied by the producer. Coda's existing execution contract
says that every instruction runs, arithmetic is modulo 2^32, a verifier
rejection precedes execution, and no implicit poison exists. The Lyren
execution chapter states that a safe well-typed program has no undefined
execution under declared environment assumptions and that an invalid operation
never gives an optimizer arbitrary behavior.

**Decision:** Wire v1 has no `undef`, `poison`, or `freeze` values. Each
instruction is total over its declared domain or has an explicit, ordered
trap. An operation whose precondition is not proved by the verifier must be
guarded by an explicit checked operation, represented by a declared external
assumption, or rejected. An unproved raw precondition is not an optimization
permission. The verifier must reject a module that relies on an unproved
precondition, and the interpreter must trap before any mutation when a
checked operation fails. A trap is terminal and preserves earlier observable
behavior. An invalid operation never gives an optimizer arbitrary behavior.

**Rationale:** Deferred undefined behavior makes the meaning of a program
depend on what an optimizer does, which conflicts with Coda's verification
goal and with the repository's execution contract. Removing `undef` and
`poison` also removes a large class of value-level reasoning that would have
to be modeled in the translation-validation relation. Explicit traps keep
failure ordered and observable, so a pass can reason about failure as a
control effect rather than as an absence of meaning.

**Consequences:** The verifier must check operation preconditions and trap
codes (V318) and must reject unknown or inconsistent attributes (V504). The
interpreter must execute checked operations in the specified order and trap
before mutation. Passes may not delete a trapping operation merely because
its result is unused, and may not speculate a load or a trapping arithmetic
operation across a control boundary. A front end that needs an unchecked
operation must state it as an external assumption; violating that assumption
invalidates the boundary guarantee.

**Rejected Alternatives:**

1. **Adopt LLVM-style `undef`, `poison`, and `freeze` with deferred undefined
   behavior.** Rejected because it gives the optimizer arbitrary behavior for
   invalid operations, directly contradicting the execution contract and the
   goal of an independently checkable IR. It would also require modeling
   poison propagation in every pass and every validator.
2. **Use trusted producer flags such as `notrap`, `readonly`, or `can_move`
   without verification.** Rejected because a wrong flag silently enables
   transformations that the source semantics do not permit. Coda requires a
   checked guard, a certificate, or a declared assumption instead.
3. **Treat invalid operations as ordinary C or C++ undefined behavior and
   leave them out of the verifier.** Rejected because a verifier rejection has
   no execution trace and must precede execution, while undefined behavior
   would have no defined observation at all. The v1 contract must classify
   each invalid case as rejected or trapped.
4. **Make every operation trapping, including integer arithmetic.** Rejected
   because modulo arithmetic is already total and is the v0 contract for
   `add`, `sub`, and `mul`. Trapping is reserved for operations whose declared
   domain excludes the operand value.

**Related Files:** [memory-model.md](../03-memory-and-effects/memory-model.md),
[static-verifier.md](../04-verification/static-verifier.md),
[operational-semantics.md](../04-verification/operational-semantics.md),
[semantics.md](../semantics.md),
[30-execution.md](../../../../lyren/.x/spec/30-execution.md),
[comparison-with-other-irs.md](./comparison-with-other-irs.md).

**References:** MASTER-LEDGER §5 and §7; `coda/.x/spec/semantics.md` scalar
execution and memory/state rules; `lyren/.x/spec/30-execution.md` checked
execution; `lyren/.x/spec/22-memory.md`; `lyren/.x/spec/32-toolchain.md`
freestanding execution.

## ADR-011: Traps are explicit and occur before mutation

**Status:** Accepted.

**Context:** Wire v0 has no trap instruction; only engine limits and failed
checks exist outside the module. The v1 instruction set includes checked
arithmetic, checked memory access, checked conversion, and explicit trap
terminators. The execution contract says a failed guard traps before mutation,
and the Lyren execution chapter says a trap is terminal under the target
policy, does not unwind across an ABI, and does not promise cleanup after a
terminal fault. A verifier rejection is not a trap: it precedes execution and
has no trace.

**Decision:** Trap behavior is explicit in Wire v1. The trap codes are the
closed set T0 through T38 in MASTER-LEDGER §7, including the target-specific
board, component, and range codes. An instruction that can trap
lists its codes, and the verifier checks that every code is in the set. A trap
occurs before any mutation caused by the trapping instruction. A trap is
terminal; it does not return to the caller and does not promise cleanup after
the trap. The runtime maps each trap to observable termination with the same
code. A verifier rejection is reported before execution and has no execution
trace.

**Rationale:** Explicit trap codes make failure an observable event with a
defined order. They let a pass reason about whether a rewrite preserves
failure, and they let a test compare trap behavior across the interpreter and
a backend. A trap that occurs before mutation is the only way to preserve the
earlier observable state after a failed guard. Keeping verifier rejection
separate from traps prevents a malformed module from acquiring a trace or a
partially executed state.

**Consequences:** The verifier must check trap codes (V318) and the trap
conditions implied by each instruction. The interpreter must evaluate guards
before any state change and must stop at the first trap. Passes must preserve
trap order and trap codes; removing a trapping instruction requires proving
that the trap cannot occur or that the replacement preserves the same failure
behavior. A backend must report a trap with the same code and must not turn a
verifier rejection into a runtime trap. Debug information and cleanup
metadata are not part of the trap contract.

**Rejected Alternatives:**

1. **Rely only on implicit host or engine traps.** Rejected because host trap
   behavior differs across targets and gives no stable code. It also makes
   trap order depend on backend lowering rather than on the module.
2. **Allow a trapping instruction to mutate state before the trap.** Rejected
   because the earlier observable behavior would be lost and a rewrite could
   change whether a mutation is visible. The contract requires trap before
   mutation.
3. **Treat traps as recoverable exceptions with cleanup.** Rejected because
   the execution contract makes a trap terminal and non-catchable, even though
   v1 has exceptions and unwinding. Recovery uses `throw`/`try_exc` and a
   landing pad; it never turns a trap into a catchable event.
4. **Merge verifier errors and runtime traps into one code namespace.**
   Rejected because a verifier rejection precedes execution and has no trace,
   while a trap is an execution event. ADR-039 keeps the namespaces separate.

**Related Files:** [instructions-memory.md](../03-memory-and-effects/instructions-memory.md),
[instructions-control.md](../02-ir-v1/instructions-control.md),
[static-verifier.md](../04-verification/static-verifier.md),
[operational-semantics.md](../04-verification/operational-semantics.md),
[semantics.md](../semantics.md).

**References:** MASTER-LEDGER §7 and §10.3; `coda/.x/spec/semantics.md`
scalar execution and memory/state rules; `lyren/.x/spec/30-execution.md`
failure and trap policy; `lyren/.x/spec/36-freestanding.md` trap policy.

## ADR-012: Memory and effects use an explicit linear state token

**Status:** Accepted.

**Context:** The next internal representation must order memory effects. The
existing Coda execution contract describes state as frames, live allocation
generations with initialized byte ranges and access authority, thread events,
and an external trace. A memory instruction carries an address space, width,
alignment, access kind, required permission, and a checked incoming state
token. Each step consumes one state and supplies its successor. Alternative
edges transfer the same state exclusively. Splitting for concurrent access
requires certified disjointness or a shared synchronization protocol, and
joining cannot mint permissions. Lyren's decisions D36 and D38 require state
to be tracked across transitions and mutable arguments to relate pre-state and
post-state.

**Decision:** Wire v1 represents memory and effect order with a linear `state`
value. A function with any state effect has exactly one `state` parameter,
which is first, and exactly one `state` result, which is last. A function with
no state effect has no `state` parameter or result. A memory operation consumes
one state operand and produces one state result, except the documented
split/merge instructions. A `state` value is used exactly once on every
continuing path, may not be stored in memory or placed in an aggregate or
global, and may not be duplicated or dropped. A terminator that consumes state
does so explicitly, and a branch passes the state to every successor edge
exclusively.

**Rationale:** An explicit token makes the order of memory effects a dataflow
property that the verifier can check locally. Without it, a pass would need
alias analysis and call-effect inference to decide whether a load can move
across a call or a store. The token also carries the authority to access
memory, so a split or merge cannot silently invent permission. The repository
already requires the token, branch transfer, and join intersection in its
graph and memory extension.

**Consequences:** The verifier must check state operand presence (V600, V601),
state type (V602), linearity (V603), double use (V604), missing state on a
path (V605), and invalid split/merge (V606). The interpreter must carry one
state through each step. The pass pipeline must preserve state order and
permissions. Function signatures, calls, and imports must declare state
effects consistently, and a function's declared effects must cover every
instruction and call in its body. The `state` type cannot appear in memory,
aggregates, or globals (V310, V629).

**Rejected Alternatives:**

1. **Rely on implicit memory effects and alias analysis, as LLVM does.**
   Rejected because the optimizer would have to trust effect attributes and
   alias facts that the verifier does not prove. A wrong attribute would
   enable a miscompile with no local verifier check.
2. **Represent effects only as an effect row on the function signature.**
   Rejected because a function-level row does not order two operations inside
   one function or identify which value carries the authority. The row is
   still required for call contracts, but it is not a substitute for the
   linear token.
3. **Use a single mutable global memory token.** Rejected because a global
   mutable token would not be SSA, would make concurrent paths race on the
   token, and would not distinguish permissions between branches. A linear SSA
   value gives each path its own authority.
4. **Model ownership and borrowing directly in Wire.** Rejected because
   ownership and borrow checking are frontend concerns; Coda enforces the
   runtime state, permissions, and origins that remain after erasure. This is
   fixed by ADR-035.

**Related Files:** [state-tokens-and-linearity.md](../03-memory-and-effects/state-tokens-and-linearity.md),
[memory-model.md](../03-memory-and-effects/memory-model.md),
[effects-and-concurrency.md](../03-memory-and-effects/effects-and-concurrency.md),
[instructions-memory.md](../03-memory-and-effects/instructions-memory.md),
[semantics.md](../semantics.md),
[MASTER-LEDGER.md](../MASTER-LEDGER.md).

**References:** MASTER-LEDGER §3.5, §4, §5.7; `coda/.x/spec/semantics.md`
memory/state requirements; `lyren/.x/spec/37-decisions.md` D36 and D38;
`lyren/.x/spec/22-memory.md`.

## ADR-013: Disjointness uses a linear certificate token

**Status:** Accepted.

**Context:** Concurrent access may split a state token only when the accesses
are disjoint or when a shared synchronization protocol is declared. The v1
instruction set includes `cert_disjoint`, which takes two pointer-and-length
pairs and produces a `cert`, and `state_split`, which consumes a state and a
certificate and produces two state tokens. A `cert` is a linear type and may
be consumed only by `state_split`. The verifier checks that the certificate is
malformed or does not prove disjointness. A synchronization alternative,
`state_split_sync`, uses a declared sync symbol instead of a certificate.

**Decision:** A split that relies on disjointness uses the linear `cert` token
produced by `cert_disjoint`. The certificate names the two ranges and their
lengths, and the verifier checks that the ranges are disjoint. `state_split`
consumes the certificate and the state and produces two state results. A
`cert` value is used exactly once, may not be stored in memory or placed in an
aggregate or global, and may not be used by any instruction other than
`state_split`. A module that cannot produce a valid certificate must use
`state_split_sync` with a declared sync protocol or must not split.

**Rationale:** A certificate makes the reason for the split part of the
module, not an implicit assumption in a pass. Because the certificate is
linear, the verifier can ensure it is used once and cannot be forged by
duplication. Keeping the certificate separate from the state token lets the
verifier check the disjointness proof without changing the permission
semantics of the state itself.

**Consequences:** The verifier must check certificate construction and use
(V622), linearity of `cert`, and the operands of `state_split` (V606). The
verifier rejects a malformed or invalid certificate with V622 or V606. The
interpreter does not validate or trap on the certificate; it only checks that
the certificate is consumed by `state_split`. The certificate is a static
proof and is erased. A pass may not
create a certificate without the corresponding disjointness proof, and may not
replace a certificate with a pointer inequality test. Backends must preserve
the split and the disjointness obligation.

**Rejected Alternatives:**

1. **Trust producer-supplied alias regions, as Cranelift does.** Rejected
   because the non-interference of an alias region is an unchecked producer
   assumption. A wrong region tag would permit a load or store to move across
   a conflicting access.
2. **Check disjointness only at run time and trap on overlap.** Rejected
   because the contract requires potential races in safe code to be rejected
   before execution, and because a runtime check would not prevent an
   optimizer from assuming non-interference before the check.
3. **Use pointer inequality alone as the disjointness proof.** Rejected
   because two different pointers can refer to overlapping ranges, and a
   pointer comparison does not establish that the byte intervals are disjoint.
4. **Use only the synchronization protocol and remove the certificate.**
   Rejected because some splits are justified by storage disjointness rather
   than by a lock or another named protocol. Both mechanisms are needed.

**Related Files:** [state-tokens-and-linearity.md](../03-memory-and-effects/state-tokens-and-linearity.md),
[instructions-memory.md](../03-memory-and-effects/instructions-memory.md),
[static-verifier.md](../04-verification/static-verifier.md),
[memory-model.md](../03-memory-and-effects/memory-model.md),
[23-provenance.md](../../../../lyren/.x/spec/23-provenance.md).

**References:** MASTER-LEDGER §3.5 and §5.7; `coda/.x/spec/semantics.md`
memory/state requirements; `lyren/.x/spec/23-provenance.md` disjoint ranges;
`lyren/.x/spec/22-memory.md` data-race rules.

## ADR-014: Branch edges transfer state exclusively

**Status:** Accepted.

**Context:** A conditional branch has two successor edges, and a switch has a
default edge and one edge per case. A state token must reach the successor
that actually executes. The graph extension requires that all edge operands
are evaluated simultaneously before any successor parameter is assigned and
that only the selected edge runs. It also states that alternative edges
transfer the same state exclusively. A naive SSA rule would see two uses of
one linear value and reject a well-formed branch.

**Decision:** A branch, switch, or jump may pass a state token to every
successor edge. The verifier treats those edge uses as mutually exclusive uses
of one linear value. The state is not duplicated at run time; only the
selected edge executes and receives it. Edge operands are evaluated
simultaneously before any successor parameter is assigned, including on loop
back edges. A terminator that consumes state without a successor, such as
`return`, `trap`, `unreachable`, or `diverge`, consumes it explicitly. A block
that does not carry state through a terminator must not silently drop it.

**Rationale:** Exclusive edge transfer matches the runtime behavior of a
branch and keeps the linearity rule sound. Without the exclusive-use rule, a
valid branch would violate linearity; with naive duplication, the interpreter
would create two tokens and break the invariant. The simultaneous snapshot
also prevents a back edge from observing a partially updated parameter set.

**Consequences:** The verifier must distinguish mutually exclusive edge uses
from real double use (V604) and must reject a path that reaches a terminator
without consuming state (V605). The interpreter must snapshot all edge
arguments before assigning successor parameters. The pass pipeline must
preserve edge arguments, especially when fusing blocks or reordering moves.
The verifier must check branch condition type (V415), switch type and cases
(V416, V417, V418), and edge arity and types (V412, V413).

**Rejected Alternatives:**

1. **Duplicate the state token on each edge and merge it later.** Rejected
   because duplication breaks linearity and would allow two successor paths to
   both hold authority over the same state. The runtime does not create two
   states for one branch.
2. **Use a shared mutable state that both edges can access.** Rejected because
   it would make control flow and memory authority interact through a mutable
   location, making the verifier's state tracking path-insensitive and
   reintroducing aliasing.
3. **Forbid state from crossing a branch and require a split before every
   conditional.** Rejected because an ordinary conditional does not create
   concurrent access; requiring a certificate or sync protocol for every
   branch would make simple control flow unusable and would demand proofs that
   do not exist.
4. **Drop the state at the join and recreate it.** Rejected because a join
   cannot mint permissions, and recreating state would lose the authority and
   ordering that the token carries. This is fixed by ADR-015.

**Related Files:** [state-tokens-and-linearity.md](../03-memory-and-effects/state-tokens-and-linearity.md),
[cfg-and-ssa.md](../02-ir-v1/cfg-and-ssa.md),
[instructions-control.md](../02-ir-v1/instructions-control.md),
[semantics.md](../semantics.md),
[MASTER-LEDGER.md](../MASTER-LEDGER.md).

**References:** MASTER-LEDGER §6; `coda/.x/spec/semantics.md` graph extension
and edge snapshot rule; `coda/.x/spec/semantics.md` pass obligation on block
fusion.

## ADR-015: Control-flow joins intersect authority; state merges union matching splits

**Status:** Accepted.

**Context:** Wire v1 has two operations that combine state, and they must not
be confused. A control-flow join is a branch, switch, or block-parameter join:
the state arrives along alternative edges, and only one edge executes. A
concurrent merge is `state_merge`: it consumes the two states produced by a
matching `state_split` or `state_split_sync` and produces one state. The
memory model defines authority as a set of range-granular grants
`(origin, [lo, hi), atom)`. The existing execution contract says that a join
cannot mint permissions. `state_split` partitions the non-read grants by the
certified ranges, so an intersection at the merge would lose the write
authority that the split created.

**Decision:** A control-flow join intersects the authority grant sets of the
incoming edges. `state_merge` unions the authority grant sets of its two
inputs. For a matching certificate split, the `write`, `atomic`, `volatile`,
and `mmio` grants are disjoint by construction; for a matching sync split, the
two inputs carry identical grants, which merge idempotently. Overlapping
grants that are not the same grant are rejected with V606 and trap with T15
if reached at run time. Neither operation can mint authority: every grant in
the result must come from an input. `state_merge` has the `sync` effect and
traps with T15 on a merge or protocol violation. The verifier checks the
operands, the matching split or sync, the grant relation (V606), and the
declared effects. A path that reaches a join with a state that is not linear,
or with an incompatible grant set, is rejected or trapped according to the
verifier rule and the runtime contract.

**Rationale:** A control-flow join must be sound for every incoming path, so
intersection is the only rule that cannot give a path authority it never
held. A concurrent merge has a different justification: the two states are
the two sides of one split, and the split already partitioned the authority.
Union restores the original grant set; intersection would delete the
partitioned write authority and make the split useless. Keeping the two rules
separate lets the state token remain a genuine capability while the
certificate or sync protocol justifies concurrent access.

**Consequences:** The verifier must model grant sets and reject a merge or
join that would add authority. The interpreter must intersect at a
control-flow join, union at a matching merge, and trap with T15 on a malformed
merge. A pass may not move an access across a merge or assume that a grant
survives a join unless both inputs carry it. The state token after a join or
merge remains linear and must be consumed exactly once on every continuing
path.

**Rejected Alternatives:**

1. **Take the union of grants at a control-flow join.** Rejected because a
   path that never held a write permission would gain it, violating the memory
   authority contract and allowing a write the source program cannot perform.
2. **Take the intersection of grants at `state_merge`.** Rejected because a
   certificate split partitions the write, atomic, volatile, and mmio grants;
   the intersection of disjoint parts is empty, so the merge would lose the
   authority that the split created.
3. **Assume the two inputs are disjoint and preserve both permissions.**
   Rejected because disjointness is a separate fact that requires a
   certificate or a sync protocol. A merge without that fact must not invent
   authority.
4. **Keep the two states separate after the join or merge.** Rejected because
   the program would then have two linear tokens where the source has one
   memory authority, and every subsequent operation would have to choose a
   token.
5. **Check permissions only at run time.** Rejected because a verifier that
   cannot prove the permission relation would accept a module whose optimizer
   could not reason about state. The contract requires static rejection where
   the verifier can decide the rule.

**Related Files:** [state-tokens-and-linearity.md](../03-memory-and-effects/state-tokens-and-linearity.md),
[effects-and-concurrency.md](../03-memory-and-effects/effects-and-concurrency.md),
[static-verifier.md](../04-verification/static-verifier.md),
[memory-model.md](../03-memory-and-effects/memory-model.md),
[operational-semantics.md](../04-verification/operational-semantics.md),
[semantics.md](../semantics.md).

**References:** MASTER-LEDGER §3.5, §5.7, and §5.7.3; `coda/.x/spec/semantics.md`
memory/state requirements; `lyren/.x/spec/41-semantics.md` exit and join
rules; `lyren/.x/spec/21-resources.md` permission accounting; review-effects
H-1, H-2, and M-9.

## ADR-016: Concurrent split/merge requires a certificate or a declared sync protocol

**Status:** Accepted.

**Context:** A state token can be split for concurrent access only when the
two accesses are disjoint or when a shared synchronization protocol makes
them safe. The existing contract says splitting requires certified
disjointness or a shared synchronization protocol. The v1 instruction set
provides `state_split` with a certificate and `state_split_sync` with a sync
symbol. A sync declaration names a kind, an ordering, and a scope. The
verifier checks the declaration's syntax, kind, ordering, and scope, records
it in the module contract, and does not prove that the named protocol's
implementation is correct.

**Decision:** A split for concurrent access must use one of two mechanisms.
`state_split` consumes a state and a `cert` produced by `cert_disjoint` and
produces two states. `state_split_sync` consumes a state and a sync symbol and
produces two states under the declared synchronization protocol. A sync
declaration is an external synchronization assumption with a closed kind
(`mutex`, `rwlock`, `semaphore`, `atomic`, `external`), a closed ordering
(the memory orderings), and a closed scope (`thread`, `process`, `device`).
The verifier records the assumption in the module contract and in the
translation-validation record. A split without either mechanism is rejected.

**Rationale:** A split is the point where one linear authority becomes two.
The verifier must know why that is safe. A certificate supplies a
storage-disjointness proof; a sync declaration supplies a named external
protocol whose assumption is visible to callers and validators. Recording the
assumption rather than silently trusting it lets a downstream consumer decide
whether the protocol is acceptable for its target.

**Consequences:** The verifier must check sync declarations (V216), duplicate
sync names (V217), invalid sync protocols (V623), and split/merge operands
(V606). The module contract must contain every sync assumption. A pass that
duplicates or removes a split must preserve the certificate or sync
assumption. The interpreter traps with T15 only for a violation of a
synchronization protocol it models; a run that depends on an unmodeled
protocol is `Inconclusive(unsupported_model)`. It must not execute both split
branches as if they shared one token. Tests
must include a split with a valid certificate, a split with a declared sync
symbol, and a rejected split with neither.

**Rejected Alternatives:**

1. **Allow an implicit split with no proof.** Rejected because it would let
   two paths hold overlapping authority, which is exactly the data-race and
   stale-access condition the memory contract must prevent. Safe code must
   not rely on a race that is only discovered at run time.
2. **Require a full proof of the synchronization protocol implementation.**
   Rejected because the protocol may be an external mutex, semaphore, or
   platform facility whose implementation is outside the module. The v1
   contract checks the declaration and records the assumption; it does not
   claim to prove the implementation.
3. **Use only runtime race detection and trap when a conflict occurs.**
   Rejected because runtime detection does not prevent an optimizer from
   moving an access before the check, and the repository requires potential
   races in safe code to be rejected rather than executed and trapped.
4. **Treat a sync symbol as a certificate without declaring its kind,
   ordering, and scope.** Rejected because an opaque symbol would hide the
   assumption from the module contract and from translation validation. The
   closed kind, ordering, and scope sets make the assumption inspectable.

**Related Files:** [effects-and-concurrency.md](../03-memory-and-effects/effects-and-concurrency.md),
[state-tokens-and-linearity.md](../03-memory-and-effects/state-tokens-and-linearity.md),
[instructions-memory.md](../03-memory-and-effects/instructions-memory.md),
[static-verifier.md](../04-verification/static-verifier.md),
[22-memory.md](../../../../lyren/.x/spec/22-memory.md),
[MASTER-LEDGER.md](../MASTER-LEDGER.md).

**References:** MASTER-LEDGER §5.7, §8.2, §9.3; `coda/.x/spec/semantics.md`
memory/state requirements; `lyren/.x/spec/22-memory.md` data races and
synchronization; `lyren/.x/spec/37-decisions.md` D35.

## ADR-017: Atomics and memory orderings are explicit

**Status:** Accepted.

**Context:** Wire v0 has no memory operations. The v1 memory model includes
atomic loads, stores, read-modify-write operations, compare-and-swap, and
fences, with a closed set of memory orderings. The target set includes native
platforms and wasm32, and the module contract has a memory profile with an
`allow_atomics` flag. Lyren's memory chapter uses access-based atomic
semantics, explicit orderings, and a named memory profile for interthread
visibility.

**Decision:** Atomic operations and memory orderings are explicit in Wire v1.
The orderings are `relaxed`, `acquire`, `release`, `acq_rel`, and `seq_cst`.
Each atomic instruction permits only the orderings listed in MASTER-LEDGER
§8.2, and an invalid ordering is rejected with V619. `atomic_load`,
`atomic_store`, `atomic_rmw`, and `cmpxchg` declare their type, alignment, and
ordering. The atomic type set is `i8`, `i16`, `i32`, `i64`, `i128`, and
`ptr<AS>` where the operation permits it. The read-modify-write operations are
`add`, `sub`, `and`, `or`, `xor`, `xchg`, `min`, `max`, `umin`, and `umax`.
Atomic availability is governed by the target descriptor and the module memory
profile. A module whose memory profile disallows atomics is rejected when it
uses one.

**Rationale:** Explicit orderings let the verifier check legality locally and
let translation validation compare the source and target ordering. An implicit
default ordering would make the same module mean different things on different
targets and would hide the ordering from a pass. A closed ordering set and a
closed operation set also prevent target-specific atomic intrinsics from
entering the core.

**Consequences:** The verifier must reject invalid orderings (V619), invalid
atomic types (V620), and invalid atomic operations (V621), and must enforce
the memory profile flags (V625). The interpreter must model the
ordering and the atomic event. Backends must lower the ordering to the target
primitive or reject the operation when the target cannot support it. A pass
must not reorder an atomic operation across a conflicting access, and must not
drop a synchronization effect because the atomic result is unused.

**Rejected Alternatives:**

1. **Make `seq_cst` the implicit default for every atomic operation.**
   Rejected because it removes the ability to express relaxed and
   acquire/release operations and forces a stronger target lowering than the
   source requires. It would also make ordering changes invisible in the
   module text.
2. **Pass the ordering as a run-time value or a string attribute.**
   Rejected because a run-time ordering would make legality depend on a value
   the verifier cannot check, and a string attribute would reintroduce
   unknown or misspelled orderings. The closed set must be checked statically.
3. **Expose only a single `atomic` instruction with flags.** Rejected because
   loads, stores, read-modify-write, compare-and-swap, and fences have
   different allowed orderings, results, and failure behavior. Separate
   mnemonics make those differences visible to the verifier and the backend.
4. **Leave atomics out of v1 and lower them in the front end.** Rejected
   because the next internal representation must represent memory effects and
   concurrency explicitly. Lowering atomics to ordinary loads and stores would
   lose ordering and data-race obligations.

**Related Files:** [effects-and-concurrency.md](../03-memory-and-effects/effects-and-concurrency.md),
[instructions-memory.md](../03-memory-and-effects/instructions-memory.md),
[memory-model.md](../03-memory-and-effects/memory-model.md),
[static-verifier.md](../04-verification/static-verifier.md),
[22-memory.md](../../../../lyren/.x/spec/22-memory.md),
[MASTER-LEDGER.md](../MASTER-LEDGER.md).

**References:** MASTER-LEDGER §5.7, §8.2, §9.2; `coda/.x/spec/semantics.md`
memory/state requirements; `lyren/.x/spec/22-memory.md` atomic order and
fence rules.

## ADR-018: Volatile and MMIO behavior is explicit

**Status:** Accepted.

**Context:** A volatile or memory-mapped device access has observable behavior
that ordinary memory does not. The target descriptor declares address spaces,
including a device space, and the memory profile has `allow_volatile` and
`allow_mmio` flags. The v1 instruction set lets `load` and `store` carry an
optional `volatile` or `mmio` attribute and defines trap code T16. The
freestanding profile can require device access without a host runtime.

**Decision:** A volatile or MMIO access is explicit on the instruction. A load
or store that uses the attribute carries the corresponding effect in addition
to its read or write effect. An instruction whose non-volatile, non-MMIO effect is not allowed by the module memory or target profile is rejected with V625. The target descriptor
must declare the address space and permit the operation. An invalid volatile
or MMIO attribute is rejected with V618. A device access must not be lowered to
ordinary RAM access, and a volatile access must not be removed even when its
result is unused.

**Rationale:** Volatile and device accesses are observable events. If they
were implicit in an address space or a target, the verifier could not tell
whether a pass may remove or reorder them. Making the attribute explicit lets
the pass obligation preserve device events and lets the memory profile reject
an operation that the module contract does not allow.

**Consequences:** The verifier must check the attribute, the address space,
the memory profile flags, and the trap code. The interpreter must perform the
access as an observable event and must not cache or merge it. A pass must
preserve volatile and device events, including their order relative to other
observable events. A backend must use the target's device or volatile
primitive and must reject an operation it cannot implement. Tests must include
a volatile load with an unused result and an MMIO access in a profile that
disallows it.

**Rejected Alternatives:**

1. **Infer volatility from the address space or the target.** Rejected because
   the verifier and the pass pipeline would need target-specific knowledge to
   decide which accesses are observable. An explicit attribute keeps the
   obligation in the module.
2. **Treat a volatile access as an ordinary load or store with no effect.**
   Rejected because the access could be removed or reordered, and its
   observable event would disappear. The execution contract requires the
   event to be preserved even when the result is unused.
3. **Lower an MMIO access to an ordinary RAM access and rely on the target
   memory map.** Rejected because the device contract includes ordering,
   width, and permission rules that ordinary RAM does not have. The
   freestanding board rules require device mappings to remain distinct from
   RAM.
4. **Allow volatile or MMIO without a memory profile declaration.** Rejected
   because a profile is the module's statement of which effects are permitted.
   An access that the profile does not allow must be rejected rather than
   silently accepted.

**Related Files:** [effects-and-concurrency.md](../03-memory-and-effects/effects-and-concurrency.md),
[instructions-memory.md](../03-memory-and-effects/instructions-memory.md),
[target-descriptor.md](../05-targets-and-abi/target-descriptor.md),
[static-verifier.md](../04-verification/static-verifier.md),
[36-freestanding.md](../../../../lyren/.x/spec/36-freestanding.md).

**References:** MASTER-LEDGER §5.7, §9.1, §9.2; `coda/.x/spec/semantics.md`
memory/state requirements; `lyren/.x/spec/36-freestanding.md` MMIO and board
rules.

## ADR-019: External trace events are explicit

**Status:** Accepted.

**Context:** A trace event is an external observation. The v1 instruction set
includes `trace` with an event id literal and a state operand, and the effect
set includes `trace`. The memory profile controls atomics, MMIO, and volatile
access, while trace is a separate external effect. The verifier has error
code V626 for a malformed trace event or external effect.

**Decision:** An external trace event is an explicit `trace` instruction. It
consumes one state token and produces one state token, has the `trace` effect,
and uses an event id literal. The verifier checks the event id and the effect
declaration. A function that contains a trace instruction must declare the
`trace` effect. A trace event is not debug information and is not removed by a
pass that strips debug sections. A module may use trace only when its target
and memory profile contract permit the external effect.

**Rationale:** A trace event is observable outside the program. If it were
implicit or attached only as metadata, an optimizer could remove it or move it
across another event. Making it an instruction with an effect lets the pass
obligation treat it like other observable events and lets the verifier check
that the function declares it.

**Consequences:** The verifier must check the trace event (V626) and the
declared effect coverage (V624) and profile effect allowance (V625). The interpreter must emit the event in program
order and must not emit it before the state operand is available. A pass must
preserve trace events and their order relative to memory, volatile, and
device events. A backend must lower the event to the target's trace facility
or reject it when the target has none. Trace event ids are part of the module
contract and must be stable across recompilation.

**Rejected Alternatives:**

1. **Treat trace events as debug metadata that can be stripped.** Rejected
   because a trace event is an external observation, not a source location.
   Stripping it would change the observable behavior of the program.
2. **Emit trace events implicitly from host logging or a runtime hook.**
   Rejected because an implicit event would not appear in the module contract
   and could not be checked by the verifier or preserved by a pass.
3. **Use a free-form string as the event id.** Rejected because a string
   would need a closed interpretation and a length limit, and it would make
   event identity depend on text. The v1 contract uses an event id literal.
4. **Fold trace into the `external` effect without a distinct instruction.**
   Rejected because `external` covers calls and external boundaries, while a
   trace event has its own ordered event semantics and its own verifier code.
   A distinct instruction keeps the event visible.

**Related Files:** [effects-and-concurrency.md](../03-memory-and-effects/effects-and-concurrency.md),
[instructions-memory.md](../03-memory-and-effects/instructions-memory.md),
[static-verifier.md](../04-verification/static-verifier.md),
[MASTER-LEDGER.md](../MASTER-LEDGER.md).

**References:** MASTER-LEDGER §4, §5.7, §10.6; `coda/.x/spec/semantics.md`
external trace and observable events; `lyren/.x/spec/30-execution.md`
observation categories.

## ADR-020: Pointer provenance and allocation origins are verifier state

**Status:** Accepted.

**Context:** The v1 memory model creates a fresh allocation origin on every
allocation, even when the address is reused. A load checks liveness, bounds by
subtraction, alignment, permission, initialization, and decoding before
yielding a value. A store checks writable authority and encodability before
updating exactly its footprint. A free consumes the matching owner. The Lyren
provenance chapter treats an address as a numeric position and a pointer as
carrying a relation to a live allocation or mapping, a permitted range, and
permissions inherited from the origin. It also says provenance is semantic and
does not require a global lookup table, an extra pointer word, or a runtime
tag by default.

**Decision:** Pointer provenance and allocation origins are verifier state in
Wire v1. An `alloc` creates a fresh origin and returns a pointer and a new
state. A pointer value carries an address space, an origin, a permitted range,
and permissions derived from that origin. `free` consumes the matching owner
and invalidates the origin. Reusing an address does not revive an old origin.
A load or store must use a pointer whose origin is live and whose range and
permission cover the access. The verifier tracks origin liveness, bounds,
alignment, initialization, and permissions. The representation does not
require a global lookup table, an extra pointer word, or a runtime tag as part
of the v1 contract.

**Rationale:** Raw numeric addresses cannot distinguish a live allocation from
a stale pointer to a reused address. Tracking the origin makes use-after-free,
out-of-bounds access, and stale-generation access verifiable. Keeping the
tracking as semantic state rather than as a mandatory runtime tag preserves
the ability to lower pointers to thin machine pointers on targets where the
verifier can prove the properties.

**Consequences:** The verifier must check origins (V613), bounds (V611),
alignment (V608, V612), permissions (V612), initialization (V610), and free
legality (V614, V615). The interpreter must create a fresh origin at each
allocation and invalidate it at free. A pass must preserve origin identity
through inlining, integer round trips, and separate compilation. A backend
must not merge two allocations with different origins solely because their
addresses coincide. Debug information and runtime tags are not required to
carry provenance unless a target profile explicitly chooses a representation.

**Rejected Alternatives:**

1. **Use raw addresses and check only bounds at run time.** Rejected because
   bounds alone cannot detect a stale pointer to a reused allocation, and the
   contract requires a fresh origin even at a reused address. A raw address
   also loses the permission attached to the origin.
2. **Require an extra pointer word or a global side table for every pointer.**
   Rejected because the v1 contract is a semantic model, not a mandatory
   representation. Forcing a fat pointer would change layouts, ABIs, and
   memory use for targets that can prove provenance statically.
3. **Use a runtime tag that is part of the pointer value.** Rejected because
   it would constrain ABI and layout and would force every pointer to carry
   metadata that a target with static provenance does not need. A target
   profile may choose such a representation, but it is not required by v1.
4. **Allow an integer cast to choose an arbitrary origin.** Rejected because
   an integer alone cannot select an origin. `inttoptr` produces a pointer
   whose origin must be established by a checked conversion or an explicit
   assumption; a bare integer does not grant access authority.

**Related Files:** [memory-model.md](../03-memory-and-effects/memory-model.md),
[static-verifier.md](../04-verification/static-verifier.md),
[instructions-memory.md](../03-memory-and-effects/instructions-memory.md),
[23-provenance.md](../../../../lyren/.x/spec/23-provenance.md),
[30-execution.md](../../../../lyren/.x/spec/30-execution.md),
[semantics.md](../semantics.md).

**References:** MASTER-LEDGER §3.1, §5.7, §10.6; `coda/.x/spec/semantics.md`
allocation origin and memory checks; `lyren/.x/spec/23-provenance.md`
provenance and address reuse; `lyren/.x/spec/30-execution.md` shadow state.

## ADR-021: Pointers are opaque and carry an address space

**Status:** Accepted.

**Context:** Wire v1 has `ptr<AS>` types, where `AS` is an unsigned integer in
0..255 and address space 0 is generic. The standard address spaces include
generic, stack, heap, global, function, constant, thread-local, and device;
targets may declare more. Every address space used by a module must be
declared by its target descriptor. Pointer constants are `null` of a declared
pointer type; non-null pointer constants are not allowed. The v1 pointer
instructions include `ptrtoint`, `inttoptr`, `addrspacecast`, `ptr_add`,
`ptr_sub`, `ptr_diff`, and pointer comparison. A pointer ordering comparison
is rejected with V507.

**Decision:** Pointers are opaque values of type `ptr<AS>`. The type names an
address space, not a pointee type. A module may use only address spaces
declared by its target descriptor. A pointer has the target's pointer width
and alignment for its address space. Pointer comparison permits only `eq` and
`ne`; ordering comparison is rejected. `addrspacecast` requires both address
spaces to be declared and the target to permit the cast, and can trap with
T8. `ptr_add` and `ptr_sub` use a signed `i64` byte offset and can trap with
T2 or T4. `ptr_diff` requires both pointers to have the same live origin and
can trap with T8. A pointer constant is `null`; a non-null address comes from
`addr_of` or a run-time computation.

**Rationale:** Opaque pointers avoid the recursive type definitions and
layout dependencies that typed pointers create, and they match the erased
nature of the IR. Carrying the address space is necessary because the same
address value can have different permission, width, and legal-operation rules
in different spaces. Restricting pointer comparison to equality prevents a
program from depending on an ordering that has no meaning across allocations
or address spaces.

**Consequences:** The verifier must check pointer types (V307), address spaces
(V306), pointer conversions (V617), pointer comparison predicates (V507), and
address-space casts (V707). The interpreter must check origin, bounds,
alignment, permission, and the cast rule before yielding a pointer. A pass
must preserve address-space distinctions. A backend must lower each address
space according to the target descriptor and must reject an unsupported
mapping. Function references use a function address space where the target
provides one.

**Rejected Alternatives:**

1. **Use typed pointers with a pointee type, as historical LLVM did.**
   Rejected because a pointee type makes pointer types recursive, complicates
   equality and layout, and forces a type on a value that may point to
   differently typed storage through a cast. Opaque pointers keep provenance
   and range checks separate from the pointee type.
2. **Use a single flat address space.** Rejected because the target profiles
   distinguish RAM, read-only storage, code, and device mappings, and Lyren's
   decisions D68 require address-space distinctions to survive pointer
   operations. A flat space would lose those distinctions.
3. **Allow pointer arithmetic on integers and derive pointers from arbitrary
   integer values.** Rejected because an integer alone cannot choose an
   origin. The explicit `ptr_add`, `ptr_sub`, and `inttoptr` rules keep the
   origin and bounds obligations visible.
4. **Allow all integer comparison predicates on pointers.** Rejected because
   an ordering between two unrelated pointers has no defined meaning. Only
   equality is defined for pointers.

**Related Files:** [instructions-pointer.md](../02-ir-v1/instructions-pointer.md),
[type-system.md](../02-ir-v1/type-system.md),
[target-descriptor.md](../05-targets-and-abi/target-descriptor.md),
[static-verifier.md](../04-verification/static-verifier.md),
[23-provenance.md](../../../../lyren/.x/spec/23-provenance.md).

**References:** MASTER-LEDGER §3.1, §3.2, §5.5; `lyren/.x/spec/23-provenance.md`
pointer derivation; `lyren/.x/spec/37-decisions.md` D68.

## ADR-022: Freestanding target profiles do not require libc, CRT, or a runtime

**Status:** Accepted.

**Context:** The Lyren distribution contract says default standalone native
programs and the compiler core require no external runtime dependencies. They
link statically with no language runtime, dynamic loader, libc (including
static libc), or CRT startup objects. The toolchain also keeps the MLIR seed
and self-hosting bootstrap freestanding. The v1 target set includes
`x86_64-unknown-none` and `aarch64-unknown-none` as freestanding targets, and
the target descriptor has a `freestanding` boolean. The freestanding chapter
defines capability levels such as `no_std`, `no_heap`, and `no_alloc`.

**Decision:** A target descriptor declares whether the target is freestanding.
A freestanding target requires no libc, CRT, runtime, or host operating-system
assumption. A module for a freestanding target may use only declared imports
and target operations. It must not rely on an implicit allocator, startup
initialization, thread runtime, or host service. The module's memory profile
and target features must be consistent with the freestanding contract. A
module that violates the freestanding target contract is rejected with V710.
Explicit application FFI and explicit Wasm imports are opt-in and are declared
by the module.

**Rationale:** A standalone IR that requires libc or a runtime cannot target
the repository's freestanding profiles and cannot support the board and
no-alloc configurations. Making the property a target descriptor field lets
the verifier reject a module that assumes a host service instead of leaving
the failure to a linker or a runtime. The freestanding contract also keeps
the compiler's own bootstrap path independent of host libraries.

**Consequences:** The verifier must check the freestanding contract (V710),
target operations (V706), target features (V711), and unsupported object
formats (V714). A backend must not link a hidden CRT, libc, or allocator for a
freestanding target. A module that needs a service must declare an import or
an explicit external assumption. The target descriptor is part of the module
identity and every cache key. Tests must include a freestanding module that
passes and one that requests a host service and is rejected.

**Rejected Alternatives:**

1. **Require libc or a language runtime for every native target.** Rejected
   because it contradicts the distribution contract and prevents the
   freestanding targets from being supported. It would also make the compiler
   core depend on the host environment it is meant to avoid.
2. **Assume a runtime or operating system for all targets.** Rejected because
   a target such as `x86_64-unknown-none` has no host OS contract. An implicit
   assumption would make the module's behavior depend on an environment that
   the target descriptor does not declare.
3. **Add freestanding support only in the backend and leave it out of the
   module contract.** Rejected because the verifier must reject a module that
   uses an undeclared host service before optimization. A backend-only check
   would come too late and would be target-specific.
4. **Provide a hidden allocator or startup shim for freestanding targets.**
   Rejected because the contract forbids hidden initialization and implicit
   allocation. A module that needs an allocator must use an explicit allocation
   kind and a declared provider.

**Related Files:** [target-descriptor.md](../05-targets-and-abi/target-descriptor.md),
[backend-elf64.md](../05-targets-and-abi/backend-elf64.md),
[backend-wasm.md](../05-targets-and-abi/backend-wasm.md),
[static-verifier.md](../04-verification/static-verifier.md),
[32-toolchain.md](../../../../lyren/.x/spec/32-toolchain.md),
[36-freestanding.md](../../../../lyren/.x/spec/36-freestanding.md).

**References:** MASTER-LEDGER §9.1, §10.7, §11; `lyren/.x/spec/32-toolchain.md`
"Distribution and trust"; `lyren/.x/spec/36-freestanding.md` capability
ladder and board contract; `lyren/.x/spec/37-decisions.md` D31.

## ADR-023: Internal and external ABIs are separate

**Status:** Accepted.

**Context:** Wire v1 function types and function declarations carry a calling
convention. The closed convention set is `coda`, `c`, `sysv64`, `aapcs64`,
`win64`, `aapcs32`, and `wasm`. The `coda` convention is the internal convention and is
target-specific; it is not a stable external ABI. The `c` convention follows
the target's platform ABI, and the explicit platform conventions apply only
on matching targets. A target descriptor declares the subset it supports. The
Lyren ABI chapter requires a stable external boundary to name the target,
symbol, calling convention, layout, lifetime, ownership, mutability, release
function, and failure policy. It fixes five points for variable-length data:
address, length, owner, writeability, and release function. It also requires
an internal ABI version separate from the compiler revision, the library
version, and the wire version. It says unwinding and cancellation do not cross
an unprepared frame.

**Decision:** Internal and external calling conventions are separate in Wire
v1. The `coda` convention is used for internal calls and is defined by the
target's internal ABI. Its internal ABI version is 1. The version identifies
the physical contract of the convention and is independent of the compiler
revision, the wire version, the target descriptor version, and the library
version. Every emitted ET_REL object, ET_EXEC image, ET_DYN image, ELF32
object, raw flash image, Wasm module, component, and Mach-O or PE/COFF
object or executable records the internal ABI version and the target
descriptor digest in the canonical 42-byte `CABI` record. The record has
magic `CABI`, record format version 1, internal ABI version 1, wire major
and minor, the target descriptor digest, and a 16-bit ABI extension flag
field. The ABI extension flags and `CABX` records of ADR-068 identify the
optional contracts. The record is stored in the target's ABI record section
or custom section, including the ELF64 and ELF32 `.coda.abi` section, the
Wasm `coda.abi` custom section, the Mach-O `__TEXT,__coda_abi` section, the
PE/COFF `.codaabi` section, and the board raw flash header.

A stable external boundary uses the `c` convention or an explicit platform
convention and declares its symbol, layout, lifetime, ownership, mutability,
release operation, and failure policy. For variable-length data the binding
record fixes address, length, owner, writeability, and release function. The
default writeability is `read_only`; a slice or span is writeable only when
the record sets `writeable=true`, and an owned span is writeable and requires
a release function. A C header, manifest, or layout assertion generated from
the record must preserve those five points; a generated declaration that
disagrees with the record is V705. A function or function type may use only a
convention supported by the target descriptor. A module must not use an
explicit platform convention on a target that does not match it. A function
that crosses an external boundary must not assume unwinding or cancellation
across an unprepared frame.

**Rationale:** An internal convention can be changed when all participants
rebuild, while an external convention must remain stable for foreign peers.
Keeping them separate lets Coda optimize internal calls without freezing the
layout of every internal function, and it prevents a change to internal
argument classification from silently changing an exported ABI. The
explicit boundary record makes the foreign contract inspectable. A versioned
internal ABI lets a linker or host detect an incompatible object instead of
trusting that the compiler revision and the target descriptor match. Recording
writeability in the binding contract makes a read-only view distinguishable
from a mutable borrowed view before a foreign write occurs.

**Consequences:** The verifier must check calling conventions (V315),
unsupported conventions (V704), ABI mismatches (V705), and an internal ABI
version, wire version, or target descriptor digest mismatch or malformed ABI
version record (V718). Imports and exports must declare a complete signature
and a supported convention. A backend must implement argument classification,
return registers, stack alignment, and callee-saved state according to the
selected convention and must emit the ABI version record. An ELF64 or Mach-O
linker rejects an ABI version mismatch as a link error; a PE/COFF linker or
loader and a Coda Wasm host reject it with V718. The checked interface kind 1,
the cache key, and object and Wasm metadata include the internal ABI version.
A module must not assume that the `coda` convention is a stable external
contract. The translation-validation record must include the ABI at an
external boundary, including the binding record digest.

**Rejected Alternatives:**

1. **Use one ABI for internal and external calls.** Rejected because internal
   calls would become constrained by the platform's external ABI, preventing
   internal optimizations, or external calls would depend on an unstable
   internal layout. The Lyren ABI contract separates the two for this reason.
2. **Make the internal `coda` convention a stable external ABI.** Rejected
   because the repository says the internal convention is versioned and can
   change when all participants rebuild, while a stable external boundary must
   preserve symbol, convention, layout, and ownership. Treating the internal
   convention as stable would freeze implementation details.
3. **Hard-code System V AMD64 for every native target.** Rejected because
   aarch64 uses AAPCS64, Windows uses Win64, and wasm uses its own convention.
   A target descriptor must select the supported convention.
4. **Flatten all arguments across every boundary and remove known
   environments everywhere.** Rejected because flattening and environment
   removal are allowed only at the boundary or behind a preserving wrapper.
   Doing it unconditionally would change the observable external ABI.

**Related Files:** [abi-and-calling-convention.md](../05-targets-and-abi/abi-and-calling-convention.md),
[target-descriptor.md](../05-targets-and-abi/target-descriptor.md),
[lowering-pipeline.md](../05-targets-and-abi/lowering-pipeline.md),
[backend-elf64.md](../05-targets-and-abi/backend-elf64.md),
[sessions-and-caching.md](../06-sessions-and-ops/sessions-and-caching.md),
[static-verifier.md](../04-verification/static-verifier.md),
[32-toolchain.md](../../../../lyren/.x/spec/32-toolchain.md),
[35-abi.md](../../../../lyren/.x/spec/35-abi.md).

**References:** MASTER-LEDGER §3.3, §8.1, §9.1; `lyren/.x/spec/32-toolchain.md`
"ABI and storage formats"; `lyren/.x/spec/35-abi.md` external ABI and native
profile; issue [#75](https://github.com/ubugeeei-prod/lyren/issues/75).

## ADR-024: Effects are split into state effects and control effects

**Status:** Accepted.

**Context:** Wire v1 needs to state what a function may observe or change and
whether it can fail or not return. The master ledger defines a closed effect
set with state effects (`read`, `write`, `alloc`, `free`, `external`, `sync`,
`atomic`, `volatile`, `mmio`, `trace`) and control effects (`trap`,
`diverge`). It defines `state-pure` as having no state effect, `total` as
having neither `trap` nor `diverge`, and `pure` as the empty effect set. A
function's declared effect set must cover every instruction and call in its
body. A call to a state-effect function consumes a state operand; a call to a
state-pure function does not.

**Decision:** Function effects are split into state effects and control
effects. The effect tokens are the closed set in MASTER-LEDGER §4. A
function's declared effect set must be a superset of the effects of every
instruction and every call in its body. A function with one or more state
effects has exactly one `state` parameter, which is first, and one `state`
result, which is last; a function with no state effect has neither. A pure function has no effects and no state
token. A state-pure function may trap or diverge but has no state token. A
call to a function with state effects consumes one state operand and produces
one state result; a call to a state-pure function consumes no state.

**Rationale:** State effects and control effects answer different questions.
A state effect says which memory or external operations a function may
perform; a control effect says whether the function may fail or not return.
Separating them lets the verifier check the state token without forcing a
state token on a function that can only trap. It also lets a pure function
remain free of both, which is necessary for constant folding and for
deterministic evaluation.

**Consequences:** The verifier must check effect sets (V316), effect coverage (V624), profile effect allowance (V625), effect combinations (V628), and state operands (V600, V601). A function that calls an effectful function must declare the
callee's effects. A pass must preserve declared effects and may not remove a
call or instruction whose effects are observable. The interpreter must follow
the effect contract for imports and external calls. The target descriptor and
memory profile must support every declared effect.

**Rejected Alternatives:**

1. **Use a single undifferentiated effect set.** Rejected because a function
   that only traps would have to carry a state token, and a state-pure
   function's lack of a token would not be expressible. The distinction
   between state effects and control effects is required for the signature
   rule and for call contracts.
2. **Infer effects only from the body and require no declaration.** Rejected
   because a caller and a separate compilation unit need a summary before the
   body is available. A declaration that the verifier checks against the body
   gives callers a contract and gives translation validation a target.
3. **Allow arbitrary effect labels from a dialect or plugin.** Rejected
   because the v1 feature set is closed and unknown required effects must be rejected
   before optimization. The closed set keeps the verifier and the memory
   profile total.
4. **Model trapping and divergence as ordinary state effects.** Rejected
   because they do not consume or produce memory authority. Making them state
   effects would force every function that can trap to carry a state token and
   would blur the distinction between a memory effect and a control
   possibility.

**Related Files:** [effects-and-concurrency.md](../03-memory-and-effects/effects-and-concurrency.md),
[modules-and-symbols.md](../02-ir-v1/modules-and-symbols.md),
[static-verifier.md](../04-verification/static-verifier.md),
[state-tokens-and-linearity.md](../03-memory-and-effects/state-tokens-and-linearity.md),
[MASTER-LEDGER.md](../MASTER-LEDGER.md).

**References:** MASTER-LEDGER §4 and §10.6; `coda/.x/spec/semantics.md`
memory/state requirements; `lyren/.x/spec/21-resources.md` effect rows;
`lyren/.x/spec/37-decisions.md` D15 and D31.

## ADR-025: State-pure functions have no state parameter or result

**Status:** Accepted.

**Context:** A state token orders memory effects and carries permission. A
function that cannot touch memory or an external boundary does not need that
authority. The v1 signature rule says a function with one or more state
effects has exactly one `state` parameter first and one `state` result last;
a function with no state effect has neither. A state-pure function may still
trap or diverge. The effect split is fixed by ADR-024.

**Decision:** A function with no state effect has no `state` parameter and no
`state` result. It may declare `trap` and `diverge` control effects. A call to
such a function consumes no state operand and produces no state result. A
function with at least one state effect has exactly one `state` parameter,
first, and exactly one `state` result, last. A call to a state-effect function
consumes one state operand and produces one state result, in the positions
fixed by the signature. A function type is structurally equal only when its
calling convention, effects, parameter types, and result types are equal.

**Rationale:** Forcing a state token through a state-pure function would
overstate its authority and would make its signature depend on a token it
never uses. It would also prevent the verifier from treating such a function
as independent of memory state, which matters for constant folding,
specialization, and separate compilation. The rule also keeps the linearity
obligation local: only functions that actually have state effects must thread
the token.

**Consequences:** The verifier must reject a state parameter or result on a
function with no state effect (V601, V602) and must reject a missing state
operand or result on a state-effect function (V600). Calls must match the
callee's signature exactly (V512, V513). A pass must not add a state token to
a state-pure function without changing its effects and every caller. The ABI
classification for a state-pure function has no state argument or result.

**Rejected Alternatives:**

1. **Give every function a state parameter and result, even a pure one.**
   Rejected because it would make every call consume and produce a linear
   token, forcing state-pure functions to declare a state effect they do not
   have and preventing the verifier from treating them as memory independent.
2. **Keep state in a hidden global or an implicit thread-local context.**
   Rejected because a hidden state would not be an SSA value, would not be
   visible to the verifier, and would break the requirement that every
   continuing path uses the token exactly once.
3. **Make the state token optional in the signature and let the caller
   decide.** Rejected because the signature would no longer determine the
   call's arity and result count. Structural function-type equality and call
   verification require a fixed rule.
4. **Treat a state-pure function as having a state effect because it may
   trap.** Rejected because trapping is a control effect, not a memory effect.
   Conflating them would force a state token on every function that can fail.

**Related Files:** [effects-and-concurrency.md](../03-memory-and-effects/effects-and-concurrency.md),
[abi-and-calling-convention.md](../05-targets-and-abi/abi-and-calling-convention.md),
[state-tokens-and-linearity.md](../03-memory-and-effects/state-tokens-and-linearity.md),
[static-verifier.md](../04-verification/static-verifier.md),
[MASTER-LEDGER.md](../MASTER-LEDGER.md).

**References:** MASTER-LEDGER §3.3, §4, §9.6; `coda/.x/spec/semantics.md`
memory/state requirements; `lyren/.x/spec/41-semantics.md` function and exit
judgments.

## ADR-026: Multiple results are signature-level lists

**Status:** Accepted.

**Context:** Wire v0 has one result per function. Wire v1 needs functions and
instructions that produce several values, including a memory operation that
returns a value and a new state token, an allocation that returns a pointer
and a state token, and a compare-and-swap that returns an old value, a success
flag, and a state token. The master ledger says multiple results are a
signature-level list, not a first-class aggregate, and that `multi` is an
internal name that cannot appear in a struct, enum, array, global, or function
parameter.

**Decision:** A function signature has an ordered parameter list and an
ordered result list. A call instruction produces one SSA value per result in
the callee's result order. A multiple-result value is not a first-class type;
`multi` cannot be used in an aggregate, global, or parameter. The result list
may contain any first-class type allowed by the function rules, including
`state` in the last position when the function has state effects. The result
count is limited to 1,024 by the hard limits.

**Rationale:** A signature-level list preserves the exact number and order of
results without requiring a tuple type that would have to be laid out,
stored, or passed as a first-class value. It matches the existing call
contract and makes the state result position explicit. It also avoids
introducing a tuple type whose layout and equality rules would expand the
closed type set.

**Consequences:** The verifier must check result count and types (V419),
call arity (V512), call signature (V513), and the placement of `state` in the
result list (V602). A call with multiple results must bind all results or use
them in a way the verifier accepts; a result cannot be silently dropped if it
is linear. The interpreter must push results in order. A backend must lower a
multiple-result call to the target convention or an explicit return record,
without changing the source result order.

**Rejected Alternatives:**

1. **Return a tuple aggregate and make it first-class.** Rejected because the
   tuple would need layout, equality, and storage rules, and it would allow a
   multiple-result value to escape into memory or an aggregate. A signature
   list keeps multiple results as a call-level concept.
2. **Keep one result per function and use out pointers for extra values.**
   Rejected because out pointers add memory effects, aliasing, and lifetime
   obligations to an operation that could return a value directly. The v1
   call contract already permits multiple results.
3. **Use a variadic or open result list.** Rejected because the verifier must
   know the exact result count to check a call and to map results to SSA
   values. A fixed signature list makes the count and types explicit.
4. **Make `multi` a type constructor usable anywhere.** Rejected because
   `multi` is not a value type and cannot be stored, laid out, or passed as a
   parameter. Treating it as first-class would create a value with no defined
   representation.

**Related Files:** [cfg-and-ssa.md](../02-ir-v1/cfg-and-ssa.md),
[instructions-control.md](../02-ir-v1/instructions-control.md),
[type-system.md](../02-ir-v1/type-system.md),
[abi-and-calling-convention.md](../05-targets-and-abi/abi-and-calling-convention.md),
[MASTER-LEDGER.md](../MASTER-LEDGER.md).

**References:** MASTER-LEDGER §3.3, §5.8, §12.1; `lyren/.x/spec/35-abi.md`
return and output-slot rules; issue
[#17](https://github.com/ubugeeei-prod/lyren/issues/17).

## ADR-027: Function references and indirect calls are in v1

**Status:** Accepted.

**Context:** Closures and function values lower to function references and
indirect calls. The v1 type set includes `fn<...>`, `addr_of @function`
produces a function reference, and `call_indirect` consumes one. The function
type is structural: two function types are equal only when their calling
convention, effects, parameter types, and result types are equal. The target
descriptor may map function references to a function address space. A function
reference bitcast to a pointer is permitted only when the target declares the
mapping.

**Decision:** Function references are values of `fn<...>` type in Wire v1.
`addr_of @function` produces a function reference. `call_indirect` consumes a
function reference and arguments, checks that the signature matches, and
returns the callee's results. The signature match includes calling convention,
effects, parameter types, and result types. An indirect call may trap with T8
or T13 in addition to the callee's traps. A function reference may be bitcast
to `ptr<AS>` and back only when the target uses a function address space and
declares the mapping. A function reference is not a closure; an environment,
if any, is an explicit argument supplied by the front end.

**Rationale:** Closures and higher-order functions cannot be lowered without
an indirect call. A structural function type makes the call check exact and
target independent. Keeping the environment explicit prevents the IR from
inventing a hidden closure representation or a universal function value that
would complicate ABI and layout.

**Consequences:** The verifier must check function references (V519), indirect
call signatures (V515), call arity (V512), and call signature (V513). The
interpreter must check the function reference and dispatch to the matching
callee. A pass must preserve the function reference and its signature; it may
not replace an indirect call with a direct call unless the target is known and
the replacement preserves the same behavior. A backend must lower function
references according to the target ABI. A module must not assume that a
function reference is a data pointer.

**Rejected Alternatives:**

1. **Exclude indirect calls from v1.** Rejected because closures and function
   values are runtime terms that must lower into Coda. Without indirect calls,
   every closure would need a source-language-specific encoding or a direct
   call per known target, which defeats the shared IR.
2. **Represent every function value as a universal two-word closure.**
   Rejected because a universal representation imposes a fixed layout and ABI
   on targets that do not need it, and it hides the difference between a code
   pointer and an environment. The front end supplies the environment
   explicitly.
3. **Use a raw data pointer for every function reference.** Rejected because
   code and data may use different address spaces, and a data pointer does not
   carry a call signature. The function type is the contract.
4. **Allow any indirect call without checking the signature.** Rejected
   because a mismatched call would corrupt the stack or return values. The
   verifier must check the signature before execution.

**Related Files:** [instructions-control.md](../02-ir-v1/instructions-control.md),
[type-system.md](../02-ir-v1/type-system.md),
[instructions-pointer.md](../02-ir-v1/instructions-pointer.md),
[abi-and-calling-convention.md](../05-targets-and-abi/abi-and-calling-convention.md),
[MASTER-LEDGER.md](../MASTER-LEDGER.md).

**References:** MASTER-LEDGER §3.3, §5.8, §6; `coda/.x/spec/semantics.md`
graph extension and calls; `lyren/.x/spec/28-computation.md` function values
and closures.

## ADR-028: Tail calls are in v1

**Status:** Accepted.

**Context:** Tail calls are a control-flow optimization that preserves the
callee's results while reusing the caller's frame. The v1 terminator set
includes `tailcall` and `tailcall_indirect`. A tail call must match the
caller's result signature, and an indirect tail call additionally checks the
function reference. The master ledger requires that a tail call have no state
or results after the terminator. Tail calls interact with the state token and
with the stack and ABI rules.

**Decision:** Tail calls are part of Wire v1. `tailcall @callee(args)` and
`tailcall_indirect %fn(args)` are terminators. The callee's effects and traps
apply to the caller, and the call must match the caller's result signature
(V514). A tail call consumes the current state token when the caller has one
and produces no further state or results after the terminator. An indirect
tail call also checks the function reference and can trap with T8 or T13. A
tail call may be lowered as a tail jump only when the target and ABI permit
frame reuse; otherwise the backend must preserve the call semantics.

**Rationale:** Tail calls are needed to express tail-recursive and
continuation-style lowering without unbounded stack growth. Making them
explicit terminators lets the verifier check the signature and the state
obligation. Requiring the callee's effects to be included prevents a tail
call from hiding an effect or a trap.

**Consequences:** The verifier must check the tail-call signature (V514), the
function reference for an indirect tail call (V515), and the state operand
(V600, V601). The interpreter must execute the call and return the callee's
results as the caller's results. A backend must either implement a proper tail
call or document that it preserves the semantics without frame reuse. A pass
must not convert an ordinary call to a tail call unless the callee's results
and the caller's results match exactly.

**Rejected Alternatives:**

1. **Exclude tail calls from v1.** Rejected because tail-recursive and
   continuation-style programs would grow the stack without bound, and the
   front end would have to encode a trampoline in memory. A terminator is a
   simpler and verifiable representation.
2. **Make every call a tail call.** Rejected because most calls need to
   continue after the return. A tail call is a distinct control transfer with
   a signature obligation.
3. **Use a continuation-passing style with explicit continuation values.**
   Rejected because it would add a function-value protocol and allocate
   continuations in memory, expanding the runtime representation and the state
   obligations. The v1 terminator covers the same need without a new value
   convention.
4. **Allow an indirect tail call without checking the function reference.**
   Rejected because a mismatched signature could return to the wrong caller
   frame. The signature check is required for every indirect call.

**Related Files:** [instructions-control.md](../02-ir-v1/instructions-control.md),
[abi-and-calling-convention.md](../05-targets-and-abi/abi-and-calling-convention.md),
[lowering-pipeline.md](../05-targets-and-abi/lowering-pipeline.md),
[static-verifier.md](../04-verification/static-verifier.md),
[MASTER-LEDGER.md](../MASTER-LEDGER.md).

**References:** MASTER-LEDGER §6; `coda/.x/spec/semantics.md` graph extension;
`lyren/.x/spec/32-toolchain.md` ABI and stack rules.

## ADR-029: Exceptions and unwinding are absent; traps are terminal

**Status:** Superseded by ADR-064.

**Context:** The v1 instruction and terminator sets have no exception
handling, landing pads, or unwind instructions. The execution contract says a
trap is terminal, and the Lyren execution chapter says a trap does not unwind
across an ABI and does not promise cleanup after a terminal fault. The
out-of-scope list reserves exception handling and unwinding for a later wire
version. The ABI contract says unwinding and cancellation do not cross an
unprepared frame.

**Decision:** Wire v1 has no exceptions and no unwinding. A trap is terminal.
It does not transfer control to a handler, does not unwind the stack, and does
not promise cleanup. A function call, import, or export does not unwind across
its boundary. A front end that models recoverable failure must lower it as a
returned value, an explicit status, or an ordinary control-flow path, not as
an exception. `fail` and `with attempt` lower to a result value or ordinary
control flow, and a recoverable allocation uses an imported external allocator
that returns a pointer and a status. The core `alloc` remains a terminal
T18/T2 trap and is not used to model a recoverable `fail oom`. A trap code
identifies the failure, but the failure remains terminal.

**Rationale:** Exception handling would add landing pads, type-based
dispatch, cleanup metadata, and an unwind ABI to the core. Those constructs
would enlarge the verifier and make the state token interact with stack
unwinding in ways that v1 does not specify. The repository already treats
traps as terminal and requires failure to be explicit in the value or control
flow.

**Consequences:** The verifier must reject unknown trap codes (V318) and
must not accept a cleanup or handler attribute that is not in the closed
instruction set. The interpreter must stop at a trap and must not run a
cleanup path after it. A pass must preserve trap order and must not turn a
trap into an ordinary return. A backend must not install an unwind table for
v1 code unless a later wire version and target profile explicitly require it.
Front ends that need cleanup must emit explicit cleanup instructions on the
normal and error-return paths. A source `fail` handler is lowered to a value
or control-flow path; Coda does not treat it as a recoverable trap. The
lowering record names the source failure type, the handler path, and the
external allocator contract where one is used.

**Rejected Alternatives:**

1. **Adopt Itanium-style exception handling with landing pads.** Rejected
   because it requires unwind tables, personality routines, type dispatch, and
   a cleanup ABI, all of which expand the trusted core and are outside the
   v1 type and instruction sets.
2. **Make a trap recoverable by an explicit handler.** Rejected because the
   repository contract says a trap is terminal and does not promise cleanup
   after a terminal fault. A recoverable failure belongs in the value or
   control flow.
3. **Allow unwinding across an external ABI boundary.** Rejected because the
   ABI contract forbids unwinding or cancellation across an unprepared frame.
   Crossing the boundary would require the foreign caller and callee to share
   unwind metadata.
4. **Use host exceptions as the implementation of Coda traps.** Rejected
   because host exception behavior differs by target and would give a trap a
   non-portable observation. The trap code and termination are the contract.

**Related Files:** [instructions-control.md](../02-ir-v1/instructions-control.md),
[operational-semantics.md](../04-verification/operational-semantics.md),
[abi-and-calling-convention.md](../05-targets-and-abi/abi-and-calling-convention.md),
[static-verifier.md](../04-verification/static-verifier.md),
[lyren-and-b0-integration.md](../07-roadmap/lyren-and-b0-integration.md),
[30-execution.md](../../../../lyren/.x/spec/30-execution.md).

**References:** MASTER-LEDGER §1, §6, §7; `coda/.x/spec/semantics.md`
execution and trap rules; `lyren/.x/spec/30-execution.md` terminal trap
policy; `lyren/.x/spec/35-abi.md` no unwind across a boundary.

## ADR-030: Async and coroutine intrinsics are absent; lower to state machines

**Status:** Superseded by ADR-064.

**Context:** Lyren has futures, suspension, cancellation, and scoped tasks with
explicit state transitions. The v1 core does not include async or coroutine
intrinsics; the out-of-scope list reserves them for a later wire version. The
resource contract has a `max_suspensions` field, but the instruction set has
no suspend operation. A front end must lower suspended computation into
ordinary control flow and memory. Source-level suspension is a property of the
runtime and scheduler that runs the lowered state machine; it is not a Coda IR
operation.

**Decision:** Wire v1 has no async or coroutine intrinsics. A front end lowers
a future or suspended computation to an explicit state machine: a state value
in memory, ordinary blocks and terminators, explicit calls, and explicit
cleanup paths. Suspension points become ordinary control-flow edges with
stored state. The state token orders memory and effect operations at each
step. Wire v1 has no suspension instruction, so every v1 function has zero
suspension points and `max_suspensions` must be 0. A nonzero value is rejected
with V627. A source suspension bound is recorded in the lowering record or
observation and belongs to the runtime or scheduler contract, not to the Coda
function. A module that uses an async intrinsic is rejected as an unknown
instruction.

**Rationale:** A suspension point interacts with memory state, cancellation,
and cleanup. Encoding it as a core intrinsic would require a scheduler model,
resumption values, and cancellation semantics that the v1 core does not have.
A state machine expresses the same behavior with ordinary blocks and memory,
so the verifier and the pass pipeline can reason about it with the existing
rules.

**Consequences:** The verifier must reject unknown async instructions (V500)
and unknown opcodes (V500). A front end must lay out the suspended state and
must make the cleanup path explicit. A pass must preserve the lowered state
machine's ordinary control flow, memory, wake behavior, and cancellation
observations; it must not introduce a Coda suspension point. A backend must
lower the state machine like any other module. The resource checker rejects a
nonzero `max_suspensions` with V627 and records the source suspension bound
outside the Coda function.

**Rejected Alternatives:**

1. **Add async and coroutine intrinsics to the v1 core.** Rejected because
   they would require a scheduler, resumption values, cancellation, and
   suspension-aware memory rules, all outside the closed v1 core. The
   repository reserves them for a later wire version.
2. **Use stackful coroutines implemented by the runtime.** Rejected because a
   stackful coroutine requires a runtime stack and a context switch that the
   freestanding and no-alloc profiles cannot assume. A state machine is
   explicit and can be laid out by the front end.
3. **Lower suspension to a host scheduler call.** Rejected because the
   scheduler would become an undeclared external dependency and the module
   could not describe its progress or cancellation contract. The front end
   must emit ordinary control flow.
4. **Ignore suspension in the resource contract.** Rejected because a
   suspended function may retain state across calls. The source suspension
   bound is recorded in the lowering record or observation, and a future wire
   version that adds a suspension instruction can define its Coda-level
   contract. Keeping the v1 field at 0 avoids a false Coda guarantee.

**Related Files:** [instructions-control.md](../02-ir-v1/instructions-control.md),
[state-tokens-and-linearity.md](../03-memory-and-effects/state-tokens-and-linearity.md),
[effects-and-concurrency.md](../03-memory-and-effects/effects-and-concurrency.md),
[static-verifier.md](../04-verification/static-verifier.md),
[lyren-and-b0-integration.md](../07-roadmap/lyren-and-b0-integration.md),
[implementation-roadmap.md](../07-roadmap/implementation-roadmap.md),
[28-computation.md](../../../../lyren/.x/spec/28-computation.md),
[MASTER-LEDGER.md](../MASTER-LEDGER.md).

**References:** MASTER-LEDGER §1 and §12.2; `lyren/.x/spec/28-computation.md`
future state machine; `lyren/.x/spec/29-concurrency.md` cancellation and
suspension; `lyren/.x/spec/37-decisions.md` D23 through D28.

## ADR-031: SIMD and vector types are reserved for a later wire version

**Status:** Superseded by ADR-064.

**Context:** The v1 type set is closed and has no vector type. The target
descriptors recognize SIMD feature names such as x86_64 `sse2`, `avx2`, and
`avx512f`, aarch64 `neon` and `sve`, and wasm32 `simd128`. A recognized target
feature may appear in the target descriptor, but a v1 instruction or type that
requires an unimplemented feature is rejected with V706 or V711. The
out-of-scope list reserves SIMD and vector types for a later wire version.

**Decision:** SIMD and vector types are not part of Wire v1. The v1 type set
has scalar integers, floats, pointers, aggregates, function references, and
the linear tokens, and no vector constructor. The target descriptor may list a
recognized SIMD feature, but that feature does not create a v1 vector type or
instruction. A module that uses a vector type or a vector operation is
rejected as an unknown type or opcode. The frontend lowers `simd u8 16` and
the lane operations to per-lane scalar code with the same meaning, preserving
unaligned access, tail and fraction handling, masks, reductions, strict
floating evaluation order, reassociation, FMA, and the no-read-past rule. A
backend may use SIMD internally for scalar operations only when it preserves
the scalar semantics and does not require an undeclared feature. The v1
lowering contract and the Lyren 0.15 feature coverage matrix are in
`07-roadmap/lyren-and-b0-integration.md` sections 3.10 and 3.11.

**Rationale:** Vector operations have lane semantics, shuffle rules,
alignment requirements, and target-specific feature selection that would
expand the verifier and the translation-validation relation. Keeping them out
of v1 lets the scalar core stabilize first. A recognized feature name is still
useful for target identity and for future modules, so the descriptor may list
it without making it a v1 type.

**Consequences:** The verifier must reject unknown type constructors (V300),
unknown opcodes (V500), and unsupported target operations (V706), and must
check target features (V711). A pass must not introduce a vector operation
when lowering a scalar loop unless the scalar semantics are preserved and the
operation is not part of the v1 wire format. A backend must report a feature
that is required but unimplemented. Tests must include a module that declares
a SIMD feature in its target descriptor without using a vector type, and a
module that uses an unknown vector type and is rejected. The adapter tests
compare scalar and lane results for lengths around lane boundaries, unaligned
and mask cases, reduction order, floating order, and no read past the last
element. Phase 6 adds the vector type, lane instructions, masks, shuffles,
alignment rules, and target feature requirements.

**Rejected Alternatives:**

1. **Include SIMD types and operations in v1.** Rejected because lane
   semantics, shuffles, masks, alignment, and feature selection would enlarge
   the verifier and the validation relation. The v1 core is intentionally
   scalar and aggregate.
2. **Use an opaque vector type with target-specific intrinsics.** Rejected
   because an opaque vector would hide its lane layout and would require a
   target-specific interpretation for every operation. The verifier could not
   check the semantics without a dialect.
3. **Require every target to implement SIMD.** Rejected because not every v1
   target has the same SIMD facilities, and a freestanding target may have
   none. A scalar core works on every target.
4. **Lower all scalar loops to vector operations in the backend.** Rejected
   because a backend may use SIMD only as an implementation choice that
   preserves scalar semantics. It must not require a SIMD feature that the
   target descriptor does not declare.

**Related Files:** [type-system.md](../02-ir-v1/type-system.md),
[instructions-scalar.md](../02-ir-v1/instructions-scalar.md),
[target-descriptor.md](../05-targets-and-abi/target-descriptor.md),
[backend-future.md](../05-targets-and-abi/backend-future.md),
[lyren-and-b0-integration.md](../07-roadmap/lyren-and-b0-integration.md),
[MASTER-LEDGER.md](../MASTER-LEDGER.md).

**References:** MASTER-LEDGER §1, §3, §11; `lyren/.x/spec/24-layout.md`
vectorization evidence; `lyren/.x/spec/35-abi.md` target feature rules.

## ADR-032: Aggregate layout is deterministic; padding is unspecified and not poison

**Status:** Accepted.

**Context:** Wire v1 has struct, enum, and array types. The master ledger fixes
the layout algorithm: fields are placed in declaration order at the next
multiple of their alignment; the struct alignment is the maximum field
alignment; the total size is rounded up to the struct alignment. An enum is
laid out as a tag followed by a payload union whose size and alignment are the
maximum of its variants. Padding bytes are unspecified but are not poison and
are not observable through language-level equality. Recursive aggregate
definitions are rejected.

**Decision:** Aggregate layout is deterministic and follows the algorithm in
`type-system.md`. Field order is declaration order. A struct may have zero
fields; it is equivalent to `unit` for layout and has size 0 and alignment 1.
An enum must have at least one variant, and a variant payload may be `unit`.
An array length is an unsigned 32-bit integer; a zero-length array has size 0
and alignment 1. Padding bytes are unspecified, are not poison, and are not
observable through language-level equality. A module cannot override the
layout with a packed or reordered declaration. A target descriptor cannot
illegally override layout (V319).

**Rationale:** A single deterministic layout makes separate compilation,
ABI classification, and translation validation agree. Padding is a
representation artifact; treating it as poison would make a byte copy or a
comparison depend on unspecified contents. Keeping padding unobservable
avoids a source of nondeterminism while still allowing a backend to leave
padding bytes uninitialized.

**Consequences:** The verifier must check aggregate types (V303, V304),
array lengths (V302), alignment (V308), layout overflow (V309), aggregate
field types (V313), and target layout overrides (V319). The interpreter must
compute the same offsets and sizes. A store of an aggregate must write the
declared fields and must not make padding observable. A backend must honor
the layout and must not reorder fields. Serialized output must zero or
otherwise fix padding before export when a foreign representation requires it.

**Rejected Alternatives:**

1. **Allow target-specific packed or reordered layouts.** Rejected because a
   packed layout changes alignment, validity, and ABI classification, and a
   reordered layout changes the observable representation. The v1 contract
   uses one deterministic algorithm and a target descriptor that cannot
   override it illegally.
2. **Treat padding as poison or undefined.** Rejected because padding is not
   a value and is not observable through equality. Poison padding would make
   byte copies and aggregate comparisons depend on unspecified contents.
3. **Use niche or discriminant-sharing layouts.** Rejected because niche
   layouts require a checked exclusion invariant and a target-specific codec.
   Enums are tagged in v1.
4. **Leave aggregate layout unspecified and let each backend choose.**
   Rejected because separate compilation and translation validation need the
   same offsets. An unspecified layout would make an ABI boundary depend on
   the backend revision.

**Related Files:** [type-system.md](../02-ir-v1/type-system.md),
[memory-model.md](../03-memory-and-effects/memory-model.md),
[modules-and-symbols.md](../02-ir-v1/modules-and-symbols.md),
[static-verifier.md](../04-verification/static-verifier.md),
[24-layout.md](../../../../lyren/.x/spec/24-layout.md),
[35-abi.md](../../../../lyren/.x/spec/35-abi.md).

**References:** MASTER-LEDGER §3.2 and §10.3; `lyren/.x/spec/24-layout.md`
layout calculation; `lyren/.x/spec/35-abi.md` native layout and padding;
`lyren/.x/spec/37-decisions.md` D67.

## ADR-033: Globals have static origins and constant-expression initializers

**Status:** Accepted.

**Context:** Wire v1 has module-level globals with a type, an initializer, an
alignment, a linkage, a visibility, and an optional constant flag. A global
has a static allocation origin, and its address is produced by
`addr_of @global`. The closed constant-expression set is `const`, `null`,
`addr_of @symbol`, `struct_make`, `array_make`, `enum_make`, and `bitcast` of
constant expressions. `state` and `cert` cannot appear in a constant
expression, and a global type must be a first-class non-linear type.

**Decision:** Every global has a static allocation origin. Its initializer is
a constant expression from the closed set. The type is a first-class non-linear
type; `state`, `cert`, `never`, and `multi` are rejected. A non-null pointer
constant is not allowed; a pointer initializer uses `null` or
`addr_of @symbol`. The alignment is a power-of-two byte alignment; when
absent, the natural alignment of the type is used. Linkage is one of
`private`, `internal`, `external`, `weak`, or `linkonce`. Visibility is
`default`, `hidden`, or `protected`. The optional `constant` flag makes the
global read-only after initialization. A module may use a global address only
through `addr_of @global`.

**Rationale:** A static origin gives the verifier a known lifetime and a known
initial state for a global. A constant-expression initializer can be evaluated
without running program code, which keeps module loading deterministic and
avoids hidden constructors. Restricting globals to non-linear types prevents a
linear token from escaping the function that must consume it.

**Consequences:** The verifier must check global types (V310), initializers
(V518), linkage (V209), visibility (V210), alignment (V308), and duplicate
global names (V206). The interpreter must initialize globals before entry.
The backend must place each global in the target's object format and preserve
linkage and visibility. A pass must not turn a mutable global into a constant
or remove a global that is reachable through `addr_of`. A non-null pointer
global initializer is rejected.

**Rejected Alternatives:**

1. **Allow runtime initializer functions or constructors.** Rejected because
   hidden initialization would make module loading depend on execution order
   and would complicate the freestanding contract. A constant expression is
   evaluable before entry.
2. **Allow uninitialized mutable globals.** Rejected because the initial
   value would be unspecified and a load could observe an uninitialized byte.
   The v1 contract has no implicit zero initialization and no poison.
3. **Allow non-null pointer constants in initializers.** Rejected because a
   non-null pointer constant would need an origin and a target address before
   the module is placed. `addr_of @symbol` supplies a symbol-relative address
   with a static origin.
4. **Put `state` or `cert` in a global.** Rejected because linear values must
   be consumed exactly once and cannot be stored in memory, an aggregate, or a
   global. A global would let a token escape its function.

**Related Files:** [modules-and-symbols.md](../02-ir-v1/modules-and-symbols.md),
[instructions-scalar.md](../02-ir-v1/instructions-scalar.md),
[static-verifier.md](../04-verification/static-verifier.md),
[memory-model.md](../03-memory-and-effects/memory-model.md),
[23-provenance.md](../../../../lyren/.x/spec/23-provenance.md),
[MASTER-LEDGER.md](../MASTER-LEDGER.md).

**References:** MASTER-LEDGER §3.5, §9.4, §10.5; `coda/.x/spec/semantics.md`
allocation origin; `lyren/.x/spec/23-provenance.md` static origins.

## ADR-034: Resource contracts are function attributes checked by a separate checker

**Status:** Accepted.

**Context:** A function may carry a resource contract with optional unsigned
64-bit fields: `max_alloc_calls`, `max_alloc_bytes`, `max_stack_bytes`,
`max_work`, `max_ops`, `max_live_heap`, and `max_suspensions`. An absent
field means unbounded. The
resource checker verifies the declared bounds after lowering and after
register allocation. A required resource contract that is not met blocks
publication. The contract is not a type; it is a function attribute checked by
the resource checker. The verifier has V627 for a malformed resource attribute
and V815 for a static resource limit or declared budget that is exceeded.
The v1 async feature provides a suspension instruction, and a nonzero
`max_suspensions` is a real bound.

**Decision:** A resource contract is an optional function attribute, not a
type. Its fields are optional unsigned 64-bit values; an absent field is
unbounded. The resource checker verifies the declared bounds after lowering
and after register allocation. A required resource contract that is not met
blocks publication. A malformed resource attribute is rejected with V627. A
module or function that exceeds a hard limit or a declared budget is rejected
with the corresponding V8xx code. A resource contract must not be used to
justify an unsafe operation or to change the function's effect set. In Wire
v1, `max_suspensions` bounds `suspend` executions and may be nonzero. A
source suspension bound is lowered to it.

**Rationale:** Resource bounds describe quantities such as allocation count,
allocation bytes, stack bytes, work, and suspensions. They are not types of
values, and they may be checked at a stage where physical stack and frame
layout are known. Keeping them as attributes lets the type system and the
effect system stay independent of the cost checker. Requiring the check after
lowering and register allocation ensures that spill slots, frames, and
target-specific code are included.

**Consequences:** The verifier must check the resource attribute syntax (V627)
and any static resource limit (V815). The resource checker must run after
lowering and after register allocation, and its result must be part of the
publication record. A pass that changes allocation, stack, work, or suspension
must preserve or strengthen the bound and must record the cost-model inputs.
A backend must not publish a function whose required bound is unmet. A module
that omits a bound is unbounded for that field, not implicitly zero.

**Rejected Alternatives:**

1. **Make resource bounds part of the type system.** Rejected because cost is
   a quantity, not a value type, and the type system cannot express the
   physical stack and frame costs that appear after register allocation. A
   type-level bound would also complicate type equality and structural
   matching.
2. **Check resource bounds only at run time.** Rejected because a required
   bound must block publication before execution. A run-time check would not
   prevent a module from being published with an impossible guarantee.
3. **Ignore resource contracts until after publication.** Rejected because a
   declared bound is a contract with the caller. An unmet required bound must
   block publication, and the cost model must record the check.
4. **Use one global bound for every function.** Rejected because allocation
   count, allocation bytes, stack bytes, work, and suspensions are different
   quantities with different units. A single bound would lose the distinction
   and could not be compared with the checker's measurements.

**Related Files:** [effects-and-concurrency.md](../03-memory-and-effects/effects-and-concurrency.md),
[pass-interface.md](../04-verification/pass-interface.md),
[static-verifier.md](../04-verification/static-verifier.md),
[lowering-pipeline.md](../05-targets-and-abi/lowering-pipeline.md),
[31-cost.md](../../../../lyren/.x/spec/31-cost.md),
[MASTER-LEDGER.md](../MASTER-LEDGER.md).

**References:** MASTER-LEDGER §12.2 and §13; `lyren/.x/spec/31-cost.md`
resource contracts; `lyren/.x/spec/21-resources.md` cost accounting;
`lyren/.x/spec/37-decisions.md` D15 through D17.

## ADR-035: Ownership, borrowing, and linearity are frontend concerns; Coda enforces runtime state and permissions

**Status:** Accepted.

**Context:** Lyren checks names, types, evidence, usage, effects, and lifetime
obligations before erasure. Its usage judgments cover moves, partial
initialization, borrowing, regions, destruction, and linear obligations.
Coda receives the runtime values, explicit cleanup paths, and closures that
remain after that checking. The v1 type system has only two linear types,
`state` and `cert`, and its memory model tracks origins, permissions, and
initialization. Issue #16 records the obligation to erase only proven
irrelevant terms, compute layouts, and lower through a single adapter. Issue
#17 records the obligation to extend Coda beyond single-block i32.

**Decision:** Ownership checking, borrow checking, region inference, and
source-level linearity are frontend concerns. Coda does not implement a
source-language borrow checker or a region system. Coda enforces the runtime
obligations that remain: linear use of `state` and `cert`, memory state and
permission flow, allocation origins, initialization, bounds, alignment, and
the explicit cleanup paths emitted by the frontend. A front end must check
usage and lifetimes before lowering and must erase evidence that is
computationally irrelevant. Any source fact that Coda needs at optimization or
validation time must be represented as a Coda certificate, a declared
assumption, or an explicit runtime check. The Coda verifier does not check
source ownership, borrowing, source linearity, drop order, nominal type
identity, or the source effect row. The Lyren-to-Coda adapter has its own
validation obligations, including a differential comparison with the reference
evaluator, an independent IR build, a proof or observation record, an erasure
check, a layout and ABI check, and a source-level negative corpus. A Coda
runtime trap such as T8, T10, or T11 is a defense, not a source ownership
proof.

**Rationale:** A source-language borrow checker depends on source types,
regions, and evidence that Coda deliberately erases. Moving it into Coda would
make the shared IR source-language specific and would force other front ends
to reproduce Lyren's type system. Keeping it in the frontend lets each source
language check its own ownership rules, while Coda enforces the runtime
properties that any backend must preserve.

**Consequences:** The Lyren-to-Coda lowering must erase irrelevant evidence,
specialize known dictionaries, and lower runtime values, cleanup paths, and
closures. Coda's verifier must check state and certificate linearity (V603,
V604, V605), linear placement (V310, V629), origins (V613), permissions
(V612), initialization (V610), and bounds (V611). A pass must preserve the
cleanup path and the linear obligations; it may not drop a cleanup instruction
because a source-level borrow has ended. Tests must include a lowered program
with an explicit cleanup path and a rejected module that tries to store a
linear token. The adapter validation record must name the erased evidence,
the retained obligations, the source effect row, the Coda declaration, the
target descriptor, the memory profile, the feature set, the layout revision,
the resource contract, and the checker revision. A source obligation that Coda
cannot check remains a frontend certificate, a declared assumption, or an
explicit runtime check, and an assumption is not reported as a proof.

**Rejected Alternatives:**

1. **Move the Lyren borrow checker into Coda.** Rejected because Coda must
   serve other front ends and cannot depend on Lyren's source types, regions,
   or evidence. It would also make the shared IR source-language specific.
2. **Model regions and loans as first-class Coda types.** Rejected because
   regions and loans are erased before runtime, and representing them would
   add types and proof obligations that a backend cannot execute. Coda's
   memory model tracks origins and permissions instead.
3. **Remove linearity from Coda and rely only on frontend checking.** Rejected
   because the state token orders memory effects and carries permission; the
   verifier must check its use in the module it receives. A frontend flag
   would be an unverifiable assumption.
4. **Trust a frontend "checked" flag without rechecking the lowered body.**
   Rejected because the lowering could introduce a malformed state flow,
   an invalid origin, or an invalid permission. The Coda verifier must check
   the module it receives.

**Related Files:** [memory-model.md](../03-memory-and-effects/memory-model.md),
[state-tokens-and-linearity.md](../03-memory-and-effects/state-tokens-and-linearity.md),
[static-verifier.md](../04-verification/static-verifier.md),
[translation-validation.md](../04-verification/translation-validation.md),
[lyren-and-b0-integration.md](../07-roadmap/lyren-and-b0-integration.md),
[21-resources.md](../../../../lyren/.x/spec/21-resources.md),
[23-provenance.md](../../../../lyren/.x/spec/23-provenance.md),
[26-destruction.md](../../../../lyren/.x/spec/26-destruction.md),
[10-elaboration.md](../../../../lyren/.x/spec/10-elaboration.md).

**References:** MASTER-LEDGER §3.5, §5.7, §13; `lyren/.x/spec/32-toolchain.md`
"Lowering and Coda"; `lyren/.x/spec/10-elaboration.md` erasure and
relevance; issues [#16](https://github.com/ubugeeei-prod/lyren/issues/16) and
[#17](https://github.com/ubugeeei-prod/lyren/issues/17).

## ADR-036: Wire v1 uses text and binary; JSON is not a v1 encoding

**Status:** Accepted.

**Context:** Wire v0 is JSON. Wire v1 must carry typed SSA, block structure,
explicit memory state, target metadata, and a closed instruction set. The
master ledger says Wire v1 has a canonical text form and a canonical binary
form, and that JSON is not a Wire v1 encoding; JSON remains only the Wire v0
encoding. The v1 reader, verifier, and cache must agree on one canonical
representation for each module.

**Decision:** Wire v1 has a canonical text form and a canonical binary form.
JSON is not a Wire v1 encoding. A v1 reader must reject a JSON module as v1;
JSON input is handled only by the v0 reader. The text grammar and binary
encoding are defined in `wire-format.md`. The canonical writer emits canonical
text, and the binary encoder emits the canonical binary encoding. A reader
accepts the canonical form and rejects malformed, truncated, or non-canonical
encodings according to the V1xx rules.

**Rationale:** JSON is verbose, lacks a native representation for typed SSA
and binary data, and makes canonicalization depend on object key order and
number formatting. A canonical binary form is compact and deterministic for
caching, and a canonical text form is readable and reviewable. Keeping JSON
for v0 only avoids a second, ambiguous v1 syntax.

**Consequences:** The v1 reader must identify the format and must not fall
back to JSON. The v1 writer must emit canonical text or canonical binary
according to the requested form. A module that is not in canonical form is
rejected or normalized according to the wire-format contract, and the choice
must be explicit. Cache keys and artifact content must use the canonical
encoding. v0 JSON handling remains in the v0 reader and is not shared as a v1
parser.

**Rejected Alternatives:**

1. **Use JSON as the v1 encoding and extend the v0 schema.** Rejected because
   JSON cannot represent binary sections and typed SSA without an object
   convention, and canonicalization would depend on key order and number
   formatting. The v1 contract needs a canonical text and binary form.
2. **Use binary only and make text a debug dump.** Rejected because a
   canonical text form is needed for review, tests, and human-readable
   diagnostics. A debug dump would not be a normative encoding.
3. **Allow several equivalent encodings for the same module.** Rejected
   because cache hits must be byte-identical to a cold build and artifact
   identity must be content-addressed. Multiple encodings would make the same
   module have different bytes.
4. **Keep JSON for v1 and add a separate binary format later.** Rejected
   because the first v1 contract must define both forms; adding a second form
   later would create a compatibility gap and a second reader.

**Related Files:** [wire-format.md](../02-ir-v1/wire-format.md),
[normative-v0.md](../01-wire-v0/normative-v0.md),
[coda/README.md](../../../README.md),
[versioning-and-security.md](../06-sessions-and-ops/versioning-and-security.md),
[MASTER-LEDGER.md](../MASTER-LEDGER.md).

**References:** MASTER-LEDGER §1 and §2; `coda/README.md` "Wire format v0";
`lyren/.x/spec/34-artifacts.md` container and canonical identity.

## ADR-037: The binary encoding is canonical and deterministic; the writer emits canonical text

**Status:** Accepted.

**Context:** Wire v1 must support caching, artifact identity, and exact-byte
tests. The master ledger fixes a canonical binary form and a canonical text
form. The wire format has sections in a fixed order, a closed set of sections,
and V1xx codes for malformed headers, wrong section order, duplicate or
missing sections, truncated input, trailing bytes, and invalid encodings. The
session and cache contracts require that a cache hit produce byte-identical
output to a cold build.

**Decision:** The binary encoding is canonical and deterministic. A writer
emits the canonical binary form, and a reader rejects a non-canonical or
malformed encoding according to the V1xx rules. The canonical text form has a
fixed lexical and grammatical form, and the writer emits canonical text. A
module's canonical bytes are its identity for caching and artifacts. The
reader must check section order, required sections, lengths, UTF-8, integer
and float encodings, flags, and trailing bytes before semantic verification.

**Rationale:** Canonical bytes make content-addressed caching, artifact
identity, and exact-byte regression tests possible. If two encodings of the
same module were accepted, a cache key could miss or two artifacts could
represent the same module. A canonical text form gives the same determinism to
review and tests without a second semantic interpretation.

**Consequences:** The reader must enforce V100-V119 before semantic checks.
The writer must sort or order sections and fields exactly as `wire-format.md`
requires and must not emit optional whitespace or alternate numeric forms in
canonical text. A cache key must use the canonical bytes. A test that
re-encodes a module must produce byte-identical output. A module with trailing
bytes, duplicate sections, or a non-canonical integer is rejected.

**Rejected Alternatives:**

1. **Accept any well-formed encoding and normalize internally.** Rejected
   because cache keys and artifact digests would depend on the input spelling,
   and two equivalent modules would have different identities. Canonical input
   makes identity stable.
2. **Let the writer choose a pretty or compact text form.** Rejected because
   the canonical text form must be reproducible. A choice of whitespace would
   make exact-byte tests and reviews depend on the writer revision.
3. **Use a JSON canonicalization with sorted keys.** Rejected because JSON
   still cannot carry typed SSA and binary sections without an object
   convention. The v1 formats are defined directly, not as a JSON profile.
4. **Accept non-canonical input and repair it silently.** Rejected because a
   reader that silently repairs input hides malformed encodings and makes the
   error behavior depend on the repair. The reader must reject or explicitly
   normalize under a documented rule.

**Related Files:** [wire-format.md](../02-ir-v1/wire-format.md),
[sessions-and-caching.md](../06-sessions-and-ops/sessions-and-caching.md),
[versioning-and-security.md](../06-sessions-and-ops/versioning-and-security.md),
[static-verifier.md](../04-verification/static-verifier.md),
[MASTER-LEDGER.md](../MASTER-LEDGER.md).

**References:** MASTER-LEDGER §1, §2, §10.1, §14; `coda/README.md` exact
`poly.wasm` checks; `lyren/.x/spec/34-artifacts.md` content identity and
cache keys.

## ADR-038: Versioning uses major, minor, and required feature flags; no silent acceptance

**Status:** Accepted.

**Context:** Wire v0 is a single JSON format. Wire v1 has a major version of
1 and a minor version of 0. A reader accepts major 1 and minor 0 only; a newer
minor is rejected with V102 unless a future specification defines a
compatibility mode. The module declares a feature set from the closed 30-flag
feature list of ADR-064. A feature is required when the module
uses any type, instruction, or attribute that belongs to it. A reader must
understand every declared feature; an unknown feature is rejected with V116
or V102. There is no silent downgrade or silent acceptance of an unknown
required feature. Issue #76 asks for artifact compatibility and version
negotiation contracts.

**Decision:** Versioning uses a major version, a minor version, and required
feature flags. Wire v1 defines major 1 and minor 0. A reader accepts major 1
and minor 0 only, and rejects a newer minor with V102 unless a future
specification explicitly defines a compatibility mode. A module declares a
feature set from the closed 30-flag list. A feature is required when the module uses
any type, instruction, or attribute that belongs to it. A reader must
understand every declared feature; an unknown feature is rejected with V116
or V102. There is no silent downgrade, no silent acceptance of an unknown
required feature, and no inference of a feature from a module's content.

**Rationale:** A version number alone cannot describe optional capabilities
that a reader may or may not implement. Required feature flags let a reader
reject an unsupported module before decoding its semantics. The rule that a
reader must understand every declared feature prevents a module from claiming
a feature whose meaning the reader would ignore. A closed feature set makes
the set of legal modules finite and testable.

**Consequences:** The reader must check the major and minor versions
(V101, V102), the feature list (V116), and the module's use of each feature.
The writer must declare every required feature and must not declare a feature
that the module does not use if the contract forbids it. The cache key must
include the wire version and the feature set. The artifact container must
keep its own version negotiation separate from the Wire version, as required
by issue #76. A newer minor must not be accepted by a v1.0 reader.

**Rejected Alternatives:**

1. **Accept any newer minor version and ignore unknown features.** Rejected
   because a reader could silently misinterpret a construct it does not
   understand. The contract requires rejection of an unknown required feature.
2. **Infer features from the instructions and types in the module.** Rejected
   because inference would not distinguish an optional feature that a reader
   must implement from a construct it can ignore, and it would make a module's
   contract depend on reader analysis. The module declares its features.
3. **Use only a single version number with no feature flags.** Rejected
   because optional capabilities such as atomics, certificates, and function
   pointers need independent negotiation. A single number would force every
   reader to implement every feature at once.
4. **Allow a v1 reader to downgrade an unsupported module to v0.**
   Rejected because v0 and v1 have different semantics, readers, and error
   namespaces. Downgrading would silently change the program.

**Related Files:** [versioning-and-security.md](../06-sessions-and-ops/versioning-and-security.md),
[wire-format.md](../02-ir-v1/wire-format.md),
[static-verifier.md](../04-verification/static-verifier.md),
[sessions-and-caching.md](../06-sessions-and-ops/sessions-and-caching.md),
[MASTER-LEDGER.md](../MASTER-LEDGER.md).

**References:** MASTER-LEDGER §1 and §15; `lyren/.x/spec/34-artifacts.md`
version negotiation; issue
[#76](https://github.com/ubugeeei-prod/lyren/issues/76).

## ADR-039: Error namespaces are P (v0), V (v1 verifier), and T (runtime traps)

**Status:** Accepted.

**Context:** The existing Wire v0 verifier reports P1-P9 with a byte offset and
LF, and a rejection writes the diagnostic and traps. Wire v1 has a V-code
namespace covering module, header, encoding, names, types, CFG, instructions,
memory, target, and limits. Runtime failures have T0-T38 trap codes. A
verifier rejection precedes execution and has no execution trace, while a trap
is an execution event with a code. The two namespaces must not be confused.

**Decision:** Error namespaces are separate: P1-P9 for Wire v0, the V1xx-V8xx
namespace for the Wire v1 verifier, and T0-T38 for runtime traps. A code not
listed in the relevant namespace is reserved and must not be emitted. A v0
reader emits only P codes; a v1 verifier emits only V codes; a runtime emits
only T codes. A verifier rejection has no execution trace and is reported
before execution. A trap is an execution event that terminates with the same
code on every target. A diagnostic message may include a byte offset or
source location, but the code and the rejection-versus-trap distinction are
the semantic oracle.

**Rationale:** Separate namespaces make it impossible to confuse a malformed
module with a runtime failure. The existing v0 diagnostics must remain
unchanged for existing tests and sessions. A closed V namespace lets a test
assert the exact reason without parsing free-form text. A closed T namespace
lets a backend report the same failure as the interpreter.

**Consequences:** The v0 verifier must keep P1-P9 and its offset format. The
v1 verifier must emit only listed V codes and must reject an unknown code in
a diagnostic. The interpreter and backends must emit only T codes for runtime
traps and must not report a verifier rejection as a trap. Tests must check
the code and the distinction between rejection, trap, divergence, and timeout.
Diagnostic wording may change, but the code must not.

**Rejected Alternatives:**

1. **Use one error namespace for verifier and runtime failures.** Rejected
   because a verifier rejection has no trace and a trap has an execution
   event. A single namespace would make it impossible to tell whether a
   failure occurred before or during execution.
2. **Reuse the P codes for Wire v1.** Rejected because the v0 P codes
   describe a JSON schema, names, arity, and indices that do not cover v1
   types, CFG, memory, target descriptors, or limits. Reusing them would
   conflate two formats and break v0 diagnostics.
3. **Use trap codes as verifier codes for operations that can trap.** Rejected
   because a module that passes verification is not trapping; the trap code
   describes a possible runtime event. The verifier has separate codes for
   invalid trap codes and invalid instructions.
4. **Use free-form diagnostic strings without codes.** Rejected because the
   repository treats diagnostic wording as unfrozen and the code as the
   semantic oracle. Tests must not depend on text.

**Related Files:** [static-verifier.md](../04-verification/static-verifier.md),
[operational-semantics.md](../04-verification/operational-semantics.md),
[coda/README.md](../../../README.md),
[semantics.md](../semantics.md),
[MASTER-LEDGER.md](../MASTER-LEDGER.md).

**References:** MASTER-LEDGER §7 and §10; `coda/README.md` P1-P9 table and
offset rule; `coda/.x/spec/semantics.md` rejection and trap distinction;
`lyren/.x/spec/32-toolchain.md` diagnostic wording policy.

## ADR-040: Limits are normative and deterministic

**Status:** Accepted.

**Context:** Wire v1 has hard limits for module size, type count, function
count, global count, sync declaration count, import and export count, blocks
per function, instructions per function and module, block parameters, function
parameters and results, struct fields, enum variants, type nesting depth,
identifier bytes, string and constant data bytes, address spaces, target
features, sections per container, and array length. The v0 format has its own
limits. A module that exceeds a hard limit is rejected with the corresponding
V8xx code. An implementation may impose a lower limit for a local resource,
but it must reject with a V8xx code and must not silently truncate or
reinterpret the input. The artifact container has its own section and file
limits.

**Decision:** The hard limits in MASTER-LEDGER §12.1 are normative and
deterministic. A module that exceeds a hard limit is rejected with the
corresponding V8xx code. An implementation may impose a lower limit for a
local resource, but it must reject with a V8xx code and must not silently
truncate or reinterpret the input. Limits are part of the module contract and
must be checked before allocation, decoding, or optimization where the
corresponding arithmetic could overflow. The artifact container's limits are
separate and are checked by the container reader.

**Rationale:** A limit that is not normative lets one implementation accept a
module that another rejects, which breaks reproducible builds and
cross-target tests. A deterministic limit also lets a verifier check
resource-exhaustion conditions before allocating memory for an untrusted
module. Allowing a lower local limit with an explicit rejection preserves the
ability to run on a small host without silently changing the module's
meaning.

**Consequences:** The verifier must check each hard limit and emit the
matching V8xx code. The reader must check lengths and counts before decoding
and must not trust a declared length that exceeds a limit. The writer must
not emit a module above a hard limit. The cache and artifact layer must check
its own limits before slicing or decoding. Tests must include boundary cases
at each limit and one case just above it.

**Rejected Alternatives:**

1. **Leave limits to each implementation.** Rejected because a module could
   be accepted on one host and rejected on another, and a cache or artifact
   could have a different effective contract. The limits are part of the
   normative format.
2. **Silently truncate or clamp an oversized value.** Rejected because
   truncation changes the module's meaning and can turn a rejected input into
   a valid but different program. The contract requires rejection.
3. **Use one global size limit for all resources.** Rejected because a large
   number of small functions, a deep type, and a large string exhaust
   different resources. Separate limits make the rejection reason precise.
4. **Allow an implementation to accept a module above a limit when it has
   enough memory.** Rejected because acceptance would depend on the host and
   would break the deterministic contract. A local implementation may lower a
   limit, but it must reject rather than accept above the normative limit.

**Related Files:** [static-verifier.md](../04-verification/static-verifier.md),
[wire-format.md](../02-ir-v1/wire-format.md),
[operational-semantics.md](../04-verification/operational-semantics.md),
[versioning-and-security.md](../06-sessions-and-ops/versioning-and-security.md),
[MASTER-LEDGER.md](../MASTER-LEDGER.md).

**References:** MASTER-LEDGER §12.1; `coda/README.md` v0 limits;
`lyren/.x/spec/34-artifacts.md` container limits.

## ADR-041: Passes have explicit pre/postconditions and simulation relations

**Status:** Accepted.

**Context:** The v1 pass pipeline contains transforms that can change control
flow, memory operations, calls, and code layout. The existing Coda semantics
requires each transform pass to have a contract with input IR version and
target descriptor, preconditions as verifier predicates, postconditions as
verifier predicates, preserved observable properties, cost-model inputs and a
deterministic budget, a proof record for every rewrite, an independent
validation obligation, and an optional or mandatory failure policy. The Lyren
kernel chapter requires each lowering pass to be proved or checked by a
translation certificate covering trace, failure, resource bound, and ABI.

**Decision:** Every transform pass has an explicit contract. The contract
names the input IR version and target descriptor; states preconditions and
postconditions as verifier predicates; states the preserved observable
properties; names cost-model inputs and a deterministic budget; requires a
proof record for every rewrite; states an independent validation obligation;
and states whether a failed validation is optional or mandatory. A pass must
not rely on optimizer assertions or on passing samples as a proof. A rejected
optional rewrite retains the last checked body. A required failed validation
blocks publication. The simulation relation relates the input and output
bodies and includes entry ABI, returns, externally observable memory, traps,
calls, volatile and device events, and divergence.

**Rationale:** A pass without an explicit contract cannot be validated
independently. The contract makes the pass's assumptions and guarantees
inspectable, and the simulation relation gives the validator a precise
obligation. This follows the repository's existing pass obligations and the
Lyren requirement that lowering be related by a simulation with a finite
internal step and a well-founded stutter measure.

**Consequences:** The pass pipeline must check the contract of every pass.
The verifier must be able to evaluate the preconditions and postconditions
on the input and output bodies. The proof record must name the input and
output, rule, side conditions, simulation relation, and checker revision.
The validator must recompute obligations from both bodies. A pass must not
publish a required failure. The pipeline must record the cost-model inputs
and the budget it used.

**Rejected Alternatives:**

1. **Give each pass an implicit contract in its implementation.** Rejected
   because the validator and a reviewer could not inspect the assumptions or
   check the preserved properties. An explicit contract is required for
   translation validation.
2. **Treat a passing test suite as proof of a pass.** Rejected because
   passing samples do not establish a universal simulation relation. The
   repository explicitly forbids counting passing samples as a proof.
3. **Trust optimizer assertions and skip the independent validator.**
   Rejected because the optimizer is the component being checked. An
   independent validator must recompute obligations from the input and output
   bodies.
4. **Use a single simulation relation for all passes without per-pass
   conditions.** Rejected because different passes preserve different
   properties and have different preconditions. A single relation would be
   too weak to check the pass-specific obligations.

**Related Files:** [pass-interface.md](../04-verification/pass-interface.md),
[translation-validation.md](../04-verification/translation-validation.md),
[semantics.md](../semantics.md),
[12-kernel.md](../../../../lyren/.x/spec/12-kernel.md),
[41-semantics.md](../../../../lyren/.x/spec/41-semantics.md),
[MASTER-LEDGER.md](../MASTER-LEDGER.md).

**References:** MASTER-LEDGER §13; `coda/.x/spec/semantics.md` pass
obligations; `lyren/.x/spec/12-kernel.md` translation certificates;
`lyren/.x/spec/41-semantics.md` lowering simulation.

## ADR-042: Translation validation uses proof records and independent checkers

**Status:** Accepted.

**Context:** The existing Coda semantics requires that every replacement be
validated against the module revision, input facts, target features, and
memory profile; that the structure be rechecked after rewriting; and that a
proof record name the input and output, rule, side conditions, simulation
relation, and checker revision. Obligations must be recomputed from both
bodies. Optimizer assertions must not be trusted, and passing samples must not
be counted as a proof. Evidence must be kept outside emitted programs. The
Lyren kernel chapter requires a translation certificate that covers trace,
failure, resource bound, and ABI. The Lyren execution chapter requires an
independent evidence checker and says that a fixed point checks reproducibility
but not correctness.

**Decision:** Translation validation uses a proof record and an independent
checker. The record names the input and output bodies, the rewrite rule, the
side conditions, the simulation relation, and the checker revision. The
checker recomputes the obligations from both bodies and does not trust the
pass's assertion. Validation uses the module revision, input facts, target
descriptor, target features, and memory profile. After a rewrite, the checker
rechecks the module structure. Evidence and proof records live outside the
emitted program, in artifact sections or build sidecars. An optional rejected
rewrite retains the last checked body; a required failed validation blocks
publication. A proof record for one module revision is invalidated when the
revision or its checked inputs change.

**Rationale:** A pass that validates itself can approve its own bug. An
independent checker that recomputes from both bodies gives a second path to
the same obligation. Keeping evidence outside the emitted program prevents
proof data from changing runtime layout or ABI, and it lets a consumer choose
whether to recheck. Rechecking structure after a rewrite catches malformed
output before it can be published.

**Consequences:** The validator must be independent of the pass
implementation and must have a named revision. The pipeline must retain the
last checked body for an optional rewrite and must stop publication for a
required failure. A cache key must include the checker revision and the
relevant input facts, so a changed proof or checker invalidates the result.
Tests must include a pass that produces a deliberately invalid rewrite and
must confirm that the validator rejects it. Evidence must not be placed in an
executable image.

**Rejected Alternatives:**

1. **Trust optimizer assertions and skip the independent checker.** Rejected
   because the optimizer is the component under validation. A bug in the pass
   would also approve its own output.
2. **Use a passing test suite as the proof.** Rejected because tests cover
   selected inputs and do not establish a universal simulation relation. The
   repository explicitly forbids counting passing samples as proof.
3. **Rely on the Wasm validator as the translation validator.** Rejected
   because Wasm validation checks the target's type and stack rules, not the
   source's memory token, trap order, effect, or origin semantics. A valid
   Wasm module can still fail to preserve the Coda source contract.
4. **Place the proof record inside the emitted module.** Rejected because
   evidence is not executable semantics and would change the program's layout
   and artifact identity. Evidence belongs in an artifact section or sidecar.
5. **Validate only the final backend output.** Rejected because a failure in
   an early pass would be harder to attribute and could already have changed
   the source contract. Each transform pass has its own validation obligation.

**Related Files:** [translation-validation.md](../04-verification/translation-validation.md),
[pass-interface.md](../04-verification/pass-interface.md),
[semantics.md](../semantics.md),
[12-kernel.md](../../../../lyren/.x/spec/12-kernel.md),
[30-execution.md](../../../../lyren/.x/spec/30-execution.md),
[MASTER-LEDGER.md](../MASTER-LEDGER.md).

**References:** MASTER-LEDGER §13; `coda/.x/spec/semantics.md` pass
obligations; `lyren/.x/spec/12-kernel.md` translation certificates;
`lyren/.x/spec/30-execution.md` independent evidence.

## ADR-043: The cost model and optimization budgets are deterministic

**Status:** Accepted.

**Context:** Optimization choices must be reproducible. The Lyren layout
chapter requires optimization candidates to be compared with a deterministic
target cost: speed is compared by critical path and throughput, then deployed
bytes; size is compared by final deployed byte savings including helpers and
padding, then estimated cycles; ties use stable candidate identity. Elapsed
compilation time is not used to select a layout. The toolchain contract
requires development builds to favor function-local compilation and
reachability, release builds to use summary indexes and selected imports with
deterministic work and growth budgets, and size builds to prioritize
reachability and savings. Full LTO must be explicitly requested. A time limit
may abort but must not silently choose a different optimization. The artifact
contract requires a logical work and growth budget and a stable symbol order.

**Decision:** The cost model and optimization budgets are deterministic. Cost
comparisons use declared target cost inputs, not wall-clock measurements.
Candidates are compared by the priority fixed for the selected optimization
profile, and ties are broken by a stable candidate identity. Optimization
budgets are logical work and growth budgets, not elapsed time. A time limit
may abort a computation, but an aborted computation must not silently select a
different optimization result. The v1 pass set remains the closed set of
eleven passes. LTO is a build and link layer: it selects summaries and bodies
and a subset of the closed pass set under a deterministic budget, and it does
not add an IR transform pass. The build and link profiles are `dev`,
`release`, `size`, and `full`. `dev` uses function-local compilation and
reachability; `release` uses a summary index and selected bodies; `size`
prioritizes reachability and byte savings; `full` uses every reachable body
and is an explicit request. Summary reads are recorded separately from
imported body dependencies. A summary record contains the function signature,
effect set, resource contract, target feature set, exported roots, body
digest, summary digest, and cost-model inputs. A cache key includes the
cost-model inputs, the selected profile, the summary identity, and the
summary-read and body-dependency records. A build that cannot complete a
budget must report the failure rather than publish a different result.

**Rationale:** A cost model based on elapsed time or worker scheduling makes
the same input produce different code on different machines. A deterministic
budget lets a cold build, a warm build, and a post-eviction build produce the
same result. Recording summary reads separately from body dependencies lets a
consumer see whether an optimization needed a full body or only a signature.
Treating LTO as a build and link layer keeps the closed pass set and its proof
records stable while still allowing summary-based selection across units.

**Consequences:** The pass pipeline must record the cost-model inputs, the
selected profile, the budget, and the summary identity for each decision. The
cache must include those inputs. A pass must not use wall-clock time to choose
among candidates. A time limit may abort and report, but it must not publish a
different optimization. The build layer must expose the summary-read and
body-dependency records. The reachability roots are the entry, all exports,
address-taken functions, function pointers, Wasm table entries, external
linkage symbols, and external registration roots; an address-observable
function is not merged with another function on byte equality. Tests must
compare cold, warm, and post-eviction builds and must confirm that the output
is byte-identical.

**Rejected Alternatives:**

1. **Use wall-clock or elapsed compile time to choose a layout or an
   optimization.** Rejected because the same input could produce different
   output on a slower or busier host, and a time limit would silently change
   the result. The repository requires a deterministic cost model.
2. **Use profile-guided or nondeterministic measurements as the selection
   rule.** Rejected because a profile is a workload-dependent input, not a
   property of the module. A measurement may be reported, but it cannot
   replace a deterministic cost comparison.
3. **Use a single unbounded optimizer pass with no budget.** Rejected because
   an unbounded search can run for an unpredictable time and can make the
   result depend on resource availability. A logical budget bounds the work
   without changing the selection rule.
4. **Abort a time-limited pass and silently keep a different optimization.**
   Rejected because the published code would depend on the timeout. A timeout
   may abort, and the build must report the abort or keep the last checked
   body.

**Related Files:** [pass-interface.md](../04-verification/pass-interface.md),
[lowering-pipeline.md](../05-targets-and-abi/lowering-pipeline.md),
[sessions-and-caching.md](../06-sessions-and-ops/sessions-and-caching.md),
[lyren-and-b0-integration.md](../07-roadmap/lyren-and-b0-integration.md),
[24-layout.md](../../../../lyren/.x/spec/24-layout.md),
[31-cost.md](../../../../lyren/.x/spec/31-cost.md),
[34-artifacts.md](../../../../lyren/.x/spec/34-artifacts.md).

**References:** MASTER-LEDGER §13; `lyren/.x/spec/24-layout.md` cost and
candidate rules; `lyren/.x/spec/31-cost.md` cost queries;
`lyren/.x/spec/32-toolchain.md` optimization budgets;
`lyren/.x/spec/34-artifacts.md` logical work budget.

## ADR-044: The v1 pass pipeline is a closed set

**Status:** Accepted.

**Context:** The v1 pass set is closed and ordered: `verify`,
`fold-constants`, `simplify-arithmetic`, `dce`, `load-elimination`,
`block-fusion`, `inline`, `reachability`, `instruction-selection`,
`register-allocation`, and `layout-optimization`. Each transform pass has
the contract in ADR-041. A module may be processed by a subset selected by the
optimization profile, but the set of available passes and their identities are
fixed. Unknown required semantics must be rejected before optimization.

**Decision:** The v1 pass pipeline is the closed set of eleven passes listed
in MASTER-LEDGER §13. The pipeline begins with `verify`. Each transform pass
has the explicit contract from ADR-041. A profile may select a subset of the
transform passes, but it may not add a pass outside the closed set or change a
pass's semantics. A module that requires a pass or an optimization that the
implementation does not support is rejected or left unoptimized according to
the pass's failure policy, not silently accepted as if the pass ran. A pass
identity is stable and is part of the proof record. LTO is a build and link
layer, not a new pass: it selects summaries and bodies and a subset of the
closed set under a deterministic budget. The build and link profiles are
`dev`, `release`, `size`, and `full`; full LTO is an explicit request. A
summary read is recorded separately from a body dependency. A summary is not
trusted after its checker revision or its inputs change.

**Rationale:** A closed pass set makes the pipeline reproducible and lets a
proof record name a pass that a validator can recognize. It also keeps the
trusted checking surface finite. An extensible pass registry would allow an
unknown pass to change semantics without a corresponding validator, which
conflicts with the requirement to reject unknown required semantics before
optimization.

**Consequences:** The pipeline must run `verify` before any transform and must
record the pass identity in each proof record. A profile may skip a transform
only if the skip preserves the contract and the result is still validated. The
cache key must include the pass set and the profile. A pass that is not in the
closed set must be rejected as unknown. Tests must include a module that
requires an unknown pass or an unsupported optimization and must confirm that
it is rejected or reported, not silently accepted. The build and link layer
must record the selected profile, the budget, the summary identity, and the
summary-read and body-dependency distinction. The profile table is in
`07-roadmap/implementation-roadmap.md` section 7.11.

**Rejected Alternatives:**

1. **Allow a plugin or dialect pass registry.** Rejected because a plugin
   could introduce semantics that the verifier and translation validator do
   not understand. The v1 feature set must reject unknown required semantics before
   optimization.
2. **Use one large optimization pass with no named sub-passes.** Rejected
   because the proof record and the failure policy need a specific pass
   identity. A single pass would make it impossible to attribute a rewrite or
   to keep the last checked body for one optional transform.
3. **Make the pass set open but require every pass to register a
   validator.** Rejected because the registration mechanism itself would be a
   new extension point with its own trust and versioning rules. The v1 feature set
   fixes the pass set.
4. **Skip the initial verify pass when the module was produced by a trusted
   tool.** Rejected because the verifier must check the module it receives,
   and the translation validator must not trust a producer's assertion. The
   `verify` pass is the entry gate.

**Related Files:** [pass-interface.md](../04-verification/pass-interface.md),
[lowering-pipeline.md](../05-targets-and-abi/lowering-pipeline.md),
[sessions-and-caching.md](../06-sessions-and-ops/sessions-and-caching.md),
[lyren-and-b0-integration.md](../07-roadmap/lyren-and-b0-integration.md),
[implementation-roadmap.md](../07-roadmap/implementation-roadmap.md),
[static-verifier.md](../04-verification/static-verifier.md),
[semantics.md](../semantics.md),
[MASTER-LEDGER.md](../MASTER-LEDGER.md).

**References:** MASTER-LEDGER §13 and §15; `coda/.x/spec/semantics.md` pass
obligations; `lyren/.x/spec/32-toolchain.md` optimization budgets.

## ADR-045: Sessions and caching are architecture-level and content-addressed

**Status:** Accepted.

**Context:** The existing Wire v0 session provides start, reset, replace,
rebuild, emit, size, current, snapshot, save, and matches operations. It owns
a published module, counters, a fragment cache, and a rollback snapshot. A
failed update preserves the published module, counters, cache, and model. The
call target index is part of the cache key because dead-function removal can
renumber a call. A cache hit must produce byte-identical output to a cold
build. Eviction is deterministic, and active inputs, user outputs, lockfiles,
and bootstrap seeds are never evicted. The v1 contract adds target descriptor,
memory profile, features, query kind and schema, function identity and
signature, body identity, resolved call indices, options, and ordered input
observations to the key. Issue #76 asks for artifact compatibility and cache
eviction contracts.

**Decision:** Sessions and caching are architecture-level and
content-addressed. A session owns a published module, a fragment cache,
counters, and a rollback snapshot. A failed update preserves the published
module, counters, cache, and model. A cache key includes at least the 20
fields of `sessions-and-caching.md` section 8: wire version; target descriptor
and component identity; memory profile; features; query kind and schema;
compiler semantics; logical origin and package nominal identity/version;
module declaration identity; function identity and signature with effect rows,
allowances, and the resource contract; body identity; resolved call indices;
options including LTO profile and full-LTO flag; ordered input observations;
layout identity; proof or evidence identity; source edition; container and
section codec versions for kinds 1 through 14; internal ABI version and
record digest, ABI extension flags and `CABX` records; summary
identity with summary-read/body-import distinction; SCC identity and group
digest; and retention class. The GC, unwind, dynamic, debug, component, and
board metadata identities participate in the key. A call target index is part of the key. A cache
hit must produce byte-identical output to a cold build. Eviction
uses a deterministic rule; active inputs, user outputs, lockfiles, and
bootstrap seeds are never evicted. A cancelled or failed calculation cannot
overwrite a newer snapshot.

**Rationale:** A session is the unit of incremental compilation, and a cache
key is the unit of reuse. If a key misses a semantic input such as a target
descriptor, memory profile, feature, or resolved call index, a warm build can
differ from a cold build. The existing v0 session already demonstrates the
rollback and call-index rules; the v1 contract generalizes them to the new
module metadata.

**Consequences:** The session must validate every input before publication and
must keep the previous published state on failure. The cache must record
ordered observations and include them in the key. The cache must produce the
same bytes on a hit and on a cold build. Eviction must respect the protected
classes and must not delete a leased or pinned object. The artifact container
must keep its own identity and version negotiation separate from the Wire
version. Tests must cover rollback, renumbering, eviction, warm and cold
equality, and concurrent readers.

**Rejected Alternatives:**

1. **Use an ad hoc process-local cache keyed by a source path or a wall-clock
   stamp.** Rejected because a path is not a semantic identity and a timestamp
   is not stable across machines. The cache key must name the semantic inputs
   and the ordered observations.
2. **Evict active inputs, user outputs, lockfiles, or bootstrap seeds when
   disk pressure is high.** Rejected because eviction must not delete
   unreconstructible or user-owned data. The repository's artifact contract
   protects those classes.
3. **Publish a partially updated module when one function fails.**
   Rejected because a partial module would be a new published state that no
   caller validated. A failed update must preserve the previous state.
4. **Ignore resolved call indices in the cache key.** Rejected because
   dead-function removal can renumber a live call; the existing v0 session
   already includes the final call index for this reason.
5. **Treat a warm build as allowed to differ from a cold build.** Rejected
   because cache reuse must be observationally transparent. A difference would
   make the cache a source of nondeterminism.

**Related Files:** [sessions-and-caching.md](../06-sessions-and-ops/sessions-and-caching.md),
[versioning-and-security.md](../06-sessions-and-ops/versioning-and-security.md),
[session.md](../../../native/session.md),
[coda/README.md](../../../README.md),
[32-toolchain.md](../../../../lyren/.x/spec/32-toolchain.md),
[34-artifacts.md](../../../../lyren/.x/spec/34-artifacts.md),
[33-build.md](../../../../lyren/.x/spec/33-build.md).

**References:** MASTER-LEDGER §14; `coda/README.md` "Incremental sessions";
`coda/native/session.md` cache key and rollback;
`lyren/.x/spec/32-toolchain.md` incremental builds; issue
[#76](https://github.com/ubugeeei-prod/lyren/issues/76).

## ADR-046: Coda artifacts use LYRA 1.0 container sections; Wire v1 keeps its own reader

**Status:** Accepted.

**Context:** The LYRA 1.0 container is a development exchange artifact with a
48-byte header, a section table, and section kinds: 1 checked interface, 2
transparent definitions, 3 evidence, 4 IR, 5 code, 6 source map, 7
dependency observations, 8 GC metadata, 9 unwind metadata, 10 debug metadata,
11 component metadata, 12 board metadata, 13 dynamic metadata, and 14 ABI
extension records. The container does not replace the existing seed image, solver
command, IR wire format, or executable format readers. The master ledger maps
Coda artifacts to kind 4 for a Wire v1 binary module, kind 5 for a target
object or Wasm module, kind 6 for a source map, and kind 7 for dependency
observations. The container has its own version, digest, and limits. The
Lyren artifact contract says an untrusted hash does not certify a type, proof,
or executable, and remote native cache trust is not the default.

**Decision:** Coda artifacts use the LYRA 1.0 container. Kind 1 carries the
checked interface, kind 2 carries transparent definitions, kind 3 carries
evidence, kind 4 carries a Wire v1 binary module, kind 5 carries a target
object, Wasm module, or raw flash image, kind 6 carries a source map, kind 7
carries dependency observations, kinds 8 through 13 carry GC, unwind, debug,
component, board, and dynamic metadata, and kind 14 carries the ABI extension
records. The container does
not replace the Wire v1 reader: a consumer that needs the module reads the
kind 4 payload with the Wire v1 reader and verifies it before use. The
container's header, section table, digest, and version negotiation are checked
by the container reader; the Wire version and feature flags are checked by the
Wire reader. An artifact with an unknown required section or a bad digest is
rejected before decoding. Proof and evidence data stay in the artifact
container or a sidecar, not in the executable image.

**Rationale:** A container gives one indexed envelope for modules, code,
source maps, and dependency observations without forcing one binary format to
absorb all of them. Keeping the Wire reader separate preserves the Wire
version contract and lets a consumer verify the module independently of the
container. The mapping also keeps proof data out of executable sections.

**Consequences:** The container reader must check the header, section count,
section order, lengths, digests, and limits before decoding a payload. The
Wire reader must check the Wire version, features, and semantics after the
container extracts kind 4. A cache key must distinguish the container
identity from the Wire identity. An artifact must not put proof terms or
debug-only data into the executable sections. Tests must include an unknown
required section, a truncated section, a bad digest, and a valid artifact that
round-trips the Wire module.

**Rejected Alternatives:**

1. **Embed the Wire module only inside the container and remove the Wire
   reader.** Rejected because the container does not define Wire semantics,
   and a consumer would still need the Wire reader to verify the kind 4
   payload. The container is an envelope, not a replacement format.
2. **Replace the container with the Wire format and put code, source maps,
   and dependency observations in Wire sections.** Rejected because those
   data are not core executable semantics. Putting them in Wire would change
   the module format and would violate the separation between IR and artifact
   metadata.
3. **Trust the container digest as a certificate for the type, proof, or
   executable.** Rejected because a digest identifies bytes and cannot
   authenticate its own producer. A consumer must verify the payload or trust
   a local producer.
4. **Put debug and source maps in the core Wire v1 format.** Rejected because
   debug information is not part of the executable semantics and would change
   the module identity. Kind 6 carries it in the artifact.

**Related Files:** [versioning-and-security.md](../06-sessions-and-ops/versioning-and-security.md),
[sessions-and-caching.md](../06-sessions-and-ops/sessions-and-caching.md),
[wire-format.md](../02-ir-v1/wire-format.md),
[34-artifacts.md](../../../../lyren/.x/spec/34-artifacts.md),
[32-toolchain.md](../../../../lyren/.x/spec/32-toolchain.md),
[MASTER-LEDGER.md](../MASTER-LEDGER.md).

**References:** MASTER-LEDGER §14; `lyren/.x/spec/34-artifacts.md` container
1.0 and kinds; `lyren/.x/spec/32-toolchain.md` artifact reader and proof-only
data; issue [#76](https://github.com/ubugeeei-prod/lyren/issues/76).

## ADR-047: ELF64 is the first native object format; x86_64 and aarch64; static linking in v1

**Status:** Superseded by ADR-064.

**Context:** The Lyren toolchain contract says to write ELF64 directly first;
relocatable ELF, Mach-O, and PE/COFF are follow-on targets. The v1 target set
includes `x86_64-unknown-linux-gnu`, `aarch64-unknown-linux-gnu`,
`x86_64-unknown-none`, and `aarch64-unknown-none`, all with ELF64 and
little-endian encoding. The target descriptor has `object_format`, `reloc_model`,
and `code_model` fields; v1 supports `static` relocation and `small` code
model. The native profile 1 uses Linux x86-64, little-endian, System V AMD64
LP64. Issue #75 asks for external ABI, target layout, and Wasm component
boundaries.

**Decision:** ELF64 is the first native object format in Wire v1. The v1
supported native triples are x86_64 and aarch64 for Linux GNU and bare-metal
`none`, all with ELF64 object format and little-endian encoding. The v1
relocation model is `static`, and the v1 code model is `small`. Mach-O and
PE/COFF are future target profiles. A v1 native backend writes ELF64 directly
and does not require a system linker, libc, CRT, or a host compiler. A target
descriptor for a supported native triple must declare the matching object
format, endianness, pointer width, and calling conventions. A module that
requests an unsupported object format or relocation model is rejected.

**Rationale:** The repository already produces static Linux x86-64 ELF for
the B0 native prototype and requires ELF64 to be first. Limiting v1 to ELF64
and static relocation keeps the first backend small and testable, and it
matches the freestanding and no-libc distribution contract. Mach-O and PE/COFF
have different symbol decoration, relocation, and section rules and are
better handled as later target profiles.

**Consequences:** The backend must emit ELF64 headers, sections, symbols, and
relocations for the selected triple. The verifier must check the target
triple (V700), object format (V714), relocation model (V715), code model
(V716), endianness (V701), pointer width (V702), and target ABI (V718). The
target descriptor must be part of the module identity and cache key. A module
that requests dynamic linking or a non-static relocation model is rejected in
v1. Tests must check ELF headers, entry behavior, and the absence of
unexpected dynamic dependencies.

**Rejected Alternatives:**

1. **Make Wasm the first native format and defer ELF64.** Rejected because
   the repository explicitly says to write ELF64 first and because the native
   B0 path already emits static Linux x86-64 ELF. Wasm remains a target
   profile, not the first native object format.
2. **Implement Mach-O and PE/COFF in v1.** Rejected because their symbol
   decoration, relocation, section, and startup rules differ from ELF64 and
   would expand the first backend. They are future target profiles.
3. **Support dynamic linking in v1.** Rejected because dynamic linking
   requires a loader, a runtime, and an ABI that the freestanding contract does
   not provide. The v1 relocation model is static.
4. **Emit a relocatable object first and require a system linker.** Rejected
   because the native profile is expected to produce standalone executables
   without a host linker. A relocatable-first design would make the first
   target depend on external tooling.

**Related Files:** [backend-elf64.md](../05-targets-and-abi/backend-elf64.md),
[target-descriptor.md](../05-targets-and-abi/target-descriptor.md),
[abi-and-calling-convention.md](../05-targets-and-abi/abi-and-calling-convention.md),
[32-toolchain.md](../../../../lyren/.x/spec/32-toolchain.md),
[35-abi.md](../../../../lyren/.x/spec/35-abi.md),
[MASTER-LEDGER.md](../MASTER-LEDGER.md).

**References:** MASTER-LEDGER §9.1, §11; `lyren/.x/spec/32-toolchain.md`
"ABI and storage formats"; `lyren/.x/spec/35-abi.md` native profile; issue
[#75](https://github.com/ubugeeei-prod/lyren/issues/75).

## ADR-048: Wasm Core, WASI Preview 1, and Component are target profiles; Wasm is not the IR

**Status:** Accepted.

**Context:** The v1 target set includes `wasm32-unknown-unknown`,
`wasm32-wasi`, and `wasm32-component`. The target descriptor has a
`wasm_profile` field with values `core32`, `wasi_preview1`, and `component`.
The Lyren ABI chapter defines Core32 with 32-bit offsets and linear memory,
Preview 1 with explicit `wasi_snapshot_preview1` imports, and Component with a
version-locked WIT world, Canonical ABI, and resource and borrow rules. The
toolchain contract says Wasm Core uses numeric signatures and linear memory,
and component and WASI contracts are specified separately. The Coda Wasm v1
emitter already exists for Wire v0. Issue #75 asks for Wasm Core versus
Component/WASI boundaries.

**Decision:** Wasm is a target profile, not the internal representation.
Wire v1 keeps typed SSA and an explicit CFG. The v1 Wasm target profiles are
Core32 (`wasm32-unknown-unknown`), WASI Preview 1 (`wasm32-wasi`), and
Component (`wasm32-component`). A module
declares the profile in its target descriptor. A Core32 module uses numeric
signatures and linear memory. A Preview 1 module uses explicit
`wasi_snapshot_preview1` imports and does not get an implicit WASI capability.
A Component module uses a version-locked WIT world and Canonical ABI; the
backend must validate lifted and lowered values, realloc and post-return
functions, and borrow and resource lifetimes. Async component proposals and
memory64 are outside the v1 profile. The v1 backend emits the component with
its WIT world and Canonical ABI. The component identity is the target
descriptor digest plus the WIT world content digest, the WIT world version,
and the Canonical ABI revision. A Preview 1 module must not silently fall back
to Core32 or to a different WASI profile.

**Rationale:** Wasm's stack machine and structured control flow are a target
contract, not the semantics Coda needs for verification. Keeping Wasm as a
profile lets the core check memory tokens and traps independently of Wasm
validation. Separate Core32, Preview 1, and Component profiles prevent a
module from assuming host capabilities that its target does not declare.

**Consequences:** The verifier must check the Wasm profile (V713), target
triple (V700), object format (V714), and target features (V711). The backend
must lower the verified CFG to Wasm structured control flow and must preserve
trap order and memory profile. The component backend implements the
Canonical ABI and the version-locked WIT world. A module must not use an
undeclared host import. The Wasm validator is an independent target check,
not a replacement for Coda translation validation. Tests must cover Core32,
Preview 1, a component profile, and a rejected unsupported profile.

**Rejected Alternatives:**

1. **Use Wasm as the internal representation and skip a separate Coda IR.**
   Rejected because Wasm's stack machine and structured control flow cannot
   express the Coda memory token, linear state, and trap contract directly,
   and Wasm validation does not check those source properties.
2. **Support only Wasm Core32 and reject WASI and Component.** Rejected
   because the repository defines separate WASI Preview 1 and Component
   profiles and issue #75 asks for their boundaries. Core32 alone would not
   cover the host-capability cases.
3. **Make Component the first Wasm profile.** Rejected because Component
   requires a WIT world, Canonical ABI, resource identities, and realloc and
   post-return functions. Core32 and Preview 1 are simpler and already have
   concrete contracts.
4. **Let a Preview 1 module use any WASI import implicitly.** Rejected because
   the target profile must declare its host capabilities. A silent fallback or
   an undeclared import would make the module depend on a host service that
   the target descriptor does not name.
5. **Treat Wasm validation as sufficient translation validation.** Rejected
   because Wasm validation checks target types and stacks, not the Coda
   source's memory token, trap order, or effects.

**Related Files:** [backend-wasm.md](../05-targets-and-abi/backend-wasm.md),
[target-descriptor.md](../05-targets-and-abi/target-descriptor.md),
[abi-and-calling-convention.md](../05-targets-and-abi/abi-and-calling-convention.md),
[35-abi.md](../../../../lyren/.x/spec/35-abi.md),
[32-toolchain.md](../../../../lyren/.x/spec/32-toolchain.md),
[MASTER-LEDGER.md](../MASTER-LEDGER.md).

**References:** MASTER-LEDGER §9.1 and §11; `lyren/.x/spec/35-abi.md`
WebAssembly profiles; `lyren/.x/spec/32-toolchain.md` Wasm Core and component
boundary; issue [#75](https://github.com/ubugeeei-prod/lyren/issues/75).

## ADR-049: Mach-O and PE/COFF are future target profiles

**Status:** Superseded by ADR-064.

**Context:** The v1 target set lists `x86_64-apple-darwin`,
`aarch64-apple-darwin`, `x86_64-pc-windows-msvc`, and
`aarch64-pc-windows-msvc` as future targets with Mach-O or COFF object formats.
The Lyren toolchain contract says ELF64 is first and Mach-O and PE/COFF are
follow-on targets. The target descriptor has object format values `elf64`,
`macho64`, `coff64`, `wasm`, and `none`. The v1 target set is closed; other
triples are rejected with V700. The backend-future file is the design home for
these profiles.

**Decision:** Mach-O and PE/COFF targets are future target profiles, not v1
supported targets. The v1 target set includes them only as recognized future
triples in the target table; a v1 module that requests one is rejected with
V700 or V714 until a later specification and backend define the profile. The
design for their object formats, symbol decoration, relocation, and entry
conventions lives in `backend-future.md`. A v1 backend must not map a Mach-O
or COFF request onto ELF64 silently.

**Rationale:** Mach-O and PE/COFF have different symbol naming, section
layout, relocation, and startup conventions. Treating them as future profiles
keeps the first ELF64 backend small and avoids claiming support before the
object format and ABI are specified. The target table still records the
intended direction so that the target namespace is stable.

**Consequences:** The verifier must reject an unsupported triple (V700) and
an unsupported object format (V714). The target descriptor may recognize a
future triple, but a v1 module cannot use it as a supported target. A backend
must not emit Mach-O or COFF in v1. Tests must include a future triple that is
rejected and an ELF64 module that is accepted.

**Rejected Alternatives:**

1. **Support Mach-O and PE/COFF in v1.** Rejected because their object-format,
   symbol, relocation, and startup rules are distinct from ELF64 and would
   expand the first backend. The repository marks them as follow-on targets.
2. **Remove future target names from the target table.** Rejected because the
   repository records the intended direction and the closed target namespace.
   Keeping the names as future entries avoids a later namespace change.
3. **Map a Mach-O or COFF request to ELF64.** Rejected because the object
   format, symbol decoration, and ABI are not interchangeable. A silent map
   would produce an executable that the target cannot load.
4. **Require a host linker to produce Mach-O or COFF from ELF64.** Rejected
   because the v1 native contract writes the object format directly and does
   not require a host toolchain. A conversion path would be a separate
   profile.

**Related Files:** [backend-future.md](../05-targets-and-abi/backend-future.md),
[target-descriptor.md](../05-targets-and-abi/target-descriptor.md),
[backend-elf64.md](../05-targets-and-abi/backend-elf64.md),
[32-toolchain.md](../../../../lyren/.x/spec/32-toolchain.md),
[MASTER-LEDGER.md](../MASTER-LEDGER.md).

**References:** MASTER-LEDGER §9.1 and §11; `lyren/.x/spec/32-toolchain.md`
"ABI and storage formats"; `lyren/.x/spec/35-abi.md` binding and target
selection; issue [#75](https://github.com/ubugeeei-prod/lyren/issues/75).

## ADR-050: B0 is the seed image and executor; C0 owns syntax, typing, and ELF; Coda is the optional main backend

**Status:** Accepted.

**Context:** The Lyren bootstrap has B0, S0, and C0 stages. B0 is a small,
readable seed instruction image executed by the small seed executor. It
validates a bounded instruction image before execution and checks integer
operations, calls, branches, storage, stream I/O, and fuel. C0 is the Lyren
compiler for the S0 subset and, under design 17.1, owns syntax, type checking,
and ELF output. The first C0 image came from a temporary Rust transcription
whose host tool is not in the checkout; the independent audit of that first
translation is issue #8. The B0 native lowerer in this checkout is the
separate B0 native path, not the design 17.1 C0 ELF path. C1 through C3 are
planned language stages. Lyren's self-host is contained in `lyren/` and does
not pass through Coda. Coda is a standalone IR and an optional backend that
becomes the main backend after bootstrap. Issue #16 lowers checked runtime
terms to Coda, and issue #17 extends Coda beyond single-block i32. A fixed
point is reproducibility evidence, not correctness evidence.

**Decision:** B0 is the bootstrap seed instruction image and the seed executor
contract. C0 owns syntax, type checking, and ELF output for its S0 subset. The
B0 native lowerer is a separate B0 native path for bootstrap and comparison;
it is not the C0 ELF path and not the Coda backend. Coda is an optional backend
for C0 through C3 that becomes the target main backend for ordinary programs
after bootstrap. Wire v1 implementation and that routing wait until the Lyren
compiler handles enough syntax. The Coda tools are written in Lyren and built
by the Lyren compiler, but the Coda verifier, pass pipeline, and target contracts are
independent of the implementation language and of B0. Coda is not a required
dependency of the bootstrap chain. A migration from B0 to Coda must preserve
the B0 observables, including exit status, output, traps, and divergence, and
must not silently replace the bootstrap path before Coda has independent
evidence. The first C0 image provenance is recorded, and a fixed point is
reported as reproducibility only.

**Rationale:** The bootstrap path must be small, reproducible, and independent
of the compiler it builds. Design 17.1 separates the seed executor, the C0
compiler and ELF writer, and the optional backend so that each has one
contract. Keeping Coda as an optional backend until it has independent
evidence lets the bootstrap chain remain self-contained, while the separate
B0 native path remains available for comparison and handoff. Treating the
fixed point as reproducibility avoids claiming that a byte-identical rebuild
proves the translating program correct.

**Consequences:** The bootstrap documentation and tests must keep the B0 seed
image, the C0 rebuild and ELF output, and the separate B0 native path distinct
from Coda tests. Coda must not be required to build the seed or the first
driver. The first C0 image provenance and the independent audit are recorded
with the bootstrap evidence. A Coda backend must be compared with B0 on shared
observables before it becomes the default. The roadmap must place Coda after
the B0 bootstrap and after the IR extension work, and the integration plan
must keep the design 17.1 responsibility split. A migration must record the
first generation, the expected representation changes, and the audit result.

**Rejected Alternatives:**

1. **Replace B0 with Coda immediately.** Rejected because the bootstrap chain
   needs a small, reproducible seed and an independently audited first image.
   Replacing it before Coda has equivalent evidence would make the bootstrap
   depend on the new compiler.
2. **Require the Coda backend to build Coda from the start.** Rejected
   because Coda is a set of Lyren programs. Its first build needs a Lyren
   compiler that works without Coda; requiring the Coda backend there would
   create a circular dependency. The repository requires a fixed point to
   check reproducibility, not correctness.
3. **Make B0 the Coda IR or reuse the B0 verifier for Coda.** Rejected because
   B0 is a bounded stack image with different operations, limits, and
   semantics. Sharing a verifier would conflate two contracts and would not
   give Coda typed SSA, memory tokens, or target metadata.
4. **Let the B0 native lowerer own the C0 ELF output path.** Rejected because
   design 17.1 assigns syntax, type checking, and ELF output to C0. The B0
   native path is separate and is retained for bootstrap and comparison.
5. **Treat the fixed point as correctness evidence.** Rejected because a
   byte-identical rebuild can reproduce a shared error. Correctness evidence
   is the independent verifier, the reference interpreter, differential tests,
   negative cases, target validators, ABI peer runs, and the independent audit
   of the first image.

**Related Files:** [lyren-and-b0-integration.md](../07-roadmap/lyren-and-b0-integration.md),
[implementation-roadmap.md](../07-roadmap/implementation-roadmap.md),
[32-toolchain.md](../../../../lyren/.x/spec/32-toolchain.md),
[33-build.md](../../../../lyren/.x/spec/33-build.md),
[coda/README.md](../../../README.md),
[39-open.md](../../../../lyren/.x/spec/39-open.md),
[MASTER-LEDGER.md](../MASTER-LEDGER.md).

**References:** MASTER-LEDGER §16; `lyren/.x/spec/32-toolchain.md`
"Repository and bootstrap stages" and "Lowering and Coda";
`lyren/.x/spec/33-build.md` bootstrap exit criteria; `coda/README.md`
future-work paragraph; issues
[#8](https://github.com/ubugeeei-prod/lyren/issues/8),
[#16](https://github.com/ubugeeei-prod/lyren/issues/16), and
[#17](https://github.com/ubugeeei-prod/lyren/issues/17).

## ADR-051: Coda does not depend on Lyren proof terms; Lyren erases evidence before lowering

**Status:** Accepted.

**Context:** The Lyren toolchain contract requires checking names, types,
evidence, usage, effects, and lifetime obligations before erasure; keeping
transparent computation available where conversion reads it; erasing
irrelevant evidence; specializing known dictionaries; and lowering runtime
values, explicit cleanup paths, and closures into an independently verifiable
IR. Other front ends must be able to use Coda without a Lyren installation or
Lyren proof terms. The Lyren kernel chapter requires a translation certificate
for each lowering pass. Issue #16 requires erasing only proven irrelevant
terms, computing layouts, lowering through a single adapter, comparing
execution with a reference evaluator, and preserving independent IR builds.

**Decision:** Coda does not depend on Lyren proof terms. Lyren checks names,
types, evidence, usage, effects, and lifetime obligations before lowering and
erases evidence that is computationally irrelevant. It specializes known
dictionaries and lowers runtime values, explicit cleanup paths, and closures.
The lowering produces Wire v1, a Coda certificate, a declared assumption, or
an explicit runtime check; it does not pass a Lyren proof term into the
executable semantics. The Coda verifier independently checks the module it
receives. A fact that Coda needs for optimization or validation must be
represented in a Coda contract that the verifier can check. Coda translation
validation covers the Coda passes and Coda target lowering; it does not
validate the Lyren-to-Coda adapter. The adapter has separate obligations: a
differential comparison with the Lyren reference evaluator, an independent IR
build, a proof or observation record, an erasure check, a layout and ABI check,
and a source-level negative corpus. The Coda verifier does not check source
ownership, borrowing, source linearity, drop order, nominal type identity, or
the source effect row.

**Rationale:** A proof term that the backend cannot check is an unverified
assumption. Erasing evidence before lowering keeps the executable IR small and
lets the Coda verifier check only the runtime contract. Specializing known
dictionaries and lowering runtime values preserves the behavior that the
source language needs without carrying source types into the backend. This is
also what allows non-Lyren front ends to use Coda.

**Consequences:** The Lyren-to-Coda adapter must be the single place where
checked Lyren terms become Wire v1. It must preserve evaluation order,
failure, divergence, cleanup, and resource bounds. Coda must not read Lyren
proof terms or require a Lyren installation. Tests must compare the Coda
execution with the Lyren reference evaluator on the same inputs and must
distinguish unsupported inputs from rejection, trap, and divergence. The
lowering record must state the erased evidence and the remaining Coda
obligations. The adapter validation record must name the erased evidence, the
retained obligations, the source effect row, the Coda declaration, the target
descriptor, the memory profile, the feature set, the layout revision, the
resource contract, and the checker revision. A Coda runtime trap is a defense,
not a source ownership proof. An assumption is not reported as a proof. The
exit criterion for Coda as Lyren's backend requires both the Coda verifier
evidence and the adapter validation evidence.

**Rejected Alternatives:**

1. **Pass Lyren proof terms into Coda and let the backend recheck them.**
   Rejected because Coda would depend on Lyren's type system and proof terms,
   and other front ends could not use the same backend. It also moves proof
   checking into the execution IR.
2. **Reconstruct Lyren source types from Coda types during optimization.**
   Rejected because Coda is an erased IR and does not carry source types,
   regions, or evidence. Reconstruction would be ambiguous and would make the
   optimizer depend on a specific front end.
3. **Trust a Lyren "checked" flag and skip Coda verification.** Rejected
   because the lowered module can contain a malformed state flow, an invalid
   origin, or an invalid target operation. Coda must check the module it
   receives.
4. **Lower source constructs such as dictionaries and evidence as ordinary
   runtime values.** Rejected because it would keep source-language constructs
   in the backend and would make the erased representation larger. Known
   dictionaries are specialized and irrelevant evidence is erased.

**Related Files:** [32-toolchain.md](../../../../lyren/.x/spec/32-toolchain.md),
[10-elaboration.md](../../../../lyren/.x/spec/10-elaboration.md),
[12-kernel.md](../../../../lyren/.x/spec/12-kernel.md),
[41-semantics.md](../../../../lyren/.x/spec/41-semantics.md),
[translation-validation.md](../04-verification/translation-validation.md),
[lyren-and-b0-integration.md](../07-roadmap/lyren-and-b0-integration.md),
[semantics.md](../semantics.md),
[MASTER-LEDGER.md](../MASTER-LEDGER.md).

**References:** MASTER-LEDGER §1 and §13; `lyren/.x/spec/32-toolchain.md`
"Lowering and Coda"; `lyren/.x/spec/10-elaboration.md` erasure and relevance;
`lyren/.x/spec/12-kernel.md` translation certificates; issue
[#16](https://github.com/ubugeeei-prod/lyren/issues/16).

## ADR-052: Debug information and source maps live in artifact sections, not core Wire v1

**Status:** Superseded by ADR-064.

**Context:** Wire v1's core semantics includes types, instructions, blocks,
memory state, traps, target descriptors, and limits. Debug information is not
part of the executable semantics. The artifact container has kind 6 for
source maps and kind 10 for debug metadata. The toolchain contract says proof terms, package indexes, and
compiler state must not be included in ordinary executables, and debug or
unwind metadata may be removed only when the selected profile permits it. The
Lyren inspection chapter requires source correspondence and stable
correspondence through erasure and optimization.

**Decision:** Debug information and source maps live in artifact sections, not
in the core Wire v1 format. A Coda artifact carries source maps in kind 6 and
dependency observations in kind 7. The Wire v1 module does not contain debug
information, source names, or source locations as executable semantics. A
compiler may keep source correspondence in a sidecar or artifact section, and
it may use that information for diagnostics and inspection. Debug metadata
must not change the module's execution, trap behavior, or memory layout.

**Rationale:** Debug data is large, optional, and often target-specific. If it
were part of the core module, it would change module identity and would make
every reader decode data that it may not need. Keeping it in an artifact
section lets a consumer load it on demand and lets a size build omit it when
the profile permits. It also keeps the executable image free of proof and
compiler state.

**Consequences:** The Wire v1 reader must not require debug data. The
artifact reader must load kind 6 only when a query asks for it and must check
its limits and digest. The writer must not put debug data into executable
sections. A pass may remove debug metadata when the selected profile permits,
but it must not change the source correspondence of a retained observation
without recording the change. Tests must include a module compiled with and
without a source map and must confirm that execution is identical.

**Rejected Alternatives:**

1. **Put debug information in the core Wire v1 module.** Rejected because it
   would change the module identity and would force every reader to decode
   optional data. Debug information is not executable semantics.
2. **Strip all debug information and forbid source maps.** Rejected because
   inspection, diagnostics, and source correspondence require a way to map
   emitted code to source. The artifact container provides that way.
3. **Embed DWARF or another target debug format in the executable image.**
   Rejected because the executable image must not carry proof, compiler state,
   or optional debug data unless a selected profile explicitly permits it.
   The artifact section is the default.
4. **Let debug metadata change optimization choices.** Rejected because debug
   data is not a semantic input. An optimization must be selected by the
   deterministic cost model, not by whether debug information is present.

**Related Files:** [versioning-and-security.md](../06-sessions-and-ops/versioning-and-security.md),
[wire-format.md](../02-ir-v1/wire-format.md),
[34-artifacts.md](../../../../lyren/.x/spec/34-artifacts.md),
[24-layout.md](../../../../lyren/.x/spec/24-layout.md),
[semantics.md](../semantics.md),
[MASTER-LEDGER.md](../MASTER-LEDGER.md).

**References:** MASTER-LEDGER §1 and §14; `lyren/.x/spec/34-artifacts.md`
kind 6 source maps, kind 10 debug metadata, and kind 7 dependency observations; `lyren/.x/spec/32-toolchain.md`
executable contents and debug metadata; `lyren/.x/spec/24-layout.md`
proof-only data outside the deployed image.

## ADR-053: Untrusted input is verified before execution; no remote cache trust; explicit sandbox boundaries

**Status:** Accepted.

**Context:** A Coda module or artifact may come from an untrusted source. The
verifier must reject malformed input before execution, and a rejection has no
trace. The artifact contract says an untrusted hash does not certify a type,
proof, or executable, and remote native cache trust is not the default. A
consumer needs independent checking or a trusted local producer. The
execution chapter requires a safe well-typed program to have no undefined
execution under declared environment assumptions and requires unsupported
models to be rejected rather than treated as success. The freestanding and
target contracts define explicit external assumptions.

**Decision:** Untrusted input is verified before execution. A reader checks
the wire format, version, features, limits, and structure; the verifier checks
the semantic contract; only a verified module may execute or optimize. A
remote cache is not trusted by default, and a content digest is not a
certificate for a type, proof, or executable. A consumer must independently
check the payload or trust a local producer. Sandbox boundaries are explicit:
an external call, an import, a device access, or a host capability must be
declared, and an operation outside the declared boundary is rejected.
Unsupported models and exhausted exploration are reported as unsupported or
inconclusive, not as success.

**Rationale:** A digest identifies bytes but cannot authenticate the producer
or the meaning of the bytes. Verification before execution keeps a malformed
module from reaching a backend or an interpreter. Explicit sandbox boundaries
make the assumptions of a module inspectable and prevent a hidden host service
from becoming an undeclared dependency.

**Consequences:** The verifier must run before execution and must report a
rejection without a trace. The artifact reader must verify the digest and the
payload, and the consumer must still check the Wire module. A remote cache
must not be trusted without an independent check or a local trust decision.
The target descriptor and module contract must declare imports and external
effects. The interpreter must report unsupported models separately from
program failure. Tests must include an untrusted artifact with a valid digest
but an invalid module, an undeclared import, and a sandbox violation.

**Rejected Alternatives:**

1. **Trust a content digest as a certificate for the payload's type, proof,
   or executable.** Rejected because a digest authenticates bytes, not
   meaning, and a digest cannot authenticate its own implementation. A
   consumer must check the payload or trust a local producer.
2. **Execute a module before verification to save time.** Rejected because a
   malformed module could mutate state, trap in an uncontrolled way, or reach
   an operation that the verifier would have rejected. Verification precedes
   execution.
3. **Trust remote native caches by default.** Rejected because a remote cache
   is an untrusted input. The artifact contract requires independent checking
   or a trusted local producer.
4. **Rely on the host sandbox alone to enforce capability boundaries.**
   Rejected because the module contract must declare its imports and effects,
   and a host sandbox does not make an undeclared capability visible to the
   verifier. Both the module contract and the host boundary are needed.

**Related Files:** [versioning-and-security.md](../06-sessions-and-ops/versioning-and-security.md),
[sessions-and-caching.md](../06-sessions-and-ops/sessions-and-caching.md),
[static-verifier.md](../04-verification/static-verifier.md),
[30-execution.md](../../../../lyren/.x/spec/30-execution.md),
[34-artifacts.md](../../../../lyren/.x/spec/34-artifacts.md),
[semantics.md](../semantics.md).

**References:** MASTER-LEDGER §10, §14; `lyren/.x/spec/30-execution.md`
checked execution and trust manifest; `lyren/.x/spec/34-artifacts.md`
untrusted hash and remote cache; `coda/.x/spec/semantics.md` verification
before execution.

## ADR-054: Testing uses a reference interpreter, differential tests, and negative verifier cases

**Status:** Accepted.

**Context:** Wire v0 has an existing verifier, a scalar execution contract, a
Wasm emitter, native sessions, and exact fixtures. The v1 graph and memory
rules have specification cases but no executable runner in the current
checkout. The execution contract says a bounded interpreter charges one unit
before each transition and that a fuel stop, host stack exhaustion, or engine
limit is inconclusive for mathematical divergence. A verifier rejection
precedes execution and has no trace. The test protocol requires an independent
oracle, reproducible replay, and separate categories for rejection, trap,
crash, timeout, and unsupported input. The reference interpreter models the
thread scheduler, channels, futures, handlers, GC, exceptions, and dynamic
loading; a run that depends on an unsupported schedule, blocking model,
executor, collector, ABI, or dynamic loader is
`Inconclusive(unsupported_model)`.

**Decision:** Wire v1 testing uses a reference interpreter, differential tests,
and negative verifier cases. The reference interpreter implements the
operational semantics and reports rejection, trap, divergence, timeout, and
unsupported input as distinct outcomes. The reference interpreter models the
explicit scheduler and reports `Inconclusive(unsupported_model)` for a run
that depends on a schedule, synchronization protocol, executor, collector,
ABI, or dynamic loader it does not model; an inconclusive run is not counted
as a pass, a trap, or a divergence.
Differential tests compare the reference interpreter with a backend or with
the v0 path where the programs overlap. Negative verifier cases cover each
V-code family and confirm that the module is rejected before execution. The
Lyren-to-Coda adapter is a separate validation layer with its own differential
comparison, independent IR build, erasure check, layout and ABI check, and
source-level negative corpus. Tests compare semantic observations, not
diagnostic wording; a code and a byte offset may be checked where the contract
fixes them. A bounded run that stops on fuel is reported as inconclusive, not
as divergence. Tests must be reproducible from a clean input and must not
depend on wall-clock time.

**Rationale:** A reference interpreter gives an independent oracle for the
semantics and catches a backend that emits valid but wrong code. Negative
verifier cases confirm that the verifier rejects malformed modules instead of
letting them reach execution. Differential tests compare two implementations
of the same contract, which is stronger than a single golden output. The
outcome categories prevent a timeout or a rejected module from being counted
as a passing trap.

**Consequences:** The test suite must include valid programs, rejected
modules, trapping programs, divergent programs, and unsupported inputs. It
must record the target, profile, features, memory profile, and input
observations. A differential test must use the same input and the same
observable definition for both paths. A negative test must assert the V code
or the rejection category, not a free-form message. A fuel-limited run must be
reported as inconclusive. A run with an unsupported schedule or model must be
reported as `Inconclusive(unsupported_model)`, not as a successful execution. The test
runner must not depend on a specific diagnostic wording. The adapter
validation layer records its own observations and negative cases; a Coda
verifier acceptance alone is not adapter validation evidence.

**Rejected Alternatives:**

1. **Test only positive programs.** Rejected because a verifier that accepts
   malformed modules would pass a positive-only suite. Negative verifier cases
   are required to check rejection before execution.
2. **Use only the Wasm validator as the oracle.** Rejected because the Wasm
   validator checks target types and stacks, not the Coda source contract.
   A reference interpreter and differential tests are needed.
3. **Compare exact diagnostic text as the semantic oracle.** Rejected because
   the repository treats diagnostic wording as unfrozen. The code and the
   rejection-versus-trap distinction are the semantic oracle.
4. **Treat a fuel stop or host limit as a proof of divergence.** Rejected
   because the execution contract says those stops are inconclusive for
   mathematical divergence. A separate bounded-execution category is required.
5. **Run only a single implementation without an independent oracle.**
   Rejected because the same bug could appear in the interpreter and the
   backend. A differential test and an independent reference are stronger.

**Related Files:** [operational-semantics.md](../04-verification/operational-semantics.md),
[static-verifier.md](../04-verification/static-verifier.md),
[translation-validation.md](../04-verification/translation-validation.md),
[lyren-and-b0-integration.md](../07-roadmap/lyren-and-b0-integration.md),
[normative-v0.md](../01-wire-v0/normative-v0.md),
[30-execution.md](../../../../lyren/.x/spec/30-execution.md),
[32-toolchain.md](../../../../lyren/.x/spec/32-toolchain.md),
[semantics.md](../semantics.md).

**References:** MASTER-LEDGER §13; `coda/.x/spec/semantics.md` scalar
execution and pass obligations; `lyren/.x/spec/30-execution.md` replay and
observation categories; `lyren/.x/spec/32-toolchain.md` test protocol.

## ADR-055: v0-to-v1 migration is explicit; v0 semantics are preserved and never silently upgraded

**Status:** Accepted.

**Context:** Wire v0 is frozen and has its own reader, P1-P9 diagnostics,
single-block i32 semantics, sessions, and Wasm v1 emitter. Wire v1 is a new
format with typed SSA, explicit CFG, memory, traps, and target metadata. The
existing v0 modules, sessions, and fixtures must remain usable. A v1 reader
may expose a separate v0 compatibility mode, but it must not silently upgrade
v0 semantics to v1 semantics. The master ledger says a v0 reader must never
accept a v1 module as v0. Issue #76 requires a migration policy and
compatibility observations.

**Decision:** Migration from Wire v0 to Wire v1 is explicit. A v0 module
remains a v0 module until a migration tool produces a v1 module and records
the migration. The migration preserves v0 observable behavior: modulo 2^32
arithmetic, call arity and recursion, exports, the return value, the v0
failure behavior, and the v0 diagnostics where a v0 consumer is used. The
migration maps each v0 function to a v1 function with typed SSA values,
explicit control flow, and the corresponding function signature. A v1 reader
may provide a separate v0 compatibility mode, but that mode must produce v0
semantics and P-code diagnostics, not v1 semantics. There is no automatic
in-place upgrade, no silent reader selection, and no silent acceptance of a v0
module as v1. The original v0 module remains usable after migration.

**Rationale:** A silent upgrade would change the program's meaning and its
error codes. It would also make a v0 test or artifact depend on which reader
opened it. An explicit migration gives the producer a chance to check the
translation and gives a consumer a clear version boundary. Keeping the
original v0 module available supports comparison and rollback.

**Consequences:** The migration tool must be deterministic and must record the
source and target versions, the target descriptor, the memory profile, and
any unsupported v0 construct. A v1 reader must reject a v0 module as v1 unless
the caller explicitly selects the v0 compatibility mode. The cache key must
include the wire version, so a v0 and a v1 module cannot collide. Tests must
compare the v0 and migrated v1 observations on the same inputs, including
modulo arithmetic, forward calls, recursion, and failure cases. A migration
must not claim to add memory or control-flow semantics that the v0 module did
not have.

**Rejected Alternatives:**

1. **Upgrade v0 modules in place when a v1 reader opens them.** Rejected
   because the module's version, error namespace, and semantics would change
   without the producer's knowledge. The migration must be explicit.
2. **Use one reader that auto-detects v0 or v1 from the input.** Rejected
   because auto-detection would make the accepted language depend on the
   reader's heuristics and could accept a malformed module under the wrong
   contract. The caller must select the version.
3. **Drop v0 support after v1 is available.** Rejected because v0 is frozen
   and has existing tests, sessions, and artifacts. Dropping it would remove
   the baseline and break existing consumers.
4. **Preserve v0 semantics by treating a v0 module as a v1 subset.** Rejected
   because v0 has different limits, diagnostics, and error behavior. A v1
   subset would silently change the observable contract.
5. **Migrate only the successful modules and reject the rest without a
   record.** Rejected because an unsupported construct must be reported with
   its source and reason, and a rejected migration must leave the original v0
   module usable.

**Related Files:** [v0-to-v1-migration.md](../01-wire-v0/v0-to-v1-migration.md),
[normative-v0.md](../01-wire-v0/normative-v0.md),
[coda/README.md](../../../README.md),
[semantics.md](../semantics.md),
[34-artifacts.md](../../../../lyren/.x/spec/34-artifacts.md),
[MASTER-LEDGER.md](../MASTER-LEDGER.md).

**References:** MASTER-LEDGER §1 and §16; `coda/README.md` "Wire format v0";
`coda/.x/spec/semantics.md` scalar execution; `lyren/.x/spec/34-artifacts.md`
version evolution; issue
[#76](https://github.com/ubugeeei-prod/lyren/issues/76).

## ADR-056: Authority is a range-granular grant set; split, merge, and join have separate rules

**Status:** Accepted.

**Context:** The memory model, state-token chapter, and reference interpreter
must agree on what a state token carries. An origin-level permission set
cannot express the range restriction that a certificate gives a split, and a
single rule for combining states cannot serve both a control-flow join and a
concurrent merge. Lyren's `arc`, atomic, and volatile operations need authority
on ordinary heap, arena, stack, global, and thread-local origins. The review
found conflicting rules for split, merge, and initial authority.

**Decision:** Authority is a set of grants. A grant is
`(origin, [lo, hi), atom)`, where the atom is `read`, `write`, `atomic`,
`volatile`, `mmio`, or `execute`. The state token carries the current grant
set. The initial authority for `heap`, `arena`, `stack`, mutable `global`, and
`thread_local` is `read`, `write`, `atomic`, and `volatile`; constant globals
and constant data have `read`; function code has `execute`; external mappings
follow the external contract; device mappings have `mmio`, the access
direction, and `volatile` when the device contract declares volatile access.
The memory profile's `allow_atomics` and `allow_volatile` flags still control
whether the atomic and volatile effects are permitted.

`state_split` partitions the `write`, `atomic`, `volatile`, and `mmio` grants
of the input state by the two certified ranges; the first result receives the
part that intersects the first certified range and the second result receives
the remainder. `read` grants may be duplicated. `state_split` has no runtime
trap. `cert_disjoint` must be consumed by a `state_split` in the same block,
with no state-consuming or state-producing instruction between them; a
certificate passed through a block parameter or edge is V606.

`state_split_sync` keeps the input grants in both results under the declared
protocol. Its T15 trap covers only a violation of the protocol that the
reference interpreter models; a run that depends on an unmodeled protocol is
`Inconclusive(unsupported_model)`. `state_merge` unions the grants of a
matching split or sync. Identical grants merge idempotently, and overlapping
grants that are not the same grant are V606 and trap with T15 if reached at
run time. A control-flow join intersects the grant sets of the incoming
edges. Neither a merge nor a join can mint authority. `free` requires a
`write` grant over the full extent and the owner capability; there is no
`free` permission atom, and `free(null)` is T11.

**Rationale:** Range-granular grants make the certificate's restriction
expressible and let a split and its matching merge restore the original
authority. Union is sound for a matching merge because the split already
partitioned the grants; intersection is sound for a control-flow join because
only one incoming edge executes. Giving ordinary origins atomic and volatile
authority lets the v1 feature set represent Lyren's shared and device operations
without adding a grant-widening instruction. Keeping the profile flags as a
separate check preserves the profile contract.

**Consequences:** The verifier and interpreter must use the same grant model.
The verifier rejects a split or merge with malformed grants (V606), a
non-identical overlap at a merge (V606), and a certificate use outside the
same-block split (V606). The interpreter traps with T15 on a merge or modeled
protocol violation and reports `Inconclusive(unsupported_model)` for an
unmodeled protocol. A pass may not move an access across a split, merge, or
join in a way that widens authority. Tests cover atomic and volatile access on
each origin kind, split and merge round trips, control-flow join intersection,
non-identical overlap, certificate ordering, and `free(null)`.

**Rejected Alternatives:**

1. **Keep authority at origin granularity.** Rejected because a certificate
   restricts writes to a byte range and an origin-level set cannot express that
   restriction.
2. **Duplicate all authority at a split and intersect at a merge.** Rejected
   because the merge would lose the write authority that the split created and
   would allow overlapping concurrent writes.
3. **Union at a control-flow join.** Rejected because a path that never held a
   grant would gain it, violating the authority contract.
4. **Add a grant-widening instruction for atomic and volatile.** Rejected
   because the v1 feature set is closed; initial authority covers the ordinary
   origins, and a later revision can add a widening rule if needed.

**Related Files:** [memory-model.md](../03-memory-and-effects/memory-model.md),
[state-tokens-and-linearity.md](../03-memory-and-effects/state-tokens-and-linearity.md),
[instructions-memory.md](../03-memory-and-effects/instructions-memory.md),
[effects-and-concurrency.md](../03-memory-and-effects/effects-and-concurrency.md),
[operational-semantics.md](../04-verification/operational-semantics.md),
[static-verifier.md](../04-verification/static-verifier.md),
[MASTER-LEDGER.md](../MASTER-LEDGER.md).

**References:** MASTER-LEDGER §3.5, §5.7, and §5.7.3; `coda/.x/spec/semantics.md`
memory and state requirements; review-effects H-1, H-2, M-1, M-2, M-3, M-4,
M-9, and M-10; `lyren/.x/spec/22-memory.md`.

## ADR-057: The internal `coda` ABI version is 1 and every artifact carries an ABI version record

**Status:** Accepted.

**Context:** The internal `coda` convention is target-specific and may change
when all participants rebuild, but the specification did not give it a version
or a place in the target identity. An object built with one internal layout
could be linked with another when the target descriptor and feature set
matched. The Lyren design requires an internal ABI version separate from the
compiler, library, and exchange-format versions, and requires the linker or
host to detect a mismatch.

**Decision:** The internal `coda` ABI version of Wire v1 is 1. It identifies
the physical contract of the `coda` convention: scalar lanes, aggregate
temporaries, hidden result buffers, stack arguments, callee-saved state, stack
alignment, and tail-call eligibility. It is not the compiler revision, the
wire version, the target descriptor version, or the library version.

Every emitted ET_REL object, ET_EXEC image, ET_DYN image, ELF32 object, raw
flash image, Wasm module, component, and Mach-O or PE/COFF object or
executable that carries Wire v1 code records the internal ABI version and the
target descriptor digest in a canonical 42-byte ABI version record. The
record has magic `CABI`, record format version 1, internal ABI version 1,
wire major and minor, the target descriptor digest, and a 16-bit ABI
extension flag field. The ABI extension flags and `CABX` records are those of
ADR-068. The record is stored in the target's ABI record section or custom
section, including the ELF64 and ELF32 `.coda.abi` section, the Wasm
`coda.abi` custom section, the Mach-O `__TEXT,__coda_abi` section, the
PE/COFF `.codaabi` section, and the board raw flash header.

The canonical target identity sequence is the complete v1 sequence of
ADR-068 and `target-descriptor.md` section 10, which includes the internal ABI
version. The checked interface kind 1, the cache key, and object and Wasm
metadata include the internal ABI version. A linker, loader, or host binding that reads
the record rejects an object or module whose internal ABI version, wire
version, or target descriptor digest differs from the consumer's. An ELF64 or
Mach-O linker rejects the mismatch as a link error; a PE/COFF linker or loader
and a Coda Wasm host reject it with V718. A record with the wrong magic,
format version, extension flags, or length is V718.

**Rationale:** A versioned internal ABI lets a linker or host reject an
incompatible object without freezing the internal convention. Keeping the
version out of the compiler revision lets an optimization-only compiler change
reuse compatible objects, while an ABI change forces regeneration. Putting the
version in the target identity binds every artifact digest to the convention
that produced it.

**Consequences:** The verifier checks the ABI version record and rejects a
mismatch with V718. A backend emits the record in the location fixed for its
object format. A linker or host binding checks the record before resolving
symbols. A compiler-only change does not change the internal ABI version; an
ABI change does. Tests cover a compiler-only change that reuses an object, an
ABI version change that fails the link or host check, a malformed record, and
the target descriptor digest in the record.

**Rejected Alternatives:**

1. **Use the compiler revision as the ABI version.** Rejected because an
   optimization-only change would force every object to regenerate, and an ABI
   change could be missed when the compiler revision was not updated.
2. **Rely on the target descriptor digest alone.** Rejected because the digest
   includes the target identity, not the physical internal convention; two
   internal layouts could share a target descriptor.
3. **Check the ABI only at the source or module level.** Rejected because an
   object or Wasm module can be linked after separate compilation; the
   artifact must carry the version for the linker or host to check.
4. **Make the internal convention stable forever.** Rejected because the
   internal convention may change when all participants rebuild; versioning it
   is cheaper than freezing implementation details.

**Related Files:** [abi-and-calling-convention.md](../05-targets-and-abi/abi-and-calling-convention.md),
[target-descriptor.md](../05-targets-and-abi/target-descriptor.md),
[lowering-pipeline.md](../05-targets-and-abi/lowering-pipeline.md),
[backend-elf64.md](../05-targets-and-abi/backend-elf64.md),
[backend-wasm.md](../05-targets-and-abi/backend-wasm.md),
[backend-future.md](../05-targets-and-abi/backend-future.md),
[sessions-and-caching.md](../06-sessions-and-ops/sessions-and-caching.md),
[MASTER-LEDGER.md](../MASTER-LEDGER.md).

**References:** MASTER-LEDGER §8.1, §9.1, §10.7, and §14; review-abi H-1, M-1,
and M-4; `lyren/.x/spec/32-toolchain.md` ABI and storage formats;
`lyren/.x/spec/35-abi.md` native profile.

## ADR-058: Wire v1 stays a closed core; Lyren 0.15 coverage and lowering contracts are explicit

**Status:** Superseded by ADR-064.

**Context:** Lyren 0.15 has SIMD and vector types, arbitrary-width integers,
OS threads, TLS, channels, blocking, async and futures, cancellation, effect
handlers, `fail` and `with attempt`, `state r`, lexical-scope arena and stack
values, mutable borrowed FFI views, runtime target feature dispatch, niche
layouts, fast-math, GC, dynamic linking, exception handling, core debug, and
component and board targets. Extending the closed v1 core for each feature
would enlarge the verifier and the translation-validation relation. The
design review requires an explicit record of what v1 can lower and what is
unsupported or reserved.

**Decision:** Wire v1 stays a closed core. The type, instruction, effect,
attribute, trap, and target sets in MASTER-LEDGER are not extended by Lyren
0.15 features. The Lyren 0.15 feature coverage matrix in
`07-roadmap/lyren-and-b0-integration.md` section 3.10 records each feature as
core supported, v1 lowerable, v1 unsupported, or future wire version. A
v1-lowerable feature is represented only through the lowering contract in
section 3.11; it does not add a v1 core type, instruction, effect token, or
resource field.

The v1 lowering contracts include per-lane scalarization for SIMD with
preserved unaligned access, masks, reductions, strict floating order, and the
no-read-past rule; legalization for arbitrary-width integers; external runtime
calls for threads, TLS, channels, and blocking; a state machine for async,
futures, cancellation, and effect handlers; a result value or control flow for
`fail` and `with attempt`; the state token for `state r`; function outlining
or an explicit free for lexical-scope stack values; an external runtime call
for arena reset; the binding record for mutable borrowed views; a
module-fixed feature set with feature-specific modules or functions for
runtime dispatch; and a conservative representation or rejection for niche
layouts and fast-math. The Coda effect set is an over-approximation of runtime
operations and does not replace source effect-row checking. `blocking`,
`async`, `fail`, and `state r` have no direct effect token.

The component target profile and identity are defined in v1 as the target
descriptor digest plus the WIT world digest, the WIT world version, and the
Canonical ABI revision. The v1 backend does not emit a component and rejects
emission with V706; the component backend is Phase 6. The reference
interpreter is single-threaded, and a thread-dependent run is
`Inconclusive(unsupported_model)`. The adapter has a separate validation
boundary.

**Rationale:** A closed core makes the verifier and translation-validation
relation finite and reproducible. An explicit feature matrix lets a front end
use the parts of Lyren 0.15 that v1 can lower without pretending that the
unsupported parts are represented. Recording the lowering contract separately
from the core keeps a future wire version free to add a native representation
without breaking v1.

**Consequences:** The reader rejects an unknown type, opcode, feature, or
target operation before execution. A feature that the matrix marks
unsupported is reported as unsupported or deferred, not silently lowered to a
different meaning. Tests cover each v1-lowerable contract and each unsupported
or future boundary, including V706 for component emission and V707 for TLS.
The roadmap Phase 5 and Phase 6 acceptance criteria reference the matrix and
the lowering contracts.

**Rejected Alternatives:**

1. **Add every Lyren 0.15 feature to v1.** Rejected because the verifier and
   the translation-validation relation would grow without a bounded core, and
   several features need a runtime or scheduler model that v1 does not have.
2. **Declare the features unsupported without a lowering contract.** Rejected
   because a front end could not tell whether a feature is intentionally
   unsupported, lowerable through a documented contract, or reserved for a
   future wire version.
3. **Add feature-specific v1 instructions without a wire version change.**
   Rejected because the v1 instruction set is closed and the reader must
   reject unknown required semantics.
4. **Treat the Coda effect set as a source effect-row checker.** Rejected
   because the Coda tokens are an over-approximation and do not carry the
   source operation identity or effect polymorphism.

**Related Files:** [lyren-and-b0-integration.md](../07-roadmap/lyren-and-b0-integration.md),
[implementation-roadmap.md](../07-roadmap/implementation-roadmap.md),
[effects-and-concurrency.md](../03-memory-and-effects/effects-and-concurrency.md),
[abi-and-calling-convention.md](../05-targets-and-abi/abi-and-calling-convention.md),
[target-descriptor.md](../05-targets-and-abi/target-descriptor.md),
[README.md](../README.md),
[MASTER-LEDGER.md](../MASTER-LEDGER.md).

**References:** MASTER-LEDGER §1, §4, and §15; `lyren-and-b0-integration.md`
sections 2.1, 3.10, 3.11, 3.12, and 3.13; review-ir H-01, H-02, H-05, H-07,
and M-08; review-effects H-4, H-5, H-8, and H-9; `lyren/.x/book/language-design.pdf`
design 0.15 sections 5 through 9 and 14.

## ADR-059: LTO is a build and link layer with summary and body selection

**Status:** Accepted.

**Context:** The Lyren design requires `dev`, `release`, `size`, and `full`
profiles, summary indexes, selected bodies, deterministic work and growth
budgets, an explicit full LTO request, and the preservation of exports,
function pointers, and external registration roots. The v1 pass set is closed
to eleven passes, and the earlier ADR-043 and ADR-044 wording did not state
where LTO lives.

**Decision:** The v1 pass set remains the closed set of eleven passes and the
fixed order. LTO is a build and link layer, not a twelfth pass. It selects
summaries and bodies and a subset of the closed pass set under a deterministic
budget. The profiles are `dev`, `release`, `size`, and `full`. `dev` uses
function-local compilation and reachability and imports no body from another
unit; `release` uses a summary index and selected bodies with a per-package
work and growth budget; `size` prioritizes reachability and byte savings with
a per-package budget; `full` uses every reachable body and is an explicit
request recorded in the option set.

A summary record contains the function signature, effect set, resource
contract, target feature set, exported roots, body digest, summary digest, and
cost-model inputs. The summary digest is the summary identity. A summary read
is recorded separately from a body dependency: a query that reads only a
summary records the summary identity and does not add the body identity; a
query that imports a body records both the body identity and the summary
identity that selected it. The cache key includes the selected profile, the
budget, the summary identity, and the summary-read and body-dependency
records. Reachability preserves the entry, all exports, address-taken
functions, function pointers, Wasm table entries, external linkage symbols,
and external registration roots. A function whose address is observable is not
merged with another function on byte equality.

**Rationale:** Keeping the pass set closed preserves the proof-record and
validator contract. A build and link layer can read a summary, choose a body,
and apply a profile budget without adding a new IR pass whose proof obligation
would be outside the closed validator. Separating a summary read from a body
dependency lets a caller record exactly how much of a callee it observed and
invalidates only the affected entries.

**Consequences:** The build and link layer records the profile, budget,
summary identity, and summary-read and body-dependency distinction. The pass
interface records the cost-model inputs and the selected profile. The roadmap
defines the profile table in section 7.11 and the integration plan in section
3.14. A change to the profile, summary identity, or imported body invalidates
the dependent entry. Tests compare cold, warm, and post-eviction builds and
confirm that an explicit full LTO request is recorded and a non-requested
build does not use full LTO.

**Rejected Alternatives:**

1. **Add an LTO pass to the closed set.** Rejected because the closed set and
   its proof obligations are fixed for v1; a build and link layer can perform
   the selection without a new IR pass.
2. **Make full LTO the default.** Rejected because the design requires full
   LTO to be an explicit request and a non-requested build to keep its selected
   bodies.
3. **Record only the imported body identity.** Rejected because a query that
   reads a summary without importing the body must be invalidated when the
   summary changes; the summary identity is a separate dependency.
4. **Let reachability drop an address-taken function.** Rejected because a
   function pointer or external registration root can reach it; the root set
   includes address-taken functions, function pointers, table entries, and
   external registration roots.

**Related Files:** [sessions-and-caching.md](../06-sessions-and-ops/sessions-and-caching.md),
[pass-interface.md](../04-verification/pass-interface.md),
[lowering-pipeline.md](../05-targets-and-abi/lowering-pipeline.md),
[implementation-roadmap.md](../07-roadmap/implementation-roadmap.md),
[lyren-and-b0-integration.md](../07-roadmap/lyren-and-b0-integration.md),
[MASTER-LEDGER.md](../MASTER-LEDGER.md).

**References:** MASTER-LEDGER §13 and §14; review-abi H-3, M-1, M-5, and M-6;
review-ir H-09 and section 6; `lyren/.x/spec/32-toolchain.md` optimization
budgets; `lyren/.x/spec/34-artifacts.md` logical work budget.

## ADR-060: `max_suspensions` is 0 in v1; suspension is a future wire version

**Status:** Superseded by ADR-064.

**Context:** Wire v1 has no suspension instruction, but the resource contract
has a `max_suspensions` field and an earlier ADR-030 described the field as a
bound on a lowered state machine that may suspend. A state machine lowered to
ordinary blocks and memory has no Coda suspension point. The source-level
suspension count is a property of the runtime and scheduler that polls the
state machine.

**Decision:** Every Wire v1 function has zero suspension points and
`max_suspensions` must be 0. A nonzero value is rejected with V627. A source
suspension bound is recorded in the lowering record or observation and belongs
to the runtime or scheduler contract, not to the Coda function. A module that
uses an async or coroutine intrinsic is rejected as an unknown instruction.
A future wire version that adds a suspension instruction defines its own
Coda-level field and semantics.

**Rationale:** A Coda-level suspension count would be a false claim when the
core has no suspension operation. Recording the source bound outside the
function preserves the source contract without inventing a v1 meaning. It
also keeps the resource contract closed and lets a future wire version add a
suspension operation with a real checker obligation.

**Consequences:** The static verifier rejects a nonzero `max_suspensions` with
V627. The adapter records the source suspension bound in the lowering record
or observation. The reference interpreter has no suspension transition. The
pass pipeline preserves the absence of suspension and does not treat a state
machine poll as a Coda suspension. Tests cover the V627 rejection and the
lowering record for an async state machine.

**Rejected Alternatives:**

1. **Let `max_suspensions` count source state-machine yields.** Rejected
   because the Coda function has no suspension instruction; the number would
   not correspond to any Coda operation or checker obligation.
2. **Reserve the field as unbounded in v1.** Rejected because an absent field
   means unbounded; leaving a suspension bound unvalidated would hide an
   unsupported feature. A nonzero value is explicitly rejected.
3. **Add a suspension instruction to v1.** Rejected because it would require a
   scheduler, resumption values, and cancellation semantics outside the closed
   v1 core.
4. **Drop the field.** Rejected because the resource contract shape is fixed
   for v1 and a future wire version can reuse it with a defined meaning.

**Related Files:** [effects-and-concurrency.md](../03-memory-and-effects/effects-and-concurrency.md),
[static-verifier.md](../04-verification/static-verifier.md),
[pass-interface.md](../04-verification/pass-interface.md),
[operational-semantics.md](../04-verification/operational-semantics.md),
[lyren-and-b0-integration.md](../07-roadmap/lyren-and-b0-integration.md),
[implementation-roadmap.md](../07-roadmap/implementation-roadmap.md),
[MASTER-LEDGER.md](../MASTER-LEDGER.md).

**References:** MASTER-LEDGER §12.2; ADR-030; review-effects H-7; review-ir
H-05; `lyren/.x/spec/28-computation.md` state machine; `lyren/.x/spec/29-concurrency.md`
cancellation and suspension.

## ADR-061: `cert_disjoint` is consumed by a same-block `state_split`; `state_split` has no runtime trap

**Status:** Accepted.

**Context:** `cert_disjoint` does not consume or produce a state, so its facts
were not tied to the state at the consuming split. The operational semantics
also listed a T23 trap for a certificate mismatch, but the certificate is a
static proof with no runtime representation. `state_split_sync` has no runtime
synchronization object, so T15 cannot check an arbitrary external protocol.

**Decision:** `cert_disjoint` is a pure certificate instruction. Its result
must be consumed by a `state_split` in the same block, with no state-consuming
or state-producing instruction between them. A certificate passed through a
block parameter, branch edge, or switch edge is rejected with V606.
`state_split` has no runtime trap and no T23 case; the certificate is erased
after the verifier checks it, and the runtime creates two state values from the
input state.

`state_split_sync` traps with T15 only on a violation of the synchronization
protocol that the reference interpreter models, such as an unbalanced
acquisition or a split or merge that does not match the modeled protocol. A
run that depends on a protocol the interpreter does not model is
`Inconclusive(unsupported_model)`, not a trap and not a successful execution.
The verifier checks the sync declaration and records it as an external
assumption; it does not prove the protocol implementation. T23 remains for a
general invalid state token use at run time and is not a `state_split`
certificate mismatch.

**Rationale:** Tying the certificate to the state at the consuming split
prevents a free, reallocation, or other state-changing instruction from
invalidating the disjointness fact between the certificate and the split.
Making `state_split` trap-free matches the fact that its certificate has no
runtime representation. Limiting T15 to the modeled protocol keeps the
interpreter's outcome honest: an unmodeled protocol is an unsupported model,
not a trap.

**Consequences:** The verifier rejects a certificate use outside the same-block
split (V606) and a malformed or unproved certificate (V622). The interpreter
has no `state_split` T23 transition and reports T15 only for the modeled
protocol. A pass preserves the certificate-to-split ordering and the sync
assumption. Tests cover a certificate passed through a block parameter, an
intervening state instruction, a certificate mismatch, a modeled protocol
violation, and an unmodeled protocol run.

**Rejected Alternatives:**

1. **Let `cert_disjoint` consume or produce a state.** Rejected because the
   certificate is a proof of range disjointness, not a memory operation; adding
   a state operand would change the instruction's effect and operands.
2. **Give the certificate a runtime representation and trap with T23.**
   Rejected because the certificate is erased and has no runtime value; a
   runtime check would duplicate the static proof.
3. **Make T15 check every external synchronization protocol.** Rejected because
   the reference interpreter has no thread model or protocol implementation for
   an arbitrary declaration; an unmodeled run must be inconclusive.
4. **Remove T23 entirely.** Rejected because T23 still describes a general
   invalid state token use that the interpreter can observe; it is no longer
   used for a `state_split` certificate mismatch.

**Related Files:** [state-tokens-and-linearity.md](../03-memory-and-effects/state-tokens-and-linearity.md),
[instructions-memory.md](../03-memory-and-effects/instructions-memory.md),
[operational-semantics.md](../04-verification/operational-semantics.md),
[static-verifier.md](../04-verification/static-verifier.md),
[effects-and-concurrency.md](../03-memory-and-effects/effects-and-concurrency.md),
[MASTER-LEDGER.md](../MASTER-LEDGER.md).

**References:** MASTER-LEDGER §3.5, §5.7, §7, and §10.6; review-effects M-3,
M-9, and M-10; review-ir H-06; ADR-013 and ADR-016.

## ADR-062: Variable-length boundary data fixes five points in the binding record

**Status:** Accepted.

**Context:** The Lyren ABI requires variable-length boundary data to fix five
points: address, length, owner, writeability, and release function. The v1 ABI
defined slice, span, and owned span with address, length, owner, and release
function, but did not define writeability or a binding record schema. A
read-only view and a mutable borrowed view were therefore indistinguishable to
the generated C header and the linker.

**Decision:** A binding record is the canonical, versioned, hashed description
of one external boundary declaration. It fixes the five points for
variable-length data: address, length, owner, writeability, and release
function. A slice is a borrowed typed view and a span is a borrowed byte view;
the default writeability is `read_only`, and a binding contract must set
`writeable=true` for a mutable borrowed view. An owned span transfers ownership
on the successful return edge, is writeable, and requires a release function
called exactly once. A null address is permitted only for a zero length.
Wire v1 also has first-class `mut slice<T>` and `mut span` types whose
writeability is part of the type; the binding record's writeability must
agree with the declared view type.

The record schema includes the target descriptor digest, direction, symbol,
convention, kind, element, address and length positions, length unit, owner,
writeability, release function, alignment, empty and null rules, lifetime,
failure policy, library version, ABI version, and effects. A C header,
manifest, or layout assertion generated from the record must preserve
writeability, kind, element or byte width, length unit, alignment, empty and
null rules, owner, and release function. A read-only view is generated with a
const-qualified pointer; a writeable view is generated without const. A
generated declaration that differs from the record in writeability, layout, or
release function is rejected with V705 before the call. A write through a
read-only view is a binding contract violation; the core verifier cannot
observe a foreign write, so the binding layer rejects the contract at
generation or link time. The binding record's canonical digest is included in
checked interface kind 1 and in every cache key that depends on the boundary.

**Rationale:** Writeability is part of the contract, not an implementation
detail. Recording it in one canonical binding record lets the generated C
header, the Coda declaration, and the linker check agree. A read-only default
prevents a mutable borrowed view from being assumed where the source did not
grant one. Including the record digest in the interface identity prevents two
builds with different contracts from sharing an artifact.

**Consequences:** The binding layer validates the record and rejects a missing
field, an owned span marked read-only, or a header that disagrees with the
record (V705). The ABI chapter defines the schema and the five-point
correspondence table. The checked interface kind 1 and the cache key include
the binding record digest. Tests cover a read-only write rejection, a
writeable view round trip, a header and layout mismatch, an owned span
writeability mismatch, and a zero-length null view.

**Rejected Alternatives:**

1. **Rely on the binding record alone and omit `mut slice<T>` and `mut span`.**
   Rejected because the type system needs a writable borrowed view with an
   explicit writeability and a checked read-only conversion; the binding
   record remains the external boundary contract and must agree with the type.
2. **Default to writeable.** Rejected because a foreign callee could write
   through a view that the source intended as read-only; the safe default is
   read-only.
3. **Check writeability only in the core verifier.** Rejected because the core
   verifier cannot observe a write performed by foreign code; the binding
   layer and the generated header are the boundary check.
4. **Omit the binding digest from the interface identity.** Rejected because
   two builds with different writeability, ownership, or release contracts
   would share a cached artifact.

**Related Files:** [abi-and-calling-convention.md](../05-targets-and-abi/abi-and-calling-convention.md),
[lowering-pipeline.md](../05-targets-and-abi/lowering-pipeline.md),
[target-descriptor.md](../05-targets-and-abi/target-descriptor.md),
[sessions-and-caching.md](../06-sessions-and-ops/sessions-and-caching.md),
[versioning-and-security.md](../06-sessions-and-ops/versioning-and-security.md),
[MASTER-LEDGER.md](../MASTER-LEDGER.md).

**References:** MASTER-LEDGER §8.1, §10.7, and §14; review-abi H-2 and M-7;
`lyren/.x/spec/35-abi.md` binding and target selection; `lyren/.x/spec/32-toolchain.md`
ABI and storage formats; ADR-023.

## ADR-063: Coda translation validation covers Coda passes; the adapter has separate validation obligations

**Status:** Accepted.

**Context:** Coda's translation validation recomputes a transform's obligation
from the Coda input and output bodies. The Lyren-to-Coda adapter is a different
translation: it erases source types, evidence, ownership, and effect rows and
produces Wire v1. A Coda verifier acceptance does not show that the adapter
preserved the source meaning. The review requires the trust boundary to be
explicit and the adapter to have its own evidence.

**Decision:** Coda translation validation targets the Coda passes and Coda
target lowering. It validates a Coda input against a Coda output. It does not
validate the Lyren-to-Coda adapter and does not prove that the adapter
preserved the source meaning. The Coda verifier checks the module it receives.
It does not check source ownership, borrowing, source linearity, drop order,
nominal type identity, or the source effect row. A Coda runtime trap such as
T8, T10, or T11 is a defense, not a source ownership proof.

The adapter has separate validation obligations: a differential comparison
against the Lyren reference evaluator for the same source and inputs; an
independent IR build that reproduces the same module from the same checked
inputs; a proof or observation record that names the erased evidence, the
retained obligations, the source effect row, the Coda declaration, the target
descriptor, the memory profile, the feature set, the layout revision, the
resource contract, and the checker revision; an erasure check that confirms
that no proof term, region, loan, or source type enters the module and that no
retained computation is dropped; a layout and ABI check against the binding
record and the target descriptor; and a source-level negative corpus for move,
borrow, linearity, drop order, cleanup order, and effect-row obligations. A
source obligation that Coda cannot check remains a frontend certificate, a
declared assumption, or an explicit runtime check, and an assumption is not
reported as a proof.

**Rationale:** Translation validation is sound only for the relation it
checks. The Coda passes transform Coda to Coda, while the adapter transforms
Lyren to Coda; treating one as the other would hide the source-level trust
boundary. A separate adapter validation record makes the source obligations
visible and lets an auditor distinguish Coda verifier evidence from adapter
evidence.

**Consequences:** The exit criterion for "Coda is Lyren's IR and backend"
requires both the Coda verifier evidence and the adapter validation evidence.
A Coda verifier acceptance alone does not establish that the source ownership,
borrowing, linearity, or effect row was preserved. The roadmap Phase 5
validation plan records the adapter layer, the differential comparison, the
independent IR build, the erasure check, the layout and ABI check, and the
source-level negative corpus. Tests distinguish a Coda pass validation from an
adapter validation and do not report a trap as a source ownership proof.

**Rejected Alternatives:**

1. **Treat the Coda verifier as the adapter verifier.** Rejected because the
   Coda verifier has no source types, regions, loans, or effect rows to check;
   it cannot establish the erased source obligations.
2. **Require Coda translation validation to cover the adapter.** Rejected
   because the adapter input is a checked Lyren term and the Coda validator
   consumes only Wire v1; covering the adapter would make Coda depend on Lyren
   semantics and proof terms.
3. **Trust a frontend "checked" flag.** Rejected because a lowering could
   introduce a malformed state flow, an invalid origin, or an invalid
   permission. The Coda verifier must still check the module it receives.
4. **Report an assumption as a proof.** Rejected because an assumption is an
   unverified premise. The lowering record must state whether each remaining
   obligation is a certificate, an assumption, or an explicit runtime check.

**Related Files:** [translation-validation.md](../04-verification/translation-validation.md),
[static-verifier.md](../04-verification/static-verifier.md),
[operational-semantics.md](../04-verification/operational-semantics.md),
[lyren-and-b0-integration.md](../07-roadmap/lyren-and-b0-integration.md),
[implementation-roadmap.md](../07-roadmap/implementation-roadmap.md),
[MASTER-LEDGER.md](../MASTER-LEDGER.md).

**References:** MASTER-LEDGER §13 and §16; review-effects H-9; review-ir M-01;
ADR-035, ADR-051, and ADR-054; `lyren/.x/spec/32-toolchain.md` lowering and
Coda; `lyren/.x/spec/12-kernel.md` translation certificates.

## ADR-064: Wire v1 is the complete Lyren 0.15 target; no required feature is deferred to a later wire version

**Status:** Accepted.

**Context:** The earlier v1 draft treated Wire v1 as a small closed core and
placed SIMD, arbitrary-width integers, exception handling, async and
coroutine intrinsics, effect handlers and continuations, thread creation,
join, channels, TLS, blocking, garbage-collected references, dynamic linking,
niche layouts, core debug information, Mach-O, PE/COFF, board and AAPCS32
targets, and Wasm Component in a later wire version or in a lowering contract.
The Lyren 0.15 design and the review show that these are not optional extras
for a language whose goals include systems programming, Rust-like performance,
structured concurrency, tracked effects, and portability. A v1 that cannot
represent them is not a complete lowering target for Lyren 0.15. The earlier
minimal v1 was a local design draft with no implementation, so there is no
compatibility obligation to preserve it.

**Decision:** Wire v1 is the complete Lyren 0.15 target. The following are v1
features, selected by `coda.v1.*` feature flags and part of the closed v1
feature set:

- SIMD and vector types, masks, lane operations, unaligned accesses,
  reductions, shuffles, target feature requirements, and strict lane
  semantics (`coda.v1.simd`);
- arbitrary-width signed and unsigned integers, `f128`, and `fin`/range
  types with exact layout, arithmetic, conversion, and ABI rules
  (`coda.v1.wideint`, `coda.v1.f128`, `coda.v1.fin`);
- exception handling and unwinding, including landing pads, cleanup, and
  the unwinding ABI (`coda.v1.exceptions`);
- async and coroutine intrinsics, suspension, resumption, wake,
  cancellation, and blocking (`coda.v1.async`, `coda.v1.threads`);
- effect handlers, one-shot continuations, and general effect rows with
  effect polymorphism (`coda.v1.handlers`, `coda.v1.effect_rows`);
- thread creation, join, await, race, detach, channels, and TLS address
  space 6 (`coda.v1.threads`, `coda.v1.channels`, `coda.v1.tls`);
- garbage-collected references, roots, write barriers, and collection
  (`coda.v1.gc`);
- dynamic linking, dynamic symbol resolution, relocation, and loader
  rules (`coda.v1.dynamic`);
- niche layouts and fast-math attributes (`coda.v1.niche`,
  `coda.v1.fastmath`);
- core debug information in the wire format and debug/source-map
  correspondence (`coda.v1.debug`);
- Mach-O, PE/COFF, board, Thumb, and AAPCS32 target profiles
  (`coda.v1.board` for board profiles);
- Wasm Component and WIT/Canonical ABI emission (`coda.v1.component`);
- mutable borrowed views, runtime target feature dispatch, fail/with
  attempt, state regions, arena/stack lexical scopes, and slice/vec/tuple
  forms (`coda.v1.mutable_views`, `coda.v1.feature_dispatch`,
  `coda.v1.fail`, `coda.v1.state_regions`, `coda.v1.arena`,
  `coda.v1.collections`).

The closed v1 feature set has exactly these 30 flags: `coda.v1.core`,
`coda.v1.memory`, `coda.v1.atomics`, `coda.v1.sync`, `coda.v1.cert`,
`coda.v1.fnptr`, `coda.v1.simd`, `coda.v1.wideint`, `coda.v1.f128`,
`coda.v1.fin`, `coda.v1.threads`, `coda.v1.tls`, `coda.v1.channels`,
`coda.v1.async`, `coda.v1.handlers`, `coda.v1.effect_rows`, `coda.v1.fail`,
`coda.v1.state_regions`, `coda.v1.arena`, `coda.v1.mutable_views`,
`coda.v1.feature_dispatch`, `coda.v1.gc`, `coda.v1.exceptions`,
`coda.v1.niche`, `coda.v1.fastmath`, `coda.v1.debug`,
`coda.v1.collections`, `coda.v1.dynamic`, `coda.v1.component`, and
`coda.v1.board`. Feature implications and required-when conditions are in
MASTER-LEDGER section 15.

The v1 feature set is closed and complete. A reader must understand every
declared feature; an unknown feature is rejected. A module that does not use
a feature does not declare it. The v1 wire version remains major 1, minor 0
because this is the complete v1 design; the earlier minimal v1 draft is
superseded before implementation. Wire v0 remains frozen. The closed
eleven-pass pipeline remains; new types and instructions are handled by the
existing passes unless a later ADR adds a pass. The implementation roadmap
orders implementation work; it is not a wire-version deferral.

This ADR supersedes ADR-007, ADR-009, ADR-029, ADR-030, ADR-031, ADR-047,
ADR-049, ADR-052, ADR-058, and ADR-060. The decisions in ADR-001, ADR-002, ADR-015,
ADR-023, ADR-035, ADR-043, ADR-044, ADR-045, ADR-046, ADR-048, ADR-050,
ADR-051, ADR-053, ADR-054, ADR-055, ADR-056, ADR-057, ADR-059, ADR-061,
ADR-062, and ADR-063 remain in force except where this ADR replaces a
feature-specific restriction.

**Rationale:** A lowering target is judged by the programs it can represent,
not only by the programs it rejects. Lyren 0.15 uses SIMD, arbitrary-width
integers, threads, async, handlers, fail, state regions, arenas, mutable
views, and portable targets. Treating them as later wire versions forces the
frontend to scalarize, externalize, or reject them, which loses the
performance and verification properties that motivate Coda. Feature flags
keep the v1 feature set explicit and let a module declare what it uses
without forcing every backend to implement every feature in the first
implementation phase.

**Consequences:** The type system, instruction set, effect set, memory model,
verifier, reference interpreter, pass interfaces, translation validation,
ABI, target descriptors, backends, wire format, limits, and artifact
identity must include every v1 feature. The implementation roadmap may
implement the features in phases, but a v1 reader, verifier, or backend that
declares a feature must implement that feature. The v1 feature matrix is
normative: a feature marked `v1` is part of the design, not a future wire
version. The earlier `coda.v1.core`-only examples and tests remain valid as
modules that declare only the features they use. A backend that cannot
implement a declared target feature rejects the module with the appropriate
target error instead of silently lowering it to a different semantics.

**Rejected Alternatives:**

1. **Keep v1 as a minimal core and defer the remaining features to v2.**
   Rejected because the current Lyren 0.15 programs cannot be represented
   faithfully; the frontend would have to scalarize SIMD, externalize
   threads and async, and erase effect handlers. The result would not meet
   Lyren's performance, concurrency, or verification requirements.
2. **Keep the features in v1 but leave them as lowering contracts only.**
   Rejected because a lowering contract without a v1 type, instruction, or
   effect cannot be verified by the Coda verifier and cannot be validated by
   Coda translation validation. The verifier would see only the lowered
   scalar or external form and would not know the source semantics.
3. **Add a v1.1 minor version for the new features.**
   Rejected because there is no implemented v1 to preserve. The earlier v1
   was a local design draft. A minor-version split would add compatibility
   machinery without a compatibility obligation.
4. **Make the features target-specific only.**
   Rejected because SIMD, threads, async, handlers, fail, state regions,
   arenas, and mutable views are language-level requirements that must be
   representable in the IR; their target lowering can differ, but the IR
   semantics cannot disappear.

**Related Files:** [MASTER-LEDGER.md](../MASTER-LEDGER.md),
[type-system.md](../02-ir-v1/type-system.md),
[wire-format.md](../02-ir-v1/wire-format.md),
[instructions-scalar.md](../02-ir-v1/instructions-scalar.md),
[instructions-control.md](../02-ir-v1/instructions-control.md),
[instructions-aggregate.md](../02-ir-v1/instructions-aggregate.md),
[instructions-pointer.md](../02-ir-v1/instructions-pointer.md),
[memory-model.md](../03-memory-and-effects/memory-model.md),
[effects-and-concurrency.md](../03-memory-and-effects/effects-and-concurrency.md),
[static-verifier.md](../04-verification/static-verifier.md),
[operational-semantics.md](../04-verification/operational-semantics.md),
[target-descriptor.md](../05-targets-and-abi/target-descriptor.md),
[abi-and-calling-convention.md](../05-targets-and-abi/abi-and-calling-convention.md),
[implementation-roadmap.md](../07-roadmap/implementation-roadmap.md),
[lyren-and-b0-integration.md](../07-roadmap/lyren-and-b0-integration.md).

**References:** MASTER-LEDGER §1, §3, §5, §6, §9, §11, §15; Lyren 0.15
chapters 5, 6, 7, 8, 9, 13, 14, 16, 17; review-master; review-ir; review-effects;
review-abi.

## ADR-065: The v1 effect position is a general row over the complete 20-token effect set

**Status:** Accepted.

**Context:** The earlier v1 design treated a function effect as a closed set
of 12 tokens. Lyren 0.15 uses effect polymorphism, user-declared operations,
recoverable `fail`, exception `throw`, blocking, async, GC, state regions,
dynamic linking, and effect handlers. A source effect row cannot be checked
if it is lowered to external calls or a bare token set, and a handler cannot
discharge an operation that the IR does not name.

**Decision:** A function's effect position is an effect row. The closed
built-in token set has 16 state tokens (`read`, `write`, `alloc`, `free`,
`external`, `sync`, `atomic`, `volatile`, `mmio`, `trace`, `blocking`,
`async`, `gc`, `region`, `dynamic`, `handler`) and 4 control tokens (`trap`,
`diverge`, `fail`, `throw`). A row is a finite set of built-in tokens,
parameterized operation items (`fail<T>`, `throw<T>`, `state<@r>`), declared
operation items (`@op<T...>`), and an optional tail variable. A tail variable
is bound by a function declaration or function type and may carry a closed
allowance that upper-bounds its instantiations. Rows combine by union and are
ordered by subtyping; function types are covariant in the effect row and
invariant in parameters and results. A handler subtracts only explicit items
of the ambient row. A row's token image is the union of its items' token
images; an unconstrained variable has an unknown token image and requires an
allowance that covers the tokens it may perform. The feature
`coda.v1.effect_rows` selects the row form, the row variable, allowances,
declared operations, and parameterized items. A malformed row is V630, a
coverage mismatch is V631, and an allowance violation is V632.

**Rationale:** Effect rows let Coda check the source effect contract instead
of trusting an adapter claim. Parameterized items keep `fail`, `throw`, and
region effects typed. Allowances express obligations such as `no_alloc` and
`no_block` inside the IR. Handler subtraction over explicit items gives the
verifier a decidable residual row while preserving effect polymorphism.

**Consequences:** The type system, wire format, static verifier, reference
interpreter, pass interface, translation validation, and ABI must carry
rows, allowances, operation declarations, and token images. The adapter
records both the source row and the Coda row. A module that uses a row
variable, allowance, declared operation, or parameterized item without
`coda.v1.effect_rows` is rejected with V116.

**Rejected Alternatives:**

1. **Keep the closed 12-token set and lower source rows to external calls.**
   Rejected because the verifier would see only the external call and could
   not check the source operation, the allowance, or the handler discharge.
2. **Allow row variables without allowances.** Rejected because an
   unconstrained variable has an unknown token image, so the memory profile
   and the state/control coverage check would have no decidable obligation.
3. **Allow a handler to subtract an operation hidden in a tail variable.**
   Rejected because the residual row would be undefined without instantiating
   the tail; the frontend instantiates an effect-polymorphic function before
   installing the handler.

**Related Files:** [MASTER-LEDGER.md](../MASTER-LEDGER.md),
[type-system.md](../02-ir-v1/type-system.md),
[wire-format.md](../02-ir-v1/wire-format.md),
[effects-and-concurrency.md](../03-memory-and-effects/effects-and-concurrency.md),
[static-verifier.md](../04-verification/static-verifier.md),
[operational-semantics.md](../04-verification/operational-semantics.md),
[pass-interface.md](../04-verification/pass-interface.md).

**References:** MASTER-LEDGER §4, §5, §10, §15; ADR-064; review-effects.

## ADR-066: State is per thread and concurrency handles are linear

**Status:** Accepted.

**Context:** The earlier v1 state token was a single linear token on a
single-threaded execution. Lyren 0.15 uses threads, TLS, channels, futures,
tasks, cancellation, effect handlers, and state regions. A shared global
token would order unrelated threads, and a non-linear handle would permit a
second join, poll, resume, or release of the same operation.

**Decision:** The state token is per thread. `thread_spawn` consumes a child
state produced by `state_split` or `state_split_sync` and the parent state;
`thread_join`, `thread_await`, and `thread_race` merge the child state;
`thread_detach` discards the child state. `thread<R, T>`, `future<R, T>`,
`task<R, T>`, `region<@r>`, `cont<A, B>`, `handler<H>`, and `handler_scope`
are linear. `future_poll` consumes and returns the future and passes the
state into the body and back. No linear value other than the state may be
live across `suspend`. Cancellation commits at a suspension point or
`cancel_checkpoint`; cleanup runs in reverse acquisition order and is not
cancelled. The handler stack is per thread and is part of the state.
`handler_install` requires the handled row to be explicit in the ambient row;
the residual row is `(ambient \ H) ∪ R_handler`. `region<@r>` is a
thread-local state token. A channel is non-linear and its element type is
non-linear. Blocking is the `blocking` state effect. `max_suspensions` is a
real bound; a nonzero value is valid and an unbounded suspension loop is
rejected with V815. The state and region token positions are fixed by the
function's effect row.

**Rationale:** Per-thread state gives each thread a linear order while
allowing explicit synchronization at join, await, race, and channel
operations. Linear handles make a second consumption a verifier error rather
than a runtime use-after-free. Explicit state transfer keeps the ownership
and happens-before rules in the IR instead of in a runtime contract.

**Consequences:** The type system, memory model, state-token rules, verifier,
interpreter, pass interface, translation validation, and ABI must model
per-thread state, the handler stack, linear handles, and the concurrency
instructions. A linear handle that reaches a terminator without consumption
is V603 or V605. The adapter may not lower a thread or async operation to an
external call as a substitute for the v1 feature.

**Rejected Alternatives:**

1. **Keep one global state token shared by all threads.** Rejected because it
   serializes unrelated threads and cannot express concurrent grants.
2. **Make thread, future, and task handles non-linear.** Rejected because
   double join, double poll, and use after cancel would become runtime
   errors that the verifier could not reject.
3. **Clone the state implicitly at spawn.** Rejected because a silent clone
   duplicates write authority; the split must be certified or synchronized.

**Related Files:** [MASTER-LEDGER.md](../MASTER-LEDGER.md),
[type-system.md](../02-ir-v1/type-system.md),
[state-tokens-and-linearity.md](../03-memory-and-effects/state-tokens-and-linearity.md),
[effects-and-concurrency.md](../03-memory-and-effects/effects-and-concurrency.md),
[instructions-control.md](../02-ir-v1/instructions-control.md),
[static-verifier.md](../04-verification/static-verifier.md),
[operational-semantics.md](../04-verification/operational-semantics.md).

**References:** MASTER-LEDGER §3, §5, §12, §15; ADR-064; review-effects.

## ADR-067: GC references, exceptions, and recoverable failure are distinct typed mechanisms

**Status:** Accepted.

**Context:** The earlier v1 design had no garbage-collected references and
no exception unwinding, and every failure was a terminal trap. Lyren 0.15
needs a tracing collector, typed exceptions that unwind through prepared
frames, and a recoverable `fail`/`with attempt` protocol. Treating these as
one mechanism would either make a recoverable failure terminal or let a
moving collector invalidate an integer-derived reference.

**Decision:** `gc<AS>` is a non-linear GC reference restricted to the heap
address space 2. It cannot be converted to or from an integer or a pointer;
`ptrtoint`, `inttoptr`, `addrspacecast`, and a non-identity `bitcast` are
rejected. GC origins are rooted by module globals, `gc_root` stack slots,
live SSA values at safepoints, channel buffers, exception objects, and TLS
instances; `gc_barrier` is required after a GC-reference store into a GC
origin; collection requires all threads to reach a safepoint or be stopped.
A moving collector is permitted if it preserves observable behavior; the
reference interpreter uses non-moving mark-sweep. `exception` is a
non-linear opaque handle that is a `value` but is not memory-storable.
`exception @name : T`, `throw`, `try_exc`, `landingpad`, and `resume_unwind`
define unwinding; a landing pad is only the entry of a handler function or an
`unwind ^pad` block, and unwinding does not cross an unprepared external
frame. `fail<T>` is a recoverable control operation; `fail` is a terminator,
`try` discharges it, and `alloc_try` returns a success flag instead of
trapping T18. A trap is terminal and cannot be caught. An uncaught failure
and an uncaught exception are distinct termination outcomes, not T-codes.

**Rationale:** Separating the mechanisms gives each one the right verifier
obligation: GC needs root and barrier checks, exceptions need landing-pad and
unwind checks, and failure needs a typed handler row. Forbidding GC-to-integer
conversion keeps a moving collector sound. A terminal trap remains a simple
observable and never runs cleanup.

**Consequences:** The type system, memory model, effects chapter, instruction
reference, verifier, interpreter, pass interface, translation validation,
target descriptor, and ABI must model GC references, roots, barriers,
safepoints, exception objects, landing pads, unwind metadata, and the
`fail`/`try`/`alloc_try` protocol. `coda.v1.gc`, `coda.v1.exceptions`, and
`coda.v1.fail` select the features. A backend that cannot implement a
declared feature rejects the module with the target error instead of
lowering it to a different semantics.

**Rejected Alternatives:**

1. **Represent recoverable failure as a trap.** Rejected because a trap is
   terminal, cannot be caught, and would not carry a typed payload or a
   handler row.
2. **Make exception objects ordinary memory values.** Rejected because the
   unwinding runtime owns the object for the dynamic extent of the catching
   handler and the object must not be freed by user code.
3. **Permit GC references to convert to integers.** Rejected because a
   moving collector could not update an integer that has lost its reference
   identity.

**Related Files:** [MASTER-LEDGER.md](../MASTER-LEDGER.md),
[type-system.md](../02-ir-v1/type-system.md),
[memory-model.md](../03-memory-and-effects/memory-model.md),
[effects-and-concurrency.md](../03-memory-and-effects/effects-and-concurrency.md),
[static-verifier.md](../04-verification/static-verifier.md),
[abi-and-calling-convention.md](../05-targets-and-abi/abi-and-calling-convention.md).

**References:** MASTER-LEDGER §3, §5, §7, §10, §15; ADR-064; review-effects;
review-abi.

## ADR-068: The complete target identity and the 42-byte ABI record with extension flags are the v1 target and ABI identity

**Status:** Accepted.

**Context:** The earlier v1 target identity sequence had six lines, and the
ABI version record had two reserved bytes at offsets 40 and 41. The complete
v1 design has twelve targets, object format `elf32`, calling convention
`aapcs32`, component and board blocks, dynamic linking, unwinding, GC, debug,
and feature dispatch. A six-line digest and a record without extension
identity would let a consumer accept an object whose target or ABI metadata
it does not understand.

**Decision:** The canonical target identity sequence contains the triple,
default C ABI, endianness, decimal pointer width, sorted feature list,
internal ABI version, object format, relocation model, code model, stack
alignment, maximum alignment, freestanding flag, dynamic linking, dynamic
loader, symbol versioning, unwind model, GC model, debug model, feature
dispatch, Wasm profile or `none`, the five component fields or `none`, and the
nine board fields or `none`. Every target in the closed twelve-target table
is v1 supported. The internal ABI version remains 1. Every object or
executable carries the mandatory 42-byte `CABI` record with the record format
version, internal ABI version, wire major and minor version, target descriptor
digest, and a 16-bit ABI extension flag field. The flags cover `dynamic`,
`unwind`, `gc`, `debug`, `component`, `board`, `feature_dispatch`,
`exceptions`, `tls`, `mutable_views`, `simd`, `wideint`, `f128`, `fin`,
`handlers`, and `collections`. An extension flag carries a `CABX` record with
format version 1, type, flags, length, payload digest, and payload; the
extension types are `dynamic`, `unwind`, `gc`, `debug`, `component`, `board`,
and `feature_dispatch`. A flag without its record, a record without its flag,
or a record with a wrong magic, version, length, or digest is V735. The
target digest, flags, and extension record digests are part of artifact
identity and every dependent cache key.

**Rationale:** A complete identity sequence binds every descriptor field that
can change lowering, layout, or ABI to the artifact. The extension flags let
a loader reject metadata it does not understand before resolving symbols.
The internal ABI version stays 1 because the complete v1 physical contract is
defined once; the flags describe which optional contracts are present.

**Consequences:** Target descriptors, artifact writers, linkers, loaders,
component and board backends, session cache keys, and the versioning chapter
must emit and validate the complete sequence and the record. A target
descriptor field that is not in the sequence is a descriptor error. The
`elf32` object format, `aapcs32` convention, component block, and board block
are v1 features, not future profiles.

**Rejected Alternatives:**

1. **Keep the six-line identity and carry the new fields out of band.**
   Rejected because two descriptors that differ in relocation, unwind, GC,
   debug, component, or board settings would share a digest and a cache entry.
2. **Use a separate internal ABI version per extension.** Rejected because
   the base physical contract would still be version 1 and the extension set
   is better expressed as flags plus typed records.
3. **Keep Mach-O, PE/COFF, board, and component as future targets.** Rejected
   by ADR-064; every target in the closed table is v1 supported.

**Related Files:** [MASTER-LEDGER.md](../MASTER-LEDGER.md),
[target-descriptor.md](../05-targets-and-abi/target-descriptor.md),
[abi-and-calling-convention.md](../05-targets-and-abi/abi-and-calling-convention.md),
[lowering-pipeline.md](../05-targets-and-abi/lowering-pipeline.md),
[sessions-and-caching.md](../06-sessions-and-ops/sessions-and-caching.md),
[versioning-and-security.md](../06-sessions-and-ops/versioning-and-security.md).

**References:** MASTER-LEDGER §8, §9, §11, §14; ADR-057, ADR-064; review-abi.
