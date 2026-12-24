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
`.config.lyr`), MLIR, Rust, JavaScript (`.mjs` and `.js`), Python, Shell,
PowerShell, Go and Zig. It excludes exactly `tests/bench/mix.{rs,go,zig}`.
Paths stay raw and NUL-delimited. Neither checkout sizes nor Linguist affect
the result.

Shares use counted blob bytes, rounded independently to two decimal places.
Empty files count toward files. Languages with zero bytes have no row.
The filter expects Git headers of at most 128 bytes and a u32 source total.
Its memory is enough for about 28,000 paths. Truncation within a record,
invalid counted sizes, overflow and a larger tree trap before output. A
complete prefix is indistinguishable from a shorter tree.

## Shell files

`known` in [languages.lyr](languages.lyr) lists every shell file that may stay
until Lyren replaces it (#233). The command `x` is on it too, although it is a
link without an extension. The filter counts the files on the list. It rejects
any other `.sh` or `.ps1` file. It also rejects an executable file that ends in
no known language, because that can be a script. It then exits 1 and prints one
line for each such file instead of the table. A line shows at most the last 256
bytes of a path and `?` for a byte outside printable ASCII.

Write a new tool in Lyren. If a shell file has to come in, add it to the list
in the same change and say why. When you delete one, take it off the list. The
filter reads names and modes, not contents. It passes over a script without an
extension that is not executable, and over every other link.

## Where it runs

`probes replay` checks the table on every pull request, and `probes verify`
saves it for the summary. Both first check the Git index for Rust. They accept
an empty list of `.rs` files or exactly `tests/bench/mix.rs`. This also catches
empty files, nested copies and additional benchmark sources.

## Native checks

Compile [cases.lyr](../tests/compiler/languages/cases.lyr) separately as a
filter. With empty stdin it emits the input for [mixed.txt][mixed]. Feed it
ASCII `1` for [limit.txt][limit]. Pipe each result through `languages` and
compare stdout byte for byte. Empty input to `languages` gives just the header
and separator. Inputs `2`, `3` and `4` to `cases` produce a missing NUL, a
bad size and a total overflow. Each must make `languages` exit 1 silently.
Input `5` adds shell files under new names. `languages` must exit 1 and print
exactly [unlisted.txt][unlisted].

[mixed]: ../tests/compiler/languages/mixed.txt
[limit]: ../tests/compiler/languages/limit.txt
[unlisted]: ../tests/compiler/languages/unlisted.txt
