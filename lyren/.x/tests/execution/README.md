# Checked execution programs

These programs realize rows of [execution.jsonl](../execution.jsonl)
with the native toolchain. The [CLI suite](../../../build/tests/executable.lr)
builds each one as the `app` member of an `lr new` project and checks the
exit status and both output streams of the product.

| ID | Program | Observation |
| --- | --- | --- |
| execution_release | [release.lr](release.lr) | `--profile release`. Index 1 writes AB and exits 0. Index 2 and EOF (index 4294967295) write only A and exit 1. |

S0 revision 7 traps on a failed bound with status 1 and no diagnostic.
A process fault reaches the suite as status 255. The sentinel Z occupies
the arena byte after the two-byte frame, so a Z in the output would mean
the read happened. The check covers the host target of each run, Linux
x86-64 in CI and arm64 Mach-O on Apple silicon.

## Remaining rows

No other row runs yet. Each needs a feature the toolchain lacks.

* `execution_assume` needs an optimizer that consumes assumptions.
* `execution_shift` needs a checked operation with a declared failure.
* `execution_foreign` and `execution_safe` need a trust manifest and an
  unsafe boundary.
* The other twelve rows need the `lr test --interpret` mode of
  [chapter 30](../../spec/30-execution.md#integrated-mode).
