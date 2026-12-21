# Specification and corpus report

Run `"$work/runner" "$work" --verify` separately to check fixtures. Run the
full adapter on the same checkout, without a prefix, portable filter or
verification output. Exit 2 means unsupported cases remain. Preserve any
other nonzero exit as a CI failure even if a report can be rendered.

```sh
"$work/runner" "$work" --adapter "$work/literals" > adapter.log
{
  jq -r '.[] | [.id,.group] | @tsv' spec/index.json
  echo
  jq -r '[.id,.expect.status] | @tsv' tests/cases.jsonl
  echo
  cat adapter.log
} | lr exec .x/coverage.lr > report.md
```

The first two sections describe rule IDs and case expectations. Each R
case links to one rule by ID. The last section lists every non-pass.
The runner omits individual passes, so the report infers matches from
the remaining IDs and checks all four counts against the final dictionary
before writing Markdown. Truncating the log, duplicating a non-pass or
changing its ID to an unknown one must trap with empty stdout.

A rule with a fixture can still be skipped. A passing rejection means the
adapter matched a rejection expectation. No compiler is invoked on the
corpus by this adapter. The denominator includes unsupported cases.

The reader accepts LF lines up to 1,023 bytes, IDs up to 12 bytes, and
246 groups with Markdown-safe names up to 111 bytes. Its fixed table
holds 8,192 distinct IDs. Extend `family_id` and `label` for new families.

## CI report driver

Follow the [Linux build steps](../README.md#run-the-checks) in a trusted checkout.
The native LRP4 driver links [resources.lr](resources.lr) with
[native_host.lr](native_host.lr). It starts processes with inherited environment
variables and captures both streams to anonymous files. Handles are offsets into
a separate file of length-prefixed byte strings, limited to less than 2 GiB.
The driver uses 32 KiB of scratch space to copy and compare large artifacts.
The standalone single-file CLI has no report imports.

`probes pack` builds the [workspace tools](workspace.lr) through a separate
[native entry point](pack.lr). The resource, smoke and timing steps run this
driver with tracing disabled. The size guard covers the driver executable.
The report also shows the full staging directory size, with a breakdown in
`native-tools-kib.txt`. The checks workflow runs the manifest, linker, native
test and WASI suites with this same package. A separate compatibility build
retains the distributed executable and archive size limits and Rust unit tests.

The builder feeds each B0 tool image directly to the lowerer through an
anonymous file. It runs GNU `sha256sum` on the resulting executable and saves
the 64 hexadecimal bytes in a sibling `.id` file. The workspace driver reads
those identities once per tool per invocation for its cache keys. Keep the
trusted package together and rebuild it after changing any filter. The
identities are cache inputs and provide no runtime integrity check.

From the workspace root, run `/tmp/probes verify "$work"` for fixture and model
checks. For the adapter report, pass a private temporary directory to
`/tmp/probes corpus "$work"` on Linux x86-64. The driver uses the fixed
Linux lowerer to compile and run the coverage renderer natively. It creates
reports/ as needed. It preserves the adapter log even when checks fail.
Use a clean Linux x86-64 checkout for the full Actions workflow. Its first
compiler build expects a cache miss. The following build must reuse the
same output. The timing step moves only that generated key between cold
builds. Raw RSS measurements, native CSV, Hyperfine JSON and step outcomes
are archived alongside index.md. Initial thresholds have headroom above
the first observations on Darwin and should be reviewed against Linux
measurements before tightening them.
