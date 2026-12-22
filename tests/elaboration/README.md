# Elaboration acceptance tests

The [next-dialect contract](../../spec/elaboration.md) has two test layers.

## Running now

The [packaged CLI suite](../../lyren/cli/tests/check.lr) runs these files
through `lr check --dependent` and `lr --ai check --dependent`. It checks
status, silence on acceptance and presence of a diagnostic on rejection.
The same source can be replayed directly, for example
`lr check --dependent tests/dependent/evidence.lr`.

| Input | Expected result |
| --- | --- |
| [evidence](../dependent/evidence.lr) | Accept identity at two types, alias conversion under an abstract family and selection by input domain. |
| [opaque index](../dependent/reject/opaque_index.lr) | Reject replacing an arbitrary index with seven. |
| [alias split](../dependent/reject/alias_split.lr) | Reject treating a transparent alias as a disjoint overload head. |
| [unknown domain](../dependent/reject/unknown_domain.lr) | Reject dispatch on a generic value, even with a single concrete caller. |
| [unused arm](../dependent/reject/unused_arm.lr) | Reject the unused clause that promises a type but returns a Boolean value. |

## Pending full-language adapter

[cases.jsonl](cases.jsonl) is a separate corpus. Each row contains an
independent UTF-8 module fragment. Use the recorded dialect and the
corresponding standard prelude. `legacy-draft` denotes the earlier full
language in [language.md](../../spec/language.md), not S0. `next` denotes
the adopted contract. No entry point, cross-row scope or execution is needed.

Compare `expect.status` after complete elaboration and evidence checking.
If present, `expect.identity` requires a new nominal origin (`fresh`) or
the canonical underlying origin (`u64`). Compare origins, not printed
names. The `property` explains the semantic difference for reviewers.
Do not match error prose. A rejection requires the indicated failed
obligation. Parse failures on unsupported syntax, crashes, exhausted budgets
and missing capabilities never count as successful negative tests.

The same source in `legacy_head` and `next_head` must yield different
identities. Migrate the former to `migrated_head` and compare the client
in `legacy_identity` with `migrated_identity`. Both clients must still fail.
The `alias` client exercises the intentionally different new meaning.

These rows are pending until a dialect-aware adapter can observe their
contracts. Keep them outside the existing R-series pass count.
