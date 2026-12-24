# A single text target

The [letter preview](../../.x/examples/letter_view.lyr) selects a
chapter from the same checked Japanese guide as the static page. It
prefixes the first sample with the chapter title as a Lyren comment.
The [adapter](text_target.lyr) implements the two selected Web IDL hooks
over the existing byte interface. The [book generator](../../book/preview.lyr)
adds a native selector and an offline browser connection.

## Build

1. Build the [Web IDL generator](idl.md) with [idl_select.lyr](idl_select.lyr)
   and [text_bindings.lyr](text_bindings.lyr) as the last two files.
   Supply [ui.webidl](../../../tests/compiler/web/idl/ui.webidl) on stdin.
2. Follow the [guide instructions](../doc/README.md#run-the-examples-readers-see)
   through template expansion. Keep the checked guide as a library.
3. Append the generated bindings, the letter preview, [text.lyr](text.lyr)
   and `text_target.lyr`
   in order. Compile with C0. Pass the B0 through
   [constant folding](../../compiler/opt/fold.lyr) and lower with
   [the WebAssembly 1.0 entry](../../compiler/backends/wasm/).
   Check each process status before using its output.
4. To package the interactive edition, take a fresh copy of the expanded
   library from step 2. Append `wasm.lyr`, `connection.lyr` and `preview.lyr`
   from [book tooling](../../book/), in that order. Build this
   unit as a native program. Supply the trusted Wasm from step 3 on stdin
   and save stdout as HTML. The packager checks the
   [browser interface](../../book/#browser-module-checks) and
   size limit of 262,144 bytes. The browser validates the instructions.

Open the HTML locally. The chapter links and both examples are available
without scripting. With Wasm enabled, tab to the selector and choose a
chapter using the arrow keys. The preview should announce the new code
and show its Japanese chapter title in a comment. The panel stays hidden
until the first successful render. No network request is needed.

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
The [native replay](../../../tests/compiler/doc/view.lyr) checks both
Japanese outputs, missing and invalid inputs and repeatable Wasm bytes.
A [browser](../../../tests/compiler/browser/) opens the page and changes
the selection.
