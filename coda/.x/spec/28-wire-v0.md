# Wire v0 normative behavior

[← 27-roadmap-04](27-roadmap-04.md) · [Contents](README.md) · [29-migration →](29-migration.md)

[Wire v0 contract](contracts.md#wire-v0)

History: upstream removed Wire v0 at `21b7b071`. This chapter describes the
format that the base revision of this branch still has.

Status: normative for the frozen Wire v0 JSON format and for the current
one-shot verifier, one-shot compiler, and native session library. This
document does not define Wire v1. Wire v1 is specified separately in
`../17-wire.md` and the files listed in the master ledger.

The current project name is Coda. Plectra is the legacy name used before
commit `1ca47c67`. The Wire v0 reader, its P1-P9 diagnostics, and its Wasm
Core binary version 1 emitter are frozen. New behavior is added in Wire
v1 or in a new feature, not by extending the v0 JSON schema.

## 1. Module schema

The input is one JSON module object. The only permitted top-level fields
are `version`, `exports`, and `functions`. Field order is arbitrary. The
module object must contain exactly these three fields. An unknown field is
P4 at the opening quote of the field key. A duplicate field is P4 at the
opening quote of the later field key. A missing field is P4 at the closing
brace of the object that lacks it.

| Field | JSON type | Required | Value and checks |
| --- | --- | --- | --- |
| `version` | number | yes | Must be exactly `0`. The form `-0` is accepted as zero. Any other value is P4 at the value position. |
| `exports` | array of name strings | yes | Must be nonempty. Every entry must be a valid name. Entries must be distinct after decoding. Every entry must resolve to a declared function. |
| `functions` | array of function objects | yes | Must be nonempty and contain at most 10,000 entries. |

A function object has exactly these four fields:

| Field | JSON type | Required | Value and checks |
| --- | --- | --- | --- |
| `name` | name string | yes | Valid name, distinct from every other function name after decoding. |
| `args` | number | yes | Exact integer in `0..128`. A value above 128 is P6 at the value position. |
| `body` | array of instruction arrays | yes | At most 10,000 instructions. The empty array is legal when at least one value exists for `ret`. |
| `ret` | number | yes | Exact integer that names an existing value. The raw guard is `ret < 10,128`. |

Function field order is arbitrary. A function body may appear before its
`args` field. The verifier records the minimum arity required by body
operands and compares that minimum with `args` when the function object
closes.

The JSON subset uses only objects, arrays, strings, and numbers. Boolean,
null, and nested object forms are not part of the schema. Whitespace is
limited to byte values `0x09`, `0x0A`, `0x0D`, and `0x20`. Whitespace
after the top-level object is accepted. Any other trailing byte is P1 at
the first non-whitespace byte after the object. Empty input is P1 at
offset 0. Input containing only whitespace is P1 at the end-of-file
offset. A raw NUL byte inside a name is P2 at that byte; a raw NUL
elsewhere is a structural failure reported under P1.

`exports` and `functions` are required to be nonempty. An empty array is
P1 at the closing bracket. `body` is the only array that may be empty. An
empty `name` string is P2 at the closing quote. These rules are distinct:
an empty export array is P1, while an empty name string is P2.

## 2. Names and decoding

Every name, every field key, and every instruction name passes through
the same decoder. A decoded name must match:

```
[a-z][a-z_0-9]{0,95}
```

The decoded length is 1 through 96 bytes. The first character is an
ASCII lower-case letter. Later characters are ASCII lower-case letters,
underscore, or digit. The name is compared by its decoded UTF-8 byte
sequence. Two spellings with the same decoded bytes are the same name.

The decoder accepts `\u00XX` escapes. The `\u` must be followed by exactly
four hexadecimal digits. The upper byte must be zero. The decoded
character must satisfy the name rule at its position. The following
failures are P1: a backslash escape other than `\u`, and a malformed
hexadecimal digit. The following failures are P2: an upper byte other
than zero, a decoded character outside the name alphabet, a first
character that is not `a-z`, a later character outside `a-z`, `_`, and
`0-9`, an empty name, and a decoded length above 96. The P2 offset for an
over-long name is the 97th decoded character position; if that character
is an escape, the offset is the backslash that begins the escape. The P2
offset for an invalid escape is the backslash. The P2 offset for an
invalid non-escaped byte is that byte.

Because field keys and instruction names use the same decoder, escaped
field keys and escaped instruction names are accepted. For example, the
field key `"\u0076ersion"` and the instruction name `"\u0061dd"` are
accepted. After decoding, an unknown field is P4 and an unknown
instruction is P8. A decoded name that violates the name rule is P2
before the unknown-field or unknown-instruction check.

The one-shot verifier decodes names in place inside the input buffer and
writes a NUL terminator. Diagnostic offsets always refer to the original
raw input. An escape occupies six raw bytes and one decoded character.
The one-shot symbol table has 16,384 eight-byte slots and accepts at most
10,000 distinct names. Its hash is `hash * 37 + character`, reduced
modulo 16,384, with linear probing at `hash + 1`. A slot records the
decoded spelling position, arity plus one, a declaration flag, and an
export flag. The session reader has 4,096 slots, accepts at most 3,000
distinct names, and uses Fibonacci hashing. The slot is
`821000 + (((hash * 2654435769) / 1048576) * 8)`, where `hash` is the
base-37 hash `hash * 37 + character` of the decoded name, and a retry
probes with `hash + 3364880384`, which advances to the next slot. A
3,001st session name fails with status 1 and does not change published
state. These table sizes and hash functions are implementation rules of
the current readers, not JSON schema rules.

## 3. Numbers

All numeric fields use one exact-integer number parser. This includes
`version`, `args`, `ret`, every operand value index, and the value of
`const`. The parser accepts a decimal or exponent form that denotes an
exact integer. It never rounds a fractional value to an integer.

The accepted grammar is:

* An optional leading `-`.
* An integer part that is either the single digit `0` or a nonzero digit
  followed by zero or more digits.
* An optional fraction consisting of `.` and one or more digits.
* An optional exponent consisting of `e` or `E`, an optional `+` or `-`,
  and one or more digits.

A leading `+` is P1 at the `+` byte. A leading zero followed by another
digit is P1 at the second digit. An empty fraction is P1 at the dot. An
empty exponent is P1 at the position where the first exponent digit is
expected, that is, after the optional exponent sign. An invalid exponent
digit is P1 at the first byte that is not an exponent digit. A missing
integer part is P1 at the position where the first integer digit is
expected, after the optional leading `-`.

The value must fit the signed 32-bit domain `-2147483648..2147483647`.
Accumulation is exact. When the magnitude first reaches or exceeds 2^31+1
(2147483649) during digit accumulation, the result is P3 at that digit.
The magnitude 2^31 (2147483648) is accepted for a negative value; for a
positive value it is P3 at the number start position. The value
-2147483649 therefore fails at its last digit, while 2147483648 fails at
the number start. Fractional digits must be exactly cancelled by trailing
zeros and a positive exponent. If they cannot be cancelled, the result is
P3 at the number start position. A zero value is exempt from the exactness
rule: `0.0`, `0E+2`, and `-0e999999999999` are accepted as zero.

The implementation accumulates the magnitude of an exponent only while
the accumulated value is below 1,000,000. Later digits are read but not
added, so the accumulator saturates near 9,999,999. This cap is not
stated in the README and is an implementation rule. A nonzero value with
an exponent at or beyond this saturation becomes P3 at the number start
position. The accumulator also reports P3 at the offending digit when the
number magnitude first reaches or exceeds 2^31+1 during parsing; for example
`1.00000000000000001` is P3 at the first digit that crosses the domain.

Index fields are read as signed 32-bit integers and then used as unsigned
32-bit residues. For example, a negative index `-1` becomes a very large
residue and fails an operand or return range check with P7. Only the
value of `const` uses the negative signed value as an arithmetic value.

## 4. Values and instructions

Values are numbered from zero. Function arguments are values
`0..args-1`. Instruction `i`, counting from zero inside the body, defines
value `args + i`. An operand must name a value that exists before the
instruction that uses it. The verifier records the maximum arity needed
by all operands and requires `need <= args` when the function object
closes. An operand that exceeds this requirement is P7 at the function
closing brace. The implementation also checks `r < i + 128` at the
operand start and reports P7 there; this early guard follows from
`args <= 128` and `need <= args` and does not change the accepted set.

The complete instruction set is:

| Form | Operands | Result | Checks |
| --- | --- | --- | --- |
| `["const", n]` | one i32 literal | new value `args + i` | `n` must parse as an exact signed i32. A missing or extra element is P1. |
| `["add", a, b]` | two value indices | new value `args + i` | Both operands must be earlier values. Arithmetic is modulo 2^32. |
| `["sub", a, b]` | two value indices | new value `args + i` | Both operands must be earlier values. Arithmetic is modulo 2^32. |
| `["mul", a, b]` | two value indices | new value `args + i` | Both operands must be earlier values. Arithmetic is modulo 2^32. |
| `["call", name, ...args]` | a callee name and zero through 128 value indices | new value `args + i` | The callee must resolve to a declared function with the same arity. Calls may be forward, recursive, or mutually recursive. |

An unknown instruction name is P8 at the first character of the name; if
the name begins with an escape, the offset is the backslash. An
instruction with the wrong number of operands is P1 at the structural
position where the mismatch is detected. A call argument count above 128
is P6 at the comma before the 129th argument. A call arity that disagrees
with the recorded arity of the callee is P6 at the closing bracket of the
call array. A declaration whose arity disagrees with a previously
recorded arity is P6 at the closing brace of the later function object.

A symbol has one arity shared by every declaration and every call. The
first declaration or call that mentions the symbol fixes that arity.
Later declarations and calls must agree. A call to a name that is never
declared, and an export that names no declaration, are P5 at the closing
brace of the module. The count of distinct names must equal the number of
unique function declarations; this count check also runs at the module
closing brace. A duplicate function declaration is P5 at the closing
brace of the later function object. A duplicate export is P5 at the
opening quote of the later export name. Export order does not affect
semantics and does not affect output ordering.

Every function in the module is verified, including functions that are
not exported and functions that cannot be reached from an export. The
verifier does not check termination. A function body with no instructions
is legal when `args` supplies at least one value; the return index then
selects an argument. A function with zero arguments and zero instructions
has no value to return: a present `ret` fails P7 and a missing `ret` fails
P4. Each function has exactly one block and returns exactly one i32 value.

## 5. Limits

| Item | Limit or condition | Diagnostic and offset |
| --- | --- | --- |
| Input bytes | At most 819,200 bytes. Exactly 819,200 is accepted. | P1 at offset 819,200 when the 819,201st byte is ingested. |
| Functions per module | At most 10,000 | P9 at the opening brace of the 10,001st function. |
| Instructions per function | At most 10,000 | P9 at the opening bracket of the 10,001st instruction. |
| Arguments per function | At most 128 | P6 at the `args` value. |
| Arguments per call | At most 128 | P6 at the comma before the 129th argument. |
| Distinct names | At most 10,000 | P9 at the first character of the 10,001st name; at the backslash if escaped. |
| Name length | 1 through 96 decoded bytes | P2 at the 97th character or at its escape backslash. |
| `ret` raw guard | `ret < 10,128` | P7 at the `ret` value. |
| `ret` semantic guard | `ret < args + ops` | P7 at the function closing brace. |
| Operand early guard | `r < i + 128` | P7 at the operand start. |
| Operand semantic guard | `need <= args` | P7 at the function closing brace. |
| `version` | Exactly 0 | P4 at the value position. |
| `exports` | Nonempty array | P1 at the closing bracket. |
| `functions` | Nonempty array | P1 at the closing bracket. |
| Termination | Not checked | No diagnostic. |

The 819,200-byte cap is the P1 contract of the v0 reader. The README also
describes it as the B0 arena input cap. This specification freezes the
cap as observable v0 reader behavior and records that its origin is a
host and implementation resource limit. A v0 reader must not accept a
larger input merely because a host has more memory. A v0 compatibility
mode inside a later reader must preserve the same cap.

The 10,000-name limit is separate from the 10,000-function limit. A name
that appears only in a call or an export counts toward the distinct-name
limit. With 10,000 function declarations and one extra export name, the
distinct-name count reaches 10,001 before a 10,001st function declaration
exists, so the name limit fires first. Limit failures are reported in
input order and left-to-right parse order. The first failure wins.
The input-size cap is checked during ingestion, before parsing begins. An
input with an 819,201st byte therefore reports P1 at offset 819,200 even
when an earlier byte would fail parsing. The parse-order rule applies to
inputs that pass ingestion.

## 6. Diagnostics and check order

The one-shot verifier reads one complete module from standard input.
Success writes no bytes. Rejection writes exactly:

```
P<reason>@<byte offset>
```

followed by LF, then performs a `write 256` byte trap. The offset is the
zero-based byte position in the original input where the failure was
established. Tests require empty standard error, the expected standard
output bytes, and exit status 0 for acceptance and 1 for rejection.

P1 through P9 conditions are:

| Code | Conditions |
| --- | --- |
| P1 | Input above 819,200 bytes. Malformed structure: missing or mismatched `{`, `}`, `[`, `]`, `:`, `,`, or quote; unexpected end of input. A trailing non-whitespace byte after the top-level object. An escape other than `\u`, or a malformed hexadecimal digit in an escape. A malformed number grammar: empty fraction, empty exponent, invalid exponent digit, missing integer part, leading zero followed by a digit, or leading `+`. An empty `exports` array. An empty `functions` array. |
| P2 | A name character outside the rule. An empty name. A name longer than 96 decoded bytes. A `\uXXXX` escape with a nonzero upper byte. A decoded escape character outside the name alphabet. |
| P3 | A number outside the signed i32 domain. A number that is not an exact integer. An accumulator overflow while parsing a number. A saturated nonzero exponent. |
| P4 | An unknown field. A duplicate decoded field. A missing required field. A `version` value other than 0. |
| P5 | Two declarations with the same decoded name. Two exports with the same decoded name. An unresolved name that appears in a call or an export. A mismatch between the number of distinct names and the number of unique declarations. |
| P6 | A call arity that disagrees with the recorded arity. A declaration arity that disagrees with the recorded arity. A call with more than 128 arguments. An `args` field above 128. |
| P7 | An operand index at or above `i + 128`. A `ret` field at or above 10,128. A `ret` at or above `args + ops`. An operand that needs more than `args` values. |
| P8 | An instruction name that is not `const`, `add`, `sub`, `mul`, or `call`. |
| P9 | More than 10,000 distinct names. More than 10,000 functions. More than 10,000 instructions in one function. |

The verifier makes one left-to-right pass. It follows the input field
order and processes functions in declaration order. The first failure
calls the reject path. Wasm liveness is not used during verification:
dead functions, unexported functions, and uncalled functions are checked
exactly like live functions.

At the closing brace of a function object, checks run in this order:

1. `name` is present; otherwise P4 at the closing brace.
2. `args` was present; the missing-field sentinel is 129. A present `args`
   value at or above 129 has already failed with P6 at the `args` value.
3. `ops` was present; the missing-field sentinel is 10,001. A present
   10,001st instruction has already failed with P9 at the instruction
   bracket.
4. `ret` was present; the missing-field sentinel is 10,128. A present
   `ret` value at or above 10,128 has already failed with P7 at the `ret`
   value.
5. The name has not already been declared; otherwise P5 at the closing
   brace.
6. The recorded arity matches; otherwise P6 at the closing brace.
7. `need <= args`; otherwise P7 at the closing brace.
8. `ret < args + ops`; otherwise P7 at the closing brace.
9. Consume the closing brace.

At the closing brace of the module object, checks run in this order:

1. `version` is present; otherwise P4.
2. `exports` is present; otherwise P4. An empty `exports` array has
   already failed with P1 at the closing bracket.
3. `functions` is present; otherwise P4. An empty `functions` array has
   already failed with P1 at the closing bracket.
4. The number of distinct names equals the number of functions;
   otherwise P5.
5. Consume the closing brace.
6. The top-level parse position equals the input length; otherwise P1 at
   the first trailing byte.

Because this order is normative for the current reader, an input with
several independent violations reports the first violation encountered
in this sequence. For example, a function that both lacks a field and has
an arity mismatch reports the missing-field P4 at the closing brace before
the arity P6.

Fixed diagnostic positions from the current test corpus include:

| Input or condition | Expected |
| --- | --- |
| `["add",0,1]` with `args=1` | P7 at the function closing brace, because `need=2` exceeds `args=1`. |
| `["add",128,0]` with `args=1` | P7 at the operand start, because the early guard fires. |
| `["const",0],["mul",1,2]` with `args=1` | P7 at the function closing brace, because the operand refers to a future value. |
| `["call","missing"]` | P5 at the module closing brace. |
| `["call","main"]` with `main` arity 1 | P6 at the call closing bracket. |
| `["xor",0,0]` | P8 at the instruction-name start. |
| Duplicate export `main` | P5 at the second export name. |
| Duplicate function declaration | P5 at the later function closing brace. |
| Unknown field `argc` | P4 at the field key. |
| Missing `ret` | P4 at the function closing brace. |
| `args: 129` | P6 at the `args` value. |
| 97-character name | P2 at the 97th character. |
| 96-character name followed by an escaped 97th character | P2 at the escape backslash. |
| 819,201-byte input | P1 at offset 819,200. |
| 10,001 instructions | P9 at the 10,001st instruction bracket. |
| 10,001 functions | P9 at the 10,001st function brace. |
| 10,001 distinct names | P9 at the 10,001st name start. |
| `ret: 10128` with 128 arguments and 10,000 instructions | P7 at the `ret` value. |
| `1e999999999999` | P3 at the number start. |
| `-2147483649` | P3 at the digit position. |
| `01` | P1 at the second digit. |
| `1.` | P1 at the dot. |
| Duplicate `version` | P4 at the later field key. |
| `poly.json` plus ` null` | P1 at the trailing byte. |

## 7. Scalar execution semantics

The scalar fragment of `../semantics.md` defines the v0 execution meaning.
The entire module is validated before execution. A verifier rejection
precedes execution and has no execution trace. An export is invoked at
its declared arity. Values are elements of the integers modulo 2^32.
Signed wire literals map to residues. Return bits are compared without
relying on host signed overflow.

A frame contains the function, the next instruction index, and an ordered
vector initially containing the arguments. A stack records suspended
caller frames. Each transition takes exactly one of these steps:

* A constant appends its residue and advances the instruction index.
* `add`, `sub`, and `mul` append the residue computed from their two
  indexed operands and advance the instruction index.
* A call snapshots the argument values in operand order, advances and
  suspends the caller, then pushes a fresh callee frame. The module has
  no implicit continuation value.
* At the end of a block, the return index is selected. The value is
  appended to the waiting caller after popping the callee frame. At the
  outermost return, that selected value finishes the invocation.

Every listed instruction runs, even when its result is unused. A
recursive cycle can diverge. A fuel stop, host stack exhaustion, or an
engine limit is inconclusive for mathematical divergence; it is not
evidence that the program diverges.

A bounded interpreter charges one unit before each transition, including
the return transition. Entry setup costs zero units. A module with a
single `add` and a return needs two units; one unit is inconclusive and
two units complete. A caller that invokes an identity callee needs three
units. These units are the execution fuel of the Coda scalar semantics.
They are distinct from the C0 and B0 native runtime fuel that bounds a
native process.

The current checkout contains the verifier and the Wasm compiler, but no
Coda scalar interpreter and no runner for `../../tests/semantics.jsonl`.
The semantics file remains the specification oracle. Its 14 rows mix v0
scalar cases with future graph, memory, and pass obligations. Future rows
are not v0 encodings and do not change the v0 reader.

## 8. Wasm Core binary version 1 output

The current compiler reads one Wire v0 module from standard input and
writes a WebAssembly Core binary with binary version 1 to standard
output. The README calls this output "Wasm v1"; that name refers to the
WebAssembly Core binary version 1, not to Wire v1. The header is:

```
00 61 73 6d 01 00 00 00
```

The output contains only four sections, in this order:

| Section | ID | Contents | Ordering |
| --- | --- | --- | --- |
| type | 1 | One `(i32...)->i32` type for each arity used by a live function. | Arity ascending. |
| function | 3 | The type index of each live function. | Function name in ASCII ascending order. |
| export | 7 | Each exported live function as name, kind 0, and function index. | Export name in ASCII ascending order. |
| code | 10 | The body of each live function. | Function name in ASCII ascending order. |

No memory, table, global, import, start, data, or custom section is
emitted. The module has no memory operations and no imported effects.
The type section emits only arities used by live functions. Function
indices start at zero in ASCII name order. Export input order does not
affect output order; an export list `["main","aaa"]` still emits `aaa`
before `main`.

A function type has all-i32 parameters and one i32 result. A body is
encoded as follows:

1. The body size as an unsigned LEB128 integer.
2. Locals declaration: `0x00` when the instruction count is zero;
   otherwise `0x01`, the instruction count as LEB128, and `0x7f` for one
   i32 local group.
3. One encoding for each instruction.
4. `0x20`, the return value index as LEB128, and `0x0b` for `end`.

Parameters occupy locals `0..args-1`. The result of instruction `i`
occupies local `args + i`. The Wire value index is used directly as the
Wasm local index. Every instruction result receives `0x21` and its local
index after the instruction encoding, even when the result is unused.

Instruction encodings are:

* `const`: `0x41` followed by the signed LEB128 i32 literal.
* `add`: `local.get` of the first operand, `local.get` of the second
  operand, then `0x6a`.
* `sub`: the same two `local.get` operations, then `0x6b`.
* `mul`: the same two `local.get` operations, then `0x6c`.
* `call`: `local.get` for each argument in operand order, then `0x10`
  and the final function index as LEB128.

The final function index is the index after dead-function removal.
Recursive calls are direct calls with the same encoding. No explicit
trap instruction is emitted. A function's return is the trailing
`local.get` and `end`, not a separate return instruction.

Liveness roots are the exported functions. The compiler queues exports,
follows call edges, and marks reached functions live. A function that is
not reached from an export is verified but is not emitted. A live
function encodes all of its instructions; v0 has no branch or
dead-instruction elimination. A call from a dead function does not make
its callee live. Removing dead functions can change live function
indices, which is why resolved call indices are part of the session cache
key.

The compiler does not treat the name `main` specially. It exports exactly
the names listed in Wire `exports`. The example module and the RPN front
end happen to export `main`; that is a property of those producers, not a
compiler rule. This specification does not require the v0 emitter to
validate its own Wasm output; verifier acceptance does not by itself
prove Wasm validity. A v1 backend must validate its output before
publication. The v0 output is byte-deterministic for a fixed input.

The sizing helper `leb_width` in `../../../native/order.lr` returns one
byte below 128, two bytes below 16,384, and three bytes otherwise; it
reserves space and is not the encoder. The actual encoders `leb` in
`../../../native/main.lr` and `append_leb` in
`../../../native/session_module.lr` emit minimal LEB128 and would use four
bytes at 2^21 and above. Current section and body lengths stay below
2^21: the v0 input cap is 819,200 bytes and the session module reservation
is 120,000 bytes. Any future increase to the input cap requires
revisiting this width assumption.

The process contract is: read one complete Wire v0 module from stdin,
write Wasm to stdout, write the P diagnostic line to stdout and exit 1 on
a Wire error, and exit 0 on success. A fresh process is used per request.
Output is kept private until the child exits zero. A runtime trap can
leave short output, so a caller forwards diagnostics on failure and
publishes the destination only on success. Standard error is expected to
be empty.

## 9. Current native sessions: fixed values

The native session library is a separate build that uses the shared
`wire.lr` scalar helpers and a recoverable reader. The following values
are fixed by the current implementation and its tests.

| Item | Value |
| --- | --- |
| Workspace | 862,800 bytes. |
| Input window start | 108,016. |
| Input window capacity | 108,000 bytes. |
| Model capacity | 108,000 bytes. |
| Module reservation | 120,000 bytes. |
| Pending and splice area | 108,000 bytes. |
| Fragment cache area | 234,984 bytes. |
| Cache buckets | 2,048. |
| Touched slots | 3,000 entries of 3 bytes each. |
| Symbol table | 4,096 slots of 8 bytes each, at offsets 821,000 through 853,768. |
| Live-function queue | 3,000 entries of 3 bytes each, at offsets 853,800 through 862,800. |
| Distinct session names | At most 3,000. |
| Cache limit encoding | 24 bits. |
| Cache limit clamp | 16,777,215. |
| Reference cache limit | 4,096. |
| Cache-disabled limit | 0. |
| Session instances per process | One. |
| C0 source limit for a session build | 81,919 bytes. |
| C0 arena frame reservation | 65,536 bytes of the 1,048,576-byte arena. |
| Approximate remaining caller budget | 120,240 bytes after the 862,800-byte workspace. |

The session workspace is allocated once by `session_workspace 0`. A
session update consumes its input synchronously and keeps its own source
copy. The caller owns the input buffer. The session does not write the
input window during start, reset, or replace; only the caller writes that
window during updates. `session_save` writes the module over the input
window explicitly.

The current session cache key contains the decoded function name plus a
NUL, arity as one byte, the `ret` value index as two little-endian bytes,
and each instruction. Instruction tags are 65 for `const`, 16 for `call`,
and 106, 107, and 108 for `add`, `sub`, and `mul`. A constant stores its
value as four little-endian bytes. A call stores the decoded target name
plus NUL, the final Wasm function index as two bytes, the target arity as
one byte, and each argument value index as two bytes. A binary arithmetic
instruction stores its two operand value indices as two bytes each. The
bucket is `hash * 37 + byte`, reduced modulo 2,048. The hash only selects
a bucket; equality compares the full key bytes.

The detailed API, status values, counters, eviction, settlement,
in-place edit, fallback, rollback, and v1 session architecture are
normative in `../24-sessions.md`.

## 10. Boundary between Wire v0 and Wire v1

Wire v0 is the JSON format in this document. Wire v1 is a different
format with canonical text and canonical binary encodings. JSON is not a
Wire v1 encoding. The following requirements from `../semantics.md` are
future internal-representation obligations, not v0 encodings and not
accepted by the v0 reader:

* Graph requirements: typed block parameters, explicit terminal edges,
  dead-block checking, one entry with no incoming edges, one terminator
  per block, fresh SSA definitions, exact edge arity and types,
  same-block prior definition or cross-block dominance, explicit
  parameter passing in entry-unreachable regions, parallel snapshot of
  edge operands including loop back edges, a Boolean-consuming
  conditional with only the selected edge running, and distinguishable
  calls, returns, checked traps, and divergent runs.
* Memory and state requirements: address space, width, alignment, access
  kind, required permission, and checked incoming state token; state
  frames, live allocation generations with initialized byte ranges and
  access authority, thread events, and an external trace; exclusive state
  transfer on alternative edges; certified disjointness or a shared
  synchronization protocol for concurrent splits; joins that cannot mint
  permissions (the v1 state-token chapter defines the intersection rule);
  fresh allocation origins at reused addresses; load and store
  checks before mutation; free consuming a matching owner; explicit
  checked guards or declared external assumptions; no implicit poison;
  target byte order, scalar layout, synchronization, trap policy, and
  imported effects specified by generic clients; rejection of unknown
  required semantics before optimization.
* Pass obligations: preservation of entry ABI, returns, externally
  observable memory, traps, calls, volatile and device events, and
  divergence; trace admission and required progress; lifetime-preserving
  origin matching; validation against module revision, input facts,
  target features, and memory profile; structural recheck after
  rewriting; exact-width constant folding; effect, failure, and
  divergence conditions for dead-instruction removal; origin, interval,
  decoding, state, and non-observable-access conditions for load
  elimination; parallel edge moves in block fusion; register-allocation
  witnesses; instruction-selection simulation with a decreasing stutter
  measure; retention of the last checked body for optional rewrites;
  blocking publication on required failed validation; proof records with
  input, output, rule, side conditions, simulation relation, and checker
  revision; recomputation from both bodies; no trust in optimizer
  assertions or passing samples; evidence outside emitted programs.

In Wire v1, a function with one or more state effects has exactly one
`state` parameter in the first parameter position and exactly one `state`
result in the last result position. A function with no state effect has
no `state` parameter and no `state` result. Wire v0 has no state
parameter and no state result.

In Wire v1, an instruction whose `Traps` column is non-empty contributes
the `trap` control effect to its containing function's effect set, in
addition to its state effects. A `call`, `call_indirect`, `tailcall`, or
`tailcall_indirect` contributes the callee's `trap` and `diverge` control
effects to the caller. The `diverge` effect comes only from a `diverge`
terminator or from a call to a function with the `diverge` effect.

A v0 reader must reject a v1 module. A v1 reader may expose a separate
v0 compatibility mode, but that mode must not silently upgrade v0
semantics to v1 semantics. The v0 scalar fragment remains the v0
execution meaning. Wire v0 verification alone establishes none of the
future lowering or validation claims listed above.
