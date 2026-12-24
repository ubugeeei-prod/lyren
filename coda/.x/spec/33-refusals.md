# Coda cookbook: negative verifier examples

[← 32-programs-02](32-programs-02.md) · [Contents](README.md) · [33-refusals-02 →](33-refusals-02.md)

[Extension proposal](contracts.md#extension-proposal) · “Wire v1” here denotes the proposed format · Part 1 of 6

This chapter continues in the following files.

- [33 · 3. Wire v1 V-code examples](33-refusals-02.md)
- [33 · V622: invalid disjointness certificate](33-refusals-03.md)
- [33 · V712: freestanding target descriptor field](33-refusals-04.md)
- [33 · 6. V-codes for the complete v1 features](33-refusals-05.md)
- [33 · V736: invalid debug model](33-refusals-06.md)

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
[`36-registry.md`](36-registry.md). The v1 diagnostic format and the
ten-stage check order are in
[`14-verifier.md`](14-verifier.md). The frozen v0
JSON format and its P1-P9 diagnostics are in
[`28-wire-v0.md`](28-wire-v0.md). The migration policy is in
[`29-migration.md`](29-migration.md).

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
