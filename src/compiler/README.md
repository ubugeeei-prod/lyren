# Compiler boundaries

This directory reserves the compiler boundary. The compiler is unimplemented.

- Consume versioned syntax and resolve names, scoped grammars and overloads.
- Elaborate into explicit terms. Track effects, borrows, linear use and outstanding proof obligations.
- Recheck generated evidence in a small kernel. Exclude unfinished terms from executable output.
- Erase only information proved irrelevant at runtime. Compute layouts and lower to [Plectra](../ir/) through one translation layer.
- Publish interface summaries separately from private bodies. Preserve original source locations for tooling.

Plectra must remain usable without any compiler, editor or Lyren standard library import. See the [architecture notes](../../docs/design.md).
