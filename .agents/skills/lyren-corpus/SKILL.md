---
name: lyren-corpus
description: Use for tests/cases, tests/cases.jsonl, R or P migration, literal boundaries, adapter responses, integrity failures and coverage interpretation.
---

# Repair or extend the conformance corpus

Start at the repository root. Follow [project instructions](../../../AGENTS.md).

Read [dialects and observations](../../../tests/README.md) first. R and P are
historical rules and pairs. Inspect labels, updates, nominal declarations,
equality and the intended observation individually. Do not globally replace
equals signs. Keep positive and negative controls around a rejection.

1. Inspect the row, original source bytes, applicable chapter and adapter.
   For example, `grep -F '"P08b"' tests/cases.jsonl` and
   `od -An -tx1 tests/cases/P08b.lyr`. Preserve invalid UTF-8 and absent
   final newlines. Recompute the exact file hash with `sha256sum` or
   `shasum -a 256`. Update only that manifest row and justified expectations.
   A moved ID such as T065 has its source in a shard of `lyren/.x/tests`
   instead, see step 3. R204's source, which holds the byte ff, is a byte
   literal there.
2. T rejects every text octet escape. X returns the exact octet. Runtime
   UTF-8 decoding is a separate [standard library test](../../../lyren/bootstrap/libraries.lyr).
   Run the [four-input checker probe](../../../tests/corpus/README.md#lyren-literal-probe)
   to distinguish a missing type from correct escape validation.
3. For a new ID or count change inspect [audit](../../../.x/audit.lyr),
   [comparison](../../../tests/corpus/compare.lyr), [runner](../../../tests/corpus/run.lyr),
   [CI transport](../../../.x/corpus.lyr), rule index, pair checks, buffer limits
   and coverage. Preserve one-to-one hashes and all corruption checks. To
   move IDs into `lyren/.x/tests`, follow the [legacy cases](../../../lyren/.x/runner/legacy/README.md#moving-a-slice).
4. Build the [runner and adapter](../../../tests/corpus/README.md) in the same
   private absolute work directory. Build C0 and runner first, then literals.
   In the same Bash session run the checks below. Replace T for another family.

```bash
"$work/runner" "$work" --verify
"$work/runner" "$work" --prefix T --adapter "$work/literals"
"$work/runner" "$work" --boundaries --adapter "$work/literals"
```

Exit 0 means the selected checks passed. Exit 1 means failure or error.
Exit 2 is incomplete or empty. Distinguish manifest integrity, partial
adapter, dependent checker and Lyren checker results. Inspect the actual
request and response when a negative case passes. Never let fixture ID,
expected verdict, unknown syntax, crash or timeout decide a rejection.
Follow the [coverage protocol](../../../.x/coverage.md) for complete reports.
