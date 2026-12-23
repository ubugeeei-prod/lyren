# Static verifier

Status: normative Wire v1 verification contract. This file is part of
`04-verification`. The authoritative list of types, opcodes, error codes,
trap codes, targets, limits, and effects is
[MASTER-LEDGER.md](../MASTER-LEDGER.md). This file fixes the verification
rules, the check order, the diagnostic format, and the boundary between
static verification and execution. Where this file and MASTER-LEDGER.md
differ, MASTER-LEDGER.md is authoritative and this file is corrected.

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
   checks defined in [operational-semantics.md](operational-semantics.md).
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
    defined in [operational-semantics.md](operational-semantics.md).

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
`02-ir-v1/type-system.md`; this file fixes their verification. A type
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

## 9. CFG, SSA, and dominance: V4xx

A function has one or more basic blocks; the first block is the entry block.
The entry block has no predecessors. Every block ends with exactly one
terminator. Branch and switch edge arguments are matched by position against
the successor's block parameters. All edge operands are evaluated
simultaneously before any successor block parameter is assigned. A branch
that carries a state token passes it to every successor edge exclusively;
the verifier treats the two edge uses as mutually exclusive uses of one
linear state. A linear handle of the v1 feature set follows the same
exclusive-transfer rule. The state is not duplicated at run time.

| Code | Name | Stage | Condition | Report point |
| --- | --- | --- | --- | --- |
| V400 | `missing_entry_block` | 4 | A function has no blocks. | Function close. |
| V401 | `multiple_entry_blocks` | 4 | A function has more than one entry marker. | Second entry marker. |
| V402 | `entry_has_predecessors` | 4 | An edge targets the entry block. | Edge. |
| V403 | `block_missing_terminator` | 4 | A block has no terminator. | Block close. |
| V404 | `block_multiple_terminators` | 4 | A block has more than one terminator. | Second terminator. |
| V405 | `duplicate_block_label` | 4 | A block label is duplicated. | Second label. |
| V406 | `undefined_block_label` | 4 | A branch target is not a block. | Target label. |
| V407 | `undefined_value` | 5 | An operand refers to no definition. | Operand. |
| V408 | `duplicate_value_definition` | 5 | A local value is defined twice. | Second definition. |
| V409 | `use_before_definition` | 5 | A use does not follow its definition in the same block. | Use. |
| V410 | `dominance_violation` | 5 | A use is not dominated by its definition. | Use. |
| V411 | `unreachable_cross_block_use` | 5 | A cross-block use in an entry-unreachable region lacks a block parameter. | Use. |
| V412 | `edge_arity_mismatch` | 5 | Edge argument count differs from successor parameters. | Edge argument list. |
| V413 | `edge_type_mismatch` | 5 | Edge argument type differs from successor parameter type. | Offending edge argument. |
| V414 | `block_parameter_type_mismatch` | 5 | Entry block parameters differ from function parameters. | Entry block parameter list. |
| V415 | `invalid_branch_condition` | 6 | A branch condition is not `i1`. | Condition operand. |
| V416 | `invalid_switch_type` | 6 | A switch value is not an integer. | Switch value. |
| V417 | `duplicate_switch_case` | 6 | A switch case value is duplicated. | Second case value. |
| V418 | `missing_switch_default` | 6 | A switch has no default. | Switch token. |
| V419 | `return_signature_mismatch` | 6 | Return values differ from function results. | Return operand list. |

Dominance is defined on the CFG of the function with the entry block as
root. A block `D` dominates a block `U` when every path from the entry block
to `U` passes through `D`. A definition in `D` dominates a use in `U` when
`D` dominates `U` and, when `D` equals `U`, the definition precedes the use
in instruction order. A definition does not dominate itself; a use before
the definition in the same block is V409. Block parameters are definitions
at block entry and dominate the block body. The entry block parameters
dominate the whole function. A cross-block use whose definition is not in a
dominating block is V410. A use in a reachable block of a definition in an
unreachable block is V410 because the unreachable definition does not
dominate the reachable block.

### 9.1 Unreachable blocks

A block is entry-reachable when there is a path from the entry block to it
along CFG edges. Every block, including an entry-unreachable block, is
verified. The verifier checks the opcodes, operands, types, terminator,
edges, effects, linearity, and memory operations of unreachable blocks with
the same rules as reachable blocks. The following rules are specific to
unreachable blocks.

- A use in an entry-unreachable block may refer only to a definition earlier
  in the same block, to a block parameter of that block, or to a value
  defined in a block that dominates the unreachable block under the
  dominance relation restricted to the subgraph of entry-unreachable blocks.
  A cross-block use that does not satisfy this rule is V411.
- An unreachable block may not rely on entry-block parameters directly. A
  value passed from a reachable region into an unreachable block must travel
  as an edge argument and a block parameter. A direct use of a reachable
  definition in an unreachable block is V411.
- An edge from an unreachable block to a reachable block is allowed. Its
  arguments are checked for arity and type exactly as for any other edge.
- An unreachable block must still end with exactly one terminator. A missing
  or duplicate terminator is V403 or V404 regardless of reachability.
- A trap, effect, or call in an unreachable block is checked for type,
  effect, and state linearity, but it is not required to be reachable at run
  time. The verifier does not remove unreachable blocks and does not report
  them as errors. The `reachability` pass may remove an unreachable block
  only under its pass contract in [pass-interface.md](pass-interface.md).
- A definition in an unreachable block that has no use is legal. A value
  defined in an unreachable block and used in another unreachable block must
  satisfy the restricted dominance rule above.
- The entry block is never unreachable. A function whose only block is the
  entry block is reachable.

### 9.2 Edge binding

For each edge, the verifier snapshots the edge operands in source order,
checks their count against the successor's block parameters (V412), and
checks each operand type against the corresponding parameter type (V413).
The successor's parameters are assigned simultaneously. A loop back edge is
checked the same way. A conditional branch has two edges; each edge's
arguments are checked independently. A branch condition is `i1` (V415). A
switch has an integer value (V416), unique case constants (V417), and a
required default (V418). A return terminator's operand list must match the
function result list in count, order, and type (V419). A tail call's result
signature must match the caller's result signature (V514) and its effect
set must be covered by the caller (V624).

## 10. Instructions and operands: V5xx

The v1 instruction set is closed. An opcode not in MASTER-LEDGER §5 or §6 is
V500. Every instruction has a fixed operand grammar and result grammar. The
verifier checks the opcode, then the operand count, then attributes, then
literal legality, then operand types, then result types, then instruction
specific rules. A result list in parentheses is a multi-result instruction.
A state effect consumes a state operand and produces a state result in the
positions fixed by the signature.

| Code | Name | Stage | Condition | Report point |
| --- | --- | --- | --- | --- |
| V500 | `unknown_opcode` | 6 | An opcode is not in the v1 instruction set. | Opcode. |
| V501 | `wrong_operand_count` | 6 | An instruction has the wrong operand count. | Instruction. |
| V502 | `wrong_operand_type` | 6 | An operand type does not match the instruction. | Offending operand. |
| V503 | `invalid_result_type` | 6 | A result type is not valid for the instruction. | Result binding or instruction. |
| V504 | `invalid_instruction_attribute` | 6 | An attribute is unknown or invalid. | Attribute. |
| V505 | `invalid_constant` | 6 | A constant does not fit its type or is malformed. | Literal. |
| V506 | `invalid_conversion` | 6 | A conversion pair is not allowed. | Conversion instruction. |
| V507 | `invalid_comparison_predicate` | 6 | A predicate is invalid for the operand type. | Predicate. |
| V508 | `invalid_arithmetic_width` | 6 | An integer or float width is not in the closed set. | Type token. |
| V509 | `invalid_shift_amount` | 6 | A shift or rotate operand type is invalid. | Operand. |
| V510 | `invalid_select_type` | 6 | A select type is not first-class and non-linear. | Type operand. |
| V511 | `invalid_call_target` | 6 | A call target is not a function or import. | Callee symbol. |
| V512 | `invalid_call_arity` | 6 | A call argument count differs from the signature. | Call operand list. |
| V513 | `invalid_call_signature` | 6 | Call argument or result types differ from the signature. | Offending argument or result. |
| V514 | `invalid_tailcall` | 6 | A tail call does not match the caller signature. | Tail call. |
| V515 | `invalid_indirect_call` | 6 | A function reference type does not match the call. | Indirect call. |
| V516 | `invalid_aggregate_field_or_index` | 6 | A field, variant, or array index is invalid. | Index. |
| V517 | `invalid_enum_variant` | 6 | An enum variant does not exist. | Variant. |
| V518 | `invalid_global_initializer` | 6 | A global initializer is not a constant expression of the type. | Initializer. |
| V519 | `invalid_function_reference` | 6 | A function reference is malformed or unsupported. | Reference. |

The verifier checks the following instruction-specific rules.

- `const`: the literal is an integer, a float, or `null` of a declared
  pointer type. An integer literal fits its declared type; an `i1` literal
  is `0` or `1`. A float literal is an exact hexadecimal bit pattern or a
  decimal or exponent literal rounded to nearest-even. A `null` pointer
  constant is allowed; a non-null pointer constant is not.
- `addr_of`: the symbol is a global or function. The result is `ptr<AS>` or
  `fn<...>`. The address space is declared.
- `select`: the condition is `i1` and the selected type `T` is first-class
  and non-linear.
- `bitcast`: source and destination have the same size, and the pair is one
  of integer-to-same-width-integer, `f16` to `i16` and back, `f32` to `i32`
  and back, `f64` to `i64` and back, `ptr<AS>` to `ptr<AS>`, or `fn<...>` to
  `ptr<AS>` and back when the target declares the function address space. A
  size change, a pointer bitcast across address spaces, or a bitcast
  involving `state`, `cert`, `never`, or `unit` is V506.
- Integer arithmetic: both operands have the same integer type. `udiv`,
  `urem`, `sdiv`, and `srem` trap on divisor zero; `sdiv` and `srem` also
  trap on `INT_MIN / -1`. `shl`, `lshr`, and `ashr` require a shift count
  below the width. `rotl` and `rotr` use the count modulo the width.
  `bswap` requires a width of 8, 16, 32, 64, or 128 bits.
- `icmp`: all ten predicates are legal for integers and `i1`; only `eq` and
  `ne` are legal for pointers. A pointer ordering comparison is V507.
- `fcmp`: the fourteen predicates `oeq`, `one`, `olt`, `ole`, `ogt`, `oge`,
  `ord`, `uno`, `ueq`, `une`, `ult`, `ule`, `ugt`, `uge` are legal for
  floats. An integer operand is V502.
- Floating point: both operands have the same float type. `fptrunc` takes a
  wider float to a narrower float; `fpext` takes a narrower float to a wider
  float. `fptoui` and `fptosi` take a float and an integer and trap with T13
  on an out-of-range or NaN value. `uitofp` and `sitofp` take an integer and
  a float.
