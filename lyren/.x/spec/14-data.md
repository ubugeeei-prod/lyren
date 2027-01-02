# Numbers and text

[13 · Independent proof solver](13-solver.md) · [Contents](README.md) · [15 · Numeric profile 1](15-numeric.md)

[Specification](README.md) · Book pp. 38, 45, 78–79, 290–294 · R096–R141, R189–R228

## Literal elaboration

Parse the sign-sensitive value before range-checking (retaining spelling for edits); a numeral carries an exact coefficient, radix, and exponent until destination selection (`0x1.8p+1` = `24 * 2^-3` = `3`; `1.25e-2` = `1/80`; `0..10` has no fraction). Reject token suffixes like `42u32` (use `u32 42` or expected types). Accept `-128` at `i8`, reject `+128` (spaces between sign and digits change nothing; never truncate out-of-range literals).

Solve constraints before defaulting: unconstrained integers default to arbitrary-precision `int`, decimals to `rational`. Pure generalizable `1 / 3` instantiates at exact and float types; resolved rationals require explicit approximation; resolved machine types never widen implicitly. `uint 64 3` (`u64`) selects width and range-checks; when expecting `new t` over numeric `t`, a numeral invokes its accessible ordinary constructor checked at `t` (never bypassing explicit constructor matrices). Use target `index` width for indexing and explicit widths for persistent data (cross-compilation never substitutes host width).

## Arithmetic

