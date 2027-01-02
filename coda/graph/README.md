# Coda graphs

A [Coda](../README.md) function is a CFG of blocks whose edges pass block parameters. Below, `@sum` sums `%0` down to `1`: `^1` takes counter `%1` and accumulator `%2`, branches on `0` to return `%2` in `^2`, or updates both in `^3` and jumps back to `^1`.

## Wire v2

Start with [Try it](../README.md#try-it) (same Bash session at repo root; `P` = tools, `D` = examples). Write [text](../.x/spec/wire-v2-text.md) and assemble the [binary module](wire.md):

```bash
cat > "$D/sum.coda" <<'CODA'
coda 2 {
  export @sum
  @sum(%0: i32) → i32 {
  ^0:
    → ^1(%0, 0:i32)
  ^1(%1: i32, %2: i32):
    ? %1 { 0 ↦ ^2, _ ↦ ^3 }
  ^2:
    ← %2
  ^3:
    %3 := %2 + %1
    %4 := %1 + -1:i32
    → ^1(%4, %3)
  }
}
CODA
"$P/coda_asm" < "$D/sum.coda" > "$D/sum.cw"
"$P/verify" < "$D/sum.cw"
"$P/coda_dis" < "$D/sum.cw" > "$D/printed.coda"
cmp "$D/sum.coda" "$D/printed.coda"
```

All four commands succeed silently. [Assembler](asm.md) and [binary reader](wire.md#the-graph-of-a-module) share one graph builder and verifier; [printer](dis.md) emits this spelling (preserving optional names, as in [names.coda](../../tests/compiler/coda/wire/text/names.coda)). Typed literals (e.g., `0:i32`) are unnumbered operands. Values number parameters and results from `0` in text order; blocks follow every dominator. See [execution rules](../.x/spec/semantics.md#execution), [run](#run-a-module), [compile](#compile-a-module), and [optimize](#optimize-a-module).

## Form

Declarations appear in this order (omitting unused kinds; full grammar in [wire-v2-text.md](../.x/spec/wire-v2-text.md)):

```text
coda 2 {
  memory PAGES
  room BYTES
  type #0 := TYPE
  data ADDRESS = x"BYTES"
  imp @NAME = ORIGIN (INPUTS) → RESULTS !REACH
  export @NAME
  map $NAME = BASE + SIZE align N [WIDTHS] DIRECTION ORDER
  @NAME(%0: TYPE, ...) → RESULTS { ^0: ... }
}
```

`memory`/`room` support [actions](#actions), `data` sets [start data](data.md), `imp` declares [imports](imports.md), `type` names reused types like [signatures](references.md), `export` can state a [signature for C](c_exports.md), and `map` declares a [device mapping](wire.md#device-mappings).
- Names match `^[a-z][a-z_0-9]{0,95}$`. Function names are distinct; exports are a non-empty list of distinct module functions.
- Functions return one type, a tuple `→ (i32, i32)`, or `→ ()`, have ≥ 1 block (`^0` takes parameters and forbids incoming edges), and may [require features](features.md).
- Types are `i32`, `i64` (sign-agnostic; ops specify signedness; narrower ints use `i32`), [floats](floats.md) (`f32`, `f64`), [vectors](vectors.md) (`v128`), and [function references](references.md) (`fn(i32) → i32`).

### Values

Values number sequentially from `0` across parameters, `^0` instruction results, `^1` inputs, etc. (calls define one value per result; some actions define none; names may substitute for numbers; explicit numbers must match, `T6`). Operands are earlier visible values (same or dominating block; unreachable blocks see only their own values) or typed literals (`7:i32`, `-1:i64` signed decimal; `0xffffffff:i32` raw hex bits; out-of-range is `T5`).

### Instructions

All operators also have [ASCII aliases](../.x/spec/wire-v2-text.md#4-canonical-unicode-symbols-and-ascii-input-aliases) (e.g., `*` for `×`).

| Instruction | Inputs | Result |
| --- | --- | --- |
| `%r := a + b`, `-`, `×` | Two matching ints | Result mod `2^32` or `2^64` |
| `%r := a mul_high_u b` | Two `i64` | Upper 64 bits of unsigned 128-bit product |
| `%r := a ÷u b`, `remu`, `÷s`, `rems` | Two matching ints | Unsigned or signed (round-to-zero) quotient/remainder |
| `%r := a & b`, `\|`, `⊕` | Two matching ints | Bitwise AND, OR, XOR |
| `%r := a ≪ b`, `≫u`, `≫s` | Two matching ints | Shift by `b mod width` (`≫s` sign-extends) |
| `%r := a = b`, `≠`, `<u`, `<s` | Two matching ints | `i32` (`1` or `0`) |
| `%r := wrap a` / `zext a`, `sext a` | `i64` / `i32` | Low `i32` / zero- or sign-extended `i64` |
| `+.`, `=.`, `f2s.i32` (+13), `splat`, `lane`, `vadd` (+23) | Float / vector operands | [Float](floats.md) and [vector](vectors.md) operations |
| `%r := @f(a, ...)` / `(%f)(a, ...)` | Callee/ref + args | Direct (incl. [import](imports.md)) or indirect call results |
| `%r := &@f` / `cpu(x64.avx2)` | – | Function [reference](references.md) / `i32` (`1` if [feature](features.md) present) |
| `%r := addr_of @f` | – | `i64`, the address of an [export for C](c_exports.md) |

### Actions

Inputs/results are `i32` except `ld64`/`st64` (`i64`) and flat addresses in a `memory wide PAGES` (`65,537..4,294,967,296`) module (`i64`; [wide addresses](../.x/spec/host.md#11a-wide-addresses)); addresses and counts are unsigned. Memory actions require `memory PAGES` or `memory wide PAGES` (65,536-byte pages); `enter`/`leave`/`room` require `room BYTES` (`1..2147483647`). See [memory-bounds example](../examples/README.md#memory-bounds).

| Action | Inputs | Result and effect |
| --- | --- | --- |
| `%r := ld8`/`ld16`/`ld32`/`ld64 [a]` | Address | Little-endian 1/2/4/8-byte load (`ld8`/`ld16` zero-extended to `i32`) |
| `st8`/`st16`/`st32`/`st64 [a], b` | Address, word (`i64` for `st64`) | Little-endian 1/2/4/8-byte store |
| `mcpy [a], [b], n` / `mfill [a], b, n` | Addr(s), [byte], count | Snapshot copy / byte fill; all-or-nothing trap (`n = 0` allows `addr == end`) |
| `%r := read` / `write a` | – / word | Next stdin byte (or `-1` EOF) / write low byte to stdout |
| `%r := send s, [a], n` | Stream, addr, count | Write `n` bytes after buffered `write`s; traps OOB (`n = 0` allows `end`); returns bytes sent or `< 0` |
| `chk a` / `stop a` | Word | Trap if `a == 0` / exit with low byte of `a` (producers follow `stop` with `⊥`) |
| `spend n` | `0..2147483647` | Subtract `n` budget units |
| `enter n` / `leave n` / `%r := room` | Bytes / – | Reserve (trap if short), release, or query remaining frame bytes |
| `ald`, `ast`, `armw`, `acas`, `fence`, `ld128`, `st128` | – | [Atomics](atomics.md) and [vector](vectors.md) memory accesses |
| `spawn`, `join`, `wait`, `wake` | – | [Thread](threads.md) lifecycle and futex ops |

Target support: all [Linux](../system/README.md#linux) backends, [aarch64 macOS](../arch/aarch64/README.md), interpreter, and [WASI compilers](#compile-a-module) support `send`/`stop` ([board](../arch/thumbv7m/README.md) and plain `compile` report `unsupported instruction`). Interpreter, Wasm compilers, and all [native lowerers](../machine/README.md#ranges-of-the-memory) support `ld16`/`ld64`/`st16`/`st64`/`mcpy`/`mfill` ([profile F0](../.x/spec/extensions.md#f0); boards lack `i64`, so [narrow](halves.md) splits `ld64`/`st64` into 4-byte accesses).

### Endings

| Ending | Effect |
| --- | --- |
| `← a, ...` / `→ ^b(a, ...)` | Return values / jump to `^b` with block arguments |
| `? a { n ↦ ^b(x), ..., _ ↦ ^c(y) }` | Switch `i32` `a` against ≥ 1 strictly ascending signed cases, else default `_` |
| `⇒ @f(a, ...)` / `⇒ (%r)(a, ...)` | Direct or [reference](references.md) tail call with matching result types |
| `⊥` | Trap |

## Nothing is undefined

Every valid instruction yields one defined result or traps: division traps only on `0` (`INT_MIN ÷s -1 == INT_MIN`, rem `0` per [16-division.md](../../lyren/.x/spec/16-division.md)); shifts wrap counts mod width; OOB memory accesses trap before mutating; in-bounds memory starts zeroed or from [start data](data.md). Stricter source rules (e.g., Lyren [shift/div preconditions](../../lyren/.x/spec/30-execution.md#operation-preconditions)) lower as explicit switches dropped only on checked evidence ([optimizer rule](../optimizations/rule.md#what-every-instruction-does)). Coda encodes no UB flags, poison values, or unreachable claims ([what Coda cannot say](../optimizations/rule.md#what-coda-cannot-say)); passes rely only on module semantics or recheckable facts (none defined yet; unknown facts are refused). Speculation lowers as explicit switches.

## Refusals

Valid modules produce no output; refusals print one line to stdout and exit `1`. Example (`D1@8` on truncated header):

```bash
head -c 8 "$D/sum.cw" | "$P/verify"
```

Decode errors start with `D` ([wire.md](wire.md#answers)), text errors with `T` ([asm.md](asm.md#answers)), and graph errors with `G` (`G2@sum.3.1` = function.block.instruction, ending = last+1). Check order: `G7@data` (start data without memory), [imports](imports.md#refusals), [exports](references.md#refusals) with their [signatures for C](c_exports.md#the-signature), then per function: all edge targets (`G4`), then blocks/instructions in order checking arity, missing memory/room (`G7`), left-to-right operand visibility (`G1`) and types (`G2`), and switch cases (`G5`, then edges).

| Code | Reason |
| --- | --- |
| `G1` / `G2` / `G3` | Undefined/non-dominating operand / type mismatch / wrong arity on return, edge, or call |
| `G4` / `G5` / `G6` | Missing edge target or jump to `^0` / non-ascending switch case / bad tail-call results or import tail call |
| `G7` | Memory op or start data without `memory`, or `enter`/`leave`/`room` without `room`, or an access that its [device mapping](wire.md#device-mappings) does not permit |
| `G9` | > 16,384 values, > 65,535 instructions/block, or excess reference [signatures](references.md#limits) |
| `G10` / `G11` | Reference to import or in export signature, `addr_of` without an [export for C](c_exports.md#the-signature) or a signature for C that does not fit / invalid [atomic order](atomics.md#orders) (checked before `G7`) |
| `G12`–`G14` | Invalid [thread](threads.md#refusals) (import, non-void, or with `spend`), [vector](vectors.md#instructions) export (`G13@exports.NAME`), or unguarded/exported [feature-gated](features.md#guarded-functions) function |

**Graph limits:** 8,192 functions and imports combined; 81,920 name bytes (+1/name); 4,096 blocks/fn; 65,535 instrs/block; 16,384 values/fn; 1,024 switch cases; 240,000 cells/fn (2-byte cells, [code.lyr](code.lyr); `sum` takes 45); 2,400,000 cells/module; 65,536 narrow or 2^32 wide memory pages (4 GiB / 256 TiB); 16,777,216 start-data bytes.

**Work budget:** Native tools get 5B instruction units per MiB requested. Work = cells + 16×(blocks + imports) + call results + [signatures](references.md#limits). `verify` requests 32 MiB and refuses > 3,800,000 work (counting 1 per 25 [start-data](data.md) bytes) as `unsupported size` (≤ 28,000 units/work). In Dec 2026, the largest repo tool ([generator](../../lyren/generate/README.md), 249,693 records) took 532,000 cells / 808,000 work (642,000 / 992,000 post-passes); [C0's max image](../../lyren/bootstrap/b0/README.md#length) (655,360 records) scales to ~1,680,000 cells / 2,610,000 work. Native lowerers can split across [several runs](../machine/README.md#several-runs).

### Graph capacity

[Wire v2](../.x/spec/wire-v2-binary.md#10-limits-refusals-fuel-and-pass-obligations)
allows 65,536 functions and imports **in total**. The [reader](wire_functions.lyr)
checks that count before the smaller [name table](places.lyr) limit.
For example, 8,192 definitions plus one import exceed the table. With
all other limits met, 8,193 through 65,536 give `unsupported size` on
this reader. A count of 65,537 at the wire check gives `D7`.

The [assembler](asm_main.lyr) and [verifier](check_main.lyr) already request
[32 MiB](../../lyren/.x/spec/s0/README.md#filter-memory-and-module-capacity).
When a module needs more than 8,192 names, test a table of 16,384.
Keep space for 2,400,000 code cells and accept every large body that fit
before. Test both many small functions and a few large ones. Measure peak
storage and work on the same inputs before and after changing the tables.

For a boundary check with the [tools above](#wire-v2), assemble one
export and a sequence of short functions. At 8,192 the module must pass
`verify`. At 8,193 this assembler exits 1 with `unsupported size`.
A larger implementation should accept both and repeat the check at
its own boundary.

```bash
for n in 8192 8193; do
  awk -v n="$n" 'BEGIN {
    print "coda 2 {\n  export @a0"
    for (i = 0; i < n; i++)
      print "  @a" i "() → i32 {\n  ^0:\n    ← 0:i32\n  }"
    print "}"
  }' > "$D/n$n.coda"
done
"$P/coda_asm" < "$D/n8192.coda" > "$D/n8192.cw"
"$P/verify" < "$D/n8192.cw"
status=0
"$P/coda_asm" < "$D/n8193.coda" > "$D/refusal" || status=$?
test "$status" = 1
printf 'unsupported size\n' | cmp - "$D/refusal"
```

## Run a module

The [reference interpreter](run.lyr) reads `<fuel>[/<budget>][+<feature>] <export> <inputs...>` (e.g., `100/40 main`, `100+x86_64.avx2 main`; signed decimal inputs; `i64` as low/high halves), then the `.cw` module, then program stdin ([reverse example](../examples/README.md#program-input)). Default budget is `4,294,967,295`. Each instruction/ending costs 1 fuel (constant operands cost 0):

```bash
{ echo '23 sum 5'; cat "$D/sum.cw"; } | "$P/evaluate"   # return 15
{ echo '22 sum 5'; cat "$D/sum.cw"; } | "$P/evaluate"   # inconclusive fuel
```

For [block profiles](../machine/README.md#block-profiles), prefix the request
with `P `. The answer then includes a `P1` line after the result and before
any `spent` line. A normal request keeps the output below.

Behind that, `V REPLIES ` says what the [devices](wire.md#in-the-interpreter) of the module
answer, as in `V 8001,- 9 main 4`. Each access then has a line between the answer and any `P1`.

Program stdout prints first (ending with newline), then answer, then `spent N` if any units were spent:

| Answer | Exit | Meaning |
| --- | --- | --- |
| `return A...` / `return_as K A...` | 0 | Signed results (`i64` as two halves); [multi-outcome](owned.md#in-the-interpreter) |
| `trap` / `stop N` / `race N` / `exhausted` | 0 | Trap / exit status / [thread data race](threads.md#in-the-interpreter) at byte `N` / budget exhausted |
| `inconclusive fuel` | 0 | Out of fuel or interpreter step limit |
| `inconclusive room` | 0 | Frame stack > 342,304 B (16 + 8/value; tail calls reuse frames), more than 78,600 blocks, use of bytes beyond page 300 (294 with [vectors](vectors.md#in-the-interpreter)), more than 189 pages with [owned memory](owned.md#in-the-interpreter), less with [threads](threads.md#in-the-interpreter)), or start data overflow |
| `inconclusive device` | 0 | An access to a [device mapping](wire.md#device-mappings) has a good address, and the request has no [reply](wire.md#in-the-interpreter) for it |
| `inconclusive import` / `stream` | 0 | Foreign [import](imports.md) present / `send` to stream other than 1 |
| `D...`, `P...`, `G...`, `unsupported size` | 1 | Module [refusal](#refusals) (offsets from module start) |
| `malformed request` / `unknown export` / `wrong number of inputs` | 1 | Request error |

For a module without threads, the interpreter can run a small input even when a narrow
scalar module reserves up to 4 GiB (65,536 pages) or a `memory wide` module declares more. Only the first 300 pages have storage, or 294 with vectors, or 275 with owned
memory. The declared size decides whether an access traps in exact 64-bit arithmetic. A
valid access beyond the stored prefix gives `inconclusive room` before any byte of the
action is read or written. An empty range at the declared end fits. Start data must fit
the prefix before execution begins. See the [page checks](../../tests/compiler/coda/graph/pages.txt).

`evaluate` requests 32 MiB (max 1,000,000 work) and caps self-cost at `3,000,000 - 2×work` steps: 1 step normally; `&`/`|`/`⊕` (and `armw`) = 2 (`i32`) or 3 (`i64`); `i64` div = 9; floats = [1–8](floats.md#in-the-interpreter); edge/tail call = `1 + args`; call/ref-call/return = `1 + vals/2`; `send` = `1 + bytes`; `mcpy`/`mfill` = `1 + ceil(bytes/32)`; switch = edge + `ceil(skipped_cases/5)`.

## Compile a module

[compile_main.lyr](compile_main.lyr) verifies and emits WebAssembly 3 (multi-value + tail calls), adding only needed sections:

```bash
"$P/compile" < "$D/sum.cw" > "$D/sum.wasm"
```

- Values live [on stack or in locals](webassembly.md); signed division guards `INT_MIN ÷ -1`; float ops canonicalize [NaNs](floats.md#in-webassembly); `mul_high_u` calls [one function](webassembly.md#the-upper-half-of-a-product); [references](references.md#in-webassembly) emit a table; [atomics](atomics.md#in-webassembly) require Wasm threads.
- `memory` defines/exports fixed pages (unless [imported](webassembly.md#imported-memory)), alignment 1, `memory.copy`/`fill`; [start data](data.md) emits active segments (engines cap counts, e.g. 100,000).
- `chk` branches to `unreachable` (some [elided](webassembly.md#checks-that-the-engine-makes)). `read`/`write` import `env.read`/`env.write` (masking `write` to low byte except in WASI/components). `"wasm"` [imports](imports.md#in-webassembly) follow. `room` uses [function params](webassembly.md#room) or a mutable `i32` global (`i32.lt_u`). `spend` uses mutable `i64` budget (`4,294,967,295`) + exported `i32` `__coda_trap_code` (set to `20` before `unreachable`).
- [shape.lyr](shape.lyr) structures blocks into nested `block` (joins) and `loop` (back-edges), omitting unreachable blocks.

Compiler refusals (exit `1`, valid module): `unsupported imports` (non-`"wasm"`), `unsupported instruction` (`spawn`/`join`, plus `send`/`stop` in `compile`), `unsupported memory` (`M` prefix without `memory`), `unsupported loop with two entries`, `unsupported size` (work + start_data/200 > 1,900,000; `compile_wasi`: 520,000; or output sections > 1,048,576 B).

[wasi_main.lyr](wasi_main.lyr) (`//coda/graph:compile_wasi`) compiles `main : () -> ()` to WASI Preview 1 (`_start`, `memory`, module exports; imports `fd_read`/`fd_write`/`poll_oneoff`/`proc_exit`; binds F0 `start` [services](imports.md#services-of-the-process) using a [host page](webassembly.md#what-a-host-needs-in-the-memory)). Prefixes: `adapter` (+15 pages), `poll` ([polling program](poll.md)), `front` (reserves [first bytes](webassembly.md#what-a-host-needs-in-the-memory)). Refusals: `unsupported missing main`, `unsupported main signature`, `unsupported memory export`. `read` → `fd_read` (`-1` EOF, traps on error), `send` → `fd_write` (`-5`/`-32` errors; waits in `poll_oneoff` on `EAGAIN` unless built with `adapter`), `stop` → `proc_exit` (low byte). [Components](../component/README.md) need no adapter.

## Optimize a module

[optimize_main.lyr](optimize_main.lyr) verifies, runs requested passes, and writes the result in input format (`.cw` → `.cw`). Modes: `write <passes>`, `report <passes>`, `remarks <passes>`, `some <passes>` (chunked to [request size](#size-of-a-request)), `all`, `bare`, `small`, `growing`, plus prefixes `wide`, `core`, `memo`, `crew`.

```bash
{ echo 'write fold dead'; cat "$D/sum.cw"; } | "$P/optimize" > "$D/passed.cw"
cmp "$D/sum.cw" "$D/passed.cw"
{ echo 'report fold dead'; cat "$D/sum.cw"; } | "$P/optimize"   # cells 45 45
```

| Pass | Effect | [Plan](../optimizations/values.md) |
| --- | --- | --- |
| `fold` | Literal eval, identities (`x×1`, `x-x`), [offset cancellation](../../tests/compiler/coda/graph/modules/offsets.coda) `(x±y)∓y`, [rejoined halves](shorter.md#halves-of-a-word), `bits`/`fbits` cancellation, literal switch → jump, [shorter tests](shorter.md), [chains of bit operations](bounds.md#chains-of-bit-operations) | S1, S2, S12 |
| `dead` | Drops unused non-trapping ops, [quiet calls](#quiet-calls), unused `room`, dead block params | S5, I6 |
| `share` | Dominated CSE fitting [frame limit](tails.md#values-kept-by-sharing), [rem from div](reduction.md#quotient-and-remainder), [divisibility tests](reduction.md#divisibility), [reassociated inner sums](shorter.md#sums-of-an-inner-sum) (≤ 3 hash probes/value) | S4 |
| `pure` | Dominated CSE of [quiet calls](#quiet-calls) that only compute (incl. across actions and multi-result), or that also load, in one state of the memory | S4, I6 |
| `ranges` | Unsigned [bounds & bit facts](bounds.md) of `i32` and [`i64`](bounds.md#words-of-64-bits); folds ops, checks, and switches | S7, S12, C4, K1 |
| `callers` | [Combine argument bounds](bounds.md#bounds-from-callers) across direct calls to remove checks and branches | S7, I6 |
| `inputs` | Uniform/self-loop block-param elimination (worklist + reverse-round chain collapse); merges [word halves](shorter.md#halves-that-a-block-gets) and [float bits](shorter.md#floats-that-a-block-gets) | C3 |
| `line` | Identical [switch arms](arms.lyr) → jump, 0/1 arms of a comparison or a lone bit (`x & 1`, `x ≫u 31`), [`x<y`/`y<x` → `x≠y`](either.lyr), [signed bounds on one word](#signed-bounds-on-one-word), [tag and payload](#testing-a-packed-word), [scaled results](#a-scaled-result), [conditional increments](#conditional-increments), [guarded joins](#guarded-joins), single-pred block merge, empty jump-block elision | C1 |
| `cases` | [Tests of one word → one switch](#one-switch-for-several-tests) with ascending cases, for tables and searches, and a [stored word for the next turn](reduction.md#a-word-for-the-next-turn) | C6, M16 |
| `thread` | Jump threading across blocks decided by edge literals ([thread.md](thread.md)) | C5 |
| `meet` | [One block for equal endings](webassembly.md#one-block-for-equal-endings), with the values that differ as inputs. Only `small` has it | [C8](../optimizations/values.md) |
| `retest` | [Specialize a join](thread.md#a-guard-repeated-after-a-join) on a repeated guard or a [known result tag](thread.md#a-known-result-tag) | C5 |
| `unroll` | [Fully unroll a short search](assured.md#a-short-search) with a call and several latches | [L5](../optimizations/loops.md) |
| `prune` | [Dead-loop deletion](prune.lyr): delete single-entry pure, non-trapping, non-charging, call-free loops whose exit test proves finite termination when no loop value escapes | [L8](../optimizations/loops.md) |
| `aside_x64`, `aside_a64` | [Names of their own](tails.md#values-beside-a-rare-call) for the values of a loop in an arm that calls. The first one also [asks again](tails.md#a-comparison-for-two-switches) in front of a second switch | [G8](../optimizations/machine.md) |
| `charges`, `frames`, `once` | Combine `spend`/`enter`/`leave` (≤ 2,147,483,647) per [charge rules](../.x/spec/semantics.md#charges); [defer/cancel room](frames.md); [hoist loop-invariant test](frames.md#a-question-asked-once) | K5, [L7](../optimizations/loops.md) |
| `loads`, `copies`, `checks`, `gather` | [Forward/kill stores/loads](checks.md#what-a-load-knows) (`ld16`/`ld64` stay); [optimize `mcpy`/`mfill`](checks.md#copies-and-fills); [elide/merge checks & dead loads](checks.md#one-check-for-two); [merge byte/half loads/stores](checks.md#bytes-that-make-a-word) and [comparisons](checks.md#bytes-that-a-program-compares-with-a-word) | [M6, M9](../optimizations/memory.md), K1 |
| `bare` | Replaces [`cpu`](features.md#who-answers) with `0` (alone = `bare` + `all`) | – |
| `fuse`, `plan` | [Fuse adjacent equal-counter loops](fusion.md); `plan` keeps SIMD maps separate | – |
| `apart` | [Loop clone whose stores miss its loads](apart.md): loads come in front of the loop behind a runtime test, and [several limits of one index](apart.md#one-limit-for-several) become one | [M6, M19](../optimizations/memory.md) |
| `prefetch` | [Ask for table items early](checks.md#a-table-read-out-of-order): a loop `t[f(a[i])]` over a table of 8 MiB or more gets a copy that prefetches the item of 16 rounds ahead. Only `all lanes x64` and `all lanes aarch64` have it | [M18](../optimizations/memory.md) |
| `near_x64`, `near_a64` | Compute values [in front of their readers](lifetimes.md) where more wait than the processor has registers | G6 |
| `hoist`, `ahead`, `seek`, `seek_x64`, `seek_a64`, `assured` | Hoist invariants ([also behind a switch](reduction.md#a-loop-that-a-switch-can-skip))/[quiet calls](#quiet-calls)/[header loads](reduction.md#a-read-on-the-entry-edge)/[scaled bases](reduction.md#a-base-that-a-loop-scales)/[running addresses](reduction.md#an-address-carried-around-a-loop)/[demanded literals](assured.md#what-a-loop-demands), sink [rarely read values](reduction.md#a-value-that-few-ways-read), shift [exit counters](reduction.md#a-counter-that-only-stops-the-loop) and [x86-64 store indices](reduction.md#a-store-indexed-from-the-limit), [reductions](reduction.md); [loop check hoisting](checks.md#checks-in-front-of-a-loop); [8-byte search](reduction.md#a-byte-that-a-loop-looks-for), on x86-64 and AArch64 [16-byte](reduction.md#sixteen-bytes-in-a-vector); [bounds-guarded loop clone](assured.md), [shrinking intervals](assured.md#a-shrinking-interval), [ordered indices](assured.md#ordered-indices), [adjacent reads](assured.md#adjacent-reads) | [L2, L3, L5, L13, L14, K1, L7](../optimizations/loops.md) |
| `abreast`, `across`, `vec_a64`, `vec_x64`, `vec_wasm` | [SLP 4-store packs](vectors.md#straight-line-packs), [inner](vectors.md#loops-in-lanes)/[outer](vectors.md#loops-around-others) loop vectorization, [two rows at once](vectors.md#two-rows-at-once), [target profiles](vectors.md#target-profiles) (`all lanes`/`bare lanes`) | [V1](../optimizations/loops.md) |

Every pass drops unreachable blocks (C2) via [stand.lyr](stand.lyr) + [rewrite.lyr](rewrite.lyr) and re-verifies each rewritten function (reverting on refusal, reporting e.g. `dead main refused G1@main.0.0`). Invariants: divisions stay unless divisor is a nonzero literal (repeated dominated divisions may share); calls stay unless they are [quiet](#quiet-calls); actions keep order except elided checks/loads; each [access to a device](wire.md#in-the-passes) stays; idle loops stay.

Standard local sequence (after `inline inline loop uncalled`):
```text
line inputs fold share ranges line inputs fold share ranges dead line
```

Default `all` sequence (used by `./x boot` and [`lyr build`](../arch/x64/README.md#programs-of-lyr-build); `small` targets [size](webassembly.md#a-program-that-stays-short), `growing` [imported memory](webassembly.md#imported-memory), `core` [`next_coda` programs and core libraries](webassembly.md#core-libraries)):
```text
ranges halt answers unread inputs inline share thread line absorb uncalled fold share thread line embed inline
uncalled loads modes given unread wholes fold share ranges dead line absorb uncalled thread line loads checks gather
dead line absorb move uncalled inline move uncalled jumps move uncalled jumps move uncalled fuse inputs share ranges dead thread
loads fold share dead absorb uncalled thread line frames fold given wholes once copies loads inputs fold share ranges callers line
checks gather checks dead unroll inputs fold dead nest retest nest apart ranges line hoist ahead inputs seek assured dead prune share hoist line cases charges dead
merge uncalled given fold dead line uncalled line loads fold hoist dead line
```

The words behind `merge uncalled` are [one more round](late_round.md) over what the others made known.

For x86-64 and aarch64, `aside_x64` or `aside_a64` comes behind all of these, since `inputs` takes the new inputs away again. `near_x64` or `near_a64` is the last one, since it [counts the values](lifetimes.md) that the others leave.

Exit `1` errors: `D...`/`P...`/`G...`, `malformed request` (bad mode/prefix, `write`/`report` after [`memo`](memo.md); [`wide`](groups.md#a-wide-request) and `core` may precede any mode), `unknown pass`, `unsupported size`. `optimize` requests 15 MiB (more via `wide`), supports incremental [memo logs](memo.md) and parallel [crew](crew.md). Other builds of it list [where instructions come from](origins.md) and [why a pass left something as it is](decisions.md).

### Optimization remarks

Use `remarks` with an explicit list of passes. Like `report`, it runs
passes serially and prints counts and the final cell totals. For example,
from the repository root with the graph tools in `P`:

```bash
M=tests/compiler/coda/graph/modules
{ echo 'remarks vec_a64'; "$P/coda_asm" < "$M/partial_sums.coda"; } | "$P/optimize"
{ echo 'remarks loads'; "$P/coda_asm" < "$M/narrow_join.coda"; } | "$P/optimize"
```

[Remarks](remarks.lyr) identify the pass, function and, for loop candidates,
the header in the graph seen by the pass. `vec_a64 bytes loop 1 plan four-sums u8`
describes a candidate. The following count confirms the rewrite. A refusal
or size limit can still discard it. The [other plans](vectors.md#independent-integer-sums-on-aarch64)
include `eight-sums u16` and `four-sums u32 stride-2`. Changing the word
stride to 12 bytes gives `vec_a64 stride loop 1 missed non-unit-stride`.
A different strategy can still run.
[Memory forwarding](checks.md) can report an incomplete join, a possible
alias or a walk limit. One reason is kept per candidate or unchanged local
pass. Unclassified decisions give `no-match`, and `skipped prefilter-or-idle`
means the local pass did not run. Module passes retain their existing
reports. Plain `report` and binary output never include remark lines.

### Size of a request

Max request price is `72,000,000` (32× with [`wide`](groups.md#a-wide-request)): read/verify/write = `31×work + 3×start_data`, each pass = `6–40×work` ([passes.lyr](passes.lyr), `move` [can cost more](tails.md#what-a-move-costs); see [small-function credits](reduction.md#request-size)). Single pass fits up to 1,000,000 work; local sequence 202,000; `all` about 25,000. Consecutive local passes fuse in [groups](groups.md) (`report` runs one at a time). With `some`, unfinished work returns `some <remaining passes>\n<module bytes>` (most passes split [between functions](groups.md#a-pass-in-several-requests); oversized single passes return `unsupported size`, skipped by [boot](../../lyren/build/native_darwin.md#a-pass-that-is-too-much)).

### Bounds of numbers

`ranges` tracks per-value [bounds and bit facts](bounds.md) and eliminates decided ops, checks, and switches.

### Passes on calls

| Pass | Effect | Plan |
| --- | --- | --- |
| `inline` | Inlines single-block non-calling `return` leaves (≤ 32 instrs, or ≤ 128 literals/charges, plus pure derived words if no inputs) using pre-pass bodies | [I1](../optimizations/program.md) |
| `given` | Drops unused or constant-across-all-callers params of unreferenced non-exports (chains/rings up to 32,768 module params; also propagates single-export `main` arena-start store→load); re-verifies whole module (`given refused`) | [I3](../optimizations/program.md) |
| `modes` | Gives a function [a copy](modes.md) for calls that name the same number, if that decides its switches | [I3](../optimizations/program.md) |
| `nest` | Inlines a [leaf loop](embed.md#leaf-loops), [guarded retry](embed.md#guarded-return-paths), [shared return](embed.md#shared-returns) or [accessor](embed.md#accessors) at a call in a loop, and an accessor that can fail at any call | [I1](../optimizations/program.md) |
| `embed`, `spare`, `absorb` | Inlines acyclic multi-block callees (≤ 20 blocks) using pre-pass bodies ([limits](embed.md); `spare` for [short modules](embed.md#a-module-that-stays-short), `absorb` for [small modules](embed.md#small-modules); `all` runs [4×](../../.x/bench/optimizer.md#a-row-with-two-ends--2026-12-26)) | [I1](../optimizations/program.md) |
| `move`, `bring` | Inlines sole call/[tail call](tails.md) or trivial return-only tail calls; `bring` keeps [loop functions](webassembly.md#a-loop-that-stays-a-function) separate | [C9](../optimizations/values.md) |
| `jumps`, `loop` | `jumps`: [polynomial countdown](reduction.md#polynomial-sums) closed form, self tail calls → jumps & [one self call with an associative operation behind it](tails.md#work-behind-a-call-to-itself) → loop; `loop`: profitable [Wasm loops](tails.md#loops) | [C9, C10](../optimizations/values.md) |
| `wholes` | Combines split `i64` halves / float-bit args & returns ([wholes.md](wholes.md)) | [I5](../optimizations/program.md) |
| `answers`, `unread` | Substitutes constant [returns](answers.md) at calls / drops unused or constant results | [I3](../optimizations/program.md) |
| `halt` | Terminates blocks with `⊥` after `chk 0` or calls to non-returning functions (≤ 4 passes; excludes self-tail-only loops) | [C2](../optimizations/values.md), [I6](../optimizations/program.md) |
| `uncalled` | Drops functions unreachable from exports via calls and [references](references.md#in-the-passes) | [I7](../optimizations/program.md) |
| `merge` | Redirects direct and tail calls of structurally identical internal functions (modulo self-recursion and merged callees) to one canonical function so `uncalled` drops duplicates; preserves exports, `&@f` references, `spawn` targets and feature requirements | [I8](../optimizations/program.md) |
| `rank` | Moves [hot functions](webassembly.md#one-place-for-many-functions) first when > 120 functions exist | – |

A `prefetch` names a byte address. A target that ignores the hint
does not form or check the address. Other targets can discard a known
address outside the memory. A dynamic hint has no bounds check and
cannot justify omitting a check from a later load or store.

The [prefetch pass](prefetch.lyr) can add a non-faulting hint on x86-64
and AArch64. After [matching the loop](gathers.lyr), it also needs a load
of the future index, even on paths that might leave the loop earlier.
It excludes threads, calls and stores. For a memory of M bytes, index
base B, width W and positive limit L, the entry guard requires
`B <= M - W` and `L - 1 <= (M - W - B) >> log2(W)`.
Thus every index below L starts at or before the last legal byte address
for a load of that width. A zero-page memory gets no copy. The value
`M - W` fits even for a full 32-bit memory. Each turn requires
`i < L - 16` with `L > 16`, so the lookahead cannot wrap. Otherwise
the original loop takes the same inputs and retains its own exits and traps.

Report counts: calls (`inline`/`embed`/`spare`/`absorb`/`move`/`bring`/`jumps`/`loop`/`merge`), edges (`thread`), loops (`once`), truncated blocks (`halt`), dropped params/args/loads (`given`), results (`unread`), call answers (`answers`), shared endings (`meet`), removed functions (`uncalled`). `too large` enforces ≤ 131,072 cell bytes/fn, ≤ 4,096 blocks/fn, and ≤ 3× module growth per pass.

### Quiet calls

[summary.lyr](summary.lyr) looks at the body of each function and trusts no signature. A
call of a *quiet* function always comes back and leaves nothing behind. The function has no
action, charge or trap, no cycle in its blocks or calls, and calls only quiet functions. Two
things are allowed, since nobody can tell afterwards that they happened: asking for `room`,
and a plain load under the [`core` prefix](webassembly.md#core-libraries) in a module
without threads. Elsewhere a load may trap, so its function is not quiet.

| What the function does | Unused call (`dead`) | Two equal calls (`pure`) | Same operands in each turn (`hoist`) |
| --- | --- | --- | --- |
| Only computes | Goes | Share one | Goes in front of the loop from a block that each turn runs |
| Also loads | Goes | Share one if no write can stand between them | The same, if the loop writes nothing and only quiet instructions come before it in the first block |
| Also asks for `room` | Goes | Stay | Stays |
| Writes, calls the host, charges, may trap or may not end | Stays | Stay | Stays |

[steady_calls.lyr](steady_calls.lyr) moves only calls with one result, with the literals
that they need. A call that loads only moves from a loop of at most 16 blocks. The other
invariants of a loop still stay if it keeps any call, except for
[fixed reads](reduction.md#a-read-at-a-fixed-address). The modules
[steady_calls.coda](../../tests/compiler/coda/graph/modules/steady_calls.coda) and
[reading_calls.coda](../../tests/compiler/coda/graph/modules/reading_calls.coda) have
a function for each row.

## Files

See [files.md](files.md) for module layout and targets, and [graph test suites](../../tests/compiler/coda/graph/README.md) for full coverage.

### Guarded joins

A [window test](../../tests/compiler/coda/graph/modules/guarded_float.coda)
computes a value on two paths and tests an earlier comparison at their
join. Only one successor needs the value. [gates](gates.lyr) moves the
test immediately after the comparison so the other successor can skip
both paths. The switch keeps its original case and default edge order.

Run this step only when `line` has no other changes and all blocks are
reachable. Require four consecutive blocks with one entry to the arm,
two to the join and one to the consumer. Only the join accepts a value
from the two paths. Neither exit from the join takes arguments. Move
only total scalar operations. In particular, reject integer division,
remainder, float-to-integer conversion, memory, calls and charges.

Compare the local and function-wide read counts for every definition
after the guard through the join input. An outside use or three or more
reads rule out the change. Reuse the block marks and scratch space of
`line`. Moving the empty consumer header with the switch preserves the
order of definitions, all value numbers and the size of the body.
See the [result](../../tests/compiler/coda/graph/modules/guarded_float_less.coda)
and the [CD measurements](../../.x/bench/passes.md#guarding-a-join).

### Early returns

A block input can guard a longer computation if one exit immediately
returns without a value. Search up to 16 blocks back from a switch with
one case, no other instructions in its block and no edge arguments.
The other exit must be the next block and have a single incoming edge.

Between the definition of the input and the test, require total scalar
work as above and only jumps or single-case switches. Every edge must go
forward within the interval, possibly to the test itself. Count these
edges and compare with the sum of all arrivals after the entry through
the test. Equality excludes outside entries. This proves every path
reaches the test and the only path to a later use goes through the
consumer. The return path cannot observe the skipped work.

Keep the input list at the entry and move the test immediately after it.
Shift intervening targets by one, including both exits of any [guarded
join](#guarded-joins) strictly inside the interval. The old test inputs
become the consumer inputs. See [both cases](../../tests/compiler/coda/graph/modules/early_return.coda)
and [measurements](../../.x/bench/passes.md#returning-before-a-second-window).

### Selecting a word by a masked tag

For a switch with one literal case and a default, [hoist](diamonds.lyr)
can move a short arm into the deciding block. The key may be a word
comparison or an i32 AND with a literal on either side. The mask must
leave one or two bits and the case must be possible. With more bits a
single match often favors the default. Keep direct tests of loop header
inputs as branches since the low bits of a counter often repeat.

Each arm that moves needs a single incoming edge, no inputs, at most two
literals and at most one total word operation. A division, load, charge
or effect stays on its own path. When the arms join with one differing
word, [line](line.lyr) can send both edges straight to the join.
[The test cases](../../tests/compiler/coda/graph/modules/masked_choose.coda)
include a 64-bit result selected by the high bit of a 32-bit word.
[The pass tests](../../tests/compiler/coda/graph/subranges.txt) also cover
an unchanged input and an arm with another predecessor.
The [measurements](../../.x/bench/masked_tags.md) show how the input
pattern affects the tradeoff between a branch and a conditional move.

### Two inputs on a back-edge

For a two-way integer comparison, [hoist](diamonds.lyr) can move one
short arm into the deciding block even when both loop inputs change.
Both edges must return to the same dominator with exactly two integer
inputs. The arm can supply at most two literals and one pure operation.
Keep checks, charges, memory accesses, divisions and remainders in place.
On a second run, [sink](sink.lyr) keeps the forwarding arm empty
so [line](line.lyr) can bypass it. If both arms do work, keep the
single differing input restriction. See the
[examples](../../tests/compiler/coda/graph/README.md#paired-loop-inputs)
and the [lowering](../machine/README.md#two-conditional-moves).

### Conditional increments

When any of two to four comparisons takes the same increment, [line](line.lyr)
can pass `count + (p | q | ...)` back to the loop header. Each comparison
already produced an i32 zero or one before the first switch. OR counts a hit
once even if several tests succeed. No condition has to be evaluated early.

Require one entry to each later test and the miss, with no inputs or
instructions at those tests. Every edge to the hit must belong to the
chain. Both arms jump to the same dominator. The miss passes the old
counter, the hit adds exactly one, and both may advance the same index
by one. A literal one may already be shared. Neither arm may do other work.

Keep the path through every test to the increment. The note on the addition
holds the number of tests and their operands. [plain](plain.lyr) renumbers
them after joining the blocks and emits one OR per additional test. Reserve
one value per reachable block for the disjoint chains, or skip this rewrite
near the value limit. See [tally](../../tests/compiler/coda/graph/modules/tally.coda).

### A scaled result

A search can return a tag and two payloads. One arm computes `k*u + 1`
and the other `k*v`. When the tag comes from an equality test on one
path and a miss on the other, [line](either.lyr) can pass a single bit
and a payload instead. Keep the comparison on its original path. Negate
it by interchanging `eq` and `ne`, then pass its result and the payload
that both outcomes supply. Pass zero and the original miss value on the
bypass. Compute `k*payload + bit` once, modulo 2³². A payload shared by
both paths already dominates the join.

Require three edges in all, private uses of the comparison and all three
inputs, and a single entry to each arithmetic arm. Check both products,
the extra one and the common destination. The only other instructions
allowed in those arms are literals. Use the comparison switch's notes
for the new jump and the ordinary binary instruction notes for the
three substitutions. A refused rewrite keeps the original graph.
See [the cases](../../tests/compiler/coda/graph/README.md#scaled-results).

### One switch for several tests

A `match` over numbers often comes as one comparison after another. The
lowerers make a table or a binary search from a switch with many cases,
but not from such a chain. [cases](cases.lyr) collects it in the first block:

```text
^0: %1 := %0 = 7:i32      ? %1 { 0 ↦ ^1, _ ↦ ^5 }
^1: %2 := %0 ≠ 3:i32      ? %2 { 0 ↦ ^6, _ ↦ ^2 }
^2: ? %0 { 7 ↦ ^8, 9 ↦ ^7, _ ↦ ^4 }

^0: ? %0 { 3 ↦ ^6, 7 ↦ ^5, 9 ↦ ^7, _ ↦ ^4 }
```

A test is a switch on an i32 word, or a switch with the case 0 or 1 on
`=` or `≠` between the word and a literal, in either operand order. The next
test joins under these conditions:

- It looks at the same value and is behind the edge for all other words.
- That edge is the only one to its block and brings no values.
- Its block has only literals and a comparison that nothing else reads. So no
  load, trap, charge or call moves or is lost.

The first test that names a number keeps it, so the 7 in `^2` goes. Each case
keeps its edge with all arguments. A literal of a later block that others
still read moves to the end of the first block, which dominates them. Cases
ascend as signed numbers. At 1,024 of them the next test starts another switch.

Fewer than three cases stay as they are, since a table does not help there. The pass
runs near the end, because `thread`, `seek` and the loop passes look for switches with
one case. `small` leaves it out. See [the cases](../../tests/compiler/coda/graph/README.md#cascades).

### Signed bounds on one word

For a non-negative literal `k`, the signed tests `x <s 0` and `k <s x` can
share one unsigned test `k <u x`. Every negative word lies above `k` in
unsigned order. The endpoints 0 and `k` are both in range.

[The line pass](either.lyr) accepts either order when the second test
has a single incoming edge, only literals precede it and the two true
arms agree. It leaves the first comparison available to any other use.
[Examples](../../tests/compiler/coda/graph/modules/signed_bounds.coda)
cover both word widths and different arguments to a common destination.

### Testing a packed word

In [line](line.lyr), a case for `x & (2^s - 1) == t` followed by a
case for `x >>u s == h` selects the i32 word `h * 2^s + t`. Match the
masked shift distance and check both fields fit before composing the
literal. Only a one-bit tag has a unique complement on its default arm.

The payload block needs one predecessor, no inputs and only literals
and the shift before its switch. Both misses must agree, including
arguments and charges. Then the first switch becomes a jump and the
second one tests the full word. Keep any uses of the fields, as in
[`pair`](../../tests/compiler/coda/graph/modules/tagged_parts.coda).
