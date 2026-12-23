# Wire v1 text and binary format

Status: normative Wire v1 encoding specification. This file is part of
`02-ir-v1`. The authoritative names, types, instructions, effects, trap codes,
targets, limits, and verifier error codes are in
[MASTER-LEDGER.md](../MASTER-LEDGER.md). The type system is in
[type-system.md](type-system.md); CFG and SSA rules are in
[cfg-and-ssa.md](cfg-and-ssa.md). The instruction semantics are in the
instruction reference files of this directory and in
`03-memory-and-effects`.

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

JSON is not a Wire v1 encoding. JSON remains only the Wire v0 encoding and is
defined in `01-wire-v0/normative-v0.md`. A v0 reader must reject a v1 module;
a v1 reader may expose a separate v0 compatibility mode, and that mode must
not upgrade v0 semantics to v1 semantics.

## 1. Why Wire v1 does not use JSON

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
[type-system.md](type-system.md) section 1; a constant expression of a view,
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

## 7. Instruction and terminator text grammar

An instruction body is one of the templates in Table 1. The table is the
complete grammar for `instruction-body` and for `terminator`. The left column
is the opcode, the second column is the mnemonic, the third column is the text
template, the fourth column is the binary operand sequence, and the fifth
column is the result type shape. The result list is written before the
instruction body when the result shape is not `none`; it contains one value
label per result. A terminator has no result list.

Rows 0 through 92 and 102 through 226 are non-terminator instructions. Rows 93
through 101 and 227 through 229 are terminators. A block contains zero or more
non-terminator rows and exactly one terminator row. A terminator row in the
instruction list is rejected with V404. A block with no terminator row is
rejected with V403.

Notation for Table 1:

- `T`, `T_src`, `T_dst` are type operands.
- `%x`, `%a`, `%b` are value operands.
- `@x` is a symbol reference or a field or variant name, according to the
  template.
- `pred` is a comparison predicate, `cc` is a calling convention, `kind` is an
  allocation kind, `ordering` is a memory ordering, `overlap` is a boolean,
  `T<code>` is a trap code, `event-id` is an unsigned 32-bit integer literal,
  and `C` is a case literal.
- `[x]` is optional and `x*` is zero or more repetitions.
- Binary tags: `T` type, `V` value, `I` integer literal, `F` float literal,
  `N` null literal, `S` string, `Y` symbol reference, `P` predicate, `O`
  ordering, `K` allocation kind, `B` boolean, `A` alignment, `E` edge, `Q` trap
  code, `R` atomic read-modify-write operation, `M` memory attributes, `C`
  switch case, `X` conversion kind, `D` reduction operation, `J` lane index,
  and `G` fast-math bitset. The tag encodings are in section 13.

Table 1. Complete opcode and text template table.