- Conversions: `trunc` takes a wider integer to a narrower integer; `zext`
  and `sext` take a narrower integer to a wider integer; `ptrtoint` and
  `inttoptr` require the pointer width to equal the integer width;
  `addrspacecast` requires both address spaces declared and the target to
  allow the cast; `ptr_add` and `ptr_sub` take `ptr<AS>` and `i64`;
  `ptr_diff` takes two `ptr<AS>` and requires the same live origin.
- Aggregates: `struct_make` and `struct_extract` and `struct_insert` check
  field names against the struct type; `array_make` and `array_insert` take
  exactly `N` elements; `array_extract` and `array_insert` use an integer
  literal index below `N`; `enum_make` and `enum_payload` check the variant;
  `enum_tag` returns `i32`.
- Memory: `alloc` takes a result pointer type, an `i64` size, an alignment
  literal, a kind, and a state; `free` takes a pointer and a state; `load`
  and `store` take a type, a pointer, an alignment literal, a state, and
  optional `volatile` or `mmio`; `copy` and `fill` take pointers, lengths,
  and a state; atomic instructions take an ordering and an alignment;
  `fence` takes an ordering and a state; `trace` takes an event id literal
  and a state; `cert_disjoint` takes two pointer and length pairs;
  `state_split` takes a state and a certificate; `state_split_sync` takes a
  state and a sync symbol; `state_merge` takes two states.
- Calls: `call` takes a callee symbol and arguments; `call_indirect` takes a
  function reference and arguments. The signature must match; the function
  reference type must match the call. A call to a stateful function consumes
  one state argument and produces one state result.
- Threads: `thread_spawn` takes an entry symbol or function reference, the
  entry arguments, the child state, and the parent state, and returns
  `(thread<R, T>, state)`; the entry signature is `(state, args) ->
  (T, state)` when it has state effects, and the handle type's `R` and `T`
  are the entry's effect row and result type. `thread_join`,
  `thread_await`, and `thread_race` consume the handle or handles and the
  parent state and return `(T, state)`; `thread_detach` consumes the handle
  and returns the parent state. `thread_yield` and `blocking_point` take and
  return the state. A missing or invalid entry signature, handle type,
  ownership transfer, or detached-safety condition is V636.
- Channels: `channel_new` takes a capacity literal and the state and
  returns `(channel<T>, state)`. `channel_send`, `channel_try_send`,
  `channel_recv`, `channel_try_recv`, and `channel_close` take the channel
  handle and the state; the blocking variants additionally take the value
  or return the result. A linear element type, an invalid operation, or a
  mismatched result type is V637.
- Futures, tasks, and suspension: `future_new` takes a body symbol or
  function reference, non-linear captures, and the state and returns
  `(future<R, T>, state)`. `future_poll` takes the future handle, a waker,
  and the state and returns `(poll<T>, future<R, T>, state)`.
  `future_take`, `future_waker`, `future_cancel`, `future_drop`,
  `future_submit`, `task_await`, `task_cancel`, `task_drop`, `wake`,
  `suspend`, and `cancel_checkpoint` follow the operand and result grammar
  of `02-ir-v1/instructions-control.md`. A linear capture, a linear value
  live across `suspend` other than the state, a mismatched handle, or a
  mismatched body row or result type is V638.
- Handlers and continuations: `handler_new` takes an implementation
  reference and returns `handler<H>`; `handler_install` takes the handler
  and the state and returns `(handler_scope, state)`; `handler_remove`
  takes the scope and the state and returns the state; `perform` takes the
  operation symbol, arguments, and the state and returns the operation
  result and the state; `resume` and `abort` take the continuation, a value,
  and the state and return the operation result and the state. A malformed
  handler, installation, removal, performance, resumption, or abort is
  V633. A continuation that is not consumed exactly once, is used after its
  handler is removed, or escapes is V634.
- Recoverable failure: `try` takes the callee symbol or function
  reference, arguments, and the state when its row contains a state effect,
  and a handler symbol; it returns the handler and normal result types and
  the state when stateful. `fail` is a terminator taking the payload type,
  the payload value, and the state when the function has a state token. A
  malformed failure type, handler, or `alloc_try` use is V635.
- Exceptions: `try_exc` takes the callee, arguments, the state when
  stateful, and an exception handler; `exception_tag` takes an `exception`
  and returns `i32`; `exception_payload` takes a type and an `exception` and
  returns that type; `landingpad` takes the state when the containing
  function has a state token and returns the exception and the state; `throw`
  and `resume_unwind` are terminators. A malformed exception declaration,
  throw, catch, landing pad, or unwind is V639.
- Dynamic linking and feature dispatch: `dynamic_load` takes a library
  symbol and the state and returns `(module_handle, state)`;
  `dynamic_resolve` takes the handle, a symbol, and the state and returns
  `(ptr<AS>, state)`; `dynamic_unload` takes the handle and the state and
  returns the state; `feature_test` takes a target feature name and returns
  `i1`. A malformed dynamic declaration or operation is V642; a malformed
  `feature_test` or `requires` attribute is V643.
- Garbage collection, regions, and TLS: `gc_alloc` takes the result GC
  type, a size, an alignment, and the state and returns `(gc<AS>, state)`;
  `gc_root` and `gc_unroot` take a stack-slot pointer and the state and
  return the state; `gc_barrier` takes two GC references and the state and
  returns the state; `gc_safepoint` and `gc_collect` take and return the
  state. `region_create` takes a region symbol, a pointer, a length, and
  the state and returns `(region<@r>, state)`; `region_split` takes a
  region token and a certificate and returns two region tokens;
  `region_merge` takes two region tokens of the same region and returns one;
  `region_join` takes a region token and the state and returns the state.
  `tls_get` takes a thread-local symbol and the state and returns
  `(ptr<6>, state)`; `tls_set` takes a thread-local symbol, a value of the
  declared type, and the state and returns the state. A malformed GC
  construct is V640; a malformed region construct is V641.
- SIMD, wide integers, `f128`, `fin`, collections, and views: the
  instruction set and operand grammars are fixed by
  `02-ir-v1/instructions-scalar.md`, `instructions-aggregate.md`, and
  `type-system.md`. The verifier checks lane count and width, shuffle and
  permute indices, reduction order, wide-integer width and overflow form,
  `f128` literal and operation form, `fin` bounds, collection layout and
  element type, and mutable-view writeability per section 23. A failure is
  V645-V651.
- Terminators: `br`, `jmp`, `switch`, `return`, `trap`, `unreachable`,
  `diverge`, `tailcall`, `tailcall_indirect`, `fail`, `throw`, and
  `resume_unwind` are the complete set. `trap`, `unreachable`, `fail`,
  `throw`, and `resume_unwind` consume the current state when the function
  has a state token. `unreachable` always traps with T0. `diverge` never
  returns. `fail` raises a recoverable failure; `throw` raises an exception;
  `resume_unwind` continues unwinding. A tail call has no state or results
  after the terminator.

## 11. Effects, state, and linearity: V6xx

Effect tokens are a closed set of 16 state effects (`read`, `write`,
`alloc`, `free`, `external`, `sync`, `atomic`, `volatile`, `mmio`, `trace`,
`blocking`, `async`, `gc`, `region`, `dynamic`, `handler`) and 4 control
effects (`trap`, `diverge`, `fail`, `throw`). A function with one or more
non-region state effects has exactly one `state` parameter, which is first,
and exactly one `state` result, which is last. A function with region
effects has a `region<@r>` parameter and result for each region effect; a
function with only region state effects has the region tokens as its state
tokens and no global `state`; a function with both has the global `state`
first, then the region tokens in declared order, and the results have the
region tokens in declared order, then the global `state` last. A function
with no state effect has no `state` parameter, no region token, and no
`state` result. A function's declared effect set is a superset of the
effects of every instruction and every call in its body.

With `coda.v1.effect_rows`, the declared effect is a general row of built-in
tokens, parameterized operation items (`fail<T>`, `throw<T>`, `state<@r>`,
and declared `@op<T...>`), and an optional tail variable. The row's token
image is the union of the token images of its items; the tail variable's
token image is the union of the token images of its allowance. The verifier
checks the token image against the body and the memory profile, and checks
the item row against the body, calls, handlers, and allowances. Section 17
fixes the row algebra and the checks.

The v1 feature set adds linear handles beyond `state` and `cert`:
`region<@r>`, `future<R, T>`, `task<R, T>`, `thread<R, T>`, `cont<A, B>`,
`handler<H>`, and `handler_scope`. Each is defined once and used exactly
once on every continuing path; it may be a function parameter, a function
result, a block parameter, an instruction result, or an instruction operand,
and it may not be stored in memory, placed in an aggregate, or passed
through a global. A linear handle follows the same exclusive branch
transfer and exactly-once analysis as `state`. A handle that is not
consumed exactly once on a continuing path is V603, V604, or V605. A handle
placed in memory or an aggregate is V310 or V629. A handle transferred to
another thread is allowed only by the thread instructions of section 18;
`cont`, `region<@r>`, `handler`, and `handler_scope` are thread-local and a
cross-thread use is V636. A linear handle captured by a future body is
V638.

