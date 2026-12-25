# Next-dialect lowering to Coda Wire v1

Suite 75 tests [`next_coda`](../../../../lyren/coda/README.md) end-to-end.

1. Every program in [programs.txt](programs.txt) runs through `lsp_parse` (`I`),
   `lsp_check` (`M`), `lsp_settle` (`C`), `next_coda`, and `//coda:verify`. Its
   `main` value in `//coda:evaluate` is compared directly against the Lyren
   reference evaluator (`next_run` + `next_observe`).
2. Every row in [cases.txt](cases.txt) is checked in `//coda:evaluate`, after
   `//coda:optimize` (re-verified with `//coda:verify`), and in compiled
   WebAssembly (`//coda:compile` + the Wasm reference engine).
3. Selected cases are wrapped with [`wrap.lyr`](../machine/wrap.lyr), lowered
   to standalone Linux x86-64 binaries with `//coda:program_x64`, executed
   natively, and compared with `//coda:evaluate`.
4. Every program in [entry_programs.txt](entry_programs.txt) runs through
   `next_coda` Program mode (`P`), `//coda:verify`, `//coda:optimize` (`all`),
   `//coda:verify`, and `//coda:x64_linux`, executes natively, and compares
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