| Opcode | Mnemonic | Text template | Binary operands | Results |
| ---: | --- | --- | --- | --- |
| 0 | `const` | `const T literal` | `T L` | `T` |
| 1 | `addr_of` | `addr_of @symbol` | `Y` | `ptr<3>` or `fn<...>` |
| 2 | `select` | `select T %cond, %a, %b` | `T V V V` | `T` |
| 3 | `bitcast` | `bitcast T_src T_dst %v` | `T T V` | `T_dst` |
| 4 | `add` | `add T %a, %b` | `T V V` | `T` |
| 5 | `sub` | `sub T %a, %b` | `T V V` | `T` |
| 6 | `mul` | `mul T %a, %b` | `T V V` | `T` |
| 7 | `udiv` | `udiv T %a, %b` | `T V V` | `T` |
| 8 | `sdiv` | `sdiv T %a, %b` | `T V V` | `T` |
| 9 | `urem` | `urem T %a, %b` | `T V V` | `T` |
| 10 | `srem` | `srem T %a, %b` | `T V V` | `T` |
| 11 | `shl` | `shl T %a, %b` | `T V V` | `T` |
| 12 | `lshr` | `lshr T %a, %b` | `T V V` | `T` |
| 13 | `ashr` | `ashr T %a, %b` | `T V V` | `T` |
| 14 | `rotl` | `rotl T %a, %b` | `T V V` | `T` |
| 15 | `rotr` | `rotr T %a, %b` | `T V V` | `T` |
| 16 | `and` | `and T %a, %b` | `T V V` | `T` |
| 17 | `or` | `or T %a, %b` | `T V V` | `T` |
| 18 | `xor` | `xor T %a, %b` | `T V V` | `T` |
| 19 | `not` | `not T %a` | `T V` | `T` |
| 20 | `ctlz` | `ctlz T %a` | `T V` | `T` |
| 21 | `cttz` | `cttz T %a` | `T V` | `T` |
| 22 | `ctpop` | `ctpop T %a` | `T V` | `T` |
| 23 | `bitreverse` | `bitreverse T %a` | `T V` | `T` |
| 24 | `bswap` | `bswap T %a` | `T V` | `T` |
| 25 | `umin` | `umin T %a, %b` | `T V V` | `T` |
| 26 | `umax` | `umax T %a, %b` | `T V V` | `T` |
| 27 | `smin` | `smin T %a, %b` | `T V V` | `T` |
| 28 | `smax` | `smax T %a, %b` | `T V V` | `T` |
| 29 | `uadd_with_overflow` | `uadd_with_overflow T %a, %b` | `T V V` | `(T, i1)` |
| 30 | `sadd_with_overflow` | `sadd_with_overflow T %a, %b` | `T V V` | `(T, i1)` |
| 31 | `usub_with_overflow` | `usub_with_overflow T %a, %b` | `T V V` | `(T, i1)` |
| 32 | `ssub_with_overflow` | `ssub_with_overflow T %a, %b` | `T V V` | `(T, i1)` |
| 33 | `umul_with_overflow` | `umul_with_overflow T %a, %b` | `T V V` | `(T, i1)` |
| 34 | `smul_with_overflow` | `smul_with_overflow T %a, %b` | `T V V` | `(T, i1)` |
| 35 | `icmp` | `icmp pred T %a, %b` | `P T V V` | `i1` |
| 36 | `fadd` | `fadd T %a, %b` | `T V V` | `T` |
| 37 | `fsub` | `fsub T %a, %b` | `T V V` | `T` |
| 38 | `fmul` | `fmul T %a, %b` | `T V V` | `T` |
| 39 | `fdiv` | `fdiv T %a, %b` | `T V V` | `T` |
| 40 | `frem` | `frem T %a, %b` | `T V V` | `T` |
| 41 | `fneg` | `fneg T %a` | `T V` | `T` |
| 42 | `fabs` | `fabs T %a` | `T V` | `T` |
| 43 | `copysign` | `copysign T %a, %b` | `T V V` | `T` |
| 44 | `fma` | `fma T %a, %b, %c` | `T V V V` | `T` |
| 45 | `fsqrt` | `fsqrt T %a` | `T V` | `T` |
| 46 | `fceil` | `fceil T %a` | `T V` | `T` |
| 47 | `ffloor` | `ffloor T %a` | `T V` | `T` |
| 48 | `ftrunc` | `ftrunc T %a` | `T V` | `T` |
| 49 | `froundeven` | `froundeven T %a` | `T V` | `T` |
| 50 | `fcmp` | `fcmp pred T %a, %b` | `P T V V` | `i1` |
| 51 | `fptrunc` | `fptrunc T_src T_dst %v` | `T T V` | `T_dst` |
| 52 | `fpext` | `fpext T_src T_dst %v` | `T T V` | `T_dst` |
| 53 | `fptoui` | `fptoui T_src T_dst %v` | `T T V` | `T_dst` |
| 54 | `fptosi` | `fptosi T_src T_dst %v` | `T T V` | `T_dst` |
| 55 | `uitofp` | `uitofp T_src T_dst %v` | `T T V` | `T_dst` |
| 56 | `sitofp` | `sitofp T_src T_dst %v` | `T T V` | `T_dst` |
| 57 | `trunc` | `trunc T_src T_dst %v` | `T T V` | `T_dst` |
| 58 | `zext` | `zext T_src T_dst %v` | `T T V` | `T_dst` |
| 59 | `sext` | `sext T_src T_dst %v` | `T T V` | `T_dst` |
| 60 | `ptrtoint` | `ptrtoint ptr<AS> T %p` | `T T V` | `T` |
| 61 | `inttoptr` | `inttoptr T ptr<AS> %i` | `T T V` | `ptr<AS>` |
| 62 | `addrspacecast` | `addrspacecast ptr<AS1> ptr<AS2> %p` | `T T V` | `ptr<AS2>` |
| 63 | `ptr_add` | `ptr_add ptr<AS> %p, %off` | `T V V` | `ptr<AS>` |
| 64 | `ptr_sub` | `ptr_sub ptr<AS> %p, %off` | `T V V` | `ptr<AS>` |
| 65 | `ptr_diff` | `ptr_diff ptr<AS> %a, %b` | `T V V` | `i64` |
| 66 | `struct_make` | `struct_make T %v1, %v2` | `T V*` | `T` |
| 67 | `struct_extract` | `struct_extract T %v, @field` | `T V S` | field type |
| 68 | `struct_insert` | `struct_insert T %v, @field, %new` | `T V S V` | `T` |
| 69 | `array_make` | `array_make array N E %e0, %e1` | `T V*` | `array N E` |
| 70 | `array_extract` | `array_extract array N E %v, <index>` | `T V I` | `E` |
| 71 | `array_insert` | `array_insert array N E %v, <index>, %elem` | `T V I V` | `array N E` |
| 72 | `enum_make` | `enum_make T @variant[, %payload]` | `T S [V]` | `T` |
| 73 | `enum_tag` | `enum_tag T %v` | `T V` | `i32` |
| 74 | `enum_payload` | `enum_payload T %v, @variant` | `T V S` | variant payload type |
| 75 | `alloc` | `alloc ptr<AS>, <size>, align <align>, kind <kind>, state %s0` | `T V A K V` | `(ptr<AS>, state)` |
| 76 | `free` | `free %p, state %s0` | `V V` | `state` |
| 77 | `load` | `load T, %p, align <align>, state %s0[, volatile][, mmio]` | `T V A V M` | `(T, state)` |
| 78 | `store` | `store T, %v, %p, align <align>, state %s0[, volatile][, mmio]` | `T V V A V M` | `state` |
| 79 | `copy` | `copy %dst, %src, <length>, align <align>, overlap <overlap>, state %s0` | `V V V A B V` | `state` |
| 80 | `fill` | `fill %dst, <byte>, <length>, align <align>, state %s0` | `V V V A V` | `state` |
| 81 | `atomic_load` | `atomic_load T, %p, <ordering>, align <align>, state %s0` | `T V O A V` | `(T, state)` |
| 82 | `atomic_store` | `atomic_store T, %v, %p, <ordering>, align <align>, state %s0` | `T V V O A V` | `state` |
| 83 | `atomic_rmw` | `atomic_rmw <operation>, T, %v, %p, <ordering>, align <align>, state %s0` | `R T V V O A V` | `(T, state)` |
| 84 | `cmpxchg` | `cmpxchg T, %expected, %replacement, %p, <success>, <failure>, align <align>, state %s0` | `T V V V O O A V` | `(T, i1, state)` |
| 85 | `fence` | `fence <ordering>, state %s0` | `O V` | `state` |
| 86 | `trace` | `trace <event-id>, state %s0` | `I V` | `state` |
| 87 | `cert_disjoint` | `cert_disjoint %a, %len_a, %b, %len_b` | `V V V V` | `cert` |
| 88 | `state_split` | `state_split %s, %c` | `V V` | `(state, state)` |
| 89 | `state_split_sync` | `state_split_sync %s, @protocol` | `V Y` | `(state, state)` |
| 90 | `state_merge` | `state_merge %sa, %sb` | `V V` | `state` |
| 91 | `call` | `call @callee(%a1, %a2)` | `Y V*` | callee results |
| 92 | `call_indirect` | `call_indirect %fn(%a1, %a2)` | `V V*` | function type results |
| 93 | `br` | `br %cond, ^then(args), ^else(args)` | `V E E` | `none` |
| 94 | `jmp` | `jmp ^target(args)` | `E` | `none` |
| 95 | `switch` | `switch iN %v, default ^d(args), case C1 ^a1(args)` | `T V E C*` | `none` |
| 96 | `return` | `return a1, a2` | `V*` | `none` |
| 97 | `trap` | `trap T<code>[, state %s]` | `Q [V]` | `none` |
| 98 | `unreachable` | `unreachable[, state %s]` | `[V]` | `none` |
| 99 | `diverge` | `diverge[, state %s]` | `[V]` | `none` |
| 100 | `tailcall` | `tailcall @callee(a1, a2)` | `Y V*` | `none` |
| 101 | `tailcall_indirect` | `tailcall_indirect %fn(a1, a2)` | `V V*` | `none` |
| 102 | `thread_spawn` | `thread_spawn %entry(%arg, ...), state %s0` | `V V* V` | `(thread<R, T>, state)` |
| 103 | `thread_join` | `thread_join %h, state %s0` | `V V` | `(T, state)` |
| 104 | `thread_await` | `thread_await %h, state %s0` | `V V` | `(T, state)` |
| 105 | `thread_race` | `thread_race %ha, %hb, state %s0` | `V V V` | `(T, state)` |
| 106 | `thread_detach` | `thread_detach %h, state %s0` | `V V` | `state` |
| 107 | `thread_yield` | `thread_yield, state %s0` | `V` | `state` |
| 108 | `blocking_point` | `blocking_point, state %s0` | `V` | `state` |
| 109 | `channel_new` | `channel_new <capacity>, state %s0` | `I V` | `(channel<T>, state)` |
| 110 | `channel_send` | `channel_send %c, %v, state %s0` | `V V V` | `state` |
| 111 | `channel_try_send` | `channel_try_send %c, %v, state %s0` | `V V V` | `(i1, state)` |
| 112 | `channel_recv` | `channel_recv %c, state %s0` | `V V` | `(channel_result<T>, state)` |
| 113 | `channel_try_recv` | `channel_try_recv %c, state %s0` | `V V` | `(channel_result<T>, state)` |
| 114 | `channel_close` | `channel_close %c, state %s0` | `V V` | `state` |
| 115 | `future_new` | `future_new @body(%arg, ...), state %s0` | `Y V* V` | `(future<R, T>, state)` |
| 116 | `future_poll` | `future_poll %f, %w, state %s0` | `V V V` | `(poll<T>, future<R, T>, state)` |
| 117 | `future_take` | `future_take %f, state %s0` | `V V` | `(T, state)` |
| 118 | `future_waker` | `future_waker %f, state %s0` | `V V` | `(waker, state)` |
| 119 | `wake` | `wake %w, state %s0` | `V V` | `state` |
| 120 | `future_cancel` | `future_cancel %f, state %s0` | `V V` | `(i1, state)` |
| 121 | `future_drop` | `future_drop %f, state %s0` | `V V` | `state` |
| 122 | `future_submit` | `future_submit %f, state %s0` | `V V` | `(task<R, T>, state)` |
| 123 | `task_await` | `task_await %t, state %s0` | `V V` | `(T, state)` |
| 124 | `task_cancel` | `task_cancel %t, state %s0` | `V V` | `(i1, state)` |
| 125 | `task_drop` | `task_drop %t, state %s0` | `V V` | `state` |
| 126 | `suspend` | `suspend, state %s0` | `V` | `state` |
| 127 | `cancel_checkpoint` | `cancel_checkpoint, state %s0` | `V` | `state` |
| 128 | `handler_new` | `handler_new @impl` | `Y` | `handler<H>` |
| 129 | `handler_install` | `handler_install %h, state %s0` | `V V` | `(handler_scope, state)` |
| 130 | `handler_remove` | `handler_remove %scope, state %s0` | `V V` | `state` |
| 131 | `perform` | `perform @op(%arg, ...), state %s0` | `Y V* V` | `(T, state)` |
| 132 | `resume` | `resume %cont, %value, state %s0` | `V V V` | `(B, state)` |
| 133 | `abort` | `abort %cont, %value, state %s0` | `V V V` | `(B, state)` |
| 134 | `try` | `try @callee(%arg, ...) catch @handler` | `Y V* Y` | callee and handler results |
| 135 | `try_exc` | `try_exc @callee(%arg, ...) catch @handler` | `Y V* Y` | callee and handler results |
| 136 | `exception_tag` | `exception_tag %e` | `V` | `i32` |
| 137 | `exception_payload` | `exception_payload T, %e` | `T V` | `T` |
| 138 | `landingpad` | `landingpad[, state %s0]` | `[V]` | `(exception, state)` or `exception` |
| 139 | `dynamic_load` | `dynamic_load "library", state %s0` | `S V` | `(module_handle, state)` |
| 140 | `dynamic_resolve` | `dynamic_resolve %m, "symbol", state %s0` | `V S V` | `(ptr<0>, state)` |
| 141 | `dynamic_unload` | `dynamic_unload %m, state %s0` | `V V` | `state` |
| 142 | `feature_test` | `feature_test "feature"` | `S` | `i1` |
| 143 | `alloc_try` | `alloc_try ptr<AS>, <size>, align <align>, kind <kind>, state %s0` | `T V A K V` | `(ptr<AS>, i1, state)` |
| 144 | `gc_alloc` | `gc_alloc gc<AS>, <size>, align <align>, state %s0` | `T V A V` | `(gc<AS>, state)` |
| 145 | `gc_root` | `gc_root %slot, state %s0` | `V V` | `state` |
| 146 | `gc_unroot` | `gc_unroot %slot, state %s0` | `V V` | `state` |
| 147 | `gc_barrier` | `gc_barrier %object, %new, state %s0` | `V V V` | `state` |
| 148 | `gc_collect` | `gc_collect, state %s0` | `V` | `state` |
| 149 | `gc_safepoint` | `gc_safepoint, state %s0` | `V` | `state` |
| 150 | `region_create` | `region_create @r, %ptr, %len, state %s0` | `Y V V V` | `(region<@r>, state)` |
| 151 | `region_split` | `region_split %r, %cert` | `V V` | `(region<@r>, region<@r>)` |
| 152 | `region_merge` | `region_merge %ra, %rb` | `V V` | `region<@r>` |
| 153 | `region_join` | `region_join %r, state %s0` | `V V` | `state` |
| 154 | `tls_get` | `tls_get @name, state %s0` | `Y V` | `(ptr<6>, state)` |
| 155 | `tls_set` | `tls_set @name, %value, state %s0` | `Y V V` | `state` |
| 156 | `v_splat` | `v_splat T_vec %x` | `T V` | `T_vec` |
| 157 | `v_load` | `v_load T_vec, %p, state %s0` | `T V V` | `(T_vec, state)` |
| 158 | `v_store` | `v_store T_vec, %v, %p, state %s0` | `T V V V` | `state` |
| 159 | `v_load_unaligned` | `v_load_unaligned T_vec, %p, state %s0` | `T V V` | `(T_vec, state)` |
| 160 | `v_store_unaligned` | `v_store_unaligned T_vec, %v, %p, state %s0` | `T V V V` | `state` |
| 161 | `v_load_masked` | `v_load_masked T_vec, %mask, %p, state %s0` | `T V V V` | `(T_vec, state)` |
| 162 | `v_store_tail` | `v_store_tail T_vec, %v, %p, %count, state %s0` | `T V V V V` | `state` |
| 163 | `v_mask_from_count` | `v_mask_from_count N, %count` | `I V` | `mask<N>` |
| 164 | `v_eq` | `v_eq T_vec %a, %b` | `T V V` | `mask<N>` |
| 165 | `v_ne` | `v_ne T_vec %a, %b` | `T V V` | `mask<N>` |
| 166 | `v_lt` | `v_lt T_vec %a, %b` | `T V V` | `mask<N>` |
| 167 | `v_le` | `v_le T_vec %a, %b` | `T V V` | `mask<N>` |
| 168 | `v_gt` | `v_gt T_vec %a, %b` | `T V V` | `mask<N>` |
| 169 | `v_ge` | `v_ge T_vec %a, %b` | `T V V` | `mask<N>` |
| 170 | `v_ult` | `v_ult T_vec %a, %b` | `T V V` | `mask<N>` |
| 171 | `v_ule` | `v_ule T_vec %a, %b` | `T V V` | `mask<N>` |
| 172 | `v_ugt` | `v_ugt T_vec %a, %b` | `T V V` | `mask<N>` |
| 173 | `v_uge` | `v_uge T_vec %a, %b` | `T V V` | `mask<N>` |
| 174 | `v_select` | `v_select T_vec %mask, %a, %b` | `T V V V` | `T_vec` |
| 175 | `v_count_true` | `v_count_true mask<N> %m` | `T V` | `i64` |
| 176 | `v_any` | `v_any mask<N> %m` | `T V` | `i1` |
| 177 | `v_all` | `v_all mask<N> %m` | `T V` | `i1` |
| 178 | `v_add` | `v_add T_vec %a, %b` | `T V V` | `T_vec` |
| 179 | `v_sub` | `v_sub T_vec %a, %b` | `T V V` | `T_vec` |
| 180 | `v_mul` | `v_mul T_vec %a, %b` | `T V V` | `T_vec` |
| 181 | `v_and` | `v_and T_vec %a, %b` | `T V V` | `T_vec` |
| 182 | `v_or` | `v_or T_vec %a, %b` | `T V V` | `T_vec` |
| 183 | `v_xor` | `v_xor T_vec %a, %b` | `T V V` | `T_vec` |
| 184 | `v_shuffle` | `v_shuffle T_vec %a, %b, <i0>, ...` | `T V V J*` | `T_vec` |
| 185 | `v_reduce` | `v_reduce <op> T_lane %v` | `D T V` | `T_lane` |
| 186 | `v_cast` | `v_cast <kind> T_src T_dst %v` | `X T T V` | `vector<T_dst, N>` |
| 187 | `v_lane_extract` | `v_lane_extract T_vec %v, <index>` | `T V J` | `T_lane` |
| 188 | `v_lane_insert` | `v_lane_insert T_vec %v, <index>, %x` | `T V J V` | `T_vec` |
| 189 | `mask_and` | `mask_and mask<N> %a, %b` | `T V V` | `mask<N>` |
| 190 | `mask_or` | `mask_or mask<N> %a, %b` | `T V V` | `mask<N>` |
| 191 | `mask_xor` | `mask_xor mask<N> %a, %b` | `T V V` | `mask<N>` |
| 192 | `mask_not` | `mask_not mask<N> %a` | `T V` | `mask<N>` |
| 193 | `range_from_int` | `range_from_int T_range, %v` | `T V` | `T_range` |
| 194 | `range_to_int` | `range_to_int T_range, %v` | `T V` | base type |
| 195 | `slice_make` | `slice_make T_slice, %ptr, %len` | `T V V` | `T_slice` |
| 196 | `slice_len` | `slice_len T_slice %s` | `T V` | `i64` |
| 197 | `slice_addr` | `slice_addr T_slice %s` | `T V` | `ptr<0>` |
| 198 | `slice_sub` | `slice_sub T_slice %s, %start, %len` | `T V V V` | `T_slice` |
| 199 | `slice_load` | `slice_load T, %s, %index, state %s0` | `T V V V` | `(T, state)` |
| 200 | `slice_store` | `slice_store T, %s, %index, %v, state %s0` | `T V V V V` | `state` |
| 201 | `span_make` | `span_make T_span, %ptr, %len` | `T V V` | `T_span` |
| 202 | `span_len` | `span_len T_span %s` | `T V` | `i64` |
| 203 | `span_addr` | `span_addr T_span %s` | `T V` | `ptr<0>` |
| 204 | `span_sub` | `span_sub T_span %s, %start, %len` | `T V V V` | `T_span` |
| 205 | `span_load` | `span_load T, %s, %index, state %s0` | `T V V V` | `(T, state)` |
| 206 | `span_store` | `span_store T, %s, %index, %v, state %s0` | `T V V V V` | `state` |
| 207 | `vec_new` | `vec_new vec<T>, <capacity>, state %s0` | `T I V` | `(vec<T>, state)` |
| 208 | `vec_release` | `vec_release vec<T>, %v, state %s0` | `T V V` | `state` |
| 209 | `vec_len` | `vec_len vec<T> %v` | `T V` | `i64` |
| 210 | `vec_capacity` | `vec_capacity vec<T> %v` | `T V` | `i64` |
| 211 | `vec_data` | `vec_data vec<T> %v` | `T V` | `ptr<2>` |
| 212 | `vec_reserve` | `vec_reserve vec<T>, %v, %new_capacity, state %s0` | `T V V V` | `(vec<T>, state)` |
| 213 | `vec_push` | `vec_push vec<T>, %v, %elem, state %s0` | `T V V V` | `(vec<T>, state)` |
| 214 | `vec_pop` | `vec_pop vec<T>, %v, state %s0` | `T V V` | `(T, state)` |
| 215 | `vec_clear` | `vec_clear vec<T>, %v, state %s0` | `T V V` | `state` |
| 216 | `vec_truncate` | `vec_truncate vec<T>, %v, %new_len, state %s0` | `T V V V` | `state` |
| 217 | `vec_slice` | `vec_slice vec<T> %v, %start, %len` | `T V V V` | `slice<T>` |
| 218 | `vec_slice_mut` | `vec_slice_mut vec<T> %v, %start, %len` | `T V V V` | `mut slice<T>` |
| 219 | `owned_span_release` | `owned_span_release %s, state %s0` | `V V` | `state` |
| 220 | `owned_span_len` | `owned_span_len %s` | `V` | `i64` |
| 221 | `owned_span_addr` | `owned_span_addr %s` | `V` | `ptr<0>` |
| 222 | `owned_span_slice` | `owned_span_slice %s` | `V` | `mut span` |
| 223 | `tuple_make` | `tuple_make T %v1, %v2` | `T V*` | `T` |
| 224 | `tuple_extract` | `tuple_extract T %v, <index>` | `T V I` | element type |
| 225 | `tuple_insert` | `tuple_insert T %v, <index>, %new` | `T V I V` | `T` |
| 226 | `view_read` | `view_read T_dst %v` | `T V` | `T_dst` |
| 227 | `fail` | `fail T, %value[, state %s]` | `T V [V]` | `none` |
| 228 | `throw` | `throw @exception, %value[, state %s]` | `Y V [V]` | `none` |
| 229 | `resume_unwind` | `resume_unwind %e[, state %s]` | `V [V]` | `none` |

