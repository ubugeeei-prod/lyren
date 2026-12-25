# Wire v0 to Wire v1 migration and compatibility

[← 28-wire-v0](28-wire-v0.md) · [Contents](README.md) · [30-examples →](30-examples.md)

[Proposed migration](contracts.md) · The destination is the extension format.

History: no work follows from this chapter. Upstream removed Wire v0 at
`21b7b071`, and the exchange format is JSON (ADR-069).

Status: normative migration policy. Wire v0 is frozen as specified in
`normative-v0.md`. Wire v1 is a separate format with its own reader,
verifier, text form, and binary form. This document defines how a v0
module, error, session, and output are mapped to v1, what compatibility
means, and what must never be inferred.

## 1. Policy

The following rules are mandatory.

* Wire v0 keeps its JSON encoding, its reader, its P1-P9 diagnostics, and
  its Wasm Core binary version 1 emitter.
* Wire v1 is not JSON. Its canonical text and binary encodings are
  defined in `../17-wire.md`.
* A v0 reader must reject every v1 module. A v1 reader must reject v0
  input unless the caller explicitly selects a v0 compatibility mode.
* A v1 reader may expose a v0 compatibility mode. That mode parses v0
  with v0 rules, reports P codes with v0 offsets, applies v0 limits, and
  tags its result as v0. It must not silently upgrade v0 semantics to v1
  semantics.
* Migration is an explicit operation with an explicit target descriptor
  and memory profile. Ordinary builds, verification, compilation, and
  session updates do not migrate v0 input automatically.
* A migrated module is a new v1 artifact. The original v0 bytes remain
  valid v0 input and are not rewritten in place.
* v0 arithmetic semantics, call semantics, evaluation order, export
  selection, and termination behavior are preserved by migration. v1
  may add effects, types, control flow, memory, and diagnostics; it may
  not change the observable behavior of the migrated v0 subset.

## 2. Reader selection

A reader has three possible modes.

| Mode | Accepted input | Diagnostics | Limits |
| --- | --- | --- | --- |
| v0 | Wire v0 JSON only | P1-P9 with raw v0 byte offsets | v0 limits. |
| v1 | Wire v1 text or binary only | V codes | v1 limits. |
| v1 with v0 compatibility | Wire v1 plus v0 JSON when explicitly selected | P codes for v0 input, V codes for v1 input, with the input kind recorded | v0 limits for v0 input, v1 limits for v1 input. |

The mode is an explicit argument or configuration. It is never inferred
from a successful parse. A v1 reader that sees a v0 JSON object in v1
mode must reject it with a v1 diagnostic; it must not attempt to convert
it. A v0 reader that sees v1 text or binary must reject it with P1 at the
first byte that fails v0 parsing. The v0 reader has no feature flags and
no minor version.

The compatibility mode reports the v0 result with a tag that names the
wire version. Downstream code that expects v1 must not consume an
untagged v0 compatibility result.

## 3. Module mapping

A migration request names a source v0 module, a target descriptor, a
memory profile, and a v1 module name. The v1 module name is a required
identifier matching `[a-z][a-z_0-9]{0,95}`, and the request must supply
it; the tool must not invent it. The target descriptor supplies the
triple, endianness, pointer width, its own target feature set, address
spaces, calling conventions, stack alignment, maximum alignment, object
format, relocation model, code model, freestanding flag, and optional Wasm
profile required by the v1 module. The memory profile supplies the model
and its allow flags. The migration tool must not invent any of these
values.

The target descriptor's `features` field is the target feature set
(`sse2`, `neon`, `simd128`, and the other recognized target features). It
is a separate namespace from the module feature set (`coda.v1.core`,
`coda.v1.memory`, `coda.v1.atomics`, `coda.v1.sync`, `coda.v1.cert`, and
`coda.v1.fnptr`). Target features are never added to the module feature
set.

A valid migration profile for a v0 module that contains no memory uses
the v1 `single_thread` memory profile and the module feature set exactly
`{coda.v1.core}`. Internal v0 functions map to `cc coda`; exported v0
functions map to the target's external calling convention. The caller
must still supply the target descriptor explicitly, and the descriptor
keeps its own target features. A different memory profile may be legal
for v1 but is not the v0 mapping because v0 has no memory, atomics,
volatile operations, or device operations.

The mapping is:

