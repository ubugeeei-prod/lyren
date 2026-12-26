# Lyren design notes

[Contents](README.md) · [01 · Development profiles](01-profile.md)

**Extremely early development.** This document separates design goals from what can be exercised in this checkout. The [Japanese book](../book/language-design.html) contains the full discussion and examples. Its chapter 19 identifiers correspond to [the English rule index](38-rules.md). The book and index are drafts. No edition has shipped.

## Language

Lyren explores a functional systems language with deterministic destruction, explicit allocation and no mandatory tracing collector. It uses one binding form for values, functions, types and proofs.

```text
let answer := 42

let byte   := uint 8

let small  := type 0

let exact : answer = 42 := refl

let frame_length : ref (slice u8) -> option u16 :=
  | xs when slice.len xs ≥ 2 ->
    some ((u16 xs[0] << 8) | u16 xs[1])
  | _                        -> none
```

The guard supplies both bounds facts. A checked implementation should read two bytes without copying the input or allocating a proof object. `frame_length` is the case [TYP.SLICE.083](../tests/types/slice/lengths.lyr), which runs natively. The general name of `slice.len` is [`len`](18-interfaces.md#one-operation-one-name).

A local binding shares the result of one evaluation. A nullary closure can start a new computation on each call. Pattern matching and function clauses share the same arm syntax. Effects, usage and borrowing are part of the inferred interface. The goal is to inspect omitted information at the source location, including unresolved constraints.

The [formal fragments](core.lyr) use typed terms indexed by their result sort. The separate [contract examples](contracts.lyr) describe path usage, operation bounds and disjoint memory ranges. The round-trip statement is a goal. Checking a finite model does not establish a general theorem.

## Three measures

Every rule, library function and pass is judged by three questions.

| Measure | Question | Example |
| --- | --- | --- |
| General | Is it one mechanism that a type or a function of a program can join, and no list of special cases? | [`len`](18-interfaces.md#one-operation-one-name) works on every type whose owner says how |
| Controllable | Can a program see each choice that the language makes for it, and make another one? | The path `slice.len` fixes the implementation, a profile fixes what the [processor](35-abi.md#features-of-the-processor) has |
| Free of cost | Is nothing of the abstraction left at run time, and does the generated code show that? | The choice of a dictionary and the evidence for a feature are gone before code generation |

A design that fails one of them says so and gives the reason. None of the three is a
reason for an unsound rule or for undefined behavior.

## Toolchain

All consumers should use the same immutable document revision. Token spelling, comments and invalid text survive parsing. Missing tokens have zero source width. A client can request a partial result, but a recovered hole cannot justify a proof or enter a published interface.

| Consumer | Query | Incomplete input |
| --- | --- | --- |
| Formatter | Original tokens and syntax | Leave uncertain regions alone |
| Completion | Scope and expected type | Offer candidates with assumptions |
| Type preview | Partial elaboration | Expose unsolved variables |
| Rename | Binding identity and references | Refuse ambiguous edits |
| Build | Closed terms, proof and borrow checks | Block affected output |

The [document library](../../document/) splits text into lines and reuses identical line nodes. Real multiline recovery will need lexical and parser state at splice boundaries. The formatter of that library edits only simple single-line bindings. [lyr fmt](../../fmt/) lays out whole files of both dialects.

## Incremental work

Track which results each query actually reads, including unsuccessful lookups. Reevaluate when a dependency changes, stop propagation at unchanged results and commit new dependency edges only with a completed result. A proof body change can leave machine code intact when the proof is opaque and erased. A changed theorem, transparent computation, layout or inlining choice may still invalidate clients.

The [build model](../../../tests/build_model.lyr) compares incremental and fresh results under several cache limits. The [compatibility model](../../../tests/compat.lyr) classifies API and ABI changes. Both simulate policy. They are independent of the [Coda prototype](../../../coda/README.md), which emits actual Wasm.

## Distribution and compatibility

Resolve packages once into a lockfile carrying versions, sources and content identities. Keep interface summaries small. Share identical artifacts by content and evict recomputable fragments within a disk budget. Track the cost of recomputation and bytes rewritten alongside elapsed time.

An edition selects source semantics per package. Dependency boundaries use explicit interface contracts so callers and dependencies can migrate separately. Stable foreign boundaries must name their target, calling convention, layout and symbol contract. Internal calling conventions may evolve when dependents rebuild.

The planned optimizer uses per-function summaries for selective cross-module imports. Full LTO remains an explicit choice. Compare binary size, build latency, peak memory and runtime separately. No comparative speed claim follows from the current microbenchmarks.

## Review policy

1. Name the rule and record the observable change. Preserve the old expectation for regression fixes.
2. Add the smallest reproducer, a nearby valid case and relevant boundary inputs.
3. Keep reference calculations independent from expected answers. A crash, timeout or unsupported feature never counts as a successful rejection.
4. Exercise replay from a fresh path and compare a warm update with a cold computation. Publish the domain covered and remaining gaps.

## Reading

- [Rust incremental compilation](https://rustc-dev-guide.rust-lang.org/queries/incremental-compilation-in-detail.html) and [editions](https://doc.rust-lang.org/edition-guide/editions/index.html)
- [Rowan](https://github.com/rust-analyzer/rowan) and [Language Server Protocol 3.17](https://microsoft.github.io/language-server-protocol/specifications/lsp/3.17/specification/)
- [ThinLTO](https://clang.llvm.org/docs/ThinLTO.html), [MLIR](https://mlir.llvm.org/docs/LangRef/) and [Cranelift](https://cranelift.dev/)
- [Go modules](https://go.dev/ref/mod) and [Go compatibility](https://go.dev/doc/go1compat)
- [Unicode normalization](https://www.unicode.org/reports/tr15/) and [text segmentation](https://www.unicode.org/reports/tr29/)

## Implementation limits and language semantics

Keep the current S0 limits of 62 live words in names per function and
64,512 bytes across frames. They belong to the [bootstrap calling
convention](s0/nested-calls.md), not to source validity. Report an
unsupported lowering before emission if a bound cannot be met. Use
addressable aggregate storage for wide values and an explicit bounded
traversal stack for deep evaluator walks. Account for both in resource
summaries. A change to the S0 envelope requires a separate profile and
matched checker, interpreter and backend tests. Do not silently increase
a limit on one target.
