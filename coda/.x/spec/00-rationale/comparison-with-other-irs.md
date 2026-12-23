# Coda Compared with Other Intermediate Representations

**Status.** Rationale chapter for the Coda Wire v1 specification. It compares
Coda with LLVM IR, Cranelift CLIF, MLIR, QBE, and WebAssembly along the axes
that the normative chapters depend on. The master ledger
(`coda/.x/spec/MASTER-LEDGER.md`) is the source of every Coda name, type,
instruction, error code, trap code, target, limit, effect, and ADR
identifier. This chapter records what Coda adopts from each system and what
it rejects, with reasons and examples.

**Scope and method.** Sources are the official specifications, official
documentation, and the implementation sources of each project. Claims about
another IR are stated as that IR's design, not as Coda requirements. Coda
Wire v0 is the frozen JSON format implemented in this checkout; Coda Wire v1
is the typed SSA format specified by the master ledger. Statements about
"Coda" without a version refer to the v1 specification. Statements about the
v0 implementation are marked as such. The comparison does not imply that v1
is implemented; the v1 verifier, reference interpreter, backends, pass
pipeline, and translation validators remain future work tracked by issues
#16, #17, #75, and #76.

## 1. Comparison axes

Each axis below has a question. The question is answered for every IR in
sections 2 through 6 and summarized in section 7.

| Axis | Question | Coda requirement |
| --- | --- | --- |
| SSA and CFG | Is every value defined once, and how are values merged across control flow? Are dominance, edge arity, edge types, and simultaneous edge moves checked? | Typed SSA with block parameters, explicit terminators, dominance, exact edge arity and types, all-block inspection, simultaneous edge moves (ADR-004, ADR-005, ADR-006). |
| Types | What does the type system guarantee? Are integers, floats, pointers, address spaces, aggregates, and linear capabilities represented? | Closed primitive and aggregate set, opaque pointers with address spaces, linear `state` and `cert`, structural equality, transparent aliases (ADR-007, ADR-008, ADR-021). |
| Memory | How are allocation origins, lifetimes, bounds, alignment, initialization, permissions, aliasing, volatile accesses, and atomics defined? | Allocation origins and generations, initialized byte ranges, permissions, bounds by subtraction, alignment, decoding, volatile and MMIO attributes, explicit atomics (ADR-012, ADR-017, ADR-018, ADR-020). |
| Effects and ordering | How are side effects declared and ordered? What must an optimization preserve? | Linear state token, closed 20-token effect set with general effect rows, function effect summaries, named memory profile, explicit memory orderings (ADR-012, ADR-017, ADR-024, ADR-065). |
| Verification | What is checked statically, and when? Does the checker prove the absence of undefined behavior or only well-formedness? Is semantic preservation of transforms checked? | Whole-module verifier before execution, optimization, and publication; verifier predicates for passes; independent translation validation (ADR-041, ADR-042, ADR-053). |
| Extensibility | How are new operations, types, and effects added? Are unknown required semantics rejected or passed through? | Closed v1 feature set, feature flags, explicit versioning, rejection of unknown required semantics (ADR-038, ADR-064). |
| Targets | Which targets are supported, and what does the IR depend on? | Closed target set with target descriptors; Wasm and native; no dependency on another compiler framework (ADR-047, ADR-048). |
| Safety | How are undefined values, invalid operations, traps, and undefined behavior distinguished? | No `undef`, `poison`, or `freeze`; reject, checked guard, explicit trap, or declared assumption; trap is terminal and occurs before mutation (ADR-010, ADR-011). |
| Determinism | Do identical inputs produce identical diagnostics and bytes? What nondeterminism is admitted? | Canonical encoding, normative limits, deterministic budgets, byte-identical cache results, determinism relative to declared contracts (ADR-037, ADR-038, ADR-040, ADR-043). |

The three-stage form used below is: intuition, formal definition, and a
positive and negative example. The examples are written in the syntax of the
IR under discussion. Coda examples use the Wire v1 syntax fixed by the
master ledger; full grammar is in `02-ir-v1/wire-format.md`.

## 2. LLVM IR

### 2.1 Position and structure

