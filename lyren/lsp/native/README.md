# Native Linux LSP host

`lsp` is a standalone x86-64 process. It reads stdin, writes framed replies directly to stdout, and writes transport diagnostics to stderr. Start it by absolute path with no arguments in a trusted, private workspace tool directory. A session needs only the fixed sibling executables below, plus the seven full-dialect filters when a document uses the full dialect. The sibling driver `lyr` selects each document's dialect (unless the client specifies one) and reads files for snapshots [that import](../README.md#imports) (in the full dialect, whenever `lsp_check` stops at an import).

## Stage the tools

The [native workspace builder](../../../.x/workspace.lyr) stages the host and filters through the [wide compiler](../../bootstrap/c0/core/README.md#units-with-more-tokens) and the native file filter lowerer. Paths in the table are relative to `lyren/`; `*.files` lists source files in order. `fmt_next` is the [formatter of `lyr fmt`](../../fmt/next.lyr); `lsp_check` and `lsp_settle` are the [Lyren checker](../../elaborate/) in its README order.

| Executable | Concatenation order |
| --- | --- |
| `lsp_server` | `lsp/server.lyr` and its imported modules |
| `lsp_render` | `lsp/common.lyr`, `lsp/response.lyr`, `lsp/spelling.lyr`, [checker sources][checker], `lsp/render.lyr` |
| `lsp_parse` | `elaborate/parse.files` |
| `lsp_syntax` | `lsp/syntax.files` |
| `lsp_hover` | `lsp/hover.files` |
| `lsp_names` | `lsp/occurrences.files` |
| `lsp_types` | `lsp/pattern_types.files` |
| `lsp_check` | `elaborate/check.files` |
| `lsp_settle` | `elaborate/settle.files` |
| `next_groups` | `elaborate/groups.files`, for `lyr check`, local positivity, stage and missing import errors, dependent imports and pattern edits |
| `next_run`, `next_observe` | `interpret/run.files`, `interpret/observe.files` ([reference evaluator](../../interpret/), `lyr exec` only) |
| `next_collect`, `next_load`, `next_generate`, `next_finish` | `generate/collect.files`, `generate/load.files`, `generate/generate.files`, `generate/finish.files` ([generator](../../generate/), `lyr build` only) |
| `next_module` | `modules/module.files` (S0 module [writer](../../modules/) for tools containing a Lyren module) |
| `fmt_next` | `fmt/next.files` with imported `std` modules; after `--` is one module with [syntax sources](../../syntax/) excluding `syntax/observe.lyr` |
| `check` | [C0 sources](../../bootstrap/c0/core/), `compiler/check_entry.lyr` |
| `types` | [C0 sources](../../bootstrap/c0/core/), `compiler/types.lyr` |
| `configure` | C0 with its [wide limits](../../bootstrap/c0/wide.files), `compiler/build/root.lyr` |
| `lint` | `compiler/steps.lyr`, `lint/lint.lyr` and imported `std` modules |
| `fmt` | `fmt/table.lyr`, `fmt/labels.lyr`, `fmt/lines.lyr`, `fmt/align.lyr`, `fmt/reordering.lyr`, `fmt/spacing/gaps.lyr`, `fmt/spacing/imports.lyr`, `compiler/steps.lyr`, `fmt/tokens.lyr`, `fmt/groups.lyr`, `fmt/blocks.lyr`, `fmt/fmt.lyr` and imported `std` modules |

[checker]: ../../compiler/dependent/README.md#checker-source-order

A `.config.lyr` file is an ordinary module. The host queries `lyr lsp check` on snapshots so the [configuration service](../../compiler/build/#in-the-workspace-driver) reports the same diagnostics as `lyr check` without executing the module.

The host and [test clients](../../../tests/compiler/lsp/) are independent process units bound, linked, and installed with mode `0700` via `stage_process`. Each unit starts with the [record store](../../build/native/records.lyr) and its imported process files, prepended by [join.sh](../../../.x/join.sh).

For `lsp`, append `lyren/lsp/native/` files: `memory.lyr` (whose header `join.sh` moves to the start of the unit), `framing.lyr`, `documents.lyr`, `filters.lyr`, `typed.lyr`, `render.lyr`, and `session.lyr`.

Test binaries append files from `tests/compiler/lsp/` to separate copies of the record-store prefix:

| Binary | Appended sources (`tests/compiler/lsp/`) | Coverage and pass output |
| --- | --- | --- |
| `lsp_tests` | `client.lyr`, `documents.lyr`, `hover.lyr`, `facts.lyr`, `hints.lyr`, `main.lyr` | Framing, EOF, child exit status, synthetic hover facts for UTF-16 locations and malformed rows. Prints `Native LSP tests passed.` |
| `lsp_transport_tests` | `client.lyr`, [transport.lyr](../../../tests/compiler/lsp/transport.lyr) | Malformed JSON/frames, size limits, and 640 long headers (>5 billion host instructions). Prints `LSP transport tests passed.` |
| `lsp_next_tests` | `client.lyr`, `documents.lyr`, [next_client.lyr](../../../tests/compiler/lsp/next_client.lyr), [next_checks.lyr](../../../tests/compiler/lsp/next_checks.lyr), [next_fixes.lyr](../../../tests/compiler/lsp/next_fixes.lyr), [next_warned.lyr](../../../tests/compiler/lsp/next_warned.lyr), [next.lyr](../../../tests/compiler/lsp/next.lyr) | Bars recovery, deleted/restored brace parity, checker verdicts across edits and string holes, unclosed groups, UTF-16 ranges, unfinished strings, unsupported chars, parser limits, null queries, formatting, quick fixes, and direct `lsp_syntax` verdict lines (including malformed ones). |
| `lsp_loan_tests` | `client.lyr`, `documents.lyr`, `next_client.lyr`, [loan_checks.lyr](../../../tests/compiler/lsp/loan_checks.lyr) | Messages for patterns that write or name a part behind a loan. Prints `Loan pattern tests passed.` |
| `lsp_outline_tests` | `client.lyr`, `documents.lyr`, `next_client.lyr`, [document_symbols.lyr](../../../tests/compiler/lsp/document_symbols.lyr), [outline.lyr](../../../tests/compiler/lsp/outline.lyr) | Flat/hierarchical document symbols, folding, selections, and [comment folds](../comment_folds.lyr) across indented comments, complete/unfinished strings, and comments alone. An operator that the body of its own function writes, with and without a type error. |
| `lsp_edit_tests` | `client.lyr`, `documents.lyr`, `next_client.lyr`, [edits.lyr](../../../tests/compiler/lsp/edits.lyr) | Direct `lsp_server` byte-for-byte snapshots: ordered edits, CR+LF split, refused places, 128 KiB limit, 500 edits in one notification. Prints `LSP edit tests passed.` |
| `lsp_config_tests` | `client.lyr`, `documents.lyr`, [configs.lyr](../../../tests/compiler/lsp/configs.lyr) | Valid, broken, no-public-root, and prelude-writing `.config.lyr` modules compared with `lyr check`. Prints `Configuration LSP tests passed.` |
| `lsp_hover_tests` | `client.lyr`, `documents.lyr`, `next_client.lyr`, [next_hover.lyr](../../../tests/compiler/lsp/next_hover.lyr), [hovers.lyr](../../../tests/compiler/lsp/hovers.lyr) | Separate binary to stay under C0's instruction limit. String/byte/numeral hover, byte/scalar counts, IEEE bits, fixed integer widths, kept tree across compaction and closing. |
| `lsp_names_tests` | `client.lyr`, `documents.lyr`, `next_client.lyr`, [type_definition.lyr](../../../tests/compiler/lsp/type_definition.lyr), [renames.lyr](../../../tests/compiler/lsp/renames.lyr), [signature_help.lyr](../../../tests/compiler/lsp/signature_help.lyr), [member_completion.lyr](../../../tests/compiler/lsp/member_completion.lyr), [semantic.lyr](../../../tests/compiler/lsp/semantic.lyr), [names.lyr](../../../tests/compiler/lsp/names.lyr) | Definitions, references, highlights (locals, declarations, operations, imports, signatures, and missing places), and name completion including documents exceeding answer limits. |
| `lsp_types_tests` | `client.lyr`, `documents.lyr`, `next_client.lyr`, `next_hover.lyr`, [pattern_types.lyr](../../../tests/compiler/lsp/pattern_types.lyr) | Pattern-name hints, hover, and applied edits yielding no findings; also null places and post-error edits. Prints `Pattern type tests passed.` |
| `lsp_import_tests` | `client.lyr`, `documents.lyr`, [imports.lyr](../../../tests/compiler/lsp/imports.lyr) | Takes absolute path of a copy of [modules.lyr workspace](../../build/tests/modules/). Unsaved edits, breaking/repairing imported files, new/unsaved docs, `drafts` config changes and dialect switches, and full-dialect sibling module break/repair. |
| `lsp_warm_tests` | `client.lyr`, `documents.lyr`, `next_client.lyr`, [warm_text.lyr](../../../tests/compiler/lsp/warm_text.lyr), [warm.lyr](../../../tests/compiler/lsp/warm.lyr) | Replays [traces.txt](../../../tests/compiler/lsp/traces.txt) and draws extra traces (insert, delete, replace, split, CRLF, non-ASCII, intermediate broken states). Compares warm vs fresh servers byte-for-byte on diagnostics and every dialect request (every place for texts <= 22 bytes, every other place for longer), checks formatting idempotence, and verifies repeated-version edits are ignored. |

Verify each binding table starts with `LRP7` (older binders emit `LRP2`/`LRP4` and leave file calls as traps). Build the binder from [core sources](../../bootstrap/c0/core/) + `lyren/compiler/backends/native/process_entry.lyr`, and the [process linker](../../compiler/backends/native/README.md#compact-linux-programs) from the same backend. Both are native C0 programs. Run `bind < unit.lyr > unit.lrp && link < unit.lrp > executable`, checking both exit statuses before installing.

## Launch and test

The CLI dispatches `lyr lsp` to operation 16. The [workspace host](../../build/native/workspace_host.lyr) exec-replaces the launcher, preserving fds 0, 1, and 2, and never returns on success.

Launch with a normalized absolute path: the host checks `argv[0]` (including leaf `lsp`) and rejects empty, `.`, and `..` components. It relies on the launcher for a trusted directory; it cannot authenticate `argv` or resolve symlinks, and URIs remain opaque.

On Linux, set `dir` to the absolute staging directory without a trailing slash and run tests under the CI timeout:
- `"$dir/lsp_tests" "$dir"`, `"$dir/lsp_outline_tests" "$dir"`, `"$dir/lsp_edit_tests" "$dir"`, `"$dir/lsp_config_tests" "$dir"`, `"$dir/lsp_next_tests" "$dir"`, `"$dir/lsp_hover_tests" "$dir"`, `"$dir/lsp_names_tests" "$dir"`, `"$dir/lsp_types_tests" "$dir"`.
- From the repository root: `"$dir/lsp_warm_tests" "$dir" tests/compiler/lsp/traces.txt` (an optional trailing number draws different traces; mismatches print the edits, request, and both replies).
  After changing the recorded traces, run without a seed and check the totals
  against `warm_lsp_suite` in [hosts.lyr](../../build/tests/hosts.lyr).
  Each ordinary recording also runs with a generated sequence of edits.

Standalone smoke test (expect one framed capabilities response and exit 0 at EOF):

```sh
printf 'Content-Length: 46\r\n\r\n{"jsonrpc":"2.0","id":1,"method":"initialize"}' |
  "$dir/lsp"
```

Portable framing probe: concatenate `framing.lyr` with `tests/compiler/lsp/frame_probe.lyr` and compile with C0 and the ordinary native lowerer. It prints decimal size + LF per valid frame, `?` for malformed UTF-8, and exits 1 on malformed framing. Its byte-at-a-time input shares one instruction budget; use Linux process tests for the 8 MiB boundary.

## Opt-in template diagnostics

In a private build, stage the [template checker](../../build/templates/), its three S0 helpers, `macro-facts`, `macro-stage`, and the packaged [checker entry](../../compiler/dependent/executable.lyr) named `dependent-cli`. Start `lsp` directly by absolute path with `--template-diagnostics` (the standard launcher keeps ordinary checkers).

- `macro-check` handles S0 diagnostics, and runs with `--editor-dependent` for dependent fragments or test suites. The shared dialect scanner skips comments and strings; on either route, a `!` token triggers expansion before declaration checking so literal patterns in templates do not hide typed overloads.
- On the fragment route, success returns `C`; rejection returns a mapped diagnostic (including expected/actual types or candidate signatures); snapshots without `!` return `R` for the ordinary renderer.
- The editor retains the original source; generated positions map back to calls before UTF-16 conversion, while lint and formatting use original source. For label templates, the generated Boolean test checks the supplied name in caller scope (e.g., passing an integer reports `E18` at the call, cleared once replaced with a valid Boolean). Use scalar results in dependent terms.
- Hover on a template declaration or call identifier (e.g., `status!(ready)` in [labels.lyr](../../../tests/compiler/macros/labels.lyr)) shows `status : (bool) -> bytes (template at byte 4)`, highlighting up to `!`. The host rechecks the current snapshot per hover; rejected expansions have no hover. This option adds one helper invocation per hover; template units return only template signatures (ordinary bindings have no hover), while non-template documents keep standard S0 or dependent hover even with `!` in comments/strings.
- Session test: join the record store with `client.lyr`, `documents.lyr`, `hover.lyr`, and [templates.lyr](../../../tests/compiler/lsp/templates.lyr), passing the absolute tool directory as the sole argument.

## Document symbols

Each top-level declaration produces a symbol spanning the declaration and selecting its name (after any scope such as `{pub}`). Kind is syntactic: clauses -> `Function`, `new` -> `Struct`, constructor group -> `Enum`, selection (e.g., `let env.std.default.(default)`) -> `Module`, other values -> `Constant`. Module headers and same-source imports leave the [linked tree](../../elaborate/modules.md) and emit no symbols.

When the client enables [`textDocument.documentSymbol.hierarchicalDocumentSymbolSupport`](https://microsoft.github.io/language-server-protocol/specifications/lsp/3.17/specification/#textDocument_documentSymbol), sums list constructors as `EnumMember` children and records (including parameterized and `new` records) list fields as `Field` children, spanning each member (type/default included) and selecting its name. The [outline](../document_symbols.lyr) reserves slots for top-level bindings before filling the remaining 4,096 symbols with children in source order.

## Call hierarchy

In the full dialect, `textDocument/prepareCallHierarchy` on a top-level function declaration or use returns an item spanning the function and selecting its name. Passing it to `callHierarchy/incomingCalls` or `callHierarchy/outgoingCalls` reports callers or callees in the same open document.

In `let twice := | x -> step (step x)`, both `step` uses appear in `fromRanges` of one outgoing call. The [scope walk](../occurrences.lyr) resolves direct application heads (including pipelines); passing a function as a value adds no edge, and shadowing locals, imported functions, and indirect calls yield no item.

The [filter](../call_hierarchy.lyr) takes `G` (prepare) or `I`/`O` (incoming/outgoing), with tab-separated ID, name start byte offset, end offset (for `I`/`O`), and encoded URI. Stale names or ranges return `null`. Peers follow declaration order; the first 4,096 call sites follow source order per group. Names > 128 bytes and encoded URIs > 4,096 bytes produce no item, keeping names exact and bounding repeated URI space.

## Selections in comments

In a full-dialect document, `textDocument/selectionRange` inside a full-line comment expands from the comment text, to the line from `//`, to the contiguous comment run, then to enclosing syntax. For `///` docs, text starts after all three slashes and indentation. Duplicate ranges are deduplicated. The [comment scanner](../comment_folds.lyr) skips multiline strings and shares line/run boundaries across positions in one request.

## Signature help

In the full dialect, `textDocument/signatureHelp` on a direct call argument returns the signature (advertised as manual invocation). For `let plus : u32 -> u32 -> u32 := | a b -> a + b`, requesting right after the space in `plus 1 ` shows `plus : u32 -> u32 -> u32` with parameter 2 active; right after `1`, parameter 1 is active.

The router sends `J`, request ID, tab, and cursor byte offset. [The name filter](../signature_help.lyr) picks the innermost started application and resolves the function as for go-to-definition. A space or tab after a bare function name selects parameter 1. Only functions declared in the current document with a written arrow type provide signatures; the label keeps original types and names. Each explicit input (including parenthesized function types) is one parameter; braced inputs do not advance the active parameter.

In `1 |> plus 2`, help on `1` activates parameter 2 and on `2` activates parameter 1 because the [pipeline](../../.x/spec/02-language.md#projections-and-pipelines) supplies the last argument. In `(plus 1) 2`, the inner argument has already filled parameter 1 when the cursor reaches `2`. Incomplete trees, shadowing locals, imported functions, positions inside braced arguments, exhausted parameters, S0 files, and configs return `null`.

## Go to type definition

In the full dialect, `textDocument/typeDefinition` resolves a name to its type declaration. Given `let color := (| red | blue)` and `let value : color := red`, definition on `value` selects `value`, while type definition on `value` or `red` selects `color`.

The [name filter](../type_definition.lyr) takes the definition packet with `Z` instead of `D`. It follows the resolved binder to a written annotation or clause-input domain (`box color` targets `box`). A type name selects its own declaration (preserving aliases). The server does not infer missing annotations or open imported files; prelude types, function types, untyped shadowing locals, incomplete trees, and S0 documents return `null`.

## Semantic tokens

In the full dialect, `textDocument/semanticTokens/full` returns resolved names in source order using the [LSP relative format][relative] (UTF-16 line delta, column delta from previous start with column 0 on new lines, length, kind, declaration bit). For `let f := | f -> f`, the first `f` is a function declaration, the second a variable declaration, and the third a variable use: `{"data":[0,4,1,1,1,0,7,1,0,1,0,5,1,0,0]}`.

[The filter](../semantic.lyr) resolves kinds from declarations using the legend order: variable, function, type, constructor (`enumMember`), field label (`property`), module (`namespace`). Unresolved names and single imports of unknown kind keep lexical coloring. S0, configs, and incomplete trees return `null`.

For `textDocument/semanticTokens/range`, the router validates both UTF-16 positions and appends their byte offsets to `T` (tab-separated). Scope resolution still covers the whole document; any name overlapping the half-open range is emitted whole, with the first delta from document start. Empty ranges return no tokens; reversed ranges or positions inside surrogate pairs return invalid request (`-32602`).

When `textDocument.semanticTokens.requests.full.delta` is true, the server advertises `full: { "delta": true }` and full responses may carry a string `resultId`. Clients pass it as `previousResultId` to `textDocument/semanticTokens/full/delta`; missing or mistyped IDs are invalid, and stale IDs receive a full result.

The host caches one result per session, tied to an open document, and diffs the integer arrays by stripping common prefix and suffix (e.g., inserting a leading newline yields `{"resultId":"2","edits":[{"start":0,"deleteCount":1,"data":[1]}]}`; identical arrays yield no edits). Range requests preserve `resultId`; closing the document invalidates it. Because the array depends only on the local tree, unchanged bytes reuse the cached array (issuing a new ID without running the filter). Snapshot replacement retains the previous array for diffing while disabling reuse, even if the new parse yields no tokens or `null`.

Operation 27 sends a byte count, that many bytes of decoded previous ID (0 for full requests or IDs > 10 bytes), and the encoded request ID. On a miss, the host sends `V` and the tree image to `lsp_names`, which emits the array or `null`. Two alternating 512 KiB windows store compact arrays across record compactions; larger arrays travel in full without an ID.

[relative]: https://microsoft.github.io/language-server-protocol/specifications/lsp/3.17/specification/#textDocument_semanticTokens

## Resource and failure behavior

**Framing and UTF-8.** The host reads through CRLF without reading into the next frame, reusing a 512 KiB body window with a 6-byte router prefix. A router child checks UTF-8 before exec; for larger bodies, the parent drains the frame and forks a validator per window, carrying partial scalars across boundaries. The validator skips 4 ASCII bytes at a time only within a window between complete scalars. Invalid UTF-8 takes precedence over router size errors. Failed phase-one edits discard the entire batch.

**Local group checks.** Request `V` of [the settling filter](../../elaborate/settle.lyr)
gives the usual `W` verdict. A leading `G` marks declarations of sums, records or
nominal types. An accepted local tree with a [stage mark](../../elaborate/stages.lyr)
on a `comptime` expression or input also gets `G`. The host consumes this byte
and asks `next_groups` for a positivity or stage error before caching diagnostics.
After local acceptance, request `J` of the [same filter](../../elaborate/modules.md)
returns missing core imports in source order. The host sends these rows to
`lsp_syntax` with request `T`, just as it does for diagnostics from the driver
when another file is needed. Empty rows preserve the checker's warnings.
Documents with syntax repairs skip the check. The [tests](../../../tests/compiler/lsp/next_warned.lyr)
correct each kind of error in an open document.

**Record store and caching.** The [record store](../../build/native/records.lyr) uses an anonymous file with a dense index of 25 offsets (100 bytes) per open document: URI, snapshot, full-dialect tree image, `lyr lsp dialect` result, local diagnostic items or import verdict, type marks, full layout, S0 layout, lint output, S0 check, S0 type rows, joined source, joined tree, completion key, completion result, verified range reply, folding ranges, document symbols, full semantic tokens, a verified pattern edit, the last importer or local proof publication, the import file index and three dependent query results.
- A dependent snapshot with imports uses the S0 check slot for local prelude
  rows. The [router](../snapshots.lyr) chooses one of these checks from the
  source bytes. On a miss the host runs the parser alongside lint. The parser
  writes its image after the request byte in the anonymous input file for
  `next_groups`. Only a successful parse within the 16 MiB image limit
  reaches that filter. The store retains only the rows, including empty ones.
  Operation 29 passes the rows in the diagnostic packet. The
  renderer leaves it unread until the checker has finished with the arena.
  A failed prelude scan leaves only the dependent verdict and lint findings.
- Queries reuse the kept tree image (`lsp_syntax` for folding/selection/quick fixes, `lsp_hover` for hover, `lsp_names` for symbols/names, checker + `lsp_types` for type queries), reparsing per request only when no image exists (e.g., after a parse limit).
- Edits leaving all source bytes unchanged (checked across the full text after the version word, including self-cancelling batches) keep local results and replace only the versioned snapshot. Full trees reuse local `lsp_syntax` items, including empty results and syntax repairs. The host adds the current version and lint findings on each publication. A tree that needs imports retains only the local import verdict. The driver rereads files on each version. Parse failures and missing checker verdicts are retried.
- The first type-inference query caches local-tree marks after checker and settling accept it, sharing them across hints, hovers, and rewrites. When the local check requires imports, the host still asks `lyr lsp joined` for the current source on every query. It reuses a settled tree and marks only after comparing all joined bytes with the previous accepted input. Admission, replacement and undo keep source, tree and marks together. A broken import gets no hints even when a previous result remains available for a later repair.
- A hover and a rewrite can propose the same annotation. After refreshing
  imports, compare the entire edited source with the last successful edit
  for the retained marks. The host still constructs each proposal and reply
  independently. Replacing the joined unit clears its verified edit. A failed
  check leaves no reusable answer for that proposal.
- For undo/redo, the host can retain one previous snapshot on full, ordinary
  S0 or dependent edits. It restores local results only for the same open
  document after a byte-for-byte comparison and applies the new version.
  Dependent edits reuse lint and local prelude rows, even across removal
  and restoration of the last import.
  Diagnostics that read other files still reread them from disk (tested by
  [imports.lyr](../../../tests/compiler/lsp/imports.lyr)). Closing discards
  the saved snapshot. Moving a slot updates its owner.
- For a local proof, the host can also reuse the complete diagnostic
  publication, including type errors and lint findings. A one-byte tag
  distinguishes renderer operations 8 and 29 from each other and from
  importer JSON. The host replaces the signed version after the quoted
  URI on every hit. The tag and reply must fit in the 32 KiB transfer
  window. Failed prelude scans, interrupted checks and template verdicts
  do not populate this cache. See [proof edits](../../../tests/compiler/lsp/main.lyr)
  and [import edits](../../../tests/compiler/lsp/imports.lyr).
- For a changed proof, a completed publication without errors in the same
  mode lets the host send the undo snapshot to the renderer. Lint warnings
  alone are fine. The renderer compares the text on both sides of one
  plain declaration. For a rename, both spellings must be absent elsewhere.
  The checker parses the whole unit and [indexes uses](../../compiler/dependent/groups.lyr)
  in temporary arena space, counting signatures, bodies and constructor names.
  Even a local with the same spelling can cause extra work. The checker visits
  the edited declaration and its transitive users in source order, following
  ordinary dependencies from each. The kernel checks the resulting closure.
  A changed sum, registered evidence, uncertain boundary or lack of scratch
  space brings back the full check. Cursor queries, prelude checks and lint
  still use the whole current text.
- Lint on both dialects, ordinary S0 checks and S0 type rows depend only on the source. Cache successful filter results, including empty ones. The router still selects each occurrence and renders each response. [The edit trace](../../../tests/compiler/lsp/main.lyr) changes one byte, closes another document before undo and reopens the original URI with a different type.
- On dependent sources retain the last nonempty result of each kind from
  [renderer operation 13](../render.lyr). At the same byte, hover and
  definition share the S0 type slot. Highlights share references that include the
  declaration. Uses alone have a separate slot. Inlay hints read all facts
  and the router applies the current range. Every reply uses the current ID.
  To measure reuse, run hover, highlights, definition and references with
  the declaration at `outcome` twice in that order in
  [shared_cache.lyr](../../../tests/dependent/shared_cache.lyr). This takes
  two checks for eight requests. See [query tests](../../../tests/compiler/lsp/main.lyr)
  and [range tests](../../../tests/compiler/lsp/hints.lyr).
- Full-dialect completion retains the last list per snapshot. Compare the exact cursor
  and step-limit fields from the router, then add the new encoded ID to the saved
  result. Only an object with the expected reply prefix is eligible. The host retries
  null replies and discarded proposals. The trial source and repaired tree never
  replace the document or its diagnostic image. See the [cursor, edit and ID
  checks](../../../tests/compiler/lsp/member_completion.lyr).
- Full-dialect folding ranges, document symbols and full semantic tokens
  without deltas each keep one result per snapshot. The symbol hierarchy
  capability is fixed for the session. The host checks the JSON prefix,
  saves just the result and supplies the new ID on a hit. A token range
  carries extra offsets and bypasses the full result in both directions.
  Delta requests still use the [session array](#semantic-tokens). A null
  reply or a snapshot without a retained tree always retries the query.
- Whole-document and [range formatting](../range_format.md) share successful
  layouts per snapshot and dialect. A single record holds the last verified
  selection for this source, keyed by the formatter and both byte offsets.
  The router still validates each request. The host supplies the new request ID
  on a hit. Projection failures and rejected layouts leave no reusable edit.
- A 32 KiB table holds a 1-byte mark per slot (derived from URI length and up to its last 64 bytes); lookup scans marks in memory and verifies the full URI in the record store. Closing swaps in the last entry and its mark.

**Source saves.** Operation 30 visits other open slots checked against
disk. A separate byte per slot keeps the snapshot operation (20, 15 or 18).
With the two handles and undo, this adds 294,920 bytes of fixed storage.
The [driver](../../cli/editor.lyr) accepts `--watch` on `lsp check` and
`lsp unit`. On success it marks direct and transitive filenames in 33 bytes.
An ASCII initial sets byte `1 + initial % 32`. Byte zero forces a retry for
any name. A missing index, failed check or ambiguous saved name also forces a
retry. Collisions only cost another check. Compare the full publication
before writing it to the client and compact between documents as needed.
If the cache cannot hold the previous publication the host sends the result
again. Closing a document moves the last slot's operation with that slot.

**Budgets and compaction.** At request boundaries, the host compacts live records (including images) once discarded bytes reach `live_size + 1 MiB` (temporarily requiring two files). Hard limits: 32,768 open documents, 512 MiB live URIs/snapshots, and a 256 MiB cache budget shared by all cached records (previous-snapshot cache gives way to current results first; images over budget are dropped and reparsed).
- On Darwin arm64, open a full-dialect identity function with an explicit
  `u32 -> u32` signature and an unannotated pattern. Ask for the code
  action at the pattern, then alternate hover and code action four times.
  In seven warm pairs against 3da456a73b the median for the eight repeats
  fell from 452 to 131 ms. The first action took 65 and 66 ms. With the
  body calling an imported identity function, the repeats took 1,011 and
  606 ms. One handle per slot and one for undo add 131,076 bytes.
- Use the CRLF sample from [the range test](../../../tests/compiler/lsp/main.lyr).
  In the full dialect select the second line from character 0 to 8. Repeat
  twelve times, changing numeric IDs. On Darwin arm64 over nine alternating
  process pairs against `94e4e040c5` the median for these repeats fell from
  190 to 77 ms. Startup through the first result took 53 ms in both runs. With
  `let t := (` appended after the CRLF the repeats took 182 and 76 ms.
  The S0 sample from the same test went from 183 to 76 ms. One additional
  handle per slot and one for undo add 131,076 bytes to the fixed index.
- In a full-dialect session without token deltas, open 180 declarations
  separated by blank lines. Each has `let word0 : u32 :=` on one line and
  `  0` on the next, through 179. Request symbols, folds and full tokens
  in that order, then repeat six times with fresh IDs. On Darwin arm64
  with the packed filters, the median of nine alternating pairs for the
  18 repeats went from 199 ms to 129 ms. The first three queries took
  34 ms and 35 ms. The three extra handles cost 384 KiB across the fixed
  index and 12 bytes in the undo record. The shared cache limit is unchanged.
- On Darwin arm64, open 180 blank-line-separated declarations (`let word0 : u32 := 0` through `let word179 : u32 := 179`) and replace the text unchanged 14 times. Median session time over seven alternating runs fell from 269 to 176 ms for S0 and from 359 to 313 ms for full. With 14 S0 hovers at line 0, character 4 instead of edits, it fell from 218 to 172 ms. The three extra handles cost 384 KiB across 32,768 slots and 12 bytes for undo.
- For the full-dialect `changed_types` fixture in [imports.lyr](../../../tests/compiler/lsp/imports.lyr), request the same hint ten more times after the first reply. On Darwin arm64 in seven alternating pairs after warmup against 750527babe, the median for those ten fell from 464 ms (445–514) to 160 ms (150–164). Startup through the first hint took 110 ms in both. With a local identity function, ten repeats took 102 and 103 ms. Two more handles per slot and undo add 262,152 bytes to the fixed index.
- Open the `field_completions` fixture above at `p.` in the full dialect and ask for
  completion at line 1, character 29. On Darwin arm64 over seven alternating pairs
  after warmup against `729828b23b`, twelve more requests with changing numeric IDs
  took 221 ms before and 77 ms after (medians). Startup through the first reply
  took 44 and 45 ms. With `p.naX` and the cursor at character 31, twelve repeats
  took 117 and 80 ms. Alternating between 31 and 30 took 121 and 117 ms. The
  key and result add 262,152 bytes to the fixed index including undo.
- Benchmark (Darwin arm64, 500 one-line declarations, 18.5 KB source, 158 KB image, 50 hovers + 50 quick fixes): 5.9 s reparsing vs 2.1 s reading the kept image (~57 ms vs ~18 ms each).
- On import failure, the host retries type queries with joined files. Rejected type filters discard partial JSON and return an internal error without affecting open documents. [failure_order.lyr](../../elaborate/failure_order.lyr) reuses walk-buffer slots to bound memory while spelling hints.
- Pre-settlement/edit-check cost on a 500–660 line stdlib module: hints took ~160M instructions / 60 ms (mostly one checker run per snapshot regardless of hint count). Pattern-name hover/action edit checks (never run for hints) took ~330M instructions / 130 ms; actions elsewhere stop after the tree.

**Child processes and instruction budget.** Child stdin/stdout use separate anonymous files. The host checks wait status before replying and discards child output over 16 MiB after exit (so transient child storage is not bounded by 16 MiB). Native traps share exit status 1; ordinary checker rejections retain located diagnostics, whereas traps without diagnostic bytes report no specific reason.

When the renderer itself checks a dependent snapshot (operations 8 and 29),
it can stop after starting the JSON reply. On rejection the host discards
those bytes and sends the renderer a supplied error (operation 6) with the
same URI, snapshot and lint results. The client gets a `check` diagnostic
saying `lyr lsp dependent check stopped early` and can edit the document.
This does not retry the proof or identify the cause of the interruption.
Failure to render the supplied error still stops the session.
See [the import tests](../../../tests/compiler/lsp/imports.lyr).

One instruction budget covers the parent session and scales with requested memory: [memory.lyr](memory.lyr) requests 15 MiB (C0's maximum), providing at least 75 billion instructions (~610,000 per Lyren edit, ~430,000 per S0 edit, or ~120,000 / 170,000 edits per session). The transport test's long ASCII header costs ~9 million instructions per request on macOS.