| Code | Name | Stage | Condition | Report point |
| --- | --- | --- | --- | --- |
| V600 | `missing_state_operand` | 7 | An effectful instruction lacks a state operand. | Instruction. |
| V601 | `unexpected_state_operand` | 7 | An instruction has a state operand where none is allowed. | Operand. |
| V602 | `state_type_mismatch` | 7 | A state operand or result type is not `state`. | Operand or result. |
| V603 | `state_linearity_violation` | 7 | A state is not used exactly once on a path. | Definition or use that establishes the violation. |
| V604 | `state_used_twice` | 7 | A state is used twice on one path. | Second use. |
| V605 | `state_missing_on_path` | 7 | A path reaches a return or terminator without consuming state. | Terminator. |
| V606 | `invalid_state_split_merge` | 7 | Split or merge operands or results are malformed, including an overlapping non-identical grant at a merge and a certificate use outside the same-block split. | Instruction. |
| V607 | `invalid_address_space_access` | 8 | An access address space is not declared or not allowed. | Address space. |
| V608 | `invalid_access_alignment` | 8 | An access alignment is invalid or too small. | Alignment literal. |
| V609 | `invalid_access_type` | 8 | A load or store type is not memory-storable. | Type. |
| V610 | `uninitialized_access` | 8 | The verifier proves an access can read uninitialized bytes. | Access. |
| V611 | `out_of_bounds_access` | 8 | The verifier proves an access can be outside the live allocation. | Access. |
| V612 | `invalid_permission` | 8 | The verifier proves an access can lack the required permission. | Access. |
| V613 | `invalid_origin` | 8 | The verifier proves a pointer can have no live origin. | Pointer operand. |
| V614 | `double_free` | 8 | The verifier proves a free can target an already-freed allocation. | Free. |
| V615 | `invalid_free` | 8 | A free target is not an allocation owner. | Free. |
| V616 | `allocation_size_overflow` | 8 | An allocation size or offset overflows. | Allocation size. |
| V617 | `invalid_pointer_conversion` | 8 | A pointer conversion is not allowed by the target. | Conversion. |
| V618 | `invalid_volatile_mmio` | 8 | A volatile or MMIO attribute is invalid or not allowed by the memory profile, address space, or access type. | Attribute. |
| V619 | `invalid_atomic_ordering` | 8 | An atomic ordering is invalid for the instruction. | Ordering. |
| V620 | `invalid_atomic_type` | 8 | An atomic type or width is not allowed. | Type. |
| V621 | `invalid_atomic_operation` | 8 | An atomic operation is not allowed for the type. | Operation. |
| V622 | `invalid_disjointness_certificate` | 8 | A certificate is malformed or does not prove disjointness. | Certificate instruction. |
| V623 | `invalid_sync_protocol` | 8 | A sync symbol or scope is invalid. | Sync symbol. |
| V624 | `effect_signature_mismatch` | 7 | Function effects do not cover an instruction or call. | Instruction or call. |
| V625 | `effect_not_allowed_by_profile` | 7 | A non-volatile, non-MMIO effect token (such as `atomic`, `sync`, or `trace`) is not allowed by the memory or target profile. | Function signature or instruction. |
| V626 | `invalid_external_trace` | 7 | A trace event or external effect is malformed. | Event id or call. |
| V627 | `invalid_resource_attribute` | 7 | A resource contract is malformed, including an invalid field value or an unsupported field combination. | Resource field. |
| V628 | `invalid_effect_combination` | 7 | An effect combination is inconsistent. | Function signature. |
| V629 | `linear_type_in_memory_or_aggregate` | 8 | `state` or `cert` is placed in memory or an aggregate. | Placement. |
| V630 | `invalid_effect_row` | 7 | An effect row, row variable, allowance, or declared operation is malformed. | Row item, variable, or operation declaration. |
| V631 | `effect_row_mismatch` | 7 | A declared row does not cover an instruction, call, handler, or fail or throw contribution. | Instruction, call, or signature. |
| V632 | `invalid_allowance` | 7 | An instantiation violates a row variable allowance. | Instantiation or call. |
| V633 | `invalid_handler` | 6 or 7 | A handler type, installation, removal, performance, resumption, or abort is malformed. | Handler instruction or type. |
| V634 | `invalid_continuation` | 6 or 7 | A continuation type, one-shot use, or escape is invalid. | Continuation use or type. |
| V635 | `invalid_fail` | 6 | A `fail`, `try`, `alloc_try`, or failure handler is malformed. | Instruction, terminator, or handler. |
| V636 | `invalid_thread` | 6 or 7 | A thread instruction, handle, entry signature, ownership transfer, or detached-safety condition is invalid. | Thread instruction or entry. |
| V637 | `invalid_channel` | 6 | A channel type or channel operation is invalid. | Channel type or instruction. |
| V638 | `invalid_future` | 6 or 7 | A future or task instruction, handle, suspension, linear capture, or row binding is invalid. | Future or task instruction. |
| V639 | `invalid_exception` | 6 | An exception declaration, throw, catch, landing pad, or unwind is invalid. | Declaration or instruction. |
| V640 | `invalid_gc` | 6 or 8 | A GC reference, root, barrier, or collection is invalid. | GC type or instruction. |
| V641 | `invalid_region` | 6 or 8 | A region declaration, token, effect, or authority is invalid. | Region declaration or instruction. |
| V642 | `invalid_dynamic` | 6 or 8 | A dynamic import, export, loader operation, or symbol is invalid. | Declaration or instruction. |
| V643 | `invalid_feature_dispatch` | 6 | A `feature_test` or `requires` attribute is invalid. | Instruction or attribute. |
| V644 | `invalid_debug_record` | 6 | A core debug record is malformed or would alter execution semantics. | Debug record. |

The state and certificate rules are:

- `state` and `cert` are linear types. A linear value is defined once and
  used exactly once on every execution path that continues.
- A linear value may be a function parameter, a function result, a block
  parameter, an instruction result, or an instruction operand. It may not be
  stored in memory, placed in an aggregate, or passed through a global.
- A `state` value may not be duplicated or dropped except by a terminator
  that consumes it (`return`, `trap`, `unreachable`, `diverge`, or a branch
  that passes it to every successor). A branch edge that carries state
  carries it exclusively; the verifier treats the two edge uses as mutually
  exclusive uses of one state.
- A `cert` value is consumed by `state_split`. It may not be used for any
  other instruction. The result of `cert_disjoint` must be consumed by a
  `state_split` in the same block, with no state-consuming or
  state-producing instruction between them; a certificate passed through a
  block parameter or edge is V606.
- A function with state effects has exactly one state parameter, first, and
  exactly one state result, last. A call to a stateful function consumes one
  state and produces one state result. A call to a state-pure function
  consumes no state and produces no state result.
- The exactly-once analysis is a forward dataflow over the CFG. At entry the
  state parameter is available. An instruction that consumes state makes it
  unavailable and produces a new state. At a branch, the state is passed to
  every successor edge; the two edge uses are alternatives, not a
  duplication. At a join, the state must be available on every incoming
  edge, and the joined state is the result of merging the incoming states.
  A path that reaches a terminator without consuming the available state is
  V605. A use of a state that is not available is V603. A second use of the
  same state on one path is V604.
- A state token is per thread. A thread's state token is created by
  `thread_spawn` from a state produced by `state_split` or
  `state_split_sync`; it is not shared with another thread as an ordinary
  value. The parent state and the child state are concurrent from the spawn
  until the join, await, or race. The child's private origins are
  invalidated at thread exit; the child's shared origins are merged into the
  parent at join or await. A state token cannot be stored in memory, captured
  by a future, or sent through a channel.
- A linear handle of section 11 is consumed by the instruction or
  terminator that owns it. A `future<R, T>` is consumed and returned by
  `future_poll` and consumed by `future_take`, `future_cancel`,
  `future_drop`, or `future_submit`. A `task<R, T>` is consumed by
  `task_await`, `task_cancel`, or `task_drop`. A `thread<R, T>` is consumed
  by `thread_join`, `thread_await`, `thread_race`, or `thread_detach`. A
  `handler<H>` is consumed by `handler_install`. A `handler_scope` is
  consumed by `handler_remove` or by a state-consuming terminator of the
  current function. A `cont<A, B>` is consumed by `resume` or `abort`. A
  `region<@r>` is consumed and produced by the region and memory
  instructions of section 22. A handler clause that returns without
  consuming its continuation is V634. A handler scope that is left live on
  a continuing path is V603 or V605.
- `state_split` requires a `cert` produced by `cert_disjoint`. The
  certificate is checked by the verifier against the pointer and length
  operands. `state_split_sync` requires a declared sync symbol with a
  matching scope and ordering. `state_split` partitions the `write`,
  `atomic`, `volatile`, and `mmio` grants according to the certified
  ranges and may duplicate `read` grants. `state_merge` unions the
  authority grant sets of its two states; a matching certificate split
  supplies disjoint grants, a matching sync split supplies identical
  grants, and overlapping grants that are not the same grant are V606. A
  control-flow join intersects the grant sets of the incoming edges. A
  merge or join cannot mint permissions. A malformed split or merge is
  V606.
- The verifier checks the memory profile against every effect: an atomic
  effect requires `allow_atomics`; MMIO requires `allow_mmio`; volatile
  requires `allow_volatile`; a `sync` split or merge requires a model that
  allows synchronization. A non-volatile, non-MMIO violation is V625; a
  volatile or MMIO violation is V618.
- A module that uses `coda.v1.threads` requires a `thread_scope` of
  `process` or `device`; the `single_thread` profile rejects `thread_spawn`
  with V625. A module that uses `coda.v1.tls` requires address space 6. The
  `async`, `gc`, `region`, `dynamic`, and `handler` effects are governed by
  their feature flags and target capabilities rather than by a separate
  profile allow flag; a target that cannot support the feature rejects the
  module with the corresponding V72x code.

## 12. Memory, provenance, and atomics

The memory model has allocation origins, liveness, initialized byte ranges,
permissions, and provenance. An allocation creates a fresh origin even at a
reused address. A pointer value is opaque and carries an address space. The
verifier's memory analysis is a definite-violation analysis. It computes
abstract facts about origins, bounds, initialization, permissions, and
liveness. It rejects a module when it proves that an access can violate a
rule on at least one reachable path. When it cannot decide, it accepts the
module and the mandatory runtime check in
[operational-semantics.md](operational-semantics.md) decides the outcome.

The abstract facts are:

- Origin facts: each allocation site and each global has a distinct origin.
  `alloc` produces a pointer to a fresh origin. `addr_of @global` produces a
  pointer to the global's static origin. `ptr_add` and `ptr_sub` preserve
  the origin and adjust the offset. `addrspacecast` preserves the origin
  when the target allows it. `inttoptr` produces a pointer with an unknown
  origin. `ptr_diff` requires both pointers to have the same live origin.
- Bounds facts: an origin has a known size or an unknown size. A pointer has
  an offset interval. An access of `n` bytes at an offset is in bounds when
  the interval is within `[0, size - n]` with no wrap. A size computation
  that overflows is V616.
- Initialization facts: an origin has an initialized byte-range set. A store
  initializes exactly its footprint. A load requires the footprint to be
  initialized; otherwise V610 when the analysis proves the gap.
- Permission facts: an origin has a grant set `(origin, [lo, hi), atom)`
  from the address space, the allocation kind, and the state discipline.
  The initial grants include `atomic` and `volatile` for `heap`, `arena`,
  `stack`, mutable `global`, and `thread_local` origins. A store requires a
  write grant covering its footprint; a load requires a read grant
  covering its footprint. A volatile or MMIO access has the additional
  permission and ordering obligations of the target and memory profile. A
  `state_split` partitions the `write`, `atomic`, `volatile`, and `mmio`
  grants by the certified ranges and may duplicate `read` grants; a
  `state_merge` unions matching grants; a control-flow join intersects the
  grant sets. A missing permission is V612 when the analysis proves it.
- Liveness facts: an origin is live until `free` or the end of its automatic
  lifetime. A free of a freed origin is V614; a free of a non-owner is V615.
  A use of a pointer to a freed or never-live origin is V613.
- Garbage-collection facts: a GC origin is created by `gc_alloc` with the
  kind `gc`, the initial grants `read`, `write`, `atomic`, and `volatile`,
  and no owner capability. Its lifetime ends when the collector reclaims it;
  a `free` of a GC origin is V615 and traps with T11. A GC reference is
  shared and non-linear. `ptrtoint` and `inttoptr` on a GC reference are
  V617; `ptr_add` and `ptr_sub` preserve the GC origin. A reference to a
  collected origin traps with T8. The roots are the module globals of GC
  type, the stack slots marked with `gc_root`, the live SSA values of GC
  type at a safepoint, the channel buffers that hold GC references, the
  exception objects that hold GC references, and the thread-local instances
  that hold GC references. A store of a GC reference into a GC origin
  requires a `gc_barrier` in the same block with no intervening safepoint; a
  missing barrier is V640.
