# Checked execution programs

These programs realize rows of [execution.jsonl](../execution.jsonl)
with the native toolchain. The [CLI suite](../../../build/tests/executable.lyr)
builds each one with `--profile release` as the `app` member of a
`lyren new` project and checks the exit status and both output streams of
the product. The check covers the host target of each run, Linux x86-64
in CI and arm64 Mach-O on Apple silicon.

| ID | Program | stdin | Status | stdout |
| --- | --- | --- | ---: | --- |
| execution_release | [release.lyr](release.lyr) | byte 1 | 0 | `AB` |
| | | byte 2 or EOF | 1 | `A` |
| execution_shift | [shift.lyr](shift.lyr) | `31` | 0 | `2147483648` |
| | | `32` or `4294967295` | 0 | `I` |

## Bounds

S0 revision 7 traps on a failed bound with status 1 and no diagnostic.
A process fault reaches the suite as status 255. EOF reads index
4294967295. The sentinel Z occupies the arena byte after the two-byte
frame, so a Z in the output would mean the read happened.

## Declared failure

S0 has no shift operator. The suite compiles
[checked_shl](../../../std/num/arithmetic.lyr) from the standard library
before the program, which reads its count from stdin. A count at or
above the width returns `invalid_shift` as data instead of trapping or
reducing the count modulo 32, and the program goes on to print I.
`lyren test //std:spec` covers the boundary values of both directions.

## In the reference evaluator

The programs in [interpret](interpret/) are in the next dialect and run
in the [reference evaluator](../../../interpret/), which
[suite 47](../../../../tests/compiler/execution/) replays against these
rows. [execution_shift](interpret/execution_shift.lyr) gives a checked
operation an input outside its contract, and the evaluator delivers the
failure that the operation declares, after the events before it.
[panic_free_unwrap](interpret/panic_free_unwrap.lyr) takes the payload of
any option without an arm for `none`, which the checker rejects for
coverage, as [panic-free safe code](../../spec/30-execution.md#panic-free-safe-code)
asks of a partial extraction, and
[panic_free_fallback](interpret/panic_free_fallback.lyr) gives a typed
fallback instead, which the checker accepts and the evaluator runs.

## Remaining rows

* `execution_assume` needs an optimizer that consumes assumptions.
* `execution_foreign` and `execution_safe` need a trust manifest and an
  unsafe boundary.
* The other twelve `execution_` rows need the `lyren test --interpret` mode
  of [chapter 30](../../spec/30-execution.md#integrated-mode).
