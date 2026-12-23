# Coda cookbook: negative verifier examples

This file is part of the Coda Wire v1 cookbook. It is a catalogue of
complete invalid inputs and their corrected forms. Every invalid v1 module
is a complete module with valid features, target descriptor, memory
profile, declarations, and function structure except for the one
violation named in the example. Every corrected v1 module is a complete
module that the v1 verifier accepts. Every invalid v0 input is a complete
JSON module (or, for P1, the complete malformed byte string) and every
corrected v0 input is a complete JSON module.
The V-code index in section 6 lists additional invalid constructs; each one
uses the same complete-module pattern as the examples before it.

The authoritative names, types, instructions, effects, trap codes, target
set, limits, and verifier error codes are in
[MASTER-LEDGER.md](../MASTER-LEDGER.md). The v1 diagnostic format and the
ten-stage check order are in
[static-verifier.md](../04-verification/static-verifier.md). The frozen v0
JSON format and its P1-P9 diagnostics are in
[normative-v0.md](../01-wire-v0/normative-v0.md). The migration policy is in
[v0-to-v1-migration.md](../01-wire-v0/v0-to-v1-migration.md).

## 1. The two diagnostic namespaces

Wire v0 keeps its JSON encoding, its v0 reader, its P1-P9 diagnostics, and
its raw v0 byte offsets. Wire v1 uses the V-code namespace and the v1 text or
binary offsets. The two namespaces are never mixed: a v0 rejection is never
reported with a V-code, and a v1 rejection is never reported with a P-code.
A v1 reader in v1 mode rejects a v0 JSON module; a v0 reader rejects a v1
text or binary module. Migration from v0 to v1 is an explicit operation
that supplies a target descriptor and a memory profile; it is not a reader
upgrade.

A v0 rejection has the form `P<reason>@<offset>` followed by LF, where the
reason is 1 through 9 and the offset is a zero-based byte position in the
original JSON input. A v1 rejection has the normative form
`V<code>@<offset>` on standard error, where the code is the decimal V-code
without leading zeros and the offset is a zero-based byte position in the
exact input buffer. The v1 verifier may append `key=value` fields after the
offset, in the canonical order `name`, `function`, `block`, `instruction`,
`section`, `field`; only `V<code>@<offset>` is load-bearing. A rejection
is not a trap: it has no execution trace, no fuel charge, and no T-code.

The v1 verifier stops at the first failure in the ten-stage order of
static-verifier section 3. The stages are container framing (V100-V114,
V117-V119, V814), target and module contract (V115, V116, V319, V700-V705,
V708, V710, V712-V718, V720-V727, V731, V732, V734-V739), symbols (V200-V213, V216-V219, V709),
types and layout (V214, V215, V300-V318, V645-V651), function and block
structure (V400-V406, V808, V809), SSA and edge binding (V407-V414),
instruction operands and terminators (V415-V419, V500-V519, V633-V639,
V643, V644, V817, V818), effects and state (V600-V606, V624-V628,
V630-V632, V815), memory and target operations (V607-V623, V629,
V640-V642, V706, V707, V711, V719, V728-V730, V733), and final limit accounting (V800-V807,
V810-V813, V816, V819). The target-specific V728-V739 codes are reported by
the stage 1 target metadata checks (V731, V732, V734-V739) and the stage 8
GC, unwind, component, and dynamic symbol checks (V728-V730, V733). V813 and V816 can also
be reported in stage 0 when a
length or count field exceeds its representation or limit while the object is
being read. V819 is reserved and v1 does not emit it for the limits in
section 4.
The examples are constructed so that the named violation is the first
failure in this order.

The offset in each example is the first byte of the smallest token that
establishes the failure. A token failure is reported at the first byte of
the token; a failure established when a declaration closes is reported at
the closing delimiter; a failure established at the end of the input is
reported at the input length. The offsets below are exact for the text
shown in each code block, including the compact whitespace and the exact
spelling shown, because offsets count the input bytes.

## 2. Wire v0 P-code examples

The v0 examples use the frozen JSON schema. The input is one JSON object
with the fields `version`, `exports`, and `functions`; each function object
has `name`, `args`, `body`, and `ret`. The v0 reader checks the whole
module before execution. The offsets are raw JSON byte positions.

### P1

Invalid input:

```json
{"version":0,"exports":["main"],"functions":[{"name":"main","args":1,"body":[["add",0,0]],"ret":1}]
```

Expected diagnostic: `P1@99`. The JSON object is missing its final closing brace. The v0 reader reaches end of input before the module closes and reports P1 at the input length, which is one past the last byte.

Corrected input:

```json
{"version":0,"exports":["main"],"functions":[{"name":"main","args":1,"body":[["add",0,0]],"ret":1}]}
```

The corrected input is accepted by the v0 reader. The corrected module preserves the intended function and export, removes the single violation, and stays within the v0 limits.

### P2

Invalid input:

```json
{"version":0,"exports":["main"],"functions":[{"name":"Main","args":1,"body":[["add",0,0]],"ret":1}]}
```

Expected diagnostic: `P2@54`. The function name `Main` starts with an uppercase letter. Names must match `[a-z][a-z_0-9]{0,95}`; the first offending byte is the `M`.

Corrected input:

```json
{"version":0,"exports":["main"],"functions":[{"name":"main","args":1,"body":[["add",0,0]],"ret":1}]}
```

The corrected input is accepted by the v0 reader. The corrected module preserves the intended function and export, removes the single violation, and stays within the v0 limits.

### P3

Invalid input:

```json
{"version":0,"exports":["f"],"functions":[{"name":"f","args":1,"body":[["const",2147483648]],"ret":1}]}
```

Expected diagnostic: `P3@80`. The `const` literal `2147483648` is outside the signed i32 domain. The v0 reader reports P3 at the start of the number.

Corrected input:

```json
{"version":0,"exports":["f"],"functions":[{"name":"f","args":1,"body":[["const",0]],"ret":1}]}
```

The corrected input is accepted by the v0 reader. The corrected module preserves the intended function and export, removes the single violation, and stays within the v0 limits.

### P4

Invalid input:

```json
{"version":0,"exports":["main"],"functions":[{"name":"main","args":1,"body":[["add",0,0]],"ret":1,"extra":1}]}
```

Expected diagnostic: `P4@98`. The function object has an unknown field `extra`. The v0 reader reports P4 at the opening quote of the field key.

Corrected input:

```json
{"version":0,"exports":["main"],"functions":[{"name":"main","args":1,"body":[["add",0,0]],"ret":1}]}
```

The corrected input is accepted by the v0 reader. The corrected module preserves the intended function and export, removes the single violation, and stays within the v0 limits.

### P5

Invalid input:

```json
{"version":0,"exports":["main"],"functions":[{"name":"main","args":1,"body":[["add",0,0]],"ret":1},{"name":"main","args":1,"body":[["add",0,0]],"ret":1}]}
```

Expected diagnostic: `P5@151`. Two functions are declared with the same decoded name `main`. The v0 reader reports P5 at the closing brace of the later function object.

Corrected input:

```json
{"version":0,"exports":["main"],"functions":[{"name":"main","args":1,"body":[["add",0,0]],"ret":1},{"name":"other","args":1,"body":[["add",0,0]],"ret":1}]}
```

The corrected input is accepted by the v0 reader. The corrected module preserves the intended function and export, removes the single violation, and stays within the v0 limits.

### P6

Invalid input:

```json
{"version":0,"exports":["caller"],"functions":[{"name":"caller","args":0,"body":[["call","callee"]],"ret":0},{"name":"callee","args":1,"body":[],"ret":0}]}
```

Expected diagnostic: `P6@97`. The call to `callee` supplies zero arguments and the callee declares arity 1. The v0 reader reports P6 at the closing bracket of the call array.

Corrected input:

```json
{"version":0,"exports":["caller"],"functions":[{"name":"caller","args":0,"body":[["const",7],["call","callee",0]],"ret":1},{"name":"callee","args":1,"body":[],"ret":0}]}
```

The corrected input is accepted by the v0 reader. The corrected module preserves the intended function and export, removes the single violation, and stays within the v0 limits.

### P7

Invalid input:

```json
{"version":0,"exports":["f"],"functions":[{"name":"f","args":1,"body":[["add",0,1]],"ret":1}]}
```

Expected diagnostic: `P7@91`. The function has one argument (value 0). The `add` operand 1 refers to the result of the same instruction (value 1), which is not available before the instruction. The v0 reader records a required arity of 2 and reports P7 at the function closing brace.

Corrected input:

```json
{"version":0,"exports":["f"],"functions":[{"name":"f","args":1,"body":[["add",0,0]],"ret":1}]}
```

The corrected input is accepted by the v0 reader. The corrected module preserves the intended function and export, removes the single violation, and stays within the v0 limits.

### P8

Invalid input:

```json
{"version":0,"exports":["f"],"functions":[{"name":"f","args":1,"body":[["xor",0,0]],"ret":0}]}
```

Expected diagnostic: `P8@73`. `xor` is not a v0 instruction. The v0 reader reports P8 at the first character of the instruction name.

Corrected input:

```json
{"version":0,"exports":["f"],"functions":[{"name":"f","args":1,"body":[["add",0,0]],"ret":1}]}
```

The corrected input is accepted by the v0 reader. The corrected module preserves the intended function and export, removes the single violation, and stays within the v0 limits.

### P9: limit diagnostics

P9 is the v0 limit code. The complete P9 inputs are constructed by
repeating the relevant object until the limit is exceeded; the report point
is the first object that exceeds the limit. The three P9 conditions are:

| Limit | Construction | Report point |
| --- | --- | --- |
| Functions per module | A module with 10,001 function objects, each with a distinct valid name and a valid body and `ret`. | The opening brace of the 10,001st function. |
| Instructions per function | A function with 10,001 instruction arrays; the first 10,000 define values and the function has a valid `ret`. | The opening bracket of the 10,001st instruction. |
| Distinct names | A module whose declarations, calls, and exports mention 10,001 distinct valid names. | The first character of the 10,001st name, or the backslash if the name begins with an escape. |

For example, the instruction-limit input is the complete JSON module with one
function whose `body` is 10,001 copies of `["const",0]` and whose `ret` is
valid for the first 10,000 instructions. The 10,001st `[` is the report
point. The function-limit input is the complete JSON module with 10,001
function objects with distinct names. The name-limit input is the complete
JSON module whose declarations, calls, and exports contain 10,001 distinct
valid names. The v0 reader reports the first P9 failure in input order; a
name that appears only in a call or an export counts toward the distinct-name
limit.

## 3. Wire v1 V-code examples

Each v1 example is a complete module. The target descriptor, feature set,
memory profile, function signature, entry block, and terminator structure
are valid except for the named violation. The corrected module is complete
and is accepted by the v1 verifier. The expected diagnostic is the first
failure in the v1 check order. The offset is the first byte of the token
that establishes the failure in the exact text shown.

### V300: unknown type constructor

Invalid module:

```text
module @neg {
  features { "coda.v1.core" }
  target { triple "x86_64-unknown-linux-gnu" endian little pointer_width 64 features { "sse2" } address_spaces { address_space 0 generic 64 little, address_space 1 stack 64 little, address_space 2 heap 64 little, address_space 3 global 64 little, address_space 4 function 64 little, address_space 5 constant 64 little, address_space 6 thread_local 64 little, address_space 7 device 64 little } calling_conventions { coda, c, sysv64 } stack_alignment 16 max_alignment 64 object_format elf64 reloc_model static code_model small freestanding false dynamic_linking none dynamic_loader none symbol_versioning elf unwind_model itanium gc_model tracing debug_model dwarf feature_dispatch function }
  memory_profile @single_thread { model single_thread allow_atomics false allow_mmio false allow_volatile false thread_scope thread }
  type @bad = tensor 4 i32
}
```

Expected diagnostic: `V300@884`. The verifier reports V300 at the type token. `tensor` is not a type constructor in the closed v1 type set. `vector<T, N>` is a v1 type selected by `coda.v1.simd`; a module that uses a vector without that feature is rejected with V116, not V300.

Corrected module:

```text
module @neg {
  features { "coda.v1.core" }
  target { triple "x86_64-unknown-linux-gnu" endian little pointer_width 64 features { "sse2" } address_spaces { address_space 0 generic 64 little, address_space 1 stack 64 little, address_space 2 heap 64 little, address_space 3 global 64 little, address_space 4 function 64 little, address_space 5 constant 64 little, address_space 6 thread_local 64 little, address_space 7 device 64 little } calling_conventions { coda, c, sysv64 } stack_alignment 16 max_alignment 64 object_format elf64 reloc_model static code_model small freestanding false dynamic_linking none dynamic_loader none symbol_versioning elf unwind_model itanium gc_model tracing debug_model dwarf feature_dispatch function }
  memory_profile @single_thread { model single_thread allow_atomics false allow_mmio false allow_volatile false thread_scope thread }
  type @bad = array 4 i32
}
```

The corrected module verifies. The corrected type uses the closed `array` constructor.

### V302: array length out of range

Invalid module:

```text
module @neg {
  features { "coda.v1.core" }
  target { triple "x86_64-unknown-linux-gnu" endian little pointer_width 64 features { "sse2" } address_spaces { address_space 0 generic 64 little, address_space 1 stack 64 little, address_space 2 heap 64 little, address_space 3 global 64 little, address_space 4 function 64 little, address_space 5 constant 64 little, address_space 6 thread_local 64 little, address_space 7 device 64 little } calling_conventions { coda, c, sysv64 } stack_alignment 16 max_alignment 64 object_format elf64 reloc_model static code_model small freestanding false dynamic_linking none dynamic_loader none symbol_versioning elf unwind_model itanium gc_model tracing debug_model dwarf feature_dispatch function }
  memory_profile @single_thread { model single_thread allow_atomics false allow_mmio false allow_volatile false thread_scope thread }
  type @bad = array 4294967296 i32
}
```

Expected diagnostic: `V302@890`. The verifier reports V302 at the array length. The array length is an unsigned 32-bit integer; 4294967296 exceeds the maximum 4294967295.

Corrected module:

```text
module @neg {
  features { "coda.v1.core" }
  target { triple "x86_64-unknown-linux-gnu" endian little pointer_width 64 features { "sse2" } address_spaces { address_space 0 generic 64 little, address_space 1 stack 64 little, address_space 2 heap 64 little, address_space 3 global 64 little, address_space 4 function 64 little, address_space 5 constant 64 little, address_space 6 thread_local 64 little, address_space 7 device 64 little } calling_conventions { coda, c, sysv64 } stack_alignment 16 max_alignment 64 object_format elf64 reloc_model static code_model small freestanding false dynamic_linking none dynamic_loader none symbol_versioning elf unwind_model itanium gc_model tracing debug_model dwarf feature_dispatch function }
  memory_profile @single_thread { model single_thread allow_atomics false allow_mmio false allow_volatile false thread_scope thread }
  type @bad = array 4 i32
}
```

The corrected module verifies. The corrected length 4 is in range.

### V310: linear state in an aggregate

Invalid module:

```text
module @neg {
  features { "coda.v1.core", "coda.v1.memory" }
  target { triple "x86_64-unknown-linux-gnu" endian little pointer_width 64 features { "sse2" } address_spaces { address_space 0 generic 64 little, address_space 1 stack 64 little, address_space 2 heap 64 little, address_space 3 global 64 little, address_space 4 function 64 little, address_space 5 constant 64 little, address_space 6 thread_local 64 little, address_space 7 device 64 little } calling_conventions { coda, c, sysv64 } stack_alignment 16 max_alignment 64 object_format elf64 reloc_model static code_model small freestanding false dynamic_linking none dynamic_loader none symbol_versioning elf unwind_model itanium gc_model tracing debug_model dwarf feature_dispatch function }
  memory_profile @single_thread { model single_thread allow_atomics false allow_mmio false allow_volatile false thread_scope thread }
  type @bad = struct { @s: state }
}
```

Expected diagnostic: `V310@915`. The verifier reports V310 at the type placement. `state` is a linear type and may not be a struct field; the corresponding V629 code also applies to the placement.

Corrected module:

```text
module @neg {
  features { "coda.v1.core" }
  target { triple "x86_64-unknown-linux-gnu" endian little pointer_width 64 features { "sse2" } address_spaces { address_space 0 generic 64 little, address_space 1 stack 64 little, address_space 2 heap 64 little, address_space 3 global 64 little, address_space 4 function 64 little, address_space 5 constant 64 little, address_space 6 thread_local 64 little, address_space 7 device 64 little } calling_conventions { coda, c, sysv64 } stack_alignment 16 max_alignment 64 object_format elf64 reloc_model static code_model small freestanding false dynamic_linking none dynamic_loader none symbol_versioning elf unwind_model itanium gc_model tracing debug_model dwarf feature_dispatch function }
  memory_profile @single_thread { model single_thread allow_atomics false allow_mmio false allow_volatile false thread_scope thread }
  type @bad = struct { @s: i32 }
}
```

The corrected module verifies. The corrected struct uses `i32`, which is a first-class field type.

### V314: unit parameter

Invalid module:

```text
module @neg {
  features { "coda.v1.core" }
  target { triple "x86_64-unknown-linux-gnu" endian little pointer_width 64 features { "sse2" } address_spaces { address_space 0 generic 64 little, address_space 1 stack 64 little, address_space 2 heap 64 little, address_space 3 global 64 little, address_space 4 function 64 little, address_space 5 constant 64 little, address_space 6 thread_local 64 little, address_space 7 device 64 little } calling_conventions { coda, c, sysv64 } stack_alignment 16 max_alignment 64 object_format elf64 reloc_model static code_model small freestanding false dynamic_linking none dynamic_loader none symbol_versioning elf unwind_model itanium gc_model tracing debug_model dwarf feature_dispatch function }
  memory_profile @single_thread { model single_thread allow_atomics false allow_mmio false allow_volatile false thread_scope thread }
  fn @f(%x: unit) -> (i32) cc c effects { } inline normal {
    ^entry(%x: unit):
      %z = const i32 0
      return %z
  }
}
```

Expected diagnostic: `V314@882`. The verifier reports V314 at the parameter type. `unit` is not a valid function parameter type.

Corrected module:

```text
module @neg {
  features { "coda.v1.core" }
  target { triple "x86_64-unknown-linux-gnu" endian little pointer_width 64 features { "sse2" } address_spaces { address_space 0 generic 64 little, address_space 1 stack 64 little, address_space 2 heap 64 little, address_space 3 global 64 little, address_space 4 function 64 little, address_space 5 constant 64 little, address_space 6 thread_local 64 little, address_space 7 device 64 little } calling_conventions { coda, c, sysv64 } stack_alignment 16 max_alignment 64 object_format elf64 reloc_model static code_model small freestanding false dynamic_linking none dynamic_loader none symbol_versioning elf unwind_model itanium gc_model tracing debug_model dwarf feature_dispatch function }
  memory_profile @single_thread { model single_thread allow_atomics false allow_mmio false allow_volatile false thread_scope thread }
  fn @f(%x: i32) -> (i32) cc c effects { } inline normal {
    ^entry(%x: i32):
      %z = const i32 0
      return %z
  }
}
```

