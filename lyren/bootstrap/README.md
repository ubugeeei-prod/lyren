# Bootstrap plan

The [B0 interpreter](b0/) runs hand-encoded images. Its Linux x86-64 executable uses no_std and links statically without libc, CRT objects or an allocator. Future native stages inherit the [distribution contract](../../docs/contracts.md). The [C0 core](c0/core/) rebuilds its own B0 image from Lyren source. The prototype tests use Node and Python. Neither is a planned dependency of the bootstrap chain.

1. Maintain a small [MLIR interpreter](b0/mlir/) for an auditable instruction stream B0. Limit the seed to integer operations, checked byte storage, control flow, calls and standard I/O. Require no external crates. Fail on invalid instructions, out-of-bounds accesses and exhausted instruction budgets.
2. Write C0 in the [S0 revision 5 subset](s0/). Hand-translate C0 into B0 once. S0 includes first-order functions, explicit types, integers, byte sequences, sums, products, match and local bindings. Use one compilation arena.
3. Run the checked-in B0 image on C0 source. Regenerate B0 and compare it with the checked-in translation. Have C0 emit a static Linux x86-64 ELF directly. Rebuild both outputs using native C0.
4. Build C1 in S0 to introduce polymorphism, borrowing and modules. Use that subset for C2, adding effects, dependent types and a small checking kernel. Extend C3 to paths, universes and the remaining language. Each stage must compile with its predecessor.
5. Build the same sources with two successive compiler generations under pinned inputs. Compare binary output, public types and test results. Audit the original translation independently. A fixed point alone cannot establish trust.

The seed does not contain a Lyren parser, type checker or platform backend. Track the host Rust toolchain as a separate build dependency.

[Related work on compiler bootstrapping](https://rustc-dev-guide.rust-lang.org/building/bootstrapping/intro.html)

## Moving the toolchain to Lyren

Use Lyren for new language tools. Rust still hosts the reference VM, CLI process adapter and tests. Build it directly with rustc. Keep parsing,
type checking, code generation and build policy in Lyren. The first compiler
will read bytes on stdin and emit an image on stdout. The seed cannot invoke
a shell or open arbitrary files from B0.

Keep each original observation until its replacement reproduces it from a
fresh path. Record disagreements, unsupported cases and negative controls.
Remove the old implementation and its runtime dependency in the same change
that switches the last consumer.

| Work | Current files | Required comparison |
| --- | --- | --- |
| #24 | .x/audit.py, tests/{run.py,reference.py,literals.mjs} | Case identities, acceptance, diagnostics, malformed input and unsupported outcomes |
| #25 | tests/{build_model,compat}.py | Edits, cold and warm results, eviction and compatibility decisions |
| #26 | plectra/{bench,cli,core,session,test,examples/rpn}.mjs | Standalone checks, exact poly.wasm, cache traces and benchmark inputs |
| #27 | lyren/tooling/{document,test}.mjs | Incremental and fresh text, recovery, versions and formatting |
| #28 | .x/{check,replay}.sh | Full suite from two paths with different environments and failure propagation |
| #34 | docs/book/language-design.html | Offline navigation, anchors and searchable rule index without embedded scripts |

The starting inventory is five Python files, nine JavaScript modules and
two shell scripts, plus the book's embedded JavaScript. Count executable
content as well as extensions. Once C0 can rebuild itself, port the seed to
Lyren (#29). Publish the machine-level starting artifact, its provenance,
and a reconstruction from independently checked sources. A successful
self-build alone cannot vouch for that first artifact.