- Region facts: a `region<@r>` token carries the grants for the region's
  origins, and the global state carries the grants for the origins outside
  the region. A memory instruction's state operand may be `state` or
  `region<@r>`; the verifier checks the accessed pointer's origin against
  the grants of the consumed token. An access outside the region is V612 or
  V641. A region token is thread-local and may not be stored in memory,
  captured by a future, or passed to another thread.
- Thread-local facts: address space 6 is thread-local. A `thread_local`
  declaration creates one origin per thread at thread start with thread
  lifetime and the initial grants `read`, `write`, `atomic`, and `volatile`.
  A TLS access from a thread other than the owner is V607 and traps with T6.
  A `free` of a thread-local origin is V615 and traps with T11.
- Dynamic facts: a `dynamic_resolve` result is an external origin declared
  by the loader contract. `dynamic_unload` invalidates the library's
  origins; a pointer to an unloaded origin traps with T8. A dynamic symbol
  resolution does not create a GC origin.
- Exception facts: an exception object is owned by the unwinding runtime.
  Its lifetime is the dynamic extent of the handler that catches it. A use
  of an exception handle after the handler returns or resumes the unwind is
  V639 and traps with T29. An exception object that holds a GC reference is
  a GC root while it is live.

The analysis is flow-sensitive over the CFG and deterministic. It uses a
fixed worklist order (blocks in declaration order, instructions in order),
a finite abstract domain with widening to unknown, and a fixed iteration
bound. An unknown fact fails a proof and yields the corresponding V-code
only when the failure is definite; an unknown fact that is not definite is
left to the runtime check. The verifier must be sound: if it accepts, the
runtime checks cover every access that the analysis could not prove. It may
be incomplete: it may reject a module that would be safe at run time.

Atomic operations require an address aligned to the access size, a type in
`i8`, `i16`, `i32`, `i64`, `i128`, or a pointer type where the operation
allows it, and an ordering allowed for the instruction. The allowed orderings
are: `atomic_load` uses `relaxed`, `acquire`, or `seq_cst`; `atomic_store`
uses `relaxed`, `release`, or `seq_cst`; `atomic_rmw` and `cmpxchg` success
use `relaxed`, `acquire`, `release`, `acq_rel`, or `seq_cst`; `cmpxchg`
failure uses `relaxed`, `acquire`, or `seq_cst`; `fence` uses `acquire`,
`release`, `acq_rel`, or `seq_cst`. An invalid ordering is V619. The
`atomic_rmw` operations are `add`, `sub`, `and`, `or`, `xor`, `xchg`, `min`,
`max`, `umin`, and `umax`. The integer operations apply to `i8` through
`i128`; `xchg` also applies to `ptr<AS>`. A violation is V620 or V621.

`alloc` kinds are `heap`, `arena`, and `stack`. `gc_alloc` creates the `gc`
kind, and a `thread_local` declaration creates a thread-local origin with
thread lifetime. A `stack` allocation has automatic lifetime ending at
function return; `free` on a stack allocation is rejected. A frontend that
needs a shorter lexical lifetime outlines the scope as a function or lowers
the allocation to `heap` or `arena` with an explicit `free`. An `arena`
allocation uses the arena context recorded in the state; arena creation,
selection, and reset are external runtime contracts, not core instructions.
A target may restrict which address spaces support which kinds. An
allocation in an address space that does not support the kind is V607 or
V706. A `free` of an `arena` allocation is required to release the
arena-owned object. A GC origin is not freed by `free`; a thread-local origin
is not freed by `free`. `trace` takes an event id literal and a state; a
malformed event or external effect is V626.

## 13. Limits and resource contracts: V8xx

The hard limits are normative and deterministic. A module that exceeds a hard
limit is rejected with the corresponding V8xx code. An implementation may
impose a lower local limit, but it must reject with a V8xx code and must not
silently truncate or reinterpret the input. A limit violation is reported at
the first object that exceeds the limit, or at the length or count field that
declares the excess.

| Limit | Value | Code |
| --- | ---: | --- |
| Encoded or decoded module size | 67,108,864 bytes | V117 |
| Types per module | 65,536 | V800 |
| Functions per module | 65,536 | V801 |
| Globals per module | 65,536 | V802 |
| Sync declarations per module | 65,536 | V815 |
| Imports per module | 65,536 | V803 |
| Exports per module | 65,536 | V804 |
| Blocks per function | 65,536 | V805 |
| Instructions per function | 1,000,000 | V806 |
| Instructions per module | 16,777,216 | V806 |
| Block parameters per block | 1,024 | V807 |
| Function parameters | 1,024 | V808 |
| Function results | 1,024 | V809 |
| Struct fields per struct | 4,096 | V810 |
| Enum variants per enum | 4,096 | V811 |
| Type nesting depth | 64 | V812 |
| Identifier bytes | 96 | V201 |
| String or constant data bytes | 16,777,216 | V816 |
| Address spaces | 256 (0..255) | V815 |
| Target features | 1,024 | V815 |
| Sections per container | 4,096 | V118 |
| Array length | 4,294,967,295 (u32) | V302 |

| Code | Name | Stage | Condition | Report point |
| --- | --- | --- | --- | --- |
| V800 | `too_many_types` | 9 | Type count exceeds the limit. | 65,537th type. |
| V801 | `too_many_functions` | 9 | Function count exceeds the limit. | 65,537th function. |
| V802 | `too_many_globals` | 9 | Global count exceeds the limit. | 65,537th global. |
| V803 | `too_many_imports` | 9 | Import count exceeds the limit. | 65,537th import. |
| V804 | `too_many_exports` | 9 | Export count exceeds the limit. | 65,537th export. |
| V805 | `too_many_blocks` | 9 | Block count in a function exceeds the limit. | 65,537th block. |
| V806 | `too_many_instructions` | 9 | Instruction count in a function or module exceeds the limit. | 1,000,001st function instruction or 16,777,217th module instruction. |
| V807 | `too_many_block_parameters` | 9 | Block parameter count exceeds the limit. | 1,025th parameter. |
| V808 | `too_many_function_parameters` | 4 | Function parameter count exceeds the limit. | 1,025th parameter. |
| V809 | `too_many_function_results` | 4 | Function result count exceeds the limit. | 1,025th result. |
| V810 | `too_many_fields` | 9 | Struct field count exceeds the limit. | 4,097th field. |
| V811 | `too_many_variants` | 9 | Enum variant count exceeds the limit. | 4,097th variant. |
| V812 | `too_many_nesting_levels` | 9 | Type or aggregate nesting depth exceeds the limit. | 65th level. |
| V813 | `value_or_offset_overflow` | 0 or 9 | A value, offset, or count overflows its representation. | Field or value. |
| V814 | `unsupported_extension` | 0 | A feature or extension is not implemented by the reader. | Extension field. |
| V815 | `resource_limit_exceeded` | 7 | A static resource limit or declared budget is exceeded. | Resource field or function. |
| V816 | `string_or_constant_too_long` | 0 or 9 | A string or constant data value exceeds the 16,777,216-byte limit. | Length field or value. |
| V817 | `instruction_limit_exceeded` | 6 | An instruction-specific limit is exceeded. | Instruction. |
| V818 | `unsupported_instruction` | 6 | An instruction is not supported by the selected profile. | Instruction. |
| V819 | `module_limit_exceeded` | 9 | A module-level limit is exceeded. | Count field. |

The address-space count and target-feature count limits are V815. V306 is
reported only when an address space used by a type or instruction is not
declared, not when the declared address-space count exceeds its limit. V819
(`module_limit_exceeded`) is reserved for a module-wide limit that has no more
specific V8xx code; v1 does not emit V819 for any limit in this table.

A function may carry a resource contract with optional unsigned 64-bit
fields `max_alloc_calls`, `max_alloc_bytes`, `max_stack_bytes`, `max_work`,
`max_ops`, `max_live_heap`, and `max_suspensions`. An absent field means
unbounded. A malformed field is V627; a declared bound that the static
analysis proves cannot be met is V815. The resource checker verifies the
declared bounds after lowering and after register allocation; a required
contract that is not met blocks publication. A resource contract is not a
type; it is a function attribute.

`max_work` counts Coda work units, `max_alloc_bytes` is cumulative requested
bytes, and the cost model's `heap_bytes` is a live high-water mark.
`max_alloc_calls` bounds the number of allocation instructions executed,
including attempted allocations, and includes heap, arena, stack, GC,
channel, future, thread, task, exception-object, and dynamic loader
allocations. `max_ops` bounds the effect operation count: each instruction
with a state or control effect counts one operation, a call adds the
callee's operation count, and a `par` composition sums. `max_live_heap`
bounds the maximum live heap bytes, including heap, arena, and GC-managed
bytes but not stack bytes. `max_stack_bytes` is per thread. Exceeding
`max_alloc_calls`, `max_alloc_bytes`, `max_live_heap`, or `max_stack_bytes`
traps with T18 or T19; exceeding `max_ops` traps with T35; exceeding
`max_suspensions` traps with T34.

`max_suspensions` is a real bound on `suspend` executions in v1. A function
that uses `coda.v1.async` may declare a nonzero bound. The resource checker
requires a finite static bound on every path and rejects an unbounded
suspension loop with V815. A module that uses `suspend` without
`coda.v1.async` is V116. The earlier rule that `max_suspensions` must be 0
is superseded by ADR-064.

The parallel composition rule is part of the resource contract. A joined,
awaited, or raced child's work, operation count, allocation calls,
allocation bytes, live heap, copy bytes, and suspensions are summed into the
parent; a detached child's contract applies to the child and is not included
in the parent's bounds. A `state_split` treats both result states as
concurrent and sums their work, copy, allocation, operation, and suspension
quantities. Latency is the maximum of the two sides; stack is per thread and
bounded by each thread's own contract. The `par` flow of a source program is
represented by the v1 thread, channel, future, task, and state region
instructions; its bound is `bound l + bound r`. The effect amount `flow`
(`cost n`, `seq l r`, `alt l r`, `par l r`) has bound `n`,
`bound l + bound r`, `max (bound l) (bound r)`, and
`bound l + bound r`, respectively. A flow is a quantity; an effect row is a
set of possible operations.

## 14. Reader and writer validation

A v1 reader validates every byte it reads and every object it constructs. The
reader checks the input size before decoding and checks every declared length
before slicing or allocating. It validates section order, required sections,
and duplicate sections before decoding a section body. It validates UTF-8
and canonical integer and float encodings. It validates identifiers against
the lexical rule before interning them. It rejects an unknown required
feature, an unknown opcode, an unknown type constructor, an unknown
attribute, an unknown trap code, and an unknown error code. It never accepts
a v0 JSON module as v1 and never accepts a v1 module as v0. It does not
interpret a section it does not understand unless that section is optional
and its absence does not change the executable semantics. An unknown
optional section is skipped only after its bounds are checked.

A v1 writer emits the canonical text form and the canonical binary form. The
writer emits LF line endings, never CRLF. It emits the hexadecimal bit
pattern for a float constant. It emits integers in canonical form. It emits
sections in the fixed order and emits the feature set in a deterministic
order. It enforces every hard limit before emitting a count or a length and
rejects rather than truncating. It emits no debug information in the core
wire format; debug information and source maps travel in artifact sections.
The writer validates the module with the verifier before writing it and
refuses to write a module that fails verification.