| v0 construct | v1 construct | Conditions |
| --- | --- | --- |
| Module object with `version: 0` | v1 module with major 1, minor 0, the v1 module name from the request, exactly one target descriptor, exactly one memory profile, and module feature set exactly `{coda.v1.core}`. | The migration request supplies the module name, target descriptor, and memory profile. The target descriptor carries its own target features. |
| `exports` | v1 exports with the same decoded names. | Every v0 export is preserved. v1 export order is canonicalized by the v1 writer; v0 export order remains irrelevant. |
| `functions` | v1 functions preserving the v0 declaration order. | The v1 resolver resolves forward references before checking, so a v0 forward call remains a forward call. |
| Function `name` | v1 module symbol `@name`, with `cc coda` when the function is not exported and the target's external calling convention (`c` for native targets, `wasm` for Wasm targets) when it is exported. | Functions have no linkage or visibility field. An exported function is external with default visibility; an unexported function is module-internal. `cc coda` on an exported function is rejected with V705. A call site uses the callee's convention. |
| Function `inline` | v1 `inline normal`. | v0 has no inline attribute; migration does not add `always` or `never`. |
| Function `args` | v1 function parameter list of `args` values of type `i32`, named `%arg0` through `%arg{args-1}`. The entry block is labeled `^entry` and receives the same parameters in the same order. | `args` is 0 through 128. |
| Function `body` | The entry block instruction sequence. Instruction `i` becomes one v1 instruction with result label `%{i}`. | The entry block is the only block. |
| Function `ret` | A `return` terminator selecting the value with the same index: `return %arg{r}` when `r < args`, otherwise `return %{r - args}`. | The v0 result is one `i32`. |
| Empty v0 `body` with at least one argument | Entry block `return %arg{r}` for the selected argument `r`. | v0 already rejects the zero-argument, zero-instruction case. |
| `["const", n]` | `const i32 n`. | `n` is the exact signed i32 value accepted by v0. |
| `["add", a, b]` | `add` on two `i32` values. | Wrapping modulo 2^32. |
| `["sub", a, b]` | `sub` on two `i32` values. | Wrapping modulo 2^32. |
| `["mul", a, b]` | `mul` on two `i32` values. | Wrapping modulo 2^32. |
| `["call", name, ...args]` | Direct `call @name(...args)`. | The callee signature is the migrated function signature. No state operand or state result is added. |
| v0 value index | v1 SSA value: an index `r < args` is `%arg{r}`; an index `r >= args` is `%{r - args}`. | Arguments map to entry block parameters; instruction `i` maps to result `%{i}`. |
| v0 function with no call and no reachable recursive cycle | v1 function with empty effects. | A function with no call cannot exhaust the call stack and has no call that can trap. |
| v0 function with at least one call and no reachable recursive cycle | v1 function with empty effects, or with the optional over-approximated effect `trap`. | A call contributes only the callee's `trap` and `diverge` control effects. The v0 callees declare neither, so no `trap` is required. |
| v0 function that can reach a recursive cycle | v1 function with the effect `diverge`, plus `trap` only if some called function has `trap` (optional over-approximation). | The migration computes call-graph reachability to a cycle. A call to a recursive-reachable callee contributes `diverge`; a call itself does not trap. |
| v0 `exports` with no `main` name | v1 module with the same exports; no `main` export is added. | v1 does not add `main`; an executable target profile may require its own entry symbol. |

No v0 construct maps to a v1 block other than the entry block, a block
parameter other than an entry parameter, a branch, a trap terminator, a
memory instruction, an allocation, a state token, a certificate, an
atomic instruction, a volatile or MMIO access, a function reference, an
indirect call, a tail call, a global, an import, a type alias, a sync
declaration, or a resource contract. A migration tool must not insert
those constructs merely because v1 supports them.

A v0 module has exactly one block per function and one result. The
migrated v1 function therefore has one basic block whose terminator is
`return`. The entry block is labeled `^entry` and has no predecessors.
The function has no state effect and no state parameter or result. The v0
function's effects are empty except for `diverge` on functions that can
reach a recursive cycle (and any optional over-approximated `trap`).

