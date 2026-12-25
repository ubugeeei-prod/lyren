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

```bash
lyren=$(cat .work/boot-path)
work=$(mktemp -d)
"$lyren" fmt tests/compiler/fmt/sample.in > "$work/once.lyr"
cmp "$work/once.lyr" tests/compiler/fmt/sample.out
"$lyren" fmt "$work/once.lyr" > "$work/twice.lyr"
cmp "$work/once.lyr" "$work/twice.lyr"
```

- The package of a file names its dialect. `--dialect full` or `--dialect s0`
  before the path goes before that. `fmt --blocks` turns the
  sequences of S0 into [blocks](../../../lyren/fmt/blocks.md) and stands in the
  same place. `fmt --write FILE...` lays files out in place, `fmt --check
  FILE...` names those that would change. Never redirect onto the input. For
  broken trees check preservation and unaffected siblings.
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