Before publishing bytes, the writer re-reads its own output and checks that
the decoded module is structurally equal to the module it was given. A
mismatch is an internal failure, not a module rejection. The writer also
checks that a text encoding and a binary encoding of the same module decode
to the same structure. The canonical binary form is deterministic: the same
module produces the same bytes on every run and on every host. The canonical
text form is deterministic in the same sense. A cache hit must produce
byte-identical output to a cold build.

## 15. Verifier and operational semantics boundary

The verifier and the reference interpreter have disjoint responsibilities.

- The verifier decides static legality. It rejects a module with a V-code
  before any execution. A verifier rejection has no execution trace, no
  fuel charge, and no external event. It is not a trap. A module that the
  verifier rejects is not executed.
- The interpreter decides dynamic behavior. It executes an accepted module
  under the rules of [operational-semantics.md](operational-semantics.md). It
  produces a value, a trap with a T-code, divergence, or an inconclusive
  result. A trap is an observable termination of an accepted program.
- A condition that depends on run-time values is not a verifier error. For
  example, division by zero is T1 at run time, not V-code; a shift amount at
  or above the width is T3 at run time; a load from an address that is
  provably out of bounds on some run-time path is T4 at run time unless the
  verifier's definite-violation analysis proves it on a reachable path. The
  verifier checks that the operation and its types are legal; it does not
  decide whether the trap fires.
- The verifier may reject a module whose static obligation it cannot prove,
  such as a state that is not used exactly once on every path or a memory
  access the analysis proves invalid. The interpreter may trap on a module
  the verifier accepted, because the mandatory runtime checks are the second
  line of defense.
- The interpreter must check every guard before mutating state. A trap occurs
  before any mutation caused by the trapping instruction. The verifier does
  not model this order; the interpreter does.
- The verifier does not use the interpreter's results, and the interpreter
  does not use the verifier's diagnostics as evidence. A module is accepted
  or rejected by the verifier on its bytes; an accepted module is executed
  by the interpreter under the declared limits.
- A v0 module is verified by the v0 reader with P-codes and executed by the
  v0 scalar interpreter. A v1 module is verified by the v1 verifier with
  V-codes and executed by the v1 reference interpreter. The two paths do not
  share a diagnostic namespace and do not silently convert between them.

## 16. Worked rejection examples

The following examples are normative illustrations of the diagnostic and the
check order. Each shows the input fragment, the reported code, and the
reported offset rule.

- A function whose entry block is targeted by a `jmp` from a later block
  reports V402 at the `jmp` target. The entry block is the first block and
  has no predecessors.
- A use of `%x` in a block that is not dominated by the definition of `%x`
  reports V410 at the use. A use of `%x` before its definition in the same
  block reports V409 at the use, not V410.
- A cross-block use in an entry-unreachable block that does not travel
  through a block parameter reports V411 at the use, even when the defining
  block is also unreachable.
- A `br` whose condition is an `i32` reports V415 at the condition operand.
  The condition check runs in stage 6 after the SSA checks of stage 5.
- A `load` whose alignment literal is not a power of two reports V608 at the
  alignment literal. A `load` whose address space is not declared reports
  V607 at the address-space token, before the alignment check.
- A `div` instruction with a divisor that the module sets to zero does not
  produce a verifier diagnostic. The module is accepted and the interpreter
  traps with T1 at run time before any store that follows.
- A state value used by two instructions on the same path reports V604 at the
  second use. A state value that is never consumed before a `return` reports
  V605 at the `return`. A `cert` value used by any instruction other than
  `state_split` reports V603 at that use.
- A `state_split` whose certificate is not produced by a matching
  `cert_disjoint`, or whose certificate was produced in another block or
  after a state-consuming instruction, reports V622 or V606 at the split. A
  `state_merge` whose operands have different scopes or overlapping grants
  that are not the same grant reports V606 at the merge.
- A function whose body calls a function with effect `write` while the
  caller declares only `{ read }` reports V624 at the call. A missing
  required effect token in a signature reports V624 at the signature.
- A global whose initializer is a `load` reports V518 at the initializer.
  The constant-expression set is `const`, `null`, `addr_of @symbol`,
  `struct_make`, `array_make`, `enum_make`, and `bitcast` of constant
  expressions; `state` and `cert` cannot appear in a constant expression.
- A module with 65,537 types reports V800 at the 65,537th type, not a V301
  syntax error. The limit check runs when the type is added to the module.
- A text input with a CRLF line ending reports V103 or V110 at the first
  offending byte, depending on whether the grammar accepts the byte at that
  position. A binary input with a non-canonical integer reports V111 at the
  first byte of the integer.

## 17. Effect rows and effect polymorphism

This section fixes the verification of the general effect system of
`03-memory-and-effects/effects-and-concurrency.md` section 14. A module that
uses only built-in tokens and no row variable or declared operation uses the
bare token set of section 11; a module that uses a row variable, an
allowance, or a declared operation requires `coda.v1.effect_rows`.

### 17.1 Row form and well-formedness

An effect row is a finite set of items plus an optional tail. An item is a
built-in token, `fail<T>`, `throw<T>`, `state<@r>`, or a declared operation
`@op<T...>`. A tail is a row variable or a union of row variables. A row
variable is bound by a function signature or by a `handler<H>` type and may
carry an allowance `e <= R`.

The verifier checks the following conditions and reports V630 at the first
offending item, variable, allowance, or operation declaration:

- every explicit token is in the closed 20-token set of section 11;
- `fail<T>` and `throw<T>` carry a first-class non-linear payload type;
- `state<@r>` names a declared `region @r`;
- `@op<T...>` names a declared `effect @op` and supplies the declared number
  and types of type arguments;
- every tail variable is bound by the enclosing function type or handler
  type, and no free row variable appears in a value position;
- every allowance is a well-formed row, and an allowance does not contain a
  row variable of its own;
- the row is in canonical form where the encoding requires canonical form:
  items are sorted by canonical name and tails are flattened.

An operation declaration has a `kind` (`state` or `control`), a non-empty
token list from the closed token set, an ordered parameter list, and a
result type or `unit`. A malformed declaration is V630. The operation
identity is nominal and is a module symbol; an unknown operation symbol is
V203, not V630.

### 17.2 Token image and coverage

The verifier computes two sets for a function body:

- the **runtime token set**, the union of the state and control tokens
  contributed by every instruction, call, and terminator;
- the **body item row**, the union of the explicit items contributed by
  every instruction, call, handler, and terminator.

An instruction contributes the row fixed by its opcode and attributes. A
call contributes the callee's row after instantiating the callee's row
variables. A `try` or `try_exc` contributes the residual row of the callee
after discharging the handled control effect, plus the handler's row. A
handler installation contributes the residual ambient row after subtracting
the handled items, plus the handler clause row. A `fail` terminator
contributes `fail<T>`; a `throw` or `resume_unwind` terminator contributes
`throw`; a `perform` contributes the operation item and the `handler` token.

The verifier checks that the declared row's token image covers the body's
runtime token set; a failure is V624. It checks that the declared item row
covers the body item row; a failure is V631. The checks run in that order in
stage 7. A bare token-set declaration uses V624 for both the token and the
item contribution, because a bare token set has no explicit item row.

The token image of a row is the union of the token images of its explicit
items. The token image of `fail<T>` is `fail`, of `throw<T>` is `throw`, of
`state<@r>` is `region`, and of a declared operation is its declared token
list. The token image of a tail variable is the union of the token images
of its allowance's items. An unconstrained variable has an unknown token
image; a function that declares an unconstrained tail must also declare an
allowance that covers every token its body may perform, otherwise the
token-image check is V630.

The token image of the residual row must be allowed by the memory profile.
A disallowed non-volatile, non-MMIO token is V625; a volatile or MMIO token
is V618. A handled operation's token image is not performed when the
handler handles it without performing it; the verifier computes the residual
token image after handler discharge and checks that image.

### 17.3 Allowance and instantiation

An allowance `e <= A` requires every instantiation `R` of `e` to satisfy
`R <= A`. The verifier checks each call site that instantiates a row
variable and each use of a function type with an allowance. An
instantiation that violates the allowance is V632 at the call or
instantiation.

The row subtyping relation is:

- for closed rows, `R1 <= R2` when every item of `R1` is an item of `R2`;
- for rows with variables, `R1 <= R2` when there is a substitution for the
  variables of `R1` and `R2` that makes the explicit items of `R1` a subset
  of the items of `R2` and satisfies every allowance constraint.

Function types are covariant in the effect row and invariant in parameter
and result types. The verifier accepts a call when the caller's declared row
covers the instantiated callee row (V631) and every allowance is satisfied
(V632). A callee whose row contains a variable is instantiated with the
caller's row or a fresh variable; the caller's declared row must cover the
instantiated row. The verifier does not infer an instantiation from the
source row; the adapter records the instantiation in the lowering record,
and the verifier checks the Coda row.

### 17.4 Handler rows and row subtraction

Installing a handler with `H` requires every item of `H` to be an explicit
item of the ambient row. The residual row is `(ambient \ H) ∪ R_handler`,
where `R_handler` is the row of the handler clauses and their cleanup. Row
subtraction is defined only for explicit items: if `R` is `{ A | T }` and
`H` is a set of explicit items contained in `A`, then `R \ H` is
`{ A \ H | T }`. An operation hidden in a tail variable cannot be
subtracted by a handler. A handler whose `H` contains an item that is not
an explicit item of the ambient row is V633. A handler whose `H` contains a
tail variable is V633.

A function that handles all of its own `fail<T>` or `throw<T>`
contributions does not declare the corresponding control effect in its
residual row. A function that lets a failure or exception escape declares
it. A function whose row has a variable may declare the variable with an
allowance that excludes the handled items; the residual row keeps the
variable. The verifier checks that the handler handles every item of `H`
and that the residual row covers the body; a failure is V633 for the
handler and V631 for the coverage.

### 17.5 Row checks and the profile

An effect row does not replace the memory profile. The token image of the
residual row must be allowed by the profile, and a `no_block` or similar
allowance is an allowance on a row variable, not a separate token. The
verifier checks an allowance that excludes `blocking`, `async`, `fail`,
`throw`, `gc`, `dynamic`, `region`, or `handler` against every call whose
instantiated row contains the excluded token; a violation is V632. A
function that is required to be total has an allowance that excludes `trap`,
`diverge`, `fail`, and `throw`; a violation is V632.

## 18. Threads, thread-local storage, channels, and blocking

This section fixes the verification of the thread features. A module that
uses `coda.v1.threads` executes on a set of threads; each thread has a thread
identity, its own state token, its own stack, its own thread-local
instances, and its own handler stack. The state token is per thread.

### 18.1 Thread handles and entry signatures