The corrected module verifies. The corrected function uses `i32` in the signature and the entry block.

### V316: state effect without a state token

Invalid module:

```text
module @neg {
  features { "coda.v1.core", "coda.v1.memory" }
  target { triple "x86_64-unknown-linux-gnu" endian little pointer_width 64 features { "sse2" } address_spaces { address_space 0 generic 64 little, address_space 1 stack 64 little, address_space 2 heap 64 little, address_space 3 global 64 little, address_space 4 function 64 little, address_space 5 constant 64 little, address_space 6 thread_local 64 little, address_space 7 device 64 little } calling_conventions { coda, c, sysv64 } stack_alignment 16 max_alignment 64 object_format elf64 reloc_model static code_model small freestanding false dynamic_linking none dynamic_loader none symbol_versioning elf unwind_model itanium gc_model tracing debug_model dwarf feature_dispatch function }
  memory_profile @single_thread { model single_thread allow_atomics false allow_mmio false allow_volatile false thread_scope thread }
  fn @f(%x: i32) -> (i32) cc c effects { read } inline normal {
    ^entry(%x: i32):
      return %x
  }
}
```

Expected diagnostic: `V316@929`. The verifier reports V316 at the effect token. A function with a state effect must have a `state` parameter first and a `state` result last; the signature has neither.

Corrected module:

```text
module @neg {
  features { "coda.v1.core", "coda.v1.memory" }
  target { triple "x86_64-unknown-linux-gnu" endian little pointer_width 64 features { "sse2" } address_spaces { address_space 0 generic 64 little, address_space 1 stack 64 little, address_space 2 heap 64 little, address_space 3 global 64 little, address_space 4 function 64 little, address_space 5 constant 64 little, address_space 6 thread_local 64 little, address_space 7 device 64 little } calling_conventions { coda, c, sysv64 } stack_alignment 16 max_alignment 64 object_format elf64 reloc_model static code_model small freestanding false dynamic_linking none dynamic_loader none symbol_versioning elf unwind_model itanium gc_model tracing debug_model dwarf feature_dispatch function }
  memory_profile @single_thread { model single_thread allow_atomics false allow_mmio false allow_volatile false thread_scope thread }
  fn @f(%x: i32) -> (i32) cc c effects { } inline normal {
    ^entry(%x: i32):
      return %x
  }
}
```

The corrected module verifies. The corrected function declares no state effect and has no state token.

### V318: invalid trap code

Invalid module:

```text
module @neg {
  features { "coda.v1.core" }
  target { triple "x86_64-unknown-linux-gnu" endian little pointer_width 64 features { "sse2" } address_spaces { address_space 0 generic 64 little, address_space 1 stack 64 little, address_space 2 heap 64 little, address_space 3 global 64 little, address_space 4 function 64 little, address_space 5 constant 64 little, address_space 6 thread_local 64 little, address_space 7 device 64 little } calling_conventions { coda, c, sysv64 } stack_alignment 16 max_alignment 64 object_format elf64 reloc_model static code_model small freestanding false dynamic_linking none dynamic_loader none symbol_versioning elf unwind_model itanium gc_model tracing debug_model dwarf feature_dispatch function }
  memory_profile @single_thread { model single_thread allow_atomics false allow_mmio false allow_volatile false thread_scope thread }
  fn @f() -> () cc c effects { trap } inline normal {
    ^entry():
      trap T99
  }
}
```

Expected diagnostic: `V318@949`. The verifier reports V318 at the trap code. Trap codes are the closed set T0 through T38, including the target-specific codes declared by the target descriptor; T99 is not in the set.

Corrected module:

```text
module @neg {
  features { "coda.v1.core" }
  target { triple "x86_64-unknown-linux-gnu" endian little pointer_width 64 features { "sse2" } address_spaces { address_space 0 generic 64 little, address_space 1 stack 64 little, address_space 2 heap 64 little, address_space 3 global 64 little, address_space 4 function 64 little, address_space 5 constant 64 little, address_space 6 thread_local 64 little, address_space 7 device 64 little } calling_conventions { coda, c, sysv64 } stack_alignment 16 max_alignment 64 object_format elf64 reloc_model static code_model small freestanding false dynamic_linking none dynamic_loader none symbol_versioning elf unwind_model itanium gc_model tracing debug_model dwarf feature_dispatch function }
  memory_profile @single_thread { model single_thread allow_atomics false allow_mmio false allow_volatile false thread_scope thread }
  fn @f() -> () cc c effects { trap } inline normal {
    ^entry():
      trap T1
  }
}
```

The corrected module verifies. The corrected terminator uses T1.

### V408: duplicate value name across blocks

Invalid module:

```text
module @neg {
  features { "coda.v1.core" }
  target { triple "x86_64-unknown-linux-gnu" endian little pointer_width 64 features { "sse2" } address_spaces { address_space 0 generic 64 little, address_space 1 stack 64 little, address_space 2 heap 64 little, address_space 3 global 64 little, address_space 4 function 64 little, address_space 5 constant 64 little, address_space 6 thread_local 64 little, address_space 7 device 64 little } calling_conventions { coda, c, sysv64 } stack_alignment 16 max_alignment 64 object_format elf64 reloc_model static code_model small freestanding false dynamic_linking none dynamic_loader none symbol_versioning elf unwind_model itanium gc_model tracing debug_model dwarf feature_dispatch function }
  memory_profile @single_thread { model single_thread allow_atomics false allow_mmio false allow_volatile false thread_scope thread }
  fn @f(%c: i1) -> (i32) cc c effects { } inline normal {
    ^entry(%c: i1):
      br %c, ^left(), ^right()
    ^left():
      %r = const i32 1
      return %r
    ^right():
      %r = const i32 2
      return %r
  }
}
```

Expected diagnostic: `V408@1051`. The verifier reports V408 at the second definition of `%r`. Local SSA value names are unique across the whole function. `%r` is defined in `^left` and again in `^right`; the second definition is a duplicate.

Corrected module:

```text
module @neg {
  features { "coda.v1.core" }
  target { triple "x86_64-unknown-linux-gnu" endian little pointer_width 64 features { "sse2" } address_spaces { address_space 0 generic 64 little, address_space 1 stack 64 little, address_space 2 heap 64 little, address_space 3 global 64 little, address_space 4 function 64 little, address_space 5 constant 64 little, address_space 6 thread_local 64 little, address_space 7 device 64 little } calling_conventions { coda, c, sysv64 } stack_alignment 16 max_alignment 64 object_format elf64 reloc_model static code_model small freestanding false dynamic_linking none dynamic_loader none symbol_versioning elf unwind_model itanium gc_model tracing debug_model dwarf feature_dispatch function }
  memory_profile @single_thread { model single_thread allow_atomics false allow_mmio false allow_volatile false thread_scope thread }
  fn @f(%c: i1) -> (i32) cc c effects { } inline normal {
    ^entry(%c: i1):
      br %c, ^left(), ^right()
    ^left():
      %l = const i32 1
      return %l
    ^right():
      %r = const i32 2
      return %r
  }
}
```

The corrected module verifies. The corrected function uses distinct names `%l` and `%r`.

### V410: dominance violation

Invalid module:

```text
module @neg {
  features { "coda.v1.core" }
  target { triple "x86_64-unknown-linux-gnu" endian little pointer_width 64 features { "sse2" } address_spaces { address_space 0 generic 64 little, address_space 1 stack 64 little, address_space 2 heap 64 little, address_space 3 global 64 little, address_space 4 function 64 little, address_space 5 constant 64 little, address_space 6 thread_local 64 little, address_space 7 device 64 little } calling_conventions { coda, c, sysv64 } stack_alignment 16 max_alignment 64 object_format elf64 reloc_model static code_model small freestanding false dynamic_linking none dynamic_loader none symbol_versioning elf unwind_model itanium gc_model tracing debug_model dwarf feature_dispatch function }
  memory_profile @single_thread { model single_thread allow_atomics false allow_mmio false allow_volatile false thread_scope thread }
  fn @f(%c: i1) -> (i32) cc c effects { } inline normal {
    ^entry(%c: i1):
      br %c, ^left(), ^right()
    ^left():
      %lv = const i32 1
      jmp ^join()
    ^right():
      %rv = const i32 2
      jmp ^join()
    ^join():
      return %lv
  }
}
```

Expected diagnostic: `V410@1116`. The verifier reports V410 at the use of `%lv`. `%lv` is defined in `^left`, which does not dominate `^join`: a path from the entry reaches `^join` through `^right` without passing through `^left`.

Corrected module:

```text
module @neg {
  features { "coda.v1.core" }
  target { triple "x86_64-unknown-linux-gnu" endian little pointer_width 64 features { "sse2" } address_spaces { address_space 0 generic 64 little, address_space 1 stack 64 little, address_space 2 heap 64 little, address_space 3 global 64 little, address_space 4 function 64 little, address_space 5 constant 64 little, address_space 6 thread_local 64 little, address_space 7 device 64 little } calling_conventions { coda, c, sysv64 } stack_alignment 16 max_alignment 64 object_format elf64 reloc_model static code_model small freestanding false dynamic_linking none dynamic_loader none symbol_versioning elf unwind_model itanium gc_model tracing debug_model dwarf feature_dispatch function }
  memory_profile @single_thread { model single_thread allow_atomics false allow_mmio false allow_volatile false thread_scope thread }
  fn @f(%c: i1) -> (i32) cc c effects { } inline normal {
    ^entry(%c: i1):
      br %c, ^left(), ^right()
    ^left():
      %lv = const i32 1
      jmp ^join(%lv)
    ^right():
      %rv = const i32 2
      jmp ^join(%rv)
    ^join(%jv: i32):
      return %jv
  }
}
```

The corrected module verifies. The corrected join has an `i32` block parameter and both edges pass an argument.

### V412: edge arity mismatch

Invalid module:

```text
module @neg {
  features { "coda.v1.core" }
  target { triple "x86_64-unknown-linux-gnu" endian little pointer_width 64 features { "sse2" } address_spaces { address_space 0 generic 64 little, address_space 1 stack 64 little, address_space 2 heap 64 little, address_space 3 global 64 little, address_space 4 function 64 little, address_space 5 constant 64 little, address_space 6 thread_local 64 little, address_space 7 device 64 little } calling_conventions { coda, c, sysv64 } stack_alignment 16 max_alignment 64 object_format elf64 reloc_model static code_model small freestanding false dynamic_linking none dynamic_loader none symbol_versioning elf unwind_model itanium gc_model tracing debug_model dwarf feature_dispatch function }
  memory_profile @single_thread { model single_thread allow_atomics false allow_mmio false allow_volatile false thread_scope thread }
  fn @f(%x: i32) -> (i32) cc c effects { } inline normal {
    ^entry(%x: i32):
      jmp ^target()
    ^target(%v: i32):
      return %v
  }
}
```

Expected diagnostic: `V412@967`. The verifier reports V412 at the edge argument list. The edge has zero arguments and `^target` has one `i32` parameter.

Corrected module:

```text
module @neg {
  features { "coda.v1.core" }
  target { triple "x86_64-unknown-linux-gnu" endian little pointer_width 64 features { "sse2" } address_spaces { address_space 0 generic 64 little, address_space 1 stack 64 little, address_space 2 heap 64 little, address_space 3 global 64 little, address_space 4 function 64 little, address_space 5 constant 64 little, address_space 6 thread_local 64 little, address_space 7 device 64 little } calling_conventions { coda, c, sysv64 } stack_alignment 16 max_alignment 64 object_format elf64 reloc_model static code_model small freestanding false dynamic_linking none dynamic_loader none symbol_versioning elf unwind_model itanium gc_model tracing debug_model dwarf feature_dispatch function }
  memory_profile @single_thread { model single_thread allow_atomics false allow_mmio false allow_volatile false thread_scope thread }
  fn @f(%x: i32) -> (i32) cc c effects { } inline normal {
    ^entry(%x: i32):
      jmp ^target(%x)
    ^target(%v: i32):
      return %v
  }
}
```

The corrected module verifies. The corrected edge supplies `%x`.

### V403: block without a terminator

Invalid module:

```text
module @neg {
  features { "coda.v1.core" }
  target { triple "x86_64-unknown-linux-gnu" endian little pointer_width 64 features { "sse2" } address_spaces { address_space 0 generic 64 little, address_space 1 stack 64 little, address_space 2 heap 64 little, address_space 3 global 64 little, address_space 4 function 64 little, address_space 5 constant 64 little, address_space 6 thread_local 64 little, address_space 7 device 64 little } calling_conventions { coda, c, sysv64 } stack_alignment 16 max_alignment 64 object_format elf64 reloc_model static code_model small freestanding false dynamic_linking none dynamic_loader none symbol_versioning elf unwind_model itanium gc_model tracing debug_model dwarf feature_dispatch function }
  memory_profile @single_thread { model single_thread allow_atomics false allow_mmio false allow_volatile false thread_scope thread }
  fn @f(%x: i32) -> (i32) cc c effects { } inline normal {
    ^entry(%x: i32):
      %r = const i32 0
    ^next():
      return %x
  }
}
```

Expected diagnostic: `V403@977`. The verifier reports V403 at the block close. `^entry` has an instruction but no terminator. The block close is the start of the next block label.

Corrected module:

```text
module @neg {
  features { "coda.v1.core" }
  target { triple "x86_64-unknown-linux-gnu" endian little pointer_width 64 features { "sse2" } address_spaces { address_space 0 generic 64 little, address_space 1 stack 64 little, address_space 2 heap 64 little, address_space 3 global 64 little, address_space 4 function 64 little, address_space 5 constant 64 little, address_space 6 thread_local 64 little, address_space 7 device 64 little } calling_conventions { coda, c, sysv64 } stack_alignment 16 max_alignment 64 object_format elf64 reloc_model static code_model small freestanding false dynamic_linking none dynamic_loader none symbol_versioning elf unwind_model itanium gc_model tracing debug_model dwarf feature_dispatch function }
  memory_profile @single_thread { model single_thread allow_atomics false allow_mmio false allow_volatile false thread_scope thread }
  fn @f(%x: i32) -> (i32) cc c effects { } inline normal {
    ^entry(%x: i32):
      %r = const i32 0
      jmp ^next()
    ^next():
      return %x
  }
}
```

The corrected module verifies. The corrected entry block jumps to `^next`, and every block ends with one terminator.

### V418: switch without a default

Invalid module:

```text
module @neg {
  features { "coda.v1.core" }
  target { triple "x86_64-unknown-linux-gnu" endian little pointer_width 64 features { "sse2" } address_spaces { address_space 0 generic 64 little, address_space 1 stack 64 little, address_space 2 heap 64 little, address_space 3 global 64 little, address_space 4 function 64 little, address_space 5 constant 64 little, address_space 6 thread_local 64 little, address_space 7 device 64 little } calling_conventions { coda, c, sysv64 } stack_alignment 16 max_alignment 64 object_format elf64 reloc_model static code_model small freestanding false dynamic_linking none dynamic_loader none symbol_versioning elf unwind_model itanium gc_model tracing debug_model dwarf feature_dispatch function }
  memory_profile @single_thread { model single_thread allow_atomics false allow_mmio false allow_volatile false thread_scope thread }
  fn @f(%tag: i32) -> (i32) cc c effects { } inline normal {
    ^entry(%tag: i32):
      switch i32 %tag, case 0 ^zero()
    ^zero():
      %z = const i32 10
      return %z
  }
}
```

Expected diagnostic: `V418@960`. The verifier reports V418 at the `switch` token. A switch requires a default edge.

Corrected module:

```text
module @neg {
  features { "coda.v1.core" }
  target { triple "x86_64-unknown-linux-gnu" endian little pointer_width 64 features { "sse2" } address_spaces { address_space 0 generic 64 little, address_space 1 stack 64 little, address_space 2 heap 64 little, address_space 3 global 64 little, address_space 4 function 64 little, address_space 5 constant 64 little, address_space 6 thread_local 64 little, address_space 7 device 64 little } calling_conventions { coda, c, sysv64 } stack_alignment 16 max_alignment 64 object_format elf64 reloc_model static code_model small freestanding false dynamic_linking none dynamic_loader none symbol_versioning elf unwind_model itanium gc_model tracing debug_model dwarf feature_dispatch function }
  memory_profile @single_thread { model single_thread allow_atomics false allow_mmio false allow_volatile false thread_scope thread }
  fn @f(%tag: i32) -> (i32) cc c effects { } inline normal {
    ^entry(%tag: i32):
      switch i32 %tag, default ^other(), case 0 ^zero()
    ^zero():
      %z = const i32 10
      return %z
    ^other():
      %q = const i32 30
      return %q
  }
}
```

The corrected module verifies. The corrected switch adds a default edge and an `^other` block.

### V600: missing state operand

Invalid module:

```text
module @neg {
  features { "coda.v1.core", "coda.v1.memory" }
  target { triple "x86_64-unknown-linux-gnu" endian little pointer_width 64 features { "sse2" } address_spaces { address_space 0 generic 64 little, address_space 1 stack 64 little, address_space 2 heap 64 little, address_space 3 global 64 little, address_space 4 function 64 little, address_space 5 constant 64 little, address_space 6 thread_local 64 little, address_space 7 device 64 little } calling_conventions { coda, c, sysv64 } stack_alignment 16 max_alignment 64 object_format elf64 reloc_model static code_model small freestanding false dynamic_linking none dynamic_loader none symbol_versioning elf unwind_model itanium gc_model tracing debug_model dwarf feature_dispatch function }
  memory_profile @single_thread { model single_thread allow_atomics false allow_mmio false allow_volatile false thread_scope thread }
  fn @f(%s: state, %p: ptr<2>) -> (i32, state) cc c effects { read, trap } inline normal {
    ^entry(%s: state, %p: ptr<2>):
      %v, %s1 = load i32, %p, align 4
      return %v, %s
  }
}
```

Expected diagnostic: `V600@1030`. The verifier reports V600 at the load instruction. The function has a state token and the `load` has a state effect, but the instruction has no `state` operand.

Corrected module:

```text
module @neg {
  features { "coda.v1.core", "coda.v1.memory" }
  target { triple "x86_64-unknown-linux-gnu" endian little pointer_width 64 features { "sse2" } address_spaces { address_space 0 generic 64 little, address_space 1 stack 64 little, address_space 2 heap 64 little, address_space 3 global 64 little, address_space 4 function 64 little, address_space 5 constant 64 little, address_space 6 thread_local 64 little, address_space 7 device 64 little } calling_conventions { coda, c, sysv64 } stack_alignment 16 max_alignment 64 object_format elf64 reloc_model static code_model small freestanding false dynamic_linking none dynamic_loader none symbol_versioning elf unwind_model itanium gc_model tracing debug_model dwarf feature_dispatch function }
  memory_profile @single_thread { model single_thread allow_atomics false allow_mmio false allow_volatile false thread_scope thread }
  fn @f(%s: state, %p: ptr<2>) -> (i32, state) cc c effects { read, trap } inline normal {
    ^entry(%s: state, %p: ptr<2>):
      %v, %s1 = load i32, %p, align 4, state %s
      return %v, %s1
  }
}
```

