---
name: lyren-frontend
description: Use for the Lyren next parser, tree images, elaboration, type inference, ownership, interpreter or next-dialect generation.
---

# Trace the next-dialect pipeline

Start at the repository root. Follow [project instructions](../../../AGENTS.md).

1. Isolate one minimal source and its expected type or behavior. Identify
   the actual reader. [S0](../../../lyren/.x/spec/s0/), the
   [dependent checker](../../../lyren/compiler/dependent/) and the next dialect
   have distinct entry points. A shared .lyr extension cannot choose one.
2. Inspect [syntax](../../../lyren/syntax/) token spans and tree first. The filter
   takes T for a tree or F for layout. Test a broken sibling, recovery and
   whitespace changes with [syntax replay](../../../tests/compiler/syntax/).
   If the tree is wrong, fix that boundary before type inference.
3. Follow the [checker build order](../../../lyren/elaborate/) or the
   [runnable probe](../../../tests/corpus/README.md#next-dialect-literal-probe).
   The parse filter takes I and returns a binary image. Pass C followed
   by those exact bytes to elaborate. Keep images in files, since shell
   variables cannot preserve NUL. Never feed a printed tree to the loader.
   Check image tags and limits in both [writer](../../../lyren/elaborate/parse.lyr)
   and [reader](../../../lyren/elaborate/tree.lyr) when changing syntax nodes.
4. Trace prelude names, scope, unification, expressions, effects, patterns
   and declarations in that order as needed. Compare a supported valid use,
   an invalid near-neighbor and an incomplete or unsupported fragment.
5. For [evaluation](../../../lyren/interpret/), run checking first. Preserve the
   matching E resolution stream and image. Observe arm choice, moves, cleanup
   order and failures. [Generation](../../../lyren/generate/) independently resolves
   some constructs. Compare emitted S0 execution with the reference only
   on shared supported inputs. Report unsupported paths separately.
6. Rebuild every consumer of changed image or resolution data, including
   editor tools. Update source lists, size limits and test runners together.
   Keep the original observation when reducing a failure.