The migration must preserve the v0 export set and the call graph of live
functions. Dead functions remain present in the migrated v1 module even
though a later v1 backend may remove them during reachability lowering.
The migration does not run dead-code elimination and does not renumber
functions. A v1 backend removes functions not reachable from the selected
roots under the same liveness rule as the v0 emitter; the call graph of
emitted functions is preserved after that removal. A v1 session may
renumber functions later under its own content-addressed keys, but the
migrated module's symbol names remain the v0 names.

## 4. Effect analysis

v0 has no effect declarations and no explicit trap instruction. A v0
function can nevertheless fail to terminate through a recursive call
cycle. The migration computes the directed call graph from every function
to its callees. A function is recursive-reachable when it can reach a
cycle in that graph.

The v1 call rule fixes the migrated effects. A `call` contributes the
callee's `trap` and `diverge` control effects to the caller; the call
instruction does not trap by itself. A v0 callee declares neither effect
except that a recursive-reachable callee declares `diverge`. Therefore the
base migration assigns `{diverge}` to every recursive-reachable function
and the empty effect set to every other function. A function that calls a
recursive-reachable function is itself recursive-reachable and receives
`diverge` by the same reachability computation. A function that calls only
total callees receives no `trap` and no `diverge`.

Adding `trap` conservatively is allowed as an optional over-approximation,
but it is not required by the v1 call rule and must not be justified by a
claim that every call traps. If a migration adds `trap` to a function, it
must add `trap` to every caller that can reach that function, so the
declared effect set covers every call and the v1 verifier accepts the
result. The migration must not omit `diverge` from a recursive-reachable
function.

T19 (`stack_overflow`) and T20 (`fuel_exhausted`) are run-contract traps,
not function effect tokens. A migrated function with no `trap` effect can
still be stopped by a bounded run contract; that does not change its
declared effect set.

The v0 scalar execution semantics and the v1 operational semantics must
agree on the migrated subset. For an export with no recursive cycle, the
v1 reference interpreter returns the same i32 residue as the v0 scalar
interpreter for every input. For an export that can reach a cycle, the
v0 interpreter may diverge; a bounded v1 execution may return
inconclusive at the fuel limit. A fuel stop, host stack exhaustion, or
engine limit is inconclusive, not proof of divergence.

## 5. Diagnostic mapping

A v0 rejection and a v1 rejection use different namespaces. P codes remain
the v0 diagnostics. V codes are the v1 verifier diagnostics. The following
table is a conceptual correspondence between failure classes; it is not a
claim that the same input causes the v1 code. A v0-only limit or structure
may have no v1 counterpart because v1 accepts the input or because the
condition does not exist in v1. Rows marked "no v1 counterpart" produce no
V code. The mapping is for diagnostics and migration reporting. It does
not change v0 output: a v0 compatibility mode still emits the P line with
the v0 byte offset.