The corrected module verifies. The corrected load consumes `%s` and produces `%s1`; the return returns `%s1`.

### V601: unexpected state operand

Invalid module:

```text
module @neg {
  features { "coda.v1.core", "coda.v1.memory" }
  target { triple "x86_64-unknown-linux-gnu" endian little pointer_width 64 features { "sse2" } address_spaces { address_space 0 generic 64 little, address_space 1 stack 64 little, address_space 2 heap 64 little, address_space 3 global 64 little, address_space 4 function 64 little, address_space 5 constant 64 little, address_space 6 thread_local 64 little, address_space 7 device 64 little } calling_conventions { coda, c, sysv64 } stack_alignment 16 max_alignment 64 object_format elf64 reloc_model static code_model small freestanding false dynamic_linking none dynamic_loader none symbol_versioning elf unwind_model itanium gc_model tracing debug_model dwarf feature_dispatch function }
  memory_profile @single_thread { model single_thread allow_atomics false allow_mmio false allow_volatile false thread_scope thread }
  fn @f(%x: i32) -> (i32) cc c effects { trap } inline normal {
    ^entry(%x: i32):
      return %x
    ^dead(%s: state):
      trap T1, state %s
  }
}
```

Expected diagnostic: `V601@1026`. The verifier reports V601 at the state operand. The function has no state effects and no state token, so the `state %s` operand on the trap is unexpected.

Corrected module:

```text
module @neg {
  features { "coda.v1.core" }
  target { triple "x86_64-unknown-linux-gnu" endian little pointer_width 64 features { "sse2" } address_spaces { address_space 0 generic 64 little, address_space 1 stack 64 little, address_space 2 heap 64 little, address_space 3 global 64 little, address_space 4 function 64 little, address_space 5 constant 64 little, address_space 6 thread_local 64 little, address_space 7 device 64 little } calling_conventions { coda, c, sysv64 } stack_alignment 16 max_alignment 64 object_format elf64 reloc_model static code_model small freestanding false dynamic_linking none dynamic_loader none symbol_versioning elf unwind_model itanium gc_model tracing debug_model dwarf feature_dispatch function }
  memory_profile @single_thread { model single_thread allow_atomics false allow_mmio false allow_volatile false thread_scope thread }
  fn @f(%x: i32) -> (i32) cc c effects { trap } inline normal {
    ^entry(%x: i32):
      return %x
    ^dead():
      trap T1
  }
}
```

The corrected module verifies. The corrected trap has no state operand and the unreachable block has no state parameter.

### V602: state operand has the wrong type

Invalid module:

```text
module @neg {
  features { "coda.v1.core", "coda.v1.memory" }
  target { triple "x86_64-unknown-linux-gnu" endian little pointer_width 64 features { "sse2" } address_spaces { address_space 0 generic 64 little, address_space 1 stack 64 little, address_space 2 heap 64 little, address_space 3 global 64 little, address_space 4 function 64 little, address_space 5 constant 64 little, address_space 6 thread_local 64 little, address_space 7 device 64 little } calling_conventions { coda, c, sysv64 } stack_alignment 16 max_alignment 64 object_format elf64 reloc_model static code_model small freestanding false dynamic_linking none dynamic_loader none symbol_versioning elf unwind_model itanium gc_model tracing debug_model dwarf feature_dispatch function }
  memory_profile @single_thread { model single_thread allow_atomics false allow_mmio false allow_volatile false thread_scope thread }
  fn @f(%s: state, %p: ptr<2>, %x: i32) -> (i32, state) cc c effects { read, trap } inline normal {
    ^entry(%s: state, %p: ptr<2>, %x: i32):
      %v, %s1 = load i32, %p, align 4, state %x
      return %v, %s
  }
}
```

Expected diagnostic: `V602@1071`. The verifier reports V602 at the state operand. The load state operand `%x` has type `i32`, not `state`.

Corrected module:

```text
module @neg {
  features { "coda.v1.core", "coda.v1.memory" }
  target { triple "x86_64-unknown-linux-gnu" endian little pointer_width 64 features { "sse2" } address_spaces { address_space 0 generic 64 little, address_space 1 stack 64 little, address_space 2 heap 64 little, address_space 3 global 64 little, address_space 4 function 64 little, address_space 5 constant 64 little, address_space 6 thread_local 64 little, address_space 7 device 64 little } calling_conventions { coda, c, sysv64 } stack_alignment 16 max_alignment 64 object_format elf64 reloc_model static code_model small freestanding false dynamic_linking none dynamic_loader none symbol_versioning elf unwind_model itanium gc_model tracing debug_model dwarf feature_dispatch function }
  memory_profile @single_thread { model single_thread allow_atomics false allow_mmio false allow_volatile false thread_scope thread }
  fn @f(%s: state, %p: ptr<2>, %x: i32) -> (i32, state) cc c effects { read, trap } inline normal {
    ^entry(%s: state, %p: ptr<2>, %x: i32):
      %v, %s1 = load i32, %p, align 4, state %s
      return %v, %s1
  }
}
```

The corrected module verifies. The corrected load uses the state parameter `%s` and returns the state result `%s1`.

### V604: state used twice on one path

Invalid module:

```text
module @neg {
  features { "coda.v1.core", "coda.v1.memory" }
  target { triple "x86_64-unknown-linux-gnu" endian little pointer_width 64 features { "sse2" } address_spaces { address_space 0 generic 64 little, address_space 1 stack 64 little, address_space 2 heap 64 little, address_space 3 global 64 little, address_space 4 function 64 little, address_space 5 constant 64 little, address_space 6 thread_local 64 little, address_space 7 device 64 little } calling_conventions { coda, c, sysv64 } stack_alignment 16 max_alignment 64 object_format elf64 reloc_model static code_model small freestanding false dynamic_linking none dynamic_loader none symbol_versioning elf unwind_model itanium gc_model tracing debug_model dwarf feature_dispatch function }
  memory_profile @single_thread { model single_thread allow_atomics false allow_mmio false allow_volatile false thread_scope thread }
  fn @f(%s: state, %p: ptr<2>, %q: ptr<2>) -> (i32, state) cc c effects { read, trap } inline normal {
    ^entry(%s: state, %p: ptr<2>, %q: ptr<2>):
      %v1, %s1 = load i32, %p, align 4, state %s
      %v2, %s2 = load i32, %q, align 4, state %s
      return %v2, %s2
  }
}
```

Expected diagnostic: `V604@1127`. The verifier reports V604 at the second use of `%s`. The first load consumes `%s` and produces `%s1`; the second load uses `%s` again.

Corrected module:

```text
module @neg {
  features { "coda.v1.core", "coda.v1.memory" }
  target { triple "x86_64-unknown-linux-gnu" endian little pointer_width 64 features { "sse2" } address_spaces { address_space 0 generic 64 little, address_space 1 stack 64 little, address_space 2 heap 64 little, address_space 3 global 64 little, address_space 4 function 64 little, address_space 5 constant 64 little, address_space 6 thread_local 64 little, address_space 7 device 64 little } calling_conventions { coda, c, sysv64 } stack_alignment 16 max_alignment 64 object_format elf64 reloc_model static code_model small freestanding false dynamic_linking none dynamic_loader none symbol_versioning elf unwind_model itanium gc_model tracing debug_model dwarf feature_dispatch function }
  memory_profile @single_thread { model single_thread allow_atomics false allow_mmio false allow_volatile false thread_scope thread }
  fn @f(%s: state, %p: ptr<2>, %q: ptr<2>) -> (i32, state) cc c effects { read, trap } inline normal {
    ^entry(%s: state, %p: ptr<2>, %q: ptr<2>):
      %v1, %s1 = load i32, %p, align 4, state %s
      %v2, %s2 = load i32, %q, align 4, state %s1
      return %v2, %s2
  }
}
```

The corrected module verifies. The corrected second load uses `%s1`.

### V605: state not consumed on a path

Invalid module:

```text
module @neg {
  features { "coda.v1.core", "coda.v1.memory" }
  target { triple "x86_64-unknown-linux-gnu" endian little pointer_width 64 features { "sse2" } address_spaces { address_space 0 generic 64 little, address_space 1 stack 64 little, address_space 2 heap 64 little, address_space 3 global 64 little, address_space 4 function 64 little, address_space 5 constant 64 little, address_space 6 thread_local 64 little, address_space 7 device 64 little } calling_conventions { coda, c, sysv64 } stack_alignment 16 max_alignment 64 object_format elf64 reloc_model static code_model small freestanding false dynamic_linking none dynamic_loader none symbol_versioning elf unwind_model itanium gc_model tracing debug_model dwarf feature_dispatch function }
  memory_profile @single_thread { model single_thread allow_atomics false allow_mmio false allow_volatile false thread_scope thread }
  fn @f(%s: state) -> (i32, state) cc c effects { read } inline normal {
    ^entry(%s: state):
      %x = const i32 0
      return %x, %s
    ^dead(%sa: state, %sb: state):
      %y = const i32 1
      return %y, %sa
  }
}
```

Expected diagnostic: `V605@1091`. The verifier reports V605 at the return terminator. The `^dead` block has two state parameters; the return consumes `%sa` but reaches the terminator without consuming `%sb`.

Corrected module:

```text
module @neg {
  features { "coda.v1.core", "coda.v1.memory" }
  target { triple "x86_64-unknown-linux-gnu" endian little pointer_width 64 features { "sse2" } address_spaces { address_space 0 generic 64 little, address_space 1 stack 64 little, address_space 2 heap 64 little, address_space 3 global 64 little, address_space 4 function 64 little, address_space 5 constant 64 little, address_space 6 thread_local 64 little, address_space 7 device 64 little } calling_conventions { coda, c, sysv64 } stack_alignment 16 max_alignment 64 object_format elf64 reloc_model static code_model small freestanding false dynamic_linking none dynamic_loader none symbol_versioning elf unwind_model itanium gc_model tracing debug_model dwarf feature_dispatch function }
  memory_profile @single_thread { model single_thread allow_atomics false allow_mmio false allow_volatile false thread_scope thread }
  fn @f(%s: state) -> (i32, state) cc c effects { read } inline normal {
    ^entry(%s: state):
      %x = const i32 0
      return %x, %s
    ^dead(%sa: state):
      %y = const i32 1
      return %y, %sa
  }
}
```

The corrected module verifies. The corrected block has one state parameter `%sa`, which the return consumes.

### V622: invalid disjointness certificate

Invalid module:

```text
module @neg {
  features { "coda.v1.core", "coda.v1.memory", "coda.v1.sync", "coda.v1.cert" }
  target { triple "x86_64-unknown-linux-gnu" endian little pointer_width 64 features { "sse2" } address_spaces { address_space 0 generic 64 little, address_space 1 stack 64 little, address_space 2 heap 64 little, address_space 3 global 64 little, address_space 4 function 64 little, address_space 5 constant 64 little, address_space 6 thread_local 64 little, address_space 7 device 64 little } calling_conventions { coda, c, sysv64 } stack_alignment 16 max_alignment 64 object_format elf64 reloc_model static code_model small freestanding false dynamic_linking none dynamic_loader none symbol_versioning elf unwind_model itanium gc_model tracing debug_model dwarf feature_dispatch function }
  memory_profile @release_acquire { model release_acquire allow_atomics false allow_mmio false allow_volatile false thread_scope process }
  fn @f(%s: state) -> (state) cc c effects { alloc, sync, trap } inline normal {
    ^entry(%s: state):
      %a, %s1 = alloc ptr<2>, 32, align 8, kind heap, state %s
      %eight = const i64 8
      %b = ptr_add ptr<2> %a, %eight
      %c = cert_disjoint %a, 16, %b, 16
      %sa, %sb = state_split %s1, %c
      %sm = state_merge %sa, %sb
      return %sm
  }
}
```

Expected diagnostic: `V622@1167`. The verifier reports V622 at the certificate instruction. The ranges `[0, 16)` and `[8, 24)` of the same origin overlap, so the certificate does not prove disjointness.

Corrected module:

```text
module @neg {
  features { "coda.v1.core", "coda.v1.memory", "coda.v1.sync", "coda.v1.cert" }
  target { triple "x86_64-unknown-linux-gnu" endian little pointer_width 64 features { "sse2" } address_spaces { address_space 0 generic 64 little, address_space 1 stack 64 little, address_space 2 heap 64 little, address_space 3 global 64 little, address_space 4 function 64 little, address_space 5 constant 64 little, address_space 6 thread_local 64 little, address_space 7 device 64 little } calling_conventions { coda, c, sysv64 } stack_alignment 16 max_alignment 64 object_format elf64 reloc_model static code_model small freestanding false dynamic_linking none dynamic_loader none symbol_versioning elf unwind_model itanium gc_model tracing debug_model dwarf feature_dispatch function }
  memory_profile @release_acquire { model release_acquire allow_atomics false allow_mmio false allow_volatile false thread_scope process }
  fn @f(%s: state) -> (state) cc c effects { alloc, sync, trap } inline normal {
    ^entry(%s: state):
      %a, %s1 = alloc ptr<2>, 16, align 8, kind heap, state %s
      %b, %s2 = alloc ptr<2>, 16, align 8, kind heap, state %s1
      %c = cert_disjoint %a, 16, %b, 16
      %sa, %sb = state_split %s2, %c
      %sm = state_merge %sa, %sb
      return %sm
  }
}
```

The corrected module verifies. The corrected function allocates two distinct origins and certifies their first 16 bytes.

### V624: effect signature mismatch at a call

Invalid module:

```text
module @neg {
  features { "coda.v1.core", "coda.v1.memory" }
  target { triple "x86_64-unknown-linux-gnu" endian little pointer_width 64 features { "sse2" } address_spaces { address_space 0 generic 64 little, address_space 1 stack 64 little, address_space 2 heap 64 little, address_space 3 global 64 little, address_space 4 function 64 little, address_space 5 constant 64 little, address_space 6 thread_local 64 little, address_space 7 device 64 little } calling_conventions { coda, c, sysv64 } stack_alignment 16 max_alignment 64 object_format elf64 reloc_model static code_model small freestanding false dynamic_linking none dynamic_loader none symbol_versioning elf unwind_model itanium gc_model tracing debug_model dwarf feature_dispatch function }
  memory_profile @single_thread { model single_thread allow_atomics false allow_mmio false allow_volatile false thread_scope thread }
  fn @callee(%s: state, %p: ptr<2>, %v: i32) -> (state) cc c effects { write, trap } inline normal {
    ^entry(%s: state, %p: ptr<2>, %v: i32):
      %s1 = store i32, %v, %p, align 4, state %s
      return %s1
  }
  fn @caller(%s: state, %p: ptr<2>, %v: i32) -> (state) cc c effects { read, trap } inline normal {
    ^entry(%s: state, %p: ptr<2>, %v: i32):
      %s1 = call @callee(%s, %p, %v)
      return %s1
  }
}
```

Expected diagnostic: `V624@1259`. The verifier reports V624 at the call instruction. `@callee` has the `write` effect; `@caller` declares only `read` and `trap`. The call contributes `write`, which the caller does not cover. V624 is the effect-signature mismatch: the function's declared effect set does not cover an instruction or call. A function that omits a required `trap` token for an instruction with a non-empty Traps column is the same V624 condition. The profile check for a disallowed effect token other than `volatile` and `mmio` is V625; a disallowed `volatile` or `mmio` access is V618.

Corrected module:

```text
module @neg {
  features { "coda.v1.core", "coda.v1.memory" }
  target { triple "x86_64-unknown-linux-gnu" endian little pointer_width 64 features { "sse2" } address_spaces { address_space 0 generic 64 little, address_space 1 stack 64 little, address_space 2 heap 64 little, address_space 3 global 64 little, address_space 4 function 64 little, address_space 5 constant 64 little, address_space 6 thread_local 64 little, address_space 7 device 64 little } calling_conventions { coda, c, sysv64 } stack_alignment 16 max_alignment 64 object_format elf64 reloc_model static code_model small freestanding false dynamic_linking none dynamic_loader none symbol_versioning elf unwind_model itanium gc_model tracing debug_model dwarf feature_dispatch function }
  memory_profile @single_thread { model single_thread allow_atomics false allow_mmio false allow_volatile false thread_scope thread }
  fn @callee(%s: state, %p: ptr<2>, %v: i32) -> (state) cc c effects { write, trap } inline normal {
    ^entry(%s: state, %p: ptr<2>, %v: i32):
      %s1 = store i32, %v, %p, align 4, state %s
      return %s1
  }
  fn @caller(%s: state, %p: ptr<2>, %v: i32) -> (state) cc c effects { read, write, trap } inline normal {
    ^entry(%s: state, %p: ptr<2>, %v: i32):
      %s1 = call @callee(%s, %p, %v)
      return %s1
  }
}
```

The corrected module verifies. The corrected caller declares `write` in addition to `read` and `trap`.

### V625: effect not allowed by the memory or target profile

Invalid module:

```text
module @neg {
  features { "coda.v1.core", "coda.v1.memory", "coda.v1.atomics" }
  target { triple "x86_64-unknown-linux-gnu" endian little pointer_width 64 features { "sse2" } address_spaces { address_space 0 generic 64 little, address_space 1 stack 64 little, address_space 2 heap 64 little, address_space 3 global 64 little, address_space 4 function 64 little, address_space 5 constant 64 little, address_space 6 thread_local 64 little, address_space 7 device 64 little } calling_conventions { coda, c, sysv64 } stack_alignment 16 max_alignment 64 object_format elf64 reloc_model static code_model small freestanding false dynamic_linking none dynamic_loader none symbol_versioning elf unwind_model itanium gc_model tracing debug_model dwarf feature_dispatch function }
  memory_profile @single_thread { model single_thread allow_atomics false allow_mmio false allow_volatile false thread_scope thread }
  fn @f(%s: state, %p: ptr<2>) -> (i32, state) cc c effects { atomic, read, trap } inline normal {
    ^entry(%s: state, %p: ptr<2>):
      %v, %s1 = atomic_load i32, %p, acquire, align 4, state %s
      return %v, %s1
  }
}
```

Expected diagnostic: `V625@1057`. The verifier reports V625 at the `atomic_load` instruction. The `single_thread` profile sets `allow_atomics false`; the `atomic` effect is not allowed by the profile. The function declares `atomic`, so the effect-coverage check does not fail first. V625 covers an effect token other than `volatile` and `mmio` that the profile does not allow; a disallowed `volatile` or `mmio` access is V618. The stage 7 V625 check precedes the stage 8 V618 check.

