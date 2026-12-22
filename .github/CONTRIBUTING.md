# Lyren’s code quality standard

**Beauty and readability are required for every change.** Fix clarity
problems before merging, even when the program runs and every test passes.

This standard covers the bootstrap and MLIR, the compiler and standard
library, tooling, tests, examples, generated output and the experience of
using Lyren.

Before merging, read the full diff in context. Follow one successful path
and one failure path where applicable. Revise any part that forces the
reader to guess why it works. In the pull request, explain a design
choice that helps the reader and share what you verified.

## Breaking changes during pre-alpha

Choose the clearest sound design even when it breaks earlier drafts.
Backward compatibility is optional during pre-alpha. Replace superseded
syntax, APIs and internal formats directly. Avoid parallel spellings,
edition switches, compatibility shims and migration tools whose only
purpose is to keep an old draft working.

Update affected in-tree consumers, examples, specifications and tests
together. Keep regression cases for distinctions that still matter.
Stage labels describe implementation progress. They do not promise future
support. Keep the bootstrap reproducible and invalidate stale artifacts
when their interpretation changes. Revisit compatibility before declaring
a stable interface.

## Review the design

- **Structure.** Give each definition one job. Keep a rule in one place
  and arrange the code so a reader can follow data from input to result.
- **Names and types.** Use explicit identifiers from the domain, such as
  `byte_offset` and `display_column`. Use distinct types when the compiler
  should catch a mix-up.
- **Effects and failures.** Keep reads, writes and mutations in visible
  order. At each failure, make clear what has already happened, what the
  caller learns and whether any partial output escapes.
- **Cost.** Make allocations, copies and repeated scans easy to spot. A
  short expression can still rescan the whole input for every token.
- **Comments.** Explain invariants. A UTF-8 decoder keeps the starting
  offset because even a bad continuation byte must be reported at the
  start of the sequence.

## Let the patterns carry the rule

Prefer clause patterns when they can express the cases directly.
Binding the input just to match it again hides the rule.

```lr
// lint: width=88
let is_empty :=
  | (0 : u32)        -> true
  | (_ : u32)        -> false
  | (buffer : bytes) -> is_empty (size buffer)

let main :=
  | (_ : u32) -> (
    let name := "Lyren";
    match is_empty name with
      | true  -> 0
      | false -> write (get (name, 0))
  )
```

This program writes `L`. [Overload a name](../lyren/compiler/clauses/README.md)
only when it means the same thing at each call site. Here, the static
argument type selects the clauses for a buffer or a byte count. The
buffer clause delegates to the same zero test.

In `main`, `match` guards the first byte access. Binding `name` makes it
clear that we check and read the same buffer. Keep meaningful intermediate
values and make the order of low-level I/O explicit. Cut chains of `let`
bindings that merely pass a result along.

## Make the shape visible

- Keep each file at **666 lines or fewer**. Count blank lines, comments
  and a final line without a newline. This repository's own
  [lint rule](../.x/lint/lines.lr) reports L7 in `lr run check`, and the
  native tooling suite checks every tracked file. Split along
  responsibilities while a reader can still follow each part on its own.
  Keep the whitespace and examples that make the code readable.
- Leave one blank line between top-level `let` declarations. Put clauses,
  constructors and `match` arms on separate lines. Indent and align sibling
  bars. Align arrows within short groups.
- Keep parentheses and matches shallow.
  [Source lint](../lyren/tooling/README.md#source-lint) warns at the fourth
  nested parenthesis in an expression (L1) and the fourth nested `match`
  at increasing indentation (L2).
- Aim for **88 columns** of code. Break long calls at argument boundaries.
  Keep a line intact when wrapping would change exact bytes in a fixture.
- L6 is opt-in. Put `// lint: width=88` exactly on the first line to enable
  it. It warns on code beyond byte column 88. Comments, quoted text and
  trailing whitespace alone do not trigger it.

## Read what ships

- Name tests for the behavior they check. Keep inputs and expected results
  together so readers can see why a boundary case matters.
- Run examples as written. Teach the idiom you want readers to copy.
- Inspect generated output alongside its generator. Keep emitted source
  legible and make changes to exact bytes easy to trace to their cause.
- Read commands, help and diagnostics as a developer using them. Can you
  find the right command, locate a failure and tell what to do next?

## Use new language features in the tools

When a feature becomes executable in the workspace driver, look for a
tool that implements the same idea by hand. Replace the workaround when
the feature makes the rule clearer. Exercise that path with the current
`lr`, compare observable output and check the cost on large inputs.
Keep the bootstrap path reproducible and document any remaining stage
restriction at the point where it matters.
