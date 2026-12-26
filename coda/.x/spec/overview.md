# Overview and order of work

[Contents](README.md) · [Instructions](instructions.md) · [Memory](memory.md) ·
[Decisions](decisions.md)

Status: proposed. The [extension contracts](extensions.md) settle F0, P2, F1, Flat F3
and M2 and win where this page differs ([status](README.md#status)).

This page says what Coda is for, what Lyren needs from it and in which order to build
that. It replaces chapters 00, 01, 26, 27 and 43. Facts about main reflect `main` at the
time of this proposal (see relative links below).

## 1. What Coda is

Coda is the program form between a checked source language and a machine. The front
end checks names, types, ownership and effects, then drops what a machine does not
need. Coda checks the rest again, transforms it, and writes machine code or Wasm.

| Property | Rule |
| --- | --- |
| Base | [Wire v1 of main][graph]. Its rules for values, blocks, words, flat memory, charges and traps hold as they are |
| Additions | Forms of the same JSON: a type, an instruction, an ending or a module field. A reader that does not know a form refuses it |
| Outcomes | One result or one trap for every input. Nothing is undefined, and nothing is promised without a check |
| Failures | A failure of a Lyren operation is an edge and a value, never a trap |
| Checks | The verifier runs before a module is executed, optimized or published. What Lyren's checker has decided is checked again or not used |
| Size | A form is added only if words, calls and branches cannot say the same without loss for the machine or the optimizer |
| Determinism | The same module, target and options give the same bytes and the same diagnostics |
| Independence | Coda contains no Lyren type names or proof terms. It needs neither Lyren nor LLVM, MLIR or Cranelift, and any front end can use it |

Coda does not do these things:

- It has no source syntax, no open set of dialects and no high-level types.
- It does not check ownership or borrowing of the source. An accepted module does not
  show that the lowering was right. See [section 6](#6-evidence).
- It does not prove that a program ends.
- It cannot make foreign code or a device safe. What they do is a declared assumption.
- It is not the bootstrap path. That stays B0.

“Lyren” here means the language of its [specification][spec], not the dialect that
C0 compiles today.

## 2. What exists

| Part | In main | Proposed |
| --- | --- | --- |
| Format, verifier, interpreter | Words, calls, flat memory, input and output, charges (`coda/graph`) | [Floats](../../graph/floats.md), [references](../../graph/references.md) and [atomic forms](../../graph/atomics.md) are read and interpreted. Owned memory, threads, vectors |
| Passes | Sixteen (`fold`, `ranges`, `dead`, `share`, `pure`/`summary`, `inputs`, `line`, `charges`, `loads`, `hoist`, `given`, `inline`, `embed`, `loop`, `uncalled`, `halt`) | Passes that use tokens, loops/vectors, with [checks](verification.md) |
| Wasm | Flat memory, all Wire v1 actions and charges (`compile`), start data, `"wasm"` imports, [floats](../../graph/floats.md#in-webassembly), [references](../../graph/references.md#in-webassembly), WASI Preview 1 commands (`compile_wasi`, wired into `lyr build` `wasip1`) | [F0 start services, atomics, owned memory, vectors](wasm.md) |
| Native | Seven targets (`x64_linux`, `aarch64_macos`, `aarch64_linux`, `riscv64_linux`, `loongarch64_linux`, `ppc64le_linux`, `s390x_linux`) across `coda/{machine,system,arch,targets}`, plus `thumbv7m` instruction encoder/branches | [F0–F5 forms, C ABI, stack charges, and further targets](machine.md) |
| Producer | Both the B0 [lifter][lift] and [`next_coda`][next_coda] lowering checked next-dialect terms (scalars, ADTs, unions, flat-memory cells/boxes/arrays/vectors/strings, `fail`/`attempt`, closed closures) | Open function references (P2), host/float/thread lowering, owned tokens (P3) |

The tools are written in S0, packaged into nested `coda/*` packages, and built by `lyr`.
That is no dependency of the format.

## 3. Features

The first design had 30 features. Seven need forms of their own
([ADR-075](decisions.md#adr-075)).

| Class | Features | Meaning |
| --- | --- | --- |
| Forms of Coda | `core`, `memory`, `sync`, `atomics`, `fnptr`, `simd`, `feature_dispatch` | The [instructions](instructions.md) and [vectors](vectors.md). `f32`, `f64` and volatile access are among them |
| Written by the lowering | `cert`, `wideint`, `f128`, `fin`, `threads`, `tls`, `channels`, `async`, `handlers`, `effect_rows`, `fail`, `state_regions`, `arena`, `collections`, `niche`, `mutable_views` | What Lyren has of them is as much a condition as the first row. The front end writes it with those forms |
| Later | `fastmath`, `debug`, `board`, `component`, `dynamic` | Tools and further targets. `fmuladd` is there for `fast` already |
| Not used | `gc`, `exceptions` | Lyren has neither a mandatory tracing collector nor an unwinding runtime |

[Later features](later.md) keeps what was decided about the last three classes.

## 4. How Lyren reaches words, calls and branches

| Lyren | In Coda |
| --- | --- |
| Fixed width up to 64 bits | One `i32` or `i64`. The lowering chooses a form for unused high bits and restores it after an operation that can leave it |
| Wider integers, `nat`, `int`, rationals | Several words with calls or inline sequences |
| `fin n` and ranges | A word. The checks of its conversions are comparisons |
| binary16 and binary128 | Library code over words |
| Products and tuples | One value for each field. In memory a layout with fixed offsets |
| Vectors and masks | [`v128`](vectors.md), as many as the lanes fill |
| `refine t p` | The words of t. The predicate is tested where Lyren has no proof, and it leaves nothing behind |
| Choice by processor | [`feature`](vectors.md#4-processor-features) and a function with `needs` (`cpu.find f : option (has f)` evidence propagates `needs` for direct calls; see §4.1 for stored `has f`) |
| Sums, `option`, `result` | A tag and the words of the largest alternative, or the compact code of the [layout](types.md). Direct and mutual recursive sums use immediate tags for nullary constructors and owning handles (`alloc`, `fail oom`) on recursive payload positions. A match is a `switch` |
| `unit`, `never` | No value. A block that no path leaves by a return |
| `fail e` and `with attempt` | A result list that starts with a tag (or an [outcome](instructions.md#outcomes) when owning an object). The caller branches on it. Materialized multi-failure `with attempt` results use Lyren's canonical right-associated binary sum ordered by interface key |
| Slices and strings | A pointer and a length |
| Closures | A function reference and the captured values. A closure that is known at the call needs neither |
| Dictionaries and type parameters | Specialized. What stays open is a record of function references |
| Handlers | A direct call where the handler is known. Else a function reference, or a state machine if the rest of the computation is captured |
| `async` and futures | A state machine whose storage the caller owns |
| Threads, channels, locks | [`thread`, `wait` and `wake`](host.md#4-threads) and library code with atomics on flat memory; per-worker TLS (`with (scope n)`) uses target TLS or worker-context pointers |
| Loans, regions, proofs, usage | Nothing at run time. Owners become [tokens](memory.md), and a loan is a grant that [comes back from a call](memory.md#6-lending-to-a-call) |
| Destructors | Calls on every path that leaves the scope, in the order of [chapter 26][l26] |
| Distinct types with one layout | The same words. Coda has no nominal types, so a boundary that must keep them apart needs a wrapper |

A failing operation shows the pattern. This function shifts left. It returns a tag
and a value, and tag 1 stands for `fail invalid_shift`.

```json
{"version":1,"exports":["shift"],"functions":[
  {"name":"shift","results":["i32","i32"],"blocks":[
    {"args":["i32","i32"],"body":[["const","i32",32],["lt_u",1,2]],"end":["switch",3,[[0,2]],[1]]},
    {"args":[],"body":[["const","i32",0],["shl",0,1]],"end":["return",4,5]},
    {"args":[],"body":[["const","i32",1],["const","i32",0]],"end":["return",6,7]}
  ]}
]}
```

`shift 1 31` returns `0 -2147483648`, and `shift 1 32` returns `1 0`. With evidence
that the count is below 32 the lowering writes only the `shl`.

## 5. Duties of the lowering

There is one lowering from checked terms, and it does not pass through B0. No tool
behind it can notice a mistake here, so these are rules.

| Subject | Rule |
| --- | --- |
| Order | Names, types, evidence, usage, effects and lifetimes are checked first. Then evidence is erased, known dictionaries are specialized, and values, cleanup and closures are lowered |
| Erasure | Parameters marked `@ 0` (proofs, erased indices) are always removed from runtime call signatures and closure environments; call sites still evaluate any observable argument expression in strict source order before discarding its result |
| Evaluation | The callee and strict arguments once, in the order of the source. The first failure wins |
| Choice of memory | By the type and the interface, never by whether a proof was found. Otherwise a stronger analysis would change signatures and sizes. The first lowering takes flat memory for all |
| Safe code | Reaches no trap ([chapter 30][l30]). A comparison with a failure edge stands in front, or there is evidence |
| Impossible edges | Where Lyren has a proof that the verifier cannot repeat, the comparison stays and its other edge ends in `["trap"]` |
| Cleanup | On every exit in reverse order of acquisition, each once. A moved field is not cleaned up. A partly built value has no destructor of the whole. A trap runs no cleanup |
| Allocation | A request stays where the source has it, since [providers can observe it](optimization.md) |
| Tail calls | `tail` between functions of Coda always reuses the frame ([ADR-072](decisions.md#adr-072)). A call with cleanup behind it is no tail call |
| Closures | No universal two-word form and no hidden heap allocation |
| Bounds of cost | A cost that the source analysis does not know stays unknown. It is not written as a bound |
| Unsupported | A construct without a lowering is an error with its name. It is never replaced by something with another meaning |
| Record | The erased evidence, the source effects, the remaining assumptions, target, layout revision and checker revision, stored beside the module. An assumption is not called a proof |

## 6. Evidence

| Claim | Shown by | Not shown by |
| --- | --- | --- |
| The module is well formed and its accesses are safe | The [verifier](verification.md), on its own | A mark that a front end sets |
| The lowering kept the meaning | The same programs in Lyren's reference evaluator and in the Coda interpreter | The verifier |
| A pass kept the meaning | A check from both bodies, and runs that are compared | A valid result alone |
| Machine code is right | The program on the target against the interpreter, and the format checker of the target | A valid object file |
| A build is reproducible | Cold, warm and post-eviction builds with equal bytes, from two paths | |
| The compiler is right | All of the above | A fixed point. It can repeat a shared error |

- Accepted, refused, trap, *exhausted*, unsupported, inconclusive and timeout are
  different outcomes. A report keeps them apart, and unsupported cases count in the
  denominator.
- An oracle is never the implementation under test.
- Each reason of a refusal has a module that is refused for it. Each limit has a case
  on both sides.
- An observation that depends on threads needs the model, or it is inconclusive.

## 7. Order of work

Three tracks run side by side. Later steps need what stands above them in the same
track.

| Track | Step | Done when |
| --- | --- | --- |
| **Producer** | P1. Lower checked terms of the next dialect to Wire v1 as it is: words, sums, failures as tags, flat memory, `room` | Done for the Wire v1 fragment in [`next_coda`][next_coda]; remaining generator cases need F0/F1/F3 or flat-memory deallocation in Program mode |
| | P2. Function references | Closures and open dictionaries run without a `switch` over all candidates |
| | P3. Owners and loans as tokens | The same programs, with owned memory for the types that were chosen for it |
| **Machine** | M1. Native targets on the shared register choice and witness | Done for Wire v1 across seven targets in [`coda/targets`][targets]; F0 (`data`, imports, `ref`) follows next |
| | M2. Stack from [charges](memory.md) | A recursion to the last admitted frame does not touch the guard page. Done [for Linux](../../machine/README.md#the-bound-of-the-stack), open for macOS, a board and functions for C |
| | M3. Floats, then atomics and volatile, on `x64_linux` and `aarch64_macos` (then other targets) | Results agree bit by bit. Forbidden outcomes are absent in the model |
| | M4. Wasm with memory, actions and WASI Preview 1 | Done for Wire v1 (`compile` and `compile_wasi`); F0/F1/F3/F5 forms follow as each format step lands |
| **Format** | F0. Flat memory with [data, all widths, `copy`, imports](host.md), arguments and status | A program reads a file, sorts its lines and writes them. A C program calls a library twice, and the second call sees what the first one stored |
| | F1. `f32` and `f64` in reader, verifier and interpreter | The numeric cases of Lyren |
| | F2. `slot`, `alloc`, accesses, `split`, `merge`, lending to calls, outcomes | Each claim of the verifier has a module that is refused without it. The interpreter tracks objects and never contradicts the verifier |
| | F3. Atomics and threads on flat memory, which need F0 only. Then those on owned memory, `share` and volatile, which need F2 | The scenarios of Lyren's [memory model][l22] |
| | F4. Shapes for pointers in memory, if the experiment succeeds | A tree and a reversed list verify |
| | F5. [Vectors and processor features](vectors.md), which need F0 and F1 | The byte count of the design book gives the same for lengths 0, 1, 15, 16, 17, 31, 32 and 33 with and without vectors |
| **After these** | Passes that use tokens, certificates, loops as vectors, further targets | The [optimization plan](optimization.md) and its measurements |

A step of the machine track also needs the step of the format track with the same forms:
M1 and M4 need F0, M3 needs F1 and F3, P2 needs references in the reader, P3 needs F2.

P1 comes first where hands are short. Nothing else shows whether the forms are right,
and it needs no new form at all. F0 is next, since nearly every program opens a file.

## 8. Coda as the main backend

Today C0 compiles S0 to B0, and a native lowerer turns that into a program. B0 and Coda
stay two contracts with two verifiers. They are compared by output, exit status and
failure.

Vectors are no reason to wait, since B0 has none. All of Lyren needs F5 too.

Coda replaces B0 for ordinary programs when P1, P2, M1, M2 and F0 are done, F1 and M3
cover the operations of the released language, and all of this holds:

1. The compiler builds itself through Coda and the second generation equals the first.
2. Output, exit status and failure agree with the present path on all suites.
3. No safe program reaches a trap or runs out of stack without a report.
4. Build time and run time on the pinned workloads are not worse than today.
5. Images have no hidden dependency, such as a C library or a loader.
6. The bootstrap still works without Coda, from the seed to C0.

Owned memory is no condition for replacing B0 on S0 and pre-alpha programs. Full Lyren
Native Profile 1 conformance (64-bit native pointers, `option (ref a)` in one 8-byte
word, and `foreign` with raw `ptr`) requires owned memory / nullable pointers (F2 + F4
/ gap #7). A program that needs one of the [gaps](#10-what-is-missing-for-all-of-lyren)
is refused.

| Step | Rule |
| --- | --- |
| Before | Coda is an option. Each difference to B0 is recorded with its first differing observation |
| Change | B0 stays as seed, bootstrap path and comparison, with its tests and origin |
| After | Coda compiles a program or refuses it. Nothing falls back to B0 silently |
| Way back | The default returns to B0 if the evidence turns out wrong |

## 9. Terms

| Term | Meaning |
| --- | --- |
| Refusal | The answer of the verifier before a run. It has no trace |
| Trap | The end of a run without a result. Its reason is a diagnostic that no program can read |
| *Exhausted* | The end of a run whose budget is spent. No trap and no result |
| Object | Storage with an identity. A new object at an old address is another object |
| Grant | Permission for a range of one object: which bytes, read or write, with or without values |
| `state` | A linear value that carries grants and orders effects |
| `own` | A linear value: the duty to end an object |
| Linear | Used exactly once on every path |
| Charge | Bytes of the room for frames that a call takes |
| Coda Wire alpha | The working name of this proposal. Older text says “Wire v1” for it |
| Plectra | The old name of Coda. It appears only in old issues and commits |

## 10. What is missing for all of Lyren

The forms are not sufficient yet. With [flat memory, imports and threads](host.md) a
program can hold all of its data, open files, call C and run threads. With step F2 it can
own objects, lend them to calls and return them. These things are left.

| # | What cannot be written | Why | Suggestion |
| --- | --- | --- | --- |
| 1 | A function pointer from or to C, so also `release` of a foreign buffer that C chooses | The type `fn` has no convention | A convention in the type |
| 2 | A function in a data structure without a `switch` over all candidates | No access has the type `fn` | A number of a reference, and a checked way back |
| 3 | Units that are compiled apart | An import never has the internal convention, and two units choose the same flat addresses | That convention inside of one build, and flat data with a movable base |
| 4 | An index into owned memory that Lyren has proved and the [rules for bounds](memory.md#how-a-bound-is-shown) do not show, without a comparison. Lyren [demands that][l30p] | A module carries no proof | Certificates (decision C). A length that is needed for the proof is kept |
| 5 | A thread that gets a `state`, and two threads with a grant for the same bytes | `thread` passes a word | A thread that takes a list of grants as a call does, and gives them back at its join |
| 6 | An owned object in a tree, a list or a sum that stays a value | A `state` is never stored | [Shapes](memory.md#9-pointers-in-memory), step F4 |
| 7 | `option (ref a)` in one word, which [Lyren promises][l24] on native targets | `ptr` has no null, and an address in flat memory has 4 bytes | A pointer that may be absent, with an ending that asks. It comes with F4 |
| 8 | In owned memory: an empty vector without a request, two providers of storage (`with (alloc r)`), bulk arena reset, a leak that Lyren permits, C-layout records passed by value in `imports`/`exports`, and stored `has f` evidence passed to open callees | No form | One small form or rule for each |

Flat memory is a way around 4 to 6 and parts of 8.

`["mul_high_u",a,b]` for 64 bits is no gap in what can be written, but wide integers and
`checked.mul` cost a dozen words without it. The other direction: `next_coda` on main
currently emits `check` for Wire v1 array and flat-memory bounds guards, while the
final panic-free Lyren lowering replaces safe checks with failure edges and emits no
`spend`. `fmuladd` is kept only for explicit `fast` scopes where build evidence records
the contraction decision (`15-numeric.md`). Atomic access to a `ptr` waits for F4 shapes
and protocols.

The order of work still lacks owned memory and references in the native lowering.

## 11. Open questions

| Question | Suggestion |
| --- | --- |
| Do the new forms need another version number? | An old reader refuses them already. Upstream decides |
| May a trap report its reason? (Q4) | Yes, as a diagnostic that no program can read |
| Shapes, certificates or flat memory for trees? | Flat memory now, shapes after an experiment |

[graph]: ../../graph/README.md
[lift]: ../../lift/README.md
[next_coda]: ../../../lyren/coda/README.md
[targets]: ../../targets/README.md
[spec]: ../../../lyren/.x/spec/README.md
[l24]: ../../../lyren/.x/spec/24-layout.md
[l22]: ../../../lyren/.x/spec/22-memory.md#operations
[l26]: ../../../lyren/.x/spec/26-destruction.md#exit-paths
[l30p]: ../../../lyren/.x/spec/30-execution.md#operation-preconditions
[l30]: ../../../lyren/.x/spec/30-execution.md#panic-free-safe-code
