# Native Linux LSP host

`lsp` is a standalone x86-64 process. It reads standard input and writes
framed replies directly to standard output. Diagnostics about the transport
go to standard error. Start it by absolute path with no arguments for
ordinary checks. Use a trusted, private workspace tool directory. A
session needs only the fixed sibling executables below, and the five
next-dialect filters only after a client chooses that dialect. A snapshot
[that imports](../README.md#imports) also needs the driver `lyren` beside them.

## Stage the tools

The [native workspace builder](../../../.x/workspace.lyr) stages the host
and these filters. Each row goes through the
[wide compiler](../../bootstrap/c0/core/README.md#units-with-more-tokens) and the
native file filter lowerer. All paths in this table are relative to `lyren/`.
`fmt_next` is the [formatter of lyren fmt --next](../../fmt/next.lyr).
`lsp_check` and `lsp_settle` are the [next-dialect checker](../../elaborate/)
in the order of its README.

| Executable | Concatenation order |
| --- | --- |
| `lsp_server` | `lsp/server.lyr` and the modules that it imports |
| `lsp_render` | `lsp/common.lyr`, `lsp/response.lyr`, [checker sources][checker], `lsp/render.lyr` |
| `lsp_parse` | `syntax/arena.lyr`, `syntax/tokens.lyr`, `syntax/lexer.lyr`, `syntax/names.lyr`, `syntax/blocks.lyr`, `syntax/kinds.lyr`, `syntax/expressions.lyr`, `syntax/groups.lyr`, `syntax/clauses.lyr`, `syntax/integers.lyr`, `elaborate/modules.lyr`, `elaborate/link.lyr`, `elaborate/columns.lyr`, `elaborate/arms.lyr`, `elaborate/stages.lyr`, `elaborate/parse.lyr` |
| `lsp_syntax` | `syntax/arena.lyr`, `elaborate/tree.lyr`, `lsp/query.lyr`, `lsp/syntax.lyr`, `lsp/error_tokens.lyr`, `lsp/verdicts.lyr`, `lsp/outline.lyr`, `lsp/fixes.lyr` |
| `lsp_hover` | `syntax/arena.lyr`, `elaborate/tree.lyr`, `lsp/query.lyr`, `syntax/text.lyr`, `syntax/integers.lyr`, `syntax/numerals.lyr`, `syntax/decimal.lyr`, `lsp/literals.lyr` |
| `lsp_check` | `syntax/arena.lyr`, `elaborate/tree.lyr`, then the files up to `main.lyr` in the [checker's order](../../elaborate/README.md) |
| `lsp_settle` | the same up to `masks.lyr`, then the files up to `settle.lyr` in that order |
| `next_groups` | `syntax/arena.lyr`, then `tree`, `words`, `print`, `nodes`, `arena`, `scope`, `report`, `groups`, `references`, `facts`, `steps`, `phases`, `components`, `positivity`, `termination` and `recursion` from `elaborate/`, for `lyren check --next` alone |
| `next_run`, `next_observe` | the two filters of the [reference evaluator](../../interpret/), for `lyren exec --next` alone |
| `next_collect`, `next_generate` | the two filters of the [generator](../../generate/), for `lyren build --next` alone |
| `next_module` | the [writer](../../modules/) of S0 modules, for the build of a tool that has a module of the next dialect |
| `fmt_next` | `fmt/table.lyr`, `fmt/labels.lyr`, `fmt/lines.lyr` and `fmt/align.lyr` with the modules of `std` that they import, then behind `--` as one module `fmt/memory.lyr`, the [syntax sources](../../syntax/) except `syntax/observe.lyr`, `fmt/width.lyr` and `fmt/next.lyr` |
| `check` | [C0 sources](../../bootstrap/c0/core/), `compiler/check_entry.lyr` |
| `types` | [C0 sources](../../bootstrap/c0/core/), `compiler/types.lyr` |
| `configure` | [C0 sources](../../bootstrap/c0/core/), `compiler/build/root.lyr` |
| `lint` | `compiler/steps.lyr`, `lint/lint.lyr` and the modules of `std` that they import |
| `fmt` | `fmt/table.lyr`, `fmt/labels.lyr`, `fmt/lines.lyr`, `fmt/align.lyr`, `fmt/gaps.lyr`, `fmt/imports.lyr`, `compiler/steps.lyr`, `fmt/tokens.lyr`, `fmt/groups.lyr`, `fmt/blocks.lyr`, `fmt/fmt.lyr` and the modules of `std` that they import |

[checker]: ../../compiler/dependent/README.md#checker-source-order

A `.config.lyr` is an ordinary module. The host sends `configure` the
packaged `configure.lyr`, which joins `std/build/build.lyr`,
`compiler/build/host.lyr` and `compiler/build/workspace.lyr`, followed by
the snapshot, as the
[configuration service](../../compiler/build/#in-the-workspace-driver)
does for `lyren check`. Nothing in the module runs.

The host and [test client](../../../tests/compiler/lsp/) are independent
process units. Both use `stage_process` to bind, link and install the
executable with mode 0700. Each unit starts with the
[record store](../../build/native/records.lyr) and the process files that it
imports. [join.sh](../../../.x/join.sh) puts those in front of it.

Append the following files for `lsp`. The header in `memory.lyr` has to open
the unit, in front of all of them. The join moves it there.

```text
lyren/lsp/native/memory.lyr
lyren/lsp/native/framing.lyr
lyren/lsp/native/documents.lyr
lyren/lsp/native/filters.lyr
lyren/lsp/native/render.lyr
lyren/lsp/native/session.lyr
```

For `lsp_tests`, append these files to the record store.

```text
tests/compiler/lsp/client.lyr
tests/compiler/lsp/documents.lyr
tests/compiler/lsp/hover.lyr
tests/compiler/lsp/facts.lyr
tests/compiler/lsp/hints.lyr
tests/compiler/lsp/main.lyr
```

For `lsp_transport_tests`, append `client.lyr` and
[transport.lyr](../../../tests/compiler/lsp/transport.lyr) to another copy of
the prefix. It sends malformed JSON, malformed frames, messages at the size
limits and a session that takes more than five billion instructions of the
host. It prints `LSP transport tests passed.`

For `lsp_next_tests`, append `client.lyr`, `documents.lyr`, the session
helpers in [next_client.lyr](../../../tests/compiler/lsp/next_client.lyr),
the checker cases in [next_checks.lyr](../../../tests/compiler/lsp/next_checks.lyr),
the quick fixes in [next_fixes.lyr](../../../tests/compiler/lsp/next_fixes.lyr)
and [next.lyr](../../../tests/compiler/lsp/next.lyr) from the same directory
to another copy of the prefix. It opens next-dialect sessions over the same
pipes: the recovery rows of the bars scenarios, a deleted and restored
brace whose selection and symbols match a fresh parse, checker verdicts
across edits and inside string holes, unclosed groups, UTF-16 ranges,
unfinished strings, unsupported characters, each parser limit, the null
queries, formatting, document symbols, folding ranges, selection ranges
and quick fixes. It also feeds `lsp_syntax` verdict lines directly,
malformed ones included.

For `lsp_edit_tests`, append `client.lyr`, `documents.lyr`, `next_client.lyr`
and [edits.lyr](../../../tests/compiler/lsp/edits.lyr) to another copy of the
prefix. It starts `lsp_server` without the host and compares every byte of
the snapshot that a notification leads to: edits in order, a CR and an LF
that come together, refused places, the bound of 128 KiB and 500 edits in one
notification.

For `lsp_config_tests`, append `client.lyr`, `documents.lyr` and
[configs.lyr](../../../tests/compiler/lsp/configs.lyr) to another copy of the
prefix. It opens a module, a broken one, one without a public root and one
whose root reaches the prelude's writes, and compares each notification
with what `lyren check` reports.

The hover cases are a program of their own, `lsp_hover_tests`, since both
together passed C0's instruction limit. Append `client.lyr`, `documents.lyr`,
`next_client.lyr`, the cases in
[next_hover.lyr](../../../tests/compiler/lsp/next_hover.lyr) and the entry
[hovers.lyr](../../../tests/compiler/lsp/hovers.lyr) to a third copy of the
prefix. It covers string, byte and numeral hover, the counts of bytes and
scalars, IEEE bits, fixed integer widths and the kept tree of a snapshot
across compaction and closing.

For `lsp_import_tests`, append `client.lyr`, `documents.lyr` and
[imports.lyr](../../../tests/compiler/lsp/imports.lyr) to another copy of the
prefix. Its second argument is the absolute path of a copy of
[the workspace of modules.lyr](../../build/tests/modules/). It edits a program
there without saving it, breaks and repairs a file that the program imports, and
opens a new file and a document without a file.

`lsp_warm_tests` compares a server that has followed edits with a fresh one
that opens the last text. Append `client.lyr`, `documents.lyr`,
`next_client.lyr`, the texts and edits in
[warm_text.lyr](../../../tests/compiler/lsp/warm_text.lyr) and the comparison in
[warm.lyr](../../../tests/compiler/lsp/warm.lyr) to a fourth copy of the prefix.
For each dialect it replays the recorded traces in
[traces.txt](../../../tests/compiler/lsp/traces.txt) and draws one more after
each. The drawn edits insert, delete, replace and split lines, with CRLF and
characters outside ASCII, and leave broken text in the middle. Then both
servers must publish the same diagnostics and send the same replies to every
request that the dialect knows, byte for byte. A text of at most 22 bytes gets
every question at every place, and a longer one gets one of them at every other
place. Last, the warm server formats each text and takes its own answer as an
edit, which must leave nothing to format. As a control one edit repeats its
version. The server ignores it, and every kind of request must show the old
text.

Check that each binding table starts with `LRP4`. Older binders can produce
`LRP2` and leave the scratch and anonymous-file calls as traps. Build the
binder from [the core sources](../../bootstrap/c0/core/) followed by
`lyren/compiler/backends/native/process_entry.lyr`. Build the
[process linker](../../compiler/backends/native/README.md#compact-linux-programs)
of the same backend.
Both build tools are ordinary native C0 programs. For each concatenated
source, run `bind < unit.lyr > unit.lrp` then `link < unit.lrp > executable`.
Check both statuses before installing the executable.

## Launch and test

The CLI dispatches `lyren lsp` to operation 16. The
[workspace host](../../build/native/workspace_host.lyr) replaces the launcher
process and preserves descriptors 0, 1 and 2. A successful exec never returns.

Launch with a normalized absolute path. The host checks the spelling of
`argv[0]`, including the leaf `lsp`, and rejects empty, dot and parent
components. This relies on the launcher to choose a trusted directory.
It cannot authenticate argv or resolve symlinks. URIs stay opaque.

On Linux, set `dir` to the absolute staging directory without a trailing
slash. Run `"$dir/lsp_tests" "$dir"` under the CI job's timeout. Success
prints `Native LSP tests passed.` and exits zero. The client leaves stdin
open while awaiting each reply, checks framing and EOF, and checks the
child exit status. It also sends synthetic hover facts directly to the
two filters to test UTF-16 locations and malformed rows. Run
`"$dir/lsp_edit_tests" "$dir"`, which prints `LSP edit tests passed.`, and
`"$dir/lsp_config_tests" "$dir"` the same way, which prints
`Configuration LSP tests passed.`, `"$dir/lsp_next_tests" "$dir"`, which prints
`Next-dialect LSP tests passed.`, and `"$dir/lsp_hover_tests" "$dir"`,
which prints `Next-dialect hover tests passed.` From the root of the
repository, `"$dir/lsp_warm_tests" "$dir" tests/compiler/lsp/traces.txt`
prints how many traces, edits and answers it compared. A number after the
path draws other traces. If two replies differ, the program prints the edits,
the request and both replies.

For a standalone smoke test, pipe the following bytes to the installed host.

```
printf 'Content-Length: 46\r\n\r\n{"jsonrpc":"2.0","id":1,"method":"initialize"}' |
  "$dir/lsp"
```

Expect one framed capabilities response and exit zero at EOF.

For a small portable framing check, concatenate `framing.lyr` with
`tests/compiler/lsp/frame_probe.lyr` and compile with C0 and the ordinary
native lowerer. The probe prints one decimal size and LF per valid frame,
`?` for malformed UTF-8 and exits 1 on malformed framing. Its byte-at-a-time
input shares one instruction budget. Use the Linux process tests for the
8 MiB boundary.

## Opt in to template diagnostics

In a private build, stage the [template checker](../../build/templates/),
its three S0 helpers, `macro-facts`, `macro-stage` and the packaged
[checker entry](../../compiler/dependent/executable.lyr) named
`dependent-cli`. Start the host directly
with its absolute path and one argument, `--template-diagnostics`.
The standard workspace launcher keeps its ordinary checkers.

In this mode `macro-check` handles S0 diagnostics. For a dependent
fragment or test suite the host starts it with `--editor-dependent`.
The shared dialect scanner skips comments and strings. On either route,
a bang token triggers expansion before choosing the declaration checker.
This keeps literal patterns in a template from hiding typed overloads.
On the fragment route the reply is C after a successful check.
A rejection carries a mapped diagnostic, including expected and actual
types or candidate signatures when the checker reports them. Snapshots
without a bang on this route return R for the ordinary renderer.

The editor retains the original document. The checker maps generated
positions to calls before the renderer computes the UTF-16 range.
Lint and formatting still use the original source. For label templates, the
generated Boolean test checks the supplied name in the caller's scope.
Passing an integer reports E18 at the call. Replacing the argument with
a valid Boolean clears the error on the next document version. Use
scalar results in dependent terms.

Hover over the identifier in a template declaration or call. For example,
`status!(ready)` in [labels.lyr](../../../tests/compiler/macros/labels.lyr)
shows `status : (bool) -> bytes (template at byte 4)`. The highlight
ends before the bang. The host checks the current snapshot on every
request. A rejected expansion has no hover until the error is fixed.

This option adds one helper invocation per hover to look for templates.
For a template unit the helper runs the full checker and returns only
the template signatures. Ordinary bindings in that unit have no hover.
Documents without templates keep their usual S0 or dependent hover,
even with a bang in a comment or string.

For the [session test](../../../tests/compiler/lsp/templates.lyr), join the
record store with `client.lyr`, `documents.lyr`, `hover.lyr` and
`templates.lyr` from `tests/compiler/lsp/`.
Pass the absolute tool directory as the only argument. The client
checks the default and opt-in sessions over pipes, including diagnostics
and recovery after incremental edits.

## Resource and failure behavior

The host reads through CRLF without reading into the next frame. It reuses
a 256 KiB body window with six bytes of router prefix. A router child checks
UTF-8 before exec. For larger bodies the parent drains the entire frame
and forks a validator per window, retaining any partial scalar. Invalid
UTF-8 takes precedence over the router's size error. A failed phase-one
edit discards the whole batch.

The [record store](../../build/native/records.lyr) holds packets in an anonymous
file. The dense index retains three offsets per open document: its URI, its
snapshot and, for a next-dialect snapshot that parsed, the tree image that
`lsp_parse` wrote for its diagnostics. Outline, selection and quick fix
requests send that image to `lsp_syntax`, and hover requests to
`lsp_hover`, instead of parsing the same snapshot again, and only a
snapshot without one, as after a parse limit, parses per request. A new snapshot drops the image of the old one. Lookup
compares URI bytes linearly. Closing swaps in the last entry. At a request
boundary the host copies only live records, images included, when
discarded data reaches the live size plus 1 MiB. The index holds 32,768
documents and the host stops above 512 MiB of live URIs and snapshots.
Images are a cache with a budget of 256 MiB of their own, so an image past
it is not kept and its queries parse again. Compaction temporarily needs
both files.

On a source of 500 one-line declarations (18.5 KB, a 158 KB image), 50
hovers and 50 quick fix requests took 5.9 s on Darwin arm64 when each
parsed and 2.1 s when each read the kept image, about 57 and 18 ms apiece.

Child input and output use separate anonymous files. The host checks the
wait status before publishing a reply. It discards output over 16 MiB after
the child exits, so that limit does not bound transient child storage.
Native traps share status 1. Ordinary checker rejections retain their
located diagnostic, while a trap without diagnostic bytes has no specific
reason.

One instruction budget lasts the parent process for a whole session. It grows
with the memory of a program, so [memory.lyr](memory.lyr) asks for 15 MiB, the
most that C0 allows. That brings 75 billion instructions. An edit takes about
610,000 of them in the next dialect and 430,000 in S0, so a session ends after
some 120,000 or 170,000 edits. A header line costs about 1,800 for each byte.
