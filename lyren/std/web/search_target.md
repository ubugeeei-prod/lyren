# Search the rules

The [event handler](../../.x/examples/rule_search.lyr) filters links
to the Japanese examples. Each label contains a rule ID, an ideographic
space and the corresponding title. A row also matches when the text of
its rule card does, which covers the statement, premise, example code
and outcome. Empty queries hide all result links. The full text and the
ordinary section index stay visible.

The [matcher](../doc/find.lyr) folds ASCII letters and compares all other
UTF-8 bytes exactly. It performs no Unicode normalization. A query of
length Q takes O(Q) preparation time and two Q-byte tables. The fallback
table stores a proper prefix length, at most 255 even for a 256-byte query.
Another 256-byte table gives the first transition for each possible byte.
When no prefix is pending, the scanner skips directly to the next
possible start using that table. A one-byte query needs only this scan.
Longer queries resume prefix matching at the byte after the hit.
Searching a label takes linear time in its byte length.

## Compile the handler

Use [search.webidl](../../../tests/compiler/web/idl/search.webidl) with
the [two passes](idl.md#generate-from-the-live-names). Assemble these
sources in order for both passes.

1. `lyren/bootstrap/text/utf8.lyr` and `lyren/std/doc/find.lyr`
2. The probe on the first pass, the selected direct bindings on the second
3. `lyren/std/web/text.lyr`, `frame.lyr`, `search_target.lyr` and `count.lyr`
   in that directory
4. `lyren/.x/examples/rule_search.lyr`

The [replay](../../../tests/compiler/book/hooks.lyr) compares the discovered
bindings with [the explicit selection](search_bindings.lyr). An input
setter or a focus call would change that comparison.

For [web-link --wasm](../../build/web/#emit-webassembly), use step 1 as
the prefix and join steps 3 and 4 for the client. The driver supplies
step 2 on both passes.

To replay emission separately, compile the second unit with C0,
pass B0 through [folding](../../compiler/opt/fold.lyr)
and lower with the [WebAssembly 1.0 entry](../../compiler/backends/wasm/).
Discard output on any failure.

## One event per instance

A fresh instance receives an input value, a row count and two strings
per row in DOM order, the link label and then the card text. Each count
or length is an unsigned two-byte integer, low byte first. Each string
is a byte length followed by that many UTF-8 bytes. Length 65535 denotes
null text. An empty string has length zero.

The query may contain up to 256 bytes. Supply at most 269 rows. Each
label and card text may contain up to 1024 bytes, so the largest event
is 552,248 bytes. Its copies fit in the module's 1 MiB of data. One-based
handles refer to the input, the result count, the rows and then the
cards, in that order. Every row reads its card, even after a label hit.
Text getters consume one string each. A handle is valid only for this
invocation.

Success produces one hidden flag per row (0 visible, 1 hidden) followed
by the decimal ASCII match count without a line feed. The host buffers
writes until successful return. Malformed UTF-8, truncated or excess
input and out-of-range sizes trap before any flags are written. On host
failure discard the buffer and keep the static reader available.