LLVM IR is a general-purpose SSA intermediate representation used across the
compiler pipeline. The [LLVM Language Reference Manual](https://llvm.org/docs/LangRef.html)
describes it as an SSA-based representation with type safety, low-level
operations, flexibility, and the capability of representing high-level
languages cleanly. It has in-memory, textual, and bitcode forms.

| Property | LLVM IR |
| --- | --- |
| SSA and CFG | SSA values defined once, uses dominated by definitions, basic blocks, phi nodes, arbitrary CFG, and exception constructs such as `invoke` and `landingpad`. |
| Types | Arbitrary-width integers, floating-point types, vectors, arrays, structs, opaque pointers, address spaces, and function types. |
| Memory | Byte-addressed memory, pointer provenance and aliasing rules, volatile accesses, atomics, and attributes such as `noundef`, `dereferenceable`, and `align`. |
| Effects | No linear state token. Instruction side effects, call memory attributes such as `readonly`, `writeonly`, and `argmemonly`, and alias analysis with MemorySSA. |
| Verification | A verifier run by parsers and optimizers checks dominance, types, and instruction well-formedness. It does not prove the absence of undefined behavior. |
| Extensibility | Intrinsics, metadata, attributes, target-specific intrinsics, and new instructions. |
| Targets and toolchain | CPU and GPU targets, `clang`, `opt`, `llc`, `lli`, `llvm-as`, `llvm-dis`, `lld`, sanitizers, and bitcode-based link-time optimization. |

### 2.2 Deferred undefined behavior: `undef`, `poison`, and `freeze`

**Intuition.** LLVM separates a value being unknown from a program being
undefined. An unknown value can be carried for a while, and the program
becomes undefined only when the value reaches a use that cannot tolerate it.
This is a deferred undefined behavior model.

**Formal definition.** LLVM's [Undefined Behavior Manual](https://llvm.org/docs/UndefinedBehavior.html)
distinguishes immediate undefined behavior from deferred undefined behavior.
`undef` is a value whose bits may be chosen independently at each use; two
uses of the same `undef` are not guaranteed to agree. `poison` is a
deferred-undefined value produced by an operation that violated an assumption
or precondition; it propagates through many operations, and it becomes
immediate undefined behavior when it reaches a sensitive operand. `freeze`
turns an `undef` or `poison` value into an arbitrary but fixed value; all uses
of the same `freeze` see the same value, while different `freeze` operations
may choose different values. The manual describes the value lattice as
immediate undefined behavior above `poison`, above `undef`, above
`freeze(poison)`, above concrete values.

**Positive example.** A well-formed LLVM program can contain these
instructions:

```llvm
%x = undef
%a = add i32 %x, %x        ; not guaranteed to be even
%y = freeze i32 %x
%b = add i32 %y, %y        ; even, but the value is arbitrary
```

The first addition may produce an odd number because the two uses of `%x`
need not agree. The second addition is even because the single `freeze`
produces one value used twice. Both are legal LLVM.

**Negative example.** The `select` instruction evaluates only the selected
arm, so poison in the unselected arm does not propagate:

```llvm
%r = select i1 %c, i32 poison, i32 0
```

If `%c` is false, `%r` is `0`. Rewriting this to a bitwise `and` or
evaluating both arms first can let the poison from the unselected arm reach
the result. The [Undefined Behavior Manual](https://llvm.org/docs/UndefinedBehavior.html#propagation-of-poison-through-select)
uses this pattern to show why a transformation that looks algebraically
equivalent can introduce undefined behavior.

Coda does not have `undef`, `poison`, or `freeze`. A Coda value is always a
value of its type. An uninitialized memory read is a checked load that traps
with T7; an operation outside its precondition is rejected by the verifier, a
checked guard, or a declared assumption. Coda's equivalent of the positive
example is an explicit checked operation or a concrete value, never an
arbitrary-bit value.

### 2.3 No-wrap flags: `nsw` and `nuw`

**Intuition.** A no-wrap flag is a promise that signed or unsigned overflow
does not happen. The optimizer may use the promise to simplify the program.
Breaking the promise is not a trap; it makes the result a poison value.

**Formal definition.** `nsw` (no signed wrap) and `nuw` (no unsigned wrap) are
flags on integer arithmetic and related operations. If the operation
overflows under the named interpretation, the result is `poison`. Poison
propagating to a branch condition, a pointer dereference, or a divisor
produces immediate undefined behavior. The [LLVM Language Reference](https://llvm.org/docs/LangRef.html#add-instruction)
defines this for `add`; the same model applies to the other flagged integer
operations. The flag is an unchecked promise supplied by the front end. The
[LLVM blog on undefined behavior](https://blog.llvm.org/2011/05/what-every-c-programmer-should-know.html)
explains why C programs that overflow can be optimized under the assumption
that overflow never occurs.

**Positive example (LLVM).**

```llvm
%s = add nsw i32 %x, 1
%c = icmp sgt i32 %s, %x
br i1 %c, label %t, label %f
```

For every `%x` for which `%s` is not poison, `%s > %x` is true, so the
optimizer may treat `%f` as unreachable and remove code there. When
`%x = INT_MAX`, `%s` is poison, `%c` is poison, and the branch is immediate
undefined behavior. The optimization is correct under LLVM semantics because
the overflowing case is not a defined execution.

**Negative example for Coda.** The same program in Coda must not receive the
same treatment. Coda's `add` is wrapping modulo the declared width for every
input. For `%x = INT_MAX`, `%x + 1` is `INT_MIN`, and `INT_MIN > INT_MAX` is
false, so the branch takes the other edge. The proposed Coda instruction

```text
%s = add i32 %x, 1 nowrap
```

is rejected because `nowrap` is not in the closed v1 attribute set (V504).
When a program needs overflow-sensitive behavior, Coda offers
`sadd_with_overflow` and its siblings, which return a value and an `i1`
overflow flag, or an explicit guard with a trap. Coda never turns overflow
into an optimizer license.

### 2.4 `inbounds` on pointer arithmetic

**Intuition.** `inbounds` promises that pointer arithmetic stays inside the
object it started from. The optimizer may use the promise to remove bounds
checks. Breaking it produces poison, and dereferencing the poisoned pointer
is immediate undefined behavior.

**Formal definition.** The `getelementptr inbounds` instruction computes a
pointer by adding offsets to a base pointer. If an offset calculation would
leave the underlying object, or if the base is not inbounds, the result is
`poison`. An all-zero index is always inbounds. The [LLVM Language Reference](https://llvm.org/docs/LangRef.html#getelementptr-instruction)
states these conditions. The pointer's provenance and the object's extent are
the basis of the promise.

**Positive example (LLVM).**

```llvm
%p = getelementptr inbounds i8, ptr %base, i64 8
%v = load i8, ptr %p
```

If `%base` points to an object of at least 9 bytes, `%p` is inbounds and the
load is defined. The optimizer may use the inbounds fact when reasoning about
aliasing and bounds.

**Negative example (LLVM).**

```llvm
%p = getelementptr inbounds i8, ptr %base, i64 17
%v = load i8, ptr %p
```

If `%base` points to a 16-byte object, the offset-17 pointer is poison, and
the load is immediate undefined behavior. The source program may have
intended a trap; LLVM semantics instead make the program undefined.

Coda's `ptr_add` and `ptr_sub` carry an explicit offset and can trap on
pointer arithmetic overflow or bounds (T2 and T4). A load checks liveness,
bounds by subtraction, alignment, permission, initialization, and decoding
before returning a value, and traps before mutation on failure. Coda has no
`inbounds` attribute that removes these checks without a proof. A checked
guard or a declared assumption is visible in the module, and the verifier
checks its form.

### 2.5 Verification scope

**Intuition.** The LLVM verifier answers "is this IR well formed?", not "can
this program execute without undefined behavior?".

**Formal definition.** The verifier checks SSA dominance, type consistency,
instruction operand counts, and other structural properties. The [LLVM
Language Reference introduction](https://llvm.org/docs/LangRef.html#introduction)
uses `%x = add i32 1, %x` as a syntactically plausible instruction that the
verifier rejects because the use does not follow a dominating definition.
The verifier does not check that `add nsw` cannot overflow, that `inbounds`
stays inside an object, that data races are absent, or that `unreachable` is
unreachable. Optimizations rely on undefined behavior being absent; the
[Undefined Behavior Manual](https://llvm.org/docs/UndefinedBehavior.html)
describes how undefined behavior can move across observable operations and
how deferred undefined behavior permits speculation.

**Positive example.** The dominance-violating instruction is rejected by the
verifier. This is a genuine static check.

**Negative example.** A module containing `add nsw` overflow passes the
verifier and can still execute with undefined behavior. A module whose
attributes promise that a call does not read memory, while the call actually
does, passes the verifier and can be miscompiled. The verifier has no
obligation to prove those promises.

Coda's verifier is intended to check more than well-formedness: it checks
state-token linearity, effect coverage, permission consistency, bounds,
initialization, alignment, trap ordering, and target constraints. It still
does not prove termination, and it does not prove that an external protocol
behaves as declared. The verifier itself has a soundness obligation, tracked
as future work. This is a design target for Coda v1, not a claim about the
current v0 verifier.

### 2.6 What Coda adopts and rejects from LLVM

| Adopt | Reject |
| --- | --- |
| SSA/CFG/dominance discipline and a verifier run at parser and optimizer boundaries. | `undef`, `poison`, and `freeze` values. |
| The vocabulary of aliasing, volatility, atomics, and observable memory. | `nsw`, `nuw`, and `inbounds` as unchecked optimization assumptions. |
| The practice of keeping verification separate from optimization but running it before both. | A verifier whose only obligation is well-formedness while semantic contracts are left to individual passes. |
| Retaining a stable intermediate form for cross-module optimization and cache identity. | Using undefined behavior as a license for arbitrary optimizer behavior. |

## 3. Cranelift CLIF

### 3.1 Position and structure

Cranelift is a retargetable low-level code generator used as the Wasmtime
backend. CLIF is its function-level IR. The [Cranelift IR
Reference](https://github.com/bytecodealliance/wasmtime/blob/main/cranelift/docs/ir.md)
defines functions, signatures, basic blocks, instructions, and memory
operations.

| Property | Cranelift CLIF |
| --- | --- |
| SSA and CFG | SSA with typed block parameters instead of phi nodes; dominance required; one terminator per block. |
| Types | Integers, floating-point values, SIMD vectors, and low-level types; block parameters, instruction results, and signatures are typed. |
| Memory | `load` and `store` distinguish addressable from accessible memory; `MemFlags` loosen semantics; alias regions; stack slots. |
| Effects | Function signatures declare `notrap`, `nothrow`, `reads`, and `writes`; the verifier checks that instructions stay within the signature's effects; alias analysis uses those declarations. |
| Verification | Block integrity, instruction integrity, SSA and dominance, CFG and dominator tree, types, call signatures, memory types, alias-region references, and effect consistency. |
| Extensibility | New instructions are added through Cranelift's meta definitions; the IR is closed as a backend-internal representation. |
| Targets and toolchain | x86-64, AArch64, s390x, and RISC-V 64; used by Wasmtime for JIT and ahead-of-time compilation. |

### 3.2 Block parameters and parallel edge moves

**Intuition.** Instead of attaching a phi node to a block and listing incoming
values per predecessor, a block declares typed parameters and every incoming
edge supplies the arguments. This makes the value flow explicit at the branch.

**Formal definition.** A CLIF block may declare typed parameters. A branch
supplies one argument per parameter, and the arguments must match in count
and type. A value is defined once and every use is dominated by its
definition. In Coda, the same design is adopted with additional rules: every
block, including unreachable blocks, is inspected; the entry block has no
incoming edges; every edge's arity and types are checked; and all edge
operands are evaluated before any successor parameter is assigned, including
loop back edges (ADR-005, ADR-006). The parallel-move rule is the Coda
snapshot rule.

**Positive example.** A Coda loop carries an induction value and a state
token:

```text
^loop(%i: i32, %s: state):
  %n = add i32 %i, 1
  %c = icmp ult i32 %n, 10
  br %c, ^loop(%n, %s), ^exit(%s)
```

The two edges supply `%n` and `%s` to the parameters of their targets. Both
uses of `%s` are on mutually exclusive edges, so the state token is not
duplicated at run time; the verifier accepts the exclusive transfer.

**Negative example.** A branch that supplies one argument to a two-parameter
block is rejected with V412 (edge arity mismatch). A branch that supplies an
`i64` where the target parameter is `i32` is rejected with V413 (edge type
mismatch). A block with two terminators is rejected with V404. A use not
dominated by its definition is rejected with V410. The same class of malformed
edges would be rejected by a well-formedness verifier in CLIF; Coda adds the
all-block and state-linearity checks.

### 3.3 Traps and checked arithmetic

**Intuition.** Failure is an instruction outcome, not a poisoned value. A
division by zero either traps or returns a value and a flag; it does not
produce a value that lets the optimizer assume anything.

**Formal definition.** CLIF has explicit trap instructions (`trap`, `trapz`,
`trapnz`), and `udiv` traps when the divisor is zero. Integer addition wraps;
checked overflow is expressed by instructions such as `sadd_overflow` and
`uadd_overflow`, which return a value plus an overflow flag. Cranelift
defines for each instruction whether it traps, succeeds, or is undefined.
Coda follows the same shape: `add`, `sub`, and `mul` wrap; `udiv` and `urem`
trap with T1 on a zero divisor; `sdiv` and `srem` trap with T1 or T2; the
`*_with_overflow` instructions return a value and an `i1` flag; explicit trap
terminators carry T-codes and occur before mutation (ADR-011).

**Positive example.** In Coda, `%q = sdiv i32 %a, %b` traps with T1 when
`%b` is zero and with T2 when `%a` is `INT_MIN` and `%b` is `-1`. If the
program wants to continue after an overflow, it uses `sadd_with_overflow` and
branches on the flag.

**Negative example.** A pass moves a trapping division after a store, or
removes a trap because the optimizer believes the divisor cannot be zero.
Coda's pass obligations preserve trap order and trap occurrence; translation
validation rejects the rewrite unless the proof establishes that the trap
cannot occur on any admitted input.

### 3.4 `MemFlags`

**Intuition.** Memory flags trade away checks for optimization freedom. Each
flag states an assumption, and violating the assumption changes the meaning
of the program.

**Formal definition.** CLIF `load` and `store` take `MemFlags`. The
[Cranelift IR Reference](https://github.com/bytecodealliance/wasmtime/blob/main/cranelift/docs/ir.md#memory-operation-flags)
lists flags including `notrap` (memory is assumed accessible), `aligned`
(misaligned access may trap), `readonly` (the data does not change during the
function), `volatile` (the access must happen exactly as written and cannot
be removed, merged, or reordered with respect to observable effects), and
`can_move` (the access may be moved subject to data dependencies and trap
order). The source comment in
[memflags.rs](https://github.com/bytecodealliance/wasmtime/blob/main/cranelift/codegen/src/ir/memflags.rs)
states that each flag introduces a limited form of undefined behavior, that
each enables optimizations requiring additional assumptions, and that
removing a flag generally preserves semantics while adding one may change it.

**Positive example (Cranelift).** A load marked `readonly` can be hoisted
across code that does not write the location. A load marked `volatile` is
kept exactly where it is.

**Negative example (Cranelift).** A load marked `notrap` that actually traps
is undefined behavior; the optimizer may have removed the load because its
result was unused. A load marked `aligned` that is misaligned may trap. In
Coda, a module that carries an unchecked `notrap` attribute is rejected with
V504 or V618 because the v1 attribute set is closed and the allowed volatile
and MMIO attributes are explicit. Coda's checked load does not rely on an
assumption; a program that knows a guard cannot fail may declare that fact
through a checked guard or a declared assumption, and the verifier checks
the form.

### 3.5 Signature effects and alias regions

**Intuition.** A function signature says what the function may do. Alias
regions partition memory so that analysis can reason about independent
locations.

**Formal definition.** A CLIF signature may declare `notrap`, `nothrow`,
`reads(regions)`, and `writes(regions)`. The verifier checks that a
function's instructions stay within its own signature's effects, and alias
analysis uses a call's signature to optimize across the call. A memory
location is assigned to an alias region by the producer; the producer is
required to guarantee that the same location does not belong to different
regions. Alias analysis uses region equality for may-alias and address
expression and type for must-alias reasoning. The
[alias analysis source](https://github.com/bytecodealliance/wasmtime/blob/main/cranelift/codegen/src/alias_analysis.rs)
documents the invariant and its dependence on the producer.

**Positive example.** Two loads in the same alias region may alias, so the
optimizer does not assume they are independent. A call whose signature says
`writes(r0)` cannot be reordered across a load in region `r0`.

**Negative example.** A front end assigns two genuinely aliasing locations to
different regions. Alias analysis treats them as independent and may hoist
or eliminate a load. The verifier accepts the module because the region
invariant is the producer's responsibility, not the verifier's. Coda's
position is that a producer-supplied disjointness claim must be backed by a
linear certificate or a declared synchronization protocol: `cert_disjoint`
produces a `cert` consumed by `state_split`, and `state_split_sync` names a
sync declaration. Alias regions may still be useful as proof hints, but they
are not trusted tags (ADR-013, ADR-016).

### 3.6 What Coda adopts and rejects from Cranelift

| Adopt | Reject |
| --- | --- |
| Block parameters, explicit traps, and value-plus-flag overflow. | `MemFlags` assumptions such as `notrap` and `aligned` as unchecked optimization licenses. |
| Signature-level effect declarations and verifier checking of effect coverage. | Alias-region disjointness trusted solely because the producer supplied it. |
| The verifier's habit of checking CFG, SSA, types, and effects together. | Value-level deferred undefined behavior of any kind. |
| Alias regions as proof hints. | A backend-internal IR that omits a global memory contract. |

## 4. MLIR

### 4.1 Position and structure

MLIR is a multi-level IR framework built from operations, values, blocks,
and regions. Different abstraction levels can coexist in one module, and
dialect conversion lowers between levels. The [MLIR Language
Reference](https://mlir.llvm.org/docs/LangRef/) describes the operation and
region structure, and the [dialect documentation](https://mlir.llvm.org/docs/Dialects/)
describes the available dialect families.

| Property | MLIR |
| --- | --- |
| SSA and CFG | Values are operation results or block arguments; block arguments can replace phi nodes; regions are SSACFG or graph regions; control flow is defined by dialects. |
| Types | Builtin types plus dialect types; types are extensible; unregistered types can be carried opaquely. |
| Memory | No single global memory model; `memref` and `tensor` dialects have their own semantics; effects are declared through `MemoryEffectsOpInterface`. |
| Effects | `MemoryEffectsOpInterface` declares resources and stages; `ConditionallySpeculatable` describes speculation preconditions. |
| Verification | Base structural verifier, ODS type and attribute checks, trait and interface verifiers, and operation-specific verifiers; verification is dialect-dependent. |
| Extensibility | Dialects can be added outside the main tree; operations, types, and attributes are extensible; dialect conversion transforms between dialects. |
| Targets and toolchain | Target-neutral; LLVM, SPIR-V, and GPU dialects lower to targets; `mlir-opt`, `mlir-translate`, and `mlir-tblgen` support development. |

### 4.2 Dialect verification

**Intuition.** Each dialect defines what its operations mean. The base
verifier knows structure, and each dialect is expected to verify its own
operation types and invariants. There is no single global semantic checker
for all dialects.

**Formal definition.** MLIR verification is layered. The base verifier
checks SSA dominance, region and block structure, and other structural
properties. Operation definition specifications add type and attribute
constraints. Traits and interfaces add reusable checks. Each operation or
dialect can provide a custom verifier. The [Defining Dialects:
Operations](https://mlir.llvm.org/docs/DefiningDialects/Operations/) page
describes the verification order, and the [MLIR
Rationale](https://mlir.llvm.org/docs/Rationale/Rationale/) states that
dialects are expected to verify the allowable operation types per operation.
Unregistered operations and types can round-trip in the generic assembly
form, which preserves structure but not meaning. The base verifier in the
[MLIR source](https://github.com/llvm/llvm-project/blob/main/mlir/lib/IR/Verifier.cpp)
does not know dialect-specific semantics.

**Positive example.** A registered operation has a custom verifier that
rejects an operand whose type violates the operation's contract, and a
`MemoryEffectsOpInterface` implementation declares which resources it reads
and writes. Generic passes can use those declarations.

**Negative example.** An unregistered operation appears in generic form. The
module verifies structurally, but no pass can know its effects, so a pass that
moves or deletes it can change behavior. A custom operation that actually
writes memory but does not implement `MemoryEffectsOpInterface` is treated as
having no effects by generic passes. A dialect conversion can be legal at the
structural level while losing the source dialect's semantic invariants.
Coda avoids the first two by rejecting unknown opcodes and unknown types
(V500, V300) and by checking function effect summaries against instruction effects and profile allowances (V624 for coverage, V625 for profile allowance). It addresses the third with independent translation
validation for every pass.

### 4.3 Effect and speculation interfaces

**Intuition.** An operation declares which resources it touches and whether
it can be speculated. A pass can then reason about movement and deletion
without knowing every operation's implementation.

**Formal definition.** `MemoryEffectsOpInterface` describes the resources an
operation reads and writes and the stages at which effects occur. Resources
can form a hierarchy, and subresources can be queried. `ConditionallySpeculatable`
describes whether an operation may have undefined behavior or nontermination,
and what conditions allow speculation. The [Side Effects and
Speculation](https://mlir.llvm.org/docs/Rationale/SideEffectsAndSpeculation/)
page defines the model. The interface is a declaration by the operation; the
framework does not prove that the implementation matches the declaration, and
it does not enforce resource linearity.

**Positive example.** A pass removes an operation only when its effect
interface reports no effects, or when it is `ConditionallySpeculatable` and
the speculation conditions are proven. A resource hierarchy lets the pass
distinguish disjoint subresources.

**Negative example.** A pass deletes an operation that declares no memory
effects but internally writes a resource outside the interface. The interface
declaration is wrong, and the verifier checks only local operation invariants.
Coda's design uses the interface idea for function effect summaries, but the
verifier checks that each instruction's declared effects are covered by the
function's set. Coda's state token makes effect order a data dependency, not
only an interface declaration. A Coda pass still needs a simulation relation;
the token alone does not prove that a rewrite preserves observations.

### 4.4 Failure modes and the closed v1 feature set

Three failure modes follow from MLIR's open-world design.

1. **Effect declaration mismatch.** An operation declares no memory effect
   while it writes memory. Generic passes move or delete it.
2. **Opaque round-trip.** An unregistered operation or type is carried
   through a module without semantic verification.
3. **Conversion semantic loss.** A dialect conversion is structurally legal
   but does not preserve the source dialect's invariants, undefined-behavior
   conditions, or effect ordering.

Coda's response is a closed v1 feature set, a single verifier that knows the complete
instruction set, explicit effect summaries checked against bodies, and
translation validation for transformations. Coda gives up MLIR's multi-level
dialect ecosystem and its high-level optimizations. That is an intentional
trade: high-level optimization belongs before Coda, and Coda is a low-level,
post-erasure representation whose invariants a single small checker can
enforce.

### 4.5 What Coda adopts and rejects from MLIR

| Adopt | Reject |
| --- | --- |
| Layered verification and reusable operation-level checks. | Open-world dialects in the Coda core. |
| Effect interfaces and speculation conditions as design vocabulary. | Unregistered operations or types carried without semantic verification. |
| Resource hierarchies and stages for describing memory and ordering. | Delegating Coda's safety contract to dialect-defined undefined behavior. |
| Dialect conversion as a model for staged lowering. | Treating a legal conversion as a proof of semantic preservation. |
| High-level optimization as a separate layer before Coda. | Making Coda a multi-level IR framework. |

## 5. QBE

### 5.1 Position and structure

QBE is a small compiler backend whose goal is a large fraction of the
performance of a mature compiler with a small fraction of the code. Its
[home page](https://c9x.me/compile/) describes the goal and the supported
targets. The [QBE Intermediate Language](https://c9x.me/compile/doc/il.html)
defines the IL.

| Property | QBE |
| --- | --- |
| SSA and CFG | SSA-based IL with phi nodes; QBE can also fix up programs not in SSA form; when phi instructions are used, the front end must respect SSA invariants. |
| Types | Base types `w`, `l`, `s`, and `d`; extended types `b` and `h`; aggregate types for C interfacing; no pointer type. |
| Memory | `load`, `store`, `alloc4`, `alloc8`, `alloc16`, and `blit`; pointers are integers; no bounds, permission, initialization, or provenance contract. |
| Effects | No explicit effect or alias annotation; calls use the C ABI; optimizations are limited in scope. |
| Verification | The public contract relies on a trusted front end; phi SSA invariants are assumed. |
| Extensibility | Small C codebase; new opcodes and types require backend-wide changes; no general dialect or intrinsic layer. |
| Targets and toolchain | amd64, arm64, and riscv64; C ABI; `qbe` emits assembly and the system C compiler links it. |

### 5.2 Types and memory

**Intuition.** QBE's types exist to make compilation unambiguous and C
interfacing possible. They are not a safety mechanism.

**Formal definition.** The QBE IL documentation states that the types used
are restricted to what is necessary for unambiguous compilation to machine
code and C interfacing, and that unlike LLVM, QBE does not use types as a
means of safety; types are there for semantic purposes. It also states that
there are no pointer types; pointers are typed by an integer type wide enough
to represent all memory addresses. Loads and stores are raw memory
operations. `blit` requires the source and destination spans to be either
non-overlapping or fully overlapping. The IL has no bounds check, no
initialization check, no permission check, and no allocation-origin
generation.

**Positive example (QBE).** A front end emits a loop in non-SSA form and QBE
fixes it up:

```text
@start
  %x =w copy 100
  %s =w copy 0
@loop
  %s =w add %s, %x
  %x =w sub %x, 1
  jnz %x, @loop, @end
@end
  ret %s
```

This is a legal QBE program. QBE's permissiveness is convenient for small
front ends.

**Negative example (QBE).** A load from an address outside the allocation is
compiled without a bounds contract. A front end that wants safety must insert
its own checks, and the IL has no place to state that a check is mandatory.
A `blit` whose ranges partially overlap violates the instruction's
requirement; the IL does not provide a checked alternative. Coda's equivalent
is a checked `load` with liveness, bounds by subtraction, alignment,
permission, initialization, and decoding checks, and a `copy` with an
explicit overlap literal that traps with T21 when overlap is disallowed.

### 5.3 SSA, phi, and trusted input

**Intuition.** QBE trusts its input. If the front end emits a malformed phi
or a value that violates SSA, QBE may compile it incorrectly.

**Formal definition.** QBE's phi instruction chooses one of its arguments
based on the predecessor. The documentation states that QBE assumes that a
variable defined by a phi respects all SSA invariants, and that phi
instructions must not be used unless the author knows exactly what they are
doing. QBE can fix up a program that is not in SSA form, but that convenience
does not make the phi contract checked. QBE's public IL does not center on a
verification-first gate.

**Positive example (QBE).** A correctly formed phi:

```text
@retstmt
  %y =w phi @ift 1, @iff 2
  ret %y
```

The phi names the two predecessors and supplies one value for each.

**Negative example (QBE).** A phi names a predecessor that does not branch to
the block, or a predecessor supplies a value of the wrong type. QBE assumes
the SSA invariant and may compile a program whose meaning does not match the
front end's intent. Coda rejects the corresponding malformed edge with V412
or V413 and rejects a value that is not dominated with V410. Coda also
inspects unreachable blocks, which a trusted-front-end design has no reason
to do.

### 5.4 What Coda adopts and rejects from QBE

| Adopt | Reject |
| --- | --- |
| A small core with a small type set and a small instruction set. | A trusted front end that supplies unchecked SSA. |
| One IL across compile stages. | Types that are not used as a safety mechanism. |
| A clear C ABI boundary. | Raw memory operations with no bounds, initialization, or permission contract. |
| Readability and auditability of a small implementation. | Absence of an effect and alias contract. |
| Fast compilation as a design pressure. | Assuming phi SSA invariants without verification. |

## 6. WebAssembly

### 6.1 Position and structure

WebAssembly is a safe, portable, low-level code format: a virtual ISA with
binary and text forms, validation rules, and execution semantics. The
[WebAssembly Core Specification](https://webassembly.github.io/spec/core/)
defines these layers.

| Property | WebAssembly |
| --- | --- |
| SSA and CFG | Not SSA; an implicit operand stack machine with structured control flow (`block`, `loop`, `if`). |
| Types | `i32`, `i64`, `f32`, `f64`, `v128`, and reference types; core function signatures are numeric and reference types. |
| Memory | Linear memory: a contiguous mutable array of raw bytes with bounds traps; no object-level provenance or permission; shared memory and atomics are in the threads extension. |
| Effects | No Coda-style effect or token layer; memory instructions, traps, and host imports form the boundary. |
| Verification | Validation type-checks functions and instruction sequences before execution, including operand-stack use and structured control. |
| Extensibility | Versioned core specification; WASI as an API layer; Component Model with WIT interfaces and the Canonical ABI. |
| Targets and toolchain | Browsers, standalone runtimes such as Wasmtime, and embedded environments; Wasmtime uses Cranelift. |

### 6.2 Validation

**Intuition.** Wasm validation is a type check of the target module. It
guarantees that the operand stack is used consistently, that structured
control is well formed, and that functions match their signatures.

**Formal definition.** The [Validation](https://webassembly.github.io/spec/core/valid/index.html)
rules define module and instruction validity. Validation checks the operand
stack discipline, control-stack structure, type matching at branch targets,
and module-level well-formedness. Execution of an invalid module is not
permitted. Validation is performed before execution and is independent of the
producer.

**Positive example.** A module whose function body pops two `i32` values for
an `i32.add` and leaves one `i32` result validates. A branch whose label
types match the values supplied on the stack validates.

**Negative example.** A body that pops an `i64` where an `i32` is expected,
or that falls through with the wrong stack height, is rejected by validation.
A module that is valid Wasm can still be a wrong translation of Coda: for
example, a compiler that lowers a Coda load across a stateful call without
preserving the token order produces a valid Wasm module that reads a stale
value. Validation knows the target module's types, not Coda's state-token
semantics.

### 6.3 Linear memory and sandbox

**Intuition.** Linear memory is one contiguous byte array. The sandbox
protects the host and other modules; it does not protect objects inside the
array from each other.

**Formal definition.** Linear memory is a contiguous, mutable array of raw
bytes addressed by byte offsets. A load or store outside the current memory
size traps. Memory can grow. The [Core Specification overview](https://webassembly.github.io/spec/core/intro/overview.html)
defines these properties. The [security considerations](https://webassembly.github.io/spec/core/intro/introduction.html#security-considerations)
state that no program can break WebAssembly's memory model, while also
stating that this does not guarantee that an unsafe language compiling to
WebAssembly does not corrupt its own memory layout inside linear memory.
Object provenance, object lifetime, initialization, and access permission are
not part of core Wasm.

**Positive example.** A Wasm load at an address beyond the memory's current
size traps. The host's memory is not accessible through that load.

**Negative example.** A Wasm program reads a byte range that belongs to a
freed object or an uninitialized object inside linear memory. The address is
within the linear memory, so the sandbox does not trap; only Coda's
object-level checks would detect the error. Coda's memory model therefore
adds origins, generations, initialized ranges, and permissions inside the
Wasm sandbox. Wasm's bounds check is not a substitute for Coda's checks.

### 6.4 Structured control and the stack machine

**Intuition.** Wasm control is structured: blocks, loops, and ifs nest, and
branches target enclosing labels. Coda control is an arbitrary CFG with
explicit block parameters.

**Formal definition.** Wasm instructions manipulate an implicit operand
stack, and control constructs are well-nested. A branch to a label transfers
values of the label's result type. Coda uses typed SSA values and explicit
edges. Lowering a general Coda CFG to Wasm requires structurization. The
proof obligation is that the structurization preserves edge arguments,
simultaneous edge moves, trap order, call order, and divergence.

**Positive example.** A Coda function with a single loop and one exit can be
structurized directly; the loop's block parameters become Wasm locals and the
edge arguments become assignments before the branch.

**Negative example.** A general CFG with irreducible control flow is
structurized in a way that duplicates a block. If the duplicated block
contains a stateful call or a trap, the translation may execute it twice or
change trap order. The Wasm module remains valid. Coda's translation
validation must reject the lowering unless the proof establishes that the
duplication does not change observations.

### 6.5 Traps and numeric nondeterminism

**Intuition.** A Wasm trap terminates execution; Wasm code cannot catch it.
Some numeric results, especially NaN payloads, are not uniquely determined.

**Formal definition.** Wasm traps are terminal for the module's execution,
though the host may catch them. The [Numerics](https://webassembly.github.io/spec/core/exec/numerics.html)
section defines floating-point behavior. When an arithmetic operation
produces a NaN, the result may be a canonical NaN or an arithmetic NaN, and
the sign and payload of an arithmetic NaN are not uniquely determined by the
specification. Coda's determinism is relative to its declared contract. If
Coda emits floating-point code to Wasm, it must constrain NaN behavior in its
profile or accept the target's permitted nondeterminism in the simulation
relation. The v0 implementation uses only `i32` values, so this issue does
not arise there; the v1 floating-point instructions require the contract to
be explicit.

**Positive example.** A Coda profile that requires canonical NaN results
emits Wasm operations plus explicit canonicalization where needed, and its
reference interpreter models the same canonicalization.

**Negative example.** A Coda profile claims bit-identical results for all
floating-point operations but lowers to Wasm without constraining NaN
payloads. Two executions can produce different NaN bit patterns. The
translation validator must reject the claim, or the profile must weaken it.

### 6.6 Wasm as target, not as IR

Coda targets Wasm because it is standard, portable, validated, sandboxed,
and widely implemented, and because using it keeps Coda independent of LLVM,
MLIR, and Cranelift. Coda does not adopt Wasm's stack machine or linear
memory as its internal semantics. Coda emits Wasm Core for low-level target
profiles and treats WASI and the Component Model as separate boundary
contracts (issue #75). Wasm Core uses numeric signatures and linear memory;
the Component Model adds WIT interfaces and the Canonical ABI, and it cannot
be treated as an extension of Coda's core type system.

### 6.7 What Coda adopts and rejects from WebAssembly

| Adopt | Reject |
| --- | --- |
| Validation before execution and a sandboxed target runtime. | Using the stack machine and structured control as Coda's internal semantics. |
| Explicit trap behavior and linear-memory bounds traps. | Treating Wasm validation as Coda translation validation. |
| Capability-based host boundaries through WASI imports. | Treating linear memory as an object model with lifetimes and permissions. |
| Component Model and WASI as separate boundary contracts. | Importing target nondeterminism into Coda's contract without an explicit profile. |
| Wasm as the first target and a portable execution oracle. | Requiring Wasm or its runtime to define Coda semantics. |

## 7. Cross-IR comparison

### 7.1 Structure, types, and memory

| IR | Position | SSA and CFG | Types | Memory |
| --- | --- | --- | --- | --- |
| LLVM IR | General SSA IR across compiler phases | SSA with phi, arbitrary CFG, dominance | Arbitrary integers, floats, vectors, aggregates, opaque pointers, address spaces | Byte memory, provenance and aliasing rules, volatile, atomics, data-race undefined behavior; no linear token |
| Cranelift CLIF | Retargetable low-level codegen IR | SSA with block parameters, dominance | Integers, floats, SIMD, low-level types | Addressable and accessible distinction, `MemFlags`, alias regions, signature effects; no linear token |
| MLIR | Multi-level IR framework | Values and block arguments, regions, dialect-defined control flow | Builtin plus dialect types, extensible | Dialect-defined; no single global memory model; effect interfaces |
| QBE | Small C-oriented backend | SSA-based IL with phi; non-SSA fixup | `w`, `l`, `s`, `d`, `b`, `h`, aggregates; no pointer types | Raw loads, stores, stack allocation, `blit`; no bounds or permission contract |
| WebAssembly | Safe portable virtual ISA | Stack machine with structured control | `i32`, `i64`, `f32`, `f64`, `v128`, reference types | Linear memory with bounds traps; no object-level provenance |
| Coda v1 | Standalone, source-language-independent IR | Typed SSA with block parameters, explicit CFG, all-block inspection, simultaneous edge moves | Closed primitive, pointer, vector/mask, wide/f128/fin, view/collection, handle/reference, built-in sum, function, and aggregate set; linear `state`, `cert`, and concurrency handles; structural equality | Allocation origins and generations, initialized ranges, permissions, bounds by subtraction, alignment, decoding, explicit volatile and MMIO, explicit atomics, GC roots and barriers, thread-local origins |

### 7.2 Effects, verification, extensibility, and targets

| IR | Effects and ordering | Verification | Extensibility | Targets and dependencies |
| --- | --- | --- | --- | --- |
| LLVM IR | Instruction side effects, call attributes, volatile and atomics; alias analysis and MemorySSA | Verifier checks well-formedness and dominance; does not prove undefined behavior absent | Intrinsics, metadata, attributes, new instructions | CPU and GPU targets; `clang`, `opt`, `llc`, `lli`, `lld`; bitcode LTO |
| Cranelift CLIF | Signature `notrap`, `nothrow`, `reads`, `writes`; `MemFlags`; alias regions | Verifier checks SSA, types, dominance, CFG, effects, signatures | Closed backend-internal IR; meta definitions | x86-64, AArch64, s390x, RISC-V 64; Wasmtime |
| MLIR | `MemoryEffectsOpInterface`, `ConditionallySpeculatable`, resources and stages | Layered verifier; base, ODS, traits, interfaces, dialect verifiers | Open dialect system and dialect conversion | Target-neutral; LLVM, SPIR-V, GPU dialects; `mlir-opt`, `mlir-translate`, `mlir-tblgen` |
| QBE | No explicit effect or alias annotations; limited optimization set | Trusted front end; phi SSA assumed | Small codebase; no general extension layer | amd64, arm64, riscv64; C ABI; `qbe` plus a C compiler |
| WebAssembly | No token layer; memory instructions, traps, host imports; WASI capability API | Validation checks types, stack discipline, structured control, and module form | Versioned core; WASI and Component Model as separate layers | Browsers, Wasmtime, embedded; Wasmtime uses Cranelift |
| Coda v1 | Linear state token, closed 20-token effect set with general rows, function effect summaries, named memory profile, explicit memory orderings | Whole-module verifier before execution, optimization, and publication; pass predicates and independent translation validation | Closed v1 feature set, feature flags, explicit versioning, rejection of unknown required semantics | Twelve v1 target profiles: ELF64, ELF32 board, Wasm Core/WASI/Component, Mach-O, and PE/COFF; no LLVM, MLIR, or Cranelift dependency |

### 7.3 Safety and determinism

| IR | Undefined values and poison | Traps and failures | Undefined behavior | Determinism |
| --- | --- | --- | --- | --- |
| LLVM IR | `undef`, `poison`, `freeze`; `nsw`, `nuw`, `inbounds` produce poison | `unreachable` is undefined behavior; traps are expressed through calls and intrinsics | Immediate and deferred undefined behavior; optimizations assume it is absent | Deterministic on a defined input within the target's model, but the set of defined executions is narrowed by undefined behavior |
| Cranelift CLIF | No value-level poison; `iadd` wraps; overflow instructions return a flag | Explicit `trap`, `trapz`, `trapnz`; division traps | `MemFlags` and alias-region producer assumptions introduce limited undefined behavior | Deterministic within the target model; flags may make more programs undefined |
| MLIR | Dialect-dependent; some dialects model undefined behavior | Dialect-dependent | Dialect-defined; no global model | Dialect- and pass-dependent |
| QBE | None at the value level | No checked trap contract; raw memory | Machine-level undefined behavior is the program's responsibility | Deterministic within the target model; no verification gate |
| WebAssembly | No value-level poison; NaN results are nondeterministic | Traps are terminal; bounds violations trap | Valid modules have defined core semantics; sandbox protects the host, not objects inside linear memory | Mostly deterministic; NaN payloads and thread schedules introduce permitted nondeterminism |
| Coda v1 | None; every value is concrete; invalid operations are rejected, checked, trapped, or declared assumptions | Explicit T-codes; terminal; before mutation; preserves earlier observables | Safe well-typed programs have no undefined executions under declared assumptions | Relative to declared target, memory, and environment contracts; canonical encoding and deterministic budgets |

### 7.4 Adopt and reject summary

| IR | Adopted into Coda | Not adopted |
| --- | --- | --- |
| LLVM IR | SSA/CFG/dominance discipline, verifier at parser and optimizer boundaries, observable-memory vocabulary | `undef`, `poison`, `freeze`, `nsw`, `nuw`, `inbounds`, and verifier-only well-formedness |
| Cranelift CLIF | Block parameters, explicit traps, value-plus-flag overflow, signature effects, alias regions as hints | Unchecked `MemFlags`, producer-guaranteed alias disjointness, value-level deferred undefined behavior |
| MLIR | Layered verification, effect interfaces, speculation conditions, resource and stage vocabulary, high-level optimization before Coda | Open-world dialects in the core, opaque unregistered operations, dialect-defined undefined behavior |
| QBE | Small core, simple IL, C ABI discipline, readable and auditable implementation | Trusted-front-end minimalism, types without safety purpose, raw memory without checks |
| WebAssembly | Validation, sandbox, explicit traps, capability imports, first target, separate WASI and Component boundaries | Stack machine and linear memory as internal semantics, Wasm validation as translation validation, unconstrained target nondeterminism |

## 8. Coda's distinct strengths

The following strengths are design commitments of Coda v1. They are stated
against the other IRs so that the difference is concrete. The v0
implementation demonstrates the verification-first gate and exact-output
discipline; the v1 commitments remain to be implemented.

### 8.1 Verification gates execution, optimization, and publication

**Scenario.** A module contains an unexported function with a malformed call
signature. LLVM's verifier checks structural well-formedness but does not
know that this call's effects are incompatible with the caller's signature.
MLIR's verifier would check the operation's own invariants but not the
cross-operation effect contract unless a dialect verifier or pass checks it.
QBE would trust the front end. Wasm validation would never see the function
because it is not in the target module's live set.

Coda's verifier inspects every function, including unexported and
unreachable ones, and checks call arity, call signature, effect coverage, and
state linearity before any pass or target lowering. A verifier rejection has
no trace. A failed incremental update leaves the published module, counters,
cache, and model unchanged.

### 8.2 No implicit poison and ordered traps

**Scenario.** An optimizer wants to delete a bounds guard because the
overflow that would make the guard fail "cannot happen". In LLVM, an `nsw`
flag can encode such an assumption; breaking it yields poison and then
undefined behavior. In Cranelift, a `notrap` flag can make the load
speculative. In Coda, the guard is an observable operation. Deleting it
requires a proof that the guard cannot fail for every admitted input, and the
proof is recorded and rechecked. If the proof is absent, the rewrite is
rejected and the last checked body is retained.

Coda's trap is terminal, occurs before mutation, and preserves earlier
observables. There is no value-level state from which an optimizer can
derive arbitrary behavior.

### 8.3 Linear memory state token and explicit effects

**Scenario.** A program loads a location, calls a function, and loads the
location again. In LLVM, whether the second load can reuse the first depends
on call attributes and alias analysis. In Cranelift, it depends on signature
effects and alias regions. In both systems, an incorrect attribute or region
assignment is a front-end error that the verifier does not prove away. In
Coda, the second load consumes the state produced by the call. If the call
has a write effect, the token order blocks reuse. Splitting the token for
concurrent access requires a `cert_disjoint` certificate or a
`state_split_sync` protocol; joining states intersects permissions and
cannot mint them.

Coda pays for this with token values that make the IR larger. The trade is
explicit: the dependency that other systems recover with analysis is instead
a data-flow fact that the verifier can check.

### 8.4 Independent translation validation

**Scenario.** A pass removes a bounds check or reorders a trap. LLVM relies
on each pass's correctness argument and on undefined behavior assumptions;
Cranelift relies on its verifier and pass tests; MLIR relies on dialect
conversion legality and pass reasoning; Wasm validation checks only the
target module's types. Coda requires each rewrite to have a proof record
naming input, output, rule, side conditions, simulation relation, and checker
revision. Obligations are recomputed from both bodies. A required failed
validation blocks publication, and an optional rejected rewrite retains the
last checked body. Passing samples and optimizer assertions are not proofs.

### 8.5 Complete closed v1 feature set and explicit versioning

**Scenario.** A producer emits an operation or type that the consumer does
not know. MLIR can round-trip an unregistered operation in generic form,
which preserves structure but not meaning. Coda rejects the unknown opcode
with V500 and the unknown type with V300 before optimization. A newer minor
version is rejected with V102 unless a compatibility mode is defined. A
required feature that the reader does not implement is rejected. There is no
silent downgrade.

### 8.6 Standalone, lightweight, deterministic

**Scenario.** A small embedded tool wants to verify Coda modules. It does
not have LLVM, MLIR, or Cranelift, and it does not have Lyren. Coda's
verifier is a small byte-oriented program with a closed input format. It
returns no bytes on success and a byte-offset diagnostic on rejection. The
same input produces the same decision and the same diagnostic. The canonical
writer emits LF and hexadecimal float bits, and a cache hit reproduces the
cold build's bytes. Coda's independence from Lyren is a contract on the IR,
not a restriction on the language used to implement the tools.

### 8.7 Twelve target profiles from one verified core

**Scenario.** The same module is emitted as Wasm Core32, WASI, a Wasm
component, an ELF64 x86-64 or AArch64 image, a Mach-O image, a PE/COFF
image, or an ELF32 board image. Each target's validation checks its own
object or module; Coda's translation validation checks that every target
preserves the source observations. No target's execution model defines the
IR. Coda's target descriptor is part of module identity, so a cache entry
cannot be reused across a target change.

## 9. Ideas Coda does not adopt

| Source | Idea not adopted | Reason |
| --- | --- | --- |
| LLVM | `undef`, `poison`, `freeze` | Deferred undefined behavior gives the optimizer arbitrary behavior when an assumption fails; Coda requires reject, check, trap, or declared assumption. |
| LLVM | `nsw`, `nuw`, `inbounds` as unchecked promises | Overflow and out-of-bounds conditions become poison instead of checked failures. |
| LLVM | A verifier whose obligation is only well-formedness | Coda's verifier must check memory, effect, trap, and target contracts. |
| LLVM | Alias analysis as the only basis for memory transformation | Coda makes effect order explicit in state-token data flow. |
| Cranelift | `notrap`, `aligned`, `readonly`, and `can_move` as unchecked licenses | Each introduces limited undefined behavior; Coda makes the check or the assumption explicit. |
| Cranelift | Alias-region disjointness trusted from the producer | Coda requires a certificate or a sync protocol for a split. |
| Cranelift | A closed backend IR with no global memory contract | Coda has a named memory profile and a target descriptor. |
| MLIR | Open-world dialects in the core | Coda's global invariants need a closed instruction and type set. |
| MLIR | Unregistered operations and types accepted without semantics | Unknown required semantics are rejected before optimization. |
| MLIR | Dialect-defined undefined behavior as Coda's safety contract | Coda's contract must be one verifier's contract. |
| QBE | Trusted-front-end minimalism | Coda is verification-first and checks malformed input. |
| QBE | Types without a safety role | Coda's types distinguish pointers, address spaces, linear values, and aggregates. |
| QBE | Raw memory with no bounds, initialization, or permission contract | Coda checks memory operations and traps before mutation. |
| QBE | Assuming phi SSA invariants | Coda checks edge arity, types, dominance, and all blocks. |
| WebAssembly | Stack machine as the internal semantics | Coda uses typed SSA and explicit CFG. |
| WebAssembly | Linear memory as the object model | Coda tracks allocation origins, generations, initialization, and permissions. |
| WebAssembly | Wasm validation as Coda translation validation | Wasm validation knows target types, not Coda's token and effect order. |
| WebAssembly | Unconstrained NaN and thread nondeterminism | Coda's determinism is relative to an explicit profile that must constrain them. |
| WebAssembly | Component Model as part of the core type system | Component and WASI boundaries are separate contracts. |

## 10. Coda's answer on each axis

- **SSA and CFG.** Typed SSA with block parameters, explicit terminators,
  dominance, exact edge arity and types, all-block inspection, and
  simultaneous edge moves. No phi nodes.
- **Types.** Closed primitive, pointer, vector/mask, wide/f128/fin,
  view/collection, handle/reference, built-in sum, function, and aggregate
  types; address spaces; transparent aliases; structural equality; linear
  `state`, `cert`, and concurrency handles.
- **Memory.** Allocation origins and generations, initialized byte ranges,
  permissions, bounds by subtraction, alignment, decoding, explicit volatile
  and MMIO attributes, explicit atomics, and checked free.
- **Effects and ordering.** Linear state token, closed 20-token effect set
  with general effect rows, function effect summaries checked against bodies,
  named memory profile, and explicit memory orderings.
- **Verification.** Whole-module verification before execution,
  optimization, and publication; rejection with no trace; pass predicates
  and independent translation validation.
- **Extensibility.** Closed v1 feature set, feature flags, explicit
  versioning, and rejection of unknown required semantics.
- **Targets.** Closed twelve-target set with target descriptors; ELF64,
  ELF32 board, Wasm Core32, WASI Preview 1, Wasm Component, Mach-O, and
  PE/COFF; no dependency on another compiler framework.
- **Safety.** No `undef`, `poison`, or `freeze`; reject, checked guard,
  explicit trap, or declared assumption; terminal traps before mutation.
- **Determinism.** Canonical encoding, normative limits, deterministic
  budgets, byte-identical cache results, and determinism relative to declared
  contracts.

## 11. Official sources

The URLs below are the primary references used for this chapter. Local Coda
references are the master ledger and the chapters it maps.

### LLVM

- [LLVM Language Reference Manual](https://llvm.org/docs/LangRef.html)
- [Undefined Values](https://llvm.org/docs/LangRef.html#undefined-values)
- [Poison Values](https://llvm.org/docs/LangRef.html#poison-values)
- [`add` instruction and no-wrap flags](https://llvm.org/docs/LangRef.html#add-instruction)
- [`getelementptr` and `inbounds`](https://llvm.org/docs/LangRef.html#getelementptr-instruction)
- [`freeze`](https://llvm.org/docs/LangRef.html#freeze-instruction)
- [Volatile Memory Accesses](https://llvm.org/docs/LangRef.html#volatile-memory-accesses)
- [Pointer Aliasing Rules](https://llvm.org/docs/LangRef.html#pointeraliasing)
- [Introduction and verifier](https://llvm.org/docs/LangRef.html#introduction)
- [LLVM IR Undefined Behavior Manual](https://llvm.org/docs/UndefinedBehavior.html)
- [Immediate Undefined Behavior](https://llvm.org/docs/UndefinedBehavior.html#immediate-ub)
- [Deferred Undefined Behavior](https://llvm.org/docs/UndefinedBehavior.html#deferred-ub)
- [Propagation of Poison Through Select](https://llvm.org/docs/UndefinedBehavior.html#propagation-of-poison-through-select)
- [The Freeze Instruction](https://llvm.org/docs/UndefinedBehavior.html#the-freeze-instruction)
- [LLVM Atomic Instructions and Concurrency Guide](https://llvm.org/docs/Atomics.html)
- [LLVM Alias Analysis Infrastructure](https://llvm.org/docs/AliasAnalysis.html)
- [MemorySSA](https://llvm.org/docs/MemorySSA.html)
- [Extending LLVM](https://llvm.org/docs/ExtendingLLVM.html)
- [What Every C Programmer Should Know About Undefined Behavior](https://blog.llvm.org/2011/05/what-every-c-programmer-should-know.html)

### Cranelift

- [Cranelift](https://cranelift.dev/)
- [Cranelift IR Reference](https://github.com/bytecodealliance/wasmtime/blob/main/cranelift/docs/ir.md)
- [Static Single Assignment Form and Block Parameters](https://github.com/bytecodealliance/wasmtime/blob/main/cranelift/docs/ir.md#static-single-assignment-form)
- [Control Flow and Traps](https://github.com/bytecodealliance/wasmtime/blob/main/cranelift/docs/ir.md#control-flow)
- [Memory](https://github.com/bytecodealliance/wasmtime/blob/main/cranelift/docs/ir.md#memory)
- [Memory Operation Flags](https://github.com/bytecodealliance/wasmtime/blob/main/cranelift/docs/ir.md#memory-operation-flags)
- [Function Calls and Signature Effects](https://github.com/bytecodealliance/wasmtime/blob/main/cranelift/docs/ir.md#function-calls)
- [Cranelift verifier source](https://github.com/bytecodealliance/wasmtime/blob/main/cranelift/codegen/src/verifier/mod.rs)
- [Cranelift alias analysis source](https://github.com/bytecodealliance/wasmtime/blob/main/cranelift/codegen/src/alias_analysis.rs)
- [Cranelift MemFlags source](https://github.com/bytecodealliance/wasmtime/blob/main/cranelift/codegen/src/ir/memflags.rs)
- [Cranelift instruction definitions](https://github.com/bytecodealliance/wasmtime/blob/main/cranelift/codegen/meta/src/shared/instructions.rs)
- [Cranelift README and targets](https://github.com/bytecodealliance/wasmtime/blob/main/cranelift/README.md)

### MLIR

- [MLIR Language Reference](https://mlir.llvm.org/docs/LangRef/)
- [MLIR Dialects](https://mlir.llvm.org/docs/Dialects/)
- [Defining Dialects](https://mlir.llvm.org/docs/DefiningDialects/)
- [Defining Dialects: Operations and verification order](https://mlir.llvm.org/docs/DefiningDialects/Operations/)
- [Side Effects and Speculation](https://mlir.llvm.org/docs/Rationale/SideEffectsAndSpeculation/)
- [MLIR Rationale and dialect type extensions](https://mlir.llvm.org/docs/Rationale/Rationale/)
- [Dialect Conversion](https://mlir.llvm.org/docs/DialectConversion/)
- [MLIR Verifier source](https://github.com/llvm/llvm-project/blob/main/mlir/lib/IR/Verifier.cpp)

### QBE

- [QBE](https://c9x.me/compile/)
- [QBE Intermediate Language](https://c9x.me/compile/doc/il.html)
- [QBE IL Types](https://c9x.me/compile/doc/il.html#Types)
- [QBE IL Memory](https://c9x.me/compile/doc/il.html#Memory)
- [QBE IL Phi](https://c9x.me/compile/doc/il.html#Phi)

### WebAssembly, WASI, and the Component Model

- [WebAssembly Core Specification](https://webassembly.github.io/spec/core/)
- [Validation](https://webassembly.github.io/spec/core/valid/index.html)
- [Execution](https://webassembly.github.io/spec/core/exec/index.html)
- [Overview: stack machine, structured control, traps, linear memory](https://webassembly.github.io/spec/core/intro/overview.html)
- [Introduction and Security Considerations](https://webassembly.github.io/spec/core/intro/introduction.html#security-considerations)
- [Modules](https://webassembly.github.io/spec/core/syntax/modules.html)
- [Numerics and NaN nondeterminism](https://webassembly.github.io/spec/core/exec/numerics.html)
- [WASI](https://wasi.dev/)
- [WASI GitHub](https://github.com/WebAssembly/WASI)
- [WebAssembly Component Model](https://component-model.bytecodealliance.org/)
- [Why the Component Model](https://component-model.bytecodealliance.org/design/why-component-model.html)
- [Component Model specification](https://github.com/WebAssembly/component-model)
- [Threads proposal](https://github.com/WebAssembly/threads)
- [Wasmtime](https://wasmtime.dev/)
