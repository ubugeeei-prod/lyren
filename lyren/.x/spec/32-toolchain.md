# Implementation and compatibility

[31 · Resource contracts and cost queries](31-cost.md) · [Contents](README.md) · [33 · Self-hosted builds](33-build.md)

[Specification](README.md) · Book pp. 295–320 · [Architecture](00-design.md) · [Stage contracts](contracts.md)

## Distribution and trust

Default standalone native programs and the compiler core require no
external runtime dependencies. Link statically with no language runtime,
dynamic loader, libc (including static libc) or CRT startup objects. Keep
the native seeds and the self-hosting bootstrap freestanding with direct kernel
services, bounded storage, no allocator and no third-party crates. Explicit
application FFI is opt-in. Wasm imports are explicit. Host build tools
and temporary test adapters have separate dependencies.

### Cryptographic providers

Delegate cryptographic algorithms and protocol verification to established
implementations. Lyren owns the typed boundary, trust policy and decision
to accept evidence. Do not write a replacement primitive or protocol,
including as a fallback. See [acceptance cases](../tests/crypto.jsonl).

| Consumer | Permitted dependency |
| --- | --- |
| Seed and bootstrap | No embedded third-party crypto. Verify pinned bootstrap inputs outside the seed. |
| Post-bootstrap compiler and build driver | Only approved, statically linked SHA-256 code for content identities. |
| Package operations | Explicit host providers for [distribution and verification](44-packages.md#verification-providers). |
| Applications | Explicit [service providers](19-services.md#cryptographic-services) selected for the target. |

The digest exception is a build-time source dependency whose code ships
inside the consuming tool. Keep it out of unrelated target programs and
the bootstrap chain. No general-purpose TLS stack, certificate store,
credential helper or signing library comes with this exception. Any
further primitive requires a separate reviewed change to this allowlist.
No subprocess per hash in the target design. Existing host commands in
[Linux](../../build/native/tools/query.lyr) and [macOS](../../build/native/tools/darwin.lyr)
are transitional adapters.

Before admitting a provider, pin upstream source, release, exact revision,
independently verified source digest, license, transitive inputs, generated
sources, build tools and flags. Record supported targets, maintenance and
security update ownership in the distribution inventory. Review changes
and rebuild affected binaries on updates. A digest cannot authenticate its
own implementation. Require an independent trust path for the initial pin.

Test the actual linked boundary against upstream known-answer vectors and
an independent implementation. Include empty and binary inputs, chunked
reads and supported target variants. Compare successive clean builds and
report retained bytes. Inspect link maps and inputs for forbidden libraries,
allocation and startup dependencies as well as undefined symbols, program
headers and dynamic entries. Reject any forbidden dependency even in a
static binary. No upstream library is selected by this contract.

### Repository and bootstrap stages

Keep one repository. Keep the seed, self-hosting C0 core and Linux handoff in [bootstrap](../../bootstrap/), the [S0 dialect](s0/) here, compiler passes and target backends in [compiler](../../compiler/), the standalone IR in [Coda](../../../coda/), document services in [document](../../document/), rules and Lyren models in this directory, fixtures in [tests](../../../tests/) and reproducible checks in [.x](../../../.x/). The [CLI](../../build/) and [language server](../../lsp/) are separate applications. Keep shared semantics out of individual CLI and editor adapters. Use Lyren for new tool implementations. Preserve observations while retiring temporary host programs, including scripts embedded in documentation.

The [Linux handoff](../../compiler/standalone/) already produces standalone
C0 tools. The [native workspace CLI](../../build/) needs no compiler of
another language and reads [configuration modules](../../compiler/build/) of
S0. C1 through C3 are planned stages. The [Lyren checker](../../elaborate/)
is written in S0 and accepts part of their language.

| Stage | Scope and acceptance |
| --- | --- |
| [B0](../../bootstrap/b0/) | Validate a bounded instruction image before execution. Check integer operations, calls, branches, storage, stream I/O and fuel. Keep parsing, compiler policy and target lowering outside the seed. |
| [S0](s0/) | Revision 7 is the explicit, first-order compiler-writing dialect with byte sequences, local bindings, products, named sums, match and an invocation arena. Its ASCII lexer and unsigned slash are dialect-specific. |
| [C0 core](../../bootstrap/c0/core/) | Compile the supported subset to B0. The core is written in full Lyren. Compare its [S0 in the tree](../../bootstrap/pinned/README.md) with what the tools of a boot write. Compare the checked-in image with two rebuilds under pinned inputs. Keep the provenance of the first translation and independently audit it. A fixed point cannot verify the translating program. |
| [Native prototype](../../compiler/backends/native/) | Lower validated B0 records directly to static Linux x86-64 ELF or to [objects](../../compiler/backends/native/darwin_arm64.md) for macOS on arm64. Reject invalid images before writing bytes. Check exit status before consuming output. Compare observable bytes and termination with the interpreter under comparable budgets. Fixed instruction slots and native trap reporting are prototype choices. The combined C0 front end and backend share an instruction buffer and already rebuild a byte-identical native compiler for the supported S0 subset. Compare direct output with the two-step route. Independent reconstruction remains separate. |
| C1 | Write in the preceding subset. Introduce modules, polymorphism and borrowing. |
| C2 | Add effects, dependent elaboration and a small independent evidence checker. |
| C3 | Extend to paths, universes and the remaining language. Keep formal definitions, executable judgments and theorems in Lyren. |

At each transition pin source, toolchain, target, options and dependencies. Compare successive binaries, interfaces and observations. Record expected representation changes and the first generation where they occur. Preserve the original image audit even when later builds agree. The Rust reference is retired, so keep the starting artifact reproducible and its provenance documented.

### Retiring S0

C1, C2 and C3 name compiler capabilities. They add no source dialects.
Use [one checked program](33-build.md#one-checked-program) for the editor,
reference execution and target lowering. Keep the interpreter as an
independent observation of checked behavior. Native and Wasm code share
verified Coda where supported. An implementation of a pass in S0, an S0
source input and a pass that emits S0 are three separate dependencies.

For [the migration](../../../.github/GOALS.md#no-s0-is-left),
retire a route at its last consumer. Require the following evidence.

- Exercise cold builds, reuse after an edit and separate compilation.
  Compare accepted and rejected programs, diagnostic locations, public
  schemes, assumptions, cleanup and observable results, including stream
  I/O and termination. Use matched host inputs and budgets. For concurrent
  runs compare permitted outcomes under the same replay choices.
- On each supported host record build CPU and elapsed time, peak memory,
  output size and execution cost separately for the same workloads.
  Include programs that read input. Repeat noisy measurements. Investigate
  regressions in each dimension before switching. Keep size and resource
  limits fixed during comparison.
- Build the driver, build library and compiler with their replacements.
  Replay the [two clean generations](33-build.md#bootstrap-exit-criteria)
  from the pinned successor image with C0 tools unavailable. Audit the
  image's origin independently. Trace configuration evaluation, tool builds,
  tests, editor requests, templates and release packaging. Require no
  active S0 reader, joined S0 unit, full-to-S0 module bridge,
  [pinned S0](../../bootstrap/pinned/README.md) or S0 code generator,
  including on a refusal or a cache miss.

Retain original inputs and expected observations for historical replay.
Remove live selection of S0, its templates and bridges with their last
uses. A former `dialect := s0` declaration must then report a migration
error. Never silently reinterpret a pinned project.

## Lowering and Coda

Check names, types, evidence, usage, effects and lifetime obligations before erasure. Keep transparent computation available where conversion reads it. Erase irrelevant evidence and specialize known dictionaries. Lower runtime values, explicit cleanup paths and closures into an independently verifiable IR. Other language front ends must be able to use Coda without a Lyren installation or Lyren proof terms. Learn from LLVM, MLIR and Cranelift without requiring any of them to build or run.

[Wire v2](../../../coda/graph/README.md) has a closed schema, functions of blocks with inputs, words of 32 and 64 bits, one memory of bytes, operands that dominate their uses and checked calls. No instruction has an undefined case. Verify before emission and after each rewrite, and keep the last checked body. Retain exports and the callees that they reach. A witness checks where the [machine path](../../../coda/machine/README.md) puts each value. A [target](35-abi.md#names-of-targets) is a processor and a system, chosen apart. Owned memory, other processors and an interface for passes require explicit verification and versioning. The native B0 path is separate.

## ABI and storage formats

Use a versioned internal convention where all participants can rebuild. Flatten arguments and remove known environments only there or behind a preserving wrapper. Stable external boundaries name the target, symbol, calling convention, layout, lifetime, ownership, mutability, release function and failure policy. No unwinding or cancellation across an unprepared frame. Test C calls both ways with two u32 arguments, then a byte tag and four-byte count. At alignment four expect offsets 0 and 4 and size 8. Ignore padding contents. Buffers need an address and length. Retention requires an explicit lifetime or ownership transfer.

The participants that can rebuild are the members of one build. Only they share a memory:

- The driver knows all of them, gives each object its place in the data, and links them with one heap, one layout of failures and one numbering of function values. So owners, functions and failures may cross between them, as they do between the files of one program.
- A build can have several roots. Each keeps its exports, and all stand in the one image.
- The identity of the convention is the key of the build. A linker refuses an object with another key, so nobody has to compare versions.
- The source of a caller writes an ordinary import. `foreign (unit := ...)` is what the splitter makes of it and no form of the language.
- Artifacts of different builds keep a memory each and meet at their exports, by the external boundaries above.

Write ELF64 directly first. Mach-O objects for arm64 exist too. Relocatable ELF and PE/COFF are follow-on targets. Wasm Core uses numeric signatures and linear memory. Specify component and WASI contracts separately [#75](https://github.com/lyren-lang/lyren/issues/75). Include only reachable code and data in ordinary executables. Keep proof terms, package indexes and compiler state out of them.

The proposed development container has a read-only index with magic, version, target identity and count. Each entry stores kind, flags, offset, stored length, expanded length and content digest. Validate bounds and limits before decoding. Reject unknown mandatory sections and skip unknown optional ones. Load signatures on lookup, transparent bodies on reduction, evidence on rechecking, IR on optimization, code on linking and source maps on demand. See the [artifacts profile](34-artifacts.md).

### Linking several roots

A library image can expose the union of the exports of several roots
without a `main`. An executable still selects one entry. Form the
reachable graph by resolved identity. A dependency reached by two
paths occupies one place. Preserve the export of each distinct binding.
Reject different definitions of the same external symbol, even for
equal signatures or identical code.

Plan data ranges and alignments, shared runtime storage, failure tags
and function identities once for that graph. Fix them before emitting
absolute offsets. Check ranges and arithmetic before publication.
Never search the words of an object for addresses to rebase. Reuse an
object only under its recorded convention and placement assumptions.
Earlier queries retain their [own dependencies](#incremental-builds).
Root traversal order and parallel completion order cannot decide the
layout or which definition wins.

Compute [stack requirements](31-cost.md#stack-capacity) over calls
across roots as within one unit. Account for simultaneously live
frames, cycles, cleanup and any reentry from outside. A call within
the build cannot reset a limit by crossing an object boundary.

For [#10256](https://github.com/lyren-lang/lyren/issues/10256), build
two library roots A and B that share a third unit. In A allocate an
owner and pass it with a function to B. Have B invoke it, release
the owner once and return a failure that A handles. Require the same
handler, one shared initializer and one release with the roots
reversed and in a single unit. Reject a second definition of A's
export and, separately, substitution of B from another build.
The [direct library request](../../coda/link/README.md#library-request)
implements this case for objects from one plan. See the
[regression](../../build/tests/coda.lyr).

### Modules built apart

A build can join the modules of a program into one unit, or compile each of them with the
interfaces of the others and link the objects. Cost decides which. Both ways must agree on

- the verdict, with the rule and the place of the first error,
- the value or the failure of the program,
- what it writes and in which order, and its exit status.

A move across an object boundary carries the [destruction
obligation](26-destruction.md). The receiver of an argument, a result or a
failure owns its live parts, even if only another object constructs them.
The same paths must release each owner exactly once in either build.

Code size, names of symbols and time may differ. So may the number of calls that wait
before the stack is full. A build apart may refuse a program that
the joined one accepts, if an interface cannot carry what the program needs. It then names
the reason and leaves no executable. It never builds a program that does something else.

An inferred failure keeps its payload type and layout across a call. A bare
`fail` in a row allows failures of any type. The [interface](../../coda/split/README.md#failure-payloads)
then carries the function body so that the program can determine the failure
columns before emitting the call.

Native objects agree on the [wait tables](../../coda/split/README.md#tasks) for
lines, connections and child processes. A missing or inconsistent wait descriptor
prevents linking. Target restrictions on host operations still apply.

A loan passed across modules keeps the address of the original place
and the same lifetime. Coda lowers [address-taking functions](../../coda/split/README.md#addresses-of-inputs)
with their callers when an effect or a local call reveals that need.

Loans of the same [constant aggregate](../../coda/split/README.md#shared-constants)
share one place across objects. Reordering the objects at link time
preserves the contents, address identity and initialization of the value.

The [current implementation](../../coda/split/README.md) refuses these only apart. The
first rows need a step that changes functions together with all their callers, and no
object has them all:

| Program | Why |
| --- | --- |
| A loan forwarded to a pointer read in another module with no sign of it in the signature or local calls | The forwarder cannot tell that the caller must supply a place |
| A letter that stands for a function, a local function with letters, and a local handler | Each use makes a function of its own |
| A clause that answers an operation of the host | Another object asks the host itself |
| A constructor or a word of the language as a value, where it needs a function around it | That function belongs to the program |
| A function value that would have to cross a raw object interface | A [returned closure](../../coda/split/README.md#returned-closures) can instead be built in the caller from the maker’s body. Closure tags and environment layouts are local to an object. |
| A constant arena that two modules reach, also through a generic function | Its slots are counted for the whole program |
| A cycle through stubs alone without `diverge` | No module sees what ends it |
| A public function whose type hides a function or an operation of the program behind a name of another module | A function value and a handler hold for one object |
| A function that opens a scope only through a function of another module, without `async` in its type | Its type does not tell, and an interface is made from one tree |
| A program that Coda refuses and the generator takes | An object has no generator |
| A module that exceeds a [limit](../../build/commands.md#modules-and-files) together with what it imports | Each module is a unit of its own |
| Calls in one module whose frames take more than 8 MiB without a recursion | All objects [share that room](../../coda/split/README.md#the-room-for-frames) |

Removing a row is an improvement. A new one needs an entry here and a program in
[apart/](../../build/tests/apart/), which the
[test](../../build/tests/separate_agrees.lyr) builds both ways.

## Incremental builds

The [self-hosted build contract](33-build.md) defines how
ordinary Lyren configuration produces a checked graph before execution.

1. Request an artifact for a pinned revision. Record exactly the observations read by each query, including unsuccessful lookups, searched scopes, selected operations, configuration and source locations when observable.
2. Validate dependencies in observation order. On a changed branch input, recompute and replace obsolete edges. Treat mutually recursive groups as units. Publish complete results and edges together. A cancelled calculation cannot overwrite a newer snapshot.
3. Stop propagation when the observed result fingerprint is unchanged. Editing an unused sibling must not invalidate clients. An opaque proof edit requires rechecking but can leave erased code unchanged. Changing its statement, a transparent body, layout or selected instance may invalidate clients. Separate positions from public semantic identity.
4. Require warm, cold and post-eviction results to agree. Share immutable sources, expansions, fragments and debug data by content. Pack small entries, separate indexes and compress large cold data first. Lease live inputs. Verify temporary writes before atomic publication. Evict recomputable data within an explicit disk budget. Measure bytes rewritten and work repeated.

### Optimization budgets

Development builds favor function-local compilation and reachability. Release builds use summary indexes and selected imports with deterministic work and growth budgets per package. Size builds prioritize reachability and savings. Full LTO explicitly requests all reachable bodies. Record summary reads separately from imported body dependencies. A normal direct call may require only a signature and relocation.

Share specializations only when representation, operations, cleanup, effects and identity observations agree. Preserve exports, address-taken functions and external registration roots. Identical bytes alone cannot justify merging observable addresses. Remove debug or unwind metadata only when the selected profile permits it.

Compare zero-cost abstractions against hand-written code with equivalent checks and semantics. Report runtime distributions, instructions, allocations, stack, code duplication and executable bytes. Measure clean builds, one-function edits, no-op builds, proof edits, peak memory, cache footprint and write volume separately. Pin hardware, versions, workloads and flags. Go and MoonBit inform build and portability goals, Zig size, C, C++ and Rust native cost and safety comparisons, Node.js tooling latency, LLVM, MLIR and Cranelift backend comparisons, and Lean, Rocq and Agda proof workloads. Faster-than-Rust execution and Go-scale builds are goals without a demonstrated general ranking.

## Packages and editions

Manifest requirements name direct dependencies and ranges. Lock exact versions, origins, content identities, features, targets and build dependencies. Resolve again only on explicit update. Frozen builds fail on missing or mismatched inputs. Distinguish logical package origin from content hash. Edits preserve nominal identity, separate dependency versions retain distinct identities and public crossings need explicit conversion.

There is one edition today, so a manifest, a lock and an artifact name none, and a field
for it is an error. The rules of this section begin with the first incompatible change
after a stable release, which is what makes a second edition. Then every manifest says
which one it has, and one without a word has the first. During pre-alpha a change of the
language [replaces the old form](../../../.github/CONTRIBUTING.md#breaking-changes-during-pre-alpha).

Select an edition per package. Support earlier source editions across dependency boundaries through explicit public contracts. Keep experiments named and off by default. Migrations operate on resolved bindings, reparse under the new edition and compare types, dictionaries, evaluation order, effects and proof assumptions. Do not auto-apply changes with uncertain meaning. Keep the original usable until migration succeeds. Address soundness defects promptly with a reproducer, affected versions and migration notes.

Compare from the old client's viewpoint. A stack bound tightened from 128 to 64 bytes is compatible. The reverse weakens the guarantee. Added effects, new closed alternatives or changed reduction breaking `refl` can be major changes. Review additions affecting instance resolution. Classify external layout changes separately as ABI breaks. Recheck old clients, including prior proof search budgets. Diagnostic wording is deliberately unfrozen.

## Editing and conformance

[Refactoring and explanations](54-refactoring.md#what-an-editor-must-explain)
specifies how to trace a predicate, a type choice and a propagated
effect across edits. A displayed abbreviation never closes an open row.

Build, highlighting, completion, formatting, rename and `^?` share immutable revisions, lossless tokens and semantic queries. Keep bad bytes, comments and original spelling. Missing tokens have zero width. Convert byte and UTF-16 coordinates against the same revision. Check lexer and parser state on both sides of a reused region. Reject stale edits and compare incremental results against fresh parsing. Leave uncertain formatting regions intact. Require idempotence. Rename by resolved identity only. Show open goals and assumptions in partial answers. Recovery holes cannot justify proofs or published interfaces.

A completion works within a budget of its own. When that runs out, the answer says that names may be missing. A diagnostic, the result of a build and the meaning of a program never depend on whether a completion was whole. [`lyr complete`](../../lsp/completion.md) takes the budget as an option.

An edit of a grammar reaches the source that uses it and nothing else. So a parser may keep the tree of a declaration if the declaration has the same tokens and its operators the same order and associativity, and it has to read each other one again. The result is the tree of a reading from scratch. [`lyr reparse`](../../syntax/reread.md) shows what it kept and compares both.

For human and AI changes record the stage, rule, old observation, new observation and smallest reproducer. Add a nearby success, failure and boundary case. Keep an independent oracle. Compare semantic observations under the [test protocol](../../../tests/README.md). Separate rejection from traps, crashes, timeouts and unsupported inputs. Require deterministic replay from distinct paths and environments. [Edit scenarios](../../../tests/edits.jsonl) and [compatibility scenarios](../../../tests/compat.jsonl) constrain policy models. Passing those models alone cannot certify the compiler.

### Incremental document changes

For a [document change][change] in Lyren's UTF-16 language server, start
from the open document. Require a newer version. Apply the changes in
order, keeping intermediate revisions private. A full replacement sets
the entire text for the next change. For a ranged change use these rules.

1. Compare the original zero-based (line, column) pairs in document order.
   Reject a missing line or a reversed range, even if both columns would
   reach the same line end. Both endpoints refer to the same snapshot.
2. Count UTF-16 units from the start of each line. Use the
   [editor policy](49-unicode.md#lines-and-their-endings). CR, LF and CRLF
   each end one line. A final terminator leaves an empty line. An empty
   document has line zero. Exclude the terminator from the line length.
   Under the [LSP position rule][position], a column beyond the line
   means its end, before any terminator. Require an
   [exact scalar boundary](49-unicode.md#positions-belong-to-a-view)
   there or at the requested column. Reject a split surrogate pair.
3. Replace the half-open byte range. Resolve subsequent changes against
   the resulting text, including a CR and LF newly joined at either edge.
   Reuse a cached position only if it still agrees with a fresh traversal.

Publish the new text and version together. A stale version or one invalid
change leaves both untouched. A valid edit may produce invalid Lyren syntax.
On `"ab\r\ncd"`, inserting at (0, 9) puts the text after b. A range
from (0, 9) to (0, 8) fails. These are rules for applying changes.
The current [point lookup](../../lsp/position.lyr) gives no hit beyond a
line. See the [edit cases](../../../tests/compiler/lsp/edits.lyr) and
[version and rollback cases](../../../tests/compiler/lsp/documents.lyr).

[position]: https://github.com/microsoft/language-server-protocol/blob/gh-pages/_specifications/lsp/3.17/types/position.md
[change]: https://github.com/microsoft/language-server-protocol/blob/gh-pages/_specifications/lsp/3.17/textDocument/didChange.md

### Inferred input hints

Use the same revision, resolved binder identity and inferred domain as
`^?` for each [pattern](04-typed-clauses.md#pattern-annotations). Project
the signature onto the clause in application order. Descend into products
by checked projection. Instantiate dependencies with the actual binders.

```lyren
let env.core.(array.(array), num.(nat, u8))

let length : (n : nat) -> array u8 n -> nat :=
  | size xs -> size
```

The hint on xs reads `array u8 size`. The signature's local name n does
not bind occurrences in the clause. For long heads the editor may show
one binder per visual line, with types alongside names. Preserve product
grouping and source order. Hide already written domains by default. Keep
all hints out of source bytes, clipboard text, formatter input, syntax
trees, interface identity and build dependencies. An unresolved domain
may show its open goals. Never display a stale concrete answer.

An explicit insert-type action edits only the requested pattern. Write
`(x : u8)` for one ordinary binder, `(x : u8, y)` when annotating the
first component of a pair, and `left := (x : u8)` inside a labeled
pattern. Preserve comments, usage, implicitness and singleton commas.
Do not add a group annotation to a sibling merely sharing the same type.

Require a current, printable solution in scope. Reparse and recheck the
proposed edit against the same dependencies. Offer it only if the input
shape, resolved names, generalization, selected overloads, instantiated
arguments, effects, ownership and checked meaning are preserved up to
renaming and conversion. Never invent a name for an inaccessible type,
capture a local, or commit a recovery placeholder. If validation is
inconclusive, leave the hint read-only. On a concurrent edit discard the
proposal and recompute. Formatting alone never inserts inferred types.
