# Bootstrap plan

The [B0 interpreter](b0/) runs hand-encoded images. No C0 compiler is included yet. The prototype tests use Node and Python. Neither is a planned dependency of the bootstrap chain.

1. Maintain a small Rust interpreter for an auditable instruction stream B0. Limit the seed to integer operations, checked byte storage, control flow, calls and standard I/O. Require no external crates. Fail on invalid instructions, out-of-bounds accesses and exhausted instruction budgets.
2. Write C0 in a frozen Lyren subset S0. Hand-translate C0 into B0 once. S0 includes first-order functions, explicit types, integers, byte sequences, sums, products, match and local bindings. Use one compilation arena.
3. Run the checked-in B0 image on C0 source. Regenerate B0 and compare it with the checked-in translation. Have C0 emit a static Linux x86-64 ELF directly. Rebuild both outputs using native C0.
4. Build C1 in S0 to introduce polymorphism, borrowing and modules. Use that subset for C2, adding effects, dependent types and a small checking kernel. Extend C3 to paths, universes and the remaining language. Each stage must compile with its predecessor.
5. Build the same sources with two successive compiler generations under pinned inputs. Compare binary output, public types and test results. Audit the original translation independently. A fixed point alone cannot establish trust.

The seed does not contain a Lyren parser, type checker or platform backend. Track the host Rust toolchain as a separate build dependency.

[Related work on compiler bootstrapping](https://rustc-dev-guide.rust-lang.org/building/bootstrapping/intro.html)