`thread<R, T>` is a linear handle. `R` is the child entry's effect row and
`T` is its single result type. A child entry with multiple results wraps them
in a struct. The child entry signature is `(state, args) -> (T, state)` when
it has state effects, and `(args) -> (T)` when it is state-pure. A missing or
invalid entry signature, a handle type that does not match the entry row or
result type, or a mismatched state position is V636.

`thread_spawn` consumes the child state and the parent state, publishes the
parent state to the child, starts the child, and returns `(thread<R, T>,
state)`. The child state must be produced by `state_split` or
`state_split_sync` in the same thread before the spawn. A child state that
is not a split result, or a parent state that is used concurrently with the
spawn, is V636. A linear argument to the spawn is moved to the child and is
not available in the parent; a use of the moved value after the spawn is
V604. The spawn requires `coda.v1.threads` and a memory profile that allows
`sync` and has a `thread_scope` of `process` or `device`; a `single_thread`
profile rejects the spawn with V625, and a target that cannot support the
declared thread model rejects it with V720.

`thread_join`, `thread_await`, and `thread_race` consume the handle or
handles and the parent state and return `(T, state)`. They perform a
synchronization merge of the child's final state into the parent state. The
child's private origins are invalidated at thread exit; the child's shared
origins are merged. Overlapping non-identical grants are V606. A child trap,
failure, or exception is delivered to the parent through the join or await;
the parent's row includes the child's corresponding control effect. A
detached child's uncaught failure, exception, or trap is an uncaught thread
termination and is not delivered to the parent.

`thread_detach` consumes the handle and the parent state and returns the
parent state. The child entry must be detached-safe: no argument and no
origin the child can reach may be a parent-local stack or thread-local
origin. A pointer to a parent-local stack or thread-local origin passed to a
detached child is V636. A detached child's contract applies to the child and
is not included in the parent's resource bounds.

### 18.2 Ownership transfer and thread affinity

The arguments to `thread_spawn` are moved to the child. A linear argument is
consumed by the spawn. A child that receives a heap or arena owner becomes
the owner for the purposes of the state; the verifier checks the linear use
and the thread affinity. A thread-private origin (stack or thread-local)
cannot cross a thread boundary; an access from another thread is V607 and
traps with T6. A heap, arena, GC, global, or external origin may be shared
subject to the memory profile and the happens-before rules.

The verifier's authority analysis treats the parent and child states as
concurrent from the spawn until the join, await, or race. A write to a shared
origin in the child requires that the child state carry the write grant; a
grant that is not partitioned by a split is V606 or V612. A data race that
the analysis cannot decide is left to the interpreter, which reports an
invalid execution, not a trap.

### 18.3 Channels

`channel<T>` is a non-linear runtime handle. `T` is a first-class non-linear
type; a linear element type is V637. `channel_new` takes a capacity and the
state and returns `(channel<T>, state)`. The blocking send and receive have
the `sync` and `blocking` effects; the non-blocking variants and
`channel_close` have `sync`. `channel_recv` and `channel_try_recv` return
`(channel_result<T>, state)`. A send on a closed channel traps with T25. A
channel transfer does not transfer a state token. A channel element that is
a GC reference is allowed; the collector treats the channel buffer as a
root while the channel is live. A malformed channel type or operation is
V637.

### 18.4 Thread-local storage

Address space 6 is thread-local. A `thread_local @name : T = init`
declaration creates one origin per thread at thread start with thread
lifetime and the initial grants `read`, `write`, `atomic`, and `volatile`.
The initializer is a constant expression and is evaluated per thread at
thread start. The declaration requires `coda.v1.tls` and a target descriptor
that declares address space 6; otherwise V707. `tls_get @name, state`
returns `(ptr<6>, state)`; `tls_set @name, %value, state` returns the state.
`tls_get` has the `read` effect and `tls_set` has the `write` effect. A TLS
access from a thread other than the owner is V607 and traps with T6. A
`free` of a thread-local origin is V615 and traps with T11. A GC reference
stored in a thread-local instance is a root; thread exit unroots it.

### 18.5 Blocking and happens-before

The `blocking` state effect means that the operation may block the executing
thread. A function that can block has a state token and declares `blocking`.
`thread_join`, `thread_await`, `channel_send`, `channel_recv`,
`blocking_point`, and imported blocking calls contribute `blocking`. A
`no_block` allowance rejects a call to a function whose row contains
`blocking`; the violation is V632. A blocking instruction whose effect the
memory or target profile does not allow is V625.

The happens-before edges are: spawn to child entry, child completion to
join, await, or race, channel send to the corresponding receive, mutex
unlock to the next acquisition, and atomic release to an acquire that reads
it. Scheduling, wall time, `thread_yield`, and a volatile access alone add no
happens-before edge. The verifier checks the declared sync, atomic, and split
justifications; it does not prove a dynamic happens-before relation. A data
race is an invalid execution, not a trap and not a static error unless the
authority analysis proves a conflicting access.

## 19. Async, futures, tasks, and cancellation

This section fixes the verification of the async features. A module that
uses `coda.v1.async` may declare `future<R, T>`, `task<R, T>`, `poll<T>`, and
the async instructions. `poll<T>` has the variants `pending` (payload
`unit`) and `ready` (payload `T`); `channel_result<T>` has the variants
`closed` (payload `unit`) and `value` (payload `T`). They are ordinary
tagged values and are matched with the enum operations.

### 19.1 Future and task handles

`future<R, T>` is a one-owner linear handle. The body is a function
`(state, args) -> (T, state)` with row `R`; a body with multiple results
wraps them in a struct. `future_new @body(args), state` creates a future and
captures the arguments. The arguments must be first-class non-linear types;
a linear capture is V638. The body does not run at `future_new`.

`future_poll %f, %w, state` consumes the future handle and the state, polls
the body once with the state, and returns `(poll<T>, future<R, T>, state)`.
The state is passed in and out and is never stored in the future. On
`ready(T)` the returned handle is ready; `future_take` consumes it and
yields `T`. On `pending` the returned handle is the suspended future. The
waker `%w` is notified when the future becomes ready. A `future_take` on a
non-ready future traps with T26. `future_waker` returns a non-linear `waker`
that can be copied and does not own the future; `wake` marks the future
ready. `future_cancel` and `future_drop` consume the future and run its
cleanup. `future_submit` consumes the future, splits the parent state into
the task state and the parent state with a synchronization split, and
returns `(task<R, T>, state)`. `task_await` merges the task state into the
parent state and returns `(T, state)`; `task_cancel` and `task_drop` cancel
or destroy a task and merge or discard its state.

A task handle holds the task's state token as a linear capability. The
state token is not stored in memory. A future, task, or thread handle is
linear and may not be stored in memory or an aggregate. A use of a consumed
handle is V638 or V604. A mismatched body row, result type, handle type, or
operation is V638.

### 19.2 Suspension and linearity

`suspend` is the suspension point inside a coroutine body. It consumes the
state token, returns `pending` with the state to the poller, and resumes with
the state supplied by the next poll. Its effect is `async`; it has no trap.
`cancel_checkpoint` is an explicit cancellation point with the `async`
effect; if a cancellation is pending, it runs the cleanup and returns the
cancelled outcome.

No linear value other than the state token passed through the suspension may
be live across a `suspend`. A region token, future handle, task handle,
thread handle, continuation, handler scope, or certificate must be consumed
before `suspend`; otherwise the verifier reports V638. The verifier checks
the live linear set at every `suspend` and `cancel_checkpoint` with the
exactly-once analysis of section 11. A function that suspends declares
`async`. A function that polls a future contributes the future body's row;
the poller's row must cover it (V631).

### 19.3 Cancellation and cleanup

Each suspension point is a commit point. Effects before the last suspension
are committed and observable. A cancellation is delivered at the next
`suspend` or `cancel_checkpoint`; effects after the commit point are not
executed. Cleanup runs for live resources in reverse acquisition order.
Cleanup is not cancelled. A cancellation does not unwind through exceptions;
it returns a cancelled outcome at the checkpoint or the cancel instruction.
An exception or failure thrown during cleanup replaces the cancellation
outcome and propagates.

The verifier checks that every cleanup path is represented by a state-
consuming terminator, a handler removal, or a cancel instruction and that
cleanup is consumed exactly once. The verifier does not reorder the cleanup;
the pass obligations of `pass-interface.md` preserve the commit order and
the cleanup exactly once.

### 19.4 Suspension bound

`max_suspensions` bounds the number of `suspend` instructions executed by
the function and the threads and tasks it joins or awaits. The verifier
requires a finite static bound on every path. A cycle that contains a
`suspend` and no decreasing counter makes the bound unbounded and is V815.
Exceeding the bound traps with T34. A module that uses `suspend` without
`coda.v1.async` is V116.

## 20. Effect handlers and continuations

This section fixes the verification of the handler features. A module that
uses `coda.v1.handlers` may declare `handler<H>`, `handler_scope`, and
`cont<A, B>`. `H` is a closed row of handled operations with explicit items
and no tail; a handler type whose `H` contains a tail variable or a
malformed item is V633.

### 20.1 Handler values and installation

`handler_new @impl` constructs a handler from an implementation function with
the uniform handler ABI. The implementation must be a defined function whose
signature matches the handled operations. `handler_install %h, state`
consumes the handler and installs it on the current thread's handler stack;
it returns `(handler_scope, state)`. Installing a handler with `H` requires
every item of `H` to be an explicit item of the ambient row. The residual
row is `(ambient \ H) ∪ R_handler`, where `R_handler` is the row of the
handler clauses and their cleanup. A handler whose `H` is not a subset of
the explicit ambient row is V633. The verifier checks that the handler
handles every item of `H` and that the residual row covers the body; a
coverage failure is V631.

`handler_remove %scope, state` removes the handler, runs its cleanup, and
consumes the scope. A `handler_scope` is linear. It must be consumed by
`handler_remove` or by a state-consuming terminator of the current function.
A terminator that consumes the state removes every handler scope of the
function and runs the cleanup before transferring control. A path that
leaves a handler scope live and continues is V603 or V605. The cleanup's
effects are part of `R_handler`.

### 20.2 perform, resume, and abort

`perform @op(args), state` contributes the operation item `@op` and the
`handler` token, consumes and produces the state, and transfers to the
nearest installed handler for `@op`. The handler clause receives the
operation arguments and a one-shot continuation `cont<A, B>`. The
continuation captures the current thread's stack up to the handler and the
state. The continuation is linear and one-shot.

`resume %cont, %value, state` resumes the continuation with a value of type
`A` and returns the operation's result of type `B`; it consumes the
continuation. `abort %cont, %value, state` aborts the continuation, returns
`%value` of type `B` to the perform site, runs the handler's cleanup, and
consumes the continuation. A handler clause must consume its continuation
exactly once by `resume` or `abort`; a clause that returns without consuming
it is V634. A second use of the same continuation is V634. A use of a
continuation after its handler is removed is V634 when the verifier can
prove it and traps with T27 otherwise.

### 20.3 One-shot, escape, and threads

