# Unicode algorithms and text positions

[Contents](README.md) · [Text operations](14-data.md#text-operations) · [Traversal](43-operations.md#one-traversal-protocol)

Byte, scalar and extended grapheme cluster queries have distinct units and answers: in `"か\u{3099}🍵"`, the first cluster is `[0, 6)`, first scalar `[0, 3)`, and first byte `E3` (an editor can place a diagnostic on the mark alone while backspace at byte 6 deletes base + mark together).

These rules target the full language under [Unicode 17.0.0](03-syntax.md) ([library stages](../tests/operations/README.md#text-operations) track their own observations). Checker, constant evaluator, runtime, editor and codegen must share the same pinned Unicode profile (property tables, rule versions, tailorings), keying specialized code, indexes and evidence to it so profile changes invalidate dependents. Byte comparison needs no Unicode table.

## Positions belong to a view

Library values use ordinary [dependent arguments](10-elaboration.md#runtime-indices) and [borrowed views](10-elaboration.md#borrowed-views) (no new syntax):

| Quantity | Meaning | Can bound a text slice? |
| --- | --- | --- |
| Byte offset (`index`) | Gap before a byte or at end of view | With scalar boundary evidence |
| Scalar position | Byte offset with UTF-8 boundary evidence | Yes |
| Cluster position | Scalar position with break evidence for profile and origin | Yes |
| Ordinal | Count of emitted items before a position | After locating position |
| UTF-16 offset | Code units in prefix (may split surrogate pair) | After exact conversion |
| Terminal col / glyph pos | Layout-specific coordinate | Via source mapping only |

Checked positions bind `(unit, view + live revision, byte offset)` plus `(profile, traversal origin)` for segmentation. Cursors retaining a view keep its loan; naked `index` values can outlive the loan but lose indexing rights; erased proofs keep neither buffers nor runtime revision counters alive. Validate untrusted offsets and same-view range order before constructing positions. End is valid with no next item; steps advance strictly returning half-open spans. Stronger boundary evidence discharges weaker boundaries, never vice versa (`slice` ([views](14-data.md#views-and-evidence)) may split clusters; cluster-preserving edits require cluster bounds and may alter breaks at splice edges).

For `"a🍵e\u{301}"`:

| Gap | Byte | UTF-16 | Scalars before | Cluster boundary |
| --- | ---: | ---: | ---: | --- |
| Start | 0 | 0 | 0 | yes |
| After `a` | 1 | 1 | 1 | yes |
| After `🍵` | 5 | 3 | 2 | yes |
| After `e` | 6 | 4 | 3 | no |
| End | 8 | 5 | 4 | yes |

[UTF-16 projection](../../std/text/utf16.lyr) uses target `index`: `place_of 2 = inside 1`, `place_of 3 = at_offset 5`, `place_of 6 = past_end`, and byte `5 -> 3`. Split-scalar byte offsets serve diagnostics only (reject edits targeting inside a scalar; never round/clamp/change units). [Document changes](32-toolchain.md#incremental-document-changes) resolve line/column to an exact position in the [source revision](03-syntax.md#tokens-and-source-spans).

## Decoding and recovery

Strict [`str.from_utf8`](14-data.md#operations-of-the-prelude) borrows the whole region on success without repairing, stripping BOM, changing line endings or publishing partial prefixes on failure. Streaming validation may emit completed scalars before a later error while never marking unchecked suffixes valid:

1. Start at byte 0; retain origin and longest unfinished scalar prefix across feeds (distinguishing empty feeds from close; unbounded streams use chunk ID + local offset or accounted exact counts).
2. Reject the first impossible sequence immediately at its start offset (enforcing `E0`/`ED`/`F0`/`F4` second-byte bounds and continuation shape; close with an unfinished prefix fails at its start).
3. Explicit lossy decoding emits one `U+FFFD` per [maximal subpart](https://www.unicode.org/versions/Unicode17.0.0/core-spec/chapter-3/) (longest valid-start prefix, or 1 unit if none; reprocess next unit; keep genuine `U+FFFD` and preserve original source spans for diagnostics).
4. UTF-16 pairs high + immediately following low surrogates (carrying trailing high surrogates across feeds; strict fails at first unpaired UTF-16 unit; lossy replaces each unpaired unit; isolated host surrogates remain raw units until decided; lossless protocols keep original units).

| Input hex octets | Strict | Lossy scalars (hex) |
| --- | --- | --- |
| `41 E2 82 42` | error at 1 | `0041 FFFD 0042` |
| `E0 80 80` | error at 0 | `FFFD FFFD FFFD` |
| `F0 9F 8D` at close | error at 0 | `FFFD` |
| `F0 9F 8D B5` | success | `1F375` |
| `EF BF BD 80` | error at 3 | `FFFD FFFD` |

Outputs, first error and source spans are partition-invariant (including 1-byte feeds); stopping early stops demand; never join discontiguous storage into one borrowed view.

**Lossless input and foreign text.** Arbitrary byte-preserving tools scan `char | u8` (valid scalar or single damaged byte, so `E2 82 42` yields byte `E2`, byte `82`, scalar `B`, round-tripping exact bytes including genuine `U+FFFD`; [glob scanner](../../std/text.md#globs) keeps private byte tags `> U+10FFFF` unconvertible to `char`). At [foreign calls](35-abi.md#borrowed-results), establish unit, extent, initialization and stable lifetime first (concurrent foreign writers need sync or snapshot; NUL terminators prove neither extent nor encoding: bounded C inputs scan for NUL within extent then validate prefix, C outputs reject interior NUL and reserve terminator byte, length-delimited spans keep NUL, serialized UTF-16 fixes endianness and treats odd trailing bytes as framing errors).

## Segmentation, edits and parallel work

Fresh views start a new [default extended traversal](14-data.md#traversal-and-chunking); fragments continue incoming state under [UAX 29](https://www.unicode.org/reports/tr29/tr29-47.html) in rule order (evaluating breaks before consuming right scalars, closing the final cluster once; empty input has 1 position, 0 emissions).

A scalar-aligned piece `P` summarizes as a state transition `P(q) = (outgoing_state, relative_breaks)` (no artificial end break). Adjacent composition of `P` and `Q`: `(r, A) = P(q)`, `(s, B) = Q(r)` yields `(s, A ++ (B + len(P)))` (checked addition; break counts sum; empty piece = identity; associative; finalize once outside). State must track all decision-relevant suffixes (previous break class, regional-indicator parity, pictograph+extenders before ZWJ, Indic consonant/linker context—never fixed byte lookbehind; raw chunks splitting scalars decode first).

Three regional indicators group `[0..2)` in the parent vs `[1..3)` in a subview starting at the second (rebasing preserves scalar, not cluster, boundaries). Reuse suffix breaks after edits only with identical bytes, profile and incoming state (or re-apply transition to the *new* state). Contiguous `chars`/`graphemes` run in O(bytes) time, O(1) space, zero per-item allocation (recycling streams retaining full clusters need borrowed fragments with end markers, stable storage or fallible collectors—never silently split clusters). [Word segments](#default-word-segments) follow separate UAX 29 rules.

## Transformations and equivalence

Exact, canonical and caseless relations have distinct identities; choose explicitly for comparison/keys and hash consistently (coarser equivalence proves neither equal bytes, shared positions nor a `Path`):

| Relation | Definition ([Unicode 17 ch. 3](https://www.unicode.org/versions/Unicode17.0.0/core-spec/chapter-3/), D144–D145) | Example |
| --- | --- | --- |
| Exact | Original octets | `é` != `e` + `\u{301}` |
| Canonical | NFC both sides | `é` == `e` + `\u{301}`; fullwidth `A` != `A` |
| Default caseless | Full default Unicode case fold both sides | `Straße` == `STRASSE` |
| Canonical caseless | NFD, full default fold, NFD both sides | `É` == `e` + `\u{301}` |

Full mappings can expand and use context (e.g., final sigma); scalar-to-scalar ops name simple mappings; locale tailorings (e.g., Turkic) are explicit arguments and part of identity (no process locale, implicit compatibility normalization or identifier folding).

[Normalization](https://www.unicode.org/reports/tr15/tr15-57.html) preserves form on scalar-aligned substrings; concatenating two NFC pieces needs a join proof (even starters `U+1100` + `U+1161` compose). Streaming sinks publish only prefixes invariant under all continuations (bounded scratch exposes refusal before dropping input; inserting joiners is an explicit rewrite). Rewrite source maps track contributing spans (possibly disjoint, reordered or shared).

## Normalized views

For [`nfc` / `nfc_in`](14-data.md#comparison-and-normalization) on `s` producing `t = as_str res`, both `is_nfc t` and `canonical_equal s t` hold under the profile (uniquely fixing `t`; re-normalizing `t` borrows without allocating). In the full profile, `normalized` has [public identity and private construction](18-interfaces.md#loading-and-coherence) (copying valid UTF-8 `"か\u{3099}"` never certifies NFC):

- Borrowed variants retain the source loan; rewritten variants own storage and provider release duty; before discrimination, both obligations apply (no escape past source, no implicit copy).
- `as_str` borrows the result within its backing lifetime (use [`str.of`](14-data.md#literal-ownership) while live for owned bytes).
- NFC evidence binds exact bytes and profile, moves cleanly, rechecks on edits/profile changes, and erases after checking (no rescan on projection).

Both [`text.normal`](../../std/text.md#one-spelling-for-each-text) and
[`str.normal`](../../std/text.md#choosing-storage-for-nfc) keep their constructors
private. With an empty provider a loan still succeeds and a rewrite fails with
`oom`. See [normalized.lyr](../tests/types/text/normalized.lyr) and
[provider.lyr](../../../tests/stdlib/text/normal/provider.lyr).

## Searching the original text

[Text searches](14-data.md#text-operations) match exact octets: in length `n` with needle length `m`, a hit at `i` satisfies `i <= n`, `m <= n - i` and matching bytes `[i, i + m)` (empty needles match only at scalar boundaries; nonempty valid UTF-8 needles start/end at scalar boundaries automatically, giving range evidence without rescanning, though no cluster evidence: in `"か\u{3099}が"`, the mark is at 3 and `"が"` at 6).

| `env.std.str` | Selection | Empty needle |
| --- | --- | --- |
| `find`, `find_last` | Least / greatest hit (`option index`) | `some 0` / `some n` |
| `cut`, `cut_last` | Prefix and suffix around hit | Split at `0` / `n` |
| `count` | Non-overlapping hits (`nat`, `<= n`, no dynamic digits) | `0` |
| `split` | `iter (ref str)` between non-overlapping hits | One field (whole view) |
| `replace` | Owned text replacing each selected hit once | Independent copy |

Argument order: needle, (replacement for `replace`), source (all shared loans). Repeated matching scans left-to-right from 0 resuming at hit end without searching replacements, preserving empty fields (`cut_last "aa" "aaa"` splits after first `a`; `split` yields `""`, `"a"`). Suspended searches keep both inputs live; yielded fields borrow only source; early close skips scanning; field counts (`<= n + 1`) avoid `index` overflow. `replace` follows [owner rules](14-data.md#literal-ownership) (checked size, single request for nonempty output, `alloc, fail oom`; sizing pass allowed).

Contiguous searches require worst-case `O(n + m)` time and `O(1)` auxiliary words with no allocation or Unicode tables (reusing needle prep, e.g., [two-way matching](https://igm.univ-mlv.fr/~mac/Articles-PDF/CP-1991-jacm.pdf); vectorized filters must bound periodic-prefix verification; stage uses short comparisons in [text.lyr](../../std/text.lyr) and [search.lyr](../../std/text/search.lyr); see [matching.lyr](../tests/operations/unicode/matching.lyr)). Transformed matches (e.g., `ß -> ss`) require checked original boundaries and complete unshared contributing spans to map back (else report inexact; highlighting may return all contributing spans). [Regex hits](50-regex.md#what-a-hit-proves) also carry expression/whole-match evidence for resumption.

## Lines and their endings

Under `env.std.str` using [one pull protocol](43-operations.md#one-traversal-protocol): `lines : ref str -> iter (ref str)` equals `line_spans lf_crlf t |> map .body`; `line_spans : line_endings -> ref str -> iter line_span` picks the earliest, longest ending under:

| Policy | Endings |
| --- | --- |
| `lf_crlf` | `LF` (`U+000A`), `CR LF` (`U+000D U+000A`) |
| `editor` | `LF`, `CR LF`, bare `CR` |
| `mandatory` | Above + `VT` (`000B`), `FF` (`000C`), `NEL` (`0085`), `LS` (`2028`), `PS` (`2029`) ([UAX 14 LB4–LB5](https://www.unicode.org/reports/tr14/tr14-55.html#LB4)) |

Policy never depends on host, whitespace, layout or lexer; preserve all other scalars (`NUL`, `U+FEFF`).

### The span invariant

Each `line_span` exposes `start`, `stop`, `next : index` and `body`, `ending : ref str` with defining-module [range evidence](14-data.md#views-and-evidence) for `(input, revision, policy, origin)`: stop at `start = n`; else `stop` = ending start (`n` if unterminated), `next` = gap after ending (`n` if unterminated), with `start <= stop <= next <= n`, `start < next`, all scalar boundaries, `body = [start, stop)`, `ending = [stop, next)` (only an unterminated final nonempty record has empty `ending`). Both views carry the source loan (even when empty) and coexist across pulls; concatenating `body + ending` reproduces every byte once (`split "\n"` differs by keeping a trailing empty field and leaving `CR`).

| Input | Bodies (`lf_crlf`) | Endings |
| --- | --- | --- |
| `""` / `"\n"` | none / `""` | none / `"\n"` |
| `"a\n\n"` / `"a\r"` | `"a"`, `""` / `"a\r"` | `"\n"`, `"\n"` / `""` |
| `"\r\r\n"` | `"\r"` | `"\r\n"` |
| `"🍵\r\n\nx\r"` | `"🍵"`, `""`, `"x\r"` | `"\r\n"`, `"\n"`, `""` |

The final example gives spans `(0,4,6)`, `(6,6,7)`, `(7,9,9)` under `lf_crlf`, and `(7,8,9)` under `editor` (giving a 4th [document](32-toolchain.md#incremental-document-changes) row at byte 9; row starts are `0` plus `next` of every terminated span, counted in exact arithmetic; no column splits `CR LF`).

### Blocks, counting and stopping

Contiguous scans take O(bytes traversed) time, O(1) space, zero allocation, and record counts fit the [source bound](43-operations.md#traversal) (`lf_crlf` may scan for `LF` bytes and check preceding `CR` within the record, keeping vector reads in bounds). Scalar-aligned block summaries store `(empty?, first_scalar, last_scalar, terminated_endings)`: combining nonempty blocks keeps outer scalars and sums counts, subtracting 1 at `CR | LF` for `editor`/`mandatory` (for `lf_crlf`, `LF` already counts once with ending starting 1 byte earlier); finalize once by adding 1 if nonempty and not ending-terminated. Early stop skips later callbacks/errors/reads; fused folds pass identical views per step ([line_callbacks.lyr](../tests/operations/unicode/line_callbacks.lyr)).

### A reader that reuses storage

Empty feeds are no-ops; carry split scalars via [decoding](#decoding-and-recovery) and defer trailing `CR` until next scalar or close (at close, pending `CR` is data under `lf_crlf`, ending under `editor`/`mandatory`). For the [scanner](../../std/scan.md) (`line more s` and `lines`, default policy):

- Deliver complete buffered records before requesting more; validate strictly before lending; malformed UTF-8 consumes that record + ending, returns `err no_text`, and leaves the next record ready (`until 10` lends raw bytes before `LF`, keeping `CR`).
- Failed reads preserve unfinished input for retry. Successful 0-byte reads close current input, delivering any pending nonempty suffix once then `ok none` (subsequent calls may poll again: `"x\r"`, close, `"\n"` yields `"x\r"`, `""`, whereas without close it yields `"x"`; completed iterators stay done).
- End [step loans](43-operations.md#retaining-an-item) before buffer reuse; stop folds on failure; never deliver truncated records on OOM; linear work with reusable space bounded by `longest_record + read_buffer` (charging growth/OOM).

[Text](../../std/text.md) and the scanner keep a final bare `CR`.
[Line bodies](../tests/operations/unicode/lines.lyr) and
[buffered reads](../tests/operations/unicode/line_scan.lyr) check this rule
against [line views](../tests/operations/unicode/line_views.lyr).

## Fields, trimming and word boundaries

Protocol fields, Unicode whitespace and word-break stops differ (e.g., `U+202F` is both `White_Space` and `ExtendNumLet`, splitting Unicode whitespace fields in `"a\u{202f}b"` while joining one word segment):

| Input | `words` | `fields_by space` | `word_segments` |
| --- | --- | --- | --- |
| `""` / `"  "` | none / none | none / none | none / `"  "` |
| `"a\u{a0}b"` | `"a\u{a0}b"` | `"a"`, `"b"` | `"a"`, `"\u{a0}"`, `"b"` |
| `"can't 3.14!"` | `"can't"`, `"3.14!"` | `"can't"`, `"3.14!"` | `"can't"`, `" "`, `"3.14"`, `"!"` |
| `"日本"` | `"日本"` | `"日本"` | `"日"`, `"本"` |

### Scalar separators

`env.std.char.ascii_space` matches `U+0009..U+000D` and `U+0020` ([6 blanks](../../std/text.md#signatures-and-laws)); `env.std.char.space` matches the 25 [Unicode 17 `White_Space`](https://www.unicode.org/Public/17.0.0/ucd/PropList.txt) scalars (both false on `U+0000`, `U+180E`, `U+200B`, `U+FEFF`; no locale; no lexer/regex change). Under `env.std.str`, predicate `p : char -> bool` (reusable, total, pure) precedes `t : ref str`; yielded views borrow only `t` and survive later pulls (default spellings fix `ascii_space`):

| Operation | Result | Default |
| --- | --- | --- |
| `fields_by p t` | `iter (ref str)` of maximal nonempty non-`p` runs (no empty fields) | `words t` |
| `trim_start_by p t` / `trim_end_by p t` | `ref str` dropping leading / trailing `p` scalars | `trim_start t` / `trim_end t` |
| `trim_bounds p t` | `(i, j) : (index, index)` with ordered scalar evidence for `t` | |
| `trim_by p t` | `ref str` at `trim_bounds p t` | `trim t` |

Separators are scalars (no grapheme guarantee; `split "," ",a,,b,"` gives 5 fields vs 2 for comma-predicate `fields_by`). For `trim_bounds`, if all scalars satisfy `p`, `(i, j) = (n, n)` (discharging `slice_at i j t` on the [same view/revision](14-data.md#views-and-evidence); `trim_end_by` alone on all-separator input yields `[0, 0)`, `trim_start_by` and `trim_by` yield `[n, n)`; e.g., `trim_bounds space " \u{a0}\u{3000}" = (6, 6)`, `ascii_space` gives `(1, 6)`; always rebase to the view).

### Counting and reading fields

Contiguous scans use O(bytes) time, O(1) space, zero allocation (trimming scans from both ends decoding `<= 4` bytes per reverse step; ASCII tests octets directly; vector loads stay in view; early stop halts). Scalar-aligned block summaries store `(first_nonsep, last_nonsep, run_count)`, combining nonempty blocks as `c1 + c2 - (1 if last1 && first2 else 0)` (empty = identity, associative; raw UTF-8 cuts decode first).

[Scanner](../../std/scan.md) `word` skips leading ASCII blanks, consumes one maximal nonblank byte run plus *one* following blank if present, leaving later bytes unread (`"a\r\nb"` -> `word` `"a"`, `line` `""`, `word` `"b"` at close; reading `line` first consumes `CR LF`). Unfinished runs survive read errors (skipped leading blanks stay consumed); 0-byte reads emit remaining run once or `ok none`; invalid UTF-8 consumes the run and returns `err no_text`. Follow [line reader](#a-reader-that-reuses-storage) rules for polls, loans and storage (space bounded by longest run + buffer, not blank runs).

### Default word segments

`word_segments t` emits nonempty intervals between [UAX 29 default word boundaries](https://www.unicode.org/reports/tr29/tr29-47.html#Word_Boundaries) (`iter (ref str)`, untailored, pinned [WordBreakProperty](https://www.unicode.org/Public/17.0.0/ucd/auxiliary/WordBreakProperty.txt) + `Extended_Pictographic`), retaining punctuation/spaces/controls/ignored scalars so concatenation restores `t`. Carry unresolved boundaries across blocks (in `"a.\u{301}b"` vs `"a.\u{301}!"`, arbitrarily many ignored marks can separate `.` from the deciding scalar; track pending offset + context + RI parity; edits recheck pending left breaks and suffixes). Require O(bytes) time and O(1) space on contiguous views without allocation or prefix rescans (recycling readers retain unresolved bytes or use fallible collectors; finalize only at EOF). Verify all pinned [WordBreakTest](https://www.unicode.org/Public/17.0.0/ucd/auxiliary/WordBreakTest.txt) breaks and non-breaks, arbitrary partitions, early stops, subviews and [word_views.lyr](../tests/operations/unicode/word_views.lyr).

## Layout, cost and acceptance

Preserve logical span order across [bidi](https://www.unicode.org/reports/tr9/tr9-51.html); [line-break opportunities](https://www.unicode.org/reports/tr14/tr14-55.html) differ from shaped wrapping; terminal width requires an explicit policy ([East Asian Width](https://www.unicode.org/reports/tr11/tr11-44.html) alone is insufficient); UI hit-testing supplies its own mapping/affinity. Byte length, scalar-boundary checks and proved slices are O(1)/no-alloc; nth cluster needs an explicitly accounted index. Fast ASCII/vectorized validators and block counters must match scalar first-error and break results without overreading loans (including masked tails).

Acceptance checks compare byte, scalar, UTF-16 and cluster boundaries across all single cuts/partitions (splitting `CR/LF`, consonant+linker, pictograph+ZWJ, long extender runs), empty feeds, close, early stop, association orders, edits vs fresh scans, scalar vs vector paths, block-edge malformed bytes and stale-revision/profile negative controls. See [coordinates.lyr](../tests/operations/unicode/coordinates.lyr), [grapheme model](../tests/models.md#grapheme-model), [Unicode suites](../../bootstrap/text/unicode/README.md) and [vector/partition requirements](14-data.md#comparison-and-normalization).
