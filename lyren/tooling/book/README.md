# Offline rule index

Build a companion page for chapter 19 of the Japanese draft. Open
`rules.html` locally and use the browser's Find command on a rule ID,
group, title or law. Every result links to the example and outcome in
the original HTML. Keep both files together. The PDF is independent.

From the repository root with the [native C0 compiler](../../bootstrap/c0/core/)
and the Linux x86-64 seed, use a fresh output directory.

```
cat lyren/lsp/common.lr lyren/lsp/json.lr lyren/std/utf8.lr \
  lyren/tooling/book/catalog.lr lyren/tooling/book/rules.lr > "$work/rules.lr"
"$work/c0" < "$work/rules.lr" > "$work/rules.b0"
lyren/bootstrap/b0/mlir/linux0.static < "$work/rules.b0" > "$work/rules"
chmod 700 "$work/rules"
cp docs/book/language-design.html "$work/"
"$work/rules" < spec/index.json > "$work/rules.html"
```

The generator checks the complete array before writing the first tag.
It expects R001 through R269 in order and nonempty UTF-8 strings without
C0 controls in each group, title and law. It shares the JSON reader's
262,144-byte input and 20,000-record limits. Discard output on any
nonzero exit. The bootstrap trap reports failure without a field location.

The existing `probes verify` job checks deterministic output, compares the
ordered links and book anchors with the index, and checks that a duplicate
last ID fails without producing a partial page. The anchor check depends
on the draft's double-quoted ID spelling. It does not parse arbitrary HTML.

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

Build the [document library and source filter](../../std/doc/) first.
Use the four library files from those instructions and replace the
example entry with these files in order.

1. `reader/input.lr`
2. `reader/parse.lr`
3. `reader/render.lr`
4. `reader/static.lr`

Apply the filter, compile and link as above. Run the resulting program
with `docs/book/language-design.html` on stdin and capture stdout as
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

## Optional offline title search

Build the [search handler](../../std/web/search_target.md) as Wasm.
Use only the module you built. The packager checks its size and header,
then the browser validates the module at startup.

Build another native reader from the following sources in order.

1. `reader/control.lr`
2. The four document library files and the first three reader files above
3. `module.lr`, `connection.lr` and `reader/search.lr`

Run the document source filter, then the
[template expander](../../compiler/macros/) before compiling with C0.
The template inserts a numeric input limit. The renderer generates
the Japanese label, status area and 269 ordinary links from the same
records as the static pages.

Supply three consecutive inputs on stdin. Start with the Wasm byte
length in decimal (one to six digits, no padding spaces, then LF).
Append the exact module bytes and then the complete draft HTML. Save
stdout as `search.html` only on success. The maximum module size is
262,144 bytes. Keep the file local. It needs no network or storage.

Tab to the search field and type `衛生`. Expect three results, R039,
R245 and R263. Tab to a link and press Enter to reach its rule. Clear
the field to hide all the result links. The section index and full
text stay available even if Wasm cannot start. Use Find to search
code and outcomes. The native tests exercise the event bytes and link
destinations. Keyboard navigation and announcements need a browser check.

## Offline lab downloads

The script-free companion offers a preview and a download for each
of the eight labs. It preserves the Japanese section comments and the
draft code, including type hints. These are language design examples.
Some use features outside the bootstrap compiler.

Start with the four document library files and
[`buffer.lr`](../../std/doc/buffer.lr). Append `reader/input.lr`,
`module.lr`, `labs/text.lr`, `labs/parse.lr` and `labs/render.lr` in order.
Use the same source filter and native build as the static reader.
Pass the full draft HTML on stdin. Save stdout as `labs.html` only
on success. Open the result offline and expand ソースを読む to inspect
a file before selecting 実装を保存.

The importer expects the 76 consecutive sections starting at
`partA1`. It retains up to 327,680 bytes after the first ID and up to
65,536 bytes of decoded source. It checks the chapter letters, visible
numbers, save buttons and implementation block counts before printing.
Only headings and implementation text enter the files. It skips prose,
samples and playgrounds and expects the current highlighting tags and
three entities. Keep the full interactive draft and PDF alongside it.
