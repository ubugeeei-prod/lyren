# lr lsp

Launch the server with `lr lsp` using standard input and output. It
accepts LSP Content-Length framing with CRLF headers and UTF-8 JSON.
Positions use zero-based lines and UTF-16 character offsets.

The server keeps unsaved buffers by URI. Full replacements and incremental
ranges are accepted. Ranges within a notification apply in sequence. A stale
document version or malformed range discards the entire notification.
Closing a document releases the buffer and clears published diagnostics.
An invalid Lyren program remains editable.

Type `\` and select a math completion to replace the mnemonic at the
cursor. For example, `\neg` inserts ¬, `\forall` inserts ∀ and `\lambda`
inserts λ. The server offers 29 symbols without running the checker.
This input aid does not change which tokens the compiler accepts.

The server lints each snapshot with the built-in linter. It checks a file
named `.config.lr` as a manifest. Ordinary source uses the
[same grammar selection as the CLI](../compiler/dependent/#selecting-a-grammar).
Standalone S0 env.test files are linted only. The server never executes
tasks, tests, user programs or [repository lint rules](../lint/README.md).
Whole-document formatting returns edits without writing files.

`textDocument/hover` runs the [type query](../compiler/) on the latest
accepted snapshot for the requested URI. Clients that list Markdown first
in the hover formats get the signature as a fenced Lyren block. Other
clients receive plaintext. Both responses contain
`name : type` and a UTF-16 range covering that occurrence, excluding its
end. Moving off an identifier, splitting a surrogate pair, or hovering
outside the buffer returns `null`. Malformed positions and requests for
closed documents return InvalidParams. If the fragment fails analysis,
including for incomplete or non-ASCII input, hover returns `null` and
does not reuse facts from earlier versions.

For dependent source the checker also reports the name that introduces
each occurrence: the declaration it declares or uses, or the binder of
a parameter, even where that parameter hides a declaration with the same
spelling. Hover shows the `///` block that [lr docs](../build/docs.md)
reads above a declaration, so the comment of `pick` below appears at its
declaration and at every call. Binders have no documentation.

```lr
let word : type 0 := u32

/// Pick a word.
let pick :=
  | (x : word) (y : word) -> x
  | (x : word) (b : bool) -> 0

let main : u32 -> u32 := pick 4294967295
```

Markdown lists the two signatures of `pick` on separate lines at its
declaration. At the call it shows the first signature and *clause 1 of 2*
below it. Plain text keeps the single line of `lr types` and the comment.

In S0 a name spelled like a top-level declaration always uses it,
because C0 rejects a local that reuses a top-level name (E17) and a
second declaration of one (E15). S0 binds locals only inside
parentheses, so the router takes the `let` in column one outside them,
skipping comments and quoted bytes. A comment above a local `let` is
never shown.

A blank `///` line parts paragraphs. Leading blanks and CRs are dropped,
tabs become spaces and other control bytes become U+FFFD. Hover shows at
most 4,096 bytes of documentation, then an ellipsis. Markdown escapes
every ASCII punctuation byte of the comment, so it shows literally and
cannot form links, images, code or HTML. As in `lr docs`, a `#pub`
directive between the comment and the `let` ends the block.

`textDocument/definition` finds the same name as hover and returns its
range in the same document. In the example above, a definition request
on `pick` in `main` gives line 3, characters 4–8. A dependent parameter
goes to its binder. An S0 local, or a name without a checked
declaration, gives `null`. Positions and closed documents fail as for
hover.

`textDocument/references` lists every occurrence introduced by that same
name, in source order, and leaves the name itself out unless the request
includes the declaration. `textDocument/documentHighlight` returns the
same occurrences as text highlights. In S0 they cover top-level names
only. A reply lists at most 4,096 occurrences. Each one continues the
line and column count of the previous one, so a reply costs one pass
over the source.

Inlay hints are opt-in. A client that sets `inlayHints` to `true` in its
`initializationOptions` gets `inlayHintProvider`, and
`textDocument/inlayHint` then shows the type of each name that a `let`
declares without one. The hint sits right after the name and reads as
the annotation would, so `let answer := id u32 42` shows `: u32` after
`answer`. It has kind Type and padding on its left. Clauses spell their
own types, and patterns, typed lets and parameters get no hint. A reply
covers the requested lines, shows at most 4,096 hints and cuts a type
after 40 bytes with an ellipsis. The rows are those of hover, so a
rejected snapshot has no hints. Without the option the method is not
found.