`L` in the `const` row is one of `I`, `F`, or `N`, according to the literal.
The `const` text template accepts `const T integer-literal`, `const T
float-literal`, or `const T null`. The `addr_of` text template has an accepted
non-canonical form `addr_of T @symbol`; the explicit type must equal the type
derived from the symbol, and the canonical writer emits `addr_of @symbol`. The
optional `volatile` and `mmio` attributes of `load` and `store` are encoded in
the binary `M` operand; the canonical text writer emits `volatile` then `mmio`
when the corresponding bits are set, and emits neither when the bits are clear.
The optional `state` operand of `trap`, `unreachable`, `diverge`, `fail`,
`throw`, `resume_unwind`, and `landingpad` is present exactly when the
containing function has a state token. The optional payload of `enum_make` is
present exactly when the variant payload is not `unit`.

The floating-point arithmetic, comparison, and conversion opcodes 36 through
59 and the floating-point vector opcodes 164 through 186 accept an optional
trailing `fast { flags }` attribute. The attribute is encoded as the optional
`G` operand after the listed operands; the canonical text writer emits it
exactly when the bitset is nonzero and emits the flags in the order `nnan`,
`ninf`, `nsz`, `arcp`, `contract`, `reassoc`, `afn`. The attribute requires
`coda.v1.fastmath` and is rejected on an integer or non-floating-point
instruction with V504. The `v_cast` conversion kind is one of `trunc`, `zext`,
`sext`, `fptrunc`, `fpext`, `fptoui`, `fptosi`, `uitofp`, `sitofp`, `bitcast`;
the `v_reduce` operation is one of `add`, `mul`, `and`, `or`, `xor`, `min`,
`max`. The `feature_test`, `dynamic_load`, and `dynamic_resolve` string
operands are feature names, library names, and symbol names; they are written
as string literals because target feature names can contain `.` and `-`. The
`requires` attribute uses string literals for the same reason.

A switch template lists the default edge first and then zero or more case
pairs. Each case pair is a case literal and an edge. The canonical writer emits
cases in ascending unsigned value order of the case literal. The reader accepts
any case order and checks that case literals are unique. A `br` template lists
the true edge first and the false edge second.

The text reader parses an instruction according to the opcode row. An unknown
mnemonic is rejected with V500. A wrong number of type or value operands is
rejected with V501. A wrong operand type is rejected with V502. An invalid
result type is rejected with V503. An invalid attribute is rejected with V504.
An invalid literal is rejected with V505. An invalid conversion pair is
rejected with V506. An invalid comparison predicate is rejected with V507. An
invalid arithmetic width is rejected with V508. An invalid shift amount type is
rejected with V509. An invalid select type is rejected with V510. An invalid
call target is rejected with V511. An invalid call arity is rejected with V512.
An invalid call signature is rejected with V513. An invalid tailcall is
rejected with V514. An invalid indirect call is rejected with V515. An invalid
aggregate field, variant, or index is rejected with V516 or V517. An invalid
global initializer is rejected with V518. An invalid function reference is
rejected with V519. The full verifier rule index is in
[MASTER-LEDGER.md](../MASTER-LEDGER.md) and in
`04-verification/static-verifier.md`.

## 8. Canonical text writer

The canonical text writer emits the token sequence defined by sections 4
through 7 with the following deterministic choices.

1. It emits UTF-8, LF line endings, no byte order mark, no comments, and no
   trailing whitespace.
2. It emits the top-level declarations in the order features, target, memory
   profile, type aliases, sync declarations, globals, imports, functions,
   exports, effect declarations, region declarations, exception declarations,
   thread-local declarations, dynamic import declarations, dynamic export
   declarations, dispatch declarations, and debug declarations.
3. It emits module features in ascending ASCII order. It emits target features
   in ascending ASCII order. It emits calling conventions in ascending code
   order. It emits address spaces in ascending identifier order. It emits
   exports in ascending exported-name order.
   It emits `wasm_profile` only for a Wasm target with a profile. It omits
   `wasm_profile` for a non-Wasm target and never writes `none`.
4. It emits type aliases, sync declarations, globals, imports, and functions in
   their table order. It emits blocks in their table order and instructions in
   their instruction order. It emits effect, region, exception, thread-local,
   dynamic import, dynamic export, dispatch, and debug declarations in their
   table order.
5. It emits struct fields and enum variants in declaration order. It emits
   `array N T` with the decimal array length, `tuple<...>` with the element
   types in order, and `vector<T, N>`/`mask<N>` with the decimal lane count.
6. It emits `i1` for the boolean type and never emits `bool`.
7. It emits integer literals as unsigned decimal values in `[0, 2^w - 1]`,
   except that an `i1` literal is `0` or `1`. It emits hexadecimal integer
   input in decimal. It emits negative decimal input as its two's-complement
   unsigned decimal value.
8. It emits floating-point literals as lowercase hexadecimal bit patterns with
   exactly 4 digits for `f16`, 8 digits for `f32`, 16 digits for `f64`, or 32
   digits for `f128`.
9. It emits a row's built-in tokens in the table order `read`, `write`, `alloc`,
   `free`, `external`, `sync`, `atomic`, `volatile`, `mmio`, `trace`,
   `blocking`, `async`, `gc`, `region`, `dynamic`, `handler`, `trap`,
   `diverge`, `fail`, `throw`, followed by its operation items in ascending
   order of their canonical text spelling and then its tail variables in
   ascending order. It emits the empty row as `{ }`.
10. It emits switch cases in ascending unsigned value order of the case
    literal.
11. It emits the optional `volatile` and `mmio` attributes of `load` and
    `store` as `volatile` then `mmio`, and emits neither when the bits are
    clear.
12. It emits the optional `state` operand of `trap`, `unreachable`, `diverge`,
    `fail`, `throw`, `resume_unwind`, and `landingpad` exactly when the
    containing function has a state token.
13. It emits the optional payload of `enum_make` exactly when the variant
    payload is not `unit`.
14. It emits the `resource` block exactly when at least one resource field is
    present. It emits resource fields in the order `max_alloc_calls`,
    `max_alloc_bytes`, `max_stack_bytes`, `max_work`, `max_suspensions`,
    `max_ops`, `max_live_heap`.
15. It emits the `align` field of a global exactly when the alignment is not
    the natural alignment. It emits the `constant` flag exactly when the flag
    is true. It emits `export @symbol as @alias` exactly when the exported
    name differs from the symbol's declared name.
16. It emits the function signature parameter labels from the entry block
    parameter labels. It ignores any different labels written in the input
    signature.
17. It emits the entry block first. It emits block labels, value labels, and
    result labels exactly as stored in the module value. It emits a value
    label that is a decimal numeral with the `%` prefix and no padding.
18. It emits one top-level declaration per line, two spaces of indentation per
    nested block, and a single space between adjacent tokens where the
    grammar requires separation. It emits a comma followed by a single space
    inside a comma-separated list.
19. It emits `mut slice<T>` and `mut span` for writable views, `enum niche` for
    a niche enum, and `int<N>`/`uint<N>`/`fin<N>`/`range<T, L, H>` with their
    canonical parameters. It emits `region<@r>` with the region symbol name
    and `handler<H>` with the closed row.
20. It emits a function declaration's row binders in declaration order, then
    the `requires` attribute with its feature strings in ascending ASCII order
    when present, then the `unwind ^pad` attribute when present. It emits the
    fast-math attribute after the instruction operands when its bitset is
    nonzero.

The canonical text writer is idempotent: writing a module, reading the text,
and writing again produces the same token sequence. The writer preserves
semantic names, declaration order, block order, instruction order, field and
variant order, and all attributes. It does not preserve comments, whitespace,
the `bool` spelling, hexadecimal integer spelling, negative integer spelling,
non-canonical set order, non-canonical switch case order, or a signature
parameter label that differs from the entry block label.

## 9. Binary container

All binary integers are little-endian. A `u8` is one byte, a `u16` is two
bytes, a `u32` is four bytes, and a `u64` is eight bytes. A signed integer is
the two's-complement bit pattern of the same width. The binary encoding never
uses LEB128, varints, compressed indices, or implicit integer widths. Every
integer field has the width stated in this section, and a reader rejects a
field whose value does not fit its width. The target byte order does not
affect the wire encoding; the target descriptor's `endian` field affects
memory encoding on that target, not the container.

The container begins with a fixed 24-byte header:

| Offset | Size | Field | Value |
| ---: | ---: | --- | --- |
| 0 | 8 | magic | ASCII `CODAWIRE` = `43 4F 44 41 57 49 52 45` |
| 8 | 2 | major | `1` |
| 10 | 2 | minor | `0` |
| 12 | 4 | flags | `0` |
| 16 | 4 | section_count | number of sections |
| 20 | 4 | module_size | total encoded module size in bytes |

The header is 24 bytes, which is a multiple of 8. The magic is checked first
and a mismatch is rejected with V100. The major version must be `1`; any other
value is rejected with V101. The minor version must be `0`; any other value is
rejected with V102. The flags field must be `0`; a nonzero value is rejected
with V114. The section count must not exceed 4096; a larger count is rejected
with V118. The module size must not exceed 67,108,864 bytes; a larger value is
rejected with V117. The module size must not be smaller than the 24-byte
header; a smaller value is rejected with V103. The reader checks the module
size against the input length: a module size larger than the input is rejected
with V107; a module size smaller than the input is rejected with V108. The
reader reads the section table only after these checks.

Each section starts at an 8-byte-aligned offset and has an 8-byte section
header:

| Offset | Size | Field | Value |
| ---: | ---: | --- | --- |
| 0 | 1 | section_id | identifier in Table 2 |
| 1 | 1 | flags | `0` |
| 2 | 2 | reserved | `0` |
| 4 | 4 | length | payload length in bytes, excluding padding |

The payload follows the section header. The payload is padded with zero bytes
to the next 8-byte boundary. The padding length is `(8 - (length mod 8)) mod
8`. The next section starts after the padding. A nonzero flag is rejected with
V114. A nonzero reserved field is rejected with V103. An unknown section
identifier is rejected with V103. A section length that does not match the
decoded payload is rejected with V119. A nonzero padding byte is rejected with
V119. The module size includes the header, every section header, every
payload, and every padding byte.

Sections appear in strictly increasing identifier order. A section that
appears after a section with a larger identifier, or after a section with the
same identifier, is rejected with V104 or V105. The same section identifier
appearing twice is rejected with V105. The required sections are section 1
(module), section 2 (target), and section 3 (memory profile); a missing
required section is rejected with V106. Sections 4 through 17 are optional. The
canonical writer omits an optional section when its entry count is zero. The
reader accepts a present optional section with entry count zero and treats it
as an empty table. The canonical writer omits an empty optional section.

Table 2. Section identifiers and order.

| ID | Section | Required | Payload |
| ---: | --- | --- | --- |
| 1 | module | yes | module name and module feature set |
| 2 | target | yes | target descriptor |
| 3 | memory_profile | yes | memory profile |
| 4 | types | no | type alias table |
| 5 | syncs | no | sync declaration table |
| 6 | globals | no | global table |
| 7 | imports | no | import table |
| 8 | functions | no | function table |
| 9 | exports | no | export table |
| 10 | effects | no | effect declaration table |
| 11 | regions | no | region declaration table |
| 12 | exceptions | no | exception declaration table |
| 13 | thread_locals | no | thread-local declaration table |
| 14 | dynamic_imports | no | dynamic import table |
| 15 | dynamic_exports | no | dynamic export table |
| 16 | dispatches | no | dispatch declaration table |
| 17 | debug | no | core debug record table |

