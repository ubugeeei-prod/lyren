# Offline rule index

Build a companion page for chapter 19 of the Japanese draft. Open
`rules.html` locally and use the browser's Find command on a rule ID,
group, title or law. Every result links to the example and outcome in
the original HTML. Keep both files together. The PDF is independent.

From the repository root with the [native C0 compiler](../bootstrap/c0/core/)
and the Linux x86-64 seed, use a fresh output directory.

```
bash .x/join.sh lyren/lsp/common.lyr lyren/lsp/json.lyr lyren/std/text/utf8.lyr \
  lyren/book/catalog.lyr lyren/book/rules.lyr > "$work/rules.lyr"
"$work/c0" < "$work/rules.lyr" > "$work/rules.b0"
lyren/bootstrap/b0/mlir/linux0.static < "$work/rules.b0" > "$work/rules"
chmod 700 "$work/rules"
cp lyren/.x/book/language-design.html "$work/"
"$work/rules" < lyren/.x/spec/index.json > "$work/rules.html"
```

The generator checks the complete array before writing the first tag.
It expects R001 through R269 in order and nonempty UTF-8 strings without
C0 controls in each group, title and law. It shares the JSON reader's
262,144-byte input and 20,000-record limits. Discard output on any
nonzero exit. The bootstrap trap reports failure without a field location.

`probes verify` in the
[resources workflow](../../.github/workflows/resources.yml) checks
deterministic output, compares the ordered links and book anchors with the
index, and checks that a duplicate last ID fails without producing a partial
page. The anchor check depends
on the draft's double-quoted ID spelling. It does not parse arbitrary HTML.

### Rule items in the next dialect

[next/rule_item.lyr](next/rule_item.lyr) writes the same list item in the
next dialect: a rule record and a multiline literal whose holes read its
fields. A unit is that file and a `main` that logs `item` of a rule. Run
it through the parse filter and the checker of
[lyren/elaborate](../elaborate/), then request `L` of the run filter and
the observer of [lyren/interpret](../interpret/).
[tests/compiler/book/items.lyr](../../tests/compiler/book/items.lyr), part
of suite 23, builds those four tools, logs the item of every rule of the
index and requires the observer's line to spell exactly the 269 items of
`rules.html`. It splits the rules into two mains of 135 and 134, since a
run keeps at most 4,096 values, which a main of all 269 items passes,
and records at most 512 events, two per rule. Nothing escapes HTML here:
no field of the index needs a character reference, and the next dialect
has no text operation yet. The generator reads no record yet, so no native
rule item runs.

## Migrating the draft

Keep the offline book intact while migrating one chapter at a time. Inventory
each page's anchors, links, Japanese text, code, diagrams and downloadable
examples before moving it. Compare each rendered chapter against that
inventory, then check links across chapters and the PDF page references.
Replace interactive examples only after testing the corresponding Lyren
programs on their original inputs, reset states and errors. The index alone
does not replace the current book's interactive features.

## Japanese rule reader

Generate a standalone, script-free edition of the 269 rule examples on
pages 322–394. Open `reader.html` offline. The index links to each page.
Use Find for Japanese text, code, outcomes or IDs such as R217. The page
numbers and the `#lr322` and `#R001` forms of the anchors match the draft.
設計草案で読む below the title opens chapter 19 at page 321 in
`language-design.html`. Keep the draft beside the page to follow it.
The search page below shares this heading.

Build the [document library and source filter](../std/doc/) first.
Use the four library files from those instructions and replace the
example entry with these files in order.

1. `reader/input.lyr`
2. `reader/parse.lyr`
3. `reader/render.lyr`
4. `reader/static.lyr`

Apply the filter, compile and link as above. Run the resulting program
with `lyren/.x/book/language-design.html` on stdin and capture stdout as
`reader.html`. Discard output on failure.

The importer recognizes the current draft layout. It scans to the first
`<section id="lr322">`, retains up to 131,072 bytes through the 73rd
closing section and ignores the rest. Page numbers, headings, rule IDs,
fields and closing tags must follow the draft grammar. Each text field
accepts UTF-8 with three entities (`&lt;`, `&gt;`, `&amp;`). Code may also
contain balanced keyword emphasis. Validation finishes before rendering.

The compiler suite compares those pages with the source, allowing only
line breaks between tags and omission of empty article classes. It also
checks deterministic output and late malformed input. The introductory
material and interactive labs remain in the full book.

