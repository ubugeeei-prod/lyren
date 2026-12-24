# Web IDL bindings for a small DOM client

Run `lyren build //std/web:idl` for the generator, or join `idl_scan.lyr`,
`idl_read.lyr`, `idl_emit.lyr` and `idl.lyr` with one extra LF between them
for standalone C0. The executable reads one ASCII Web IDL unit from stdin (up
to 16,384 bytes). On success it writes a Lyren source fragment to stdout and
exits 0. On rejection it writes only `IDL@<zero-based byte offset>: <reason>`
and LF to stdout and traps (status 1). Discard stdout on any failure. No
member is emitted until the entire unit passes. No arguments, filesystem,
JavaScript or Node required.

~~~webidl
partial interface Document {
  Element? getElementById(DOMString id);
};
partial interface Element {
  attribute DOMString? textContent;
  readonly attribute unsigned long childElementCount;
  attribute boolean hidden;
  void remove();
};
~~~

A unit contains one or more `interface` or `partial interface` blocks.
Partial blocks may stand alone. Require braces, member semicolons and a
final semicolon on every block. Spaces, tabs, LF, CR, line comments and
non-nested block comments separate tokens. Reject duplicate primary
interfaces, duplicate members across blocks, inheritance, extended
attributes, overloads and any signature outside the table below.

| Receiver | Member | Type or signature |
| --- | --- | --- |
| Document | getElementById | Element? (DOMString id) |
| Element, Node, HTMLElement | textContent | DOMString or DOMString? |
| Element, HTMLElement | id, className | DOMString |
| Element, HTMLElement | hidden | boolean |
| Element, HTMLElement | childElementCount | unsigned long |
| Element, HTMLElement | remove, click, focus | undefined () or void () |
| HTMLInputElement | value | DOMString |
| HTMLInputElement | checked | boolean |
| HTMLTextAreaElement | value, defaultValue | DOMString |

This is an explicit projection for UI clients. It does not infer the DOM
inheritance graph or check availability in a particular browser. Attributes
may be `readonly`. Only the fixed, case-sensitive names above can cross the
host boundary. Argument spelling is fixed to `id`. Input bytes are never
copied into generated source. Output order follows the generator's tables,
independent of whitespace, comments, block order or member order.
The two spellings of a no-result operation produce identical bindings.

## Select individual accesses

