# Overview and order of work

[Contents](README.md) · [Instructions](instructions.md) · [Memory](memory.md) ·
[Decisions](decisions.md)

Status: proposed. This page says what Coda is for, what Lyren needs from it and in
which order to build that. It replaces chapters 00, 01, 26, 27 and 43. Facts about
main are those of revision `1a84ed0f6`.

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
| Format, verifier, interpreter | Words, calls, flat memory, input and output, charges | Floats, references, owned memory, atomics |
| Passes | Nine | Passes that use tokens, with [checks](verification.md) |
| Wasm | Scalar modules | [Memory and the new forms](wasm.md) |
| Native | arm64 on macOS, whole programs, all of C0 among them | [Linux x86-64](machine.md) first |
| Producer | A [lifter][lift] from B0 images. Types and owners are gone there, so it serves for measurements | The lowering of checked terms |

The tools are written in S0 and built by the Lyren compiler. That is no dependency of
the format.

## 3. Features

The first design had 30 features. Lyren needs five of them
([ADR-075](decisions.md#adr-075)).

| Class | Features | Meaning |
| --- | --- | --- |
| Needed | `core`, `memory`, `sync`, `atomics`, `fnptr` | The [instructions](instructions.md). `f32`, `f64` and volatile access are among them |
| Lowered before Coda | `cert`, `wideint`, `f128`, `fin`, `threads`, `tls`, `channels`, `async`, `handlers`, `effect_rows`, `fail`, `state_regions`, `arena`, `collections`, `niche`, `mutable_views`, `feature_dispatch` | The front end writes them with the needed forms |
| Later | `simd`, `fastmath`, `debug`, `board`, `component`, `dynamic` | Speed, tools and further targets. Programs are correct without them |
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
| Sums, `option`, `result` | A tag and the words of the largest alternative, or the compact code of the [layout](types.md). A match is a `switch` |
| `unit`, `never` | No value. A block that no path leaves by a return |
| `fail e` and `with attempt` | A result list that starts with a tag. The caller branches on it. Several failure types are cases of one tag |
| Slices and strings | A pointer and a length |
| Closures | A function reference and the captured values. A closure that is known at the call needs neither |
| Dictionaries and type parameters | Specialized. What stays open is a record of function references |
| Handlers | A direct call where the handler is known. Else a function reference, or a state machine if the rest of the computation is captured |
| `async` and futures | A state machine whose storage the caller owns |
| Threads, channels, locks, `tls` | Calls at the platform boundary, with atomics and shared storage inside |
| Loans, regions, proofs, usage | Nothing at run time. Loans and owners become [tokens](memory.md) |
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
| Erasure | Only what cannot influence a retained branch, representation or effect. An argument that is used zero times goes only if its evaluation cannot be observed |
| Evaluation | The callee and strict arguments once, in the order of the source. The first failure wins |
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
| **Producer** | P1. Lower checked terms of the next dialect to Wire v1 as it is: words, sums, failures as tags, flat memory, `room` | The programs of the generator suite give the same output through Coda |
| | P2. Function references | Closures and open dictionaries run without a `switch` over all candidates |
| | P3. Owners and loans as tokens | The same programs, with owned memory wherever the verifier has a proof |
| **Machine** | M1. Linux x86-64 on the shared register choice and witness | Whole programs agree with the interpreter and with arm64 |
| | M2. Stack from [charges](memory.md) | A recursion to the last admitted frame does not touch the guard page |
| | M3. Floats, then atomics and volatile, on both processors | Results agree bit by bit. Forbidden outcomes are absent in the model |
| | M4. Wasm with memory and actions | The compiler no longer answers `unsupported instruction` |
| **Format** | F1. `f32` and `f64` in reader, verifier and interpreter | The numeric cases of Lyren |
| | F2. `slot`, `alloc`, accesses, `split`, `merge` | Each claim of the verifier has a module that is refused without it. The interpreter tracks objects and never contradicts the verifier |
| | F3. Atomics, `share`, volatile | The scenarios of Lyren's [memory model][l22] |
| | F4. Shapes for pointers in memory, if the experiment succeeds | A tree and a reversed list verify |
| **After these** | Passes that use tokens, certificates, vectors, further targets | The [optimization plan](optimization.md) and its measurements |

P1 comes first where hands are short. Nothing else shows whether the forms are right,
and it needs no new form at all.

## 8. Coda as the main backend

Today C0 compiles S0 to B0, and a native lowerer turns that into a program. B0 and Coda
stay two contracts with two verifiers. They are compared by output, exit status and
failure.

Coda replaces B0 for ordinary programs when P1, P2, M1 and M2 are done, F1 and M3
cover the operations of the released language, and all of this holds:

1. The compiler builds itself through Coda and the second generation equals the first.
2. Output, exit status and failure agree with the present path on all suites.
3. No safe program reaches a trap or runs out of stack without a report.
4. Build time and run time on the pinned workloads are not worse than today.
5. Images have no hidden dependency, such as a C library or a loader.
6. The bootstrap still works without Coda, from the seed to C0.

Owned memory is no condition for programs without threads and native C code. For others
the [gaps](#10-what-is-missing-for-all-of-lyren) come first.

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

The forms are not sufficient yet. Words, floats, failures, matches, cleanup, closures
that are known and tail calls work. The gaps are at the borders between functions,
memories, threads and foreign code. The first three stop the most programs.

| # | What cannot be written | Why | Suggestion |
| --- | --- | --- | --- |
| 1 | An object that is lent to a call and used or freed afterwards. A `slot` cannot go to any call | A grant in a result cannot name an input, so the caller gets rights for another pointer | A result may name an input. For a call, `r` may come from `rw`, and `r` ranges may overlap |
| 2 | Literals, trees and tables for native C code. Data that two threads use | Flat memory has no address for C and no atomics. Owned memory has no constants and no owner in a structure. Nothing connects them | All access widths, `copy`, `fill` and atomics on flat addresses. An import can take a flat range, which the lowering tests and turns into an address |
| 3 | `box x` with `fail oom`, `pop`, "transfer only on success" | A function has one list of results, and an `own` cannot be absent | Several lists of results. A call then ends its block with one edge for each, as `alloc` does |
| 4 | A library that keeps something between two calls, a callback into the program | Each call of an export is a run, and flat memory starts at 0 | Define an instance that lives as long as the image |
| 5 | Files, clocks, arguments, exit status, a failure of `read` or `write` that the program handles | Imports have no JSON and no step. Lyren links no libc, and no form reaches a system call | Imports first, with a convention for system calls. `main` with arguments and a status |
| 6 | A function pointer from or to C | The type `fn` has no convention | A convention in the type |
| 7 | A function in a data structure without a `switch` over all candidates | No access has the type `fn` | A number of a reference, and a checked way back |
| 8 | Units that are compiled apart | An import never has the internal convention, and two units choose the same flat addresses | That convention inside of one build, and flat data with a movable base |
| 9 | Tables and texts of more than about 140 KB. Constants of a library | Code stores each word, within the limits of a module | A field with bytes at flat addresses |
| 10 | An index that Lyren has proved, without a comparison. Lyren [demands that][l30p] | Only comparisons are evidence | Certificates (decision C). A length that is needed for the proof is kept |
| 11 | An array that is filled in a loop, without filling it before | At a loop head a grant cannot say "the first i have values, the rest not" | A start in a grant, beside pointer and length |
| 12 | An empty vector without a request, two providers of storage, a leak that Lyren permits, an alignment above 16 on arm64 | No form | One small form or rule for each |

`["mul_high_u",a,b]` for 64 bits is no gap in what can be written, but wide integers and
`checked.mul` cost a dozen words without it. The other direction: Lyren never needs
`spend` and `check`, which are main's, nor `fmuladd`, because the front end knows the
target and can choose. Atomic access to a `ptr` has no user before protocols exist.

The order of work above lacks imports, exports with C signatures, objects for C on
Linux, owned memory in the native lowering, and references in the reader and verifier.
P2 needs the last one, P3 needs F2, and M3 needs F1 to F3. Gaps 2, 5 and 9 are suggested
before floats, because nearly every program opens a file and few compute with floats.

## 11. Open questions

| Question | Suggestion |
| --- | --- |
| Do the new forms need another version number? | An old reader refuses them already. Upstream decides |
| May a trap report its reason? (Q4) | Yes, as a diagnostic that no program can read |
| Are lengths in a grant values, constants or both? | Both. A slice needs the value |
| Shapes, certificates or flat memory for trees? | Flat memory now, shapes after an experiment |
| Where do 64-bit flat addresses go? | A module field beside `memory` |
| Who names the platform calls for threads? | The import list, reviewed like foreign code |

[graph]: https://github.com/ubugeeei-prod/lyren/blob/1a84ed0f6/coda/graph/README.md
[lift]: https://github.com/ubugeeei-prod/lyren/blob/1a84ed0f6/coda/lift/README.md
[spec]: https://github.com/ubugeeei-prod/lyren/blob/1a84ed0f6/lyren/.x/spec/README.md
[l22]: https://github.com/ubugeeei-prod/lyren/blob/1a84ed0f6/lyren/.x/spec/22-memory.md#operations
[l26]: https://github.com/ubugeeei-prod/lyren/blob/1a84ed0f6/lyren/.x/spec/26-destruction.md#exit-paths
[l30p]: https://github.com/ubugeeei-prod/lyren/blob/1a84ed0f6/lyren/.x/spec/30-execution.md#operation-preconditions
[l30]: https://github.com/ubugeeei-prod/lyren/blob/1a84ed0f6/lyren/.x/spec/30-execution.md#panic-free-safe-code
