# No undefined behaviour

[Plan](../optimizations.md) · [Facts](facts.md) · [Order](order.md)

> A verified module has, for every input, exactly the behaviours that
> [the semantics](../.x/spec/semantics.md) lists for it. A pass may use a fact
> only if the verifier can recompute it or recheck it.

The rule has a simple test. Hand the verifier a module with a false fact.
If the module is accepted, the design is wrong, whatever the producer
promised. The specification asks for the same in
[chapter 30](../../lyren/.x/spec/30-execution.md#no-implicit-permission-for-undefined-behavior):
an invalid operation never gives an optimizer arbitrary behaviour.

## What Coda cannot say

These constructs have no encoding. A module that contains one is refused as
an unknown instruction or an unknown field, before any pass runs.

| Construct elsewhere | Why it is out | What Coda has instead |
| --- | --- | --- |
| `undef`, `poison`, `freeze` ([LLVM][ub]) | A value that means "anything" | Each definition has one value of its type |
| `nsw`, `nuw`, `exact`, `inbounds` ([LLVM][lang]) | A flag whose violation is `poison` | A wrapping operation, or a checked one with a failure edge |
| `noalias`, `dereferenceable`, `nonnull` ([LLVM][lang]) | An attribute that nobody checks | Owners, loans and origins in the state tokens (F2) |
| Type tags and alias regions ([LLVM][lang], [Cranelift][alias]) | The producer must keep them right | Disjoint intervals, proved per access |
| `unreachable` ([LLVM][lang], [Zig][zig] in the fast modes) | Control may not arrive, or else | A missing edge, or a block parameter of an empty type (F15) |
| `assume` ([LLVM][lang]) | A condition without a check | A check with two edges, or a [fact record](#facts) |
| `willreturn`, `mustprogress` ([LLVM][lang]) | A loop that must end, or else | A recomputed summary, or a certificate that the loop ends (F13) |
| Fast-math flags ([LLVM][lang]) | One flag, many results | A separate operation that lists its permitted results. The [`fast` scope](../../lyren/.x/spec/15-numeric.md#floating-semantics) permits one contraction and nothing else |
| Lifetime markers ([LLVM][lang]) | Trusted start and end | The life of the owner |
| A guard that only deoptimizes ([LLVM][guard]) | It may fail early at will | A branch to a complete ordinary path |
| A data race | No agreed result | The [memory profile](../../lyren/.x/spec/22-memory.md) named in the module |

LLVM documents the cost of the first row and its relatives. Undefined
behaviour may take effect [before](https://github.com/llvm/llvm-project/blob/f91aa5af0a40d787c7d4afb3c3c20e166dc4c66c/llvm/docs/UndefinedBehavior.md)
an earlier visible event, and [Taming undefined behavior in LLVM][taming]
shows passes that disagree about the meaning of `undef` and `poison`.

Speculation is allowed when it is harmless. A total operation may run early
on any input, because its result is defined and unused. An operation that may
fail, and any load, may run early only with a proof.

## What every instruction does

An instruction of Coda is a machine operation. It has one result or one trap
for every input, and [Wire v1](../graph/README.md#instructions) says which.
Lyren is stricter for some inputs: there the operation
[fails](../../lyren/.x/spec/30-execution.md#operation-preconditions). That is a
rule of the language and not of the instruction. So a lowering from Lyren
emits the comparison and the failure edge in front of the instruction, and
drops them only on checked evidence that the input is in range.

A shift shows both sides. Coda takes its count modulo the width, so it is total
and has no undefined case. In Lyren a count of the width or more fails, and the
shift stands behind the comparison that says so.

| Input | In Coda | In Lyren | Rule of Lyren |
| --- | --- | --- | --- |
| Overflow in `add`, `sub`, `mul` | Modulo 2^w | The same | [chapter 14](../../lyren/.x/spec/14-data.md#arithmetic) |
| Overflow in a checked operation | A comparison and an edge | The failure edge, no value | chapter 14 |
| Divisor zero | Trap | The failure edge | [chapter 16](../../lyren/.x/spec/16-division.md#failure-and-evidence) |
| Signed minimum by −1 | The minimum, remainder zero | The same | [chapter 16](../../lyren/.x/spec/16-division.md#arithmetic) |
| Shift by the width or more | The count modulo the width | The failure edge | [chapter 30](../../lyren/.x/spec/30-execution.md#operation-preconditions) |

This table fixes the rest before it is encoded. "Trap" means the checked trap
of the semantics. Lyren code reaches it only at the boundaries that
[chapter 30](../../lyren/.x/spec/30-execution.md#panic-free-safe-code) admits.

| Input | Result | Source |
| --- | --- | --- |
| Any float operation | One result, one NaN pattern | [chapter 15](../../lyren/.x/spec/15-numeric.md#floating-semantics) |
| Float to integer, not finite or out of range | The failure edge | chapter 15 |
| Switch on something other than an `i32` | Does not verify | [Wire v1](../graph/README.md#endings) |
| Switch on a value without a case | The default. No default only if the type has no other value | F15 |
| Load or store outside the memory of a module | Trap before anything changes | [semantics](../.x/spec/semantics.md#actions) |
| Load of a byte of that memory that was never written | 0 | semantics |
| Load or store outside a live, aligned, permitted interval | Trap before anything changes | [semantics](../.x/spec/semantics.md#memory) |
| Load of a byte of an allocation that was never written | Trap, as above. With a state token the verifier usually refuses it | semantics |
| Allocation without room | The failure edge | [chapter 21](../../lyren/.x/spec/21-resources.md#placement-and-costs) |
| Second free, free of a borrowed slot | Does not verify | semantics |
| Call without room for a frame | Open, see [Q6](order.md#questions) | [chapter 31](../../lyren/.x/spec/31-cost.md#stack-capacity) |
| A cycle that never ends | It runs forever. That is a behaviour, not an error | semantics |
| Fuel ends in an interpreter | `inconclusive`. Neither a trap nor divergence | [semantics](../.x/spec/semantics.md#fuel) |
| The budget of a program ends at a `spend` | The run ends exhausted. That is no trap | [semantics](../.x/spec/semantics.md#actions) |

Checks and their operations stay separate instructions. `load` states its
interval and its check. A pass that proves the interval replaces the pair with
a load that cites the fact. No instruction means "check in debug builds only".

## Order of traps and effects

A state token threads through everything that can be observed. It fixes the
order of effects, traps, failures and calls that may not return.

| Move | Allowed when |
| --- | --- |
| A total operation, anywhere its operands exist | Always |
| Two effects past each other | They use tokens of disjoint state |
| A trap before an effect, or an effect before a trap | Never |
| A trap or an effect past a call or loop that may run forever | Never |
| A trap past total operations | Always |
| Two traps past each other, or merged into one | Only if nobody can tell them apart, see [Q4](order.md#questions) |
| A failure edge past another failure edge | Never. The first failure is part of the [result](../../lyren/.x/spec/02-language.md#laws-and-optimization) |
| A check out of a loop | Only with a second, checked version of the loop for the case that it fails |
| A removed effect | Never. Only a proof that the effect is not observable makes it none |

The Darwin lowerer already uses the sixth line. Every B0 trap ends with status 1 and
no message, so it merges [checks of a segment](../../lyren/compiler/backends/native/darwin_arm64.md#straight-line-segments)
when no output can happen in between. That argument ends on the day a trap
reports its reason.

## Facts

A fact travels beside the module, never inside the emitted program. A record
names the claim, the block or edge where it holds, the values and the version
of each place that it reads. It takes one of five forms.

| Form | Example | The verifier |
| --- | --- | --- |
| Type | A value of `fin 200` | Reads the type of the definition |
| Branch | `n < 1000` on this edge | Recomputes it from the dominating edge |
| Token | This range is not written here | Follows the state tokens |
| Summary | This call ends and has no effect | Recomputes it from the callee |
| Certificate | `i * 4 + 3 < size` | Replays a proof with a small checker |

Only the last form needs data from outside Coda. Coda must work
[without Lyren](../../lyren/.x/spec/32-toolchain.md#lowering-and-coda) and its
proof terms, so the certificate format belongs to Coda, see
[Q8](order.md#questions). The [Tono certificates](../../tono/README.md#certificates)
show that replay is much smaller than search.

A fact ends when a write, a call, a suspension or a synchronization can change
a place that it reads. At a join only facts of all incoming edges remain.
[Chapter 24](../../lyren/.x/spec/24-layout.md#using-proofs-in-coda) states both
rules. A pass that copies a block copies its facts, and a pass that moves an
instruction above the block of its fact loses the fact.

## How a pass is validated

| Layer | Shows | Cost | Required for |
| --- | --- | --- | --- |
| Verifier | The output is a module, tokens and facts still hold | Linear | Every pass, every run |
| Rule proof | A rewrite is right for all inputs and widths | Once per rule | Rules on values (S, C, K) |
| Translation validation | This output refines this input | Per function | Passes that reorganize a function: L, M, G |
| Witness check | Each value is where the code reads it | Linear | Register allocation, block moves, scheduling |
| Reference run | Equal answers on chosen inputs | Per test | Every pass in CI. It finds errors and proves nothing |
| Small-width sweep | A rule holds for all 8-bit inputs | Once per rule | New rules, before the proof |

The [pass obligations](../.x/spec/semantics.md#pass-obligations) say what
"refines" covers: results, memory, traps, calls, device events and divergence.
Known methods fit each layer: [translation validation][tv] per run,
[Alive2][alive2] for single rewrites, the symbolic
[checker of regalloc2][ra2] for allocation, and [CompCert][compcert] for passes
proved once. Cranelift keeps
[specifications beside its lowering rules](https://github.com/bytecodealliance/wasmtime/tree/2984ebe33cde25d67ea118063785fd101690c13b/cranelift/codegen/src/isa/aarch64/spec).

What happens on a failure is part of the rule.

1. An optional rewrite that does not validate is dropped. The last checked
   body stays, and the report names the rewrite and the open obligation.
2. A required step that does not validate stops the build.
3. A reference run that is `inconclusive` counts as no evidence.
4. Every validator has a control: a wrong rewrite that it must refuse. The
   [scenarios](../.x/tests/semantics.jsonl) `semantics_dead`, `semantics_guard`,
   `semantics_spill` and `semantics_target` are the first ones.

## Unsafe code

A Lyren `unsafe` block can state a contract that no checker proves. Such a
fact is marked as an external assumption in the module and stays in the
[audit](../../lyren/.x/spec/30-execution.md#no-implicit-permission-for-undefined-behavior).
Until [Q10](order.md#questions) is answered no pass uses it, so a broken
contract cannot spread through the optimizer.

[alias]: https://github.com/bytecodealliance/wasmtime/blob/2984ebe33cde25d67ea118063785fd101690c13b/cranelift/codegen/src/alias_analysis.rs
[alive2]: https://doi.org/10.1145/3453483.3454030
[compcert]: https://doi.org/10.1145/1538788.1538814
[guard]: https://github.com/llvm/llvm-project/blob/f91aa5af0a40d787c7d4afb3c3c20e166dc4c66c/llvm/lib/Transforms/Scalar/GuardWidening.cpp
[lang]: https://github.com/llvm/llvm-project/blob/f91aa5af0a40d787c7d4afb3c3c20e166dc4c66c/llvm/docs/LangRef.md
[ra2]: https://github.com/bytecodealliance/regalloc2/blob/aa0144fa9a0d9a7b469ee9b5684c6fa0689e0fd9/src/checker.rs
[taming]: https://doi.org/10.1145/3062341.3062343
[tv]: https://doi.org/10.1145/349299.349314
[ub]: https://github.com/llvm/llvm-project/blob/f91aa5af0a40d787c7d4afb3c3c20e166dc4c66c/llvm/docs/UndefinedBehavior.md
[zig]: https://codeberg.org/ziglang/zig/src/commit/82a9aa7f718e7e299a0ebf52e3770620e010a27f/doc/langref.html.in
