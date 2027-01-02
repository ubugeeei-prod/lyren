# Formatting a selection

The server advertises `documentRangeFormattingProvider`. For a
`textDocument/rangeFormatting` request it reads the same open snapshot and uses
the same dialect, newline convention and layout rules as `textDocument/formatting`.
Positions count UTF-16 units. Reversed ranges, split surrogate pairs and positions
outside the document are invalid. A nonempty selection of the whole source uses
ordinary formatting. An empty selection produces no edit.

For a partial selection the server returns at most one edit with exactly the
requested range. For example, selecting the second line up to its last digit in

```text
let a:=1
let b:=2
```

in the full dialect gives `let b := 2`. The first declaration and the line break
stay as they were, even though formatting the file would also change them.

The router sends operation 25 for the full dialect or 26 for S0 and configurations.
After the encoded request ID come a tab and two little-endian u32 byte offsets,
the first included and the first excluded. On a miss the host lays out the snapshot,
then sends the context, snapshot and layout to the router with tag 13. The router
matches both sides of the selection against the layout, ignoring ASCII spaces,
tabs and line breaks. A gap that crosses a boundary stays as written. The router
returns a proposed snapshot with its version stamp, or nothing on a mismatch.

The host lays out the proposal again. It accepts the edit only if this produces
the original complete layout byte for byte. This second pass matters for spaces
inside strings and for comments. If a proposal fails, exceeds the snapshot limit
or leaves the selection unchanged, the result is an empty array. An error from
the initial formatter is reported just as for the whole document.

A successful second pass allows the host to retain the edit array without
its request ID. This includes an empty array for a verified unchanged
selection. Reuse requires identical source bytes, the same formatter and
both offsets. A different document version alone leaves these inputs
unchanged. The router still validates the coordinates before every lookup.
An edit followed by undo may restore a verified result with its source.
The [cache budget](native/README.md) applies.

[The projection](ranges/projection.lyr) reads two windows of one borrowed
buffer. It returns either no edit or four offsets for the original prefix,
replacement and original suffix. [The snapshot adapter](snapshots.lyr)
reads the packet bounds and writes a proposal only after all four offsets
are known. Run `lyr exec lyren/lsp/ranges/check.lyr` to check both directions,
gaps crossing either endpoint, mismatches and the snapshot limit.
[The host](native/render.lyr) checks the second layout in
[the native client tests](../../tests/compiler/lsp/main.lyr).
