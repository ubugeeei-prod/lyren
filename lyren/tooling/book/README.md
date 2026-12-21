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