Corrected module:

```text
module @neg {
  features { "coda.v1.core", "coda.v1.memory", "coda.v1.atomics" }
  target { triple "x86_64-unknown-linux-gnu" endian little pointer_width 64 features { "sse2" } address_spaces { address_space 0 generic 64 little, address_space 1 stack 64 little, address_space 2 heap 64 little, address_space 3 global 64 little, address_space 4 function 64 little, address_space 5 constant 64 little, address_space 6 thread_local 64 little, address_space 7 device 64 little } calling_conventions { coda, c, sysv64 } stack_alignment 16 max_alignment 64 object_format elf64 reloc_model static code_model small freestanding false dynamic_linking none dynamic_loader none symbol_versioning elf unwind_model itanium gc_model tracing debug_model dwarf feature_dispatch function }
  memory_profile @mt { model release_acquire allow_atomics true allow_mmio false allow_volatile false thread_scope process }
  fn @f(%s: state, %p: ptr<2>) -> (i32, state) cc c effects { atomic, read, trap } inline normal {
    ^entry(%s: state, %p: ptr<2>):
      %v, %s1 = atomic_load i32, %p, acquire, align 4, state %s
      return %v, %s1
  }
}
```

The corrected module verifies. The corrected memory profile permits atomics.

### V607: access address space not allowed

Invalid module:

```text
module @neg {
  features { "coda.v1.core", "coda.v1.memory" }
  target { triple "x86_64-unknown-linux-gnu" endian little pointer_width 64 features { "sse2" } address_spaces { address_space 0 generic 64 little, address_space 1 stack 64 little, address_space 2 heap 64 little, address_space 3 global 64 little, address_space 4 function 64 little, address_space 5 constant 64 little, address_space 6 thread_local 64 little, address_space 7 device 64 little } calling_conventions { coda, c, sysv64 } stack_alignment 16 max_alignment 64 object_format elf64 reloc_model static code_model small freestanding false dynamic_linking none dynamic_loader none symbol_versioning elf unwind_model itanium gc_model tracing debug_model dwarf feature_dispatch function }
  memory_profile @single_thread { model single_thread allow_atomics false allow_mmio false allow_volatile false thread_scope thread }
  fn @f(%s: state, %p: ptr<7>) -> (i32, state) cc c effects { read, trap } inline normal {
    ^entry(%s: state, %p: ptr<7>):
      %v, %s1 = load i32, %p, align 4, state %s
      return %v, %s1
  }
}
```

Expected diagnostic: `V607@1040`. The verifier reports V607 at the pointer operand. Address space 7 is declared, but the `single_thread` memory profile does not allow address space 7, so the access is rejected with V607. The load also lacks the `mmio` and `volatile` attributes; the V607 address-space check is the first failure because it precedes the V618 volatile and MMIO attribute check.

Corrected module:

```text
module @neg {
  features { "coda.v1.core", "coda.v1.memory" }
  target { triple "x86_64-unknown-linux-gnu" endian little pointer_width 64 features { "sse2" } address_spaces { address_space 0 generic 64 little, address_space 1 stack 64 little, address_space 2 heap 64 little, address_space 3 global 64 little, address_space 4 function 64 little, address_space 5 constant 64 little, address_space 6 thread_local 64 little, address_space 7 device 64 little } calling_conventions { coda, c, sysv64 } stack_alignment 16 max_alignment 64 object_format elf64 reloc_model static code_model small freestanding false dynamic_linking none dynamic_loader none symbol_versioning elf unwind_model itanium gc_model tracing debug_model dwarf feature_dispatch function }
  memory_profile @single_thread { model single_thread allow_atomics false allow_mmio false allow_volatile false thread_scope thread }
  fn @f(%s: state, %p: ptr<2>) -> (i32, state) cc c effects { read, trap } inline normal {
    ^entry(%s: state, %p: ptr<2>):
      %v, %s1 = load i32, %p, align 4, state %s
      return %v, %s1
  }
}
```

The corrected module verifies. The corrected function uses address space 2.

### V608: access alignment too small

Invalid module:

```text
module @neg {
  features { "coda.v1.core", "coda.v1.memory" }
  target { triple "x86_64-unknown-linux-gnu" endian little pointer_width 64 features { "sse2" } address_spaces { address_space 0 generic 64 little, address_space 1 stack 64 little, address_space 2 heap 64 little, address_space 3 global 64 little, address_space 4 function 64 little, address_space 5 constant 64 little, address_space 6 thread_local 64 little, address_space 7 device 64 little } calling_conventions { coda, c, sysv64 } stack_alignment 16 max_alignment 64 object_format elf64 reloc_model static code_model small freestanding false dynamic_linking none dynamic_loader none symbol_versioning elf unwind_model itanium gc_model tracing debug_model dwarf feature_dispatch function }
  memory_profile @single_thread { model single_thread allow_atomics false allow_mmio false allow_volatile false thread_scope thread }
  fn @f(%s: state, %p: ptr<2>) -> (i32, state) cc c effects { read, trap } inline normal {
    ^entry(%s: state, %p: ptr<2>):
      %v, %s1 = load i32, %p, align 1, state %s
      return %v, %s1
  }
}
```

Expected diagnostic: `V608@1044`. The verifier reports V608 at the alignment literal. The declared alignment 1 is less than the natural alignment 4 of `i32`.

Corrected module:

```text
module @neg {
  features { "coda.v1.core", "coda.v1.memory" }
  target { triple "x86_64-unknown-linux-gnu" endian little pointer_width 64 features { "sse2" } address_spaces { address_space 0 generic 64 little, address_space 1 stack 64 little, address_space 2 heap 64 little, address_space 3 global 64 little, address_space 4 function 64 little, address_space 5 constant 64 little, address_space 6 thread_local 64 little, address_space 7 device 64 little } calling_conventions { coda, c, sysv64 } stack_alignment 16 max_alignment 64 object_format elf64 reloc_model static code_model small freestanding false dynamic_linking none dynamic_loader none symbol_versioning elf unwind_model itanium gc_model tracing debug_model dwarf feature_dispatch function }
  memory_profile @single_thread { model single_thread allow_atomics false allow_mmio false allow_volatile false thread_scope thread }
  fn @f(%s: state, %p: ptr<2>) -> (i32, state) cc c effects { read, trap } inline normal {
    ^entry(%s: state, %p: ptr<2>):
      %v, %s1 = load i32, %p, align 4, state %s
      return %v, %s1
  }
}
```

The corrected module verifies. The corrected load uses alignment 4.

### V610: read of uninitialized bytes

Invalid module:

```text
module @neg {
  features { "coda.v1.core", "coda.v1.memory" }
  target { triple "x86_64-unknown-linux-gnu" endian little pointer_width 64 features { "sse2" } address_spaces { address_space 0 generic 64 little, address_space 1 stack 64 little, address_space 2 heap 64 little, address_space 3 global 64 little, address_space 4 function 64 little, address_space 5 constant 64 little, address_space 6 thread_local 64 little, address_space 7 device 64 little } calling_conventions { coda, c, sysv64 } stack_alignment 16 max_alignment 64 object_format elf64 reloc_model static code_model small freestanding false dynamic_linking none dynamic_loader none symbol_versioning elf unwind_model itanium gc_model tracing debug_model dwarf feature_dispatch function }
  memory_profile @single_thread { model single_thread allow_atomics false allow_mmio false allow_volatile false thread_scope thread }
  fn @f(%s: state) -> (i32, state) cc c effects { alloc, read, trap } inline normal {
    ^entry(%s: state):
      %p, %s1 = alloc ptr<2>, 4, align 4, kind heap, state %s
      %v, %s2 = load i32, %p, align 4, state %s1
      return %v, %s2
  }
}
```

Expected diagnostic: `V610@1075`. The verifier reports V610 at the load instruction. The allocation initializes no bytes and the load reads four bytes before any store.

Corrected module:

```text
module @neg {
  features { "coda.v1.core", "coda.v1.memory" }
  target { triple "x86_64-unknown-linux-gnu" endian little pointer_width 64 features { "sse2" } address_spaces { address_space 0 generic 64 little, address_space 1 stack 64 little, address_space 2 heap 64 little, address_space 3 global 64 little, address_space 4 function 64 little, address_space 5 constant 64 little, address_space 6 thread_local 64 little, address_space 7 device 64 little } calling_conventions { coda, c, sysv64 } stack_alignment 16 max_alignment 64 object_format elf64 reloc_model static code_model small freestanding false dynamic_linking none dynamic_loader none symbol_versioning elf unwind_model itanium gc_model tracing debug_model dwarf feature_dispatch function }
  memory_profile @single_thread { model single_thread allow_atomics false allow_mmio false allow_volatile false thread_scope thread }
  fn @f(%s: state) -> (i32, state) cc c effects { alloc, read, write, trap } inline normal {
    ^entry(%s: state):
      %p, %s1 = alloc ptr<2>, 4, align 4, kind heap, state %s
      %zero = const i32 0
      %s2 = store i32, %zero, %p, align 4, state %s1
      %v, %s3 = load i32, %p, align 4, state %s2
      return %v, %s3
  }
}
```

The corrected module verifies. The corrected function stores a value before the load.

### V611: access outside the live allocation

Invalid module:

```text
module @neg {
  features { "coda.v1.core", "coda.v1.memory" }
  target { triple "x86_64-unknown-linux-gnu" endian little pointer_width 64 features { "sse2" } address_spaces { address_space 0 generic 64 little, address_space 1 stack 64 little, address_space 2 heap 64 little, address_space 3 global 64 little, address_space 4 function 64 little, address_space 5 constant 64 little, address_space 6 thread_local 64 little, address_space 7 device 64 little } calling_conventions { coda, c, sysv64 } stack_alignment 16 max_alignment 64 object_format elf64 reloc_model static code_model small freestanding false dynamic_linking none dynamic_loader none symbol_versioning elf unwind_model itanium gc_model tracing debug_model dwarf feature_dispatch function }
  memory_profile @single_thread { model single_thread allow_atomics false allow_mmio false allow_volatile false thread_scope thread }
  fn @f(%s: state) -> (i8, state) cc c effects { alloc, read, trap } inline normal {
    ^entry(%s: state):
      %p, %s1 = alloc ptr<2>, 4, align 4, kind heap, state %s
      %four = const i64 4
      %q = ptr_add ptr<2> %p, %four
      %v, %s2 = load i8, %q, align 1, state %s1
      return %v, %s2
  }
}
```

Expected diagnostic: `V611@1145`. The verifier reports V611 at the pointer operand. `%q` is one past the four-byte allocation; a positive-width load at the one-past pointer is out of bounds.

Corrected module:

```text
module @neg {
  features { "coda.v1.core", "coda.v1.memory" }
  target { triple "x86_64-unknown-linux-gnu" endian little pointer_width 64 features { "sse2" } address_spaces { address_space 0 generic 64 little, address_space 1 stack 64 little, address_space 2 heap 64 little, address_space 3 global 64 little, address_space 4 function 64 little, address_space 5 constant 64 little, address_space 6 thread_local 64 little, address_space 7 device 64 little } calling_conventions { coda, c, sysv64 } stack_alignment 16 max_alignment 64 object_format elf64 reloc_model static code_model small freestanding false dynamic_linking none dynamic_loader none symbol_versioning elf unwind_model itanium gc_model tracing debug_model dwarf feature_dispatch function }
  memory_profile @single_thread { model single_thread allow_atomics false allow_mmio false allow_volatile false thread_scope thread }
  fn @f(%s: state) -> (i8, state) cc c effects { alloc, read, trap } inline normal {
    ^entry(%s: state):
      %p, %s1 = alloc ptr<2>, 4, align 4, kind heap, state %s
      %four = const i64 4
      %q = ptr_add ptr<2> %p, %four
      %v, %s2 = load i8, %p, align 1, state %s1
      return %v, %s2
  }
}
```

The corrected module verifies. The corrected load reads the first byte of the allocation.

### V612: write to a constant global

Invalid module:

```text
module @neg {
  features { "coda.v1.core", "coda.v1.memory" }
  target { triple "x86_64-unknown-linux-gnu" endian little pointer_width 64 features { "sse2" } address_spaces { address_space 0 generic 64 little, address_space 1 stack 64 little, address_space 2 heap 64 little, address_space 3 global 64 little, address_space 4 function 64 little, address_space 5 constant 64 little, address_space 6 thread_local 64 little, address_space 7 device 64 little } calling_conventions { coda, c, sysv64 } stack_alignment 16 max_alignment 64 object_format elf64 reloc_model static code_model small freestanding false dynamic_linking none dynamic_loader none symbol_versioning elf unwind_model itanium gc_model tracing debug_model dwarf feature_dispatch function }
  memory_profile @single_thread { model single_thread allow_atomics false allow_mmio false allow_volatile false thread_scope thread }
  global @g : i32 = const i32 0 align 4 linkage internal visibility default constant
  fn @f(%s: state, %v: i32) -> (state) cc c effects { write, trap } inline normal {
    ^entry(%s: state, %v: i32):
      %p = addr_of @g
      %s1 = store i32, %v, %p, align 4, state %s
      return %s1
  }
}
```

Expected diagnostic: `V612@1123`. The verifier reports V612 at the store instruction. `@g` is declared `constant`; the origin has read authority only and the store lacks write permission.

Corrected module:

```text
module @neg {
  features { "coda.v1.core", "coda.v1.memory" }
  target { triple "x86_64-unknown-linux-gnu" endian little pointer_width 64 features { "sse2" } address_spaces { address_space 0 generic 64 little, address_space 1 stack 64 little, address_space 2 heap 64 little, address_space 3 global 64 little, address_space 4 function 64 little, address_space 5 constant 64 little, address_space 6 thread_local 64 little, address_space 7 device 64 little } calling_conventions { coda, c, sysv64 } stack_alignment 16 max_alignment 64 object_format elf64 reloc_model static code_model small freestanding false dynamic_linking none dynamic_loader none symbol_versioning elf unwind_model itanium gc_model tracing debug_model dwarf feature_dispatch function }
  memory_profile @single_thread { model single_thread allow_atomics false allow_mmio false allow_volatile false thread_scope thread }
  global @g : i32 = const i32 0 align 4 linkage internal visibility default
  fn @f(%s: state, %v: i32) -> (state) cc c effects { write, trap } inline normal {
    ^entry(%s: state, %v: i32):
      %p = addr_of @g
      %s1 = store i32, %v, %p, align 4, state %s
      return %s1
  }
}
```

The corrected module verifies. The corrected global is mutable and the store has write authority.

### V613: null pointer dereference

Invalid module:

```text
module @neg {
  features { "coda.v1.core", "coda.v1.memory" }
  target { triple "x86_64-unknown-linux-gnu" endian little pointer_width 64 features { "sse2" } address_spaces { address_space 0 generic 64 little, address_space 1 stack 64 little, address_space 2 heap 64 little, address_space 3 global 64 little, address_space 4 function 64 little, address_space 5 constant 64 little, address_space 6 thread_local 64 little, address_space 7 device 64 little } calling_conventions { coda, c, sysv64 } stack_alignment 16 max_alignment 64 object_format elf64 reloc_model static code_model small freestanding false dynamic_linking none dynamic_loader none symbol_versioning elf unwind_model itanium gc_model tracing debug_model dwarf feature_dispatch function }
  memory_profile @single_thread { model single_thread allow_atomics false allow_mmio false allow_volatile false thread_scope thread }
  fn @f(%s: state) -> (i32, state) cc c effects { read, trap } inline normal {
    ^entry(%s: state):
      %n = const ptr<2> null
      %v, %s1 = load i32, %n, align 4, state %s
      return %v, %s1
  }
}
```

Expected diagnostic: `V613@1045`. The verifier reports V613 at the pointer operand. The pointer is the null constant and has no live origin; the verifier proves the invalid origin.

Corrected module:

```text
module @neg {
  features { "coda.v1.core", "coda.v1.memory" }
  target { triple "x86_64-unknown-linux-gnu" endian little pointer_width 64 features { "sse2" } address_spaces { address_space 0 generic 64 little, address_space 1 stack 64 little, address_space 2 heap 64 little, address_space 3 global 64 little, address_space 4 function 64 little, address_space 5 constant 64 little, address_space 6 thread_local 64 little, address_space 7 device 64 little } calling_conventions { coda, c, sysv64 } stack_alignment 16 max_alignment 64 object_format elf64 reloc_model static code_model small freestanding false dynamic_linking none dynamic_loader none symbol_versioning elf unwind_model itanium gc_model tracing debug_model dwarf feature_dispatch function }
  memory_profile @single_thread { model single_thread allow_atomics false allow_mmio false allow_volatile false thread_scope thread }
  fn @f(%s: state) -> (i32, state) cc c effects { alloc, read, write, trap } inline normal {
    ^entry(%s: state):
      %p, %s1 = alloc ptr<2>, 4, align 4, kind heap, state %s
      %zero = const i32 0
      %s2 = store i32, %zero, %p, align 4, state %s1
      %v, %s3 = load i32, %p, align 4, state %s2
      return %v, %s3
  }
}
```

The corrected module verifies. The corrected function allocates, initializes, and loads a valid origin.

### V614: double free

Invalid module:

```text
module @neg {
  features { "coda.v1.core", "coda.v1.memory" }
  target { triple "x86_64-unknown-linux-gnu" endian little pointer_width 64 features { "sse2" } address_spaces { address_space 0 generic 64 little, address_space 1 stack 64 little, address_space 2 heap 64 little, address_space 3 global 64 little, address_space 4 function 64 little, address_space 5 constant 64 little, address_space 6 thread_local 64 little, address_space 7 device 64 little } calling_conventions { coda, c, sysv64 } stack_alignment 16 max_alignment 64 object_format elf64 reloc_model static code_model small freestanding false dynamic_linking none dynamic_loader none symbol_versioning elf unwind_model itanium gc_model tracing debug_model dwarf feature_dispatch function }
  memory_profile @single_thread { model single_thread allow_atomics false allow_mmio false allow_volatile false thread_scope thread }
  fn @f(%s: state) -> (state) cc c effects { alloc, free, trap } inline normal {
    ^entry(%s: state):
      %p, %s1 = alloc ptr<2>, 4, align 4, kind heap, state %s
      %s2 = free %p, state %s1
      %s3 = free %p, state %s2
      return %s3
  }
}
```

Expected diagnostic: `V614@1097`. The verifier reports V614 at the second free instruction. The first free marks the origin freed; the second free targets the same origin, which is already freed.

Corrected module:

