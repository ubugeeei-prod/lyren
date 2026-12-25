# Next-dialect lowering to Coda Wire v1

Suite 75 tests [`next_coda`](../../../../lyren/coda/README.md) end-to-end.

1. Every program in [programs.txt](programs.txt) runs through `lsp_parse` (`I`),
   `lsp_check` (`M`), `lsp_settle` (`C`), `next_coda`, and `//coda/graph:verify`. Its
   `main` value in `//coda/graph:evaluate` is compared directly against the Lyren
   reference evaluator (`next_run` + `next_observe`).
2. Every row in [cases.txt](cases.txt) is checked in `//coda/graph:evaluate`, after
   `//coda/graph:optimize` (re-verified with `//coda/graph:verify`), after
   `//coda/graph:halves`, which writes it without an `i64` for processors of 32 bits,
   and in compiled WebAssembly (`//coda/graph:compile` + the Wasm reference engine).
3. Selected cases are wrapped with [`wrap.lyr`](../machine/wrap.lyr), lowered
   to standalone Linux x86-64 binaries with `//coda/targets:x64_linux`, executed
   natively, and compared with `//coda/graph:evaluate`.
4. Every program in [entry_programs.txt](entry_programs.txt) runs through
   `next_coda` Program mode (`P`), `//coda/graph:verify`, `//coda/graph:optimize` (`all`),
   `//coda/graph:verify`, and `//coda/targets:x64_linux`, executes natively, and compares
   exact stdout against the Lyren reference evaluator. Missing or non-unit
   `main` entries are verified to refuse with `unsupported entry@<offset>`, and a
   `main` that may fail with `unsupported effects@<offset>`. A unit with a cell
   refuses with `unsupported memory@<offset>`: the native runs of `fill` show the end
   of that memory.
5. Every module in [refusals.txt](refusals.txt) is accepted by `lsp_settle` and
   refused cleanly by `next_coda` with exit 1 and the expected verdict and
   source offset.
6. The `semantics_shift` negative control mutates `next_coda` to drop the
   dynamic shift count guard (`ir_end_switch` -> `ir_end_jump`) and verifies
   that `shift_left 1 32` stops trapping and returns `1` instead, confirming
   that the test detects a missing shift guard.
