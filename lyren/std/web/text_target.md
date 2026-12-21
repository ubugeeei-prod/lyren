# A single text target

The [letter preview](../../../docs/examples/letter_view.lr) selects a
chapter from the same checked Japanese guide as the static page. It
prefixes the first sample with the chapter title as a Lyren comment.
The [adapter](text_target.lr) implements the two selected Web IDL hooks
over the existing byte interface. This example exercises a Wasm client.
It does not yet include the browser event connection.

## Build

1. Build the [Web IDL generator](idl.md) with [idl_select.lr](idl_select.lr)
   and [text_bindings.lr](text_bindings.lr) as the last two files.
   Supply [ui.webidl](../../../tests/compiler/web/idl/ui.webidl) on stdin.
2. Follow the [guide instructions](../doc/README.md#run-the-examples-readers-see)
   through template expansion. Keep the checked guide as a library.
3. Append the generated bindings, the letter preview and `text_target.lr`
   in order. Compile with C0. Pass the B0 through
   [constant folding](../../compiler/opt/fold.lr) and lower with
   [the WebAssembly 1.0 entry](../../compiler/backends/wasm/).
   Check each process status before using its output.

## One selection per instance

The host owns the document and one element with ID `letter-preview`.
Both references expire when the invocation ends. Create a fresh instance
for each selection. Share the compiled module across instances.

* The first read supplies a zero-based chapter index. Zero selects A,
  one selects a and any other byte clears the preview.
* The second read supplies the result of looking up that ID in the
  current document. Zero means absent and one means present. Any other
  value traps. The adapter rejects unexpected IDs, methods and handles.
* Buffer writes for this invocation. After a successful return with a
  present target, decode the complete output as UTF-8 and assign it to
  `textContent` once. Null and empty text both clear this property.
  On a trap, exception or missing element, discard the buffer and leave
  the static content intact.

This protocol supports exactly one lookup and one assignment to a present
target. It cannot carry arbitrary JS objects or multiple DOM mutations.
The [native replay](../../../tests/compiler/doc/view.lr) checks both
Japanese outputs, missing and invalid inputs and repeatable Wasm bytes.
It does not execute the Wasm in a browser.
