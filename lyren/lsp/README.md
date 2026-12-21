# lr lsp

Launch the server with `lr lsp` using standard input and output. It
accepts LSP Content-Length framing with CRLF headers and UTF-8 JSON.
Positions use zero-based lines and UTF-16 character offsets.

The server keeps unsaved buffers by URI. Full replacements and incremental
ranges are accepted. Ranges within a notification apply in sequence. A stale
document version or malformed range discards the entire notification.
Closing a document releases the buffer and clears published diagnostics.
An invalid Lyren program remains editable.

The server checks each snapshot with the Lyren linter and either the
workspace reader for .config.lr or the S0 fragment checker. Standalone
env.test files are linted only. No task, test, or user program is executed.
Whole-document formatting returns edits without writing files.

`textDocument/hover` runs the [type query](../../lyren/compiler/) on the latest
accepted snapshot for the requested URI. It returns plaintext
`name : type` and a UTF-16 range covering that occurrence, excluding its
end. Moving off an identifier, splitting a surrogate pair, or hovering
outside the buffer returns `null`. Malformed positions and requests for
closed documents return InvalidParams. If the fragment fails analysis,
including for incomplete or non-ASCII input, hover returns `null` and
does not reuse facts from earlier versions.

The current server handles one request at a time. It has no indexing,
cross-file resolution, completion or rename. Frames are limited to 8 MiB
and headers to 8 KiB. The individual Lyren tools have smaller source limits.
The server publishes up to 200 lint findings per snapshot.

Run the stdio and document tests from lyren/cli with
`rustc --edition 2021 -O --test lr.rs -o /tmp/lr-tests && /tmp/lr-tests lsp::`.

## Bootstrap interface

Within a frame the B0 router accepts at most 256 KiB of JSON, 20,000
records and 64 levels of nesting. A snapshot holds at most 128 KiB of
UTF-8 text. An edit batch exceeding that bound leaves the snapshot
unchanged. These limits keep the parser and two edit buffers in 1 MiB.

The host compiles two S0 units, joining files with newlines.

* common.lr + json.lr + server.lr handles JSON-RPC, lifecycle, document
  versions and incremental edits.
* common.lr + render.lr maps tool output to diagnostics, formatting edits
  or hover results.

A packet is a little-endian u32 byte count followed by that many bytes.
The router receives a state byte, phase byte and JSON packet. Phase 0
starts a request. A reply of 5 plus a URI asks the host to replay the
request with phase 1 and an extra snapshot packet. An absent snapshot
is empty. A stored snapshot starts with the four-byte document version.
Phase 255 asks for a parse-error response.

Empty replies require no action. Replies starting with 0, 1 or 2 set
the lifecycle state and carry a response. Operations 3 and 4 exit after
or before shutdown. Operations 6–8 carry new snapshots and select the S0
checker, config checker or lint alone. Operation 9 drops the snapshot.
Operation 10 requests formatting and carries a JSON-encoded request ID.
Operation 12 requests type facts and carries the zero-based cursor byte
offset as a little-endian u32 followed by the JSON-encoded request ID.

The renderer receives the operation byte and packets for URI or ID,
snapshot and tool output. Operations 6–8 also carry a lint packet.
Operation 11 reports formatter failure. For operation 12 the cursor word
precedes the packets. The host sends an empty facts packet on analysis
failure. The renderer reads one TSV row at a time, with a 256 KiB limit
per row including LF, and checks the spelling against the source. It
returns JSON bytes ready for framing.
