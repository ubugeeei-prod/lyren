# Static verifier

[← 13-execution-03](13-execution-03.md) · [Contents](README.md) · [14-verifier-02 →](14-verifier-02.md)

[Coda Wire alpha](contracts.md#extension-proposal) · “Wire v1” here denotes this proposal · Part 1 of 4

This chapter continues in the following files.

- [14 · 9. CFG, SSA, and dominance: V4xx](14-verifier-02.md)
- [14 · 13. Limits and resource contracts: V8xx](14-verifier-03.md)
- [14 · 20. Effect handlers and continuations](14-verifier-04.md)

Status: normative Wire v1 verification contract. This file is part of
[verification](13-execution.md). The authoritative list of types, opcodes, error codes,
trap codes, targets, limits, and effects is
[`36-registry.md`](36-registry.md). This file fixes the verification
rules, the check order, the diagnostic format, and the boundary between
static verification and execution. Where this file and 36-registry.md
differ, 36-registry.md is authoritative and this file is corrected.

The v1 feature set of ADR-064 is part of this contract. The verification
codes V630-V651 and V720-V739 and the trap codes T24-T38 extend the closed
tables for the v1 features. The conditions, report points, and check order
in this file are normative for those codes.

Wire v0 keeps its frozen P1-P9 namespace and its own reader. Wire v1 uses the
V-code namespace. The two namespaces are never mixed: a v0 diagnostic is
never reported for a v1 module and a V-code is never reported for a v0
module. A v1 reader may expose a separate v0 compatibility mode, but that
mode runs the v0 reader and reports P-codes; it must not silently upgrade
v0 semantics to v1 semantics.

The codes `V1xx` to `V8xx` belong to Coda Wire alpha. The verifier of the
upstream graph format reports codes such as `G2@sum.3.1`, which name a rule, a
function, a block and an instruction. The two sets are unrelated.

## 1. What the verifier establishes

The verifier reads one complete module and either accepts it or rejects it
with exactly one diagnostic. On acceptance the verifier establishes the
following properties of the module as written, and nothing else.

1. The container is well formed, canonical where the encoding requires
   canonical form, and within every hard limit.
2. Every identifier is lexically valid and every symbol reference resolves
   to a declaration of the right kind.
3. Every type expression is well formed, expands to a legal v1 type, and has
   a layout that fits the declared target.
4. Every function has exactly one entry block, every block has exactly one
   terminator, and the CFG is well formed.
5. Every SSA definition is unique, every use is dominated by its definition
   or bound by a block parameter, and every edge passes exactly the types and
   arity of its successor's parameters.
6. Every instruction's opcode, operand count, operand types, result types,
   attributes, and literal encodings are legal for its operands.
7. The declared effect set of every function covers the effects of every
   instruction, call, and terminator in its body, and every state effect has
   the single linear `state` parameter and result the contract requires.
8. State and certificate values are used exactly once on every execution
   path that continues, and no linear value is placed in memory or an
   aggregate.
9. The memory accesses that the verifier can prove invalid on some reachable
   path are rejected; every other access is left to the mandatory runtime
   checks defined in [`13-execution.md`](13-execution.md).
10. The target descriptor, memory profile, sync declarations, imports,
    exports, and resource contracts are mutually consistent.
11. Every effect row, row variable, allowance, operation item, and token
    image is well formed and covers the body; every handler installation,
    removal, performance, resumption, and abort is consistent with the row
    of its handler and its ambient row.
12. Every linear handle of the v1 feature set (`region<@r>`,
    `future<R, T>`, `task<R, T>`, `thread<R, T>`, `cont<A, B>`,
    `handler<H>`, and `handler_scope`) is used exactly once on every
    continuing path, and the per-thread and thread-local rules hold.
13. Every thread, channel, future or task, handler or continuation,
    failure, exception, region, garbage-collection, dynamic-linking,
    feature-dispatch, core-debug, SIMD, wide-integer, `f128`, `fin`,
    collection, and mutable-view construct is well formed and supported by
    the target descriptor.
14. The resource contract, including `max_ops`, `max_live_heap`, a
    nonzero `max_suspensions`, and parallel composition, is consistent
    with the static bounds.
15. A data race, an uncaught failure, an uncaught exception, and a
    cancellation are not static errors. They are execution results and are
    defined in [`13-execution.md`](13-execution.md).

The verifier does not execute the module, does not evaluate constant
expressions beyond checking that they are constant and well typed, does not
decide termination or divergence, does not decide whether a trapping
instruction is reachable at run time, and does not run fuel. It does not
accept a module because a sample execution succeeded, and it does not read
any optimizer assertion or translation-validation record as evidence. A
module is verified on its own bytes.

## 2. Diagnostic model and output format

A verifier run has three outcomes: acceptance, rejection, and internal
failure. Acceptance writes no bytes to standard output and no bytes to
standard error and exits with status 0. Rejection writes exactly one
diagnostic line to standard error and exits with status 1. Internal failure
writes a diagnostic that does not start with `V` and exits with status 2;
an internal failure is an implementation defect, not a module property.

The normative part of a v1 diagnostic line is:

```
V<code>@<offset>
```

`<code>` is the decimal V-code without leading zeros. `<offset>` is a
zero-based decimal byte offset into the exact input buffer the verifier
read. After the offset the verifier may append one space and a
space-separated list of `key=value` fields in the canonical order
`name`, `function`, `block`, `instruction`, `section`, `field`. The `name`
field is the error name from the tables in this file, for example
`name=dominance_violation`. The other fields identify the smallest enclosing
construct. The verifier must not emit a second diagnostic, a stack trace, a
progress line, or partial output. A reader of diagnostics may rely only on
`V<code>@<offset>`; the remaining fields are stable but not load-bearing.

Offset rules for the text form and the binary form are the same in
principle: the offset is the first byte of the smallest token that
establishes the failure. The concrete rules are:

- A failure established by a token is reported at the first byte of that
  token. An identifier is reported at its first byte. A literal is reported
  at its first character, including a leading `-` or `0x`. A punctuation
  failure is reported at the offending byte.
- A failure established only at the end of an input is reported at the
  input length, which is one past the last byte.
- A failure established when a declaration closes, such as an unresolved
  forward reference or a mismatched arity, is reported at the byte offset of
  the closing delimiter of that declaration. At module scope it is reported
  at the closing delimiter of the module.
- A failure established when a length field is decoded is reported at the
  first byte of that length field. A truncation is reported at the input
  length. Trailing bytes are reported at the first trailing byte.
- A binary diagnostic offset counts bytes in the encoded module, not decoded
  objects. A text diagnostic offset counts UTF-8 bytes in the text input,
  not characters. The verifier must report the offset for the form it read;
  it must not translate an offset into a different form.

The verifier is deterministic: the same bytes produce the same diagnostic
line, including the offset and the optional fields. It stops at the first
failure in the check order of section 3. It must not continue after a
failure to collect additional diagnostics.

## 3. Check order

The verifier checks a module in the following ten stages. Within a stage,
checks run in the order listed. The first failure in this order is the only
diagnostic. A check whose condition is established earlier is reported in
the earlier stage even if the code is listed in a later namespace. A check
that depends on a later declaration is deferred to the end of the stage that
resolves it.

| Stage | Scope | Codes normally established here |
| --- | --- | --- |
| 0 | Container framing, header, section order, canonical decode | V100-V114, V117-V119, V814 |
| 1 | Target descriptor, memory profile, module contract | V115, V116, V319, V700-V705, V708, V710, V712-V718, V720-V727, V731, V732, V734-V739 |
| 2 | Symbols, declarations, and name resolution | V200-V213, V216-V219, V709 |
| 3 | Types, layout, and aggregate construction | V214, V215, V300-V318, V645-V651 |
| 4 | Function, block, and terminator structure | V400-V406, V808, V809 |
| 5 | SSA, dominance, and edge binding | V407-V414 |
| 6 | Instruction operands, typing, constants, terminators, and feature-instruction form | V415-V419, V500-V519, V633-V639, V643, V644, V817, V818 |
| 7 | Effects, effect rows, state and handle linearity, and resource attributes | V600-V606, V624-V628, V630-V632, V815 |
| 8 | Memory, provenance, atomics, GC, regions, and target operations | V607-V623, V629, V640-V642, V706, V707, V711, V719, V728-V730, V733 |
| 9 | Final limit accounting | V800-V807, V810-V813, V816, V819 |

The v1 feature checks are distributed as follows. Effect-row well-formedness,
token-image coverage, row coverage, and allowance checks (V630-V632) run in
stage 7 after the per-instruction state operands are known. The structural
form of a handler, continuation, failure, thread, channel, future, exception,
GC, region, dynamic, feature-dispatch, or debug construct (V633-V639, V643,
V644) runs in stage 6 after instruction typing; the row condition of V633,
V634, V636, and V638 runs in stage 7. The memory, authority, and target
consequences of GC, region, and dynamic constructs (V640-V642) run in stage
8. The type-specific checks for SIMD, wide integers, `f128`, `fin`,
collections, mutable views, niche layouts, and fast-math (V645-V651) run in
stage 3. The target capability checks V720-V727 run in stage 1 as soon as the
module feature set and the construct that requires the capability are known.
The target metadata and identity codes V731, V732, and V734-V739 run in stage
1 with the descriptor and its metadata records. The GC, unwind, component,
and dynamic symbol boundary codes V728-V730 and V733 run in stage 8 after the
memory, call, and metadata records are known.

V819 is listed in stage 9 because its stage column is 9; it is reserved and
v1 does not emit it.

Limit checks are not deferred to stage 9 when the limit is exceeded by an
object the reader is currently building. A module that exceeds the module
size, a section count, a string length, or an array length is rejected in
stage 0 with the corresponding V8xx code. Stage 9 accounts for the
aggregate counts that are only known after the whole module is read. A limit
violation is never reported as a lower-level parse error and is never
silently truncated.

Within stage 0, the order is: input size (V117), magic (V100), major
version (V101), minor version (V102), header fields (V103, V114), section
order (V104), duplicate sections (V105), missing required sections (V106),
section lengths (V119), truncation (V107), trailing bytes (V108), string
UTF-8 and lengths (V109, V110, V816), integer and float encodings (V111,
V112), module name (V113), section count (V118), and unsupported extensions
(V814). A section count above 4,096 is V118 at the count field. A section
whose declared length disagrees with the bytes it contains is V119 at the
length field.

Within stage 2, the order is: lexical validity of every identifier (V200,
V201), duplicate module symbols (V202), duplicate declarations of each kind
(V204-V208, V217), linkage and visibility domains (V209, V210), export
targets (V211), import signatures (V212), symbol kinds at each reference
(V213), sync declaration syntax (V216), type alias references (V218), type
alias cycles (V219), and linkage support for the target (V709). A forward
reference is resolved at the end of stage 2. An unresolved reference is V203
at the closing delimiter of the referring declaration, or at the module
closing delimiter when the reference is at module scope.

Within stage 3, the order is: type expression syntax (V301), type
constructors and aliases (V300), pointer and address-space rules (V306,
V307), alignment and layout (V308, V309), linear and multi placement (V310,
V311), unit and never use (V312), aggregate field types (V313), function
parameter and result types (V314), calling conventions and effect sets
(V315, V316), memory orderings and trap codes (V317, V318), duplicate
fields and variants (V214, V215), array lengths (V302), SIMD, wide-integer,
`f128`, `fin`, collection, mutable-view, niche, and fast-math type checks
(V645-V651). Struct and enum form checks are V303 and V304; function type
form is V305.

Within stage 4, the order is: function parameters and results counts (V808,
V809), entry block presence (V400), a second entry marker (V401), entry
predecessors (V402), duplicate labels (V405), block labels resolving to
blocks (V406), one terminator per block (V403, V404). Within stage 5, the
order is: value definitions (V407, V408), same-block ordering (V409),
cross-block dominance (V410), unreachable cross-block use (V411), edge
arity (V412), edge types (V413), and entry parameter matching (V414).

Within stage 6, the order is: opcode membership (V500), operand count
(V501), instruction attributes (V504), constant and literal legality (V505),
operand types (V502), result types (V503), conversion pairs (V506),
comparison predicates (V507), arithmetic widths (V508), shift operand types
(V509), select type (V510), call target (V511), call arity (V512), call
signature (V513), tail-call signature (V514), indirect call reference
(V515), aggregate field or index (V516), enum variant (V517), global
initializer (V518), function reference (V519), branch condition (V415),
switch type (V416), switch cases (V417), switch default (V418), and return
signature (V419), instruction-specific limits (V817), and unsupported
instructions (V818). A global initializer is checked in stage 6 when the
initializer expression is typed, and again for constness in stage 6; a
failure is V518 at the initializer.

Within stage 7, the order is: state operand presence and absence (V600,
V601), state type (V602), split and merge form (V606), effect-row
well-formedness (V630), token-image coverage of the body (V624), item-row
coverage of the body (V631), row-variable allowance satisfaction (V632),
handler and continuation residual-row checks (V633, V634), thread and
future row binding (V636, V638), profile effect allowance (V625), effect
combination (V628), external trace form (V626), resource attribute syntax
(V627), and resource bounds (V815). State
linearity (V603, V604, V605) is checked after the per-instruction state
operands of every instruction in the function are known, so that the
exactly-once analysis runs once per function on the complete CFG.
The linear-handle analysis extends the same exactly-once analysis to
`region<@r>`, `future<R, T>`, `task<R, T>`, `thread<R, T>`, `cont<A, B>`,
`handler<H>`, and `handler_scope`; a handle that is not consumed exactly
once on a continuing path is V603, V604, or V605 in the same way as a state
token.

Within stage 8, the order is: address-space access (V607), access
alignment (V608), access type (V609), pointer conversions (V617), volatile
and MMIO attributes (V618), atomic ordering (V619), atomic type (V620),
atomic operation (V621), disjointness certificates (V622), sync protocols
(V623), allocation size overflow (V616), memory safety (V610-V615), target
operation support (V706, V707, V711, V719), GC, region, and dynamic memory
and authority checks (V640-V642), and linear type placement (V629). The memory
safety checks use the definite-violation analysis of section 11. The GC
barrier, root, and safepoint checks of section 22.2 and the region authority
checks of section 22.1 run in this stage; the target capability checks
V720-V727 and the stage 1 target metadata codes V731, V732, and V734-V739
have already run in stage 1.

## 4. Wire v0 compatibility: P1-P9

Wire v0 is the frozen JSON format. Its reader accepts one complete JSON
module from standard input. Success writes no bytes. Rejection writes
`P<reason>@<byte offset>` followed by LF and traps. The offset is zero-based
and is where the failure was established. A forward reference may only fail
when its declaration or the end of the module is reached. The v0 reader
checks every function, including unexported functions.

| Code | Reason | Conditions |
| --- | --- | --- |
| P1 | Malformed input or input above 819,200 bytes | Input above 819,200 bytes; a missing or mismatched `{`, `}`, `[`, `]`, `:`, `,`, or quote; unexpected end of input; a trailing non-whitespace byte after the top-level object; an escape other than `\u` or a malformed hexadecimal digit; a malformed number grammar (empty fraction, empty exponent, leading zero followed by a digit, leading `+`); an empty `exports` array; an empty `functions` array. |
| P2 | Invalid name | A name character outside the rule; an empty name; a name longer than 96 decoded bytes; a `\uXXXX` escape with a nonzero upper byte; a decoded escape character outside the name alphabet. |
| P3 | Number outside the signed i32 domain | A number outside the signed i32 domain; a number that is not an exact integer; an accumulator overflow while parsing a number; a saturated nonzero exponent. |
| P4 | Invalid schema, duplicate field, or unsupported version | An unknown field; a duplicate decoded field; a missing required field; a `version` value other than 0. |
| P5 | Duplicate declaration, duplicate export, or unresolved name | Two declarations with the same decoded name; two exports with the same decoded name; an unresolved name in a call or an export; a mismatch between the number of distinct names and the number of unique declarations. |
| P6 | Invalid or inconsistent arity | A call arity that disagrees with the recorded arity; a declaration arity that disagrees with the recorded arity; a call with more than 128 arguments; an `args` field above 128. |
| P7 | Invalid operand or return index | An operand index at or above `i + 128`; a `ret` field at or above 10,128; a `ret` at or above `args + ops`; an operand that needs more than `args` values. |
| P8 | Unknown instruction | An instruction name that is not `const`, `add`, `sub`, `mul`, or `call`. |
| P9 | Too many functions, names, or instructions | More than 10,000 distinct names; more than 10,000 functions; more than 10,000 instructions in one function. |

The v0 offset rules are: P1 for empty input at offset 0; P1 for
whitespace-only input at the end-of-file offset; P1 for trailing bytes at
the first non-whitespace byte; P2 for an over-long name at the 97th decoded
character or at the backslash of its escape; P2 for an invalid escape at the
backslash; P2 for an empty name at the closing quote; P3 at the number start
position or at the digit that crosses the domain; P4 for an unknown or
duplicate field at the opening quote of the field key; P4 for a missing
field at the closing brace of the object that lacks it; P5 for a duplicate
function at the closing brace of the later function; P5 for a duplicate
export at the later export; P5 for an unresolved name at the module closing
brace; P6 at the call closing bracket or the function closing brace; P7 at
the operand start or the `ret` value; P7 for the semantic operand bound at
the function closing brace; P8 at the first character of the instruction
name; P9 at the opening brace of the 10,001st function, the opening bracket
of the 10,001st instruction, or the first character of the 10,001st name.

The v0 declaration check order at a function closing brace is: `name`
present; `args` below 129; `body` instruction count below 10,001; `ret`
below 10,128; the name is not already declared; the recorded arity matches;
`need <= args`; `ret < args + ops`. A missing field is reported before an
arity mismatch at the same closing brace. The module close requires
`version` seen, `exports` seen, `functions` seen and nonempty, and the
number of distinct names equal to the number of unique declarations.

The v0 reader must never accept a v1 module as v0. v1 binary input begins
with the v1 magic and is not JSON; v1 text input begins with a module
header and is not a JSON object. Both fail the v0 structural parse with P1
at the first unexpected byte, or P8 if a byte sequence happens to decode as
an instruction name. The v1 reader must never accept a v0 JSON module as
v1: the leading `{` is not the v1 magic or text header, so the v1 reader
reports V100 for binary input or V103 for text input. A v0 module that is
migrated to v1 is a new v1 module produced by the explicit migration, not
by a reader upgrade.

## 5. Container, header, and encoding: V1xx

The binary container has a fixed header, a fixed section order, and one
required set of sections. The text form is a canonical text encoding of the
same module. A v1 reader accepts major version 1 and minor version 0 only.
A newer minor is rejected with V102 unless a future specification defines a
compatibility mode. The reader understands every feature the module declares
as required; an unknown required feature is V116.

| Code | Name | Stage | Condition | Report point |
| --- | --- | --- | --- | --- |
| V100 | `invalid_magic` | 0 | The first bytes are not the v1 magic. | Offset 0. |
| V101 | `unsupported_major_version` | 0 | Major version is not 1. | Major version field. |
| V102 | `unsupported_minor_version` | 0 | Minor version is newer than 0. | Minor version field. |
| V103 | `malformed_header` | 0 | A header field is malformed or a reserved header field is nonzero. | First malformed field. |
| V104 | `invalid_section_order` | 0 | Sections are not in the fixed order. | First byte of the out-of-order section header. |
| V105 | `duplicate_section` | 0 | The same section kind appears twice. | Second section header. |
| V106 | `missing_required_section` | 0 | A required section is absent. | Offset where the section was required, or end of module. |
| V107 | `truncated_input` | 0 | Input ends before a declared length. | Input length. |
| V108 | `trailing_bytes` | 0 | Bytes remain after the module. | First trailing byte. |
| V109 | `invalid_utf8` | 0 | A string is not valid UTF-8. | First invalid byte. |
| V110 | `invalid_string_length` | 0 | A string length is inconsistent with its content. | Length field. |
| V111 | `invalid_integer_encoding` | 0 | A binary integer is not canonical for its field. | First byte of the integer. |
| V112 | `invalid_float_encoding` | 0 | A float bit pattern is malformed for its width. | First byte of the pattern. |
| V113 | `invalid_module_name` | 0 | The module name is not a valid identifier. | First byte of the name. |
| V114 | `invalid_flag` | 0 | A header or section flag is unknown or inconsistent. | Flag field. |
| V115 | `invalid_target_descriptor` | 1 | The target descriptor is missing or malformed. | Descriptor field, or module close when absent. |
| V116 | `invalid_feature` | 1 | A declared feature name is unknown or unsupported. | First byte of the feature name. |
| V117 | `input_too_large` | 0 | Encoded or decoded input exceeds 67,108,864 bytes. | Offset 67,108,864 when the next byte would be ingested. |
| V118 | `too_many_sections` | 0 | The section count exceeds 4,096. | Section-count field. |
| V119 | `invalid_section_length` | 0 | A section length is inconsistent with its contents. | Length field. |

The canonical binary form fixes integer width, endianness, and the encoding
of each field. A reader rejects a non-canonical integer with V111 and a
malformed float pattern with V112. A text form uses UTF-8 and LF; a writer
emits LF, never CRLF. A text reader rejects CRLF where the grammar requires
LF with V103 or V110 as appropriate. Comments start with `//` and end at LF.
A comment is not a token and does not change an offset.

## 6. Target descriptor, ABI, and module contract: V7xx

A module contains exactly one target descriptor and exactly one memory
profile. The target set is closed. Every address space used by the module
must be declared by the descriptor. Address space 0 is always declared. The
target descriptor is part of the module identity and of every cache key. The
verifier checks the descriptor, the memory profile, sync declarations,
imports, exports, and function signatures against the target.

| Code | Name | Stage | Condition | Report point |
| --- | --- | --- | --- | --- |
| V700 | `unknown_target_triple` | 1 | The target triple is not in the closed v1 set. | Triple. |
| V701 | `unsupported_endianness` | 1 | Endianness is not supported by the target. | Endian field. |
| V702 | `invalid_pointer_width` | 1 | Pointer width is not 32 or 64, or does not match the target. | Pointer-width field. |
| V703 | `unknown_target_feature` | 1 | A target feature is not in the target's recognized set. | Feature name. |
| V704 | `unsupported_calling_convention` | 1 | A calling convention is not supported by the target. | Calling-convention name. |
| V705 | `abi_mismatch` | 1 | A function or import ABI does not match the target profile. | Function or import signature. |
| V706 | `unsupported_target_operation` | 8 | An operation is not supported by the target. | Instruction. |
| V707 | `invalid_address_space_mapping` | 8 | An address-space mapping is malformed or unsupported for an instruction. | Mapping use or cast. |
| V708 | `invalid_stack_alignment` | 1 | Stack alignment is not valid for the target. | Stack-alignment field. |
| V709 | `invalid_linkage_for_target` | 2 | Linkage or visibility is not supported by the object format. | Linkage or visibility token. |
| V710 | `freestanding_violation` | 1 | The module violates the freestanding target contract. | Offending import or global. |
| V711 | `target_feature_mismatch` | 8 | The module uses a feature the target does not declare. | Instruction or type. |
| V712 | `invalid_target_descriptor_field` | 1 | A target descriptor field is invalid. | Field. |
| V713 | `unsupported_wasm_profile` | 1 | The Wasm profile is not supported. | Profile field. |
| V714 | `unsupported_object_format` | 1 | The object format is not supported by the target. | Object-format field. |
| V715 | `invalid_relocation_model` | 1 | The relocation model is not supported in v1. | Relocation-model field. |
| V716 | `invalid_code_model` | 1 | The code model is not supported in v1. | Code-model field. |
| V717 | `invalid_symbol_decoration` | 1 | Symbol decoration violates the target ABI. | Symbol. |
| V718 | `invalid_target_abi` | 1 | The internal ABI version, wire version, or target descriptor digest differs from the consumer, the ABI version record is malformed, or an explicit convention is inconsistent with the target. | ABI version record or target ABI. |
| V719 | `target_layout_mismatch` | 8 | A layout does not match the target descriptor. | Type or global. |
| V720 | `unsupported_thread_model` | 1 | The target or operating environment cannot support the declared thread model. | Thread model field or thread instruction. |
| V721 | `invalid_dynamic_linkage` | 1 | A dynamic import, export, relocation, or loader declaration is invalid. | Declaration or relocation record. |
| V722 | `unsupported_dynamic_linking` | 1 | The target cannot support dynamic linking. | Dynamic declaration or instruction. |
| V723 | `unsupported_gc` | 1 | The target cannot support garbage-collected references. | GC type or instruction. |
| V724 | `unsupported_exceptions` | 1 | The target cannot support exception unwinding. | Exception declaration or instruction. |
| V725 | `unsupported_feature_dispatch` | 1 | The target cannot support runtime feature detection. | `feature_test` or `requires` attribute. |
| V726 | `invalid_unwind_abi` | 1 | The unwinding ABI or exception table is inconsistent with the target. | Unwind ABI record or landing pad. |
| V727 | `invalid_thread_abi` | 1 | The thread entry or thread ABI is inconsistent with the target. | Thread entry or thread instruction. |
| V728 | `gc_boundary_violation` | 8 | A GC reference, root, barrier, stack map, or safepoint is invalid or crosses a boundary illegally. | GC operation or boundary. |
| V729 | `unwind_boundary_violation` | 8 | An exception crosses a `nounwind` boundary or an unwind table or landing pad is invalid. | Call, landing pad, or unwind table. |
| V730 | `component_abi_violation` | 8 | A WIT world, Canonical ABI operation, borrow scope, handle, or component export is invalid. | Component boundary. |
| V731 | `debug_metadata_violation` | 1 | A debug section changes the loadable image or is inconsistent with the debug model. | Debug section. |
| V732 | `feature_mix_violation` | 1 | A link mixes feature variants without a guard or dispatch edge. | Link input or call. |
| V733 | `dynamic_symbol_violation` | 8 | A dynamic symbol, import, export, interposition, or version is invalid. | Dynamic symbol. |
| V734 | `board_vector_violation` | 1 | A vector table, startup, or interrupt handler is invalid. | Vector table or handler. |
| V735 | `abi_extension_mismatch` | 1 | An ABI extension record is missing, malformed, or differs from the consumer. | ABI extension record. |
| V736 | `invalid_debug_model` | 1 | The debug model is not the profile value or a debug section is inconsistent with it. | Descriptor field or debug section. |
| V737 | `invalid_board_profile` | 1 | The board block is missing, malformed, or inconsistent with the board memory map. | Board field. |
| V738 | `invalid_component_identity` | 1 | The component block is missing, malformed, or inconsistent with the WIT world. | Component field. |
| V739 | `invalid_symbol_versioning` | 1 | The symbol versioning model is not the profile value or a dynamic symbol version is invalid. | Descriptor field or symbol. |

The target capability checks are as follows. A module that uses
`coda.v1.threads` requires a target descriptor that declares thread support
and a memory profile whose `thread_scope` is `process` or `device`; a target
that cannot support the declared thread model is V720. A module that uses
`coda.v1.dynamic` requires a target that declares dynamic linking; otherwise
V722, and a malformed dynamic import, export, relocation, or loader record
is V721. A module that uses `coda.v1.gc` requires a target that declares a
GC model; otherwise V723. A module that uses `coda.v1.exceptions` requires a
target that declares an unwind model; otherwise V724, and an unwind ABI or
exception table inconsistent with the target is V726. A module that uses
`coda.v1.feature_dispatch` requires a target that declares runtime feature
detection; otherwise V725. A module that uses `coda.v1.tls` requires address
space 6 to be declared; otherwise V707. A thread entry or thread ABI
inconsistent with the target is V727. The target capability check runs in
stage 1 before the instruction checks of stage 6 and the memory checks of
stage 8; a module that uses a feature without its target capability is
rejected with the V7xx code, not with a later V6xx code.

The target-specific boundary and metadata codes V728-V739 are defined in
`target-descriptor.md` section 12. The verifier reports V731, V732, and
V734-V739 with the descriptor and metadata identity checks of stage 1, and
V728-V730 and V733 with the GC, unwind, component, and dynamic symbol
conditions of stage 8. V738 is a component identity error and V730 is a
component boundary error.

The memory profile has a closed model set: `single_thread`,
`release_acquire`, `sequentially_consistent`, and `device`. `allow_atomics`,
`allow_mmio`, and `allow_volatile` are booleans. `thread_scope` is `thread`,
`process`, or `device`. An instruction whose non-volatile, non-MMIO effect the memory or target profile does not allow is rejected with V625. A volatile or MMIO access
that the profile, address space, or access type does not allow is rejected
with V618. The `single_thread` model rejects
atomics, state split and merge, and MMIO. A sync declaration has a closed
`kind`, `ordering`, and `scope`; the verifier checks its syntax and records
it in the module contract. The verifier does not prove the named protocol
is correct. The assumption is carried into the translation-validation
record. An import whose effect the memory or target profile does not allow is
rejected with V625, or with V618 for `volatile` or `mmio`. The stage 7 V625
check precedes the stage 8 V618 check.
Exported names must be unique and must name a defined function or global.

## 7. Names and symbols: V2xx

Every module symbol matches `[a-z][a-z_0-9]{0,95}` and is at most 96 encoded
bytes. Identifiers are case-sensitive and compared by exact UTF-8 bytes.
Uppercase letters are not valid in v1 identifiers. Local SSA values use
`%name`, block labels use `^name`, and module symbols use `@name`.

| Code | Name | Stage | Condition | Report point |
| --- | --- | --- | --- | --- |
| V200 | `invalid_identifier` | 2 | An identifier does not match the lexical rule. | First offending byte. |
| V201 | `name_too_long` | 2 | An identifier exceeds 96 bytes. | 97th byte. |
| V202 | `duplicate_symbol` | 2 | Two module symbols have the same name. | Second declaration name. |
| V203 | `unresolved_symbol` | 2 | A symbol reference has no declaration. | Closing delimiter of the referring declaration. |
| V204 | `duplicate_type` | 2 | A type alias name is duplicated. | Second alias name. |
| V205 | `duplicate_function` | 2 | A function name is duplicated. | Second function name. |
| V206 | `duplicate_global` | 2 | A global name is duplicated. | Second global name. |
| V207 | `duplicate_import` | 2 | An import name is duplicated. | Second import name. |
| V208 | `duplicate_export` | 2 | An export name or alias is duplicated. | Second export name or alias. |
| V209 | `invalid_linkage` | 2 | Linkage is not in the closed set. | Linkage token. |
| V210 | `invalid_visibility` | 2 | Visibility is not in the closed set. | Visibility token. |
| V211 | `invalid_export_signature` | 2 | An export target is not a function or global. | Export target name. |
| V212 | `invalid_import_signature` | 2 | An import signature is malformed. | First malformed part. |
| V213 | `symbol_kind_mismatch` | 2 | A symbol is used with the wrong kind. | Reference. |
| V214 | `duplicate_field` | 3 | A struct field name is duplicated. | Second field name. |
| V215 | `duplicate_variant` | 3 | An enum variant name is duplicated. | Second variant name. |
| V216 | `invalid_sync_declaration` | 2 | A sync declaration is malformed. | First malformed field. |
| V217 | `duplicate_sync` | 2 | A sync name is duplicated. | Second name. |
| V218 | `invalid_type_reference` | 2 | A type alias refers to an unknown type. | Reference. |
| V219 | `recursive_type_cycle` | 2 | The type alias dependency graph has a cycle. | First alias in the cycle in declaration order. |

A struct, enum, or array may contain another aggregate or a pointer. It may
not contain `state`, `cert`, or `never`. Recursive aggregate definitions are
rejected; recursion through a pointer is represented by an opaque pointer.
A type alias is transparent, may refer forward, and must expand to a type
defined in the module or to a primitive type. Type equality is structural on
the expanded form. Distinct aliases with the same expansion are
interchangeable. There are no nominal types in v1.

## 8. Types and layout: V3xx

The layout algorithm places fields in declaration order at the next multiple
of their alignment. A struct alignment is the maximum field alignment; the
total size is rounded up to the struct alignment. An enum is a tag followed
by a payload union whose size and alignment are the maximum over its
variants. Padding bytes are unspecified but are not poison and are not
observable through language-level equality. A zero-field struct is
equivalent to `unit` and has size 0 and alignment 1. An enum has at least
one variant. An array length is an unsigned 32-bit integer; length 0 has
size 0 and alignment 1.

| Code | Name | Stage | Condition | Report point |
| --- | --- | --- | --- | --- |
| V300 | `unknown_type` | 3 | A type constructor or alias is unknown. | Type token. |
| V301 | `invalid_type_constructor` | 3 | A type expression is malformed. | Type token. |
| V302 | `invalid_array_length` | 3 | An array length is negative, exceeds the u32 maximum, or is not an integer. | Length token. |
| V303 | `invalid_struct_type` | 3 | Struct fields are malformed. | First malformed field. |
| V304 | `invalid_enum_type` | 3 | An enum has no variants or a malformed variant. | Enum token or first malformed variant. |
| V305 | `invalid_function_type` | 3 | A function type is malformed. | Function-type token. |
| V306 | `invalid_address_space` | 3 | An address space is not declared. | Address-space number. |
| V307 | `invalid_pointer_type` | 3 | A pointer type is malformed. | Pointer-type token. |
| V308 | `invalid_alignment` | 3 | Alignment is not a power of two or exceeds the target limit. | Alignment literal. |
| V309 | `layout_overflow` | 3 | A layout size or offset overflows the target address space. | Type or field. |
| V310 | `invalid_linear_type_placement` | 3 | `state` or `cert` appears in an aggregate, global, or memory value. | Placement. |
| V311 | `invalid_multi_type` | 3 | `multi` is used outside a signature. | `multi` token. |
| V312 | `invalid_unit_never_use` | 3 | `unit` or `never` is used where a value is required. | Type token. |
| V313 | `invalid_aggregate_field_type` | 3 | An aggregate field type is not a first-class type. | Field type. |
| V314 | `invalid_function_parameter_or_result` | 3 | A parameter or result type is invalid. | Parameter or result type. |
| V315 | `invalid_calling_convention` | 3 | A calling convention is not in the closed set. | Calling-convention token. |
| V316 | `invalid_effect_set` | 3 | An effect set contains an unknown or inconsistent token. | Effect token. |
| V317 | `invalid_memory_ordering` | 3 | A memory ordering is not in the closed set. | Ordering token. |
| V318 | `invalid_trap_code` | 3 | A trap code is not in T0-T38, or is not in the target-specific code set declared by the target descriptor. | Trap code. |
| V319 | `invalid_target_layout_override` | 1 | The target descriptor overrides layout illegally. | Descriptor field. |
| V645 | `invalid_simd_type` | 3 | A vector or mask type, lane count, lane width, lane operation, shuffle or permute index, reduction order, unaligned attribute, or required target feature is invalid. | Type or instruction. |
| V646 | `invalid_wide_integer` | 3 | An `int<N>` or `uint<N>` width, layout, arithmetic, shift, conversion, or overflow form is invalid. | Type or instruction. |
| V647 | `invalid_f128` | 3 | An `f128` type, literal, operation, conversion, or target support is invalid. | Type or instruction. |
| V648 | `invalid_fin_range` | 3 | A `fin<N>` range, bound, layout, operation, or conversion is invalid. | Type or instruction. |
| V649 | `invalid_collection_or_view` | 3 | A slice, vec, tuple, or mutable-view layout, element type, length, ownership, or writeability is invalid. | Type or instruction. |
| V650 | `invalid_niche_layout` | 3 | A niche layout or attribute is invalid or inconsistent with the target. | Type or attribute. |
| V651 | `invalid_fastmath` | 3 | A fast-math attribute is invalid, is attached to a non-float operation, or is not allowed by the feature set. | Attribute. |

The closed core type set is `i1`, `i8`, `i16`, `i32`, `i64`, `i128`, `f16`,
`f32`, `f64`, `ptr<AS>`, `state`, `cert`, `unit`, `never`, `fn<...>`, struct,
enum, and array. `bool` is an alias of `i1`. Any other width is V508 when it
appears in an arithmetic instruction and V300 or V301 when it appears in a
type expression.

The complete v1 type set adds, with their feature flags: vector and mask
types (`coda.v1.simd`); `int<N>` and `uint<N>` arbitrary-width integers
(`coda.v1.wideint`); `f128` (`coda.v1.f128`); `fin<N>` range types
(`coda.v1.fin`); slice, vec, tuple, and mutable-view types
(`coda.v1.collections`, `coda.v1.mutable_views`); the linear handles
`region<@r>`, `future<R, T>`, `task<R, T>`, `thread<R, T>`, `cont<A, B>`,
`handler<H>`, and `handler_scope` (`coda.v1.state_regions`,
`coda.v1.async`, `coda.v1.threads`, `coda.v1.handlers`); and the non-linear
types `gc<AS>`, `channel<T>`, `waker`, `module_handle`, `exception`,
`poll<T>`, and `channel_result<T>` (`coda.v1.gc`, `coda.v1.channels`,
`coda.v1.async`, `coda.v1.dynamic`, `coda.v1.exceptions`). The exact
constructors, arguments, and layouts are fixed by
`03-types.md`; this file fixes their verification. A type
constructor used without its feature is V116.

A first-class value type is one of the integer types (including the
arbitrary-width integer types), the float types (including `f128`), the
range types, `ptr<AS>`, `gc<AS>`, `fn<...>`, struct, enum, array, tuple,
slice, vec, channel, `waker`, `module_handle`, `exception`, `poll<T>`,
`channel_result<T>`, vector, or mask. `unit`, `never`, `state`, `cert`,
`multi`, and the linear handle types are not first-class value types for
the purpose of storage, aggregate placement, or capture. A position that
requires a first-class non-linear type rejects `state`, `cert`, `unit`,
`never`, `multi`, and every linear handle. A vector or mask type is a value
type; a mask element is not independently addressable. A `fin<N>` value is
a value type whose runtime representation is the minimum integer width
that holds its range. A `slice`, `mut slice`, `span`, or `mut span` is a
view value carrying an origin, a base, and a length; a `vec` is an owned
aggregate carrying a base, a length, and a capacity; a tuple uses the struct
layout.
