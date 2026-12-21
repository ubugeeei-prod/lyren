# Compiler boundaries

## Checked S0 occurrences

`types.lr` reuses C0's fragment analysis. Run `lr types FILE` to inspect a
single file without requiring a `main` function or running any user code.
Analysis must succeed for the whole fragment before any facts are emitted.

Each LF-terminated row contains three tab-separated fields in source order.
The first is the zero-based byte offset in the exact input, followed by the
identifier spelling and its checked type. For example, the fragment
`let same : u32 -> u32 = | x -> x` produces

```text
4	same	u32 -> u32
26	x	u32
31	x	u32
```

Bindings and uses have separate rows. Local annotations, inference and
product patterns all use the resolved type at that occurrence. Functions
and payload constructors include the input and result types. A nullary
constructor has its parent type. Type names, keywords and wildcards do
not have rows of their own.

The [LSP](../../lyren/lsp/) queries the same unit for the open snapshot and
converts byte offsets to UTF-16 positions. C0 currently accepts at most
59,999 bytes of non-NUL ASCII source and resolves only the supplied fragment.

## Longer-term compiler boundary

The full compiler remains unimplemented. Its intended responsibilities include

- Consume versioned syntax and resolve names, scoped grammars and overloads.
- Elaborate into explicit terms. Track effects, borrows, linear use and outstanding proof obligations.
- Recheck generated evidence in a small kernel. Exclude unfinished terms from executable output.
- Erase only information proved irrelevant at runtime. Compute layouts and lower to [Plectra](../../plectra/) through one translation layer.
- Publish interface summaries separately from private bodies. Preserve original source locations for tooling.

Plectra must remain usable without any compiler, editor or Lyren standard library import. See the [architecture notes](../../docs/design.md).