```text
module @neg {
  features { "coda.v1.core", "coda.v1.memory" }
  target { triple "x86_64-unknown-linux-gnu" endian little pointer_width 64 features { "sse2" } address_spaces { address_space 0 generic 64 little, address_space 1 stack 64 little, address_space 2 heap 64 little, address_space 3 global 64 little, address_space 4 function 64 little, address_space 5 constant 64 little, address_space 6 thread_local 64 little, address_space 7 device 64 little } calling_conventions { coda, c, sysv64 } stack_alignment 16 max_alignment 64 object_format elf64 reloc_model static code_model small freestanding false dynamic_linking none dynamic_loader none symbol_versioning elf unwind_model itanium gc_model tracing debug_model dwarf feature_dispatch function }
  memory_profile @single_thread { model single_thread allow_atomics false allow_mmio false allow_volatile false thread_scope thread }
  fn @f(%s: state) -> (state) cc c effects { alloc, free, trap } inline normal {
    ^entry(%s: state):
      %p, %s1 = alloc ptr<2>, 4, align 4, kind heap, state %s
      %s2 = free %p, state %s1
      return %s2
  }
}
```

The corrected module verifies. The corrected function frees the owner once.

### V618: volatile access not allowed by the profile

Invalid module:

```text
module @neg {
  features { "coda.v1.core", "coda.v1.memory" }
  target { triple "x86_64-unknown-linux-gnu" endian little pointer_width 64 features { "sse2" } address_spaces { address_space 0 generic 64 little, address_space 1 stack 64 little, address_space 2 heap 64 little, address_space 3 global 64 little, address_space 4 function 64 little, address_space 5 constant 64 little, address_space 6 thread_local 64 little, address_space 7 device 64 little } calling_conventions { coda, c, sysv64 } stack_alignment 16 max_alignment 64 object_format elf64 reloc_model static code_model small freestanding false dynamic_linking none dynamic_loader none symbol_versioning elf unwind_model itanium gc_model tracing debug_model dwarf feature_dispatch function }
  memory_profile @single_thread { model single_thread allow_atomics false allow_mmio false allow_volatile false thread_scope thread }
  fn @f(%s: state, %p: ptr<2>) -> (i32, state) cc c effects { read, volatile, trap } inline normal {
    ^entry(%s: state, %p: ptr<2>):
      %v, %s1 = load i32, %p, align 4, state %s, volatile
      return %v, %s1
  }
}
```

Expected diagnostic: `V618@1073`. The verifier reports V618 at the volatile attribute. The `single_thread` memory profile sets `allow_volatile false`; a volatile access is not allowed. The function declares the `volatile` effect, so effect coverage passes and the profile check is reached at stage 8. V618 is the volatile/MMIO attribute check, including a profile that does not allow the attribute; a disallowed effect token other than `volatile` and `mmio` is V625. The stage 7 V625 check does not apply to `volatile` or `mmio`.

Corrected module:

```text
module @neg {
  features { "coda.v1.core", "coda.v1.memory" }
  target { triple "x86_64-unknown-linux-gnu" endian little pointer_width 64 features { "sse2" } address_spaces { address_space 0 generic 64 little, address_space 1 stack 64 little, address_space 2 heap 64 little, address_space 3 global 64 little, address_space 4 function 64 little, address_space 5 constant 64 little, address_space 6 thread_local 64 little, address_space 7 device 64 little } calling_conventions { coda, c, sysv64 } stack_alignment 16 max_alignment 64 object_format elf64 reloc_model static code_model small freestanding false dynamic_linking none dynamic_loader none symbol_versioning elf unwind_model itanium gc_model tracing debug_model dwarf feature_dispatch function }
  memory_profile @single_thread { model single_thread allow_atomics false allow_mmio false allow_volatile false thread_scope thread }
  fn @f(%s: state, %p: ptr<2>) -> (i32, state) cc c effects { read, trap } inline normal {
    ^entry(%s: state, %p: ptr<2>):
      %v, %s1 = load i32, %p, align 4, state %s
      return %v, %s1
  }
}
```

The corrected module verifies. The corrected load removes the volatile attribute and the `volatile` effect.

### V619: invalid atomic ordering

Invalid module:

```text
module @neg {
  features { "coda.v1.core", "coda.v1.memory", "coda.v1.atomics" }
  target { triple "x86_64-unknown-linux-gnu" endian little pointer_width 64 features { "sse2" } address_spaces { address_space 0 generic 64 little, address_space 1 stack 64 little, address_space 2 heap 64 little, address_space 3 global 64 little, address_space 4 function 64 little, address_space 5 constant 64 little, address_space 6 thread_local 64 little, address_space 7 device 64 little } calling_conventions { coda, c, sysv64 } stack_alignment 16 max_alignment 64 object_format elf64 reloc_model static code_model small freestanding false dynamic_linking none dynamic_loader none symbol_versioning elf unwind_model itanium gc_model tracing debug_model dwarf feature_dispatch function }
  memory_profile @mt { model release_acquire allow_atomics true allow_mmio false allow_volatile false thread_scope process }
  fn @f(%s: state, %p: ptr<2>) -> (i32, state) cc c effects { atomic, read, trap } inline normal {
    ^entry(%s: state, %p: ptr<2>):
      %v, %s1 = atomic_load i32, %p, release, align 4, state %s
      return %v, %s1
  }
}
```

Expected diagnostic: `V619@1069`. The verifier reports V619 at the ordering literal. `release` is not allowed for `atomic_load`; the allowed orderings are `relaxed`, `acquire`, and `seq_cst`.

Corrected module:

```text
module @neg {
  features { "coda.v1.core", "coda.v1.memory", "coda.v1.atomics" }
  target { triple "x86_64-unknown-linux-gnu" endian little pointer_width 64 features { "sse2" } address_spaces { address_space 0 generic 64 little, address_space 1 stack 64 little, address_space 2 heap 64 little, address_space 3 global 64 little, address_space 4 function 64 little, address_space 5 constant 64 little, address_space 6 thread_local 64 little, address_space 7 device 64 little } calling_conventions { coda, c, sysv64 } stack_alignment 16 max_alignment 64 object_format elf64 reloc_model static code_model small freestanding false dynamic_linking none dynamic_loader none symbol_versioning elf unwind_model itanium gc_model tracing debug_model dwarf feature_dispatch function }
  memory_profile @mt { model release_acquire allow_atomics true allow_mmio false allow_volatile false thread_scope process }
  fn @f(%s: state, %p: ptr<2>) -> (i32, state) cc c effects { atomic, read, trap } inline normal {
    ^entry(%s: state, %p: ptr<2>):
      %v, %s1 = atomic_load i32, %p, acquire, align 4, state %s
      return %v, %s1
  }
}
```

The corrected module verifies. The corrected atomic load uses `acquire`.

### V116: unknown feature name

Invalid module:

```text
module @neg {
  features { "coda.v1.core", "coda.v1.experimental" }
  target { triple "x86_64-unknown-linux-gnu" endian little pointer_width 64 features { "sse2" } address_spaces { address_space 0 generic 64 little, address_space 1 stack 64 little, address_space 2 heap 64 little, address_space 3 global 64 little, address_space 4 function 64 little, address_space 5 constant 64 little, address_space 6 thread_local 64 little, address_space 7 device 64 little } calling_conventions { coda, c, sysv64 } stack_alignment 16 max_alignment 64 object_format elf64 reloc_model static code_model small freestanding false dynamic_linking none dynamic_loader none symbol_versioning elf unwind_model itanium gc_model tracing debug_model dwarf feature_dispatch function }
  memory_profile @single_thread { model single_thread allow_atomics false allow_mmio false allow_volatile false thread_scope thread }
  fn @f() -> () cc c effects { } inline normal {
    ^entry():
      return
  }
}
```

Expected diagnostic: `V116@44`. The verifier reports V116 at the feature name. `coda.v1.experimental` is not in the closed v1 feature set. `coda.v1.simd` is a closed v1 feature and is selected by its own feature flag; a module that uses a vector type or vector instruction without declaring `coda.v1.simd` is also rejected with V116.

Corrected module:

```text
module @neg {
  features { "coda.v1.core" }
  target { triple "x86_64-unknown-linux-gnu" endian little pointer_width 64 features { "sse2" } address_spaces { address_space 0 generic 64 little, address_space 1 stack 64 little, address_space 2 heap 64 little, address_space 3 global 64 little, address_space 4 function 64 little, address_space 5 constant 64 little, address_space 6 thread_local 64 little, address_space 7 device 64 little } calling_conventions { coda, c, sysv64 } stack_alignment 16 max_alignment 64 object_format elf64 reloc_model static code_model small freestanding false dynamic_linking none dynamic_loader none symbol_versioning elf unwind_model itanium gc_model tracing debug_model dwarf feature_dispatch function }
  memory_profile @single_thread { model single_thread allow_atomics false allow_mmio false allow_volatile false thread_scope thread }
  fn @f() -> () cc c effects { } inline normal {
    ^entry():
      return
  }
}
```

The corrected module verifies. The corrected module declares only `coda.v1.core`.

### V700: unknown target triple

Invalid module:

```text
module @neg {
  features { "coda.v1.core" }
  target { triple "riscv64-unknown-linux-gnu" endian little pointer_width 64 features { "sse2" } address_spaces { address_space 0 generic 64 little, address_space 1 stack 64 little, address_space 2 heap 64 little, address_space 3 global 64 little, address_space 4 function 64 little, address_space 5 constant 64 little, address_space 6 thread_local 64 little, address_space 7 device 64 little } calling_conventions { coda, c, sysv64 } stack_alignment 16 max_alignment 64 object_format elf64 reloc_model static code_model small freestanding false dynamic_linking none dynamic_loader none symbol_versioning none unwind_model itanium gc_model tracing debug_model dwarf feature_dispatch function }
  memory_profile @single_thread { model single_thread allow_atomics false allow_mmio false allow_volatile false thread_scope thread }
  fn @f() -> () cc c effects { } inline normal {
    ^entry():
      return
  }
}
```

Expected diagnostic: `V700@63`. The verifier reports V700 at the target triple. `riscv64-unknown-linux-gnu` is not in the closed v1 target set.

Corrected module:

```text
module @neg {
  features { "coda.v1.core" }
  target { triple "x86_64-unknown-linux-gnu" endian little pointer_width 64 features { "sse2" } address_spaces { address_space 0 generic 64 little, address_space 1 stack 64 little, address_space 2 heap 64 little, address_space 3 global 64 little, address_space 4 function 64 little, address_space 5 constant 64 little, address_space 6 thread_local 64 little, address_space 7 device 64 little } calling_conventions { coda, c, sysv64 } stack_alignment 16 max_alignment 64 object_format elf64 reloc_model static code_model small freestanding false dynamic_linking none dynamic_loader none symbol_versioning elf unwind_model itanium gc_model tracing debug_model dwarf feature_dispatch function }
  memory_profile @single_thread { model single_thread allow_atomics false allow_mmio false allow_volatile false thread_scope thread }
  fn @f() -> () cc c effects { } inline normal {
    ^entry():
      return
  }
}
```

The corrected module verifies. The corrected target uses `x86_64-unknown-linux-gnu`.

### V704: unsupported calling convention

Invalid module:

```text
module @neg {
  features { "coda.v1.core" }
  target { triple "x86_64-unknown-linux-gnu" endian little pointer_width 64 features { "sse2" } address_spaces { address_space 0 generic 64 little, address_space 1 stack 64 little, address_space 2 heap 64 little, address_space 3 global 64 little, address_space 4 function 64 little, address_space 5 constant 64 little, address_space 6 thread_local 64 little, address_space 7 device 64 little } calling_conventions { coda, c, sysv64 } stack_alignment 16 max_alignment 64 object_format elf64 reloc_model static code_model small freestanding false dynamic_linking none dynamic_loader none symbol_versioning elf unwind_model itanium gc_model tracing debug_model dwarf feature_dispatch function }
  memory_profile @single_thread { model single_thread allow_atomics false allow_mmio false allow_volatile false thread_scope thread }
  fn @f() -> () cc aapcs64 effects { } inline normal {
    ^entry():
      return
  }
}
```

Expected diagnostic: `V704@889`. The verifier reports V704 at the calling-convention name. The target descriptor supports `coda`, `c`, and `sysv64`; the function uses `cc aapcs64`, which is in the closed convention set but is not supported by this target.

Corrected module:

```text
module @neg {
  features { "coda.v1.core" }
  target { triple "x86_64-unknown-linux-gnu" endian little pointer_width 64 features { "sse2" } address_spaces { address_space 0 generic 64 little, address_space 1 stack 64 little, address_space 2 heap 64 little, address_space 3 global 64 little, address_space 4 function 64 little, address_space 5 constant 64 little, address_space 6 thread_local 64 little, address_space 7 device 64 little } calling_conventions { coda, c, sysv64 } stack_alignment 16 max_alignment 64 object_format elf64 reloc_model static code_model small freestanding false dynamic_linking none dynamic_loader none symbol_versioning elf unwind_model itanium gc_model tracing debug_model dwarf feature_dispatch function }
  memory_profile @single_thread { model single_thread allow_atomics false allow_mmio false allow_volatile false thread_scope thread }
  fn @f() -> () cc c effects { } inline normal {
    ^entry():
      return
  }
}
```

The corrected module verifies. The corrected target has the complete x86_64
profile, and the corrected function uses `cc c`.

### V708: invalid stack alignment

Invalid module:

```text
module @neg {
  features { "coda.v1.core" }
  target { triple "x86_64-unknown-linux-gnu" endian little pointer_width 64 features { "sse2" } address_spaces { address_space 0 generic 64 little, address_space 1 stack 64 little, address_space 2 heap 64 little, address_space 3 global 64 little, address_space 4 function 64 little, address_space 5 constant 64 little, address_space 6 thread_local 64 little, address_space 7 device 64 little } calling_conventions { coda, c, sysv64 } stack_alignment 32 max_alignment 64 object_format elf64 reloc_model static code_model small freestanding false dynamic_linking none dynamic_loader none symbol_versioning elf unwind_model itanium gc_model tracing debug_model dwarf feature_dispatch function }
  memory_profile @single_thread { model single_thread allow_atomics false allow_mmio false allow_volatile false thread_scope thread }
  fn @f() -> () cc c effects { } inline normal {
    ^entry():
      return
  }
}
```

Expected diagnostic: `V708@494`. The verifier reports V708 at the stack-alignment field. The stack alignment for every v1 target is 16; 32 is invalid.

Corrected module:

```text
module @neg {
  features { "coda.v1.core" }
  target { triple "x86_64-unknown-linux-gnu" endian little pointer_width 64 features { "sse2" } address_spaces { address_space 0 generic 64 little, address_space 1 stack 64 little, address_space 2 heap 64 little, address_space 3 global 64 little, address_space 4 function 64 little, address_space 5 constant 64 little, address_space 6 thread_local 64 little, address_space 7 device 64 little } calling_conventions { coda, c, sysv64 } stack_alignment 16 max_alignment 64 object_format elf64 reloc_model static code_model small freestanding false dynamic_linking none dynamic_loader none symbol_versioning elf unwind_model itanium gc_model tracing debug_model dwarf feature_dispatch function }
  memory_profile @single_thread { model single_thread allow_atomics false allow_mmio false allow_volatile false thread_scope thread }
  fn @f() -> () cc c effects { } inline normal {
    ^entry():
      return
  }
}
```

The corrected module verifies. The corrected target uses `stack_alignment 16`.

### V712: freestanding target descriptor field

Invalid module:

```text
module @neg {
  features { "coda.v1.core" }
  target { triple "x86_64-unknown-none" endian little pointer_width 64 features { "sse2" } address_spaces { address_space 0 generic 64 little, address_space 1 stack 64 little, address_space 2 heap 64 little, address_space 3 global 64 little, address_space 4 function 64 little, address_space 5 constant 64 little, address_space 7 device 64 little } calling_conventions { coda, c, sysv64 } stack_alignment 16 max_alignment 64 object_format elf64 reloc_model static code_model small freestanding false dynamic_linking none dynamic_loader none symbol_versioning none unwind_model board gc_model manual debug_model dwarf feature_dispatch function }
  memory_profile @single_thread { model single_thread allow_atomics false allow_mmio false allow_volatile false thread_scope thread }
  fn @f() -> () cc c effects { } inline normal {
    ^entry():
      return
  }
}
```

Expected diagnostic: `V712@538`. The verifier reports V712 at the freestanding field. `x86_64-unknown-none` is a freestanding target; the target descriptor must set `freestanding true`. A descriptor field mismatch is V712; V710 is reserved for a module contract violation such as an import in a freestanding module.

Corrected module:

```text
module @neg {
  features { "coda.v1.core" }
  target { triple "x86_64-unknown-none" endian little pointer_width 64 features { "sse2" } address_spaces { address_space 0 generic 64 little, address_space 1 stack 64 little, address_space 2 heap 64 little, address_space 3 global 64 little, address_space 4 function 64 little, address_space 5 constant 64 little, address_space 7 device 64 little } calling_conventions { coda, c, sysv64 } stack_alignment 16 max_alignment 64 object_format elf64 reloc_model static code_model small freestanding true dynamic_linking none dynamic_loader none symbol_versioning none unwind_model board gc_model manual debug_model dwarf feature_dispatch function }
  memory_profile @single_thread { model single_thread allow_atomics false allow_mmio false allow_volatile false thread_scope thread }
  fn @f() -> () cc c effects { } inline normal {
    ^entry():
      return
  }
}
```

The corrected module verifies. The corrected target sets `freestanding true`.

### V812: type nesting depth exceeded

Invalid module:

```text
module @neg {
  features { "coda.v1.core" }
  target { triple "x86_64-unknown-linux-gnu" endian little pointer_width 64 features { "sse2" } address_spaces { address_space 0 generic 64 little, address_space 1 stack 64 little, address_space 2 heap 64 little, address_space 3 global 64 little, address_space 4 function 64 little, address_space 5 constant 64 little, address_space 6 thread_local 64 little, address_space 7 device 64 little } calling_conventions { coda, c, sysv64 } stack_alignment 16 max_alignment 64 object_format elf64 reloc_model static code_model small freestanding false dynamic_linking none dynamic_loader none symbol_versioning elf unwind_model itanium gc_model tracing debug_model dwarf feature_dispatch function }
  memory_profile @single_thread { model single_thread allow_atomics false allow_mmio false allow_volatile false thread_scope thread }
  type @deep = struct { @a: struct { @a: struct { @a: struct { @a: struct { @a: struct { @a: struct { @a: struct { @a: struct { @a: struct { @a: struct { @a: struct { @a: struct { @a: struct { @a: struct { @a: struct { @a: struct { @a: struct { @a: struct { @a: struct { @a: struct { @a: struct { @a: struct { @a: struct { @a: struct { @a: struct { @a: struct { @a: struct { @a: struct { @a: struct { @a: struct { @a: struct { @a: struct { @a: struct { @a: struct { @a: struct { @a: struct { @a: struct { @a: struct { @a: struct { @a: struct { @a: struct { @a: struct { @a: struct { @a: struct { @a: struct { @a: struct { @a: struct { @a: struct { @a: struct { @a: struct { @a: struct { @a: struct { @a: struct { @a: struct { @a: struct { @a: struct { @a: struct { @a: struct { @a: struct { @a: struct { @a: struct { @a: struct { @a: struct { @a: i32 } } } } } } } } } } } } } } } } } } } } } } } } } } } } } } } } } } } } } } } } } } } } } } } } } } } } } } } } } } } } } } } }
}
```