## Browser module checks

Use the trusted [wasm1 backend](../compiler/backends/wasm/) for every
interactive page. The [packager](wasm.lyr) checks up to 262,144 bytes
before writing any HTML. It expects the backend's section order, type
signatures, `env.read` and `env.write` imports, fixed 17-page memory,
globals and sole `run` export. It checks the dispatch table against the
function count and requires a complete code vector with no trailing data.
A WASI command, truncated module or different layout fails the build.

These checks cover the interface and framing. The engine still validates
instructions. Use the right handler for the page. The binary interface
alone cannot distinguish the search protocol from the queue protocol.

## Optional offline rule search

Build the [search handler](../std/web/search_target.md) as Wasm.
Run the [template expander](../compiler/macros/) on `reader/control.lyr`
alone. This keeps the control library within the 32,768-byte expansion
limit even when the full reader grows.

Build another native reader. Join the following sources in order with
`bash .x/join.sh`.

1. The expanded control library
2. The four document library files and the first three reader files above
3. `wasm.lyr`, `connection.lyr` and `reader/search.lyr`

Run the document source filter before compiling the whole unit with C0.
The template inserts a numeric input limit. The renderer generates
the Japanese label, status area and 269 ordinary links from the same
records as the static pages.

Supply three consecutive inputs on stdin. Start with the Wasm byte
length in decimal (one to six digits, no padding spaces, then LF).
Append the exact module bytes and then the complete draft HTML. Save
stdout as `search.html` only on success. The maximum module size is
262,144 bytes. Keep the file local. It needs no network or storage.

Tab to the search field and type `衛生`. Expect three results, R039,
R245 and R263. Press Enter to move focus to the first result, then
Enter again to reach its rule. Enter that commits Japanese input
conversion stays in the field. Type `所有` instead to list 12 rules.
Three have it in the title. The others mention it in the statement,
premise or example. The field also matches code and outcomes. Clear
the field to hide all the result links.
If Wasm cannot start or stops later, the page says that the search is
off. The section index and full text stay available. The native tests
exercise the event bytes, the whole chapter and link destinations. A
[browser](../../tests/compiler/browser/) takes these steps with 衛生 and
reads the accessibility tree. Nobody has heard yet how a screen reader
announces the count.

## Offline lab downloads

The script-free companion offers a preview and a download for each
of the eight labs. It preserves the Japanese section comments and the
draft code, including type hints. These are language design examples.
Some use features outside the bootstrap compiler.

With `bash .x/join.sh` join the four document library files and
[`buffer.lyr`](../std/doc/buffer.lyr). Append `reader/input.lyr`,
`wasm.lyr`, `labs/text.lyr`, `labs/table.lyr`, `labs/parse.lyr` and
`labs/render.lyr` in order. Use the same source filter and native build
as the static reader. Pass the full draft HTML on stdin. Save stdout
as `labs.html` only on success. Open the result offline, pick a lab
from the list and expand ソースを読む to inspect a file before
selecting 実装を保存.

Each lab is a section headed by its title from the draft, such as
実習 G　高速フーリエ変換と証明. The download stem is its anchor, as in
`labs.html#fft`. 設計草案で読む opens the lab's first page in the
adjacent draft.

The importer expects the 76 consecutive sections starting at
`partA1`. It retains up to 327,680 bytes after the first ID and up to
65,536 bytes of decoded source. [The lab table](labs/table.lyr) gives
each lab's stem, first anchor, section count and implementation block
count. The importer checks those anchors, the chapter letters, visible
numbers, the 実習 title in each first running header, save buttons and
block counts before printing. A title is plain text. Only headings and
implementation text enter the files. It skips prose, samples and
playgrounds and expects the current highlighting tags and three
entities. Keep the full interactive draft and PDF alongside it.

## Interactive queue lab