| v0 code | v0 condition | v1 code or codes | v1 condition |
| --- | --- | --- | --- |
| P1 | Malformed JSON structure, missing token, mismatched token, unexpected end of input | V103 `malformed_header`, V107 `truncated_input` | Malformed header or field; input ends before a declared length. |
| P1 | Trailing non-whitespace bytes | V108 `trailing_bytes` | Bytes remain after the module. |
| P1 | Escape other than `\u` or malformed hexadecimal digit in an escape | V103 `malformed_header` | Malformed string escape or field. |
| P1 | Malformed number grammar | V505 `invalid_constant` | Constant is malformed or does not fit its type. |
| P1 | Input above 819,200 bytes | no v1 counterpart at this size | v1 accepts encoded or decoded modules up to 67,108,864 bytes; V117 fires only above that v1 limit. |
| P1 | Empty `exports` or empty `functions` array | no v1 counterpart | v1 allows zero exports and zero functions. |
| P2 | Invalid name character, empty name, decoded escape violation | V200 `invalid_identifier` | Identifier does not match the lexical rule. |
| P2 | Name longer than 96 bytes | V201 `name_too_long` | Identifier exceeds 96 bytes. |
| P2 | Nonzero upper byte in a `\uXXXX` escape | V200 `invalid_identifier` | Decoded identifier is invalid. |
| P3 | Number outside the signed i32 domain | V505 `invalid_constant` | Constant does not fit its type. |
| P3 | Number is not an exact integer | V505 `invalid_constant` | Constant is malformed. |
| P3 | Accumulator overflow or saturated nonzero exponent | V505 `invalid_constant`, V813 `value_or_offset_overflow` | Constant or value overflows its representation. |
| P4 | Unknown field or duplicate field | V103 `malformed_header` | Malformed field; JSON field duplication has no separate v1 code. |
| P4 | Missing required field | V103 `malformed_header` | Header or field is missing or malformed. |
| P4 | `version` other than 0 | V101 `unsupported_major_version` | Major version is not supported. |
| P5 | Duplicate function declaration | V205 `duplicate_function` | Function name is duplicated. |
| P5 | Duplicate export | V208 `duplicate_export` | Export name is duplicated. |
| P5 | Unresolved name in a call or export | V203 `unresolved_symbol` | Symbol reference has no declaration. |
| P5 | Distinct-name count differs from function count | V203 `unresolved_symbol` | A name has no declaration. |
| P6 | Call arity disagrees with the recorded arity | V512 `invalid_call_arity`, V513 `invalid_call_signature` | Call argument count or signature differs. |
| P6 | Declaration arity disagrees with the recorded arity | V205 `duplicate_function` | A second declaration of the same symbol is rejected. |
| P6 | Call with more than 128 arguments | no v1 counterpart at this size | v1 allows up to 1,024 function parameters; a mismatch against a callee of different arity is V512, and a 129-parameter callee is valid. |
| P6 | `args` field above 128 | no v1 counterpart below 1,024 | v1 accepts 129 through 1,024 function parameters; V808 fires above 1,024. |
| P7 | Operand index at or above `i + 128` | V407 `undefined_value` | Operand refers to no definition. |
| P7 | `ret` field at or above 10,128 | V419 `return_signature_mismatch` | Return values differ from the function results. |
| P7 | `ret` at or above `args + ops` | V419 `return_signature_mismatch` | Return value does not match an existing definition. |
| P7 | Operand needs more than `args` values | V407 `undefined_value`, V409 `use_before_definition` | Undefined or use-before-definition value. |
| P8 | Unknown instruction name | V500 `unknown_opcode` | Opcode is not in the v1 instruction set. |
| P9 | More than 10,000 distinct names | no v1 counterpart at this size | v1 allows up to 65,536 declarations of each module kind; its V8xx limit fires only above the v1 limits. |
| P9 | More than 10,000 functions | no v1 counterpart at this size | v1 allows up to 65,536 functions; V801 fires above that v1 limit. |
| P9 | More than 10,000 instructions in one function | no v1 counterpart at this size | v1 allows up to 1,000,000 instructions per function; V806 fires above that v1 limit. |

When a v0 module is accepted, migration produces a v1 module that the v1
verifier must accept. If the v1 verifier rejects the migrated module, the
migration is failed and no v1 artifact is published. The failure is
reported with the V code and the v1 location, and the original v0 module
remains the only published input. A v0 rejection never reaches migration,
so the v0-only rows in the table do not create a V diagnostic.

## 6. Session mapping

v0 sessions and v1 sessions are separate APIs. A v0 session uses the
names `session_workspace`, `session_start`, `session_reset`,
`session_replace`, `session_rebuild`, `session_size`, `session_emit`,
`session_rebuilt`, `session_reused`, `session_omitted`, `session_cached`,
`session_current`, `session_snapshot`, `session_input`,
`session_capacity`, `session_save`, and `session_matches`. A v1 session
uses the distinct `session_v1_*` names defined in
`../24-sessions.md`. No v0 name is aliased to
a v1 operation.

The v0 cache key contains decoded names, arity, `ret`, instruction
opcodes, operands, call target names, final Wasm function indices, and
target arities. The v1 cache key includes at least the v1 wire version,
target descriptor digest, memory profile, feature set, query kind and
schema, compiler semantics, logical origin, function identity and
signature, body identity, resolved call indices, options, ordered input
observations, layout identity when the query depends on layout, and proof
or evidence identity when the query depends on proof. The full field list
is in section 8 of the session document. A v0 cache entry is not a v1
cache entry. A v1 reader must not read, interpret, or promote a v0 cache
entry. A v1 session must not read a v0 session workspace.

A v0 session update that rejects input preserves the published model,
module, counters, and FIFO. A v1 session update that rejects input
preserves the published module generation, counters, cache, and leases.
The v0 and v1 status values are separate contracts. The v0 meanings are
the per-call values in section 2 of the session document and the v0
session library; the v1 meanings are defined independently in section 7
of the session document. A v1 call must not be interpreted with v0 status
meanings even where numeric codes coincide. A migration tool that consumes
a v0 session snapshot must treat the Wasm bytes as opaque v0 output,
compare them only against v0 expectations, and start a new v1 session for
any v1 work.

