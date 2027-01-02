---
name: lyren-editor
description: Use for Lyren formatting, lint, LSP, document edits, recovery, byte offsets, UTF-16 ranges, diagnostics or code navigation.
---

# Check editor and formatting behavior

Start at the repository root. Follow [project instructions](../../../AGENTS.md).

Read [LSP behavior](../../../lyren/lsp/), [document ownership](../../../lyren/document/)
and [formatters](../../../lyren/fmt/). The one-declaration line model is a
separate fragment. Trace which parser and packed filter actually runs.
Rebuild the CLI after editing a packed tool. Check both formatting passes.

After [bootstrapping the workspace](../lyren-workspace/SKILL.md), run this
in Bash on macOS or Linux. The [sample](../../../tests/compiler/fmt/) uses
S0 by default. Format a standalone copy twice for `sample.out`.
Each comparison should succeed silently. If one fails, inspect the first
difference against the fixture for that dialect.

```bash
(
set -eu
lyr=$(cat .work/boot-path)
work=$(mktemp -d)
trap 'rm -rf "$work"' EXIT
"$lyr" fmt tests/compiler/fmt/sample.in > "$work/default.lyr"
cmp "$work/default.lyr" tests/compiler/fmt/sample.s0
"$lyr" fmt --dialect s0 "$work/default.lyr" > "$work/again.lyr"
cmp "$work/default.lyr" "$work/again.lyr"
cp tests/compiler/fmt/sample.in "$work/input.lyr"
"$lyr" fmt "$work/input.lyr" > "$work/once.lyr"
cmp "$work/once.lyr" tests/compiler/fmt/sample.out
"$lyr" fmt "$work/once.lyr" > "$work/twice.lyr"
cmp "$work/once.lyr" "$work/twice.lyr"
)
```

- The formatter uses Lyren by default. Use `--dialect s0` before the path
  to format a loose bootstrap file. `fmt --blocks` turns the
  sequences of S0 into [blocks](../../../lyren/fmt/blocks.md) and stands in the
  same place. `fmt --write FILE...` lays files out in place, `fmt --check
  FILE...` names those that would change. Without a FILE they take the whole
  workspace but for the fixtures in `verbatim` of its root, with the programs in
  raw texts that `embedded` names there. Never redirect onto the input. For broken trees check preservation and unaffected siblings.
- LSP Content-Length counts UTF-8 bytes. Positions use zero-based UTF-16
  code units. Test ASCII, a supplementary scalar, a combining mark and CRLF.
  Apply edits in notification order. A stale version or invalid range must
  leave the previous snapshot intact. Compare incremental results with
  reopening the final bytes. Close and check diagnostics are cleared.
- Test unsaved buffers, shadowing, scoped declarations and incomplete
  source. Pin diagnostics and hover to a single revision. Keep completion,
  formatting and configuration inspection free of project execution.
- Pair [formatter checks](../../../tests/compiler/fmt/) with [document cases](../../../lyren/document/tests/),
  [syntax cases](../../../tests/compiler/syntax/) and [LSP tests](../../../tests/compiler/lsp/).
  Use the bootstrap job when the packed protocol changes.
