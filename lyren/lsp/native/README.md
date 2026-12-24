# Native Linux LSP host

`lsp` is a standalone x86-64 process. It reads standard input and writes
framed replies directly to standard output. Diagnostics about the transport
go to standard error. Start it by absolute path with no arguments for
ordinary checks. Use a trusted, private workspace tool directory. A
session needs only the fixed sibling executables below, and the five
next-dialect filters only after a client chooses that dialect.

## Stage the tools

The [native workspace builder](../../../.x/workspace.lr) stages the host
and its fourteen filters. Each row goes through C0 and the native file filter
lowerer. All paths in this table are relative to `lyren/`. Both editor
filters start with `lsp/common.lr` and `lsp/response.lr`. For the router
only, insert `compiler/dependent/dialect.lr` between those files. The
next-dialect filters stay out of the tool archive, as the host does, and
`fmt_next` is the [formatter of lr fmt --next](../../fmt/next.lr).
`lsp_check` and `lsp_settle` are the [next-dialect checker](../../elaborate/)
in the order of its README. The builders compile these filters with the
[wide compiler](../../bootstrap/c0/core/README.md#units-with-more-tokens).

| Executable | Concatenation order |
| --- | --- |
| `lsp_server` | router prefix, `lsp/json.lr`, `lsp/docs.lr`, `lsp/tool_reply.lr`, `lsp/hints.lr`, `lsp/next.lr`, `lsp/server.lr` |
| `lsp_render` | shared prefix, [checker sources][checker], `lsp/render.lr` |
| `lsp_parse` | `syntax/arena.lr`, `syntax/tokens.lr`, `syntax/lexer.lr`, `syntax/expressions.lr`, `syntax/groups.lr`, `syntax/clauses.lr`, `syntax/integers.lr`, `elaborate/link.lr`, `elaborate/parse.lr` |
| `lsp_syntax` | `syntax/arena.lr`, `elaborate/tree.lr`, `lsp/query.lr`, `lsp/syntax.lr`, `lsp/verdicts.lr`, `lsp/outline.lr`, `lsp/fixes.lr` |
| `lsp_hover` | `syntax/arena.lr`, `elaborate/tree.lr`, `lsp/query.lr`, `syntax/text.lr`, `syntax/integers.lr`, `syntax/numerals.lr`, `syntax/decimal.lr`, `lsp/literals.lr` |
| `lsp_check` | `syntax/arena.lr`, `elaborate/tree.lr`, then the files up to `main.lr` in the [checker's order](../../elaborate/README.md) |
| `lsp_settle` | the same up to `masks.lr`, then the files up to `settle.lr` in that order |
| `next_groups` | `syntax/arena.lr`, then `tree`, `words`, `print`, `arena`, `scope`, `report`, `groups`, `references`, `components`, `positivity`, `termination` and `recursion` from `elaborate/`, for `lr check --next` alone |
| `next_run`, `next_observe` | the two filters of the [reference evaluator](../../interpret/), for `lr exec --next` alone |
| `fmt_next` | the [syntax sources](../../syntax/) except `syntax/observe.lr`, `fmt/width.lr`, `fmt/next.lr` |
| `check` | [C0 sources](../../bootstrap/c0/core/), `compiler/check_entry.lr` |
| `types` | [C0 sources](../../bootstrap/c0/core/), `compiler/types.lr` |
| `config` | `build/manifest.lr`, `build/config.lr`, `build/config_entry.lr` |
| `configure` | [C0 sources](../../bootstrap/c0/core/), `compiler/build/root.lr` |
| `lint` | `lint/lint.lr` |
| `fmt` | `std/text/utf8.lr`, `fmt/table.lr`, `fmt/align.lr`, `fmt/fmt.lr` |

[checker]: ../../compiler/dependent/README.md#checker-source-order

`config` reads a first-boot manifest. Any other `.config.lr` is an ordinary
module, and the host sends `configure` the packaged `configure.lr`, which
joins `std/build/build.lr`, `compiler/build/host.lr` and
`compiler/build/workspace.lr`, followed by the snapshot, as the
[configuration service](../../compiler/build/#in-the-workspace-driver) does
for `lr check`. Nothing in the module runs.

The host and [test client](../../../tests/compiler/lsp/) are independent
process units. Both use `stage_process` to bind, link and install the
executable with mode 0700. Each unit starts with the same four files.

```text
lyren/compiler/backends/native/process.lr
lyren/compiler/backends/native/host_process.lr
lyren/compiler/backends/native/report_process.lr
lyren/build/native/records.lr
```

Append the following files for `lsp`.

```text
lyren/lsp/native/framing.lr
lyren/lsp/native/documents.lr
lyren/lsp/native/filters.lr
lyren/lsp/native/render.lr
lyren/lsp/native/session.lr
```

For `lsp_tests`, append these files to a fresh copy of the four-file prefix.

```text
tests/compiler/lsp/client.lr
tests/compiler/lsp/documents.lr
tests/compiler/lsp/hover.lr
tests/compiler/lsp/transport.lr
tests/compiler/lsp/facts.lr
tests/compiler/lsp/hints.lr
tests/compiler/lsp/main.lr
```

For `lsp_next_tests`, append `client.lr`, `documents.lr`, the session
helpers in [next_client.lr](../../../tests/compiler/lsp/next_client.lr),
the checker cases in [next_checks.lr](../../../tests/compiler/lsp/next_checks.lr),
the quick fixes in [next_fixes.lr](../../../tests/compiler/lsp/next_fixes.lr)
and [next.lr](../../../tests/compiler/lsp/next.lr) from the same directory
to another copy of the prefix. It opens next-dialect sessions over the same
pipes: the recovery rows of the bars scenarios, a deleted and restored
brace whose selection and symbols match a fresh parse, checker verdicts
across edits and inside string holes, unclosed groups, UTF-16 ranges,
unfinished strings, unsupported characters, each parser limit, the null
queries, formatting, document symbols, folding ranges, selection ranges
and quick fixes. It also feeds `lsp_syntax` verdict lines directly,
malformed ones included.

For `lsp_config_tests`, append `client.lr`, `documents.lr` and
[configs.lr](../../../tests/compiler/lsp/configs.lr) to another copy of the
prefix. It opens a typed module, a broken module, a broken manifest, a
module without a public root and one whose root reaches the prelude's
writes, and compares each notification with what `lr check` reports.
`lsp_tests` itself sits at C0's instruction limit.

The hover cases are a program of their own, `lsp_hover_tests`, since both
together passed C0's instruction limit. Append `client.lr`, `documents.lr`,
`next_client.lr`, the cases in
[next_hover.lr](../../../tests/compiler/lsp/next_hover.lr) and the entry
[hovers.lr](../../../tests/compiler/lsp/hovers.lr) to a third copy of the
prefix. It covers string, byte and numeral hover, the counts of bytes and
scalars, IEEE bits, fixed integer widths and the kept tree of a snapshot
across compaction and closing.

Check that each binding table starts with `LRP4`. Older binders can produce
`LRP2` and leave the scratch and anonymous-file calls as traps. Build the
binder from [the core sources](../../bootstrap/c0/core/) followed by
`lyren/compiler/backends/native/process_entry.lr`. Build the process linker
from `linux_x64.lr` followed by `linux_process.lr` in the same backend.
Both build tools are ordinary native C0 programs. For each concatenated
source, run `bind < unit.lr > unit.lrp` then `link < unit.lrp > executable`.
Check both statuses before installing the executable.

## Launch and test

The CLI dispatches `lr lsp` to operation 16. The
[workspace host](../../build/native/workspace_host.lr) replaces the launcher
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
`"$dir/lsp_config_tests" "$dir"` the same way, which prints
`Configuration LSP tests passed.`, `"$dir/lsp_next_tests" "$dir"`, which prints
`Next-dialect LSP tests passed.`, and `"$dir/lsp_hover_tests" "$dir"`,
which prints `Next-dialect hover tests passed.` For a standalone smoke test, pipe the
following bytes to the installed host.

```
printf 'Content-Length: 46\r\n\r\n{"jsonrpc":"2.0","id":1,"method":"initialize"}' |
  "$dir/lsp"
```

Expect one framed capabilities response and exit zero at EOF.

For a small portable framing check, concatenate `framing.lr` with
`tests/compiler/lsp/frame_probe.lr` and compile with C0 and the ordinary
native lowerer. The probe prints one decimal size and LF per valid frame,
`?` for malformed UTF-8 and exits 1 on malformed framing. Its byte-at-a-time
input shares one instruction budget. Use the Linux process tests for the
8 MiB boundary.

## Opt in to template diagnostics

In a private build, stage the [template checker](../../build/templates/),
its three S0 helpers, `macro-facts`, `macro-stage` and the packaged
[checker entry](../../compiler/dependent/executable.lr) named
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
`status!(ready)` in [labels.lr](../../../tests/compiler/macros/labels.lr)
shows `status : (bool) -> bytes (template at byte 4)`. The highlight
ends before the bang. The host checks the current snapshot on every
request. A rejected expansion has no hover until the error is fixed.

This option adds one helper invocation per hover to look for templates.
For a template unit the helper runs the full checker and returns only
the template signatures. Ordinary bindings in that unit have no hover.
Documents without templates keep their usual S0 or dependent hover,
even with a bang in a comment or string.

For the [session test](../../../tests/compiler/lsp/templates.lr), use
the four-file prefix followed by `client.lr`, `documents.lr`, `hover.lr`
and `templates.lr` from `tests/compiler/lsp/`.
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

The [record store](../../build/native/records.lr) holds packets in an anonymous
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
reason. The native backend's fixed instruction budget still limits the
lifetime of the parent process.