A v0 in-place edit is an optimization of the current v0 session. It is
not a v1 requirement. A v1 session may implement content-addressed
fragment reuse and atomic publication without an in-place patch path. A
v0 session's fallback to the full path, rollback guarantees, eviction
order, and settlement rules remain v0 behavior and are not carried into
v1 by naming equivalence.

## 7. Wasm output compatibility

The v0 Wasm output contract is frozen byte for byte. For a v0 module, the
current emitter writes the header and the four sections in the order
specified in `normative-v0.md`. Names determine function order, export
order, and code order; arities determine type order; liveness is rooted
at exports; dead functions are not emitted; each live body encodes every
instruction; calls are direct; no explicit trap is emitted; the return is
a trailing `local.get` and `end`.

A v1 backend must produce valid WebAssembly Core binary version 1. Its
canonical ordering and section set are specified in
`../21-wasm.md`. A v1 output for a module that uses
v1 memory, control flow, atomics, state, or traps may contain sections
and instructions that v0 never emits. That output is not required to be
byte-identical to a v0 emitter output.

For a migrated v0 module, the following compatibility rules apply:

* The v0 output compatibility profile is the named profile `v0-compat`,
  defined in section 12.1 of
  `../21-wasm.md`. When the caller requests
  `v0-compat`, the v1 backend must reproduce the v0 bytes exactly. This
  includes section order, type order, function order, export order, code
  order, local layout, instruction encoding, call indices, and the return
  trailer.
* The v0 export set is exactly the decoded names in the v0 `exports`
  array. The `v0-compat` profile exports every name in that set and
  treats `main` as an ordinary export name; a module whose `exports` does
  not contain `main` emits no `main` export.
* Without `v0-compat`, the v1 backend must emit
  a valid Wasm module whose observable execution agrees with the v0
  semantics. It must not emit memory, table, global, import, start,
  data, or custom sections for a migrated v0 module unless the selected
  target profile requires a declaration that v0 has no equivalent for.
  A target profile that requires such a declaration is not a v0
  compatibility target.
* The v1 backend must validate its output before publication. Validation
  must not alter the bytes. A v0 compatibility output that fails Wasm
  validation is a failed migration, not a v0 error.
* A v1 backend must preserve the v0 export set and the call graph of live
  functions for a migrated module. The migrated v1 module preserves the
  full v0 call graph before reachability lowering; the backend may remove
  dead functions under the same liveness rule as the v0 emitter. It may
  renumber functions only under the v1 session key rules, and it must
  record the final call indices in that key.
* The `v0-compat` profile has its own cache key: the profile identifier
  and version, the digest of the v0 module bytes, and the frozen v0
  emitter identity defined by section 8 of `normative-v0.md`. It is not
  the v1 Core32 cache key and is not the v0 session fragment cache key. A
  `v0-compat` entry must not be reused as a v1 Core32 entry, and a v1
  Core32 entry must not be reused as a `v0-compat` entry.
* The v1 backend must not insert an explicit trap, bounds check, memory
  check, or state token for a migrated v0 function. The v0 function has
  no such operation. A recursive call may still reach T19 at run time on
  a bounded target.
* The v1 output must be deterministic for a fixed module, target
  descriptor, memory profile, feature set, and option set. Cold, warm,
  and post-eviction outputs must be byte-identical.

The v0 emitter's process contract is also preserved under `v0-compat`:
read one module, write Wasm to stdout, emit the P line and exit 1 on v0
rejection, exit 0 on success, keep output private until exit zero, and
keep standard error empty.

## 8. v0 limits and their treatment

The v0 limits are frozen as v0 reader behavior:

| Limit | Value | v0 diagnostic |
| --- | --- | --- |
| Input bytes | 819,200 | P1 at offset 819,200 for the 819,201st byte. |
| Functions per module | 10,000 | P9 at the 10,001st function brace. |
| Instructions per function | 10,000 | P9 at the 10,001st instruction bracket. |
| Arguments per function | 128 | P6 at the `args` value. |
| Arguments per call | 128 | P6 at the comma before the 129th argument. |
| Distinct names | 10,000 | P9 at the 10,001st name start. |
| Name length | 96 decoded bytes | P2 at the 97th character or its escape. |
| `ret` raw guard | 10,128 | P7 at the `ret` value. |
| Termination | Unchecked | No diagnostic. |