## 10. Binary primitive encodings

A **string** is a `u32` byte length followed by that many UTF-8 bytes. The
length is the byte length, not the code-point count. There is no terminating
NUL. A string that is not valid UTF-8 is rejected with V109. A length that
does not match the available bytes is rejected with V110 or V107. A string
longer than 16,777,216 bytes is rejected with V816. A string field that is an
identifier is validated against the identifier rule after decoding; a
malformed identifier is rejected with V200 and an identifier longer than 96
bytes is rejected with V201.

A **value label** is a string. It is validated against the identifier rule or
the canonical decimal numeral rule; a malformed label is rejected with V200.
A **block label** is a string and is validated against the identifier rule.

An **index** is a `u32`. Indices are zero-based and refer to a table in the
section. An index that is not less than the table size is rejected with V203,
V300, V406, V407, or the specific rule for the referenced table. A **symbol
reference** is a `u8` kind followed by a `u32` index. The kinds are 0 global,
1 function, 2 import, 3 sync declaration, 4 type alias, 5 effect declaration,
6 region declaration, 7 exception declaration, 8 thread-local declaration, and
9 dispatch declaration. The verifier checks that the kind and index refer to a
symbol of the required kind; a wrong kind is rejected with V213.

A **boolean** is a `u8` with value 0 or 1. Any other value is rejected with
V111. A **null literal** has no payload. An **integer literal** is a `u8`
width code followed by the value bytes. The width codes are 0 for `i1` (1
byte, value 0 or 1), 1 for `i8` (1 byte), 2 for `i16` (2 bytes), 3 for `i32`
(4 bytes), 4 for `i64` (8 bytes), 5 for `i128` (16 bytes), and 6 for an
arbitrary width followed by a `u16` width and `ceil(width / 8)` value bytes.
The value bytes are little-endian two's-complement. An `i1` byte other than 0
or 1 is rejected with V111. A width code other than 0 through 6 is rejected
with V505 or V111; an arbitrary width of 0 or above 65535 is rejected with
V508.
A **floating-point literal** is a `u8` float code followed by the bit pattern.
The float codes are 0 for `f16` (2 bytes), 1 for `f32` (4 bytes), 2 for `f64`
(8 bytes), and 3 for `f128` (16 bytes). A float code other than 0 through 3 is
rejected with V112. A
bit pattern is never canonicalized; NaN payloads, infinities, and negative
zero are preserved exactly.

An **effect row** is:

```
row     = item_count:u16 item* tail_count:u16 tail* ;
item    = kind:u8 payload(kind) ;
tail    = name:string allowance ;
allowance = item_count:u16 item* ;
```

The built-in token item kinds are 0 `read`, 1 `write`, 2 `alloc`, 3 `free`, 4
`external`, 5 `sync`, 6 `atomic`, 7 `volatile`, 8 `mmio`, 9 `trace`, 10
`blocking`, 11 `async`, 12 `gc`, 13 `region`, 14 `dynamic`, 15 `handler`, 16
`trap`, 17 `diverge`, 18 `fail`, and 19 `throw`. Kind 20 is `fail<T>` with a
type payload; kind 21 is `throw<T>` with a type payload; kind 22 is `state<@r>`
with a `u32` region table index; kind 23 is a declared operation item with a
`u32` effect table index, a `u16` type-argument count, and that many type
arguments. A kind outside 0 through 23 is rejected with V630. An allowance
contains item kinds 0 through 23 but no tail; a tail variable's name is a
string and its allowance is a closed row. A duplicate item in a row is
idempotent; the reader accepts any item order and the canonical writer emits
the order of section 8. The item count and tail count are limited by section
18. A row with an unbound tail variable is rejected with V630.

A **memory ordering** is a `u8` with values 0 `relaxed`, 1 `acquire`, 2
`release`, 3 `acq_rel`, and 4 `seq_cst`. An unknown value is rejected with
V317 or V619.

A **predicate** is a `u8` in 0 through 23. The `icmp` predicates use 0 `eq`,
1 `ne`, 2 `ult`, 3 `ule`, 4 `ugt`, 5 `uge`, 6 `slt`, 7 `sle`, 8 `sgt`, and 9
`sge`. The `fcmp` predicates use 10 `oeq`, 11 `one`, 12 `olt`, 13 `ole`, 14
`ogt`, 15 `oge`, 16 `ord`, 17 `uno`, 18 `ueq`, 19 `une`, 20 `ult`, 21 `ule`,
22 `ugt`, and 23 `uge`. An unknown value is rejected with V507.

An **allocation kind** is a `u8` with values 0 `heap`, 1 `arena`, and 2
`stack`. An unknown value is rejected with V504. A **trap code** is a `u8` in
0 through 38, denoting T0 through T38. An unknown value is rejected with V318.
An **atomic read-modify-write operation** is a `u8` with values 0 `add`, 1
`sub`, 2 `and`, 3 `or`, 4 `xor`, 5 `xchg`, 6 `min`, 7 `max`, 8 `umin`, and 9
`umax`. An unknown value is rejected with V621.

A **calling convention** is a `u8` with values 0 `coda`, 1 `c`, 2 `sysv64`, 3
`aapcs64`, 4 `win64`, 5 `aapcs32`, and 6 `wasm`. An unknown value is rejected
with V315.
An **inline kind** is a `u8` with values 0 `normal`, 1 `always`, and 2 `never`.
An unknown value is rejected with V504. A **linkage** is a `u8` with values 0
`private`, 1 `internal`, 2 `external`, 3 `weak`, and 4 `linkonce`. An unknown
value is rejected with V209. A **visibility** is a `u8` with values 0
`default`, 1 `hidden`, and 2 `protected`. An unknown value is rejected with
V210.

A **memory profile model** is a `u8` with values 0 `single_thread`, 1
`release_acquire`, 2 `sequentially_consistent`, and 3 `device`. A **scope** is
a `u8` with values 0 `thread`, 1 `process`, and 2 `device`. A **sync kind** is
a `u8` with values 0 `mutex`, 1 `rwlock`, 2 `semaphore`, 3 `atomic`, and 4
`external`. An unknown value in a memory profile or sync declaration is
rejected with V103 or V216.

An **address space identifier** is a `u8`. Address space 0 is always declared.
The standard identifiers are 0 `generic`, 1 `stack`, 2 `heap`, 3 `global`, 4
`function`, 5 `constant`, 6 `thread_local`, 7 `device`, and 8 through 255 are
reserved in v1. The target descriptor declares every address space the module
uses. An undeclared address space in a type or instruction is rejected with
V306. An address space identifier greater than 255 is not encodable.

## 11. Binary type encoding

A type expression is a `u8` tag followed by a payload:

| Tag | Type | Payload |
| ---: | --- | --- |
| 0 | `i1` | none |
| 1 | `i8` | none |
| 2 | `i16` | none |
| 3 | `i32` | none |
| 4 | `i64` | none |
| 5 | `i128` | none |
| 6 | `f16` | none |
| 7 | `f32` | none |
| 8 | `f64` | none |
| 9 | `ptr<AS>` | `u8` address space |
| 10 | `state` | none |
| 11 | `cert` | none |
| 12 | `unit` | none |
| 13 | `never` | none |
| 14 | `fn<...>` | row binders, calling convention, effect row, parameter types, result types |
| 15 | `struct` | field count and field records |
| 16 | `enum` | variant count and variant records |
| 17 | `array` | length and element type |
| 18 | type alias reference | `u32` type table index |
| 19 | `int<N>` | `u16` width |
| 20 | `uint<N>` | `u16` width |
| 21 | `f128` | none |
| 22 | `fin<N>` | `u64` bound |
| 23 | `range<T, L, H>` | base type, integer literal `L`, integer literal `H` |
| 24 | `vector<T, N>` | lane type, `u16` lane count |
| 25 | `mask<N>` | `u16` lane count |
| 26 | `slice<T>` or `mut slice<T>` | `u8` writeability flag, element type |
| 27 | `span` or `mut span` | `u8` writeability flag |
| 28 | `owned_span` | none |
| 29 | `vec<T>` | element type |
| 30 | `tuple<...>` | `u32` element count and that many types |
| 31 | `gc<AS>` | `u8` address space |
| 32 | `channel<T>` | element type |
| 33 | `waker` | none |
| 34 | `module_handle` | none |
| 35 | `exception` | none |
| 36 | `poll<T>` | payload type |
| 37 | `channel_result<T>` | payload type |
| 38 | `region<@r>` | `u32` region table index |
| 39 | `future<R, T>` | row `R`, result type `T` |
| 40 | `task<R, T>` | row `R`, result type `T` |
| 41 | `thread<R, T>` | row `R`, result type `T` |
| 42 | `cont<A, B>` | type `A`, type `B` |
| 43 | `handler<H>` | closed row `H` |
| 44 | `handler_scope` | none |

There is no `bool` tag; `bool` is encoded as tag 0. There is no `multi` tag;
`multi` is a signature result list and is not a type. A struct payload is a
`u32` field count followed by that many records, each a string field name and
a type. An enum payload is a `u8` niche flag, a `u32` variant count followed
by that many records, each a string variant name and a type. An array payload
is a `u32` length followed by an element type. A `fn` payload is a `u16` row
binder count, that many records (a string name and an allowance row), a `u8`
calling convention, an effect row, a `u32` parameter count, that many
parameter types, a `u32` result count, and that many result types. The
parameter types are ordered; the result types are ordered. The state and
region token parameters, when present, precede the ordinary parameters; the
state and region token results, when present, follow the ordinary results, in
the order fixed by type-system section 10.5.

A type alias reference is a `u32` index into the type table of section 12.4. The
index may refer to a later entry. The type table is ordered by declaration;
the index is the zero-based position in that table. A duplicate alias name is
rejected with V204. An alias cycle is rejected with V219. An alias reference
outside the table is rejected with V218. An unknown type tag is rejected with
V300. A malformed type payload is rejected with V301. A type nesting depth
greater than 64 is rejected with V812. A struct with more than 4096 fields is
rejected with V810. An enum with more than 4096 variants is rejected with
V811. An enum with zero variants is rejected with V304. An array length is a
`u32`; a value greater than 4,294,967,295 is not encodable and a text value
outside the range is rejected with V302. An `int`/`uint` width outside 1
through 65535 is rejected with V508; a `fin` bound of 0 is rejected with V505;
a vector or mask lane count outside 1 through 65535, or a total vector bit
width above 65536, is rejected with V815 or V301; a `range` whose bounds are
not literals of the base type or whose lower bound exceeds its upper bound is
rejected with V505 or V301.

## 12. Section payloads

### 12.1 Module section

Section 1 contains:

- a string module name, validated as an identifier; a malformed name is
  rejected with V113 and a name longer than 96 bytes with V201;
- a `u32` module feature count;
- that many feature strings.

The module feature set is closed. A feature string that is not in the closed
set of section 17 is rejected with V116. A duplicate feature is rejected with
V116. The canonical writer emits features in ascending ASCII order and the
reader accepts any order. The module feature count is at most 30.

### 12.2 Target section

Section 2 contains, in order:

1. a string target triple;
2. a `u8` endian, 0 `little` or 1 `big`;
3. a `u8` pointer width, 32 or 64;
4. a `u32` target feature count and that many feature strings;
5. a `u32` address space count and that many records, each a `u8` identifier,
   a string name, a `u8` pointer width, and a `u8` endian;
6. a `u32` calling convention count and that many `u8` codes;
7. a `u32` stack alignment;
8. a `u32` maximum alignment;
9. a `u8` object format, 0 `elf64`, 1 `macho64`, 2 `coff64`, 3 `wasm`, 4
   `none`, or 5 `elf32`;
10. a `u8` relocation model, 0 `static`, 1 `pic`, 2 `pie`, or 3 `dynamic`;
11. a `u8` code model, 0 `small` or 1 `large`;
12. a `u8` freestanding flag, 0 or 1;
13. a `u8` dynamic linking, 0 `none`, 1 `imports`, 2 `exports`, or 3 `both`;
14. a `u8` dynamic loader, 0 `none`, 1 `elf`, 2 `macho`, 3 `pe`, 4 `wasm`, or
    5 `component`;
15. a `u8` symbol versioning, 0 `none`, 1 `elf`, 2 `macho`, 3 `pe`, 4 `wasm`,
    or 5 `component`;
16. a `u8` unwind model, 0 `itanium`, 1 `seh`, 2 `wasm_eh`, or 3 `board`;
17. a `u8` GC model, 0 `manual`, 1 `tracing`, or 2 `generational`;
18. a `u8` debug model, 0 `dwarf`, 1 `codeview`, or 2 `wasm_name`;
19. a `u8` feature dispatch, 0 `none`, 1 `module`, or 2 `function`;
20. a `u8` wasm profile presence flag, 0 or 1;
21. when the presence flag is 1, a `u8` wasm profile, 0 `core32`, 1
    `wasi_preview1`, or 2 `component`;
