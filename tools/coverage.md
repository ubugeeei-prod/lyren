# Specification and corpus report

Run `python3 -B tests/run.py --verify` separately to check fixtures. Run the
full adapter on the same checkout, without a prefix, portable filter or
verification output. Exit 2 means unsupported cases remain. Preserve any
other nonzero exit as a CI failure even if a report can be rendered.

```sh
python3 -B tests/run.py --adapter node tests/literals.mjs > adapter.log
{
  jq -r '.[] | [.id,.group] | @tsv' spec/index.json
  echo
  jq -r '[.id,.expect.status] | @tsv' tests/cases.jsonl
  echo
  cat adapter.log
} | lr exec tools/coverage.lr > report.md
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