A continuation is valid only while its handler is installed. The verifier
rejects a provable escape with V634. A continuation cannot cross a thread
boundary; a `cont` passed to a thread instruction is V636. A `handler` or
`handler_scope` is thread-local; a cross-thread use is V636. An operation
performed under a handler that does not handle it propagates to the next
handler or to the caller; the function's residual row includes it. A
`perform` with no installed handler in the thread and no matching item in
the function's residual row traps with T28 at run time.

An effect handler does not intercept a trap, an exception, or a
cancellation; those are separate mechanisms. A handler clause that throws
unwinds through the handler, and the handler's cleanup runs during the
unwind. The `try` instruction of section 21 is a handler for `fail<T>`.

## 21. Recoverable failure, exceptions, and unwinding

This section fixes the verification of the failure and exception features.
A recoverable failure is a control effect with a typed value; a trap is
terminal and cannot be caught; an exception unwinds and can be caught. An
uncaught failure and an uncaught exception are distinct termination
outcomes, not T-codes.

### 21.1 Failure and try

`fail<T>` is a built-in control operation whose token image is `fail`. The
`fail T, %value, state` terminator raises a failure with payload `%value` of
type `T`, consumes the state when the function has a state token, and has
the `fail` control effect. A failure type, payload type, or handler that is
malformed is V635. A function that declares `fail` is not total; a function
that catches all of its failures and declares no residual `fail` may be
total in its residual row.

