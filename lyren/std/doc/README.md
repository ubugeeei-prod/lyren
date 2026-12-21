# Static documents in Lyren

[The introduction](../../../docs/examples/intro.lr) is a complete Japanese
document. Open its [expected HTML](../../../tests/compiler/doc/intro.html)
offline. The page has no script, network request or runtime dependency.

## Author a page

Give the document a language (`english` or `japanese`), a title and at
least one chapter. Give each chapter a permanent `chapter_id` independent
of its title or position. IDs start with a lowercase ASCII letter and
continue with lowercase ASCII letters, digits or hyphens.

Each block carries the rest of the chapter. Use `text` for a paragraph,
`code` for a preformatted sample, `heading` for a subheading and `link`
for a paragraph linking to a chapter. A link takes a chapter ID and a
label. Supply the ID without a hash. There is no raw URL or HTML block.

Use UTF-8 directly in string literals. Escape quotes, backslashes and
newlines as usual. Text fields require content beyond ASCII spaces,
tabs and line feeds. Other ASCII controls are rejected.

## Compile with C0

Build a separate source filter from `lyren/std/utf8.lr` followed by
`lyren/std/doc/source.lr`. It has its own `main`.

Concatenate the following files in order, keeping their final newlines.

1. `lyren/std/utf8.lr`
2. `lyren/std/doc/document.lr`
3. `lyren/std/doc/check.lr`
4. `lyren/std/doc/html.lr`
5. `docs/examples/intro.lr` or another document with a `main`

Run the filter on this unit. Pass its stdout to C0 only on success.
Compile and link normally, then capture the program's stdout as HTML.

C0 rejects raw non-ASCII bytes. The filter validates UTF-8 and expands
each non-ASCII byte into a four-byte C0 escape, including in comments.
It preserves line numbers. Compiler offsets refer to the expanded unit.
Invalid UTF-8, NUL and expansion beyond 81,919 bytes trap before output.
An odd run of backslashes immediately before a non-ASCII character also
fails, even in comments. Double the backslash to spell one in a string.
The ordinary C0 token, instruction and arena limits still apply.

## Share the checks

`check_document` has no I/O. It checks chapter IDs and titles before
resolving links in either direction. For C chapters and L links, the
linear lookups cost up to C(C-1)/2 + LC ID comparisons, with no index.
A future macro or browser view can construct the same document and
apply this check independently of HTML.

`render_html` checks immediately before output because bytes can alias.
A rejected document returns `rejected cause` without writing. A valid
one streams UTF-8 HTML and returns `doc_ok`. The title supplies the
page title and h1. Chapters and subheadings use h2 and h3. Output and
arena failures can interrupt a stream. Publish only on process success.

See the [native checks](../../../tests/compiler/doc/README.md) for the
exact positive, negative and resource expectations.