Apply [operation preconditions](30-execution.md#operation-preconditions) to shifts and narrowing conversions (never enabling implicit narrowing or changing wrapping ops); see [division contract](16-division.md) for stage boundaries, signed overflow, and failure handling:

| Expression / condition | Required observation |
| --- | --- |
| `nat 5 - 3` / `nat 2 - 3` | `2` / reject the negative [natural difference](15-numeric.md#natural-subtraction) |
| `u8 255 + 1` | `0` (unsigned wraps mod `2^w`) |
| `div (-7) 3`, `mod (-7) 3` / `quot (-7) 3`, `rem (-7) 3` | `-3`, `2` (floor) / `-2`, `-1` (truncate toward 0) |
| `i8` min divided by `-1` / `/` on resolved integers | `-128` / reject in full Lyren ([S0 rev 7](s0/) has unsigned `/` [#64](https://github.com/lyren-lang/lyren/issues/64)) |
| `0.1 + 0.2` / fixed-width shift by width | `3/10` (`rational`), `0.30000000000000004` (`f64`) / reject static, check dynamic |

Preserve results across optimization levels and `comptime`; preserve dividend reconstruction (`q*d + r = n`), reject static zero rational denominators, keep dynamic exact-divisor failures without nonzero proofs, follow IEEE division for floats, normalize rationals to coprime numerator + positive denominator, avoid heap when immediate intermediates fit, and account for arbitrary-precision growth.

Booleans use `∧`, `∨`, `^^`, `¬` (NAND/NOR by negating). Fixed-width `+`, `-`, `*` wrap; `checked.{add,sub,mul}` returns `option t` (`none` on overflow), `overflowing.*` returns `bool` (`true` on overflow), and `saturating.*` clamps (`saturating.sub (u8 3) 4 = 0`, `saturating.mul (i8 64) (-3) = -128`). Strict bit ops use `&`, `|`, `^`, `~`; power uses `**` (separate logical demand from bit ops). Vectorization must preserve scalar overflow, active lanes, float order, and tail bounds ([resources](21-resources.md)).

## Approximation and mathematical evidence

Round literals directly to destination; strict `f32`/`f64` round every op nearest-ties-to-even (`16777217` -> `16777216` at `f32`), preserving signed zero even in constant pools. IEEE NaN comparison differs from `Path` reflexivity; finite float-to-rational yields exact stored binary value:

```lyren
let env.core.(arith.(fma), num.(f32))

let x        := f32 4097

let separate := x * x - 16785408

let fused    := fma x x (-16785408)
```

Exact product is `16785409`: `separate` = `0`, `fused` = `1`. Strict backends never silently contract, reassociate, or reorder reductions (relaxations require explicit contracts like `fast f32`, see [numeric profile](15-numeric.md)). Generate constants at requested precision (no `f64` intermediary); fixed decimal output respects scale regardless of sink. Computable reals supply `nat -> rational` with erased `<= 1 / (2 ** n)` distance evidence (mathematical reals do not); algebraic FFT identities and float error bounds are separate obligations. Library constructions enforce their laws: component-wise complex ops, all-sign interval products, dual product rule, forward/reverse autodiff agreement, unevaluated symbolic products, unit/dimension checks (`2x3 * 3x5 -> 2x5`).

## Text representations

- `char`: one Unicode scalar (reject surrogates and multi-scalar literals; ASCII views reject non-ASCII). Literal `'a'` or single [escape](03-syntax.md) types as `char` unannotated; compares/orders by scalar, matches in patterns, widens to integer types holding all scalars (`u32 'a'`); no numerals or arithmetic.
- `str`: owns valid UTF-8. Shared loan `ref {r} str` (whole text or subview in `r`, keeping address+byte length through generic `ref a`) and exclusive `mut str` cannot outlive owners or overlap conflicting writes.
- `bytes`: `slice u8`, copyable shared loan of arbitrary octets following [slice rules](30-execution.md#indexing).
- Project UTF-8 to bytes without re-encoding; validate fully before creating views (distinguish malformed source, bad escapes, and runtime decode errors); reject interior NULs in C strings; separate OS path/native string boundaries.
- Hole-free text literals are patterns matching exact bytes (`"é"` and `"\u{e9}"` match; `"e\u{301}"` differs), borrowing the subject and committing adjacent moves only if pattern and [guard](06-guards.md) succeed (non-exhaustive: need variable/`_`). [Patterns with holes](#text-patterns) bind subviews.
- Reject `s[i]`; byte range `s[i..j]` requires ordered in-bounds scalar boundaries. Pick `byte_len`, `chars`, or `graphemes` explicitly (`"é"` = 2 bytes/1 scalar/1 grapheme; `"e\u{301}"` = 3 bytes/2 scalars/1 grapheme; unequal until explicit `nfc`; identifiers compare in NFC while preserving spelling).
- **Stage spellings:** Spec uses [agreed `str`][loans]; until renamed, [standard library](../../std/text.md) spells owner `string`, view `str`, loan `string.view s`, module `env.std.text`, and `str.of` as `string.copy` ([`copies.lyr`](../tests/ownership/text/copies.lyr)).

### Text operations

Pin the [edition's Unicode profile](03-syntax.md) (Profile 1 = Unicode 17.0.0) across runtime, comptime, folding, previews, tables, artifacts, and proofs (never host locale/OS); see [Unicode algorithms](49-unicode.md).

```lyren
let env.std.(iter.(count), str.(byte_len, chars, graphemes, slice, slice_at))

let s      := "か\u{3099}"

let octets := byte_len s

let scalars :=
  s
    |> chars
    |> count

let clusters :=
  s
    |> graphemes
    |> count

let base   := slice_at 0 3 s

let suffix := slice 3 6 s
```

Counts are `6`, `2`, `1` (`base`/`suffix` split the cluster; use `graphemes` to preserve clusters; cluster count != terminal width/glyphs/cursor). Operations live in `env.std.str` (effect-restricted by [profiles](19-services.md); returned views borrow source):

| Operation | Signature / Result |
| --- | --- |
| `byte_len` / `as_bytes` / `boundary` | `ref str -> index` (O(1)) / `bytes` / `index -> ref str ->` scalar-boundary decision |
| `cut`, `cut_last` | `ref str -> ref str -> option (ref str, ref str)` (first/last match incl. overlaps; empty sep splits at `0`/len; `cut "=" "x=y=z" = some ("x", "y=z")`; [laws](../../std/text.md#signatures-and-laws); [exact search](49-unicode.md#searching-the-original-text)) |
| `slice_at` / `equal` / `compare` | `index, index, ref str, range proof -> ref str` / exact-octet `bool` / unsigned-octet `ordering` |
| `is_nfc` / `canonical_equal` | Exact NFC `bool` / canonical-equivalence `bool` |
| `nfc` / `nfc_in` / `as_str` | `normalized / alloc, fail oom` / `normalized in R / provider effects` / `ref normalized -> ref str` |

### Views and evidence

Validate full regions per [RFC 3629 §4](https://www.rfc-editor.org/rfc/rfc3629#section-4) (isolated continuations, overlongs, surrogates, `> U+10FFFF`, truncated tails report their lead offset; keep embedded NUL, initial `U+FEFF`, noncharacters, line endings; streaming decoders buffer <= 3 bytes + origin, reporting truncation only on close; contiguous borrowed views need contiguous live backing).

For `n` bytes, boundary `i` holds at `0`, `n`, or any byte not in `0x80..0xBF` (view-relative half-open offsets). `slice i j s` checks in order without clamping: (1) `j > n` -> `err j`; (2) `i > j` -> `err i`; (3) boundary `i`, then `j` -> failing offset; (4) return subview `(ptr + i, j - i)`. Even empty intervals need boundary alignment (`slice 1 1 "é" = err 1`, `slice 2 2 "é" = ok ""`; in `slice_at 1 3 "xé"`, bad offset is still `1`). Slicing transfers no ownership; mutable byte edits must restore UTF-8 or stay in `bytes`.

`slice_at i j s` requires checked order, bounds, and boundary evidence (inferred from literals, decisions, iterators, or `slice`'s `ok` arm; missing facts fail with `missing_boundary` without inserting fallible slices). Proofs tie to exact view, offsets, and live revision (never transferred by equal length/address/NFC; rebase via checked offset math), erase after verification, and add zero runtime metadata/rescans. See [`ranges.lyr`](../tests/operations/unicode/ranges.lyr), [`proofs.lyr`](../tests/operations/unicode/proofs.lyr), [`views.lyr`](../tests/operations/unicode/views.lyr).

### Literal ownership

Hole-free literals (including empty, raw, multiline) default to `ref str` over immutable program storage (zero allocation); expecting an owner makes an independent `str` (use `str.of : ref str -> str / alloc, fail oom` to own a view; owners coerce to `ref str`, never vice versa). Outside [templates](#templates), any interpolated literal constructs an owner requiring `alloc, fail oom` plus hole effects (`show : u32 -> str / alloc, fail oom` can return `"${n}"`; bare `u32 -> str` cannot; check rows before folding/destination-passing/inlining; see [storage contracts](25-placement.md#storage-in-contracts)).

A hole-free owner starts on immutable program storage, independent of the
active provider. Creating it consumes no quota, including under `arena 0`.
The first operation requiring writable storage must obtain it before
writing. It may never mutate the literal or another owner's bytes.
A nonempty owned literal still has `alloc, fail oom` in its contract so
adding a hole preserves that signature. Determine emptiness from the
decoded literal, before folding. `""`, `raw ""` and a multiline literal
without lines or with one empty line are pure owners. An ordinary call
such as `str.of ""` keeps its declared row.
See [MEM.TEXT.085–087](../tests/ownership/text/construction.lyr).

Evaluate holes once left to right, retaining rendered data, then check full UTF-8 byte length without wraparound and request one byte-aligned allocation (empty results make no allocation request and still move as owners; overflow/refusal raises `fail oom`). Apply [partial initialization](25-placement.md#destination-passing), publishing only on success (failed args never invoke consumers or write prefixes, while earlier hole effects stand; fusion preserves provider requests/refusals; see [`construction.lyr`](../tests/ownership/text/construction.lyr)). Logging, patterns, comparisons, and hole rendering read owners by shared loan (explicit consuming calls inside holes still consume; value moves follow [copying](21-resources.md#copying)).

A text that may hold storage from a provider cannot outlive it, just
like a [box](21-resources.md#placement-and-costs). Track the origin
through moves, fields, success and failure. An interpolated literal and
`str.of` can both acquire such storage. Reject either escaping a local
arena even if an optimizer could precompute its bytes. A scope selecting
a provider does not shorten the life of that provider or retag earlier
owners. An unchanged hole-free literal can leave. A subsequent growth
must obey the lifetime of the provider that serves it.

Reading `str.len "${n}"` inside the arena may return the length.
Build a text that has to leave under its intended provider, as in these
[arena cases](../tests/ownership/text/served.lyr).

```lyren
let env.core.(
  effect.(fail),
  failure.(oom),
  mem.(alloc, arena),
  num.(u32),
  text.(str),
)

let label : u32 -> str / alloc, fail oom :=
  | n -> (
    let size := with alloc (arena 64)
      str.len "${n}";
    "${n} has ${size} digits"
  )
```

### Reusing a text prefix

In `"${out}!"`, even at `out`'s last use, the [provider request](25-placement.md#what-the-provider-observes) covers the full result (appending `"a"`, `"é"`, `"!"` requests `1`, `3`, `4` bytes in order; a refusing arena must observe request 3 and deliver `fail oom` on every target including [Wasm](https://github.com/lyren-lang/lyren/issues/7542), never succeeding or trapping via spare space).

In-place prefix reuse requires proving: (1) old owner has no further use on success, all dependent reads/holes finish before overwrite, no live view/pin/address/cleanup distinguishes reuse, and range evidence is rechecked; (2) provider, request order, refusals, releases, and [budget charges](31-cost.md#composition) are preserved (only private storage may over-allocate; never write past grants; failures preserve live prefixes). Under private geometric growth, `k` appends reaching `B` bytes must take `O(k + B)` byte work (not `k(k + 1)/2`, [#7507](https://github.com/lyren-lang/lyren/issues/7507)). For `O(k + B)` under observable providers, use a [builder](46-library-laws.md#texts-in-place) reserving per [vec rules](43-operations.md#reserve-and-relocation) (default vec requests `1`, `3`, `6` bytes; [`prefix.lyr`](../tests/ownership/text/prefix.lyr)).

### Operations of the prelude

Import `str` as a [declared word](17-library.md#declared-words) (total, zero-allocation, text-last). All byte lengths and offsets (including errors) use [target `index`](24-layout.md#a-checked-domain-per-type) (`uint env.target.index_bits`): 64-bit `slice 0 4294967296 ""` returns `err 4294967296`; 32-bit rejects that literal at `index`:

| Operation | Type | Answer |
| --- | --- | --- |
| `str.len` / `str.bytes` | `ref str -> index` / `ref str -> bytes` | Byte length / same octets (O(1)) |
| `str.get` | `index -> ref str -> option u8` | Byte or `none` past end |
| `str.slice` | `index -> index -> ref str -> result (ref str) index` | Subview or [first bad offset](#views-and-evidence) |
| `str.from_utf8` | `bytes -> result (ref str) index` | View or [first malformed offset](#views-and-evidence) |

Equality/order use [comparison rules](#comparison-and-normalization) (decidable in guards/`decide_bool`; literals stay views); [bracket indexing](30-execution.md#indexing) on text remains rejected.

### Traversal and chunking

`chars` (scalars), `graphemes` (nonempty subviews per [UAX 29 extended rules](https://www.unicode.org/reports/tr29/tr29-47.html#Grapheme_Cluster_Boundaries)), [`lines`/`line_spans`](49-unicode.md#lines-and-their-endings) (stripping LF/CRLF or preserving per policy; lone trailing CR is data by default), and [`words`/`trim`/`fields_by`/`trim_by`/`word_segments`](49-unicode.md#fields-trimming-and-word-boundaries) (ASCII blanks by default; pass `char.space` for Unicode) use the [pull protocol](43-operations.md#one-traversal-protocol), borrowing the original stable view (recycling buffers need lending or copies).

[Counting](43-operations.md#traversal) returns `nat` bounded above by `byte_len` (eliminating arithmetic overflow effects when proven to fit fixed storage; fused folds preserve pull order, early stop, and cleanup; see [text decisions][text]). Chunk boundaries inside one traversal never split CR/LF, Hangul, Indic linkers, pictographic joiners, or regional indicator parity (3 regional indicators group `2 + 1`, unlike restarting at index 1 which groups `2`); parallel splits need proved breaks or sequential-equivalent reconciliation.

### Comparison and normalization

Exact `equal`/`compare`/hash operate on unsigned octets (proper prefix first; no implicit normalization, case folding, locale collation, or trailing-NUL handling). `canonical_equal` compares and hashes [UAX 15](https://www.unicode.org/reports/tr15/) NFC (never substituting for `Path` on raw bytes or transferring offsets; compatibility/case folding are separate ops). Preserve stable combining-class order, composition blocking, algorithmic Hangul, and Maybe quick-check resolution (allocation-free checks may revisit input rather than promising O(1)-buffer single-pass).

[Normalized results](49-unicode.md#normalized-views) carry NFC evidence plus either a source loan (returned unchanged if already NFC with no provider request) or owned `str` (discarding partial output on failure; joined types retain the loan and charge provider effects unless borrowing is proved). Concatenating NFC texts can compose across the seam (`"か"` + `"\u{3099}"`), requiring recheck without fixed lookbehind. Fast paths must preserve error offsets and avoid tail overreads (ASCII skips scalar/NFC work, not CRLF graphemes); link tables only when reachable; production acceptance requires pinned Unicode 17.0.0 [normalization](https://www.unicode.org/Public/17.0.0/ucd/NormalizationTest.txt) and [break](https://www.unicode.org/Public/17.0.0/ucd/auxiliary/GraphemeBreakTest.txt) vectors (the [bounded model](../tests/models.md#grapheme-model) does not substitute).

## Text patterns

Fixed parts of a text pattern test the subject and holes borrow subviews:

```lyren
let env.core.(
  mem.(ref),
  option.(none, option, some),
  text.(str),
)

let value : ref {r} str -> option (ref {r} str) :=
  | "${key}=${v}" when key = "tea" -> some v
  | _                              -> none
```

`"tea=a=b"` -> `some "a=b"`; `"tea="` -> `some ""`; `"coffee=tea=b"` fails the guard (never backtracking to another split).

### Reading holes

Apply [literal rules](03-syntax.md#literals) once, preserving spans (`raw` and escaped `$` stay literal). Subject is text read by shared loan (never choosing ownership, converting `bytes`, calling template `hole`, or looking up `cut`). Holes take a fresh binder, `_`, or an [extractor pattern](06-guards.md#extractor-patterns); reject duplicate binders (use `when left = right`), empty holes, expressions (`${n + 1}`), and adjacent holes (diagnose second hole when separator is empty, even beside `_`; adjacent holes stay valid in values).

### Deterministic decomposition

For `k >= 1` holes with decoded pieces `P0..Pk` (`P0, Pk` may be empty; interior pieces `>= 1` byte), match the whole view via [exact search](49-unicode.md#searching-the-original-text):
1. Match non-overlapping prefix `P0` and suffix `Pk`; failure skips all holes.
2. For each interior piece in order, take its **first** occurrence in the remaining middle (bytes before it = capture; resume right after; final capture = remainder).
3. Visit holes left to right after all spans are found: bind names provisionally, skip `_`, run each extractor once on its full span (`none`/mismatch aborts later holes, keeping earlier effects; failure effects propagate normally).
4. Check surrounding patterns and [guard](06-guards.md); on failure release provisionals and try the next arm (never revising splits; only success commits moves). Text patterns with holes add no [coverage](53-coverage.md#structural-cases), even `"${x}"`.

Captures may be empty; exact UTF-8 preserves scalar boundaries without normalization or special characters (pieces may split graphemes): `"${x}ab"` on `"abab"` -> `"ab"`; `"ab${x}bc"` on `"abc"` -> miss; `"${x}aa${y}"` on `"aaa"` -> `""`, `"a"`; `"${x}-${y}-${z}"` on `"a--b-c"` -> `"a"`, `""`, `"b-c"`; `"${x}\u{3099}${y}"` on `"か\u{3099}が"` -> `"か"`, `"が"`. Earliest-delimiter selection is complete for unconstrained holes.

### Evidence and cost

Captures are shared subviews carrying [range evidence](#views-and-evidence) for that subject/revision (local-owner captures cannot escape — copy via `str.of`; extractor results follow [result-loan rules](26-destruction.md#loans-of-results-callbacks-and-failures)). On success, pieces + original spans partition the subject (`sum(len) = subject len`, enabling termination by strict length decrease when a piece is nonempty; proofs erase). Reinserting captures reproduces the subject (converse fails: `"${x}:${y}"` on `"a:b"` + `"c"` re-parses as `"a"`, `"b:c"`). Structural matching costs `O(n + m + k)` time and `O(k)` offset words with zero allocations, copies, or Unicode tables, preserving arm call counts/order.

### Matching path segments

`env.std.http` provides `segment : ref {r} str -> option (ref {r} str)` (pure, `O(n)` time, `O(1)` space): matches **nonempty** views without `U+002F` (`/`). `(get "/notes/${segment id}")` matches `/notes/7` and rejects `/notes/` and `/notes/7/edit` (`${id}` captures tails). `segment` inspects exact input: [URL parser](../../std/url.md#the-parts) keeps `%2F` (`segment "a%2Fb"` succeeds), while current [HTTP reader](../../std/http.md#requests) pre-decodes `/notes/a%2Fb` to `/notes/a/b` (split raw segments before single decoding per [RFC 3986 §2.4](https://www.rfc-editor.org/rfc/rfc3986#section-2.4), [§3.3](https://www.rfc-editor.org/rfc/rfc3986#section-3.3); never treat segments as safe file paths). See [#4555](https://github.com/lyren-lang/lyren/issues/4555), [`patterns.lyr`](../tests/types/text/patterns.lyr), [`decomposition.lyr`](../tests/operations/unicode/decomposition.lyr), and [current stage](../../elaborate/guards.md#text-patterns).

## Quotation and interpolation

Decode `\u{1f600}` as scalar and `\xff` (in `bytes`) as octet; reject unknown escapes; empty quotes give `""`; `raw` preserves `\` and `${...}`; multiline quotes preserve interior newlines, strip closing-delimiter indentation while keeping relative indentation, and allow 4 quotes to enclose 3; retain source spans.

```lyren
let price := "x=${1.5 |> fixed 2}"

let query := sql "select ${id}"
```

In values, holes parse as ordinary expressions (including nested strings), [render](#rendering-a-value) at resolved types preserving order/separators, fold static parts at comptime, may write directly into bounded writers, and pass SQL params via [templates](#templates) ([lex/expansion][lex]).

### Rendering a value

Resolve [templates](#templates) and [patterns](#text-patterns) first. Ordinary text holes infer via [standard rules](42-inference.md#decision-procedure) and require a concrete resolved type (through aliases/shared reads; never biasing overloads or numeric widths):

| Resolved type | Contribution |
| --- | --- |
| Text / `char` / `bool` | Exact view bytes (incl. NUL/newlines) / scalar UTF-8 (no quotes) / `true` or `false` |
| Number | [Digits of its type](15-numeric.md#numbers-in-text) |

Concatenate once in source order (`"か${'\u{3099}'}"` = 6 bytes, 1 [grapheme](49-unicode.md)); never re-parse `$`/`{`/`\` or inspect hidden reps (`bytes` needs explicit decoding). Reject unsupported types at the hole (call `"${shown x}"` explicitly or use a template; importing `shown` never changes `"${x}"`). Calls expecting `ref str` borrow `"n=${n}"` for the enclosing expression ([result loans](26-destruction.md#loans-of-results-callbacks-and-failures); current [stage](../../elaborate/rules.md) still needs `string.view`; see [`rendering.lyr`](../tests/types/text/rendering.lyr), [`prefix.lyr`](../tests/ownership/text/prefix.lyr)).

### Templates

`env.core.text.template h n` is a transparent alias for `(pieces : array (text : ref str, hole : h) n, last : ref str)`, keeping fixed text and typed holes separate:

```lyren
let env.core.(
  mem.(ref),
  num.(i64, nat, u32),
  text.(str, template),
)
let env.std.sized.(len)

let value := (
  | integer i64
  | words   (ref str)
)

let query := (
  | asked u32
)

let sql : {n : nat} -> template value n -> query :=
  | t -> asked (len t.pieces)

let find : i64 -> query :=
  | id -> sql "select name from people where id = ${integer id}"
```

1. A literal elaborates as a template only when `template` is expected (callee resolves first; never picks overloads; parser has no library keywords).
2. A `k`-hole literal has type `template h k`; escapes and multiline framing decode across the whole literal (touching holes / trailing hole produce empty fixed pieces; `raw` gives 0 holes).
3. Holes check against `h` and evaluate once in source order (nested literals follow the same rules).
4. If `h`'s defining module declares `hole`, each hole passes through `hole` (its [clauses](04-typed-clauses.md#one-lexical-overload-set) define accepted types without caller imports, like `drop`).
5. Fixed texts are program constants; templates have static size, zero provider allocation, no extra destructor beyond holes, and vanish when consumed immediately.

### Checking fixed text

Libraries can attach erased predicates on decoded fragments ([`inferred-erasure-and-explicit-zero`](10-elaboration.md#inferred-erasure-and-explicit-zero)):

```lyren
let env.core.(num.(u32), text.(str, template))

let read : (t : template u32 1) -> {p @ 0 : str.len t.last = 1} -> u32 :=
  | t -> t.pieces[0].hole
```

For literals, `t.pieces[i].text` and `t.last` reduce statically without running, copying, or moving effectful holes (`read "${n}!"` passes; `read "${n}é"` fails because `str.len "é" = 2`). Resolve the callee before checking predicates via [proof search](13-solver.md#automatic-search) and kernel checking (data templates need explicit fragment evidence; unresolved proofs reject calls without re-dispatching or inserting runtime checks; dynamic validators return checked witnesses; see [`templates.lyr`](../tests/syntax/literals/templates.lyr)).

[lex]: https://github.com/lyren-lang/lyren/issues/77
[loans]: https://github.com/lyren-lang/lyren/issues/4502
[text]: https://github.com/lyren-lang/lyren/issues/4869#issuecomment-8181309863
