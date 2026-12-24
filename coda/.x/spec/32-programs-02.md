# Coda cookbook: Lyren source to Coda IR to Wasm and x86_64 · 2

[← 32-programs](32-programs.md) · [Contents](README.md) · [33-refusals →](33-refusals.md)

[Extension proposal](contracts.md#extension-proposal) · “Wire v1” here denotes the proposed format · Part 2 of 2

## 9. Results

The results for the three stages are:

| Stage | Result for `delta = 41` | Result for `delta = 99` | Result for `delta = 100` |
| --- | --- | --- | --- |
| Coda reference interpreter | `Return((41, state))` | `Return((99, state))` | `Return((100, state))` |
| Wasm | returns 41 | returns 99 | returns 100 |
| x86_64 | returns 41 | returns 99 | returns 100 |

The Coda verifier accepts the module for every input. The reference
interpreter returns the state token as the last result of the internal
function; the external ABI erases it, so the C caller sees only the `i32`
result. The stack origin is invalidated at the return. The final memory has
no live origin from this function. The trace is empty because the function
has no trace, external call, atomic, volatile, or MMIO event.

The `delta = 100` row is the trust-boundary case. The Lyren source's proof
binder `{h @ 0 : delta < 100}` is a caller-side obligation. The source checker
rejects a call with a proof that does not hold. After erasure, the Coda
function has no proof parameter and no overflow check; `add i32` is defined
for every bit pattern. The Coda verifier accepts the module, and the
interpreter returns 100. A C caller that wants the source contract must
ensure `delta < 100` itself. The proof is not a Coda certificate; the Coda
`cert` type is reserved for a disjointness certificate consumed by
`state_split`, not for a general proposition.

The work count of the Coda reference interpreter for `delta = 41` is 9:
`alloc` costs `1 + ceil(4 / 64) = 2`, and the `const`, first store, first
load, `add`, second store, second load, and `return` each cost one. The
entry setup costs zero. The Wasm and x86_64 executions do not have a
reference-interpreter fuel count; their observable result is the returned
value and the absence of a trap.

## 10. Lyren ownership, evidence erasure, and the Coda state token

The correspondence between the Lyren obligations and the Coda runtime
contract is:

| Lyren source fact | Lyren check | Coda residual | Where it appears |
| --- | --- | --- | --- |
| `delta : u32` | Type and usage check; unsigned interpretation | `%delta: i32` bit pattern | Function parameter |
| `{h @ 0 : delta < 100}` | Proof checked before erasure; explicit zero runtime use | No parameter, no check, no certificate | Erased before the Coda module |
| `let cell = mut 0` | Local place initialization and ownership | `alloc ptr<1>, 4, kind stack` and `store 0` | Entry block |
| `cell = cell + delta` | Exclusive write through the place | `load`, `add`, `store` with the state token | Entry block |
| final `cell` | Read of an initialized place | `load` and `return` | Entry block |
| scope exit | Local place dropped; no escape | Stack origin invalidated at `return`; no `free` | Function return |
| no external effect | Source effect check | `alloc`, `read`, `write`, `trap` in the Coda effect set | Function signature |

The Lyren ownership judgment is erased as a source-level proof, but its
runtime consequence is retained as the Coda stack origin and the state token.
The stack origin's lifetime is the function's dynamic extent; the state token
orders the initialization, the update, and the final read; the verifier checks
that the pointer is the owner, that the bytes are initialized before the
read, and that the state is used exactly once. The Coda verifier does not
check a Lyren borrow proof, and the Lyren checker does not check the Coda
state linearity. The frontend adapter is the boundary: it must preserve the
retained values, the evaluation order, the failure behavior, and the cleanup
path.

The state token is not an ownership token. It orders effects on a path and
carries the authority grant set, the initialized-byte set, the liveness facts, and
the provenance facts. The Lyren ownership obligation is discharged in the
frontend; the Coda state token enforces the runtime residual. The Coda
certificate token is also not an ownership token; it proves that two byte
ranges are disjoint and is consumed by `state_split`. The example has no
certificate because the function has no concurrent access and no split. The
example has no `free` because the local place is a stack allocation whose
lifetime ends at the function return; a `free` of a stack allocation is
rejected by the verifier with V615.

## 11. Checklist for an end-to-end lowering

1. Elaborate and check the Lyren names, types, evidence, usage, effects, and
   lifetime obligations before erasure.
2. Erase the proof binders with explicit zero runtime use. Keep the retained
   runtime values and the evaluation order. Do not erase an observable
   computation or a cleanup path.
3. Lower the retained local places, values, and cleanup paths into Coda IR.
   The Coda module must be independently verifiable without the Lyren proof
   terms.
4. Verify the Coda module. The function signature, state convention, CFG, SSA
   dominance, instruction types, effects, state linearity, and memory access
   rules must all hold.
5. Lower the ABI. Remove the state and certificate lanes from the physical
   signature; preserve the entry signature, the calling convention, the
   parameter and result order, and the exported symbol.
6. Lower the target code. Erase the state token, emit the target instructions,
   and emit only the checks that the verifier did not prove.
7. Validate the translation. The proof record names the input, the output,
   the rule, the side conditions, the simulation relation, the checker
   revision, the resource bounds, the assumptions, the obligations, and the
   coverage. The validator recomputes the obligations from both bodies.
8. Publish only a verified module with every required pass validated, every
   proof record independently checked, the resource contracts met after
   lowering and register allocation, the ABI preserved, and the artifact
   sections in the canonical order. The proof records and source maps remain
   outside the executable.
