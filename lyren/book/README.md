# Offline book companions

Standalone HTML companions for the Japanese design draft (`lyren/.x/book/language-design.html`).
All native generators compile with the [native C0 compiler](../bootstrap/c0/core/) and the
Linux x86-64 seed (`lyren/bootstrap/b0/native/linux0.static`). Always discard stdout on
nonzero exit; keep generated pages alongside `language-design.html` for adjacent draft links.

## Offline rule index (`rules.html`)

Companion index for chapter 19: open locally and use browser Find on a rule ID, group,
title, or law; each entry links to its example and outcome in `language-design.html`.

```bash
bash .x/join.sh lyren/lsp/common.lyr lyren/lsp/json.lyr lyren/bootstrap/text/utf8.lyr \
  lyren/book/catalog.lyr lyren/book/rules.lyr > "$work/rules.lyr"
"$work/c0" < "$work/rules.lyr" > "$work/rules.b0"
lyren/bootstrap/b0/native/linux0.static < "$work/rules.b0" > "$work/rules"
chmod 700 "$work/rules"
cp lyren/.x/book/language-design.html "$work/"
xargs cat < lyren/.x/spec/rules.files | "$work/rules" > "$work/rules.html"
```

[rules.files](../.x/spec/rules.files) lists one file per rule group. The generator reads
and validates all arrays before emitting HTML: `R001`–`R269` in order, nonempty UTF-8
without C0 controls in group/title/law, sharing the JSON reader's `262,144`-byte input and
`20,000`-record limits (bootstrap traps report failure without field locations).
`probes verify` in [resources.yml](../../.github/workflows/resources.yml) checks
deterministic output, compares ordered links and double-quoted book anchors with the index
(not arbitrary HTML), and verifies a duplicate last ID fails without partial output.

### Rule items in Full

Run `lyr check lyren/book/next/rule_item.lyr` from the repository root.
The [Full source module](next/rule_item.lyr) exports the record `rule` and
the renderer `item`. It interpolates the fixed index fields without escaping
HTML. The standalone S0 writer still produces the bootstrap page. The S0
module writer cannot export the Full string interface.

[Suite 23](../../tests/compiler/book/items.lyr) adds a `log` import and a
`main` to the source for each batch of 135 and 134 rules. It parses each
unit, checks for missing core imports with the groups filter, checks the
types and runs the reference evaluator. Each record copies and each call
logs one item. The observer must reproduce every item of `rules.html`
byte for byte.

## The draft is a record

[language-design.html](../.x/book/language-design.html) is draft 0.15 as it was written,
without its scripts. Its text does not change any more, and its chapters do not move into
other sources: what Lyren means today stands in the [chapters of the
specification](../.x/spec/README.md), and the draft is where their rules came from. So its
949 listings keep the syntax of their time, and no test reads them as programs. Pages 200
to 208 and the rule index also come from Lyren sources, which the generators compare with
the draft byte for byte.

[data.txt](../.x/book/data.txt) has the two tables that the scripts held: the eight Mini
examples, and the 688 entries of the import picker.