22. a `u8` component presence flag, 0 or 1; when 1, a string world, a string
    world version, a string world digest, and a string canonical ABI revision;
23. a `u8` board presence flag, 0 or 1; when 1, a `u32` flash base, a `u32`
    flash size, a `u32` RAM base, a `u32` RAM size, a `u32` stack top, a `u32`
    vector table, a string startup identifier, a `u32` interrupt count, and a
    `u8` board output (0 `elf`, 1 `raw_flash`, 2 `both`).

The target triple is one of the closed v1 set; every triple in the set is v1
supported. Any other value is rejected with V700. The endian is `little` or
`big`; a value not supported by the target is rejected with V701. The pointer
width is 32 or 64; any other value is rejected with V702. The target feature
count is at most 1024; a larger count is rejected with V815. A target feature
that is not recognized for the target is rejected with V703. A missing
baseline feature required by the target is rejected with V712. The required
baseline feature is `sse2` for every x86_64 triple, `neon` for every aarch64
triple, `thumb2` for the board triple, and none for every wasm32 triple. The
recognized target features include `sse2`, `sse3`, `ssse3`, `sse4.1`, `sse4.2`,
`avx`, `avx2`, `avx512f`, `avx512bw`, `avx512dq`, `avx512vl`, `bmi1`, `bmi2`,
`popcnt`, `lzcnt`, `fma`, and `cx16` for x86-64; `neon`, `sve`, `sve2`, `crc`,
`crypto`, `fp16`, `dotprod`, `lse`, and `pauth` for AArch64; `simd128`,
`bulk-memory`, `sign-ext`, `mutable-globals`, `multi-value`, `reference-types`,
`threads`, `tail-call`, and `exception-handling` for Wasm32; and `thumb2`,
`vfp`, `dsp`, and `hwdiv` for the board. A feature outside the recognized set
is rejected with V703. The address space count is
at most 256; a larger count is rejected with V815. Address space 0 must be
present; a missing address space 0 is rejected with V115 or V707. Address
space identifiers are unique; a duplicate is rejected with V707. The pointer
width of address space 0 must equal the target pointer width; a mismatch is
rejected with V702 or V707. The endian of address space 0 must equal the
target endian; a mismatch is rejected with V701 or V707. Address space 6 is
present only on hosted ELF64, Mach-O, PE/COFF, and Wasm profiles and is absent
on freestanding and board profiles; an identifier in 8 through 255 is rejected
with V707. The calling convention count is at most 7; an unknown code is
rejected with V315 or V704.
The target descriptor must declare the calling conventions required by its
target profile; a missing required convention is rejected with V704, and a
convention not supported by the target profile is rejected with V704. The
address space set must match the target profile; a missing required address
space or an address space not allowed by the profile is rejected with V707. The
reader accepts any order for target features, address spaces, and calling
conventions, then checks uniqueness and the required members.
The stack alignment must be valid for the target; an invalid value is rejected
with V708. The maximum alignment must be a power of two; an invalid value is
rejected with V308. The object format must match the target; a mismatch is
rejected with V714. The relocation model must be allowed for the target
profile; an invalid value is rejected with V715. The code model must be
`small` in v1; `large` is rejected with V716. The freestanding flag is a
boolean; it must be true exactly for the freestanding targets
`x86_64-unknown-none`, `aarch64-unknown-none`, and
`thumbv7m-unknown-none-eabi`, and a violation is rejected with V712. The stack
alignment and maximum alignment must match the target profile: 16 and 64 for
x86-64 ELF64, Mach-O, and PE/COFF; 16 and 16 for AArch64 ELF64, Mach-O, and
PE/COFF and for Wasm and component; 8 and 8 for the board. A different value
is rejected with V708 or V712.

The `dynamic_linking`, `dynamic_loader`, `symbol_versioning`, `unwind_model`,
`gc_model`, `debug_model`, and `feature_dispatch` fields are validated against
the target profile and the target descriptor rules of
[target-descriptor.md](../05-targets-and-abi/target-descriptor.md). A target
that cannot support threads, dynamic linking, GC, exceptions, runtime feature
detection, unwinding, or the thread ABI is rejected with the V720 through V727
codes of this specification; the additional target-descriptor codes V728
through V739 are defined in that file and are not redefined here.

The `wasm_profile` presence flag is 0 for an absent field and 1 for a present
field. A non-Wasm target must have presence flag 0; a non-Wasm target with
presence flag 1 and a profile is rejected with V712. A Wasm target must have
presence flag 1 and a profile code; a Wasm target with presence flag 0 is
rejected with V712. A profile code that is unknown, or that does not match the
Wasm triple, is rejected with V713. The text spelling `wasm_profile none` for
a non-Wasm target is the same descriptor value as an absent field and is
encoded with presence flag 0. The text spelling `wasm_profile none` for a
Wasm target is rejected with V713. A malformed target field is rejected with
V712.

The component presence flag is 1 exactly for the `wasm32-component` profile;
a component block on another profile or a missing component block on the
component profile is rejected with V712 or V738. The board presence flag is 1
exactly for `thumbv7m-unknown-none-eabi`; a board block on another profile or
a missing board block on the board profile is rejected with V712 or V737. The
component and board block fields are validated by
[target-descriptor.md](../05-targets-and-abi/target-descriptor.md).

The target descriptor is part of the module identity and of every cache key.
The reader validates the target descriptor before it validates instructions
that depend on target features, calling conventions, address spaces, and
layout.

### 12.3 Memory profile section

Section 3 contains:

- a string memory profile name, validated as an identifier;
- a `u8` model;
- a `u8` allow_atomics flag;
- a `u8` allow_mmio flag;
- a `u8` allow_volatile flag;
- a `u8` thread_scope.

The model is one of `single_thread`, `release_acquire`,
`sequentially_consistent`, and `device`. The flags are booleans. The scope is
`thread`, `process`, or `device`. An unknown value is rejected with V103. The
memory profile name is a module symbol and shares the module symbol namespace;
a duplicate is rejected with V202. An instruction whose non-volatile, non-MMIO effect is not allowed by the memory or target profile is rejected with V625.
A volatile or MMIO access that the memory profile, address space, or access
type does not allow is rejected with V618.

### 12.4 Type section

Section 4 contains a `u32` type count and that many records, each a string
alias name and a type expression. The count is at most 65,536; a larger count
is rejected with V800. A duplicate alias name is rejected with V204. A type
alias may refer to a later type in the table. The alias dependency graph is
checked for cycles after the table is decoded; a cycle is rejected with V219.
A type alias that refers to an unknown type is rejected with V218.

### 12.5 Sync section

Section 5 contains a `u32` sync count and that many records, each a string
name, a `u8` kind, a `u8` ordering, and a `u8` scope. The count is at most
65,536; a larger count is rejected with V815. A duplicate sync name is
rejected with V217. A sync name shares the module symbol namespace; a
collision with another module symbol is rejected with V202. An unknown kind,
ordering, or scope is rejected with V216 or V317.

### 12.6 Global section

Section 6 contains a `u32` global count and that many records. Each record
contains:

- a string name;
- a type;
- a constant expression;
- a `u32` alignment, where 0 means the natural alignment of the type;
- a `u8` linkage;
- a `u8` visibility;
- a `u8` constant flag, 0 or 1.

The count is at most 65,536; a larger count is rejected with V802. A duplicate
global name is rejected with V206. A global name shares the module symbol
namespace; a collision with another module symbol is rejected with V202. The
global type must be a `global_type` of
[type-system.md](type-system.md) section 1; a linear type, `exception`,
`unit`, `never`, `multi`, a view, an owned buffer, or a collection is rejected
with V310, V639, V312, V311, or V518. The alignment, when
nonzero, must be a power of two and must not exceed the target maximum; an
invalid alignment is rejected with V308. The linkage and visibility are in
their closed sets; an invalid value is rejected with V209 or V210. The
initializer must be a constant expression of the declared type; a mismatch is
rejected with V518. A global resides in address space 3; the target descriptor
must declare address space 3 when the module contains a global. A global has a
static allocation origin.

A constant expression is encoded as a `u8` tag followed by a payload:

| Tag | Expression | Payload |
| ---: | --- | --- |
| 0 | `const` | type and a literal operand |
| 1 | `null` | type |
| 2 | `addr_of` | symbol reference |
| 3 | `struct_make` | type, `u32` count, and that many constant expressions |
| 4 | `array_make` | type, `u32` count, and that many constant expressions |
| 5 | `enum_make` | type, string variant name, `u8` has_payload, and a constant expression when has_payload is 1 |
| 6 | `bitcast` | source type, destination type, and one constant expression |
| 7 | `tuple_make` | type, `u32` count, and that many constant expressions |
| 8 | `vector_make` | type, `u32` count, and that many constant expressions |
| 9 | `mask_make` | type, `u32` count, and that many constant expressions |

The literal operand of `const` is an integer, float, or null literal using the
operand tags of section 13. The `null` expression is a pointer or `gc<AS>`
constant. The
`addr_of` expression references a global, function, or import. The
`struct_make` count must equal the field count of the type. The `array_make`
count must equal the array length. The `tuple_make` count must equal the tuple
arity. The `vector_make` count must equal the vector lane count and each
element must have the lane type; the `mask_make` count must equal the mask lane
count and each element must have type `i1`. The `enum_make` variant must exist;
the has_payload flag is 0 exactly when the variant payload is `unit`. The
`bitcast` source and destination types must form an allowed bitcast pair. A
constant expression depth greater than 64 is rejected with V812. A constant
expression that contains `state`, `cert`, a linear handle, `exception`, or
`never` is rejected with V310, V639, or V312. A constant expression whose type
is not a `const_type` is rejected with V518.

### 12.7 Import section

Section 7 contains a `u32` import count and that many records, each a string
name and a type. The count is at most 65,536; a larger count is rejected with
V803. A duplicate import name is rejected with V207. An import name shares the
module symbol namespace; a collision with another module symbol is rejected
with V202. The type must be a function type; a non-function type is rejected
with V212. The import signature's effects must be supported by the target and
memory profile. An import whose effect the memory or target profile does not
allow is rejected with V625, or with V618 for `volatile` or `mmio`. The
stage 7 V625 check precedes the stage 8 V618 check. An
import is an external function with a complete signature and effect row. The
import must use an external calling convention; an import with `cc coda` is
rejected with V705.

### 12.8 Function section

Section 8 contains a `u32` function count and that many function records. The
count is at most 65,536; a larger count is rejected with V801. A duplicate
function name is rejected with V205. A function name shares the module symbol
namespace; a collision with another module symbol is rejected with V202.

A function record contains, in order:

1. a string name, validated as a qualified operation name;
2. a `u16` row binder count and that many records, each a string name and an
   allowance row;
3. a `u8` calling convention;
4. an effect row;
5. a `u8` inline kind;
6. a `u8` requires presence flag; when 1, a `u16` feature count and that many
   feature strings;
7. a `u8` unwind pad presence flag; when 1, a string block label;
8. a `u8` resource mask;
9. for each set bit 0 through 6 of the resource mask, in ascending bit order,
   a `u64` resource value;
10. a `u32` parameter count and that many parameter types;
11. a `u32` result count and that many result types;
12. a `u32` block count and that many block records.

The resource mask bits are 0 `max_alloc_calls`, 1 `max_alloc_bytes`, 2
`max_stack_bytes`, 3 `max_work`, 4 `max_suspensions`, 5 `max_ops`, and 6
`max_live_heap`. A set bit outside bits 0 through 6 is rejected with V627. An
absent resource field is unbounded. A nonzero `max_suspensions` is valid; the
old zero rule is superseded by ADR-064. The `requires` feature set requires
`coda.v1.feature_dispatch` and a target descriptor `feature_dispatch` of
`function`; a required feature not in the target descriptor is rejected with
V711. The `unwind` pad label must be a block of the function and requires
`coda.v1.exceptions`. A malformed `requires` or `unwind` attribute is rejected
with V643 or V639.
The parameter count is at most 1024; a larger count is rejected with V808. The
result count is at most 1024; a larger count is rejected with V809. The block
count is at least 1; zero blocks is rejected with V400. The block count is at
most 65,536; a larger count is rejected with V805.

