# Pending extension scenarios

[Contracts](../spec/extensions.md). Promote each row into the graph runner
when its profile becomes readable. These rows report no implementation passes.
The rows of M2 run as programs for [Linux](../../../tests/compiler/coda/linux/README.md)
and [macOS](../../../tests/compiler/coda/machine/README.md#programs).

| ID | Setup and observation |
| --- | --- |
| F0.C1 | Take the address of a C export twice and compare. Require equality. A second export with the same body and a distinct symbol has a distinct address. Repeat after optimization. Refuse an internal function, import or IRQ as the operand. |
| F0.C2 | With room 16 and a depth of two including the outer entry, enter through C twice. Use 16 bytes each. Return from the inner call, repeat it and check the outer bytes. A third simultaneous entry traps before writing. |
| F0.C3 | A second thread calling an ordinary callback traps. With `shared`, keep both threads in their entries and check independent frames and the same synchronized instance data. |
| F3.06 | Run the modules of the row below behind each pass of `optimize`, which refuses a mapping so far. Both accesses remain, in their order and with their bytes. |
| M2.01 | Room 8 permits two nested enter 4 operations. The third traps before any guard access. |
| M2.02 | A non-tail recursive cycle with enter 0 cannot use a charge-only bound. A balanced tail loop reuses its frame. |

## Rows with a run

The [runs of flat memory](../../../tests/compiler/coda/graph/flat.txt) have these rows,
unless the last column names another table.
Their lines state the bytes as numbers.

| ID | Setup and observation | Lines |
| --- | --- | --- |
| F0.01 | 65536 pages, store8 at ffffffff succeeds, store16 there traps without modifying the byte. | `top_byte` and `top_half_across` in the [programs for Linux](../../../tests/compiler/coda/linux/flat.txt). No run there sees the memory behind a trap |
| F0.02 | One page, fill at 65536 of length zero succeeds, at 65537 traps. | `fill_nothing_at_end`, `fill_nothing_behind` |
| F0.03 | Data [[0,"01"],[1,"ff"]] gives load16 65281. Moving the latter to 0 fails validation. | `data_touching` in [data.txt](../../../tests/compiler/coda/graph/data.txt), `data_overlaps` in [cases.txt](../../../tests/compiler/coda/graph/cases.txt) |
| F0.04 | Reject empty, odd or uppercase hex, missing memory and 16777217 decoded bytes. | `data_none`, `data_no_bytes`, `data_odd`, `data_uppercase`, `data_no_memory` and `data_many` in cases.txt, and `data_most` for 16777216 |
| F0.05 | Copy three bytes from 0 to 1 in 01020304 gives 01010203. An invalid source preserves all four bytes. | `copy_up_overlapping`, `copy_source_outside`. No run sees the memory behind a trap, so [flat.lyr](../../../tests/compiler/coda/graph/flat.lyr) compares every byte |
| F0.06 | store64 at 1 of 0102030405060708 hex yields load16 at 1 of 0708 hex. | `long_unaligned` |
| F0.07 | Two increments in one library give 1 then 2. Reload gives 1. Reentry sees the current value. | `library_step`, `library_second_call`, `library_reload` and `library_reentry` in [host.txt](../../../tests/compiler/coda/graph/host.txt), for WebAssembly |
| F0.08 | A callback through args violates reach. | `library_reach_args` in host.txt |
| F0.08 | Reject an unresolved import before output. | `import_unresolved` in [runs.txt](../../../tests/compiler/coda/graph/runs.txt), whose module would write a byte first, and `import_uncalled` |
| F0.09 | POSIX exit 257 gives status 1. An invalid argv copy preserves the destination. | `exit_low_bits`, and `bad_index_preserves`, `bad_length_preserves` and `bad_target_preserves` in the [programs for Linux](../../../tests/compiler/coda/linux/imports.txt). A second process shares the memory and reads it behind the trap |
| F0.10 | Wasm32 with one reserved page admits 65535 flat pages and declines 65536. | `wasi_pages_most` and `wasi_pages_many` in [wasi.txt](../../../tests/compiler/coda/graph/wasi.txt) |
| F1.01 | f32 16777216 plus 1 stays 16777216. Multiplying the least subnormal by 1 preserves it. | `fadd_f32` and `least_stays` in [floats.txt](../../../tests/compiler/coda/graph/floats.txt). `fmul_f64` has the least f64 |
| F1.02 | f64 0 divided by 0 gives 7ff8000000000000. A raw round trip preserves 7ff8000000000001. | `fdiv_f64` in [floats.txt](../../../tests/compiler/coda/graph/floats.txt), and `raw_quiet` through memory, an edge and a return. `raw_signalling` has a NaN whose highest fraction bit is 0. In WebAssembly the [engine](../../../tests/compiler/wasm/README.md#execution-in-the-reference-engine) makes another NaN, which the compiled code has to replace |
| F1.03 | Negative zero equals positive zero. NaN differs from itself. Truncating infinity traps. | `feq_f32_zeros`, `feq_f32_nan`, `to_u_f32_i32_infinite` and `to_s_f32_i32_infinite` in [floats.txt](../../../tests/compiler/coda/graph/floats.txt), and the same with f64 and i64 |
| F1.04 | Round toward zero before checking range. As unsigned i32, −0.75 gives 0 and −1 traps. As signed i32, −2147483648.75 gives −2147483648 and −2147483649 traps. As signed i64, 2.75 gives 2. | `to_u_negative_fraction`, `to_u_negative_one`, `to_s_rounds_to_min`, `to_s_below_min` and `to_s_positive_fraction` in [floats.txt](../../../tests/compiler/coda/graph/floats.txt) |
| P2.01 | Call an i32 identity by reference with 7 and observe 7. Reject i64 input or a mismatched tail result. | `ref_identity` in [references.txt](../../../tests/compiler/coda/graph/references.txt), which the suites of all processors for Linux [run as programs](../../../tests/compiler/coda/linux/README.md) too. `ref_i64_input`, `ref_tail_other_results` and `ref_tail_other_type` in [cases.txt](../../../tests/compiler/coda/graph/cases.txt) |
| P2.02 | Reject integer zero as a function and a direct internal reference as a C callback. | `ref_zero`, `ref_long_zero` and `ref_tail_zero` in [cases.txt](../../../tests/compiler/coda/graph/cases.txt). `ref_as_callback` for the input of a C function, and `ref_exported_input` and `ref_exported_result` for an export |
| F3.01 | A joined worker's write is visible. A second join fails. Failed spawn publishes no worker write. | `thread_joined`, `thread_twice`, `thread_handed_twice` and `thread_eighth` in [threads.txt](../../../tests/compiler/coda/graph/threads.txt), for the interpreter. The compilers and the lowerers refuse the module |
| F3.02 | Reject release loads, acquire stores, relaxed fences and release CAS failure. Misaligned atomic writes trap before mutation. | `order_load_release`, `order_store_acquire`, `order_fence_relaxed` and the lines `order_cas_*_release` in [atomic_cases.txt](../../../tests/compiler/coda/graph/atomic_cases.txt). `atomic_store_i16_uneven` and the same with the other forms and widths in [atomics.txt](../../../tests/compiler/coda/graph/atomics.txt). No run there sees the memory behind a trap, so [atomics.lyr](../../../tests/compiler/coda/graph/atomics.lyr) compares every byte. The suites of all processors for Linux [run the lines as programs](../../../tests/compiler/coda/linux/README.md) too |
| F3.03 | Release store then matching acquire load publishes prior bytes. | `thread_published`, `thread_fenced_store`, `thread_fenced_load` and `thread_counted` in [threads.txt](../../../tests/compiler/coda/graph/threads.txt). `thread_hinted`, `thread_glanced`, `thread_fenced_wrong` and `thread_covered` lack one half and race |
| F3.03 | Volatile alone cannot justify a race-free read. | `device_polled` in [runs.txt](../../../tests/compiler/coda/wire/runs.txt) sees the flag in a register and races for the word behind it. `device_joined` joins the writer first and returns. Both are in [flags.coda](../../../tests/compiler/coda/wire/text/flags.coda) |
| F3.04 | Assemble the [register pair](../spec/wire-v2-records.md#device-operands). Check the two byte strings and both flag sets, then disassemble and reassemble. No flat memory or F2 grants. | `device` in [text.txt](../../../tests/compiler/coda/wire/text.txt), whose [module](../../../tests/compiler/coda/wire/device.txt) states the bytes and the flags. `devices` has three mappings and all four widths |
| F3.05 | On that pair use constant offset 1 or 8, a read-only mapping for the store or a forbidden width. Refuse each at the offending instruction with G7, even in a dead block. A missing mapping index in the bytes gives D8. | `device_load_uneven`, `device_load_outside`, `device_read_only`, `device_narrower` and `device_dead_block` in [graphs.txt](../../../tests/compiler/coda/wire/graphs.txt), and `volatile_unmapped` in [cases.txt](../../../tests/compiler/coda/wire/cases.txt) |
| F3.06 | On the [register pair](../spec/wire-v2-records.md#device-operands), with dynamic offset 4 and device bytes `80 01` at offsets 6 and 7, observe one read of 16 bits yielding `0x8001` and one write of the same bytes. With `little` expect `0x0180`. Repeat without a use of the load and with a constant for the store. Both accesses remain. | `device_read`, `device_read_little`, `device_unused` and `device_unused_little` in [runs.txt](../../../tests/compiler/coda/wire/runs.txt), for the interpreter. The other widths have `device_words`, `device_words_big`, `device_wide_store` and `device_byte` |
| F3.07 | For dynamic offsets 1, 6 and `0xffffffff`, trap before any access, even without a model. Offset 4 without a model is inconclusive. | `device_uneven`, `device_outside`, `device_far_outside` and `device_reached` in [runs.txt](../../../tests/compiler/coda/wire/runs.txt) |
| F3.07 | A fault of the device on the first transaction traps without a second transaction. | `device_fault` in [runs.txt](../../../tests/compiler/coda/wire/runs.txt). `device_fault_second` has the fault at the write, and `device_fault_in_thread` in another thread |
