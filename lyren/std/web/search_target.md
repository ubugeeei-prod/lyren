# Search the rule titles

The [event handler](../../../docs/examples/rule_search.lr) filters links
to the Japanese examples. Each label contains a rule ID, an ideographic
space and the corresponding title. Empty queries hide all result links.
The full text and the ordinary section index stay visible.

The [matcher](../doc/find.lr) folds ASCII letters and compares all other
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

1. `lyren/std/utf8.lr` and `lyren/std/doc/find.lr`
2. The probe on the first pass, the selected direct bindings on the second
3. `lyren/std/web/text.lr`, `frame.lr` and `search_target.lr` in that directory
4. `docs/examples/rule_search.lr`

The [replay](../../../tests/compiler/book/hooks.lr) compares the discovered
bindings with [the explicit selection](search_bindings.lr). An input
setter or a focus call would change that comparison.

For [web-link --wasm](../../cli/web/#emit-webassembly), use step 1 as
the prefix and join steps 3 and 4 for the client. The driver supplies
step 2 on both passes.

To replay emission separately, compile the second unit with C0,
pass B0 through [folding](../../compiler/opt/fold.lr)
and lower with the [WebAssembly 1.0 entry](../../compiler/backends/wasm/).
Discard output on any failure.

## One event per instance

A fresh instance receives an input value, a row count and one label per
row in DOM order. Each count or length is an unsigned two-byte integer,
low byte first. Each string is a byte length followed by that many UTF-8
bytes. Length 65535 denotes a null label. An empty string has length zero.

The query may contain up to 256 bytes. Supply at most 269 labels, each
at most 1024 bytes. One-based handles refer to the input, the result count
and then the rows, in that order. Row getters consume one label each.
A handle is valid only for this invocation.

Success produces one hidden flag per row (0 visible, 1 hidden) followed
by the decimal ASCII match count without a line feed. The host buffers
writes until successful return. Malformed UTF-8, truncated or excess
input and out-of-range sizes trap before any flags are written. On host
failure discard the buffer and keep the static reader available.