The function's declared row must cover every item and every token contributed
by every instruction and every call in its body. A missing token is rejected
with V624; a missing row item is rejected with V631. A non-volatile, non-MMIO
effect token that the memory or target profile does not allow is rejected
with V625. An instruction with a
non-empty Traps column contributes
the `trap` control effect in addition to its state effects. For example, a
function containing `load` declares `read` and `trap`. The `diverge` effect is
contributed only by the `diverge` terminator or by a callee whose effect row
contains `diverge`. The calling convention must be supported by the target; an
unsupported convention is rejected with V704. The inline kind is `normal`,
`always`, or `never`; an invalid value is rejected with V504.

The state and region token parameters and results follow the position rule of
type-system section 10.5: the global `state` token first, then the region
tokens in declared order; the region tokens first in the results, then the
global `state` token. A violation is rejected with V316 or V641. A state token
operand or result that is not typed `state` or `region<@r>` is rejected with
V602. A `cert` parameter or result is linear and is checked by the linearity
rules. A function parameter or result that is `unit`, `never`, or `multi` is
rejected with V314. The entry block's parameter count, order, and types must
match the function's parameter list; a mismatch is rejected with V414.

A block record contains, in order:

1. a string label;
2. a `u32` parameter count and that many records, each a string name and a
   type;
3. a `u32` instruction count and that many instruction records;
4. one terminator record.

The block label is unique in the function; a duplicate is rejected with V405.
The block parameter count is at most 1024; a larger count is rejected with
V807. The instruction count is at most 1,000,000; a larger count is rejected
with V806. The total instruction count of the module is at most 16,777,216; a
larger total is rejected with V806.

An instruction record contains, in order:

1. a `u32` result count;
2. that many result records, each a string name and a type;
3. a `u16` opcode;
4. a `u32` operand count;
5. that many operands, each a tagged operand.

A terminator record has the same shape as an instruction record, but its
result count must be 0 and its opcode must be one of the terminator opcodes 93
through 101 or 227 through 229. A terminator opcode in the instruction list is rejected with
V404. A terminator record whose opcode is not a terminator is rejected with
V403. A block with no terminator record cannot be encoded; a truncated block
is rejected with V107. A block with more than one terminator is rejected with
V404.

### 12.9 Export section

Section 9 contains a `u32` export count and that many records, each a string
exported name, a `u8` kind, and a `u32` index. The count is at most 65,536; a
larger count is rejected with V804. A duplicate exported name is rejected with
V208. The kind is 0 for a global, 1 for a function, 2 for a thread-local
declaration, or 3 for a dispatch declaration; any other kind is rejected with
V211. The index must refer to a defined symbol of that kind; an unresolved
target is rejected with V203 and a wrong kind with
V211. An import cannot be exported. The canonical writer emits exports in
ascending exported-name order; the reader accepts any order. An exported
function must use an external calling convention; an export with `cc coda` is
rejected with V705.

### 12.10 Effect section

Section 10 contains a `u32` effect count and that many records. The count is at
most 65,536; a larger count is rejected with V815. A duplicate effect name is
rejected with V202. Each record contains, in order:

1. a string name;
2. a `u8` kind, 0 `state` or 1 `control`;
3. a `u16` token count and that many `u8` built-in token codes;
4. a `u16` type parameter count and that many identifier strings;
5. a `u32` parameter count and that many records, each a string field name and
   a type;
6. a `u8` result presence flag; when 1, a type.

The token count is at least 1; a token code must be in 0 through 19 and must
match the kind: a state operation lists only state tokens and a control
operation lists only control tokens. A malformed effect declaration is
rejected with V630. The type parameters are bound in the parameter and result
types and are supplied by an operation item. The parameter and result types
must be first-class non-linear; a linear or `exception` parameter is rejected
with V310 or V639. The effect declaration is a module symbol and is not
exportable. A module that declares an effect operation requires
`coda.v1.effect_rows`.

### 12.11 Region section

Section 11 contains a `u32` region count and that many records, each a string
name. The count is at most 65,536; a larger count is rejected with V815. A
duplicate region name is rejected with V202. A region declaration is a module
symbol and is not exportable. A module that declares a region requires
`coda.v1.state_regions`.

### 12.12 Exception section

Section 12 contains a `u32` exception count and that many records, each a
string name and a payload type. The count is at most 65,536; a larger count is
rejected with V815. A duplicate exception name is rejected with V202. The
payload type must be first-class non-linear; a linear or `unit` payload is
rejected with V310 or V313. An exception declaration is a module symbol and is
not exportable. A module that declares an exception requires
`coda.v1.exceptions`.

### 12.13 Thread-local section

Section 13 contains a `u32` thread-local count and that many records. Each
record contains, in order: a string name, a type, a constant expression, a
`u32` alignment where 0 means natural, a `u8` linkage, and a `u8` visibility.
The count is at most 65,536; a larger count is rejected with V815. A duplicate
thread-local name is rejected with V202. The type must be a `global_type` and
must be `const_type`; the initializer must be a constant expression of the
declared type. A thread-local declaration is a module symbol and may be
exported with external or weak linkage. A module that declares a thread-local
requires `coda.v1.tls`, and the target descriptor must declare address space 6.

### 12.14 Dynamic import section

Section 14 contains a `u32` dynamic import count and that many records. Each
record contains, in order: a string name, a type, a string library, a string
symbol, and a string version. The version string may be empty. The count is at
most 65,536; a larger count is rejected with V815. A duplicate name is
rejected with V202. The type must be a function type with an external calling
convention; an import with `cc coda` is rejected with V705. A dynamic import is
a module symbol and is not exportable. A module that declares a dynamic import
requires `coda.v1.dynamic`. A malformed declaration is rejected with V642.

### 12.15 Dynamic export section

Section 15 contains a `u32` dynamic export count and that many records. Each
record contains, in order: a symbol reference to a defined function, global,
thread-local, or dispatch, a string exported name, and a string version. The
version string may be empty. The count is at most 65,536; a larger count is
rejected with V815. A duplicate exported name is rejected with V208. The
target must be a defined function, global, thread-local, or dispatch; an
import cannot be dynamically exported. A module that declares a dynamic export
requires `coda.v1.dynamic`. A malformed declaration is rejected with V642.

### 12.16 Dispatch section

Section 16 contains a `u32` dispatch count and that many records. Each record
contains, in order: a string name, a type, a `u32` variant count, and that many
variant records. Each variant record contains a symbol reference to a defined
function and a `u32` priority. The count is at most 65,536; a larger count is
rejected with V815. A duplicate dispatch name is rejected with V202. The type
must be a function type; each variant function must have that same type and
must carry a `requires` attribute whose feature set is a subset of the target
descriptor features. The variant priorities are unique and the dispatch table
is ordered by ascending priority; the first variant whose required feature set
is satisfied by the runtime feature mask is selected. A dispatch declaration
is a module symbol and may be exported. A module that declares a dispatch
requires `coda.v1.feature_dispatch` and a target descriptor
`feature_dispatch` of `function`. A malformed dispatch is rejected with V643.

### 12.17 Debug section

Section 17 contains a `u32` debug record count and that many records. Each
record contains, in order: a `u32` function index, a `u32` block index or
`0xFFFFFFFF`, a `u32` instruction index or `0xFFFFFFFF`, a string source file,
a `u32` line, a `u32` column, and a string name that may be empty. The count is
at most 16,777,216; a larger count is rejected with V815. The function and
block indices must be in range; a malformed record is rejected with V644. The
records are ordered by function index, block index, and instruction index in
the canonical encoding. A module that contains a debug record requires
`coda.v1.debug`. A debug record has no effect token, no instruction, and no
trap, and it does not change execution semantics.

## 13. Binary operand encoding

Every instruction operand is a `u8` tag followed by a payload. The operand
sequence of each opcode is the sequence in the fourth column of Table 1. The
operand count in the instruction record is the number of tagged operands.

| Tag | Operand | Payload |
| ---: | --- | --- |
| 0 | value | `u32` value index |
| 1 | type | type expression |
| 2 | integer literal | width code and value bytes |
| 3 | float literal | float code and bit pattern |
| 4 | string | string |
| 5 | predicate | `u8` predicate code |
| 6 | ordering | `u8` ordering code |
| 7 | allocation kind | `u8` kind code |
| 8 | boolean | `u8` 0 or 1 |
| 9 | alignment | `u32` alignment |
| 10 | symbol reference | `u8` kind and `u32` index |
| 11 | edge | `u32` block index, `u32` argument count, and that many `u32` value indices |
| 12 | trap code | `u8` trap code |
| 13 | atomic operation | `u8` operation code |
| 14 | memory attributes | `u8` bitset, bit 0 volatile and bit 1 mmio |
| 15 | null literal | none |
| 16 | switch case | integer literal and edge |
| 17 | fast-math bitset | `u8` bitset, bits 0 `nnan`, 1 `ninf`, 2 `nsz`, 3 `arcp`, 4 `contract`, 5 `reassoc`, 6 `afn` |
| 18 | conversion kind | `u8` kind code |
| 19 | reduction operation | `u8` operation code |
| 20 | lane index | `u16` lane index |

The memory attributes bitset has bits 0 and 1; a set bit outside bits 0 and 1
is rejected with V504. A `load` or `store` operand sequence always contains the
memory attributes operand, even when both bits are clear. The canonical text
writer emits the `volatile` and `mmio` attributes only when the corresponding
bits are set.

The fast-math bitset has bits 0 through 6; a set bit outside bits 0 through 6
is rejected with V504. A floating-point instruction that accepts the attribute
carries the `G` operand after its listed operands exactly when the bitset is
nonzero; the canonical writer omits a zero bitset. The conversion kind codes
are 0 `trunc`, 1 `zext`, 2 `sext`, 3 `fptrunc`, 4 `fpext`, 5 `fptoui`, 6
`fptosi`, 7 `uitofp`, 8 `sitofp`, and 9 `bitcast`. The reduction operation
codes are 0 `add`, 1 `mul`, 2 `and`, 3 `or`, 4 `xor`, 5 `min`, and 6 `max`. A
lane index is a `u16` in `[0, N)` for a vector of `N` lanes; a lane index for
`v_shuffle` is in `[0, 2N)` and selects lane `i` of `%a` for `i < N` and lane
`i - N` of `%b` for `i >= N`. An out-of-range lane or shuffle index is rejected
with V516.

The value index space of a function is assigned as follows. The function
parameters are values 0 through `P - 1` in signature order. The entry block
parameters are the same values 0 through `P - 1`; the entry block has exactly
`P` parameters. For each block in block order, a non-entry block's parameters
receive the next indices in parameter order, and then the block's instruction
results receive the next indices in instruction order and, inside a
multi-result instruction, in result order. The terminator has no results. A
value index that is not less than the total number of values is rejected with
V407. A value name that is duplicated in the function is rejected with V408.

An edge operand names a block by its zero-based position in the function's
block table. The block index must be less than the block count; otherwise the
edge is rejected with V406. The edge argument count must equal the target
block's parameter count; otherwise the edge is rejected with V412. Each edge
argument type must equal the corresponding target parameter type; otherwise
the edge is rejected with V413. The entry block is not a valid edge target; an
edge to the entry block is rejected with V402. Edge arguments are value
indices. All edge arguments are evaluated simultaneously before any successor
parameter is assigned.

A switch case operand contains an integer literal and an edge. The literal's
width code must match the switch type. The case literal must fit the switch
type; otherwise it is rejected with V505. The switch value must be an integer;
otherwise it is rejected with V416. Case literals must be unique; a duplicate
is rejected with V417. The default edge is required; a switch without a default
edge is rejected with V418. The switch operand sequence is a type operand, a
value operand, a default edge operand, and zero or more switch case operands.

## 14. Binary function and block details

The function record's parameter types are the interface parameter types. The
entry block's parameter names and types are the SSA definitions. The verifier
checks that the entry block's parameter count, order, and types match the
interface parameter list; a mismatch is rejected with V414. The entry block is
the first block. The entry block has no predecessors; an edge that targets the
entry block is rejected with V402. A function with more than one entry is
rejected with V401; the canonical encoding has exactly one entry and the entry
is the first block.

The value labels are stored as strings in result records and block parameter
records. A value label must be a valid identifier or a canonical decimal
numeral. A block label must be a valid identifier. A function's value labels
and block labels are separate namespaces. A value label is unique in the
function; a duplicate is rejected with V408. A block label is unique in the
function; a duplicate is rejected with V405.

The canonical binary writer emits the function records in function table
order, the block records in block order, the instruction records in
instruction order, and the result records in result order. It emits the
operand sequence in the Table 1 order. It emits the optional state operand of
`trap`, `unreachable`, `diverge`, `fail`, `throw`, `resume_unwind`, and
`landingpad` exactly when the containing function has a state token. It emits
the optional payload of `enum_make` exactly when the
variant payload is not `unit`. It emits the memory attributes operand for
`load` and `store` always. It emits switch cases in ascending unsigned value
order. It emits `addr_of` with only the symbol operand; the optional text type
is not encoded.