A client that only writes a label takes `//std/web:text_bindings`. It has
[idl_select.lyr](idl_select.lyr) and the
[client's selection](text_bindings.lyr) in place of `idl.lyr`. Feed it the
same Web IDL. This selection is explicit.

Use `begin_projection 0` to read and check all declarations, including
unused ones. Request each binding with `select_binding`, choosing
`operation`, `getter`, `setter` or `both` and the exact receiver and
member names. A second 91-byte table accumulates the union. Asking
for a setter on a readonly attribute or an undeclared member fails
with an `IDL selection` diagnostic before any binding is written.
`emit_projection` emits just the selected wrappers and their types.

## Inspect the live wrappers

Append [idl_reach.lyr](idl_reach.lyr) to the nine C0 core sources in
[compiler order](../../../tests/compiler/core.lyr). Compile this filter
with C0. Feed it an assembled executable source including bindings, host
and client. Reserve the `dom_` function prefix for generated wrappers.

The filter checks the entire unit and follows C0 calls from `main`.
It prints each reachable wrapper once in declaration order, one name
per line. A call in an unused helper does not count. A runtime choice
can keep both branches live. An overloaded name appears if any of its
domains is live. A type error even in dead code produces the ordinary
C0 diagnostic and no names. The filter neither runs the client nor
proves handle lifetime or browser support.

## Generate from the live names

The [web-link command](../../build/web/) runs both passes and checks the
final set of calls. To inspect the intermediate source, follow the steps
below with the same compiler and input files.

For a first build without a selection, use `//std/web:idl_probe`, which ends
with [idl_probe.lyr](idl_probe.lyr). Feed it the complete projected IDL.
The probe emits every declared wrapper with the same signature as the
final binding. Each access traps. No host function is needed at this
stage. Combine these declarations with the client and run the reachability
filter on that source. Supply any other helpers the client uses.

`//std/web:idl_live` has [idl_manifest.lyr](idl_manifest.lyr) and
[idl_live.lyr](idl_live.lyr) in place of the client's explicit selection.
Give it the filter output, one extra LF, then the
original Web IDL. An empty selection starts with just LF. The input
accepts up to 64 names, each up to 63 bytes before LF.
The separate 16,384-byte limit still applies to the declarations.

The generator checks all the IDL, resolves the names through the same
receiver and member tables and emits direct hooks. Extra suffixes, absent
members and readonly writes fail before emission. Duplicates are harmless.
The first line of the manifest is line 1. IDL byte offsets start at the
first byte after the separator.

Replace the probe with the new fragment and compile the client with the
matching host. C0 checks even unused function bodies, so a dead helper
that still names a dropped wrapper will fail this final check.

### Keep signatures for unused helpers

When two entry points share a library, use `//std/web:idl_client`. It ends with
[idl_client.lyr](idl_client.lyr) in place of `idl_live.lyr`. Keep the input
unchanged. The output retains every declared signature. Only selected
accesses name host hooks. Each other access has a trapping body, including
the unused half of a writable attribute.

Run the reachability filter again on the **final assembled source**.
Require exactly the same name list as on the probe pass, in order.
Discard the unit on a mismatch. Repeat both passes when changing the
client, host or IDL. Compile only the source that passed this check.
The generator alone cannot establish that a manifest is current.

The [search fixture](../../../tests/compiler/web/idl/unused.lyr) adds a
helper for editing the input and focusing the row. The test checks that
C0 emits identical B0 with and without that helper. It also omits the
live input getter from a stale manifest and checks that the final list
still contains it.

## Choose the host interface

Finish a selection with `emit_projection api` for shared hooks or
`link_projection api` for one statically named hook per selected access.
Both generate the same typed client interface. The ordinary generator
uses the shared hooks.

The [search handler](search_target.lyr) uses direct hooks because it
reads hundreds of labels per event. Each hook name is the generated
binding name with a `host_` prefix. Its first parameter is the raw u32
handle. Omit the member name argument. For example, the getter calls
`host_dom_input_get_value handle` and the visibility setter calls
`host_dom_html_element_set_hidden (handle, hidden)`. A missing hook
fails compilation. No runtime member string is allocated or compared.
The host still checks handle validity.

## Consumer contract

Concatenate the generated fragment, host definitions with explicit result
types, then the application entry point. Supply only the hooks referenced
by the fragment. The host owns handle lifetime, string conversion and
exception handling. Handles are u32 with zero reserved for null. Wrap live
handles in `dom_document`, `dom_element`, `dom_node`, `dom_html_element`,
`dom_input` or `dom_text_area`.
These are distinct nominal types. The caller supplies the initial document.

* `dom_document_get_element_by_id (document, id)` returns `dom_lookup`,
  either `dom_missing` or `dom_found element`.
* `dom_input_get_value input` returns bytes. The [search selection](search_bindings.lyr)
  reads the input and card text, writes the count and sets link visibility.
  It omits the input setter and focus operation declared in the
  [input projection](../../../tests/compiler/web/idl/search.webidl).
* `dom_input_get_checked input` reads a Boolean. A writable checkbox
  accepts `dom_input_set_checked (input, true)`. The
  [toggle example](../../../tests/compiler/web/idl/toggle_app.lyr)
  needs no text hook. The host must supply a live checkbox handle.
  The input type alone does not identify the control’s HTML subtype.
* The [lab selection](lab_bindings.lyr) uses
  `dom_text_area_get_value` for edits and `dom_text_area_get_default_value`
  for the original example. Both return bytes. Reset can write the live
  value. There is no setter for the default in this selection. The output
  element exposes only setters for nullable text and the class name.
* `dom_element_get_text_content element` returns bytes for DOMString.
  For DOMString? it returns `dom_string`, either `dom_null` or
  `dom_text buffer`. An empty buffer remains distinct from null.
* `dom_element_set_text_content (element, value)` takes the same type.
  Readonly attributes have no setter. Other attribute suffixes are
  `id`, `class_name`, `hidden` and `child_element_count`.
* Setters and operations such as `dom_element_remove element` return
  `dom_done` of type `dom_void`. Substitute the receiver prefix as needed.

For shared hooks the first two arguments are the raw receiver handle and the
exact Web IDL name as bytes. A setter takes the value as a third argument.
Use `js_get_<suffix> (handle, name)` returning the indicated type and
`js_set_<suffix> (handle, name, value)` returning u32.

| Suffix | Lyren type |
| --- | --- |
| string | bytes |
| nullable_string | dom_string |
| boolean | bool |
| unsigned_long | u32 |

`js_lookup (handle, name, id)` takes a bytes id and returns a u32 handle
or zero. `js_call_void (handle, name)` returns u32. The bindings discard
the u32 acknowledgement of setters and void calls. A host must handle
failures before returning. A browser backend still needs to lower these
Lyren types to its own import ABI. Treat the generated member names as
data. Keep the host dispatch restricted to the projected operations.

The reader allocates a 16,385-byte input buffer and a 91-byte table,
plus C0 storage for literals. Rows identify receivers and columns identify
members. Each slot holds the checked signature and readonly flag. The
emitter visits this table in order and has no access to source bytes.
There is no generated-source buffer. As with other stdin filters, a
transport failure while writing can truncate a successful translation.

## Native replay

Fixtures live in [tests/compiler/web/idl](../../../tests/compiler/web/idl/).
From the repository root, pass `ui.webidl` and `reordered.webidl` separately
through the generator. Compare both results byte for byte to
`ui.expected.lyr`. Join the fresh output, `host.lyr` and `app.lyr` with an
extra LF between files. Compile the result with C0 and the native lowerer.
The executable takes empty stdin and prints `MENTBU` followed by LF.
For `plain.webidl`, join the result with just `plain_app.lyr` and expect
`tC!` followed by LF.

In `rejections.txt` each odd line is one complete stdin without the LF.
The next line, including LF, is the entire expected stdout with status 1.
This checks late errors after valid declarations as well as syntax errors,
unsafe names and unsupported features. Replace `app.lyr` with the negative
consumers named in `replay.lyr` to check the generated API at compile time.

For automated Linux x86-64 replay, concatenate these sources in order.
Paths are relative to the repository root.

~~~text
lyren/compiler/backends/native/process.lyr
lyren/compiler/backends/native/host_process.lyr
lyren/build/native/host.lyr
tests/compiler/core.lyr
tests/compiler/native/run.lyr
tests/compiler/native/elf.lyr
tests/compiler/native/bootstrap.lyr
tests/compiler/web/idl/replay.lyr
tests/compiler/web/idl/selection.lyr
tests/compiler/web/idl/reach.lyr
~~~

Use the [native binder and linker](../../../tests/compiler/native/#build)
on the replay unit. The generator and consumers use plain B0.
The native test suite runs this unit after bootstrapping `c3` and `lower3`
in its scratch directory. To repeat it there, run `replay LOWER0 DIR`
from the repository root. The runner builds the generator, compares
output, compiles and executes both consumers, checks the rejection cases
and probes the size limit. Success is silent with status 0.