Readers get the [static edition](#read-the-whole-book-without-scripts-statichtml) at
<https://lyren.cc/book/>. [The site](../../site/tools/build.lyr) writes it from the draft
in each build.

## Japanese rule reader (`reader.html`)

Standalone script-free edition of the 269 rule examples on pages 322–394, matching `#lr322`
and `#R001` anchors; `設計草案で読む` opens chapter 19 (page 321) in adjacent
`language-design.html` (shared with `search.html`).

Build the [document library and source filter](../std/doc/) first (`DOC4` = its 4 library
files). Join `DOC4` + `reader/{input,parse,render,static}.lyr` in order, apply the
document source filter, compile with C0, link natively, and pass
`lyren/.x/book/language-design.html` on stdin to produce `reader.html`.

The importer scans to `<section id="lr322">`, retains up to `131,072` bytes through the
73rd closing section, and validates page numbers, headings, rule IDs, fields, closing
tags, UTF-8 text with `&lt;`/`&gt;`/`&amp;`, and balanced keyword emphasis in code before
rendering. The compiler suite compares pages against the draft (allowing only tag line
breaks and omitting empty article classes) and tests determinism and late malformed input.
Introductory material and interactive labs stay in the full book.

## Browser module checks

Use the trusted [Coda WebAssembly compiler](../../coda/graph/README.md#compile-a-module)
(or legacy [wasm1 backend](../compiler/backends/wasm/)) for every interactive page. The
[packager](wasm.lyr) validates up to `262,144` bytes before emitting HTML: standard Core
Wasm section order, minimal LEB128 framing, only optional `env.read : () -> i32` and
`env.write : (i32) -> ()` imports, optional fixed-size memory (`min = max`), optional
constant-initialized `i32`/`i64` globals, a single nullary `main` or `run` entry export
(with optional `memory` and `__coda_trap_code` exports), and a complete code vector
matching defined function count with no trailing bytes. WASI commands, truncated modules,
disallowed imports/exports, or other layouts fail the build.

Checks cover interface and framing only; the engine validates instructions, and the binary
interface does not distinguish search vs. queue protocols — supply the right handler.

## Optional offline rule search (`search.html`)

Build the [search handler](../std/web/search_target.md) as Wasm. The
[search panel](controls/search.lyr) includes the offline notice, the hidden
search field and the initial result count. Check it with
`lyr check lyren/book/controls/search.lyr`. After boot, join these files in order
with `bash .x/join.sh` starting with `controls/search.lyr`, then `DOC4`,
`reader/{input,parse,render}.lyr`, `wasm.lyr`, `connection.lyr` and
`reader/search.lyr`. Run the document source filter, compile with C0 and link natively.

Feed stdin with three parts: decimal Wasm byte length (`1`–`6` digits, no padding, LF; max
`262,144` bytes), exact module bytes, and complete draft HTML -> save stdout as
`search.html` only on success (local, no network/storage).

Behavior: Tab to search and type `衛生` -> 3 results (`R039`, `R245`, `R263`); Enter focuses
first result, second Enter jumps to rule (IME-commit Enter stays in field). `所有` lists 12
rules (3 in title, others in statement/premise/example; also matches code/outcomes); clear
field to hide links. If Wasm fails to start or traps, search reports off while the index
and text stay usable. Native tests check event bytes, chapter, and links; a
[browser](../../tests/compiler/browser/) tests `衛生` and reads the accessibility tree
(screen-reader count announcements still need manual testing).

## Offline lab downloads (`labs.html`)

Script-free preview (`ソースを読む`) and download (`実装を保存`) for all 8 labs, preserving
Japanese section comments and draft code (including type hints; some features exceed the
bootstrap compiler). Anchors use lab stems (`labs.html#fft`), headings use draft titles
(e.g. `実習 G　高速フーリエ変換と証明`), and `設計草案で読む` opens each lab's first page.

Join `DOC4`, [`buffer.lyr`](../std/doc/buffer.lyr), `reader/input.lyr`, `wasm.lyr`,
`labs/{text,table,parse,render}.lyr` in order; apply document filter, compile, link, and
feed draft HTML on stdin -> `labs.html`.

The importer expects `76` consecutive sections starting at `partA1` (up to `327,680` bytes
after first ID, `65,536` bytes decoded source). [labs/table.lyr](labs/table.lyr) pins each
lab's stem, first anchor, section count, and implementation block count; the importer
verifies anchors, chapter letters, visible numbers, `実習` headers, save buttons, and block
counts before printing. Only headings and implementation blocks enter downloads (skips
prose/samples/playgrounds; expects draft highlight tags and `&lt;`/`&gt;`/`&amp;`).

## Interactive labs (`queue.html`, `parser.html`, `request.html`)

[The editor settings](controls/area.lyr) give each page its letter, rows, input
limit and field width. Check them with `lyr check lyren/book/controls/area.lyr`.
For the queue, expand [status.lyr](../.x/examples/queue/status.lyr) together with
`queue/control.lyr` using the [template expander](../compiler/macros/). This keeps
the initial status and the handler in agreement.

Use `bash .x/join.sh` after boot. Start with `lyren/book/controls/area.lyr`, then
the expanded queue status for the queue only, then `DOC4`. Append the view from
the table followed by `wasm.lyr`, `connection.lyr`, `lab/{connect,render}.lyr`
and the entry. Apply the document filter, compile with C0 and link natively.
Give the program only the trusted Wasm module (up to `262,144` bytes) on stdin.
Keep output beside the draft for `設計草案へ`.

| Page | Wasm handler | View | Entry |
| --- | --- | --- | --- |
| `queue.html` | [queue event handler](../.x/examples/queue/#run-a-single-ui-event) | `lyren/std/doc/buffer.lyr`, `lyren/.x/examples/queue/{model,input,trace}.lyr` | `queue/render.lyr` |
| `parser.html` | [Lab A handler](../.x/examples/json/) | `lyren/.x/examples/json/{scalars,collections}.lyr`, `lyren/std/doc/buffer.lyr`, `lyren/.x/examples/json/{diagnostic,quoted,display,reply}.lyr` | `parser/render.lyr` |
| `request.html` | [Lab H handler](../.x/examples/request/) | `lyren/.x/examples/json/{scalars,collections}.lyr`, `lyren/std/doc/buffer.lyr`, `lyren/.x/examples/json/diagnostic.lyr`, `lyren/.x/examples/request/{route,reply}.lyr` | `request/render.lyr` |

- **`queue.html`**: Prints complete initial trace (2 idle rounds, finish on round 22);
  controls stay disabled until the first Wasm call succeeds. Change line 1 to `a`, line 2
  to `3`, click `実行` -> `A` and 1 idle round; `51` shows Japanese input error; `例に戻す`
  restores lines and initial trace. Textarea limit: `1024` UTF-16 code units (handler
  enforces smaller exercise limits). Each click sends action + both strings to a fresh
  instance; reply is fully decoded before updating value/class/output; traps disable
  controls while keeping last result. Tested by keyboard in
  [browser](../../tests/compiler/browser/) (scrolling/announcements need manual check).
- **`parser.html`**: Static tree and actions share one Lyren renderer. Change `8080` to
  `1.20` and click `実行` -> `"number": "1.20"`; `例に戻す` restores original. Accepts up
  to `65,536` UTF-8 bytes, displays up to `131,072` bytes (including indentation); large
  inputs can pause several seconds.
- **`request.html`**: Simulates HTTP offline (no network). Uses 4-byte field lengths so
  bodies > `65,536` bytes reach the exercise. Static result is `200 3`; changing last line
  to `[1,[2,3]]` + `実行` -> `200 2`; `["あ",]` -> JSON error at byte 7; `例に戻す`
  restores request and result. Native tests check handler boundary and fallback HTML;
  [browser](../../tests/compiler/browser/) tests keyboard flow (screen readers need manual
  check).

## Standard library directory (`directory.html` and `picker.html`)

Script-free companion to the chapter 14 picker (draft design including experimental/unsafe
entries, not installed packages). Join `lyren/lsp/{common,json}.lyr`, `data.lyr`,
`lyren/.x/examples/imports/paths.lyr`, `directory/{input,render,standalone}.lyr`; apply
document filter, compile, link, feed `data.txt` -> `directory.html`. Open offline, browse
`std.io` or Find `read_exact`, follow `§14.32` to the draft; full dotted names are
anchors; trait names link to external Rust docs.

The importer reads the first LF-terminated `const items=` line (JSON <= `262,144` bytes)
and validates `688` ordered 6-field rows (path grammar, flag types, reference labels,
pinned doc URL prefix, section range `1`–`44`) before writing HTML.

### Expand, group, and update imports

- **Individual definitions**: Join directory sources through `directory/input.lyr`, plus
  `lyren/std/doc/buffer.lyr`, `lyren/.x/examples/imports/names.lyr`,
  `directory/{selection,definitions}.lyr`. Stdin (LF): root (`std` or `env`), one key per
  line (up to `688` distinct keys <= `63` ASCII bytes), blank line, `data.txt`. Example:
  `std` + `std.iter.map` + `std.option.map` -> `let map := std.iter.map` and
  `let option_map := std.option.map` (reversing assigns `map` to option and `iter_map` to
  iter; `env` root prefixes `env.std.`). Validates all choices before output; rejects
  duplicates, unknown names, or incomplete requests.
- **Grouped statement**: Replace `definitions.lyr` with
  `lyren/.x/examples/imports/{tree,layout}.lyr` and `directory/grouped.lyr`. Same input ->
  `let std.(iter.map, option.(option_map := map))`. First choice per group fixes order;
  single paths use dots; aliases stay inside their parent group. Follows the 68-column
  wrap rule (including extra wrap when leading `let ` overflows; never breaks a name).
  Tree and output each use a `65,536`-byte buffer; a `58,232`-byte index tracks children
  (hash collisions compare parent and exact segment; sibling links set display order; a
  member cannot also be a namespace). Discards unfinished output on failure.
- **Incremental state model**: Join `lyren/std/doc/buffer.lyr` and
  `lyren/.x/examples/imports/{paths,names,tree,layout,state,view}.lyr`. `update_imports`
  takes previous comma-separated keys (start empty), root, and one edit (`select_key`,
  `remove_key`, or `keep_choices`). Re-selecting preserves order; removing and reselecting
  appends to end. Validates syntax, uniqueness, and 688-entry bound (page generator checks
  directory membership); display text only, never executes; discards on failure.

### Picker Wasm handlers and build

Link both handlers with [web-link](../build/web/) `--wasm`:
- **Checkbox handler**: (1) `lyren/bootstrap/text/utf8.lyr` + picker model above; (2)
  `tests/compiler/web/idl/picker.webidl`; (3) `lyren/std/web/{text,frame,picker_target}.lyr`
  + `lyren/.x/examples/imports/event.lyr`; (4) reviewed surface from
  [the selector](../std/web/idl.md) + `picker_bindings.lyr`. Wire format: saved order,
  root checkbox, changed key, key checkbox (strings prefixed by 16-bit LE byte count;
  checkboxes 1 byte `0`/`1`; root change sends empty key + same state twice; checked =
  `env.std`; replace whole selection by sending new keys as saved order with root frame,
  empty clears). Reply splits on NUL into new order (stored in input value), grouped
  statement, individual definitions, and decimal count. Malformed frames trap before output.
- **Filter handler**: Reuse [rule search](../std/web/search_target.md) surface
  (`search.webidl`, `search_bindings.lyr`) with step 1 prefix and client
  `lyren/std/web/{text,frame,filter_target,count}.lyr` +
  `lyren/.x/examples/imports/filter.lyr`. Event sends query (<= `256` bytes), entry count
  (<= `688`), and DOM-order entry texts (<= `255` bytes each; 16-bit LE lengths, `65535` =
  null; max `177,076` bytes). Replies with one hide flag per entry (`1` hides) and decimal
  shown count; empty query shows all; ASCII case-insensitive; invalid frames trap before
  output.
- **Build `picker.html`**: Expand `directory/control.lyr` alone via
  [template filter](../compiler/macros/); join with directory sources through
  `directory/render.lyr`, plus `wasm.lyr`, `connection.lyr`, `directory/picker.lyr`;
  filter UTF-8 and compile natively. Stdin: checkbox Wasm length + LF + bytes, filter Wasm
  length + LF + bytes, `data.txt`. Validates both module envelopes, all 688
  entries, key widths, and example keys before emitting HTML. Controls start disabled
  until initial Wasm call succeeds (handlers start independently; later checkbox errors
  keep last statements; filter error shows all and hides filter box).
- **UI checks**: Select `std.iter.map` then `std.option.map`, check `取り込み文を表示`,
  toggle `env.std` (order preserved; 1 synchronous Wasm call per edit, large selections
  may pause seconds). Preset buttons: `パイプの例` (`let std.iter.(range, filter, take, map, collect)`),
  `入れ子の例` (7 entries across 3 modules), `選択解除` (clears; preserves `env.std` and
  filter). Filter `名前・トレイトで絞り込む`: `read_exact` keeps 4 entries, `io::Read`
  keeps 15, empty groups collapse, Enter focuses first visible checkbox (outside form).
  Copy statements by selection (draft also has clipboard button and experimental toggle).

## Mini examples (`mini.html`) and table of contents (`contents.html`)

- **`mini.html`**: All 8 C.2 examples on one page in selector order (anchors like
  `mini.html#closure`, links to adjacent C.2). Join `lyren/lsp/{common,json}.lyr`,
  `data.lyr`, `lyren/bootstrap/text/utf8.lyr`, `catalog.lyr`, `mini.lyr`; apply document filter,
  compile, link, feed `data.txt` -> `mini.html`. Reads first LF-terminated `const samples=`
  line (same JSON limits as rule index), validating 8 known keys and nonempty UTF-8 (tabs
  and LF allowed in code, still rejected in rule titles/laws).
- **`contents.html`**: Headings/section numbers across all `394` pages (including cover
  and unnumbered headings) linking to adjacent `language-design.html`. Join `DOC4`,
  `reader/input.lyr`, `lyren/std/doc/buffer.lyr`, `pages/{input,links,render}.lyr`; apply
  document filter, compile, link, feed draft -> `contents.html`. Buffers 1 section
  (<= `8,192` bytes) at a time, reading the first heading per page and checking ID
  uniqueness, page footers starting at `2`, and post-final-section boundary before output.

## Read the whole book without scripts (`static.html`)

Script-free full book (`全ページの見出し`, `規則索引`, Find over prose/code/examples,
inline SVG diagrams, intact TOC/section links, disabled controls; external links
need network). Join TOC sources
through `pages/links.lyr`, then `pages/{markup,section}.lyr`,
`lyren/.x/book/chapters/{references,topics}.lyr`,
`pages/{bibliography,topics}.lyr`, `labs/table.lyr`, `pages/static.lyr`, and either
`pages/standalone.lyr` (reader + draft only) or `pages/companions.lyr` (when all 7
companions below sit in the same directory). Apply document filter, compile, link, feed
trusted draft HTML -> write to temp file and keep as `static.html` only on success (late
failures can leave earlier pages in stdout).

| Reader link | Companion file | Destination |
| --- | --- | --- |
| `規則名を検索` | `search.html` | Search field for 269 rules |
| `定義を選ぶ` in 14.1 | `picker.html` | Import picker for 688 entries |
| `実習を開く` in A.1 | `parser.html` | JSON parser |
| `実習を開く` in F.1 | `queue.html` | Queue trace |
| `実習を開く` in H.1 | `request.html` | Offline HTTP simulation |
| `実装を保存` in A.1–H.1 | `labs.html` | Source download (fragment = lab table stem) |
| `例を読む` in C.2 | `mini.html` | The eight Mini examples |

Relative companion links are not checked on disk; keep filenames intact. The importer
supplies its own header, stops at the script boundary, validates tags/attributes against
the draft vocabulary (fragment and HTTPS links, up to `64` control/hint edits per page),
and assumes original nesting/quoted attributes (not a general HTML sanitizer).

Verification and generated chapters:
- Native tests rebuild the TOC from generated pages (byte-for-byte identical to original)
  and check all local destinations.
- Pages `202`–`208`: `70` numbered Lyren citations (plain-text label, host, path without
  leading slash; renders HTTPS URL below label; distinct anchors for duplicate works;
  byte-for-byte compared to draft without network check).
- Pages `200`–`201`: `70` design topics naming an earlier section ID and plain-text label;
  page numbers computed from section position (rejects unknown IDs, case mismatches,
  non-plain labels, or byte mismatches with draft).
- Chapter 19: compares all `269` rule destinations against `lyren/.x/spec/rules.files` in
  order and checks Japanese chapter byte-for-byte (allowing only inserted LF between pages).

### Check local destinations

Join TOC sources through `pages/links.lyr`, plus `pages/{anchors,references}.lyr`; apply
document filter, compile, link, and pass `static.html` on stdin. Silent on success;
duplicate IDs or missing targets print the name to stdout and exit `1`. Handles forward
references, fragment links, form labels, single diagram caption IDs, and SVG marker ends
(ignores external files; assumes static renderer's double-quoted markup). Bounds: `2,048`
distinct names (`1`–`32` ASCII letters/digits/hyphens), `1,024` bytes per tag (overflow
traps). Covers references only — still verify section text and diagrams on importer edits.