The reader reconstructs the value index space from the function parameters,
block parameters, and instruction results. The reader checks every value
reference, every block reference, every edge arity and type, and every
terminator. The reader checks all blocks, including blocks that are
entry-unreachable. A cross-block use in an entry-unreachable region requires a
block parameter of the using block; a violation is rejected with V411. The
full dominance and SSA rules are in [cfg-and-ssa.md](cfg-and-ssa.md).

## 15. Canonical binary writer

The canonical binary writer emits the container in the following order.

1. It writes the 24-byte header with magic `CODAWIRE`, major 1, minor 0,
   flags 0, the section count, and the total module size.
2. It writes section 1 with the module name and the module feature set sorted
   in ascending ASCII order.
3. It writes section 2 with the target descriptor. Target features are sorted
   in ascending ASCII order, address spaces are sorted by identifier, and
   calling conventions are sorted by code.
4. It writes section 3 with the memory profile.
5. It writes section 4 when the type table is not empty, in table order.
6. It writes section 5 when the sync table is not empty, in table order.
7. It writes section 6 when the global table is not empty, in table order.
8. It writes section 7 when the import table is not empty, in table order.
9. It writes section 8 when the function table is not empty, in table order.
   Function records, block records, instruction records, and result records
   are written in table order. Operands are written in the Table 1 order.
   Switch cases are written in ascending unsigned value order.
10. It writes section 9 when the export table is not empty, in ascending
    exported-name order.
11. It writes section 10 when the effect table is not empty, in table order.
12. It writes section 11 when the region table is not empty, in table order.
13. It writes section 12 when the exception table is not empty, in table order.
14. It writes section 13 when the thread-local table is not empty, in table
    order.
15. It writes section 14 when the dynamic import table is not empty, in table
    order.
16. It writes section 15 when the dynamic export table is not empty, in table
    order.
17. It writes section 16 when the dispatch table is not empty, in table order.
18. It writes section 17 when the debug table is not empty, ordered by function
    index, block index, and instruction index.

The writer pads each payload with zero bytes to the next 8-byte boundary. It
does not write an optional section whose entry count is zero. It writes the
memory attributes operand for `load` and `store` always. It writes the optional
state operand of `trap`, `unreachable`, `diverge`, `fail`, `throw`,
`resume_unwind`, and `landingpad` exactly when the containing function has a
state token. It writes the optional payload of
`enum_make` exactly when the variant payload is not `unit`. It writes the
`addr_of` operand as a symbol reference without a type operand.

The canonical binary writer is idempotent: writing a module, reading the
bytes, and writing again produces the same bytes. The canonical binary
encoding is deterministic for a fixed module value. The target descriptor is
part of the module value, so a different target descriptor produces different
bytes even when the instruction bodies are equal.

## 16. Reader algorithm and validation order

The reader performs the following phases in order. It reports the first error
it encounters. A later-phase error is not reported before an earlier-phase
error. Within a phase, the reader processes declarations in encoded order,
blocks in block order, instructions in instruction order, operands in operand
order, and result records in result order.

1. **Input size.** Check the encoded input length against the 64 MiB limit. A
   larger input is rejected with V117.
2. **Header.** Check magic (V100), major version (V101), minor version (V102),
   header flags (V114), section count (V118), and module size (V103, V107,
   V108, V117).
3. **Section table.** Check section order (V104), duplicate sections (V105),
   unknown section identifiers (V103), section flags (V114), reserved fields
   (V103), section lengths (V119), alignment padding (V119), and trailing
   bytes (V108). Check the required sections (V106).
4. **Module section.** Decode the module name (V113, V201), the feature count,
   and the feature strings (V116, V110, V109, V816).
5. **Target section.** Decode the target triple (V700), endian (V701), pointer
   width (V702), target features (V703, V815), address spaces (V707, V115,
   V815), calling conventions (V704, V315), stack alignment (V708), maximum
   alignment (V308), object format (V714), relocation model (V715), code model
   (V716), freestanding flag (V111), dynamic linking, dynamic loader, symbol
   versioning, unwind model, GC model, debug model, feature dispatch, wasm
   profile (V713), component block, and board block. A malformed
   field is rejected with V712.
6. **Memory profile section.** Decode the name, model, flags, and scope (V103,
   V111, V202).
7. **Type section.** Check the type count (V800), decode alias names (V204)
   and type expressions (V300, V301, V306, V307, V308, V309, V310, V311,
   V312, V313, V314, V315, V316, V812, V810, V811, V302), and resolve alias
   references (V218, V219).
8. **Sync section.** Check the sync count (V815), decode names (V217), kinds,
   orderings, and scopes (V216, V317), and resolve module symbol collisions
   (V202).
9. **Global section.** Check the global count (V802), decode names (V206),
   types (V3xx), initializers (V518), alignment (V308), linkage (V209),
   visibility (V210), and constant flag (V111). Check module symbol collisions
   (V202).
10. **Import section.** Check the import count (V803), decode names (V207),
    function types (V212, V305, V315, V316), and effect support (V625, V618).
11. **Function section.** Check the function count (V801), decode names
    (V205), row binders (V630), calling conventions (V315), effect rows
    (V316, V630), inline kinds (V504), `requires` and `unwind` attributes
    (V643, V639), resource masks and values (V627), parameter and result lists
    (V808, V809, V314), and blocks (V400, V805, V405, V807, V806). Decode
    instructions and terminators, checking opcodes (V500), operand counts
    (V501), operand types (V502), result types (V503), attributes (V504),
    literals (V505), conversions (V506), predicates (V507), widths (V508),
    shift types (V509), select types (V510), call targets (V511), call arity
    (V512), call signatures (V513), tailcalls (V514), indirect calls (V515),
    aggregate fields and indices (V516, V517), and function references (V519).
12. **Export and declaration sections.** Check the export count (V804), decode
    exported names (V208), kinds, and indices (V211, V203). Then decode the
    effect section (V630), region section, exception section, thread-local
    section, dynamic import and export sections (V642), dispatch section
    (V643), and debug section (V644). Check module symbol collisions (V202)
    and the feature requirements of each declaration (V116).
13. **Module symbol resolution.** Check duplicate module symbols (V202),
    unresolved references (V203), kind mismatches (V213), type alias cycles
    (V219), sync references (V623), and export targets (V211).
14. **CFG and SSA.** Check the entry block (V400, V401), entry predecessors
    (V402), terminators (V403, V404), block labels (V405), branch targets
    (V406), value definitions (V407, V408), use-before-definition (V409),
    dominance (V410), unreachable cross-block uses (V411), edge arity and
    types (V412, V413), entry parameter matching (V414), branch conditions
    (V415), switch types (V416), duplicate cases (V417), switch defaults
    (V418), and return signatures (V419).
15. **Instructions and operands.** Run the instruction checks that depend on
    resolved types and signatures (V500 through V519).
16. **Memory, state, and effects.** Check state operands (V600, V601, V602),
    linearity (V603, V604, V605), split and merge (V606), address spaces
    (V607), access alignment (V608), access types (V609), initialization
    (V610), bounds (V611), permissions (V612), origins (V613), frees (V614,
    V615), allocation size (V616), pointer conversions (V617), volatile and
    MMIO attributes (V618), atomic orderings (V619), atomic types (V620),
    atomic operations (V621), certificates (V622), sync protocols (V623),
    effect coverage (V624), profile effect allowance (V625), trace events
    (V626), resource attributes (V627), effect combinations (V628), and
    linear placement (V629).
17. **Target and ABI cross-checks.** Check target features against the
    operations used (V706, V711), calling conventions against the target
    (V704), ABI mismatches (V705), internal ABI version, wire version, target
    descriptor digest, and ABI version record mismatches (V718), object formats
    (V714), relocation and code models (V715, V716), freestanding constraints
    (V710), and layout agreement (V719).
18. **Limits.** Check the limits of section 18 that were not already checked
    during decoding (V800 through V818).
19. **Trailing bytes.** Check that no bytes remain after the declared module
    size (V108).

The text reader applies the same semantic phases after parsing. A text syntax
error is reported with the code of the construct being parsed: V103 for the
module header, V104 for declaration order, V105 for a duplicate top-level
declaration, V106 for a missing required declaration, V113 for a module name,
V115 for a missing target, V200 or V201 for an identifier, V301 for a type,
V500 for an unknown opcode, V505 for a literal, and V712 for a target
descriptor field. The text reader does not introduce a new error namespace.

**Strict reader mode.** A strict reader decodes the input, validates it with
the phases above, re-encodes the module with the canonical writer for the same
encoding, and compares the result with the input. If the bytes or tokens
differ, it rejects the input with V114. Strict mode is optional; the semantic
reader is the mode defined by the phases above. Strict mode does not change
the error code of a semantic error: a module that fails a verifier rule is
reported with that rule's code before the canonicality comparison. A strict
reader is used when a tool needs byte-identical cache input or a canonical
artifact; the semantic reader is used when a tool accepts a semantically
equivalent non-canonical encoding.

## 17. Version and feature flags

### 17.1 Version

The wire major version is `1`. This specification defines minor version `0`.
A reader accepts major `1` and minor `0` only. A major version other than `1`
is rejected with V101. A minor version other than `0` is rejected with V102
unless a future specification explicitly defines a compatibility mode. There
is no silent downgrade and no silent acceptance of an unknown required
feature. A v0 reader must reject a v1 module; a v1 reader's v0 compatibility
mode is a separate reader and does not reinterpret v1 semantics as v0
semantics.

### 17.2 Module feature set

The module feature set is a subset of the closed set. A feature is required
when the module uses a construct in its row:

| Feature | Required when the module uses |
| --- | --- |
| `coda.v1.core` | always; every module requires this feature |
| `coda.v1.memory` | `ptr<AS>`, any pointer instruction, `state`, any state effect, any memory instruction, any global, `trace`, or `cert_disjoint` |
| `coda.v1.atomics` | `atomic_load`, `atomic_store`, `atomic_rmw`, `cmpxchg`, or `fence` |
| `coda.v1.sync` | any `sync` declaration, `state_split`, `state_split_sync`, or `state_merge` |
| `coda.v1.cert` | `cert`, `cert_disjoint`, or `state_split` |
| `coda.v1.fnptr` | `fn` type, function reference, `addr_of` of a function, `call_indirect`, or `tailcall_indirect` |
| `coda.v1.simd` | any `vector<T, N>` or `mask<N>` type or any vector or mask instruction |
| `coda.v1.wideint` | `int<N>` or `uint<N>` with `N` outside the closed `8`/`16`/`32`/`64`/`128` set or any instruction on such a type |
| `coda.v1.f128` | `f128` or any `f128` operation |
| `coda.v1.fin` | `fin<N>`, `range<T, L, H>`, `range_from_int`, or `range_to_int` |
| `coda.v1.threads` | `thread_spawn`, `thread_join`, `thread_await`, `thread_race`, `thread_detach`, `thread_yield`, `blocking_point`, a `thread<R, T>` handle, or the `blocking` effect |
| `coda.v1.tls` | a `ptr<6>` type, a thread-local access, a `thread_local` declaration, `tls_get`, or `tls_set` |
| `coda.v1.channels` | a `channel<T>` type, `channel_new`, `channel_send`, `channel_try_send`, `channel_recv`, `channel_try_recv`, or `channel_close` |
| `coda.v1.async` | a `future<R, T>` or `task<R, T>` type, `future_new`, `future_poll`, `future_take`, `future_submit`, `future_waker`, `wake`, `future_cancel`, `future_drop`, `task_await`, `task_cancel`, `task_drop`, `suspend`, `cancel_checkpoint`, or the `async` effect |
| `coda.v1.handlers` | a `handler<H>` or `cont<A, B>` type, `handler_new`, `handler_install`, `handler_remove`, `perform`, `resume`, `abort`, or the `handler` effect |
| `coda.v1.effect_rows` | a row with a row variable or allowance, a declared `effect` operation, or a parameterized operation item |
| `coda.v1.gc` | a `gc<AS>` type, `gc_alloc`, `gc_root`, `gc_unroot`, `gc_barrier`, `gc_collect`, `gc_safepoint`, or the `gc` effect |
| `coda.v1.dynamic` | a dynamic import or export, `dynamic_load`, `dynamic_resolve`, `dynamic_unload`, or the `dynamic` effect |
| `coda.v1.niche` | an `enum niche` type or a niche layout |
| `coda.v1.fastmath` | a fast-math attribute |
| `coda.v1.debug` | a core debug record |
| `coda.v1.board` | a board, Thumb, or AAPCS32 target profile |
| `coda.v1.component` | a Wasm Component, WIT world, or Canonical ABI profile |
| `coda.v1.mutable_views` | `mut slice<T>` or `mut span` |
| `coda.v1.feature_dispatch` | `feature_test`, a `requires` attribute, a dispatch table, or a per-function feature variant |
| `coda.v1.fail` | `fail`, `try`, `alloc_try`, a failure handler, or the `fail` effect |
| `coda.v1.state_regions` | a `region` declaration, a `region<@r>` type, `region_create`, `region_split`, `region_merge`, `region_join`, or the `region` effect |
| `coda.v1.arena` | an `alloc` with kind `arena` or a stack/arena scope lowering |
| `coda.v1.collections` | a `slice<T>`, `mut slice<T>`, `span`, `mut span`, `owned_span`, `vec<T>`, or `tuple<...>` type or any of their instructions |
| `coda.v1.exceptions` | an `exception` declaration or type, `throw`, `try_exc`, `landingpad`, `resume_unwind`, `exception_tag`, `exception_payload`, or the `throw` effect |