The 819,200-byte cap is a v0 reader contract and a host resource cap. The
specification records both facts and does not resolve them by silently
widening the v0 reader. A v0 compatibility mode in a v1 reader preserves
819,200 bytes. A v1 reader in v1 mode uses the v1 input limit, which is
67,108,864 bytes for the encoded or decoded module. The two limits are
not interchangeable.

The session limits are current native session implementation limits:
108,000 input bytes, 108,000 model bytes, 3,000 distinct names, 4,096
symbol slots, 234,984 cache bytes, 2,048 buckets, 862,800 workspace
bytes, and a 24-bit cache limit clamped to 16,777,215. These are part of
the v0 session API contract where they are observable through status 1 or
status 2. They are not Wire v0 schema limits and are not inherited by v1
sessions. A v1 session uses v1 hard limits and its own configured local
budgets; a lower local limit must reject with a V8xx code and must not
truncate input.

Every v0 module accepted by the v0 reader fits the v1 hard limits. The v0
maximum input is 819,200 bytes, the maximum function count is 10,000, the
maximum instruction count per function is 10,000, the maximum argument
count is 128, the maximum name length is 96 bytes, and the maximum
distinct-name count is 10,000. The v1 limits are 67,108,864 bytes,
65,536 functions, 1,000,000 instructions per function, 16,777,216
instructions per module, 1,024 function parameters, 1,024 function
results, 96 identifier bytes, and 65,536 type, global, sync, import, and
export declarations. The v1 encoded form adds target and memory metadata,
but the v0 maxima remain far below the v1 maxima. A migration must still
measure the encoded v1 module and reject it if any v1 limit is exceeded.
The 819,200-byte v0 input cap also bounds the total instruction count well
below the v1 per-module limit of 16,777,216 instructions.

## 9. Migration tests

A migration implementation must include the following tests. Each test
states an input, an operation, and an observable result.

1. **v0 reader rejects v1.** Feed v1 text and v1 binary modules to the v0
   reader. Expect P1 at the first byte that fails v0 parsing and no
   Wasm output; the reader emits only the P diagnostic line.
2. **v1 reader rejects v0.** Feed valid v0 JSON to the v1 reader in v1
   mode. Expect a V diagnostic and no published module.
3. **Explicit compatibility mode.** Feed valid v0 JSON to the v1 reader
   with the v0 compatibility mode explicitly selected. Expect acceptance
   tagged as v0, the same P diagnostics on rejection, and the same
   819,200-byte limit.
4. **All v0 verifier cases.** For every accepted case in the 94-case
   Wire corpus, migrate the module with an explicit target descriptor,
   memory profile, and v1 module name, verify it with the v1 verifier,
   and execute every export in the v0 and v1 reference interpreters for
   the same inputs. Expect the same i32 result for every nonrecursive
   export.
5. **All v0 rejection cases.** For every rejected case, expect the v0
   P diagnostic from the v0 reader and no migrated module. For cases
   whose failure has a v1 counterpart in section 5, also construct the
   equivalent v1 input and expect the mapped V diagnostic. Cases whose
   failure is v0-only (the 819,200-byte cap, the 10,000 limits, the
   128-argument limit, and empty arrays) have no v1 counterpart: the
   equivalent v1 input is accepted up to the v1 limits and must not be
   expected to produce a V code.
6. **Example module.** Migrate `../../../examples/poly.json`, verify the
   v1 module, compile it, and evaluate input 4. Expect 18. The exported
   `main` maps to the target's external calling convention. With the
   `v0-compat` output profile, compare the Wasm bytes with
   `../../../examples/poly.wasm` and expect equality.
7. **Identity function.** Migrate a function with `args: 1`, `body: []`,
   and `ret: 0`. Expect an entry block that returns its parameter, and
   expect the v1 verifier to accept it.
8. **Forward call.** Migrate a module whose first function calls a
   function declared later. Expect a direct v1 call to the later symbol
   and an accepted v1 module.
