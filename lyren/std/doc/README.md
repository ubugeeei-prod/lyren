# Static documents in Lyren

[The introduction](../../.x/examples/intro.lyr) is a complete Japanese
document. Open its [expected HTML](../../../tests/compiler/doc/intro.html)
offline. The page has no script, network request or runtime dependency.

This package is `//std/doc`.

| Library | Holds |
| --- | --- |
| `document`, `check` | The types of a document and its rules |
| `html` | The page of a document |
| `samples` | The code blocks of a document by their position |
| `buffer` | Bytes, texts and numbers behind each other in a region |
| `find` | A query in a label, in any case of its ASCII letters |

`//std/doc:source` is the [source filter](#compile-with-c0). Run
`lyr test //std/doc:spec` to check the libraries.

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

Run `lyr build //std/doc:source` for the source filter. It is
`lyren/bootstrap/text/utf8.lyr` followed by `lyren/std/doc/source.lyr`.

Join the following files in order with `bash .x/join.sh`.

1. `lyren/bootstrap/text/utf8.lyr`
2. `lyren/std/doc/document.lyr`
3. `lyren/std/doc/check.lyr`
4. `lyren/std/doc/html.lyr`
5. `lyren/.x/examples/intro.lyr` or another document with a `main`

Run the filter on this unit. Pass its stdout to C0 only on success.
Compile and link normally, then capture the program's stdout as HTML.

C0 rejects raw non-ASCII bytes. The filter validates UTF-8 and expands
each non-ASCII byte into a four-byte C0 escape, including in comments.
It preserves line numbers. Compiler offsets refer to the expanded unit.
Invalid UTF-8, NUL and expansion beyond 122,879 bytes trap before output.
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

## Run the examples readers see

The [letters guide](../../.x/examples/letters.lyr) uses a
[typed template](../../.x/examples/letter_template.lyr) to vary the
number in a short program. Its two chapters share one source of code
for the page and the native test.

1. Put the template first, then the same four library files as above,
   [samples.lyr](samples.lyr) and the letters guide.
2. Pass the unit through the UTF-8 filter and then the
   [template expander](../../compiler/macros/). Stop on either failure.
3. Append [page.lyr](page.lyr) to the checked output. Compile and run it
   to get the [offline page](../../../tests/compiler/doc/letters.html).

The [test entry](../../../tests/compiler/doc/extract.lyr) replaces the page
entry during replay. After validation, `sample_at` selects a code block
by zero-based position across chapters. It returns the original bytes
before HTML escaping, or the remaining index if the block is absent.
The native suite explicitly selects the two complete programs, compiles
them and compares their output before and after constant folding. Ordinary
code blocks can also contain incomplete snippets or intentional errors.
Opening the page never runs a code block.

## Render Markdown fragments

The [Markdown library](markdown.lyr) renders the bilingual articles in
[site/guide](../../../site/guide/). Build the [filter](markdown_main.lyr) with
`lyr build //std/doc:markdown_main`. The `std#markdown` task in `check` runs
the [examples and refusal cases](markdown_spec.lyr). To run them alone,
use `lyr test //std/doc:markdown_spec`. A bootstrap build can
join the filter with `bash .x/join.sh --raw lyren/std/doc/markdown_main.lyr`
and compile that single unit with C0.

Pass the article as UTF-8 on standard input, with LF line endings. The
filter writes one HTML fragment on standard output. It emits nothing and
fails if the input is malformed, exceeds 32 KiB, or the result exceeds
192 KiB. The library call `render_markdown source destination` takes separate
buffers, writes into the destination and returns the used byte count.
A zero result means rejection. Discard the destination on rejection.

The renderer implements a small Markdown dialect for documentation.

- A single leading `# ` line supplies each article title. Its first paragraph
  becomes the lead. Headings support levels one to six. Add `{#a-name}` at
  the end of a subheading to keep links stable across edits.
- A blank line ends a paragraph. A line beginning with `> ` is a quotation.
  Consecutive lines beginning with `- `, `* `, or decimal digits followed by
  a dot and a space make flat lists. Use one line per item.
- A line beginning with `|` starts a table: a row of names, a row with three or more
  dashes in each cell, and the rows below them. Every row ends with a bar and has as many
  cells as the first one, or the article is refused. Put a backslash before a bar that
  belongs to a cell, also in a code span, as on GitHub.
- Backticks delimit inline code, one pair of asterisks gives emphasis,
  two give strong emphasis. Escape punctuation with a backslash. Inline
  spans have plain text bodies. The renderer escapes HTML characters.
- Link destinations may start with `https://`, a single slash, or `#`.
  Whitespace, quotes, backslashes and angle brackets in destinations are
  rejected. Use URL encoding for parentheses in a destination.
- Fence code with three backticks, optionally followed by a language. Words behind
  the language, as in `lyren full`, are for other tools and leave no trace.
  The LF immediately before the closing fence separates the delimiter.
  Leave a blank line before the fence to preserve an executable file's
  final LF. The site tests compare the decoded listing with the runnable file.
- IDs, languages and example names use a lowercase letter followed by
  lowercase letters, digits or hyphens. ASCII controls other than LF and
  horizontal tab are invalid. There is no raw HTML passthrough.

Four fenced extensions keep UI markup out of the articles. Write the
button text, hint question and answer summary in the article's language. Each body is
one paragraph. The reader binds a button to the example with that name.
The renderer never executes an example.

~~~markdown
:::hint Which byte changes the letter?
Try replacing 76 with 77.
:::

:::play hello
Open in Playground
:::

:::answer Check your answer
The output is `L` followed by a newline.
:::

:::sources
[S0](https://github.com/lyren-lang/lyren/blob/main/lyren/.x/spec/s0/README.md)
:::
~~~
