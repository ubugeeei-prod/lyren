# Wire v1 text and binary format

[← 16-passes-02](16-passes-02.md) · [Contents](README.md) · [17-wire-02 →](17-wire-02.md)

[Coda Wire alpha](contracts.md#extension-proposal) · “Wire v1” here denotes this proposal · Part 1 of 4

This chapter continues in the following files.

- [17 · 7. Instruction and terminator text grammar](17-wire-02.md)
- [17 · 11. Binary type encoding](17-wire-03.md)
- [17 · 13. Binary operand encoding](17-wire-04.md)

Status: normative Wire v1 encoding specification. This file is part of
[IR](02-modules.md). The authoritative names, types, instructions, effects, trap codes,
targets, limits, and verifier error codes are in
[`36-registry.md`](36-registry.md). The type system is in
[`03-types.md`](03-types.md); CFG and SSA rules are in
[`04-values.md`](04-values.md). The instruction semantics are in the
instruction reference files of this directory and in
[memory and effects](09-memory.md).

Wire v1 has exactly two encodings:

- a canonical text encoding, read and written by people and by tools that
  inspect a module; and
- a canonical binary encoding, read and written by tools that exchange,
  cache, or hash a module.

The two encodings denote the same module. A canonical writer produces one
canonical token sequence and one canonical byte sequence for a module. The
reader accepts the canonical encodings, validates the module, and produces a
module value that can be re-encoded. A strict reader can verify canonicality
by re-encoding and comparing bytes or tokens.

Tools exchange the JSON of upstream Wire v1 and not this text (ADR-069). The
text form below is the notation of these documents. The binary form is a design
on hold. [Chapter 43](43-lyren.md) writes the forms that Lyren needs in JSON.

## 1. Why Wire v1 does not use JSON

ADR-069 has overruled this section. It stays as the reason for the binary form,
in case an artifact needs one.

The following properties are required for Wire v1 and are not provided by
JSON.

1. **A single canonical byte sequence.** JSON permits insignificant
   whitespace, arbitrary object key order, arbitrary escape spellings, and
   duplicate keys that JSON parsers treat inconsistently. Two JSON texts can
   denote the same object. Wire v1 requires one canonical encoding per module
   so that content addresses, cache keys, proof records, and artifact
   digests are stable.
2. **Exact integer and floating-point bits.** JSON numbers are commonly
   parsed as IEEE 754 binary64. Wire v1 contains `i64`, `i128`, `f16`,
   `f32`, and `f64` values, including NaN payloads, infinities, and negative
   zero. A JSON number cannot represent all of those bit patterns exactly.
   Wire v1 integers are fixed-width two's-complement bytes and floats are
   exact IEEE 754 bit patterns.
3. **Exact strings and bytes.** Wire v1 strings are UTF-8 byte sequences with
   an explicit byte length. JSON strings are Unicode text with mandatory
   escaping rules, and a JSON parser cannot preserve arbitrary byte strings.
   Wire v1 needs byte-exact lengths for identifiers, feature names, target
   triples, and constant data.
4. **Closed schema.** Wire v1 is closed. An unknown type constructor, opcode,
   attribute, error code, trap code, target triple, or feature is rejected.
   JSON object extensibility encourages silent acceptance of unknown fields.
   Wire v1 assigns an error code to every unknown construct.
5. **Explicit sections and order.** Wire v1 fixes the order and required
   presence of its sections. JSON has no section concept, no fixed order, and
   no required-member rule that a streaming reader can enforce without
   building the whole object.
6. **Deterministic decoding cost.** Wire v1 lengths, counts, and indices are
   fixed-width and checked before allocation. A JSON parser must scan for
   delimiters and may allocate proportional to nesting before the verifier
   sees the structure. Wire v1 validates bounds and limits before decoding
   each section.
7. **Alignment and layout.** Wire v1 defines section alignment, zero padding,
   and byte order. JSON has no alignment model and no representation for
   padding.
8. **Separation from Wire v0.** Wire v0 is a frozen JSON format with its own
   reader, verifier, P1 through P9 error codes, and Wasm emitter. Keeping
   JSON for v1 would make the two versions indistinguishable by container
   and would weaken the rule that a v0 reader never accepts a v1 module.

The text encoding exists for inspection, review, and examples. The binary
encoding exists for storage, exchange, and hashing. Both are canonical. The
binary encoding is not a compression of the text encoding; it has its own
fixed-width representation and its own section table.

## 2. Canonicality model

A module value is the semantic object: declarations, types, symbols,
functions, blocks, instructions, and attributes. Two encodings denote the same
module when they decode to equal module values.

A **canonical writer** is deterministic. For a fixed module value and a fixed
encoding, it emits exactly one output. The canonical text writer and the
canonical binary writer are defined in sections 8 and 16.

A **reader** decodes an encoding and validates the result. The reader rejects
every encoding that violates the grammar, the binary container rules, or a
verifier rule. The reader accepts the canonical encoding. It also accepts
orderings of set-valued fields and switch cases that are semantically
equivalent to the canonical order, because those orderings do not change the
module value. A reader that requires canonical bytes compares the input with
the bytes produced by the canonical writer and rejects a difference; the
strict reader mode is defined in section 16.

The canonical writer rules cover:

- declaration order for types, sync declarations, globals, imports, and
  functions (the order is semantic because indices refer to it);
- block order inside a function (the first block is the entry and block
  indices refer to the order);
- instruction order inside a block (the order is semantic);
- field and variant order inside a struct or enum (the order is semantic for
  layout, variant indices, and equality);
- sorted order for sets and order-independent lists (module features, target
  features, calling conventions, address spaces, exports, switch cases, and
  effect tokens);
- exact spelling of identifiers, labels, literals, and keywords.

## 3. Lexical conventions

Text is UTF-8 with LF line endings. The writer emits LF and not CRLF. The
reader rejects a carriage return outside a string literal and rejects a byte
order mark. A string literal may contain a carriage return only through the
escape `\r`.

Trivia is a space (0x20), a tab (0x09), an LF (0x0A), or a comment. A comment
starts with `//` and ends at the next LF or at end of input. Trivia may appear
between any two tokens. The grammar in sections 4 through 7 writes tokens
without inter-token trivia; the reader inserts the trivia rule between tokens.

An identifier matches the regular expression

```
[a-z][a-z_0-9]{0,95}
```

and its encoded length is at most 96 bytes. Identifiers are case-sensitive and
are compared by exact UTF-8 byte sequence. Uppercase letters are not valid in
identifiers. The lexical classes `u8`, `u16`, `u32`, and `u64` are unsigned
decimal integers in the ranges 0 through 255, 0 through 65535, 0 through
4294967295, and 0 through 18446744073709551615. A leading zero is allowed only
for the value zero. A leading `+` is not allowed.

A **symbol reference** is `@` followed by an identifier. It names a module
symbol: a function, a global, a type alias, a sync declaration, an import, or a
memory profile. A **qualified operation name** is `@` followed by an identifier
and zero or more `.` identifier segments; it names an effect operation
declaration or an operation item, and each segment obeys the identifier rule.
The qualified form is used only for effect operations; a function, global,
type, sync, import, region, exception, thread-local, or dispatch symbol uses a
single identifier. The operation name is stored as a string in the binary
encoding. In the module header, `module @name` uses the same syntax for
the module name; the module name is not a module symbol. A **field or variant name** is written `@` followed by an
identifier in type syntax and in instruction syntax. The `@` is not part of the
identifier and is not stored in the binary encoding.

A **value reference** is `%` followed by a value label. A **value label** is
either an identifier or a decimal numeral in canonical form. A decimal numeral
is `0` or a nonzero digit followed by digits. A block label is `^` followed by
an identifier. A local value label and a block label are separate namespaces
inside one function. A value label may be numeric, which is why `%0` is valid
in the master ledger example; `0` is a value label and not an identifier.

A **string literal** is a double-quoted UTF-8 sequence. The escapes are `\"`,
`\\`, `\n`, `\r`, `\t`, and `\uXXXX` where `XXXX` is four hexadecimal digits
naming a Unicode scalar value. A surrogate code point is rejected. The
canonical writer emits printable ASCII directly, emits non-ASCII UTF-8
directly, and uses escapes only for `"`, `\`, and the control characters. A
string literal is used for the target triple, feature names, and target
feature names in text. The module name is a symbol reference in text
(`module @name`); the binary encoding stores the module name as a string
literal, validated as an identifier. An identifier is not written as a string
literal in the positions that require an identifier.

An **integer literal** is a decimal or hexadecimal numeral with an optional
leading `-`. The decimal form is a digit sequence. The hexadecimal form is
`0x` followed by one or more hexadecimal digits. The value must fit the
declared integer type. For a type of width `w`, a non-negative literal denotes
a value in `[0, 2^w - 1]`; a negative literal `-m` denotes `2^w - m` and `m`
must satisfy `1 <= m <= 2^(w-1)`. `i1` accepts only the tokens `0` and `1`. A
literal outside the accepted range is rejected with V505. The canonical writer
emits the unsigned decimal value in `[0, 2^w - 1]`, except that `i1` emits `0`
or `1`.

A **floating-point literal** is either an exact hexadecimal bit pattern or a
decimal or exponent literal rounded to nearest-even. The hexadecimal form is
`0x` followed by exactly 4 hexadecimal digits for `f16`, 8 for `f32`, 16 for
`f64`, or 32 for `f128`. The decimal form is a finite decimal or exponent literal; it does not
denote infinity or NaN. Infinities and specific NaN payloads are written in
hexadecimal. NaNs are never canonicalized. The canonical writer emits the
lowercase hexadecimal bit pattern for every floating-point constant.

A **boolean literal** is `true` or `false`. A **null literal** is `null`. A
**trap code** is `T` followed by a decimal numeral in `0..38`. An
**alignment literal** is an unsigned decimal power of two. A **case literal**
in a switch is an integer literal of the switch type. An **event id** is an
unsigned 32-bit integer literal.

## 4. Module text grammar

The grammar below is the complete module text grammar. A nonterminal in
italics is defined in this section, in section 5, in section 6, or by the
instruction template table in section 7. The alternatives are ordered; the
reader uses the first matching alternative. The grammar enforces the canonical
declaration order: features, target descriptor, memory profile, type aliases,
sync declarations, globals, imports, functions, exports, effect declarations,
region declarations, exception declarations, thread-local declarations,
dynamic import declarations, dynamic export declarations, dispatch
declarations, and debug declarations. A declaration outside that order is
rejected with V104. A duplicate features, target, or memory profile declaration
is rejected with V105. A missing features or memory profile declaration is
rejected with V106. A missing target declaration is rejected with V115. A
malformed module header is rejected with V103. A malformed module name is
rejected with V113.

```
module          = "module" symbol-ref "{" module-body "}" ;
module-body     = features-decl target-decl memory-profile-decl
                  { type-alias } { sync-decl } { global-decl }
                  { import-decl } { function-decl } { export-decl }
                  { effect-decl } { region-decl } { exception-decl }
                  { thread-local-decl } { dynamic-import-decl }
                  { dynamic-export-decl } { dispatch-decl } { debug-decl } ;

features-decl   = "features" "{" [ feature-list ] "}" ;
feature-list    = string { "," string } ;

target-decl     = "target" "{" target-field target-field target-field
                  target-field target-field target-field target-field
                  target-field target-field target-field target-field
                  target-field target-field target-field target-field
                  target-field target-field target-field target-field
                  [ wasm-profile-field ] [ component-block ] [ board-block ] "}" ;
target-field    = "triple" string
                | "endian" endian
                | "pointer_width" pointer-width
                | "features" "{" [ feature-list ] "}"
                | "address_spaces" "{" [ address-space-list ] "}"
                | "calling_conventions" "{" [ cc-list ] "}"
                | "stack_alignment" u32
                | "max_alignment" u32
                | "object_format" object-format
                | "reloc_model" reloc-model
                | "code_model" code-model
                | "freestanding" boolean
                | "dynamic_linking" dynamic-linking
                | "dynamic_loader" dynamic-loader
                | "symbol_versioning" symbol-versioning
                | "unwind_model" unwind-model
                | "gc_model" gc-model
                | "debug_model" debug-model
                | "feature_dispatch" feature-dispatch ;
wasm-profile-field = "wasm_profile" wasm-profile ;
wasm-profile    = "core32" | "wasi_preview1" | "component" | "none" ;
component-block = "component" "{" "world" string "world_version" string
                  "world_digest" string "canonical_abi" string "}" ;
board-block     = "board" "{" "flash_base" u32 "flash_size" u32
                  "ram_base" u32 "ram_size" u32 "stack_top" u32
                  "vector_table" u32 "startup" ident "interrupts" u32
                  "output" board-output "}" ;
dynamic-linking = "none" | "imports" | "exports" | "both" ;
dynamic-loader  = "none" | "elf" | "macho" | "pe" | "wasm" | "component" ;
symbol-versioning = "none" | "elf" | "macho" | "pe" | "wasm" | "component" ;
unwind-model    = "itanium" | "seh" | "wasm_eh" | "board" ;
gc-model        = "manual" | "tracing" | "generational" ;
debug-model     = "dwarf" | "codeview" | "wasm_name" ;
feature-dispatch = "none" | "module" | "function" ;
board-output    = "elf" | "raw_flash" | "both" ;
address-space-list = address-space { "," address-space } ;
address-space   = "address_space" u8 ident pointer-width endian ;
cc-list         = cc { "," cc } ;

memory-profile-decl = "memory_profile" symbol-ref "{" memory-field
                      memory-field memory-field memory-field
                      memory-field "}" ;
memory-field    = "model" memory-model
                | "allow_atomics" boolean
                | "allow_mmio" boolean
                | "allow_volatile" boolean
                | "thread_scope" scope ;

type-alias      = "type" symbol-ref "=" type ;

sync-decl       = "sync" symbol-ref "{" "kind" sync-kind "ordering"
                  ordering "scope" scope "}" ;

global-decl     = "global" symbol-ref ":" type "=" const-expr
                  [ "align" u32 ] linkage visibility [ "constant" ] ;

import-decl     = "import" symbol-ref ":" type ;

function-decl   = "fn" symbol-ref [ "<" [ row-binder-list ] ">" ]
                  "(" [ param-list ] ")" "->"
                  "(" [ type-list ] ")" "cc" cc "effects" row
                  [ "requires" "{" [ feature-list ] "}" ]
                  [ "unwind" "^" ident ]
                  "inline" inline-kind
                  [ "resource" "{" { resource-field } "}" ]
                  "{" block { block } "}" ;
param-list      = param { "," param } ;
param           = [ value-label ":" ] type ;
block-param-list = block-param { "," block-param } ;
block-param     = value-label ":" type ;
type-list       = type { "," type } ;
row             = "{" [ item { "," item } [ "|" tail ] ] "}" ;
tail            = ident { "∪" ident } ;
item            = token | "fail" "<" type ">" | "throw" "<" type ">"
                | "state" "<" symbol-ref ">"
                | effect-name [ "<" type { "," type } ">" ] ;
allowance       = "{" [ item { "," item } ] "}" ;
row-binder      = ident [ "<=" allowance ] ;
row-binder-list = row-binder { "," row-binder } ;
resource-field  = "max_alloc_calls" u64
                | "max_alloc_bytes" u64
                | "max_stack_bytes" u64
                | "max_work" u64
                | "max_suspensions" u64
                | "max_ops" u64
                | "max_live_heap" u64 ;

block           = "^" ident "(" [ block-param-list ] ")" ":" instruction*
                  terminator ;
instruction     = [ result-list "=" ] instruction-body ;
result-list     = value-label { "," value-label } ;
value-ref       = "%" value-label ;
edge            = "^" ident "(" [ value-ref { "," value-ref } ] ")" ;
export-decl     = "export" symbol-ref [ "as" symbol-ref ] ;

effect-decl     = "effect" effect-name "{" "kind" effect-kind
                  "token" token { "," token }
                  [ "type_params" "{" [ ident { "," ident } ] "}" ]
                  "params" "{" [ field-list ] "}" "result"
                  ( type | "unit" ) "}" ;
region-decl     = "region" symbol-ref ;
exception-decl  = "exception" symbol-ref ":" type ;
thread-local-decl = "thread_local" symbol-ref ":" type "=" const-expr
                  [ "align" u32 ] linkage visibility ;
dynamic-import-decl = "dynamic_import" symbol-ref ":" type "from" string
                  [ "as" string ] [ "version" string ] ;
dynamic-export-decl = "dynamic_export" symbol-ref [ "as" string ]
                  [ "version" string ] ;
dispatch-decl   = "dispatch" symbol-ref ":" type "{" { dispatch-variant } "}" ;
dispatch-variant = "variant" symbol-ref "priority" u32 ;
debug-decl      = "debug" symbol-ref [ "^" ident ] [ value-ref ] string u32 u32
                  [ string ] ;
effect-name     = symbol-ref { "." ident } ;

const-expr      = "const" type literal
                | "null" type
                | "addr_of" symbol-ref
                | "struct_make" type [ const-expr { "," const-expr } ]
                | "array_make" type [ const-expr { "," const-expr } ]
                | "enum_make" type field-name [ "," const-expr ]
                | "tuple_make" type [ const-expr { "," const-expr } ]
                | "vector_make" type [ const-expr { "," const-expr } ]
                | "mask_make" type [ const-expr { "," const-expr } ]
                | "bitcast" type type const-expr ;

literal         = integer-literal | float-literal | "null" ;
field-name      = "@" ident ;
token           = "read" | "write" | "alloc" | "free" | "external" | "sync"
                | "atomic" | "volatile" | "mmio" | "trace" | "blocking"
                | "async" | "gc" | "region" | "dynamic" | "handler"
                | "trap" | "diverge" | "fail" | "throw" ;
effect-kind     = "state" | "control" ;
```

The target field order is fixed: `triple`, `endian`, `pointer_width`,
`features`, `address_spaces`, `calling_conventions`, `stack_alignment`,
`max_alignment`, `object_format`, `reloc_model`, `code_model`,
`freestanding`, `dynamic_linking`, `dynamic_loader`, `symbol_versioning`,
`unwind_model`, `gc_model`, `debug_model`, `feature_dispatch`, and optionally
`wasm_profile`, `component`, and `board` at the end. A Wasm target
supplies `core32`, `wasi_preview1`, or `component`. A non-Wasm target omits
`wasm_profile` or supplies `none`; the canonical writer omits the field for a
non-Wasm target and never writes `none`. The absence of `wasm_profile` and the
explicit spelling `wasm_profile none` are the same descriptor value for a
non-Wasm target. The memory profile field order is fixed:
`model`, `allow_atomics`, `allow_mmio`, `allow_volatile`, `thread_scope`. A
resource field appears at most once and in the order listed above. The reader
rejects a missing target field with V712 and a missing memory profile field
with V103.

The module features are strings from the closed set in section 17. The target
features are strings from the recognized set of the target triple. The target
address space list is ordered by identifier in canonical text; the reader
accepts any order and checks unique identifiers and the presence of address
space 0. The calling convention list is ordered by calling convention code in
canonical text; the reader accepts any order and checks unique conventions. The
export list is ordered by exported name in canonical text; the reader accepts
any order and checks unique exported names.

A function signature parameter may carry a value label. The label is a
readability aid. The entry block parameter list is the authoritative SSA
definition of the function parameters. The canonical writer emits the entry
block parameter label in the signature. A signature label that differs from
the entry block label is accepted and is not an SSA definition.

A block label is an identifier. The entry block is the first block of the
function. The entry block has no predecessors. Every block ends with exactly
one terminator. A block with no terminator is rejected with V403; a block with
more than one terminator is rejected with V404; a duplicate block label is
rejected with V405.

## 5. Type text grammar

```
type            = "i1" | "bool" | "i8" | "i16" | "i32" | "i64" | "i128"
                | "f16" | "f32" | "f64" | "f128"
                | "int" "<" u16 ">" | "uint" "<" u16 ">"
                | "fin" "<" u64 ">"
                | "range" "<" type "," integer-literal "," integer-literal ">"
                | "ptr" "<" u8 ">"
                | "vector" "<" type "," u16 ">" | "mask" "<" u16 ">"
                | "state" | "cert" | "region" "<" symbol-ref ">"
                | "unit" | "never"
                | "future" "<" row "," type ">" | "task" "<" row "," type ">"
                | "thread" "<" row "," type ">"
                | "cont" "<" type "," type ">"
                | "handler" "<" row ">" | "handler_scope"
                | "gc" "<" u8 ">" | "channel" "<" type ">"
                | "waker" | "module_handle" | "exception"
                | "poll" "<" type ">" | "channel_result" "<" type ">"
                | "slice" "<" type ">" | "mut" "slice" "<" type ">"
                | "span" | "mut" "span" | "owned_span" | "vec" "<" type ">"
                | "tuple" "<" [ type-list ] ">"
                | "fn" "<" [ row-binder-list "," ] "cc" cc "," "effects" row ","
                  "(" [ type-list ] ")" "->" "(" [ type-list ] ")" ">"
                | "struct" "{" [ field-list ] "}"
                | "enum" [ "niche" ] "{" variant-list "}"
                | "array" u32 type
                | symbol-ref ;
field-list      = field { "," field } ;
field           = field-name ":" type ;
variant-list    = variant { "," variant } ;
variant         = field-name ":" type ;
```

`bool` is an alias for `i1`. The canonical writer emits `i1` and never emits
`bool`. A type alias reference is a symbol reference to a `type` declaration.
The type alias is expanded before equality, layout, and field checks. A type
alias may refer to a later type alias in the same module. An alias cycle is
rejected with V219; an alias that refers to an unknown type is rejected with
V218; a duplicate alias name is rejected with V204. A struct field name and an
enum variant name are unique inside their aggregate; a duplicate field name is
rejected with V214 and a duplicate variant name with V215. A struct may have
zero fields. An enum must have at least one variant; an enum with zero variants
is rejected with V304. An array length is an unsigned 32-bit integer; a
negative, non-integer, or out-of-range length is rejected with V302. A tuple
type lists zero or more element types. An `int` or `uint` width is in `1`
through `65535`; a `fin` bound is in `1` through `2^64 - 1`; a vector or mask
lane count is in `1` through `65535` and the total vector bit width is at most
`65536`. A malformed constructor is rejected with V301, V505, or V508. A
function type's row binders are a comma-separated list of `row-binder`; a
free row variable that is not bound by the function type or an enclosing
function declaration is rejected with V630. A `handler` row must be closed and
must not contain a tail variable; a tail variable is rejected with V633.

## 6. Constant expression grammar

A global initializer is a constant expression. The closed constant expression
set is `const`, `null`, `addr_of`, `struct_make`, `array_make`, `enum_make`,
`tuple_make`, `vector_make`, `mask_make`, and `bitcast` of constant
expressions. No other instruction is a constant expression. A constant
expression contains no `state`, no `cert`, no `exception`, no linear handle,
and no `never`. A `const` literal is an integer, a float, or `null`. A pointer
constant is `null`; a non-null pointer constant is rejected with V505. A
`gc<AS>` constant is `null`; a non-null GC constant is rejected with V505. The
declared type of a constant expression must be a `const_type` of
[`03-types.md`](03-types.md) section 1; a constant expression of a view,
collection, channel, waker, module handle, exception, linear, or other
non-`const_type` is rejected with V518.

A `struct_make` constant expression lists one constant expression per field in
declaration order. An `array_make` constant expression lists one constant
expression per element in index order. An `enum_make` constant expression names
the variant; it lists a payload constant expression exactly when the variant
payload is not `unit`. A `bitcast` constant expression has a source type and a
destination type and one constant expression. A `tuple_make` constant
expression lists one constant expression per element in order. A `vector_make`
constant expression lists one constant expression per lane in index order; a
`mask_make` constant expression lists one `i1` constant expression per lane.
The result type of a constant expression must equal the declared global type; a
mismatch is rejected with V518. A malformed constant expression is rejected
with V518.
