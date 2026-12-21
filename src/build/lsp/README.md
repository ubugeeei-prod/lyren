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

The current server handles one request at a time. It has no indexing,
cross-file resolution, completion or rename. Frames are limited to 8 MiB
and headers to 8 KiB. The individual Lyren tools have smaller source limits.
The server publishes up to 200 lint findings per snapshot.

Run the stdio and document tests from src/build with
`rustc --edition 2021 -O --test lr.rs -o /tmp/lr-tests && /tmp/lr-tests lsp::`.