Expected diagnostic: `V812@1717`. The verifier reports V812 at the 65th nesting level. The type nesting depth is 65 (64 nested structs around `i32`), above the limit 64.

Corrected module:

```text
module @neg {
  features { "coda.v1.core" }
  target { triple "x86_64-unknown-linux-gnu" endian little pointer_width 64 features { "sse2" } address_spaces { address_space 0 generic 64 little, address_space 1 stack 64 little, address_space 2 heap 64 little, address_space 3 global 64 little, address_space 4 function 64 little, address_space 5 constant 64 little, address_space 6 thread_local 64 little, address_space 7 device 64 little } calling_conventions { coda, c, sysv64 } stack_alignment 16 max_alignment 64 object_format elf64 reloc_model static code_model small freestanding false dynamic_linking none dynamic_loader none symbol_versioning elf unwind_model itanium gc_model tracing debug_model dwarf feature_dispatch function }
  memory_profile @single_thread { model single_thread allow_atomics false allow_mmio false allow_volatile false thread_scope thread }
  type @deep = struct { @a: struct { @a: struct { @a: struct { @a: struct { @a: struct { @a: struct { @a: struct { @a: struct { @a: struct { @a: struct { @a: struct { @a: struct { @a: struct { @a: struct { @a: struct { @a: struct { @a: struct { @a: struct { @a: struct { @a: struct { @a: struct { @a: struct { @a: struct { @a: struct { @a: struct { @a: struct { @a: struct { @a: struct { @a: struct { @a: struct { @a: struct { @a: struct { @a: struct { @a: struct { @a: struct { @a: struct { @a: struct { @a: struct { @a: struct { @a: struct { @a: struct { @a: struct { @a: struct { @a: struct { @a: struct { @a: struct { @a: struct { @a: struct { @a: struct { @a: struct { @a: struct { @a: struct { @a: struct { @a: struct { @a: struct { @a: struct { @a: struct { @a: struct { @a: struct { @a: struct { @a: struct { @a: struct { @a: i32 } } } } } } } } } } } } } } } } } } } } } } } } } } } } } } } } } } } } } } } } } } } } } } } } } } } } } } } } } } } } } } }
}
```

The corrected module verifies. The corrected type has 63 nested structs and depth 64.

### V815: resource contract exceeded

Invalid module:

```text
module @neg {
  features { "coda.v1.core", "coda.v1.memory" }
  target { triple "x86_64-unknown-linux-gnu" endian little pointer_width 64 features { "sse2" } address_spaces { address_space 0 generic 64 little, address_space 1 stack 64 little, address_space 2 heap 64 little, address_space 3 global 64 little, address_space 4 function 64 little, address_space 5 constant 64 little, address_space 6 thread_local 64 little, address_space 7 device 64 little } calling_conventions { coda, c, sysv64 } stack_alignment 16 max_alignment 64 object_format elf64 reloc_model static code_model small freestanding false dynamic_linking none dynamic_loader none symbol_versioning elf unwind_model itanium gc_model tracing debug_model dwarf feature_dispatch function }
  memory_profile @single_thread { model single_thread allow_atomics false allow_mmio false allow_volatile false thread_scope thread }
  fn @f(%s: state) -> (ptr<2>, state) cc c effects { alloc, trap } inline normal resource { max_alloc_calls 0 } {
    ^entry(%s: state):
      %p, %s1 = alloc ptr<2>, 4, align 4, kind heap, state %s
      return %p, %s1
  }
}
```

Expected diagnostic: `V815@980`. The verifier reports V815 at the `max_alloc_calls` token. The function executes one `alloc`, but the resource contract sets `max_alloc_calls 0`.

Corrected module:

```text
module @neg {
  features { "coda.v1.core", "coda.v1.memory" }
  target { triple "x86_64-unknown-linux-gnu" endian little pointer_width 64 features { "sse2" } address_spaces { address_space 0 generic 64 little, address_space 1 stack 64 little, address_space 2 heap 64 little, address_space 3 global 64 little, address_space 4 function 64 little, address_space 5 constant 64 little, address_space 6 thread_local 64 little, address_space 7 device 64 little } calling_conventions { coda, c, sysv64 } stack_alignment 16 max_alignment 64 object_format elf64 reloc_model static code_model small freestanding false dynamic_linking none dynamic_loader none symbol_versioning elf unwind_model itanium gc_model tracing debug_model dwarf feature_dispatch function }
  memory_profile @single_thread { model single_thread allow_atomics false allow_mmio false allow_volatile false thread_scope thread }
  fn @f(%s: state) -> (ptr<2>, state) cc c effects { alloc, trap } inline normal resource { max_alloc_calls 1 } {
    ^entry(%s: state):
      %p, %s1 = alloc ptr<2>, 4, align 4, kind heap, state %s
      return %p, %s1
  }
}
```

The corrected module verifies. The corrected contract sets `max_alloc_calls 1`.

### V201: identifier too long

Invalid module:

```text
module @neg {
  features { "coda.v1.core" }
  target { triple "x86_64-unknown-linux-gnu" endian little pointer_width 64 features { "sse2" } address_spaces { address_space 0 generic 64 little, address_space 1 stack 64 little, address_space 2 heap 64 little, address_space 3 global 64 little, address_space 4 function 64 little, address_space 5 constant 64 little, address_space 6 thread_local 64 little, address_space 7 device 64 little } calling_conventions { coda, c, sysv64 } stack_alignment 16 max_alignment 64 object_format elf64 reloc_model static code_model small freestanding false dynamic_linking none dynamic_loader none symbol_versioning elf unwind_model itanium gc_model tracing debug_model dwarf feature_dispatch function }
  memory_profile @single_thread { model single_thread allow_atomics false allow_mmio false allow_volatile false thread_scope thread }
  fn @aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa() -> () cc c effects { } inline normal {
    ^entry():
      return
  }
}
```

Expected diagnostic: `V201@972`. The verifier reports V201 at the 97th byte of the function name. The function name has 97 bytes; the maximum identifier length is 96 bytes.

Corrected module:

```text
module @neg {
  features { "coda.v1.core" }
  target { triple "x86_64-unknown-linux-gnu" endian little pointer_width 64 features { "sse2" } address_spaces { address_space 0 generic 64 little, address_space 1 stack 64 little, address_space 2 heap 64 little, address_space 3 global 64 little, address_space 4 function 64 little, address_space 5 constant 64 little, address_space 6 thread_local 64 little, address_space 7 device 64 little } calling_conventions { coda, c, sysv64 } stack_alignment 16 max_alignment 64 object_format elf64 reloc_model static code_model small freestanding false dynamic_linking none dynamic_loader none symbol_versioning elf unwind_model itanium gc_model tracing debug_model dwarf feature_dispatch function }
  memory_profile @single_thread { model single_thread allow_atomics false allow_mmio false allow_volatile false thread_scope thread }
  fn @aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa() -> () cc c effects { } inline normal {
    ^entry():
      return
  }
}
```

The corrected module verifies. The corrected name has 96 bytes.

## 4. Limits and the V8xx namespace

The hard limits are normative and deterministic. A module that exceeds a
limit is rejected with the corresponding V8xx code; a hard limit without a
more specific code in the table is V815 (`resource_limit_exceeded`). An
implementation may impose a lower local limit, but it must reject with a
V8xx code and must not silently truncate or reinterpret the input. The table
lists the limit, the code, and the report point.

| Limit | Value | Code and report point |
| --- | ---: | --- |
| Encoded or decoded module size | 67,108,864 bytes | V117 at offset 67,108,864 when the next byte would be ingested. |
| Types per module | 65,536 | V800 at the 65,537th type. |
| Functions per module | 65,536 | V801 at the 65,537th function. |
| Globals per module | 65,536 | V802 at the 65,537th global. |
| Sync declarations per module | 65,536 | V815 at the count field or the 65,537th declaration. |
| Imports per module | 65,536 | V803 at the 65,537th import. |
| Exports per module | 65,536 | V804 at the 65,537th export. |
| Blocks per function | 65,536 | V805 at the 65,537th block. |
| Instructions per function | 1,000,000 | V806 at the 1,000,001st function instruction. |
| Instructions per module | 16,777,216 | V806 at the 16,777,217th module instruction. |
| Block parameters per block | 1,024 | V807 at the 1,025th parameter. |
| Function parameters | 1,024 | V808 at the 1,025th parameter. |
| Function results | 1,024 | V809 at the 1,025th result. |
| Struct fields per struct | 4,096 | V810 at the 4,097th field. |
| Enum variants per enum | 4,096 | V811 at the 4,097th variant. |
| Type nesting depth | 64 | V812 at the 65th level. |
| Identifier bytes | 96 | V201 at the 97th byte. |
| String or constant data bytes | 16,777,216 | V816 at the length field. |
| Address spaces | 256 (0..255) | V815 at the count field. V306 is reported only when an address space used by a type or instruction is not declared. |
| Target features | 1,024 | V815 at the count field. |
| Module features | 30 (closed set) | V116 at the unknown feature name. |
| Effect tokens | 20 (closed set) | V316 at the unknown token. |
| Calling conventions | 7 (closed set) | V315 at an unknown convention; V704 at a convention the target does not support. |
| Effect declarations per module | 65,536 | V815 at the count field or the 65,537th declaration. |
| Region declarations per module | 65,536 | V815 at the count field or the 65,537th declaration. |
| Exception declarations per module | 65,536 | V815 at the count field or the 65,537th declaration. |
| Thread-local declarations per module | 65,536 | V815 at the count field or the 65,537th declaration. |
| Dynamic imports per module | 65,536 | V815 at the count field or the 65,537th import. |
| Dynamic exports per module | 65,536 | V815 at the count field or the 65,537th export. |
| Dispatch declarations per module | 65,536 | V815 at the count field or the 65,537th declaration. |
| Dispatch variants per dispatch | 1,024 | V815 at the 1,025th variant. |
| Effect row items per row | 1,024 | V630 or V815 at the row. |
| Effect row variables per function or type | 64 | V630 or V815 at the row binder. |
| Effect declaration parameters | 1,024 | V815 at the 1,025th parameter. |
| Effect declaration type parameters | 64 | V815 at the 65th type parameter. |
| Vector lanes per vector or mask | 65,535 | V815 at the 65,536th lane. |
| Vector total bits | 65,536 | V815 at the vector type. |
| Arbitrary-width integer width | 65,535 bits | V508 or V815 at the width. |
| `fin` bound | `u64` (1 through `2^64 - 1`) | V505 at the bound. |
| Debug records per module | 16,777,216 | V815 at the 16,777,217th record. |
| Sections per container | 4,096 | V118 at the section-count field. |
| Array length | 4,294,967,295 (u32) | V302 at the length token. |

V819 (`module_limit_exceeded`) is reserved for a module-wide limit that has
no more specific V8xx code; v1 does not emit V819 for the limits in this
table. V306 (`invalid_address_space`) is reported only when an address space
used by a type or instruction is not declared, not when the declared
address-space count exceeds its limit. V813 (`value_or_offset_overflow`) is
reported when a value, offset, or count overflows its representation, not when
a declared limit is exceeded. An instruction-specific limit is V817 at the
instruction.

The count-limit inputs are constructed by repeating the relevant object
until the limit is exceeded. The V812 example above uses a type of depth 65
built from 64 nested structs around `i32`; the V201 example uses a 97-byte
function name; the V302 example uses an array length of 4,294,967,296. These
three limit inputs are compact enough to show in full. The count limits for
types, functions, globals, sync declarations, imports, exports, blocks,
instructions, parameters, results, fields, variants, address spaces, target
features, effect, region, exception, thread-local, dynamic, dispatch, and
debug records, and sections are reached by the same construction and are
reported at the first object that exceeds the limit or at the length or count
field that declares the excess. A string or constant data object above 16,777,216
bytes is V816 at its length field; an identifier above 96 bytes is V201, not
V816. A V816 input is constructed by declaring a string or constant data value
of 16,777,217 bytes; the value is not shown in full because it exceeds the
16,777,216-byte limit.

## 5. Reading a V-code diagnostic

The first failure in the check order is the only diagnostic. A module with
several independent violations reports the code of the earliest stage, not
the code of the violation that a reader might notice first. For example, a
function with a missing state result (V316 at the signature) and a body
error (V604 at a second state use) reports V316, because the signature is
checked in stage 3 and the state linearity in stage 7. A function with a
return that omits the state result reports V419 (stage 6) before the
path-analysis code V605 (stage 7). The examples above isolate one violation
so that the named code is the first failure.

A v1 diagnostic is not a trap and has no T-code. A module that the verifier
rejects is not executed. A module that the verifier accepts can still trap
at run time with a T-code; for example, a `sdiv` with a run-time divisor of
zero is accepted and traps T1, and a `copy` with `overlap false` whose
ranges overlap at run time is accepted and traps T21. The verifier rejects
a module when it can prove a violation; the interpreter checks the remaining
guards and reports the trap code before any mutation caused by the trapping
instruction.

The v0 P-code namespace is separate. A v0 module is verified by the v0
reader with P-codes and executed by the v0 scalar interpreter; a v1 module
is verified by the v1 verifier with V-codes and executed by the v1 reference
interpreter. The two paths do not share a diagnostic namespace and do not
silently convert between them.

## 6. V-codes for the complete v1 features

The complete v1 feature set adds the effect-row, handler, continuation,
failure, thread, channel, future, exception, GC, region, dynamic,
feature-dispatch, debug, SIMD, wide-integer, `f128`, `fin`, collection,
mutable-view, niche, and fast-math V-codes of V630 through V651, and the
target and ABI V-codes of V720 through V739. The examples in this section
isolate one violation each. The corrected module replaces the violating
construct with the form that the owning specification accepts.

### V630: invalid effect row

Invalid module:

```text
module @neg {
  features { "coda.v1.core", "coda.v1.effect_rows" }
  target { triple "x86_64-unknown-linux-gnu" endian little pointer_width 64 features { "sse2" } address_spaces { address_space 0 generic 64 little, address_space 1 stack 64 little, address_space 2 heap 64 little, address_space 3 global 64 little, address_space 4 function 64 little, address_space 5 constant 64 little, address_space 6 thread_local 64 little, address_space 7 device 64 little } calling_conventions { coda, c, sysv64 } stack_alignment 16 max_alignment 64 object_format elf64 reloc_model static code_model small freestanding false dynamic_linking none dynamic_loader none symbol_versioning elf unwind_model itanium gc_model tracing debug_model dwarf feature_dispatch function }
  memory_profile @single_thread { model single_thread allow_atomics false allow_mmio false allow_volatile false thread_scope thread }
  fn @f(%x: i32) -> (i32) cc coda effects { | e } inline normal {
    ^entry(%x: i32):
      return %x
  }
}
```

Expected diagnostic: `V630@939`. The verifier reports V630 at the row tail. The
row variable `e` is not bound by the function declaration, so the row is
malformed. The corrected module declares the empty row.

Corrected module:

```text
module @neg {
  features { "coda.v1.core", "coda.v1.effect_rows" }
  target { triple "x86_64-unknown-linux-gnu" endian little pointer_width 64 features { "sse2" } address_spaces { address_space 0 generic 64 little, address_space 1 stack 64 little, address_space 2 heap 64 little, address_space 3 global 64 little, address_space 4 function 64 little, address_space 5 constant 64 little, address_space 6 thread_local 64 little, address_space 7 device 64 little } calling_conventions { coda, c, sysv64 } stack_alignment 16 max_alignment 64 object_format elf64 reloc_model static code_model small freestanding false dynamic_linking none dynamic_loader none symbol_versioning elf unwind_model itanium gc_model tracing debug_model dwarf feature_dispatch function }
  memory_profile @single_thread { model single_thread allow_atomics false allow_mmio false allow_volatile false thread_scope thread }
  fn @f(%x: i32) -> (i32) cc coda effects { } inline normal {
    ^entry(%x: i32):
      return %x
  }
}
```

The corrected module verifies. The function has no effects and no state token.

### V633: invalid handler

Invalid module:

```text
module @neg {
  features { "coda.v1.core", "coda.v1.memory", "coda.v1.handlers", "coda.v1.effect_rows" }
  target { triple "x86_64-unknown-linux-gnu" endian little pointer_width 64 features { "sse2" } address_spaces { address_space 0 generic 64 little, address_space 1 stack 64 little, address_space 2 heap 64 little, address_space 3 global 64 little, address_space 4 function 64 little, address_space 5 constant 64 little, address_space 6 thread_local 64 little, address_space 7 device 64 little } calling_conventions { coda, c, sysv64 } stack_alignment 16 max_alignment 64 object_format elf64 reloc_model static code_model small freestanding false dynamic_linking none dynamic_loader none symbol_versioning elf unwind_model itanium gc_model tracing debug_model dwarf feature_dispatch function }
  memory_profile @single_thread { model single_thread allow_atomics false allow_mmio false allow_volatile false thread_scope thread }
  fn @f(%s: state, %h: handler<{ @clock.now }>) -> (handler_scope, state) cc coda effects { handler } inline normal {
    ^entry(%s: state, %h: handler<{ @clock.now }>):
      %scope, %s1 = handler_install %h, state %s
      return %scope, %s1
  }
  effect @clock.now {
    kind state
    token external
    params { }
    result i64
  }
}
```

Expected diagnostic: `V633@1121`. The verifier reports V633 at the handler
installation. The handled row `{ @clock.now }` is not a subset of the explicit
ambient row `{ handler }`, so the installation is malformed. The corrected
module adds `@clock.now` to the function row.

Corrected module:

```text
module @neg {
  features { "coda.v1.core", "coda.v1.memory", "coda.v1.handlers", "coda.v1.effect_rows" }
  target { triple "x86_64-unknown-linux-gnu" endian little pointer_width 64 features { "sse2" } address_spaces { address_space 0 generic 64 little, address_space 1 stack 64 little, address_space 2 heap 64 little, address_space 3 global 64 little, address_space 4 function 64 little, address_space 5 constant 64 little, address_space 6 thread_local 64 little, address_space 7 device 64 little } calling_conventions { coda, c, sysv64 } stack_alignment 16 max_alignment 64 object_format elf64 reloc_model static code_model small freestanding false dynamic_linking none dynamic_loader none symbol_versioning elf unwind_model itanium gc_model tracing debug_model dwarf feature_dispatch function }
  memory_profile @single_thread { model single_thread allow_atomics false allow_mmio false allow_volatile false thread_scope thread }
  fn @f(%s: state, %h: handler<{ @clock.now }>) -> (handler_scope, state) cc coda effects { handler, @clock.now } inline normal {
    ^entry(%s: state, %h: handler<{ @clock.now }>):
      %scope, %s1 = handler_install %h, state %s
      return %scope, %s1
  }
  effect @clock.now {
    kind state
    token external
    params { }
    result i64
  }
}
```