`coda.v1.core` is required in every module. `state_split` requires
`coda.v1.sync`, `coda.v1.cert`, and `coda.v1.memory`; `state_split_sync` and
`state_merge` require `coda.v1.sync` and `coda.v1.memory`; `cert_disjoint`
requires `coda.v1.cert` and `coda.v1.memory`. The feature set is closed under
the implications:

- `coda.v1.atomics`, `coda.v1.sync`, and `coda.v1.cert` imply
  `coda.v1.memory`;
- `coda.v1.threads`, `coda.v1.tls`, `coda.v1.gc`, `coda.v1.dynamic`,
  `coda.v1.state_regions`, `coda.v1.arena`, and `coda.v1.collections` imply
  `coda.v1.memory`;
- `coda.v1.mutable_views` implies `coda.v1.collections`;
- `coda.v1.state_regions` implies `coda.v1.effect_rows`;
- `coda.v1.handlers`, `coda.v1.fail`, and `coda.v1.exceptions` additionally
  require `coda.v1.effect_rows` when the construct uses a parameterized
  operation item or a general effect row;
- a module whose target triple is `thumbv7m-unknown-none-eabi` must declare
  `coda.v1.board`; a module whose target is `wasm32-component` must declare
  `coda.v1.component`.

A module that uses a construct without declaring its feature is rejected with
V116. A module that declares a feature that implies a missing feature is
rejected with V116. A module that declares an unknown feature is rejected with
V116. A reader must understand every declared feature. The module feature set
is part of the module identity and of every cache key. A target feature is not
a module feature; target features describe the target and are declared in the
target descriptor. The module feature count is at most 30, the closed set of
this table.

## 18. Limits

The hard limits are normative. A module that exceeds a limit is rejected with
the listed code. An implementation may impose a lower limit for a local
resource, but it must reject with a V8xx code and must not silently truncate,
skip, or reinterpret the input.

| Limit | Value | Code |
| --- | ---: | --- |
| Encoded or decoded module size | 67,108,864 bytes (64 MiB) | V117 |
| Sections per container | 4,096 | V118 |
| Module features | 30 (closed set) | V116 |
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
| Address spaces | 256 (0 through 255) | V815 |
| Target features | 1,024 | V815 |
| Array length | 4,294,967,295 (`u32`) | V302 |
| Calling conventions | 7 (closed set) | V315, V704 |
| Effect tokens | 20 (closed set) | V316 |
| Effect declarations per module | 65,536 | V815 |
| Region declarations per module | 65,536 | V815 |
| Exception declarations per module | 65,536 | V815 |
| Thread-local declarations per module | 65,536 | V815 |
| Dynamic imports per module | 65,536 | V815 |
| Dynamic exports per module | 65,536 | V815 |
| Dispatch declarations per module | 65,536 | V815 |
| Dispatch variants per dispatch | 1,024 | V815 |
| Effect row items per row | 1,024 | V630, V815 |
| Effect row variables per function or type | 64 | V630, V815 |
| Effect declaration parameters | 1,024 | V815 |
| Effect declaration type parameters | 64 | V815 |
| Vector lanes per vector or mask | 65,535 | V815 |
| Vector total bits | 65,536 | V815 |
| Arbitrary-width integer width | 65,535 bits | V508, V815 |
| `fin` bound | `u64` (1 through `2^64 - 1`) | V505 |
| Debug records per module | 16,777,216 | V815 |

The address-space count and target-feature count limits are V815. V819
(`module_limit_exceeded`) is reserved for a module-wide limit that has no more
specific V8xx code; v1 does not emit V819 for any limit in this table.

The resource contract fields `max_alloc_calls`, `max_alloc_bytes`,
`max_stack_bytes`, `max_work`, `max_suspensions`, `max_ops`, and
`max_live_heap` are unsigned 64-bit values. An absent field means unbounded.
A nonzero `max_suspensions` is valid; exceeding it traps T34. Exceeding
`max_ops` traps T35; exceeding `max_live_heap` traps T18. A resource contract
is a function
attribute, not a type. The resource checker verifies the declared bounds after
lowering and after register allocation. A required resource contract that is
not met blocks publication. A malformed resource attribute is rejected with
V627. A declared budget that is exceeded is rejected with V815.

## 19. Wire-format error codes

The V1xx namespace is the module, header, and encoding namespace. The v0
reader keeps P1 through P9. A code not listed in the master ledger is reserved
and must not be emitted. A reader that encounters an unknown code in a
diagnostic is outside the normative behavior of this specification.

| Code | Name | Condition |
| --- | --- | --- |
| V100 | `invalid_magic` | wrong magic bytes |
| V101 | `unsupported_major_version` | major version not 1 |
| V102 | `unsupported_minor_version` | minor version newer than supported |
| V103 | `malformed_header` | header field is malformed, or a section identifier, reserved field, or module header structure is malformed |
| V104 | `invalid_section_order` | sections are not in the fixed order, or text declarations are out of canonical order |
| V105 | `duplicate_section` | the same section appears twice, or a top-level declaration is duplicated |
| V106 | `missing_required_section` | a required section is absent |
| V107 | `truncated_input` | input ends before a declared length |
| V108 | `trailing_bytes` | bytes remain after the module |
| V109 | `invalid_utf8` | a string is not valid UTF-8 |
| V110 | `invalid_string_length` | a string length is inconsistent |
| V111 | `invalid_integer_encoding` | a binary integer is not canonical, including an `i1` byte other than 0 or 1 or a boolean other than 0 or 1 |
| V112 | `invalid_float_encoding` | a float bit pattern is malformed or a float width code is invalid |
| V113 | `invalid_module_name` | module name is not a valid identifier |
| V114 | `invalid_flag` | unknown or inconsistent header or section flag |
| V115 | `invalid_target_descriptor` | target descriptor is missing or malformed |
| V116 | `invalid_feature` | unknown, unsupported, duplicate, or missing required feature name |
| V117 | `input_too_large` | encoded or decoded input exceeds a limit |
| V118 | `too_many_sections` | section count exceeds the limit |
| V119 | `invalid_section_length` | a section length or its alignment padding is inconsistent |

The V2xx namespace covers names and symbols, the V3xx namespace covers types
and layout, the V4xx namespace covers CFG, SSA, and dominance, the V5xx
namespace covers instructions and operands, the V6xx namespace covers memory,
state, and effects, the V7xx namespace covers target and ABI checks, and the
V8xx namespace covers limits and resources. The complete tables are in
[MASTER-LEDGER.md](../MASTER-LEDGER.md) and in
`04-verification/static-verifier.md`. The wire-format reader emits V1xx for
container and decoding errors, V8xx for limits, and the specific namespace
code for a semantic error after decoding. A decoder error precedes a semantic
error on the same construct.

## 20. Round-trip properties

Let `parse_text` be the text reader, `write_text` the canonical text writer,
`parse_binary` the binary reader, and `write_binary` the canonical binary
writer. The following properties hold for every module value `M` that passes
the verifier.

1. `parse_binary(write_binary(M)) = M`.
2. `write_binary(parse_binary(write_binary(M))) = write_binary(M)`.
3. `write_text(parse_text(write_text(M))) = write_text(M)`.
4. `write_binary(parse_text(write_text(M))) = write_binary(M)`.
5. `write_text(parse_binary(write_binary(M))) = write_text(M)`.

The equality in properties 1 and 4 is equality of module values: names,
declaration order, block order, instruction order, field and variant order,
types, attributes, and constants. The equality in properties 2, 3, and 5 is
byte or token equality.

The canonical writers normalize the following input differences:

- whitespace and comments;
- the `bool` spelling of `i1`;
- hexadecimal and negative integer spellings;
- decimal floating-point spellings;
- effect token order;
- effect row item and tail order;
- row binder and allowance order;
- module feature order, target feature order, calling convention order,
  address space order, export order, and switch case order;
- declaration order of effect, region, exception, thread-local, dynamic, and
  dispatch declarations;
- the `requires` feature order and the fast-math flag order;
- a function signature parameter label that differs from the entry block
  label;
- an explicit result type on `addr_of`;
- a present optional section with zero entries.
- an explicit `wasm_profile none` on a non-Wasm target, which is normalized to
  an absent `wasm_profile`.

The canonical writers preserve the following semantic content:

- the module name and the module feature set;
- the target descriptor, including the target triple, endianness, pointer
  width, target features, address spaces, calling conventions, alignments,
  object format, relocation model, code model, freestanding flag, dynamic
  linking, dynamic loader, symbol versioning, unwind model, GC model, debug
  model, feature dispatch, wasm profile, component block, and board block;
- the memory profile;
- type aliases, their names, and their declaration order;
- sync declarations, globals, imports, functions, exports, effect declarations,
  region declarations, exception declarations, thread-local declarations,
  dynamic import and export declarations, dispatch declarations, and debug
  records;
- function signatures, effect rows, row binders, allowances, `requires` and
  `unwind` attributes, calling conventions, inline kinds, resource contracts,
  block labels, block parameters, instruction order, result order, value
  labels, and all instruction operands;
- the entry block as the first block;
- the state and region token parameters and results in the order fixed by
  type-system section 10.5.

## 21. Worked example

The following module is a valid Wire v1 module. It has no state effects, no
memory operations, one function, and one export.

```
module @demo {
  features { "coda.v1.core" }
  target {
    triple "x86_64-unknown-linux-gnu"
    endian little
    pointer_width 64
    features { "sse2" }
    address_spaces {
      address_space 0 generic 64 little,
      address_space 1 stack 64 little,
      address_space 2 heap 64 little,
      address_space 3 global 64 little,
      address_space 4 function 64 little,
      address_space 5 constant 64 little,
      address_space 6 thread_local 64 little,
      address_space 7 device 64 little
    }
    calling_conventions { coda, c, sysv64 }
    stack_alignment 16
    max_alignment 64
    object_format elf64
    reloc_model static
    code_model small
    freestanding false
    dynamic_linking both
    dynamic_loader elf
    symbol_versioning elf
    unwind_model itanium
    gc_model tracing
    debug_model dwarf
    feature_dispatch function
  }
  memory_profile @single_thread {
    model single_thread
    allow_atomics false
    allow_mmio false
    allow_volatile false
    thread_scope thread
  }
  fn @main(%x: i32) -> (i32) cc c effects { } inline normal {
    ^entry(%x: i32):
      %r = const i32 42
      return %r
  }
  export @main
}
```

The canonical binary encoding has five sections: module, target, memory
profile, functions, and exports. The header is 24 bytes. The section table
follows section 9; the module, target, and memory profile sections are required,
and the function and export sections are present because the module has one
function and one export. The target section carries the complete descriptor of
section 12.2, including the dynamic, unwind, GC, debug, and feature-dispatch
fields and the optional component and board blocks; the worked target has no
component or board block, so both presence flags are 0.

The function section contains one function record. The record begins with the
name `main`, an empty row-binder list, the calling convention `c`, an empty
effect row, the inline kind `normal`, a `requires` presence flag 0, an `unwind`
pad presence flag 0, and a resource mask 0. It then carries one parameter of
type `i32`, one result of type `i32`, and one block `entry` with one parameter
`x` of type `i32`. The instruction is `const i32 42`: opcode 0, one result `r`
of type `i32`, the type operand `i32`, and an integer literal with width code
3 and value `2A 00 00 00`. The terminator is `return` with one value operand,
value index 1. Value index 0 is the function parameter `x`; value index 1 is
the result `r`. The reader checks the value index against the function value
table and the SSA rules in [cfg-and-ssa.md](cfg-and-ssa.md).

The export section contains one export named `main` with kind 1 (function) and
index 0. The canonical text writer reproduces the module text with the same
names, order, and attributes. The canonical binary writer emits the sections in
the order of section 15 and pads each payload to an 8-byte boundary.
