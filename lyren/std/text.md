# Texts

Documents the current implementation. For target names, types, and [remaining checks](../.x/tests/operations/README.md#text-operations), see [text operations](../.x/spec/14-data.md#text-operations). For templates, see [template.md](template.md).

`env.std.text` places the input text last for pipelines. See [laws](#signatures-and-laws) for contracts.

```text
$ cat settings.lyr
let env.std.text
let source : string := """
  # The window
  width = 88

  title = 1 + 1 = 2
  """
let main := | () -> text.lines setting "" (string.view source)
let setting : string -> str -> string := | shown line -> match text.cut "=" line with
  | none               -> shown
  | some (name, value) -> "${shown}[${text.trim name}: ${text.trim value}]"
$ lyr exec settings.lyr
value "[width: 88][title: 1 + 1 = 2]"
```

| Function | Behavior |
| --- | --- |
| `byte_len` / `equal x` | Byte length (`str.len`) / bytewise equality |
| `canonical_equal x` | [Canonical equivalence](#canonical-equivalence) under Unicode 17.0.0 |
| `is_nfc`, `nfc`, `as_str` | Check NFC, produce [`normalized`](#one-spelling-for-each-text), borrow `str` |
| `is_nfd`, `nfd`, `nfd_view` | Check NFD, produce [`decomposed`](#canonical-decomposition), borrow `str` |
| `starts x`, `ends x`, `has x`, `matches pattern` | Prefix/suffix/substring test, or `*`-only wildcard match |
| `find x`, `find_last x`, `count x` | First/last byte offset (`option u32`), or non-overlapping count |
| `cut x`, `cut_last x`, `drop_start x`, `drop_end x` | Split around first/last `x`, or strip prefix/suffix (`option`) |
| `trim`, `trim_start`, `trim_end` | Strip ASCII whitespace (space and bytes 9–13; U+2003 stays; see [spec](../.x/spec/49-unicode.md#scalar-separators)) |
| `split x`, `lines`, `words` (`step made`) | Zero-allocation folds over parts, lines (sans endings), or non-empty whitespace-delimited words |
| `parts x`, `join x`, `repeat n`, `replace x y` | Allocating list split, join, repeat, and replace |

- **Zero-copy borrowing:** All operations except `nfc`, `nfd` (when rewritten), `parts`, `join`, `repeat`, and `replace` return views tied to the input's lifetime.
- **Comparison semantics:** `equal` compares raw bytes (NUL, U+FEFF, `が` vs `か\u{3099}`, `Ａ`/`a` vs `A` all differ); `ascii.same` ignores ASCII case; `canonical_equal` ignores canonical spelling differences.
- **Wildcards and empty needles:** `text.matches` treats only `*` as wildcard (matching anything including empty and `/`; use [globs](#globs) for escaping). Empty needle `""` matches at offset 0 (`find "" = some 0`, `cut "" = some ("", t)`), while `split ""` yields one whole part and `replace ""` is a no-op.
- **Native string slots:** Native binaries hold 262,144 concurrent texts per 16 MiB ([program.md](../generate/program.md)), freed [with their owner](../generate/runtime.md#room-of-texts) except in arrays. Folds (`split`/`lines`/`words`, with [words.lyr](../../tests/stdlib/text/words.lyr) short-circuiting on step failure) allocate none; `repeat` doubles pieces up to 128 bytes (or `< 4` copies left) before growing one result; `join` first joins short texts by halves to pieces of about 4,096 bytes, because [native code may copy the result](https://github.com/lyren-lang/lyren/issues/7507) for each part behind it; `replace` passes the accumulator by value to grow in place; [builder.md](builder.md) uses one slot.
- **Tests:** [tests/stdlib/text/](../../tests/stdlib/text/) and [transcript.txt](../../tests/stdlib/text/transcript.txt) check laws against Python bytes. [equal.lyr](../../tests/stdlib/text/equal.lyr) and [byte_len.lyr](../../tests/stdlib/text/byte_len.lyr) run [INF.TEXT.025–030](../.x/tests/operations/unicode/comparison.lyr) and [INF.TEXT.013–018](../.x/tests/operations/unicode/units.lyr) (pending because spec expects `index` while checker returns `u32`).

## Signatures and laws

Target profile uses pulls and exact counts ([exact search](../.x/spec/49-unicode.md#searching-the-original-text)); this stage uses callback `split` and `u32` byte offsets. `cut_ascii` and `split_ascii` take a single ASCII `u8` (bytes `> 127` never match).

| Path | Inputs -> Result |
| --- | --- |
| `byte_len` / `equal`, `canonical_equal`, `starts`, `ends`, `has`, `matches` | `str -> u32` / `str, str -> bool` |
| `is_nfc`, `is_nfd` / `nfc`, `as_str` / `nfd`, `nfd_view` | `str -> bool` / `str -> normalized`, `ref normalized -> str` / `str -> decomposed`, `ref decomposed -> str` |
| `find`, `find_last` / `count` / `cut`, `cut_last` / `cut_ascii` | `str, str -> option u32` / `u32` / `option (str, str)` / `u8, str -> option (str, str)` |
| `drop_start`, `drop_end` / `trim`, `trim_start`, `trim_end` | `str, str -> option str` / `str -> str` |
| `split`, `split_ascii`, `lines`, `words` | `[delim,] (b -> str -> b / e), b, str -> b / e` (`u8` for `split_ascii`) |
| `parts` / `join` / `repeat` / `replace` | `str, str -> list string` / `str, ref (list string) -> string` / `u32, str -> string` / `str, str, str -> string` |

`lines` visits each LF-ended body and any nonempty tail, stripping one CR before LF and keeping one at EOF (see [full rule](../.x/spec/49-unicode.md#lines-and-their-endings)). Laws (tested in [text_laws.lyr](../../tests/stdlib/text/text_laws.lyr) on 9 gaps x 14 texts, and [join.lyr](../../tests/stdlib/text/join.lyr)):

```text
byte_len (x + t) = byte_len x + byte_len t
equal x t <=> same length and bytes; starts x t <=> find x t = some 0
ends x (t + x); starts x (x + t); drop_start x (x + t) = some t; drop_end x (t + x) = some t
is_nfc (as_str (nfc t)); as_str (nfc t) = t <=> is_nfc t; canonical_equal x y <=> as_str (nfc x) = as_str (nfc y)
matches p t <=> p = t (no *); matches (p + "*" + q) t <=> t = a + b, matches p a, ends q b (q has no *)
cut x t = some (a, b) with t = a + x + b (shortest a); cut_last shortest b
trim t = trim_end (trim_start t); trim of blanks is empty view at end of t
split "" step made t = step made t; split x step made t = step made t if x not in t
count x t + 1 = parts count of split x; split x step made (a + x + t) = split x step (step made a) t
join x (parts x t) = t; join y (parts x t) = replace x y t (x != ""); replace "" y t = t; replace x x t = t
repeat 0 t = ""; repeat (n + 1) t = t + repeat n t
```

## Globs

[env.std.text.pattern](text/pattern.lyr) compiles a glob once (see [ignored.lyr](examples/ignored.lyr) for reverse-order `for_path` matching). Syntax matches [S0 patterns](../bootstrap/text/README.md#patterns).

| Operation | Signature |
| --- | --- |
| `for_text`, `for_path` / `text_bytes`, `path_bytes` | `str` or `bytes -> reading / alloc, fail oom, diverge` |
| `explain` / `matches`, `matches_bytes` | `flaw -> str` / `ref glob, (str \| bytes) -> bool / diverge` |
| `chosen` / `escape` / `escape_in` | `ref glob, list string -> list string` / `str -> string` / `provider, bytes -> vec u8` (`/ alloc, fail oom` + `diverge` for `chosen`) |

- `reading` is `parsed glob` or `wrong problem` (`at` byte offset of `[`, unknown class `[`, descending range start, or lone `\`, plus `flaw`).
- Full-input match: `whole` globs match via `one` (char set), `run` (`*`), and `before_run s` (`one s` + `run`). `path` globs split on `/` keeping empty segments; `single` matches one segment, and only exact `**` produces `several` (0+ segments, >= 1 when final: `src/**/x` matches `src/x` and `src/a/x`; `src/**` matches `src/` but not `src`).
- [env.std.text.characters](text/characters.lyr) decodes scalars (invalid leading bytes map to `0x110000 + byte`) with sets `any`, `only`, `among` (inclusive ranges), `except`, and C-locale ASCII classes.
- `chosen` preserves matching order; `escape`/`escape_in` round-trip literally via `for_text`/`text_bytes`. Matching allocates nothing and bounds backtracking to `O(|pattern| * |input|)` by retrying only the latest star per level (loops still carry `diverge`).
- Tests: [globs.lyr](../../tests/stdlib/text/globs.lyr) (includes 40 stars vs 2,000 letters) and [glob_bytes.lyr](../../tests/stdlib/text/glob_bytes.lyr) (`lyr exec --interpret` and `--native`); [S0 suite](../bootstrap/text/pattern_spec.lyr) stays for [#4409](https://github.com/lyren-lang/lyren/issues/4409). For Unicode case/properties see [case.md](case.md) and [unicode.md](unicode.md) (use ASCII for protocol fields).

## ASCII

`env.std.text.ascii` classifies bytes and performs locale-independent ASCII case folding.

| Function | Behavior |
| --- | --- |
| `class_of byte` | Partition of all 256 bytes into `control`, `blank`, `digit`, `upper_letter`, `lower_letter`, `mark`, `beyond` (`>= 128`) |
| `span keep` | `(prefix, rest)` splitting at first byte rejected by `keep` (`prefix + rest = t`) |
| `same a b` / `lower`, `upper` | Zero-alloc ASCII case-insensitive equality / 26-letter ASCII case conversion (non-ASCII unchanged, e.g., `é` stays `é`) |

Laws (matched against Python `string` on 0–127 and 16 texts in [tests/stdlib/text/ascii/](../../tests/stdlib/text/ascii/), [transcript.txt](../../tests/stdlib/text/ascii/transcript.txt)): `same x y <=> lower x = lower y`, `lower (upper t) = lower t`, idempotence of `lower`/`upper`.

## Characters

`env.std.text.utf8` processes valid UTF-8 `str` values by Unicode scalar value.
Use [`encoding.utf8`](encoding.md#utf-8-packets-and-files) to validate or repair
raw bytes and [`builder.add_char`](builder.md) to build text from scalars.

| Function | Behavior |
| --- | --- |
| `count` / `next` | Scalar count / `option (scalar, rest)` (zero-copy) |
| `fold step made` | Single-pass fold over scalar numbers |
| `cut n` / `within n` | Split after `<= n` scalars / longest whole-scalar prefix in `<= n` bytes (`a + b = t`, zero-copy) |

Note that combining sequences count per scalar (`e` + U+0301 is 2; `é` is 1). Laws (`count (x + y) = count x + count y`, `cut`/`within`/`next` identities) are checked against Python `ord`/`encode` in [tests/stdlib/text/utf8/](../../tests/stdlib/text/utf8/), [every.lyr](../../tests/stdlib/text/utf8/every.lyr), and [transcript.txt](../../tests/stdlib/text/utf8/transcript.txt).

## Pulling scalars and clusters

[`env.std.str`](str.lyr) provides lazy, zero-allocation [pull iterators](iter.md): `chars` (scalars) and `graphemes` (nonempty extended grapheme cluster views; empty text emits nothing).

```lyren full
let env.core.(
  effect.(fail),
  failure.(oom),
  mem.(alloc),
  text.(str, string),
)
let env.std.(iter.pull.(fold, take), str.(graphemes))

let main :=
  | () ->
    "e\u{301}日"
      |> graphemes
      |> take 1
      |> fold "" append

let append : string -> str -> string / alloc, fail oom :=
  | made part -> "${made}${part}"
```

- Keeps `e` + U+0301 in its original 3 bytes (generic `fold` carries `diverge`; see [traversal.lyr](../../tests/stdlib/text/utf8/traversal.lyr)). For multi-packet input use [stream.md](stream.md). Target [counts](../.x/spec/14-data.md#traversal-and-chunking) still use `nat`.
- [`text.grapheme.next`](text/grapheme.lyr) returns `option (first, rest)` covering the input; views coexist without normalization and cannot [outlive their owner](../../tests/stdlib/text/utf8/expired_cluster.lyr).
- [graphemes.lyr](../../tests/stdlib/text/utf8/graphemes.lyr) (native; exceeds evaluator step limit) runs all 764 rows of Unicode 17.0.0 `GraphemeBreakTest` contiguous and split at every byte (matching [S0 tests](../bootstrap/text/unicode/README.md#tests)) plus empty input and a 4,096-mark cluster.
- [breaks.lyr](text/grapheme/breaks.lyr) mirrors the [pinned S0 table](../bootstrap/text/unicode/tables/clusters.lyr) under [LICENSE.txt](../bootstrap/text/unicode/tables/LICENSE.txt). Verify regeneration with: `lyr exec --native tests/stdlib/text/utf8/make_breaks.lyr | cmp - lyren/std/text/grapheme/breaks.lyr`.

## Terminal columns

`env.std.text.grapheme.columns` (for `str`) and `width` (for one code point) follow the [S0 width rules](../bootstrap/text/unicode/README.md#columns) (one terminal convention; no tab expansion, escape sequences, or font-specific overrides): combining marks, controls, and CRLF add 0; `日` adds 2; ZWJ sequences (e.g., 👩‍🍳) take 2 cells; U+FE0F widens narrow emoji/keycaps. Align with [fmt.left_cells/right_cells](fmt.md) or [text.table](table.md). Tested in [columns.lyr](../../tests/stdlib/text/utf8/columns.lyr) and [every_width.lyr](../../tests/stdlib/text/utf8/every_width.lyr) (all 17 planes vs S0).

## Canonical equivalence

`equal "が" "か\u{3099}"` is `false`, while `canonical_equal` is `true` and `is_nfc` is `true`/`false`.

- Follows [UAX 15](https://www.unicode.org/reports/tr15/) for Unicode 17.0.0 ([pinned profile](../.x/spec/03-syntax.md)), allocating nothing regardless of mark count. Compatibility differences (`Ａ`/`A`, `ß`/`ss`, `ﬁ`/`fi`) are preserved. Concatenating two NFC strings need not stay NFC.
- Fast paths: pure ASCII skips tables in one pass; Japanese/Korean scalars take ~50 ns natively on Apple M5; `canonical_equal` inspects only around differences.
- Size: [forms.lyr](text/normal/forms.lyr) tables occupy 20,858 bytes (derived from [S0 unicode tables](../bootstrap/text/unicode/README.md#make-a-table-again)); Linux x86-64 binaries grow by 93 KB with `canonical_equal`/`is_nfc` and +10 KB with `nfc` (0 KB if unused). Tested in [tests/stdlib/text/normal/](../../tests/stdlib/text/normal/) and [transcript.txt](../../tests/stdlib/text/normal/transcript.txt).

### Canonical decomposition

`text.nfd` recursively expands canonical mappings and Hangul syllables, sorting combining marks stably by canonical combining class (preserving compatibility chars like `ﬁ`). `is_nfd` checks without allocating; `nfd` returns `kept_nfd` (zero-copy view) or `made_nfd` (owned string, may `fail oom`); `nfd_view` borrows either. Distinct type `decomposed` keeps [NFC evidence](../.x/spec/49-unicode.md#normalized-views) separate. Tested in [nfd.lyr](../../tests/stdlib/text/normal/nfd.lyr) and [rows.lyr](../../tests/stdlib/text/normal/rows.lyr).

### One spelling for each text

`text.nfc` produces a `normalized` value usable for bytewise map keys ([map.md](map.md)): already-NFC inputs come back as a zero-copy loan; others copy the unchanged prefix and normalize linearly (100–200 ns/char on Linux x86-64 NFD, even with thousands of marks; may grow length, e.g., U+0958 -> 2 chars; fails with `oom` if out of space). `as_str` lends a view tied to `normalized`. Its constructors are [private](../.x/spec/49-unicode.md#normalized-views), so every `normalized` comes from `nfc`; [made.lyr](../../tests/stdlib/text/normal/made.lyr) tells a loan from a rewrite with a provider that has no room.

### Choosing storage for NFC

[`env.std.str`](str/normal.lyr) exports `nfc_in room source` (explicit provider for scratch and output) alongside `nfc`, `normalized`, and `as_str` ([keys.lyr](../../tests/stdlib/text/normal/keys.lyr)). Only `nfc` and `nfc_in` construct this module's `normalized` values.
The constructors [`borrowed`](../../tests/stdlib/text/normal/borrowed.lyr) and
[`owned`](../../tests/stdlib/text/normal/owned.lyr) stay private. Already-NFC inputs
allocate nothing and the result [keeps the source loan](../../tests/stdlib/text/normal/expired_source.lyr).
Rewrites own a `vec` bounded by the provider's lifetime (`as_str` validates UTF-8 on rewritten vectors and cannot [outlive the result](../../tests/stdlib/text/normal/expired_provider.lyr)). On `fail oom` ([provider.lyr](../../tests/stdlib/text/normal/provider.lyr)), scratch and partial output drop cleanly while source remains intact (a bump arena may keep spent slots).

Tests: [nfc.lyr](../../tests/stdlib/text/normal/nfc.lyr) (also covers [INF.TEXT.049–054](../.x/tests/operations/unicode/domains.lyr), pending because checker [verdicts](../.x/tests/README.md) do not yet spell imported types like `normalized`), [made.lyr](../../tests/stdlib/text/normal/made.lyr) (every Unicode 17.0.0 scalar alone and flanked), and [rows.lyr](../../tests/stdlib/text/normal/rows.lyr).

## Places

`env.std.text.place` maps a byte offset (from `text.find` or [env.std.parse](parse.md)) to 1-based line/column info by scanning from the start (no line table here):

| Function | Behavior |
| --- | --- |
| `at offset` | 1-based `(line, column)` counting scalars (wide terminal chars still count as 1) |
| `line offset` | Surrounding line body (same CR handling as `text.lines`) |
| `mark offset` | Indentation (preserving tabs) + `^` under `offset` |

Mid-character offsets snap to character start; past-end offsets map to end; LF maps to end of its line. Tested in [tests/stdlib/text/place/](../../tests/stdlib/text/place/) ([edges.lyr](../../tests/stdlib/text/place/edges.lyr) covers `u32::MAX` and 31–1,602 blank marks; [transcript.txt](../../tests/stdlib/text/place/transcript.txt) matches Python).

## Indexed places

For repeated lookups, build `idx` with [`text.line_index.from_in p text`](text/line_index.lyr).
It owns two indexed bit vectors, one marking line feeds and one marking UTF-8
scalar starts. Construction gathers eight marks at a time and retains no
loan of the text. A length of 4294967295 fails with `bounds` to leave room
for one-based coordinates. Allocation can fail with `oom`.

- `len idx` counts bytes. `line_count idx` is one plus the number of line
  feeds, including an empty final line after a trailing LF.
- `at byte idx` gives the same spot as `place.at byte text`. In CRLF the CR
  counts as a scalar and the LF ends the line.
- `line_start line idx` and `offset line column idx` return optional byte
  offsets. Both coordinates start at one. The position after the final
  scalar is valid. A missing line or a column beyond the line gives `none`.

For `"日\n"`, byte 2 maps to (1, 1), (1, 2) points to byte 3 and (2, 1)
points to byte 4. See the [round trips](../../tests/stdlib/succinct/lines.lyr),
[proof of the coordinate arithmetic](succinct.md#checked-models)
and [lookup measurements](../../.x/bench/succinct-indexes.md).

## Units of UTF-16

`env.std.text.utf16` converts between UTF-8 byte offsets and UTF-16 code units.
Scalars from 65536 on take two units. For strict or lossy decoding of bytes,
use [`encoding.utf16`](utf16.md).

| Function | Behavior |
| --- | --- |
| `encode code` | `unit u` (`< 65536`), `pair (high, low)`, or `no_scalar` (surrogate or `>= 1114112`) |
| `decode high low` | `option scalar` for a surrogate pair |
| `units text` | Total UTF-16 unit count (reads only UTF-8 lead bytes) |
| `place_of count text` | Scans from the start and gives `at_offset n`, `inside n` (mid-surrogate-pair), or `past_end` |

Laws (`decode high low = some code` when `encode code = pair (high, low)`; `place_of (units text) text = at_offset (str.len text)`) and Python `utf-16-be` vectors are tested in [utf16_laws.lyr](../../tests/stdlib/text/utf16/utf16_laws.lyr) (10 texts + 16 boundary codes via `utf8`), [every.lyr](../../tests/stdlib/text/utf16/every.lyr), [cases.lyr](../../tests/stdlib/text/utf16/cases.lyr), and [transcript.txt](../../tests/stdlib/text/utf16/transcript.txt).

## Indexed UTF-16 positions

Use [`env.std.text.utf16_index`](text/utf16_index.lyr) for repeated queries
on the same text. Positions start at zero and are relative to the input.
For editor columns, index a single line or subtract the position of its
start in the destination encoding.

```lyren
let env.core.mem.(arena)
let env.std.text.utf16_index

let main :=
  | () -> (
    let room := arena 256;
    let idx  := utf16_index.from_in room "A🙂日";
    (utf16_index.unit_at 5 idx, utf16_index.byte_at 2 idx)
  )
```

The result is `(at_offset 3, inside 1)`.

| Query | Result |
| --- | --- |
| `len idx` | UTF-8 byte length, 8 here |
| `units idx` | UTF-16 unit count, 4 here |
| `unit_at i idx` | UTF-16 position at byte i. Bytes 2 through 4 give `inside 1` |
| `byte_at k idx` | Byte position at unit k, as in `utf16.place_of` |

An interior position names the start of the scalar in the destination.
The end is an exact boundary. Anything beyond it gives `past_end`.

Construction scans the input and retains no borrow of it. ASCII needs
only the length. Other inputs use two bits per byte, rounded to words,
and a cumulative count per complete 512-byte block. A provider can refuse
this storage with `oom`. Queries allocate nothing. Rank counts the units
before a byte and select finds the byte marked for a unit. See the
[offset checks](../../tests/stdlib/text/utf16/index.lyr) and
[measurements](../../.x/bench/succinct-indexes.md#utf-16-positions).

## Texts for C

`env.std.text.terminated.of text` returns `ok t` (with `t.octets` holding UTF-8 bytes plus a trailing NUL; empty string has NUL alone) or `err n` at the byte offset of the first interior NUL (`/ alloc, fail oom`; e.g., `"tea"` -> `ok` len 4, `"a\u{0}b"` -> `err 1`).