The corrected module verifies. The handler is installed and its scope is
returned to the caller.

### V634: invalid continuation

Invalid module:

```text
module @neg {
  features { "coda.v1.core", "coda.v1.memory", "coda.v1.handlers" }
  target { triple "x86_64-unknown-linux-gnu" endian little pointer_width 64 features { "sse2" } address_spaces { address_space 0 generic 64 little, address_space 1 stack 64 little, address_space 2 heap 64 little, address_space 3 global 64 little, address_space 4 function 64 little, address_space 5 constant 64 little, address_space 6 thread_local 64 little, address_space 7 device 64 little } calling_conventions { coda, c, sysv64 } stack_alignment 16 max_alignment 64 object_format elf64 reloc_model static code_model small freestanding false dynamic_linking none dynamic_loader none symbol_versioning elf unwind_model itanium gc_model tracing debug_model dwarf feature_dispatch function }
  memory_profile @single_thread { model single_thread allow_atomics false allow_mmio false allow_volatile false thread_scope thread }
  fn @f(%s: state, %c: cont<i32, i32>, %v: i32) -> (i32, state) cc coda effects { handler, trap } inline normal {
    ^entry(%s: state, %c: cont<i32, i32>, %v: i32):
      %r, %s1 = resume %c, %v, state %s
      %r2, %s2 = resume %c, %v, state %s1
      return %r2, %s2
  }
}
```

Expected diagnostic: `V634@1131`. The verifier reports V634 at the second
continuation use. A continuation is one-shot and is consumed by the first
`resume`. The corrected module resumes the continuation once.

Corrected module:

```text
module @neg {
  features { "coda.v1.core", "coda.v1.memory", "coda.v1.handlers" }
  target { triple "x86_64-unknown-linux-gnu" endian little pointer_width 64 features { "sse2" } address_spaces { address_space 0 generic 64 little, address_space 1 stack 64 little, address_space 2 heap 64 little, address_space 3 global 64 little, address_space 4 function 64 little, address_space 5 constant 64 little, address_space 6 thread_local 64 little, address_space 7 device 64 little } calling_conventions { coda, c, sysv64 } stack_alignment 16 max_alignment 64 object_format elf64 reloc_model static code_model small freestanding false dynamic_linking none dynamic_loader none symbol_versioning elf unwind_model itanium gc_model tracing debug_model dwarf feature_dispatch function }
  memory_profile @single_thread { model single_thread allow_atomics false allow_mmio false allow_volatile false thread_scope thread }
  fn @f(%s: state, %c: cont<i32, i32>, %v: i32) -> (i32, state) cc coda effects { handler, trap } inline normal {
    ^entry(%s: state, %c: cont<i32, i32>, %v: i32):
      %r, %s1 = resume %c, %v, state %s
      return %r, %s1
  }
}
```

The corrected module verifies. The continuation is consumed exactly once.

### V635: invalid fail handler

Invalid module:

```text
module @neg {
  features { "coda.v1.core", "coda.v1.fail", "coda.v1.effect_rows" }
  target { triple "x86_64-unknown-linux-gnu" endian little pointer_width 64 features { "sse2" } address_spaces { address_space 0 generic 64 little, address_space 1 stack 64 little, address_space 2 heap 64 little, address_space 3 global 64 little, address_space 4 function 64 little, address_space 5 constant 64 little, address_space 6 thread_local 64 little, address_space 7 device 64 little } calling_conventions { coda, c, sysv64 } stack_alignment 16 max_alignment 64 object_format elf64 reloc_model static code_model small freestanding false dynamic_linking none dynamic_loader none symbol_versioning elf unwind_model itanium gc_model tracing debug_model dwarf feature_dispatch function }
  memory_profile @single_thread { model single_thread allow_atomics false allow_mmio false allow_volatile false thread_scope thread }
  fn @callee(%x: i32) -> (i32) cc coda effects { fail<i32> } inline normal {
    ^entry(%x: i32):
      %z = const i32 0
      %neg = icmp slt i32 %x, %z
      br %neg, ^bad(), ^ok()
    ^ok():
      return %x
    ^bad():
      fail i32, %x
  }
  fn @bad_handler(%e: i64) -> (i32) cc coda effects { } inline normal {
    ^entry(%e: i64):
      %z = const i32 0
      return %z
  }
  fn @f(%x: i32) -> (i32) cc coda effects { } inline normal {
    ^entry(%x: i32):
      %r = try @callee(%x) catch @bad_handler
      return %r
  }
}
```

Expected diagnostic: `V635@1406`. The verifier reports V635 at the failure
handler. The callee raises `fail<i32>`, but the handler takes an `i64`
payload. The corrected handler takes an `i32` payload.

Corrected module:

```text
module @neg {
  features { "coda.v1.core", "coda.v1.fail", "coda.v1.effect_rows" }
  target { triple "x86_64-unknown-linux-gnu" endian little pointer_width 64 features { "sse2" } address_spaces { address_space 0 generic 64 little, address_space 1 stack 64 little, address_space 2 heap 64 little, address_space 3 global 64 little, address_space 4 function 64 little, address_space 5 constant 64 little, address_space 6 thread_local 64 little, address_space 7 device 64 little } calling_conventions { coda, c, sysv64 } stack_alignment 16 max_alignment 64 object_format elf64 reloc_model static code_model small freestanding false dynamic_linking none dynamic_loader none symbol_versioning elf unwind_model itanium gc_model tracing debug_model dwarf feature_dispatch function }
  memory_profile @single_thread { model single_thread allow_atomics false allow_mmio false allow_volatile false thread_scope thread }
  fn @callee(%x: i32) -> (i32) cc coda effects { fail<i32> } inline normal {
    ^entry(%x: i32):
      %z = const i32 0
      %neg = icmp slt i32 %x, %z
      br %neg, ^bad(), ^ok()
    ^ok():
      return %x
    ^bad():
      fail i32, %x
  }
  fn @on_fail(%e: i32) -> (i32) cc coda effects { } inline normal {
    ^entry(%e: i32):
      %z = const i32 0
      return %z
  }
  fn @f(%x: i32) -> (i32) cc coda effects { } inline normal {
    ^entry(%x: i32):
      %r = try @callee(%x) catch @on_fail
      return %r
  }
}
```

The corrected module verifies. The `try` discharges `fail<i32>` and the
function row is empty.

### V636: invalid thread entry

Invalid module:

```text
module @neg {
  features { "coda.v1.core", "coda.v1.memory", "coda.v1.sync", "coda.v1.threads" }
  target { triple "x86_64-unknown-linux-gnu" endian little pointer_width 64 features { "sse2" } address_spaces { address_space 0 generic 64 little, address_space 1 stack 64 little, address_space 2 heap 64 little, address_space 3 global 64 little, address_space 4 function 64 little, address_space 5 constant 64 little, address_space 6 thread_local 64 little, address_space 7 device 64 little } calling_conventions { coda, c, sysv64 } stack_alignment 16 max_alignment 64 object_format elf64 reloc_model static code_model small freestanding false dynamic_linking none dynamic_loader none symbol_versioning elf unwind_model itanium gc_model tracing debug_model dwarf feature_dispatch function }
  memory_profile @mt { model release_acquire allow_atomics false allow_mmio false allow_volatile false thread_scope process }
  sync @mutex { kind mutex ordering acq_rel scope process }
  fn @worker(%x: i32) -> (i32) cc coda effects { } inline normal {
    ^entry(%x: i32):
      return %x
  }
  fn @f(%s0: state) -> (i32, state) cc c effects { alloc, sync, blocking, read, trap } inline normal {
    ^entry(%s0: state):
      %sp, %sc = state_split_sync %s0, @mutex
      %h, %sp1 = thread_spawn @worker(%sc), state %sp
      %r, %sp2 = thread_join %h, state %sp1
      return %r, %sp2
  }
}
```

Expected diagnostic: `V636@1273`. The verifier reports V636 at the thread spawn.
The child entry `@worker` has signature `(i32) -> (i32)`, but a thread entry
must take the child state, its arguments, and return a result and the state.
The corrected entry takes and returns the child state.

Corrected module:

```text
module @neg {
  features { "coda.v1.core", "coda.v1.memory", "coda.v1.sync", "coda.v1.threads" }
  target { triple "x86_64-unknown-linux-gnu" endian little pointer_width 64 features { "sse2" } address_spaces { address_space 0 generic 64 little, address_space 1 stack 64 little, address_space 2 heap 64 little, address_space 3 global 64 little, address_space 4 function 64 little, address_space 5 constant 64 little, address_space 6 thread_local 64 little, address_space 7 device 64 little } calling_conventions { coda, c, sysv64 } stack_alignment 16 max_alignment 64 object_format elf64 reloc_model static code_model small freestanding false dynamic_linking none dynamic_loader none symbol_versioning elf unwind_model itanium gc_model tracing debug_model dwarf feature_dispatch function }
  memory_profile @mt { model release_acquire allow_atomics false allow_mmio false allow_volatile false thread_scope process }
  sync @mutex { kind mutex ordering acq_rel scope process }
  fn @worker(%s: state) -> (i32, state) cc coda effects { read } inline normal {
    ^entry(%s: state):
      %z = const i32 0
      return %z, %s
  }
  fn @f(%s0: state) -> (i32, state) cc c effects { alloc, sync, blocking, read, trap } inline normal {
    ^entry(%s0: state):
      %sp, %sc = state_split_sync %s0, @mutex
      %h, %sp1 = thread_spawn @worker(%sc), state %sp
      %r, %sp2 = thread_join %h, state %sp1
      return %r, %sp2
  }
}
```

The corrected module verifies. The child state is created by
`state_split_sync`, passed to the child entry, and merged by `thread_join`.

### V637: invalid channel element

Invalid module:

```text
module @neg {
  features { "coda.v1.core", "coda.v1.memory", "coda.v1.channels" }
  target { triple "x86_64-unknown-linux-gnu" endian little pointer_width 64 features { "sse2" } address_spaces { address_space 0 generic 64 little, address_space 1 stack 64 little, address_space 2 heap 64 little, address_space 3 global 64 little, address_space 4 function 64 little, address_space 5 constant 64 little, address_space 6 thread_local 64 little, address_space 7 device 64 little } calling_conventions { coda, c, sysv64 } stack_alignment 16 max_alignment 64 object_format elf64 reloc_model static code_model small freestanding false dynamic_linking none dynamic_loader none symbol_versioning elf unwind_model itanium gc_model tracing debug_model dwarf feature_dispatch function }
  memory_profile @single_thread { model single_thread allow_atomics false allow_mmio false allow_volatile false thread_scope thread }
  fn @f(%c: channel<state>) -> () cc coda effects { } inline normal {
    ^entry(%c: channel<state>):
      return
  }
}
```

Expected diagnostic: `V637@920`. The verifier reports V637 at the channel type.
A channel element must be first-class and non-linear; `state` is linear. The
corrected module uses an `i32` element.

Corrected module:

```text
module @neg {
  features { "coda.v1.core", "coda.v1.memory", "coda.v1.channels" }
  target { triple "x86_64-unknown-linux-gnu" endian little pointer_width 64 features { "sse2" } address_spaces { address_space 0 generic 64 little, address_space 1 stack 64 little, address_space 2 heap 64 little, address_space 3 global 64 little, address_space 4 function 64 little, address_space 5 constant 64 little, address_space 6 thread_local 64 little, address_space 7 device 64 little } calling_conventions { coda, c, sysv64 } stack_alignment 16 max_alignment 64 object_format elf64 reloc_model static code_model small freestanding false dynamic_linking none dynamic_loader none symbol_versioning elf unwind_model itanium gc_model tracing debug_model dwarf feature_dispatch function }
  memory_profile @single_thread { model single_thread allow_atomics false allow_mmio false allow_volatile false thread_scope thread }
  fn @f(%c: channel<i32>) -> () cc coda effects { } inline normal {
    ^entry(%c: channel<i32>):
      return
  }
}
```

The corrected module verifies. The channel handle is non-linear and its
element is a first-class non-linear type.

### V639: invalid landing pad

Invalid module:

```text
module @neg {
  features { "coda.v1.core", "coda.v1.memory", "coda.v1.exceptions" }
  target { triple "x86_64-unknown-linux-gnu" endian little pointer_width 64 features { "sse2" } address_spaces { address_space 0 generic 64 little, address_space 1 stack 64 little, address_space 2 heap 64 little, address_space 3 global 64 little, address_space 4 function 64 little, address_space 5 constant 64 little, address_space 6 thread_local 64 little, address_space 7 device 64 little } calling_conventions { coda, c, sysv64 } stack_alignment 16 max_alignment 64 object_format elf64 reloc_model static code_model small freestanding false dynamic_linking none dynamic_loader none symbol_versioning elf unwind_model itanium gc_model tracing debug_model dwarf feature_dispatch function }
  memory_profile @single_thread { model single_thread allow_atomics false allow_mmio false allow_volatile false thread_scope thread }
  fn @f(%s: state) -> (i32, state) cc coda effects { read, trap } inline normal {
    ^entry(%s: state):
      %e, %s1 = landingpad, state %s
      %t = exception_tag %e
      return %t, %s1
  }
}
```

Expected diagnostic: `V639@1031`. The verifier reports V639 at the landing pad.
A `landingpad` is only the entry of a handler function or a function-level
`unwind ^pad` block; the entry block of a normal function is neither. The
corrected module removes the landing pad.

Corrected module:

```text
module @neg {
  features { "coda.v1.core", "coda.v1.memory", "coda.v1.exceptions" }
  target { triple "x86_64-unknown-linux-gnu" endian little pointer_width 64 features { "sse2" } address_spaces { address_space 0 generic 64 little, address_space 1 stack 64 little, address_space 2 heap 64 little, address_space 3 global 64 little, address_space 4 function 64 little, address_space 5 constant 64 little, address_space 6 thread_local 64 little, address_space 7 device 64 little } calling_conventions { coda, c, sysv64 } stack_alignment 16 max_alignment 64 object_format elf64 reloc_model static code_model small freestanding false dynamic_linking none dynamic_loader none symbol_versioning elf unwind_model itanium gc_model tracing debug_model dwarf feature_dispatch function }
  memory_profile @single_thread { model single_thread allow_atomics false allow_mmio false allow_volatile false thread_scope thread }
  fn @f(%s: state) -> (i32, state) cc coda effects { read, trap } inline normal {
    ^entry(%s: state):
      %z = const i32 0
      return %z, %s
  }
}
```

The corrected module verifies. The function declares `read` and `trap` as a
superset of its body, which contains only `const` and `return`.

### V640: missing GC barrier

Invalid module:

```text
module @neg {
  features { "coda.v1.core", "coda.v1.memory", "coda.v1.gc" }
  target { triple "x86_64-unknown-linux-gnu" endian little pointer_width 64 features { "sse2" } address_spaces { address_space 0 generic 64 little, address_space 1 stack 64 little, address_space 2 heap 64 little, address_space 3 global 64 little, address_space 4 function 64 little, address_space 5 constant 64 little, address_space 6 thread_local 64 little, address_space 7 device 64 little } calling_conventions { coda, c, sysv64 } stack_alignment 16 max_alignment 64 object_format elf64 reloc_model static code_model small freestanding false dynamic_linking none dynamic_loader none symbol_versioning elf unwind_model itanium gc_model tracing debug_model dwarf feature_dispatch function }
  memory_profile @single_thread { model single_thread allow_atomics false allow_mmio false allow_volatile false thread_scope thread }
  fn @f(%s0: state) -> (state) cc coda effects { alloc, gc, write, trap } inline normal {
    ^entry(%s0: state):
      %g, %s1 = gc_alloc gc<2>, 8, align 8, state %s0
      %child, %s2 = gc_alloc gc<2>, 4, align 4, state %s1
      %s3 = store gc<2>, %child, %g, align 8, state %s2
      return %s3
  }
}
```

Expected diagnostic: `V640@1140`. The verifier reports V640 at the store. A store
of a GC reference into a GC origin requires a `gc_barrier` in the same block
with no intervening safepoint. The corrected module adds the barrier.

Corrected module:

```text
module @neg {
  features { "coda.v1.core", "coda.v1.memory", "coda.v1.gc" }
  target { triple "x86_64-unknown-linux-gnu" endian little pointer_width 64 features { "sse2" } address_spaces { address_space 0 generic 64 little, address_space 1 stack 64 little, address_space 2 heap 64 little, address_space 3 global 64 little, address_space 4 function 64 little, address_space 5 constant 64 little, address_space 6 thread_local 64 little, address_space 7 device 64 little } calling_conventions { coda, c, sysv64 } stack_alignment 16 max_alignment 64 object_format elf64 reloc_model static code_model small freestanding false dynamic_linking none dynamic_loader none symbol_versioning elf unwind_model itanium gc_model tracing debug_model dwarf feature_dispatch function }
  memory_profile @single_thread { model single_thread allow_atomics false allow_mmio false allow_volatile false thread_scope thread }
  fn @f(%s0: state) -> (state) cc coda effects { alloc, gc, write, trap } inline normal {
    ^entry(%s0: state):
      %g, %s1 = gc_alloc gc<2>, 8, align 8, state %s0
      %child, %s2 = gc_alloc gc<2>, 4, align 4, state %s1
      %s3 = store gc<2>, %child, %g, align 8, state %s2
      %s4 = gc_barrier %g, %child, state %s3
      return %s4
  }
}
```

The corrected module verifies. The barrier records the edge for the collector.

### V643: invalid feature dispatch

Invalid module:

```text
module @neg {
  features { "coda.v1.core", "coda.v1.fnptr", "coda.v1.feature_dispatch" }
  target { triple "x86_64-unknown-linux-gnu" endian little pointer_width 64 features { "sse2" } address_spaces { address_space 0 generic 64 little, address_space 1 stack 64 little, address_space 2 heap 64 little, address_space 3 global 64 little, address_space 4 function 64 little, address_space 5 constant 64 little, address_space 6 thread_local 64 little, address_space 7 device 64 little } calling_conventions { coda, c, sysv64 } stack_alignment 16 max_alignment 64 object_format elf64 reloc_model static code_model small freestanding false dynamic_linking none dynamic_loader none symbol_versioning elf unwind_model itanium gc_model tracing debug_model dwarf feature_dispatch function }
  memory_profile @single_thread { model single_thread allow_atomics false allow_mmio false allow_volatile false thread_scope thread }
  fn @v(%x: i32) -> (i32) cc coda effects { } inline normal {
    ^entry(%x: i32):
      return %x
  }
  dispatch @d : fn<cc coda, effects { }, (i32) -> (i32)> {
    variant @v priority 0
  }
}
```