9. **Self recursion and mutual recursion.** Migrate a self-recursive
   function and a mutually recursive pair. Expect `{ diverge }` on every
   recursive-reachable function, or `{ diverge, trap }` only when the tool
   chooses the optional `trap` over-approximation, acceptance by the v1
   verifier, and inconclusive bounded execution rather than a claim of
   divergence.
10. **Dead function.** Migrate a module with an unexported, uncalled
    function. Expect the function to remain in the v1 module and to be
    verified, and expect the v0 compatibility Wasm output to omit it
    according to the v0 liveness rule.
11. **Name and arity limits.** Test a 96-byte name, a 97-byte name, a
    call with 128 arguments, a call with 129 arguments, an `args` value
    of 128, and an `args` value of 129. Expect P2 for the 97-byte name and
    P6 for the 129-argument call and the 129 `args` value from the v0
    reader. The 96-byte name and the 128-argument cases are accepted by
    both readers. For the v1 side, a 97-byte identifier is V201, a
    1,025-parameter function is V808, and a 129-argument call to a
    128-parameter callee is V512. A 129-parameter function and a
    129-argument call to a 129-parameter callee are accepted by v1. The
    v0-only limits of 128 arguments and 129 `args` do not produce V808.
    The v1 identifier limit is 96 bytes, and a longer identifier is V201 in
    both text and binary form; V816 applies only to a string or constant
    data value above 16,777,216 bytes.
12. **Input limit.** Test an 819,200-byte input and an 819,201-byte
    input in v0 mode. Expect acceptance and P1 at offset 819,200
    respectively. Test a v1 module near the 64 MiB limit in v1 mode and
    expect V117 above it. The v0 819,201-byte rejection does not imply
    V117 for a v1 module of the same size.
13. **Session separation.** Run the v0 session differential suite and the
    v0 session edit, eviction, rollback, and capacity suites. Expect
    unchanged v0 results. Open a v1 session on the same source and expect
    v1 status values, v1 keys, and no v0 cache reads.
14. **Output validation.** Compile a migrated v0 module with the v1
    backend under the `v0-compat` profile, validate the Wasm with an
    external validator, and compare cold, warm, and post-eviction outputs
    byte for byte. Expect equality and expect the `v0-compat` cache key to
    differ from the v1 Core32 key.
15. **No silent upgrade.** Feed v0 JSON to a v1 session update without a
    migration step. Expect rejection. Feed a v1 module to a v0 session.
    Expect rejection. Feed a v0 module to a v1 reader with v1 mode.
    Expect rejection.
16. **Diagnostic namespace.** Inspect every v0 rejection and every v1
    rejection. Expect no V code from the v0 reader and no P code from the
    v1 verifier. Expect the v0 compatibility mode to emit P codes only.

## 10. Procedure

A conforming migration performs these steps in order.

1. Read the v0 module with the v0 reader. Reject on any P1-P9 failure.
   Do not start migration from a partially parsed module.
2. Require an explicit target descriptor and memory profile. Reject the
   request if either is absent. Require the v1 module name. Do not infer
   a target from the host.
3. Build the v0 call graph. Mark every function that can reach a cycle.
   Assign `{ diverge }` to every function that can reach a cycle and the
   empty effect set to every other function. Do not add `trap` merely
   because a function contains a call. If the tool chooses the optional
   `trap` over-approximation, propagate `trap` to every caller that can
   reach the function.
4. Emit the v1 module in the canonical v1 form with the required module
   name. Preserve function names, function order, parameter counts, value
   numbering, instruction order, call targets, export names, and return
   selection. Label the entry block `^entry`, name parameters `%arg0`
   through `%arg{args-1}`, name instruction results `%0` through
   `%{ops-1}`, use `cc coda` for unexported functions, use the target's
   external convention for exported functions, and preserve the v0 export
   set without treating `main` specially.
5. Run the v1 verifier. Reject on any V code. Do not publish a partial
   module.
6. Optionally run the v1 backend with the `v0-compat` output profile and
   compare bytes with the v0 emitter. Report any difference as a failed
   compatibility test.
7. Publish the v1 artifact only after verification and any requested
   compatibility comparison succeed. Keep the v0 source and v0 output
   unchanged.

A migration tool must be deterministic. It must not use wall-clock time,
worker order, checkout path, or host endianness as semantic identity. It
must not write the v0 source file. It must not modify a v0 session's
published state. It must not treat a successful parse as a successful
verification.