Build the [event handler](../.x/examples/queue/#run-a-single-ui-event)
as Wasm. The native packager uses the same queue model to print a
complete initial trace. It leaves the controls disabled until the first
Wasm invocation succeeds.

Combine `lab/area.lyr`, [status.lyr](../.x/examples/queue/status.lyr)
and `queue/control.lyr` in order. Expand the three files as a single
library. Join these sources in order with `bash .x/join.sh`.

1. The expanded queue controls
2. The four document library files and `lyren/std/doc/buffer.lyr`
3. `model.lyr`, `input.lyr` and `trace.lyr` from `lyren/.x/examples/queue/`
4. `wasm.lyr`, `connection.lyr`, `lab/connect.lyr` and `lab/render.lyr`
5. `queue/render.lyr`

Apply the document filter, then compile the whole unit with C0
and link natively. Send the trusted event module alone on stdin (up to
262,144 bytes). Save stdout as `queue.html` only on success. Put it next
to the original draft to follow the 設計草案へ link.

Open the page offline. Look for two idle rounds and a finish on round 22.
Change the first line to `a` and the second to `3`. Choose 実行 and expect
`A` and one idle round. Replace `3` with `51` to see the Japanese input
error. Choose 例に戻す to restore both lines and the initial trace.
Without scripting the example stays readable. A
[browser](../../tests/compiler/browser/) takes these steps with the
keyboard. Scrolling and announcements still need a person to check them.

The textarea has a limit of 1024 UTF-16 code units. The handler checks
the smaller exercise limits in Lyren. Each click sends the action and
both textarea strings to a fresh instance. The generated connection
decodes the whole reply before applying the value, class and output text.
On a trap the controls are disabled and the last result stays visible.

## Offline parser lab

Build the [Lab A handler](../.x/examples/json/) as Wasm. Expand
`lab/area.lyr` followed by `parser/control.lyr` as a single library.
Join these sources in order with `bash .x/join.sh`.

1. The expanded parser controls
2. The four document library files
3. `scalars.lyr` and `collections.lyr` from `lyren/.x/examples/json/`
4. `lyren/std/doc/buffer.lyr`
5. `diagnostic.lyr`, `quoted.lyr`, `display.lyr` and `reply.lyr` from
   `lyren/.x/examples/json/`
6. `wasm.lyr`, `connection.lyr`, `lab/connect.lyr` and `lab/render.lyr`
7. `parser/render.lyr`

Apply the document filter, compile with C0 and link natively. Feed the
Lab A module on stdin. Save stdout as `parser.html` next to the original
draft only on success.

The static tree and both actions use the same Lyren renderer. Change
`8080` to `1.20` and choose 実行. Look for `"number": "1.20"`. Choose
例に戻す to restore the original spelling. The companion accepts up to
65,536 bytes of UTF-8 and displays up to 131,072 bytes. Indentation
counts toward the display limit. Large inputs can keep the page busy
for several seconds.

## Offline request lab

Build the [Lab H handler](../.x/examples/request/) as Wasm.
The page simulates a request in the browser. It opens no connection.
Expand `lab/area.lyr` followed by `request/control.lyr` as a single library.
Join these sources in order with `bash .x/join.sh`.

1. The expanded request controls
2. The four document library files
3. `scalars.lyr` and `collections.lyr` from `lyren/.x/examples/json/`
4. `lyren/std/doc/buffer.lyr` and `lyren/.x/examples/json/diagnostic.lyr`,
   then `route.lyr` and `reply.lyr` from `lyren/.x/examples/request/`
5. `wasm.lyr`, `connection.lyr`, `lab/connect.lyr` and `lab/render.lyr`
6. `request/render.lyr`

Apply the document filter, compile with C0 and link natively. Feed
the Lab H module on stdin. Save stdout as `request.html` next to the
original draft only on success. This page uses four-byte field lengths
so a body over the 65,536-byte limit can reach the exercise.

The static result is `200 3`. Change the last line to `[1,[2,3]]` and
choose 実行 to see `200 2`. Try `["あ",]` and look for a JSON error
at byte 7. Choose 例に戻す to restore both the request and its result.
The native tests check these actions at the handler boundary and
inspect the fallback HTML. A [browser](../../tests/compiler/browser/)
takes them with the keyboard. Screen readers still need a person.

## Standard library directory

Generate a script-free companion to the picker in chapter 14. The list
describes the draft design. It includes experimental entries and
unsafe operations. It does not describe installed packages.

With `bash .x/join.sh` join `lyren/lsp/common.lyr`, `lyren/lsp/json.lyr`, `data.lyr`,
`lyren/.x/examples/imports/paths.lyr`, `directory/input.lyr`,
`directory/render.lyr` and `directory/standalone.lyr`. Apply the document source filter,
compile and link natively. Pass `lyren/.x/book/language-design.html` on stdin
and save stdout as `directory.html` only on success.

Open the page offline, choose `std.io` or use Find for `read_exact`.
Follow §14.32 to the example in the adjacent draft. Each group and
entry also has its full dotted name as an anchor. Trait names link
to external Rust documentation and need a connection only if followed.
Use the link to the original picker for interactive selection and imports.

The importer reads the first LF-terminated line starting with
`const items=` and decodes only the JSON after the prefix. It requires
688 ordered rows of six fields each. Validation covers the path grammar,
flag types, reference labels, the draft's pinned documentation URL prefix
and section range 1–44. Validation finishes before the first tag.
The JSON value may occupy up to 262,144 bytes.

### Expand selected imports

Build the directory sources through `directory/input.lyr`. Append
`lyren/std/doc/buffer.lyr`, `lyren/.x/examples/imports/names.lyr`,
`directory/selection.lyr` and `directory/definitions.lyr` in that order.
Compile and link natively.

On stdin, supply a root (`std` or `env`), one full directory key per
line, an empty line and the original draft. Use LF throughout. For
example, put these three lines and a blank line before the HTML.

~~~text
std
std.iter.map
std.option.map
~~~

The result contains one definition per line, in selection order.

~~~text
let map := std.iter.map
let option_map := std.option.map
~~~

Reversing the choices gives `map` to the option operation. The iterator
then gets `iter_map`. With the `env` root, keep the same input keys.
The output paths start with `env.std.`. These are draft examples for
the picker. They do not resolve or install packages.

The tool checks the complete directory and all choices before output.
It accepts up to 688 distinct keys, each at most 63 ASCII bytes.
A duplicate, unknown name or incomplete request fails the build.
Keep stdout only on success.

### Group selected imports

Use the same sources through `directory/selection.lyr`. Append
`lyren/.x/examples/imports/tree.lyr`, `lyren/.x/examples/imports/layout.lyr`
and `directory/grouped.lyr`. Compile and supply the same input as above.
The two map operations now share one statement.

~~~text
let std.(iter.map, option.(option_map := map))
~~~

The first choice in each group fixes its position. Selecting another
iterator operation later adds it to the existing iterator group.
Single paths use dots. An alias stays inside its parent group so that
the assignment refers to the correct member.

The layout follows the picker’s 68-column wrapping rule, including the
extra wrap when only the leading `let ` pushes a group over the limit.
It never breaks a name. The tree and output each have a 65,536-byte
buffer. A separate 58,232-byte index tracks child names and the last
child of each namespace. Hash collisions compare the parent and the
exact segment. Only the sibling links decide display order. A member
cannot also be a namespace. On failure the renderer discards the
unfinished statement.

### Update the picker

Start with `lyren/std/doc/buffer.lyr`. Append these files in order from
`lyren/.x/examples/imports/`.

1. `paths.lyr` and `names.lyr` define the key grammar and name allocation.
2. `tree.lyr` and `layout.lyr` render the nested statement.
3. `state.lyr` and `view.lyr` apply an edit and return both forms.

`update_imports` takes the previous comma-separated keys, the desired
root and a single edit. Start with an empty string. Use `select_key`
or `remove_key` for a checkbox, and `keep_choices` to change just the
root. Save the returned order for the next event. Repeated checks
preserve the order. Removing and reselecting moves a key to the end.

Only the page generator checks membership in the original directory.
The model checks key syntax, uniqueness and the 688-entry bound.
It treats the generated statements as display text and never executes
them. Discard the whole update on failure.

### Link the checkbox handler

Use [web-link](../build/web/) with `--wasm` and these inputs in order.

1. Prepend `lyren/std/text/utf8.lyr` to the picker model above.
2. Use `tests/compiler/web/idl/picker.webidl` for the declarations.
3. Join `lyren/std/web/{text,frame,picker_target}.lyr` and
   `lyren/.x/examples/imports/event.lyr` for the client.
4. Generate the reviewed surface from the same declarations with
   [the selector](../std/web/idl.md) and `picker_bindings.lyr`.

Send the saved order, the root checkbox state, the changed key and
its checkbox state. Each string starts with its byte count as a
little-endian 16-bit integer. Each checkbox contributes one byte,
0 or 1. Changing the root sends an empty key and the same state twice.
Checking it selects `env.std`.

On success, split the reply at NUL bytes into the new order, grouped
statement, individual definitions and decimal count. The key grammar
excludes NUL. Keep the order in an input value and assign the other
three fields as text. A malformed frame traps before any output.

To replace the whole selection, send the new keys as the saved order
with the root frame. An empty order clears it. The reply is the same.

### Link the filter handler

The filter narrows the list to entries whose text contains the query.
It reuses the reviewed search surface, so link it like the
[rule search](../std/web/search_target.md) with `search.webidl`
and `search_bindings.lyr`. Use the same first step as the prefix.
For the client, join `lyren/std/web/{text,frame,filter_target,count}.lyr`
and `lyren/.x/examples/imports/filter.lyr`.

Each event sends the query, the entry count and the text of every
entry in DOM order. Counts and lengths are two-byte little-endian
integers. Length 65535 denotes null text. The handler accepts a
256-byte query and up to 688 entries of at most 255 bytes, so an event
never exceeds 177,076 bytes. It replies with one flag per entry
(1 hides it) and the decimal number shown. An empty query shows every
entry. ASCII letters match either case. A malformed or excess frame
traps before any flag.

### Build the offline picker

Expand `directory/control.lyr` alone with the [template filter](../compiler/macros/).
The two output regions use fixed labels and keyboard tab stops. Join
the expanded library with the directory sources up to and including
`directory/render.lyr`. Append `wasm.lyr`, `connection.lyr` and
`directory/picker.lyr`. Filter the UTF-8 source and compile it natively.

Pass the following bytes on stdin in order.

1. The decimal byte count of the checkbox handler module and one LF
2. The exact module bytes
3. The same two parts for the filter handler module
4. The unmodified HTML draft

Keep stdout as `picker.html` beside the draft on success. The builder
checks both module envelopes, all 688 entries, the key width and the
keys of both example selections before writing HTML. The controls start
disabled. A successful initial Wasm call enables them. If a later call
fails, the list stays readable and the last successful statements stay
on the page. Reload to start over.

Select `std.iter.map` and then `std.option.map`. Follow 取り込み文を表示
to see the grouped and individual forms. Check `env.std` to update
both without changing selection order. The page runs one synchronous
Wasm instance per change. Large selections can pause the page for
several seconds.

The buttons below `env.std` replace the selection in one call.
パイプの例 selects five iterator operations and groups them as
`let std.iter.(range, filter, take, map, collect)`. 入れ子の例 selects
seven entries from three modules, and 選択解除 clears the selection.
Each checkbox then follows the order returned by Wasm. The `env.std`
setting and the filter query stay as they are.

Type `read_exact` in 名前・トレイトで絞り込む to keep four entries, or
`io::Read` to keep the 15 whose trait label contains it. Groups with no
remaining entry collapse. Press Enter in the field to move focus to
the first visible checkbox, skipping the group links in between.
The field sits outside the form, so Enter never submits it, and it
appears only after the filter's first successful run. If a filter call fails, every entry is shown again and
the field is withdrawn. The two handlers start independently.
Select the statement text to copy it. The original draft also has a
clipboard button and a switch that shows or hides experimental entries.

## Mini examples

Read all eight C.2 examples on one page without running the editor.
The Japanese labels follow the selector order. Each key is an anchor,
such as `mini.html#closure`. Follow the link to C.2 to change
the input, infer types and evaluate in the adjacent original draft.

With `bash .x/join.sh` join `lyren/lsp/common.lyr`, `lyren/lsp/json.lyr`, `data.lyr`,
`lyren/std/text/utf8.lyr`, `catalog.lyr` and `mini.lyr`. Apply the document source
filter, compile and link natively. Feed the draft on stdin and save
stdout as `mini.html` only on success.

The importer takes the first LF-terminated line starting with
`const samples=`. It checks for exactly eight known keys and nonempty
UTF-8 strings before writing the page. Tabs and line feeds are allowed
in code. Rule titles and laws still reject both. The shared JSON reader
has the same limits as for the rule index.

## Table of contents

Find a heading or a section number across all 394 pages, including the
cover and the unnumbered headings. Open `contents.html` locally beside
`language-design.html`. Each row leads to the original section.

With `bash .x/join.sh` join the four document library files, `reader/input.lyr`,
`lyren/std/doc/buffer.lyr`, `pages/input.lyr`, `pages/links.lyr` and
`pages/render.lyr`.
Apply the document filter, compile and link natively. Read the draft on
stdin and save stdout as `contents.html` on success.

Only one section of up to 8,192 bytes is buffered at a time. The reader
retains each alphanumeric ID, section number and title. Before emitting
the index it checks ID uniqueness, page footers starting at 2 and the
boundary after the final section. It reads only the first heading on
each page. This is an importer for the current draft format.

## Read the whole book without scripts

Open `static.html` locally. Use 全ページの見出し for the full list or
規則索引 for the rules. Find works on the Japanese prose, code, examples
and outcomes. Type hints stay visible and diagrams remain inline SVG.
The original table of contents and section links stay in the same file.

Keep `language-design.pdf` and `language-design.html` beside it. The PDF
link opens the print edition. The controls are disabled in this view.
On each page with controls, 設計草案で操作する opens the same page in
the interactive draft. External references still need a connection.

Build from the table of contents sources through `pages/links.lyr`.
Append these files in order, then apply the document source filter
and compile and link natively.

1. `pages/markup.lyr` and `pages/section.lyr`
2. `references.lyr` and `topics.lyr` from `lyren/.x/book/chapters/`
3. `pages/bibliography.lyr`, `pages/topics.lyr`, `labs/table.lyr` and
   `pages/static.lyr`
4. One entry point, either `pages/standalone.lyr` or `pages/companions.lyr`

Use `standalone.lyr` when distributing only the reader, draft and PDF.
Choose `companions.lyr` when the seven generated pages below are in the
same directory. Both editions keep the reader itself free of scripts.

| Reader link | Companion file | Destination |
| --- | --- | --- |
| 規則名を検索 | `search.html` | Search field for 269 rules |
| 定義を選ぶ in 14.1 | `picker.html` | Import picker for 688 entries |
| 実習を開く in A.1 | `parser.html` | JSON parser |
| 実習を開く in F.1 | `queue.html` | Queue trace |
| 実習を開く in H.1 | `request.html` | Offline HTTP simulation |
| 実装を保存 in A.1 to H.1 | `labs.html` | Source download for that lab |
| 例を読む in C.2 | `mini.html` | The eight Mini examples |

The 実装を保存 link appears on the first page of all eight labs, which
is where the draft places its save button. It uses the stem from the lab
table as the fragment.

The renderer emits relative links. It cannot check files on disk.
Build each companion as described above and keep the filenames intact.
The adjacent draft links remain available for the original exercises.

Pass the trusted draft on stdin. Write to a temporary file and keep it
as `static.html` only on success. Later failures can leave earlier pages
in the stream.

The importer supplies its own header and stops at the script boundary.
It checks tag and attribute names against the draft vocabulary, accepts
fragment and HTTPS links and records up to 64 control and hint edits
per page. This assumes the original nesting and quoted attributes.
It is specific to this book and unsuitable for sanitizing arbitrary HTML.

The native test rebuilds the table of contents from the generated pages
and compares it byte for byte with the one from the original. It also
checks every local destination in the emitted book. Keep both editions
until the interactive features have migrated.

Pages 202 through 208 come from 70 numbered citations in Lyren.
Supply a plain text label, a host and a path without a leading slash.
The layout adds HTTPS and prints the same address below each label.
Keep separate anchors when several numbers cite the same work.
During migration the reader compares each generated section byte for
byte with the draft before emitting it. A mismatch stops the build.
This check needs no network and does not establish that a URL is live.

Pages 200 and 201 list the 70 design topics. Each topic names the
section that discusses it and a plain text label. The reader computes
the page number from that section's position, so the index cannot point
at a stale page. A topic must name an earlier page. Unknown IDs, a
difference in case and labels that are not plain text stop the build.
The same byte-for-byte comparison with the draft applies.

For chapter 19, the test builds the rule index from `lyren/.x/spec/index.json`
and compares all 269 destinations with the anchors and visible rule IDs
in the generated reader, in order. It checks the Japanese chapter against
the original byte for byte, allowing only the inserted LF between pages.

### Check local destinations

Start with the table of contents sources through `pages/links.lyr`.
Append `pages/anchors.lyr` and `pages/references.lyr`, apply the document
filter and compile as above. Pass the generated `static.html` on stdin.
Success is silent. Duplicate IDs and missing targets report the name
on stdout and exit with status 1.

The checker accepts forward references. It follows fragment links, form
labels, single diagram caption IDs and SVG marker ends. It ignores links
to other files. Use it on the static renderer's double-quoted markup
only. It allows 2,048 distinct names of 1 to 32 ASCII letters, digits or
hyphens. Each tag can hold 1,024 bytes between its angle brackets.
Exceeding a bound traps. A successful check covers references only,
so also compare section text and diagrams when changing the importer.
