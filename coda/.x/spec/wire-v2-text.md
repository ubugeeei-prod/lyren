# Wire v2 text notation (`.coda`)

[Contents](README.md) · [Binary format](wire-v2-binary.md) ·
[Roadmap](roadmap.md) · [Decisions](decisions.md#adr-084) · [Contracts](contracts.md)

Status: approved ([ADR-084](decisions.md#adr-084)), partly implemented.
[`coda_dis`](../../graph/dis.md) prints this notation and
[`coda_asm`](../../graph/asm.md) reads it, both without protocols.

`.coda` is the lossless, 1:1 human-readable surface notation for
[Wire v2 `.cw`](wire-v2-binary.md). It aligns with Lyren's Unicode-first symbol
philosophy ([02-language.md](../../../lyren/.x/spec/02-language.md),
[03-syntax.md](../../../lyren/.x/spec/03-syntax.md)) while remaining LL(1) with
one-token lookahead and flat single-instruction SSA lines.

## 1. Role and correspondence with `.cw`

- **Human dump and test notation.** Compiler tools exchange canonical `.cw` across
  pipes and artifacts (and any future in-process stage fusion uses the in-memory graph
  directly), never serializing or reparsing through `.coda` on the compilation path.
  `.coda` exists as a human-readable dump and inspection format (`coda_dis`), plus a
  lossless input format for hand-authored tests and debugging (`coda_asm`).
- **Single verifier.** `.coda` carries no independent verification rules. `coda_asm`
  parses `.coda` into canonical `.cw`, and `coda_dis` prints `.cw` or in-memory IR as
  `.coda`.
- **Self-delimited module.** Every module is wrapped in `coda 2 { ... }`, giving an
  unambiguous closing token `}` without reading to EOF.
- **Exact round-trip.** Semantic sections round-trip 1:1 between `.coda` and `.cw`.
  Human names for `%val` and `^blk` survive round-trip when `.cw` includes the closed
  optional `0x80 NAMES` section; without it, `coda_dis` prints canonical `%0`, `%1`,
  `^0`, `^1`.
- **Flat expressions and shared types.** Each line inside a block is one flat
  instruction or one terminator. A module may bind `type #k := <type>` in increasing order
  from zero. References use earlier numbers. Equality stays structural
  ([ADR-008](decisions.md#adr-008)). Print each composite once in TYPETAB order,
  using its zero-based index and referring to children by index. Only the
  defining occurrence expands one level. Parse by interning children first.
  Reject cycles, duplicate definitions and unused bindings. A binding
  counts as used when its interned type is reachable, including implicitly
  through a matching function signature. A function
  declaration spells its outer signature inline with child references.
  This bounds printing even for a DAG with many paths to one leaf.

## 2. Lexical rules and Unicode Profile 1

`.coda` pins [Unicode 17.0.0](https://www.unicode.org/versions/Unicode17.0.0/) (UCD, NFC,
XID) and never depends on the host locale
([03-syntax.md](../../../lyren/.x/spec/03-syntax.md)):

- **Encoding and layout.** Input is UTF-8; malformed bytes are diagnosed before parsing.
  A leading BOM is trivia. CRLF counts as one line break. Line comments start with `//`.
  Newlines separate statements inside blocks and module declarations; horizontal
  whitespace separates tokens.
- **`Bidi_Control` refusal.** The twelve bidirectional control characters (`U+061C`,
  `U+200E`, `U+200F`, `U+202A..U+202E`, `U+2066..U+2069`) are refused everywhere outside
  string/byte escapes, including comments and literals. Diagnostics name the character
  and its `\u{...}` escape; formatters refuse such input too.
- **`Default_Ignorable_Code_Point` refusal.** Default ignorables are refused in
  identifiers before NFC normalization.
- **Sigils and identifier scopes.**

| Sigil | Namespace | Lexical rule |
| --- | --- | --- |
| `$name` | Mappings and protocols | Same ASCII rule as functions, unique in the module |
| `@name` | Functions and imports | ASCII `^[a-z][a-z_0-9]{0,95}$` (matches `.cw` `STRTAB`, keeping core S0 verifiers free of Unicode tables) |
| `%id` | SSA values (and import arg index `%k`) | Either an unsigned decimal (`0` or `[1-9][0-9]*`, no leading zeros) or a Unicode `XID_Start`/`_` + `XID_Continue`/`_` identifier normalized to NFC (no case folding; duplicate NFC names in one function are rejected) |
| `^id` | Basic block labels | Same numeric-or-Unicode-NFC rule as `%id` (unique within each function) |
| `#k` | Type index, shape index or outcome index in `← #k` | Unsigned decimal (`0`, `1`, ...) |
| `!name` | Attributes (`!args`, `!memory`, `!all`, `!need(...)`) | ASCII keyword |
| `_` | Default `switch` arm wildcard | Lone underscore only |

## 3. Literals

- **Integers.** Signed decimal or `0x`-prefixed hexadecimal with explicit `:i32` or
  `:i64` type suffix when used as a `ValRef` operand (`0:i32`, `-1:i32`, `0xff:i32`,
  `10000000000:i64`). Out-of-range literals are refused; nothing truncates silently.
  Context-fixed immediates (`switch` case keys, `spend 10`, `enter 64`, `leave 64`,
  `slot 8@8`, `lane.i8 %v[3]`) omit the suffix.
- **Floats (bit-exact per [ADR-076](decisions.md#adr-076)).** Decimal and special forms
  (`2.0:f64`, `-0.0:f64`, `+inf:f64`, `-inf:f64`) plus exact bit-pattern literals
  `f32#0x7fc00001`, `f64#0x7ff8000000000000`, `f64#0x8000000000000000`. Canonical
  printing uses bit-pattern form for every NaN and any value whose decimal round-trip is
  not unique, preserving `-0.0` and all NaN payloads verbatim.
- **Vectors (F5).** `v128(0x00112233, 0x44556677, 0x8899aabb, 0xccddeeff)` (four `u32`
  lanes, lowest first).
- **Strings vs. byte literals ([03-syntax.md](../../../lyren/.x/spec/03-syntax.md#literals)).**
  - UTF-8 strings `"..."` (Wasm/C symbols): reject `\xHH` for every octet; use `\0`,
    `\n`, `\r`, `\t`, `\\`, `\"`, or `\u{H}`.
  - Byte literals (`data` only): `b"..."` permits `\xHH` and `\u{H}`; `x"01ff"` contains
    non-empty lowercase hex octet pairs without escapes.

## 4. Canonical Unicode symbols and ASCII input aliases

Every Unicode operator below and its ASCII input spelling produce the exact same token
and the exact same `.cw` bytes. `coda_dis` prints canonical Unicode by default (with an
optional `--ascii` flag).

Following [14-data.md](../../../lyren/.x/spec/14-data.md#arithmetic), Lyren's logical
operators `∧`, `∨`, and `¬` are **never** repurposed for bitwise operations; bitwise
operations use `&`, `|`, and `⊕` (ASCII `xor`). Binding uses `:=` and equality uses `=`
(no `==`), matching [02-language.md](../../../lyren/.x/spec/02-language.md).

| Meaning | Canonical Unicode | ASCII input | Notes |
| --- | :---: | :---: | --- |
| SSA binding | `:=` | `:=` | Multi-result: `%a, %b := ...` |
| Function arrow / jump | `→` | `->` | `fn(i32) → i32` / `→ ^loop(%n, 0:i32)` |
| Return (`return` / `return_as`) | `←` | `<-` | `← %acc` / `←` / `← #0 %p, %o, %s` |
| Tail call (`tail` / `tail_ref`) | `⇒` | `=>` | `⇒ @f(%a)` / `⇒ (%r)(%a)` |
| Branch arm (`switch`/`alloc`/`invoke`) | `↦` | `\|->` | `? %i { 0 ↦ ^done, _ ↦ ^step }` |
| Trap (`trap`) | `⊥` | `!!` | Terminates run; safe Lyren failures use values/edges |
| Integer arithmetic | `+`, `-`, `×`, `÷u`, `remu`, `÷s`, `rems` | `+`, `-`, `*`, `/u`, `remu`, `/s`, `rems` | `÷s`/`rems` truncate toward zero (`MIN ÷s -1 = MIN, rems = 0`); `remu`/`rems` avoid colliding with `%id` |
| Upper half | `%a mul_high_u %b` | `%a mul_high_u %b` | Of the whole product of two `i64` without a sign |
| Bitwise & shifts | `&`, `\|`, `⊕`, `≪`, `≫u`, `≫s` | `&`, `\|`, `xor`, `<<`, `>>u`, `>>s` | Shifts mask count mod width; `⊕`/`xor` avoid colliding with `^blk` |
| Integer comparison | `=`, `≠`, `<u`, `<s` | `=`, `!=`, `<u`, `<s` | Result is `i32` (`0` or `1`) |
| Float arithmetic & cmp (F1) | `+.`, `-.`, `×.`, `÷.`, `√`, `=.`, `<.`, `≤.` | `+.`, `-.`, `*.`, `/.`, `fsqrt`, `=.`, `<.`, `<=.` | IEEE-754 single rounding + canonical NaN |

## 5. Module declarations

Declarations inside `coda 2 { ... }` appear in the following source order (each optional
group omitted when empty):

```text
memory <pages>                                 // 1..65536 (i32 addresses)
memory wide <pages>                            // 65537..4294967296 (i64 addresses)
room   <bytes>                                 // 1..2147483647
shape  #<k> := <size>@<align> { <offset>: child #<j>, ... }
type   #<k> := <type>
data   <addr> = x"<hex>" | b"<bytes>"          // sorted, disjoint
imp    @<name> = <origin> (<b_args>) → <b_res> [choose <cond>] !<reach> [!stack(<bytes>)]
export @<name> [as c "<sym>" (<b_args>) → <b_res>]
map    $<name> = <base> + <size> align <a> [<widths>] <dir> <order>    // F3
proto  $<name> = <kind> <order> <scope> <grant_sig>                    // F3
@<name>(<params>) → <results> [!need(<arch.feat>, ...)] { <blocks> }
```

- **Import origins (`<origin>`):** `linux <n>`, `c "<sym>"`, `wasm "<mod>" "<name>"`, or
  `start <service>` (`argc`, `arg_size`, `arg_copy`, `exit`, `environment_size`,
  `environment_copy`).
- **Boundary types (`<b_args>`, `<b_res>`):** `i32`, `i64`, `f32`, `f64`, `s8`, `s16`,
  `u8`, `u16`, `flat.r[<len>]`, `flat.rw[<len>]`, `hid`, `hid(i64)` (plus F2 `ptr`/`own`/
  `state`), where `<len>` is a byte count or `%k × s` referencing 0-based parameter `k`.
- For maps, list allowed widths as increasing decimal bit counts separated
  by commas in brackets. Use the exact enumeration words from the
  [records](wire-v2-records.md#other-sections) for direction, bus order,
  protocol kind, order, scope and nonempty choose. A grant signature is a
  function type. Number shapes consecutively from zero in declaration order.
- **Reach:** `!args`, `!memory` or `!all`. `!stack(<bytes>)` behind it, from 1 to 2147483647,
  states how much of its stack a function of C takes. Only `c "<sym>"` can have it.

## 6. Types

| Form | Meaning |
| --- | --- |
| `i32`, `i64`, `f32`, `f64`, `v128` | Primitive words, floats, and 128-bit vector |
| `fn(<in...>) → <out>` | Non-null function reference (prefixed with `fn` to keep LL(1) distinct from grouped results) |
| `(<t...>) \| (<u...>)` | F2 multi-outcome results (`>= 2` outcomes, function/import/`fn` result position only). Single result `<t>` omits parens; void is `()` |
| `ptr`, `ptr(<align>)` | F2 owned pointer (`ptr` canonicalizes to `ptr(1)`) |
| `own`, `own(%p, <size>, <by>)` | F2 linear owner (`<by>` is `alloc`, `slot`, or `@import`) |
| `state`, `state[]`, `state[%p: <from>..<to> <mode>, ...]` | F2 linear state token (`state` = block-inferred, `state[]` = explicit empty grant set; `<mode>` is `r`, `w`, `rw`; return signatures may bind result names `(%p: ptr(8), ...)` to name returned pointers/lengths in `own`/`state`) |

Type and shape numbers have separate namespaces. A shape may name itself
or a later child. See [the layout rules](wire-v2-records.md#shapes).
`tree #k` is a linear, possibly empty tree. `nullable(<ptr-type>)` is a
borrowed pointer option. Use `shared.r` and `shared.rw` for shared grants.

A type reference can replace a composite wherever it occurs, including an
outcome list after an arrow. For ordinary multi-result lists use parentheses
and commas. Use the same rules for boundary results. Within a type binding
write each outcome as a parenthesized list, even a singleton.

A numeric SSA or block definition must equal its absolute ID. A named
definition still takes one ID. Result binders belong to their own outcome,
never to SSA or NAMES. Use `%out0`, `%out1`, ... for canonical result
binders, and `in(%k)` for a reference to input k from a result. Within
signature type definitions use numeric positions for same-list references.
A grant amount is a decimal literal or a place times a positive scale
(`%2 × 4`). A signature may use `own` or `state` without arguments only
where inference is allowed by the grant rules.

## 7. Instructions and terminators

Separate argument lists with commas. Infer result types from operands and
operators unless the operator carries its type. Begin each block with
`^id(<params>):`, omitting parentheses for zero parameters. Entry parameters
appear only in the function header. Bind each result in order. A value
operand accepts a literal wherever its type permits a pool constant.
Owned atomics use the corresponding flat spelling with `_at` before the
first dot and a final state operand. Print width, order and operation
suffixes with the [record spellings](wire-v2-records.md#blocks-and-operands).
For vector mnemonics without explicit arguments below, append the value
operands in record order separated by commas.

| Group | Syntax | Result types |
| --- | --- | --- |
| Int conversions | `wrap %a`, `zext %a`, `sext %a` | `i32`, `i64`, `i64` |
| Float conversions (F1) | `bits %a`, `fbits %a`, `u2f.f32 %a`, `u2f.f64 %a`, `s2f.f32 %a`, `s2f.f64 %a`, `widen %a`, `narrow %a`, `f2u.i32 %a`, `f2u.i64 %a`, `f2s.i32 %a`, `f2s.i64 %a` | Matching word/float |
| Calls & refs | `@f(%a, %b)`, `%p := &@f`, `(%p)(%a, %b)`, `%a := addr_of @f` | Callee results / `fn` ref / `i64` |
| Flat memory | `ld8 [%a]`, `ld16 [%a]`, `ld32 [%a]`, `ld64 [%a]`, `st8 [%a], %v`, `st16 [%a], %v`, `st32 [%a], %v`, `st64 [%a], %v`, `mcpy [%dst], [%src], %n`, `mfill [%dst], %v, %n` | `ld8..32`: `i32` (zero-ext), `ld64`: `i64`, stores/bulk: none |
| Actions & charges | `read`, `write %b`, `send %fd, [%a], %n`, `stop %c`, `chk %c`, `spend <n>`, `enter <n>`, `leave <n>`, `room` | `read`/`send`/`room`: `i32`, others: none |
| Flat F3 | `ald.<W>.<ord> [%a]`, `ast.<W>.<ord> [%a], %v`, `armw.<op>.<W>.<ord> [%a], %v`, `acas.<W>.<yes>.<no> [%a], %e, %n`, `fence.<ord>`, `spawn @f(<args>)`, `join %h`, `wait [%a], %b, %t`, `wake [%a], %k` | `spawn` gives an i32 handle, `join` consumes it, `wait` and `wake` give i32. `W` in `i8`/`i16`/`i32`/`i64`; `ord` in `rlx`/`acq`/`rel`/`ar`/`sc`; `acas` returns `(old, ok: i32)` |
| Flat F3 devices | `vld.<W> [$map + <offset> + %i]`, `vst.<W> [$map + <offset> + %i], %v` | [Mapping name, unsigned 64-bit byte offset and i32 value](wire-v2-records.md#device-operands). Write both offsets even for zero. |
| Owned F2 & F3 | `slot <sz>@<al>, %s`, `free %p, %o, %s`, `off %p, %n`, `addr %p`, `ld.<T>@<al> [%p], %s`, `st.<T>@<al> [%p], %v, %s`, `cpy_at [%to], [%fr], %n, %s`, `fill_at [%p], %v, %n, %s`, `cpy_in [%a], [%p], %n, %s`, `cpy_out [%p], [%a], %n, %s`, `split %s, %p, %n`, `merge %s0, %s1`, `ald_at`/`ast_at`/`armw_at`/`acas_at`, `share %s`, `unshare %s` | `T` in `i8`/`i16`/`i32`/`i64`/`f32`/`f64`/`v128`; `slot` returns `(ptr, own, state)`; `split` returns `(state, state)`; `ld.*` returns `(val, state)` |
| F4 | `empty #k`, `pack #k(%p, %o, %s, <children...>)`, `null ptr(8)`, `some %p` | Tree, tree, nullable pointer, nullable pointer |
| F4 endings | `unpack %t { node ↦ ^b, empty ↦ ^e }`, `if_some %q { some ↦ ^b, none ↦ ^e }` | Both edges allow extra arguments as for alloc |
| SIMD & CPU (F5) | `splat.<L> %x`, `lane.<L> %v[<k>]`, `set_lane.<L> %v[<k>], %x`, `shuffle [<k0..15>], %v, %w`, `vadd.<L>`, `vsub.<L>`, `vmul.<L>`, `vdiv.<F>`, `vsqrt.<F>`, `vfmin.<F>`, `vfmax.<F>`, `vand`, `vor`, `vxor`, `vshl.<I>`, `vshr_u.<I>`, `vshr_s.<I>`, `veq.<I>`, `vlt_u.<I>`, `vlt_s.<I>`, `vfeq.<F>`, `vflt.<F>`, `vfle.<F>`, `vselect %m, %v, %w`, `vbits.<L> %v`, `ld128 [%a]`, `st128 [%a], %v`, `sha256_two %x, %y, %k`, `sha256_abcd`, `sha256_efgh`, `sha256_mix %x, %y`, `sha256_next %x, %y, %z`, `cpu(<arch>.<feat>)` | Uses canonical Lyren processor names (`x64.avx2`, `aarch64.neon`, etc. per [35-abi.md](../../../lyren/.x/spec/35-abi.md#names-of-targets)) |
| Terminators | `← <vals>`, `← #<k> <vals>`, `→ ^b(<vals>)` (`→ ^b` for 0 args), `? %x { <c> ↦ ^b(<vals>), ..., _ ↦ ^d(<vals>) }`, `⇒ @f(<vals>)`, `⇒ (%r)(<vals>)`, `⊥`, `alloc %n@<al>, %s { ok ↦ ^b(<extra>), err ↦ ^e(<extra>) }`, `invoke @f(<args>) { 0 ↦ ^b(<extra>), ... }`, `invoke (%r)(<args>) { ... }` | Ends block |

## 8. Examples

```text
coda 2 {
  memory 1
  room 65536
  data 0x0000 = x"01ff"
  data 0x0010 = b"hello!\n"

  imp @write_out = linux 1 (i32, flat.r[%2 × 1], i64) → i64 !args
  imp @fd_write  = wasm "wasi_snapshot_preview1" "fd_write" (i32, flat.r[%2 × 8], i32, flat.rw[4]) → u16 !memory

  export @sum
  export @hypot as c "c_hypot" (f64, f64) → f64

  @sum(%n: i32) → i32 {
  ^0:
    → ^loop(%n, 0:i32)
  ^loop(%i: i32, %合計: i32):
    ? %i { 0 ↦ ^done, _ ↦ ^step }
  ^done:
    ← %合計
  ^step:
    %next := %合計 + %i
    %i2   := %i + -1:i32
    → ^loop(%i2, %next)
  }

  @hypot(%a: f64, %b: f64) → f64 {
  ^0:
    %a2 := %a ×. %a
    %b2 := %b ×. %b
    %s  := %a2 +. %b2
    %r  := √ %s
    ← %r
  }

  @twice(%f: fn(i32) → i32, %x: i32) → i32 {
  ^0:
    %y := (%f)(%x)
    ⇒ (%f)(%y)
  }

  // F2 owned memory: named return binder for outcomes and grants
  @box(%x: i64, %s: state[]) → (%out0: ptr(8), own(%out0, 8, alloc), state[%out0: 0..8 rw]) | (state[]) {
  ^0:
    alloc 8:i64@8, %s { ok ↦ ^ok, err ↦ ^oom }
  ^ok(%p: ptr(8), %o: own, %s1: state):
    %s2 := st.i64@8 [%p], %x, %s1
    ← #0 %p, %o, %s2
  ^oom(%s3: state):
    ← #1 %s3
  }

  @wide(%x: i32) → i32 !need(x64.avx2) {
  ^0:
    ← %x
  }
}
```

## 9. Names of operations and open points

The [table of operations](wire-v2-binary.md) and pages about passes name some operations
otherwise than the text:

| Operation | Text | Operation | Text |
| --- | --- | --- | --- |
| `extend_u` / `extend_s` | `zext` / `sext` | `check` | `chk` |
| `from_bits` | `fbits` | `copy` / `fill` | `mcpy` / `mfill` |
| `from_u` / `from_s` | `u2f.<F>` / `s2f.<F>` | `offset` / `address` | `off` / `addr` |
| `to_u` / `to_s` | `f2u.<T>` / `f2s.<T>` | `load_at` / `store_at` | `ld.<T>@<al>` / `st.<T>@<al>` |
| `rem_u` / `rem_s` | `remu` / `rems` | `feature` | `cpu(<arch>.<feat>)` |

- **Open point:** Formatter preference for `->` vs. `→` when formatting user-authored
  `.coda` files (whether to preserve source arrow spelling as in Lyren `03-syntax.md` or
  always normalize to `→`).