`try @callee(args) catch @handler` calls `@callee` and installs a handler for
the callee's `fail` effects. The handler is a function
`(state, T) -> (R, state)` when the try has a state token, and
`(T) -> (R)` when it is state-pure; the try's result types match the
handler's results and the callee's normal results. The callee's `fail<T>`
effects are discharged. The try's row is `(callee row \ fail<T>) ∪ handler
row`. If the handler itself fails, the try's row includes `fail`. The try
consumes and produces the state when its row contains a state effect; a
state-pure try has no state operand or result. A malformed handler is V635.

### 21.2 alloc_try

`alloc_try` is the fallible allocation instruction. It returns
`(ptr<AS>, i1, state)`: on failure the pointer is null and the flag is 0. It
has the `alloc` effect and traps with T2, T4, and T6 for a size, address
space, or permission error; it does not trap T18. A source allocation failure
is lowered to a check of the flag followed by a `fail` or a result value.
Core `alloc` remains terminal with T2 and T18. A recoverable allocation
failure is never represented by a Coda trap. A malformed `alloc_try` result
type or state position is V635.

### 21.3 Exceptions, throw, and try_exc

An `exception @name : T` declaration gives an exception tag with a payload
type. `throw @name, %value, state` creates an exception object with the tag
and payload and raises it; it is a terminator with the `throw` control
effect and consumes the state. `exception_tag %e` returns the `i32` tag of a
caught exception; `exception_payload T, %e` returns the payload of type `T`
and traps with T29 when the tag or payload type does not match.

`try_exc @callee(args) catch @handler` calls `@callee` and installs an
exception handler for exceptions thrown by the callee. The handler is a
function `(state, exception) -> (R, state)` when the try has a state token,
and `(exception) -> (R)` when it is state-pure; the try's result types match
the handler's results and the callee's normal results. The callee's `throw`
effect is discharged. The try's row is `(callee row \ throw) ∪ handler row`.
A handler that rethrows contributes `throw`. The try consumes and produces
the state when its row contains a state effect; a state-pure try has no
state operand or result. A malformed exception declaration, throw, catch, or
payload operation is V639.

### 21.4 Landing pads and unwinding

`landingpad` is the entry of a handler or cleanup pad. It receives the
exception handle and, when the pad function has a state token, the state
from the unwinder and produces them as results. It is only allowed as the
first instruction of a handler function or of a function-level unwind pad
block. A `landingpad` in any other position is V639.

A function with the `throw` effect may declare an `unwind ^pad` block. The
pad starts with `landingpad`, runs cleanup, and ends with `resume_unwind` or
a normal return when it catches. The pad is entered only by unwinding.
`resume_unwind %e, state` rethrows the exception after cleanup; it is a
terminator with the `throw` effect and consumes the state. A function-level
`unwind ^pad` that is not the entry of a landing pad, or a `landingpad` that
is reachable by an ordinary branch, is V639.

When a frame is unwound, its landing pad runs before its stack origins are
invalidated; the state at the throw point is passed to the pad. Handler
cleanup runs in reverse order. An exception thrown in cleanup replaces the
original exception and unwinds from the cleanup. Unwinding does not cross an
unprepared external frame; a function that can throw across an external
boundary must declare the unwinding ABI contract, and an inconsistent
unwinding ABI or exception table is V726. An exception that crosses a
`nounwind` boundary, or an invalid unwind table or landing pad at a boundary,
is V729.

The exception object is owned by the unwinding runtime. Its lifetime is the
dynamic extent of the handler that catches it. After the handler returns or
resumes the unwind, the exception handle is invalid; a use is V639 or traps
with T29.

### 21.5 Trap boundary and uncaught outcomes

A Coda trap is terminal and cannot be caught. A `fail` is recoverable and
typed. A source `fail` must not lower to a trap. An exception unwinds and
can be caught. An uncaught failure and an uncaught exception at the process
boundary are distinct termination outcomes, not T-codes. A `with attempt`
construct lowers to `try` over an outlined function. A failure from a
joined or awaited thread or task is delivered to the parent; a detached
thread's uncaught failure is an uncaught thread termination. The verifier
checks the failure and exception rows and the landing pad structure; the
termination outcome is defined in
[operational-semantics.md](operational-semantics.md).

## 22. State regions, garbage collection, dynamic linking, core debug, and feature dispatch

This section fixes the verification of the remaining v1 features.

### 22.1 State regions

A module may declare `region @r`. The effect item `state<@r>` has token image
`region`. A region token `region<@r>` is a linear state token restricted to
the region's origins. A function with the `state<@r>` effect has a
`region<@r>` parameter and result; the position rule is the rule of section
11. A function with only region state effects has the region tokens as its
state tokens and no global `state` token. A function with both has the
global `state` first, then the region tokens in declared order; the results
have the region tokens in declared order, then the global `state` last.

`region_create @r, %ptr, %len, state` partitions the global state. The
region token receives the grants that intersect the range `[%ptr, %ptr +
%len)`; the global state retains the rest. The range must be within a live
origin. `region_join %region, state` returns the region's grants to the
global state. `region_split %region, %cert` partitions a region token by a
disjointness certificate; `region_merge %ra, %rb` merges two `region<@r>`
tokens from a matching split or synchronization split. The certificate and
synchronization rules are the same as for `state_split` and `state_merge`.

A region token's grants are a subset of the state's grants at creation. The
verifier checks that a function with a region effect accesses only the
region's origins; an access outside the region is V612 or V641. A region
token cannot be captured by a future, passed to another thread, or stored in
memory. A region effect is thread-local. A region created and joined within
a function does not escape; the function has no residual region effect, and
the frontend may eliminate the local state. The verifier checks that the
token is consumed exactly once. A malformed region declaration, token,
effect, or authority is V641.

### 22.2 Garbage collection

`gc<AS>` is a non-linear reference to a GC-managed origin. `gc_alloc`
creates a GC origin with the kind `gc` and the initial authority `read`,
`write`, `atomic`, and `volatile`; it has no owner capability. A `free` of a
GC origin is V615 and traps with T11. A GC reference cannot be converted to
or from an integer; `ptrtoint` and `inttoptr` on a GC reference are V617.
`ptr_add` and `ptr_sub` on a GC reference preserve the GC origin and are
allowed within the object. `load`, `store`, `copy`, and `fill` accept a
`gc<AS>` reference where a `ptr<AS>` is expected.

Module globals of GC type are roots. A stack slot marked with `gc_root` is a
root; `gc_unroot` removes the mark. Live SSA values of GC type are roots at
a safepoint. The verifier requires a GC reference stored in a stack slot
across a safepoint to be rooted. `gc_barrier %object, %new, state` records
that `%new` is reachable from `%object`; it has the `gc` effect and traps
with T30 when `%object` is not a GC origin. Every store of a GC reference
into a GC origin must be followed by a `gc_barrier` in the same block with
no intervening safepoint; a missing barrier is V640. `gc_safepoint, state`
is a cooperative safepoint; `gc_collect, state` requests a collection. Both
have the `gc` effect and no trap. A use of a reference to a collected origin
traps with T8.

GC liveness is determined by the collector's roots, not by the state token.
The state token orders mutations, barriers, and safepoints. Each thread has
its own roots. A collection requires all threads to reach a safepoint or be
stopped by the collector. A GC reference in a channel buffer or an exception
object is a root while the channel or exception is live. A malformed GC
reference, root, barrier, or collection is V640. A target that cannot
support GC rejects the module with V723. A GC reference, root, barrier, stack
map, or safepoint that is invalid at a boundary is V728.

### 22.3 Dynamic linking

The `dynamic` state effect covers a dynamic symbol resolution, a library
load or unload, and a dynamic relocation. A module may declare a dynamic
import or a dynamic export; the loader contract is an external assumption
and the verifier checks the declaration and the handle use, not the loader.
`dynamic_load @library, state` returns `(module_handle, state)`;
`dynamic_resolve %handle, @symbol, state` returns `(ptr<AS>, state)`;
`dynamic_unload %handle, state` returns the state. A resolved symbol is an
external origin declared by the loader contract. A pointer to an unloaded
origin traps with T8. A malformed dynamic import, export, loader operation,
or symbol is V642. A malformed dynamic linkage is V721; a target that cannot
support dynamic linking rejects the module with V722. A dynamic symbol,
import, export, interposition, or version that is invalid is V733.

### 22.4 Core debug

A core debug record is metadata. It has no effect token, no instruction, and
no trap. It does not consume the state, does not change trap order, does not
change effects, and does not change a resource bound. The verifier checks
the encoding of a debug record; a record that would alter execution
semantics is V644. A module that uses a core debug record requires
`coda.v1.debug`. A debug section that changes the loadable image or is
inconsistent with the debug model is V731; an inconsistent debug model or
section is V736.

### 22.5 Runtime feature dispatch

`feature_test @feature` returns `i1`: 1 when the running target supports the
named feature, 0 otherwise. It is pure, has no effect, and has no trap. The
target descriptor must declare runtime feature detection support; otherwise
the module is rejected with V725. The result is fixed for one execution. A
pass may fold the result to a constant only when the target descriptor fixes
the feature for the whole program.

A function may carry a `requires { feature }` attribute. Calling a function
whose required feature is absent traps with T33 at the checked entry, unless
the verifier proves the feature is available for the whole target. The
feature requirement is part of the function identity and its ABI. A function
with `requires` cannot be inlined into a caller that lacks the feature unless
the caller guards the call; the pass preserves the guard. A malformed
`feature_test` or `requires` attribute is V643. A target that cannot support
runtime feature detection rejects the module with V725.

### 22.6 Niche layouts and fast-math

A niche layout is a type-layout attribute that encodes a variant in an
unused or invalid bit pattern of a payload type. The verifier checks that the
niche pattern is valid for the payload type, that the encoding is
deterministic, and that the target declares the layout capability; a
malformed niche layout is V650. A niche layout does not change the observable
value semantics; it changes the representation. The type-system fixes the
exact niche syntax and the valid-pattern rules.

A fast-math attribute names a closed set of relaxations (reassociation,
contraction, and the value-domain relaxations the type-system declares) on a
float operation or float type. The verifier checks that the attribute is
attached only to a float operation or type, that every relaxation is in the
closed set, and that the module declares `coda.v1.fastmath`; a failure is
V651. Without a fast-math attribute, every float operation has strict IEEE
754 round-to-nearest-even semantics. With a fast-math attribute, the
operation admits the results of the named relaxations; the reference
interpreter evaluates the strict IEEE 754 result as one admitted outcome, and
the translation-validation relation compares the admitted sets. A fast-math
attribute never changes the trap behavior of a conversion or the ordering of
a memory access.

## 23. SIMD, wide integers, f128, fin, collections, and mutable views

This section fixes the verification rules that the v1 type and instruction
chapters require for the numeric and collection features. The exact type
constructors, instruction mnemonics, and encodings are fixed by
`02-ir-v1/type-system.md` and the instruction chapters; this section fixes
what the verifier checks and how the runtime traps.

### 23.1 SIMD and vectors

A vector type has an element type and a lane count; a mask type has a lane
count and a lane width. The verifier checks that the element type is a
first-class scalar type, that the lane count and total size are in the closed
set fixed by the type-system, that the layout and alignment match the target,
and that the required target feature is declared; a failure is V645. A mask
used with a vector operation must have the same lane count; a mismatch is
V645. A shuffle or permute index must be in range; an out-of-range index is
V645. A reduction instruction must name the reduction order or use the
canonical tree order fixed by the instruction; a reduction that does not fix
an order is V645.

Vector arithmetic applies the scalar operation to each lane independently.
Strict floating-point order is preserved: lane results are computed in the
declared lane order, each lane uses IEEE 754 round-to-nearest-even, and no
reassociation or fusion occurs unless a fast-math attribute permits it. A
vector reduction evaluates its tree in the fixed order. A vector operation
that can trap evaluates lanes in ascending lane index order; the first lane
that traps determines the trap code and no lane result is written. A vector
load or store checks the whole footprint with the bounds, alignment,
permission, and initialization guards of section 12; a lane index that is a
run-time value and is out of range traps with T22.

An unaligned attribute on a vector or wide access relaxes the alignment
guard. The verifier checks that the target declares unaligned access support
and that the access type is a vector or wide type; otherwise V645. An
unaligned access still checks bounds, permission, and initialization and
traps with T4, T6, or T7; it does not trap with T5 when the target supports
the unaligned access.

### 23.2 Wide integers

`int<N>` and `uint<N>` have a width `N` in the closed range fixed by the
type-system. The verifier checks the width, the layout (size `ceil(N/8)` and
the alignment fixed by the type-system), the arithmetic and shift forms, and
the conversion forms; a failure is V646. Arithmetic wraps modulo `2^N` for
both signed and unsigned types. A signed division or remainder traps with T1
on zero and with T2 on `INT_MIN / -1`; a shift amount at or above `N` traps
with T3. A conversion between wide types and between a wide type and a
closed-width type is `trunc`, `zext`, or `sext` and follows the width rules;
an out-of-range conversion is V646. The overflow-with-overflow forms produce
the wrapped result and a flag computed from the exact mathematical result.

### 23.3 f128

`f128` is IEEE 754 binary128 with a 16-byte layout and 16-byte alignment. The
verifier checks the type, the literal encoding (an exact 128-bit hexadecimal
bit pattern), the arithmetic, comparison, and conversion forms, and the
target support; a failure is V647. A conversion to a narrower float is
`fptrunc` and one from a narrower float is `fpext`; a conversion to an
integer traps with T13 on an out-of-range or NaN value. Strict IEEE 754
round-to-nearest-even applies. A checked conversion whose mathematical
result lies outside the destination's declared range traps with T38. A
target that does not implement `f128`
rejects the module with V647; it must not silently lower `f128` to a narrower
float.

### 23.4 fin range types

A `fin<N>` type carries a closed range `[lo, hi]` and the minimum integer
width that holds the range. The verifier checks the range, the bounds, the
layout, the arithmetic and conversion forms, and the target support; a
failure is V648. A constant outside the range is V648. A conversion into a
`fin` range or an arithmetic result outside the range is a range violation
and traps with T38. A conversion from a `fin` value to an integer is exact.
The type-system fixes the exact `fin` syntax and the checked-operation set.

### 23.5 Collections

A slice or span is a view value carrying an origin, a base, and a length; a
vec is an owned aggregate carrying a base, a length, and a capacity; a tuple
uses the struct layout. The verifier checks the layout, the element type, the
length form, the ownership of a vec, and the release rule; a failure is
V649. An array length is an unsigned 32-bit integer. A slice, vec, tuple, or
array element type must be a first-class non-linear type; a linear element
type is V649. A vec is released by its explicit release or cleanup path; the
verifier checks that a vec is not copied or dropped twice. A slice bounds
access traps with T4 on an out-of-range index. A `channel<T>` element type
follows the channel rule of section 18.3, not the collection rule.

### 23.6 Mutable views

A mutable view (`mut slice` or `mut span`) carries write authority; a shared
view (`slice` or `span`) carries read authority. The verifier checks that a
write through a view uses a mutable view with a write grant covering the
footprint; a write through a read-only view is V649 and traps with T6 at run
time. A mutable view and a shared view of the same range may coexist only
with a verified split or certificate; an unpartitioned overlap is V606 or
V649. A view cannot outlive its origin; the verifier checks the origin is
live at the access, and a use of a view into a freed or invalidated origin is
V613 or traps with T8. A view may be stored in memory as a view value; its
origin, base, and length are checked at each access.

### 23.7 Trap mapping for the numeric and collection features

The numeric and collection features add no trap codes of their own; they use
the existing numeric codes and the target-specific T38 range code as
follows: T1 for integer division by zero, T2 for signed
division overflow and pointer arithmetic overflow, T3 for shift range, T4 for
out-of-bounds access, T5 for alignment, T6 for permission, T7 for
uninitialized access, T13 for an out-of-range or NaN float-to-integer
conversion or a value that cannot be encoded at a load, store, or call
boundary, T18 for resource exhaustion, T22 for an invalid run-time operation
such as an out-of-range dynamic lane index, and T38 for a `fin`, `f128`, or
wide-integer range violation. A static violation is reported with V645-V651
before execution. The boundary between T13 and T38 is fixed: T38 is a range
violation of a `fin` value, a checked `f128` conversion, or a wide-integer
conversion; T13 is an out-of-range or NaN numeric conversion and an
unencodable load, store, or call-boundary value.

## 24. Target capability and ABI checks

The target capability checks of section 6 are refined as follows. A module
that uses a v1 feature must declare the corresponding `coda.v1` feature
(V116) and must target a descriptor that supports the feature. The
capability check runs in stage 1 after the descriptor fields are validated
and before any instruction-level check:

- thread creation, join, await, race, detach, a thread handle, or the
  `blocking` effect requires a target thread capability and a profile with
  `thread_scope` `process` or `device`; otherwise V720. A thread entry or
  thread ABI that is inconsistent with the target is V727.
- a dynamic import, export, loader, relocation, or symbol requires a target
  dynamic-linking capability; otherwise V722. A malformed dynamic linkage is
  V721.
- a GC reference, root, barrier, or collection requires a target GC
  capability; otherwise V723.
- an exception declaration, throw, catch, landing pad, or unwind requires a
  target unwind capability; otherwise V724. An unwind ABI or exception table
  inconsistent with the target is V726.
- a `feature_test` or `requires` attribute requires a target runtime feature
  detection capability; otherwise V725.
- address space 6 requires the target to declare it; otherwise V707.
- a component target, WIT world, or Canonical ABI operation requires the
  component profile and its identity records; a missing or inconsistent
  component block is V738, and an invalid component boundary operation is
  V730.
- a board target requires the board block and its vector table, startup, and
  interrupt records; an invalid board block is V737, and an invalid vector
  table, startup, or interrupt handler is V734.

The ABI extension records are checked against the ABI extension flags; a
missing, malformed, or mismatched record is V735. A link that mixes feature
variants without a guard or dispatch edge is V732. A debug section that
changes the loadable image is V731; an invalid debug model is V736. An
invalid symbol versioning model or version is V739.

The target capability check does not depend on the function body; it is
established from the module feature set, the declarations, and the target
descriptor. A module that declares a feature but uses no construct of it is
not canonical: the feature set is minimal, a module declares a feature only
when it uses a construct of that feature, and an unused declaration is V116.
A module that uses a construct without declaring its feature is V116. A
module that declares a feature the target cannot support is V720-V727 as
above; the target metadata and identity codes V728-V739 apply as stated in
section 6.

## 25. Trap codes and the verifier boundary

The trap code set is T0 through T38. T36-T38 are the target-specific codes
declared by the target descriptor and the target/ABI contract. The verifier
checks that every `trap` terminator uses a code in the closed set (V318). The
new codes T24-T38 are:

| Code | Name | Meaning |
| --- | --- | --- |
| T24 | `thread_error` | invalid thread handle or thread operation |
| T25 | `channel_error` | invalid channel operation, including a send on a closed channel |
| T26 | `future_error` | invalid future or task operation, including a take or await on a non-ready handle |
| T27 | `continuation_error` | invalid continuation operation, including use after handler removal |
| T28 | `unhandled_operation` | a perform has no installed handler |
| T29 | `exception_error` | invalid exception handle or malformed exception operation |
| T30 | `invalid_gc_operation` | invalid GC operation, including a barrier on a non-GC origin |
| T31 | `invalid_region` | invalid region token or region authority use |
| T32 | `dynamic_link_error` | dynamic symbol resolution, load, unload, or relocation failure |
| T33 | `feature_unavailable` | required target feature absent at run time |
| T34 | `suspension_limit` | declared `max_suspensions` bound exceeded |
| T35 | `operation_limit` | declared `max_ops` bound exceeded |
| T36 | `board_fault` | board vector table, startup, interrupt, or memory-map access is invalid |
| T37 | `component_abi_violation` | Canonical ABI lift, lower, borrow, handle, or component boundary is invalid |
| T38 | `range_violation` | `fin`, `f128`, or wide-integer conversion is out of range |

T0 through T23 are unchanged. T24-T35 are the feature codes of the effects
and concurrency specification, and T36-T38 are the target-specific codes of
the target and ABI specification. They are distinct from the verifier codes
V630-V651 and V720-V739: a verifier rejection has no execution trace and no
trap; a runtime violation of an accepted module traps with the T-code. A
target-specific trap code is declared by the target descriptor and the
target/ABI contract. A data race is an invalid
execution, not a trap. An uncaught failure and an uncaught exception are
distinct termination outcomes, not T-codes. The verifier does not decide
which trap is reachable; it checks that the instruction and its code are
legal, and the interpreter applies the guards of
[operational-semantics.md](operational-semantics.md) in their fixed order.
