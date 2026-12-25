# Coda Compared with Other Intermediate Representations

[← 33-refusals-06](33-refusals-06.md) · [Contents](README.md) · [34-comparison-02 →](34-comparison-02.md)

[Coda Wire alpha](contracts.md#extension-proposal) · “Wire v1” here denotes this proposal · Part 1 of 2

This chapter continues in the following files.

- [34 · 5. QBE](34-comparison-02.md)

**Status.** Rationale chapter for the Coda Wire v1 specification. It compares
Coda with LLVM IR, Cranelift CLIF, MLIR, QBE, and WebAssembly along the axes
that the normative chapters depend on. The master ledger
(`coda/.x/spec/36-registry.md`) is the source of every Coda name, type,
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
master ledger; full grammar is in `17-wire.md`.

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
trap with T1 on a zero divisor, and so do `sdiv` and `srem`; the
`*_with_overflow` instructions return a value and an `i1` flag; explicit trap
terminators carry T-codes and occur before mutation (ADR-011).

**Positive example.** In Coda, `%q = sdiv i32 %a, %b` traps with T1 when
`%b` is zero. When `%a` is `INT_MIN` and `%b` is `-1` it gives `INT_MIN`, the
quotient modulo 2^32. A program that must notice an overflow uses
`sadd_with_overflow` and branches on the flag.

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