Expected diagnostic: `V643@1020`. The verifier reports V643 at the dispatch
declaration. Every dispatch variant must reference a function with a
`requires` attribute. The corrected module adds `requires { "sse2" }` to the
variant.

Corrected module:

```text
module @neg {
  features { "coda.v1.core", "coda.v1.fnptr", "coda.v1.feature_dispatch" }
  target { triple "x86_64-unknown-linux-gnu" endian little pointer_width 64 features { "sse2" } address_spaces { address_space 0 generic 64 little, address_space 1 stack 64 little, address_space 2 heap 64 little, address_space 3 global 64 little, address_space 4 function 64 little, address_space 5 constant 64 little, address_space 6 thread_local 64 little, address_space 7 device 64 little } calling_conventions { coda, c, sysv64 } stack_alignment 16 max_alignment 64 object_format elf64 reloc_model static code_model small freestanding false dynamic_linking none dynamic_loader none symbol_versioning elf unwind_model itanium gc_model tracing debug_model dwarf feature_dispatch function }
  memory_profile @single_thread { model single_thread allow_atomics false allow_mmio false allow_volatile false thread_scope thread }
  fn @v(%x: i32) -> (i32) cc coda effects { } requires { "sse2" } inline normal {
    ^entry(%x: i32):
      return %x
  }
  dispatch @d : fn<cc coda, effects { }, (i32) -> (i32)> {
    variant @v priority 0
  }
}
```

The corrected module verifies. The variant carries the required target feature.

### V645: invalid SIMD type

Invalid module:

```text
module @neg {
  features { "coda.v1.core", "coda.v1.simd" }
  target { triple "x86_64-unknown-linux-gnu" endian little pointer_width 64 features { "sse2" } address_spaces { address_space 0 generic 64 little, address_space 1 stack 64 little, address_space 2 heap 64 little, address_space 3 global 64 little, address_space 4 function 64 little, address_space 5 constant 64 little, address_space 6 thread_local 64 little, address_space 7 device 64 little } calling_conventions { coda, c, sysv64 } stack_alignment 16 max_alignment 64 object_format elf64 reloc_model static code_model small freestanding false dynamic_linking none dynamic_loader none symbol_versioning elf unwind_model itanium gc_model tracing debug_model dwarf feature_dispatch function }
  memory_profile @single_thread { model single_thread allow_atomics false allow_mmio false allow_volatile false thread_scope thread }
  type @bad = vector<i32, 0>
}
```

Expected diagnostic: `V645@900`. The verifier reports V645 at the vector type.
A vector lane count is in 1 through 65535 and the total vector bit width is at
most 65536; lane count 0 is invalid. The corrected type has four lanes.

Corrected module:

```text
module @neg {
  features { "coda.v1.core", "coda.v1.simd" }
  target { triple "x86_64-unknown-linux-gnu" endian little pointer_width 64 features { "sse2" } address_spaces { address_space 0 generic 64 little, address_space 1 stack 64 little, address_space 2 heap 64 little, address_space 3 global 64 little, address_space 4 function 64 little, address_space 5 constant 64 little, address_space 6 thread_local 64 little, address_space 7 device 64 little } calling_conventions { coda, c, sysv64 } stack_alignment 16 max_alignment 64 object_format elf64 reloc_model static code_model small freestanding false dynamic_linking none dynamic_loader none symbol_versioning elf unwind_model itanium gc_model tracing debug_model dwarf feature_dispatch function }
  memory_profile @single_thread { model single_thread allow_atomics false allow_mmio false allow_volatile false thread_scope thread }
  type @ok = vector<i32, 4>
}
```

The corrected module verifies. The vector has four `i32` lanes and a total
width of 128 bits, which the baseline `sse2` target feature covers.

### Remaining V630 through V651 and V720 through V739

The following table completes the complete-v1 V-code coverage. Each entry
names the invalid construct and the expected diagnostic. V720 through V727
are the effects, concurrency, and verifier codes of the complete v1 feature
set; V728 through V739 are the target and ABI codes. A module with one of
these violations is rejected before lowering.

| Code | Name | Invalid construct or condition | Expected diagnostic |
| --- | --- | --- | --- |
| V630 | `invalid_effect_row` | A row variable is not bound by the function or type, or a declared operation is malformed. | `V630` |
| V631 | `effect_row_mismatch` | The declared row does not cover an instruction, call, handler, or `fail`/`throw` contribution. | `V631` |
| V632 | `invalid_allowance` | An instantiation violates a row variable allowance, for example `e <= { read, write }` instantiated with `{ alloc }`. | `V632` |
| V633 | `invalid_handler` | The handled row is not a subset of the explicit ambient row. | `V633` |
| V634 | `invalid_continuation` | A continuation is used twice, is not consumed, or escapes its handler. | `V634` |
| V635 | `invalid_fail` | A `fail`, `try`, `alloc_try`, or failure handler is malformed. | `V635` |
| V636 | `invalid_thread` | A thread instruction, handle, entry signature, ownership transfer, or detached-safety condition is invalid. | `V636` |
| V637 | `invalid_channel` | A channel type or channel operation is invalid, including a linear element type. | `V637` |
| V638 | `invalid_future` | A future or task instruction, handle, suspension, linear capture, or row binding is invalid. | `V638` |
| V639 | `invalid_exception` | An exception declaration, `throw`, catch, landing pad, or unwind is invalid. | `V639` |
| V640 | `invalid_gc` | A GC reference, root, barrier, or collection is invalid, including a missing barrier. | `V640` |
| V641 | `invalid_region` | A region declaration, token, effect, or authority is invalid. | `V641` |
| V642 | `invalid_dynamic` | A dynamic import, export, loader operation, or symbol is invalid. | `V642` |
| V643 | `invalid_feature_dispatch` | A `feature_test`, `requires` attribute, or dispatch table is invalid. | `V643` |
| V644 | `invalid_debug_record` | A core debug record is malformed or would alter execution semantics. | `V644` |
| V645 | `invalid_simd_type` | A vector or mask type, lane count, lane width, lane operation, shuffle index, reduction order, or unaligned attribute is invalid. | `V645` |
| V646 | `invalid_wide_integer` | An `int<N>` or `uint<N>` width, layout, arithmetic, shift, conversion, or overflow form is invalid. | `V646` |
| V647 | `invalid_f128` | An `f128` type, literal, operation, conversion, or target support is invalid. | `V647` |
| V648 | `invalid_fin_range` | A `fin<N>` range, bound, layout, operation, or conversion is invalid. | `V648` |
| V649 | `invalid_collection_or_view` | A slice, `vec`, tuple, or mutable-view layout, element type, length, ownership, or writeability is invalid. | `V649` |
| V650 | `invalid_niche_layout` | A niche layout or attribute is invalid or inconsistent with the target. | `V650` |
| V651 | `invalid_fastmath` | A fast-math attribute is invalid, attached to a non-float operation, or not allowed by the feature set. | `V651` |
| V720 | `unsupported_thread_model` | The target or environment cannot support the declared thread model. | `V720` |
| V721 | `invalid_dynamic_linkage` | A dynamic import, export, relocation, or loader declaration is invalid. | `V721` |
| V722 | `unsupported_dynamic_linking` | The target cannot support dynamic linking, for example a descriptor with `dynamic_linking none` and a dynamic declaration. | `V722` |
| V723 | `unsupported_gc` | The target cannot support garbage-collected references. | `V723` |
| V724 | `unsupported_exceptions` | The target cannot support exception unwinding. | `V724` |
| V725 | `unsupported_feature_dispatch` | The target cannot support runtime feature detection, for example `feature_dispatch none` with a `feature_test`. | `V725` |
| V726 | `invalid_unwind_abi` | The unwinding ABI or exception table is inconsistent with the target. | `V726` |
| V727 | `invalid_thread_abi` | The thread entry or thread ABI is inconsistent with the target. | `V727` |
| V728 | `gc_boundary_violation` | A GC reference, root, barrier, stack map, or safepoint is invalid at a foreign boundary. | `V728` |
| V729 | `unwind_boundary_violation` | An exception crosses a `nounwind` boundary or the unwind metadata is invalid. | `V729` |
| V730 | `component_abi_violation` | A WIT world, Canonical ABI, borrow scope, handle, or component export is invalid. | `V730` |
| V731 | `debug_metadata_violation` | A debug section changes the loadable image or is inconsistent. | `V731` |
| V732 | `feature_mix_violation` | A link mixes feature variants without a guard or dispatch edge. | `V732` |
| V733 | `dynamic_symbol_violation` | A dynamic symbol, import, export, interposition, or version is invalid. | `V733` |
| V734 | `board_vector_violation` | A board vector table, startup, or interrupt handler is invalid. | `V734` |
| V735 | `abi_extension_mismatch` | An ABI extension record is missing, malformed, or mismatched. | `V735` |
| V736 | `invalid_debug_model` | The debug model or debug section is inconsistent with the target. | `V736` |
| V737 | `invalid_board_profile` | A board block is missing, malformed, or inconsistent. | `V737` |
| V738 | `invalid_component_identity` | A component block or WIT world is invalid. | `V738` |
| V739 | `invalid_symbol_versioning` | The symbol-versioning model or version is invalid. | `V739` |

The complete v1 V-code set is closed. An unknown V-code is not emitted, and a
module that uses a feature without its flag is rejected with V116 rather than
with a feature-specific V6xx code. The V6xx codes check the construct after
the feature is declared; the V7xx codes check the target and ABI capability.

### V722: unsupported dynamic linking

Invalid module:

```text
module @neg {
  features { "coda.v1.core", "coda.v1.fnptr", "coda.v1.dynamic" }
  target { triple "x86_64-unknown-linux-gnu" endian little pointer_width 64 features { "sse2" } address_spaces { address_space 0 generic 64 little, address_space 1 stack 64 little, address_space 2 heap 64 little, address_space 3 global 64 little, address_space 4 function 64 little, address_space 5 constant 64 little, address_space 6 thread_local 64 little, address_space 7 device 64 little } calling_conventions { coda, c, sysv64 } stack_alignment 16 max_alignment 64 object_format elf64 reloc_model static code_model small freestanding false dynamic_linking none dynamic_loader none symbol_versioning elf unwind_model itanium gc_model tracing debug_model dwarf feature_dispatch function }
  memory_profile @single_thread { model single_thread allow_atomics false allow_mmio false allow_volatile false thread_scope thread }
  fn @f() -> () cc c effects { } inline normal {
    ^entry():
      return
  }
  dynamic_import @puts : fn<cc c, effects { external }, (i32) -> (i32)> from "libc.so.6" as "puts"
}
```

Expected diagnostic: `V722@988`. The verifier reports V722 at the dynamic import.
The target descriptor selects `dynamic_linking none`, so the target cannot
support the dynamic declaration. The corrected descriptor selects the dynamic
relocation model, ELF dynamic linking, and ELF symbol versioning.

Corrected module:

```text
module @neg {
  features { "coda.v1.core", "coda.v1.fnptr", "coda.v1.dynamic" }
  target { triple "x86_64-unknown-linux-gnu" endian little pointer_width 64 features { "sse2" } address_spaces { address_space 0 generic 64 little, address_space 1 stack 64 little, address_space 2 heap 64 little, address_space 3 global 64 little, address_space 4 function 64 little, address_space 5 constant 64 little, address_space 6 thread_local 64 little, address_space 7 device 64 little } calling_conventions { coda, c, sysv64 } stack_alignment 16 max_alignment 64 object_format elf64 reloc_model dynamic code_model small freestanding false dynamic_linking both dynamic_loader elf symbol_versioning elf unwind_model itanium gc_model tracing debug_model dwarf feature_dispatch function }
  memory_profile @single_thread { model single_thread allow_atomics false allow_mmio false allow_volatile false thread_scope thread }
  fn @f() -> () cc c effects { } inline normal {
    ^entry():
      return
  }
  dynamic_import @puts : fn<cc c, effects { external }, (i32) -> (i32)> from "libc.so.6" as "puts"
}
```

The corrected module verifies. The target descriptor and the dynamic import
are consistent.

### V725: unsupported feature dispatch

Invalid module:

```text
module @neg {
  features { "coda.v1.core", "coda.v1.feature_dispatch" }
  target { triple "x86_64-unknown-linux-gnu" endian little pointer_width 64 features { "sse2" } address_spaces { address_space 0 generic 64 little, address_space 1 stack 64 little, address_space 2 heap 64 little, address_space 3 global 64 little, address_space 4 function 64 little, address_space 5 constant 64 little, address_space 6 thread_local 64 little, address_space 7 device 64 little } calling_conventions { coda, c, sysv64 } stack_alignment 16 max_alignment 64 object_format elf64 reloc_model static code_model small freestanding false dynamic_linking none dynamic_loader none symbol_versioning elf unwind_model itanium gc_model tracing debug_model dwarf feature_dispatch none }
  memory_profile @single_thread { model single_thread allow_atomics false allow_mmio false allow_volatile false thread_scope thread }
  fn @f() -> (i32) cc c effects { } inline normal {
    ^entry():
      %b = feature_test "sse2"
      %r = zext i1 i32 %b
      return %r
  }
}
```

Expected diagnostic: `V725@971`. The verifier reports V725 at the `feature_test`.
The target descriptor selects `feature_dispatch none`, so the target cannot
support runtime feature detection. The corrected descriptor selects
`feature_dispatch function`.

Corrected module:

```text
module @neg {
  features { "coda.v1.core", "coda.v1.feature_dispatch" }
  target { triple "x86_64-unknown-linux-gnu" endian little pointer_width 64 features { "sse2" } address_spaces { address_space 0 generic 64 little, address_space 1 stack 64 little, address_space 2 heap 64 little, address_space 3 global 64 little, address_space 4 function 64 little, address_space 5 constant 64 little, address_space 6 thread_local 64 little, address_space 7 device 64 little } calling_conventions { coda, c, sysv64 } stack_alignment 16 max_alignment 64 object_format elf64 reloc_model static code_model small freestanding false dynamic_linking none dynamic_loader none symbol_versioning elf unwind_model itanium gc_model tracing debug_model dwarf feature_dispatch function }
  memory_profile @single_thread { model single_thread allow_atomics false allow_mmio false allow_volatile false thread_scope thread }
  fn @f() -> (i32) cc c effects { } inline normal {
    ^entry():
      %b = feature_test "sse2"
      %r = zext i1 i32 %b
      return %r
  }
}
```

The corrected module verifies. `feature_test` is pure and has no trap.

### V736: invalid debug model

Invalid module:

```text
module @neg {
  features { "coda.v1.core" }
  target { triple "x86_64-unknown-linux-gnu" endian little pointer_width 64 features { "sse2" } address_spaces { address_space 0 generic 64 little, address_space 1 stack 64 little, address_space 2 heap 64 little, address_space 3 global 64 little, address_space 4 function 64 little, address_space 5 constant 64 little, address_space 6 thread_local 64 little, address_space 7 device 64 little } calling_conventions { coda, c, sysv64 } stack_alignment 16 max_alignment 64 object_format elf64 reloc_model static code_model small freestanding false dynamic_linking none dynamic_loader none symbol_versioning elf unwind_model itanium gc_model tracing debug_model codeview feature_dispatch function }
  memory_profile @single_thread { model single_thread allow_atomics false allow_mmio false allow_volatile false thread_scope thread }
  fn @f() -> () cc c effects { } inline normal {
    ^entry():
      return
  }
}
```

Expected diagnostic: `V736@702`. The verifier reports V736 at the `debug_model`
field. The x86-64 ELF profile uses the `dwarf` debug model, not `codeview`.
The corrected descriptor selects `debug_model dwarf`.

Corrected module:

```text
module @neg {
  features { "coda.v1.core" }
  target { triple "x86_64-unknown-linux-gnu" endian little pointer_width 64 features { "sse2" } address_spaces { address_space 0 generic 64 little, address_space 1 stack 64 little, address_space 2 heap 64 little, address_space 3 global 64 little, address_space 4 function 64 little, address_space 5 constant 64 little, address_space 6 thread_local 64 little, address_space 7 device 64 little } calling_conventions { coda, c, sysv64 } stack_alignment 16 max_alignment 64 object_format elf64 reloc_model static code_model small freestanding false dynamic_linking none dynamic_loader none symbol_versioning elf unwind_model itanium gc_model tracing debug_model dwarf feature_dispatch function }
  memory_profile @single_thread { model single_thread allow_atomics false allow_mmio false allow_volatile false thread_scope thread }
  fn @f() -> () cc c effects { } inline normal {
    ^entry():
      return
  }
}
```

The corrected module verifies. The debug model matches the target profile.

### V739: invalid symbol versioning

Invalid module:

```text
module @neg {
  features { "coda.v1.core" }
  target { triple "x86_64-unknown-linux-gnu" endian little pointer_width 64 features { "sse2" } address_spaces { address_space 0 generic 64 little, address_space 1 stack 64 little, address_space 2 heap 64 little, address_space 3 global 64 little, address_space 4 function 64 little, address_space 5 constant 64 little, address_space 6 thread_local 64 little, address_space 7 device 64 little } calling_conventions { coda, c, sysv64 } stack_alignment 16 max_alignment 64 object_format elf64 reloc_model static code_model small freestanding false dynamic_linking none dynamic_loader none symbol_versioning macho unwind_model itanium gc_model tracing debug_model dwarf feature_dispatch function }
  memory_profile @single_thread { model single_thread allow_atomics false allow_mmio false allow_volatile false thread_scope thread }
  fn @f() -> () cc c effects { } inline normal {
    ^entry():
      return
  }
}
```

Expected diagnostic: `V739@648`. The verifier reports V739 at the
`symbol_versioning` field. The x86-64 ELF profile uses ELF symbol versioning,
not the Mach-O model. The corrected descriptor selects
`symbol_versioning elf`.

Corrected module:

```text
module @neg {
  features { "coda.v1.core" }
  target { triple "x86_64-unknown-linux-gnu" endian little pointer_width 64 features { "sse2" } address_spaces { address_space 0 generic 64 little, address_space 1 stack 64 little, address_space 2 heap 64 little, address_space 3 global 64 little, address_space 4 function 64 little, address_space 5 constant 64 little, address_space 6 thread_local 64 little, address_space 7 device 64 little } calling_conventions { coda, c, sysv64 } stack_alignment 16 max_alignment 64 object_format elf64 reloc_model static code_model small freestanding false dynamic_linking none dynamic_loader none symbol_versioning elf unwind_model itanium gc_model tracing debug_model dwarf feature_dispatch function }
  memory_profile @single_thread { model single_thread allow_atomics false allow_mmio false allow_volatile false thread_scope thread }
  fn @f() -> () cc c effects { } inline normal {
    ^entry():
      return
  }
}
```

The corrected module verifies. The symbol-versioning model matches the target
profile.