The current server handles one request at a time. It has no indexing,
cross-file resolution, identifier completion or rename. Frames are limited
to 8 MiB and headers to 8 KiB. The individual Lyren tools have smaller
source limits. The server publishes up to 200 lint findings per snapshot.

For the standalone Linux host, see the [native build and stdio tests](native/).
It uses the workspace's prebuilt tools and starts directly on standard input.
To connect an editor, run `lr editor setup` as described in
[Editor setup](../editors/).

## Bootstrap interface

Within a frame the B0 router accepts at most 256 KiB of JSON, 20,000
records and 64 levels of nesting. A snapshot holds at most 128 KiB of
UTF-8 text. An edit batch exceeding that bound leaves the snapshot
unchanged. These limits keep the parser and two edit buffers in 1 MiB.

Both S0 filters start with `common.lr`. Join files with newlines.
They share UTF-16 coordinates, hover ranges and snapshot framing.

* For the router append `../compiler/dependent/dialect.lr`, `response.lr`,
  `json.lr`, `docs.lr`, `tool_reply.lr`, `hints.lr` and `server.lr`.
  It handles JSON-RPC, lifecycle, document versions and incremental edits.
  It also renders formatter replies and every hover from tool rows.
  `docs.lr` reads the `///` block above a declaration as text, and
  `hints.lr` keeps the rows of lets without a type. The joined router
  exceeds the 81,919 bytes that C0 reads, so drop indentation and
  comment lines first with [bind_input.lr](../build/native/bind_input.lr),
  as the workspace builder does.
* Append `response.lr`, the [checker sources][checker] and `render.lr` for diagnostics
  and the rows of dependent hover. The [CLI filter][checker] links the same
  checker with the specializer and has its own request protocol.

[checker]: ../compiler/dependent/README.md#checker-source-order

A packet is a little-endian u32 byte count followed by that many bytes.
The router receives a state byte, phase byte and JSON packet. Phase 0
starts a request. A reply of 5 plus a URI asks the host to replay the
request with phase 1 and an extra snapshot packet. An absent snapshot
is empty. A stored snapshot starts with the four-byte document version.
Phase 255 asks for a parse-error response.

Empty replies require no action. Replies starting with 0, 1 or 2 set
the lifecycle state and carry a response. Initialize may instead start
its reply with 6 for Markdown hover, or 7 and 8 for plain and Markdown
hover with inlay hints. The host keeps that state across replies that
start with 1. Operations 3 and 4 exit after
or before shutdown. Operations 6–8 carry new snapshots and select the S0,
config or dependent checker respectively. Operation 14 carries a standalone
suite. The host keeps lint and optional template diagnostics for suites
and sends the result to the renderer as operation 6. Only the router
needs to distinguish suites from dependent declarations.
Operation 9 drops the snapshot.
Operation 10 requests formatting and carries a JSON-encoded request ID.
Operations 12 and 13 ask about the name under the cursor in S0 and
dependent source respectively. Both carry a little-endian u32 followed by
the JSON-encoded request ID. Its low 17 bits are the zero-based cursor
byte offset. Bit 17 asks for Markdown, bits 18 to 20 give the query
(hover 0, definition 1, references 2, highlights 3, inlay hints 4) and
bit 21 includes the declaration in references. For definition and
references the ID is followed by a tab and the JSON-encoded document
URI. Inlay hints have no cursor. Their ID is followed by the first and
last requested lines in decimal, each after a tab. The router scans the
current snapshot for each request, so edits can change the grammar.

For replies, the host sends operations 10–12 to the router and 6–9 to the
checker image. The router distinguishes reply operations from lifecycle
states 0–2 by the first byte. Each filter receives the operation byte, the
cursor word for hover, then packets for URI or ID, snapshot and tool
output. Operations 6–8 also carry a lint packet. Operation 11 reports
formatter failure.

These replies are always operation 12. For S0 the host runs `lr types`
on the snapshot. For operation 13 it sends the checker image 13, the
cursor word and the snapshot packet. The renderer checks the snapshot and
writes the `lr types` row of the occurrence under the cursor, if any.
Two columns follow: the byte offset of the name that introduces it, a
declaration or a binder, and the clause a use selected, or 0. A name with
two signatures then lists each one in a column. For references and
highlights the renderer instead writes the offset and spelling of every
occurrence with that origin, and for inlay hints the `lr types` row of
every occurrence.
The facts packet is empty on analysis failure. The router reads one TSV
row at a time, with a 256 KiB limit per row including LF, and checks the
spelling against the source, also at the declaration offset. It returns
JSON bytes ready for framing.
