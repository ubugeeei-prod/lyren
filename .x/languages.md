# Tracked source languages

Compile [languages.lyr](languages.lyr) alone with C0 and the native filter
lowerer. From the repository root, with the executable in a private directory,
run these commands in order. Check each exit status before using its output.

```sh
git ls-tree -rlz HEAD > "$work/tree"
"$work/languages" < "$work/tree" > "$work/languages.md"
```

Insert the table after a blank line in the job summary or README. Each regular
blob counts once per tracked path. The filter includes every `.lyr` (including
`.config.lyr`), MLIR, Rust, JavaScript (`.mjs` and `.js`), Python, Shell, Go
and Zig. It excludes exactly `tests/bench/mix.{rs,go,zig}`. Paths stay raw
and NUL-delimited. Neither checkout sizes nor Linguist affect the result.

After saving the table, `probes verify` checks the Git index separately.
It accepts an empty Rust file list or exactly `tests/bench/mix.rs`. This
also catches empty files, nested copies and additional benchmark sources
with the `.rs` extension.

Shares use counted blob bytes, rounded independently to two decimal places.
Empty files count toward files. Languages with zero bytes have no row.
The filter expects Git headers of at most 128 bytes and a u32 source total.
Truncation within a record, invalid counted sizes and overflow trap before
output. A complete prefix is indistinguishable from a shorter tree.

## Native checks

Compile [cases.lyr](../tests/compiler/languages/cases.lyr) separately as a
filter. With empty stdin it emits the input for [mixed.txt][mixed]. Feed it
ASCII `1` for [limit.txt][limit]. Pipe each result through `languages` and
compare stdout byte for byte. Empty input to `languages` gives just the header
and separator. Inputs `2`, `3` and `4` to `cases` produce a missing NUL, a
bad size and a total overflow. Each must make `languages` exit 1 silently.

[mixed]: ../tests/compiler/languages/mixed.txt
[limit]: ../tests/compiler/languages/limit.txt
