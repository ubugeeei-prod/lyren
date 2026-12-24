# Legacy cases

The [legacy corpus](../../../../tests/README.md) keeps 1,386 IDs: one
example per law R001–R269, the 20 pairs P00–P19 and the boundary
families U, X, T, I, N, C and F. Its cases move into the families of
[lyren/.x/tests](../../tests/README.md) by language concept, one slice
at a time. A moved case keeps every legacy ID that named its source, the
source bytes and the observation that
[tests/cases.jsonl](../../../../tests/cases.jsonl) gave it.

| Family | Shards | Legacy IDs |
| --- | --- | --- |
| EFF.STAGE | [comptime](../../tests/effects/staging/comptime.lyr), [quotation](../../tests/effects/staging/quotation.lyr), [conversion](../../tests/effects/staging/conversion.lyr), [initialization](../../tests/effects/staging/initialization.lyr) | R037–R042, R157, P04a/b, P05a/b |
| RUN.NUM | [addition](../../tests/evaluation/numbers/addition.lyr), [division](../../tests/evaluation/numbers/division.lyr), [widths](../../tests/evaluation/numbers/widths.lyr), [exact](../../tests/evaluation/numbers/exact.lyr), [floats](../../tests/evaluation/numbers/floats.lyr), [approximation](../../tests/evaluation/numbers/approximation.lyr), [constructions](../../tests/evaluation/numbers/constructions.lyr), [negative by negative](../../tests/evaluation/numbers/negative_by_negative.lyr), [negative by positive](../../tests/evaluation/numbers/negative_by_positive.lyr), [zero by nonzero](../../tests/evaluation/numbers/zero_by_nonzero.lyr), [positive by negative](../../tests/evaluation/numbers/positive_by_negative.lyr), [positive by positive](../../tests/evaluation/numbers/positive_by_positive.lyr), byte successors [00–1f](../../tests/evaluation/numbers/byte_successors_00_1f.lyr), [20–3f](../../tests/evaluation/numbers/byte_successors_20_3f.lyr), [40–5f](../../tests/evaluation/numbers/byte_successors_40_5f.lyr), [60–7f](../../tests/evaluation/numbers/byte_successors_60_7f.lyr), [80–9f](../../tests/evaluation/numbers/byte_successors_80_9f.lyr), [a0–bf](../../tests/evaluation/numbers/byte_successors_a0_bf.lyr), [c0–df](../../tests/evaluation/numbers/byte_successors_c0_df.lyr), [e0–fe](../../tests/evaluation/numbers/byte_successors_e0_fe.lyr) | R032, R033, R096–R121, R123, R125–R141, R155, P01–P03, U000–U255, F32_0–F32_7, F64_0–F64_7, I1037–I1252 |
| EFF.TASK | [tasks](../../tests/effects/tasks/tasks.lyr) | R021–R026 |
| EFF.HANDLE | [operations](../../tests/effects/handlers/operations.lyr), [resumption](../../tests/effects/handlers/resumption.lyr) | R049–R057 |
| TYP.CONV | [conversion](../../tests/types/conversion/conversion.lyr) | R058–R060 |
| MEM.CHECK | [machine](../../tests/ownership/validation/machine.lyr), [boundaries](../../tests/ownership/validation/boundaries.lyr), [models](../../tests/ownership/validation/models.lyr) | R084–R095 |
| MEM.OWN | [moves](../../tests/ownership/owners/moves.lyr), [closures](../../tests/ownership/owners/closures.lyr), [cleanup](../../tests/ownership/owners/cleanup.lyr) | R001, R002, R004–R012 |
| MEM.BORROW | [borrows](../../tests/ownership/borrows/borrows.lyr) | R069–R075 |
| TYP.PROOF | [proofs](../../tests/types/proofs/proofs.lyr) | R034–R036, R061, R063, R064, P07a/b |
| TYP.SPEC | [specialization](../../tests/types/specialization/specialization.lyr), [dictionaries](../../tests/types/specialization/dictionaries.lyr) | R003, R027–R031, R122 |
| MEM.RAW | [pointers](../../tests/ownership/raw/pointers.lyr), [representation](../../tests/ownership/raw/representation.lyr) | R062, R076–R083 |
| MEM.ALLOC | [regions](../../tests/ownership/allocation/regions.lyr), [pins](../../tests/ownership/allocation/pins.lyr), [futures](../../tests/ownership/allocation/futures.lyr) | R013–R020 |
| RUN.COST | [recursion](../../tests/evaluation/costs/recursion.lyr), [budgets](../../tests/evaluation/costs/budgets.lyr) | R043–R048 |
| RUN.EVAL | [sharing](../../tests/evaluation/terms/sharing.lyr), [order](../../tests/evaluation/terms/order.lyr), [clauses](../../tests/evaluation/terms/clauses.lyr), [application](../../tests/evaluation/terms/application.lyr) | R065–R068, R142–R154, R156, P14a/b |
| TYP.PROD | [labels](../../tests/types/products/labels.lyr), [defaults](../../tests/types/products/defaults.lyr), [spreads](../../tests/types/products/spreads.lyr), [assignment](../../tests/types/products/assignment.lyr) | R158–R188, P06a/b |
| SYN.GRAMMAR | [scope](../../tests/syntax/grammars/scope.lyr), [expansion](../../tests/syntax/grammars/expansion.lyr), [parsing](../../tests/syntax/grammars/parsing.lyr), [runtime](../../tests/syntax/grammars/runtime.lyr) | R241–R269 |
| SYN.OP | [names](../../tests/syntax/operators/names.lyr), [precedence](../../tests/syntax/operators/precedence.lyr), [resolution](../../tests/syntax/operators/resolution.lyr) | R226–R240, P18a/b |
| SYN.LIT | [numerals](../../tests/syntax/literals/numerals.lyr), [values](../../tests/syntax/literals/values.lyr), [ranges](../../tests/syntax/literals/ranges.lyr), [bytes](../../tests/syntax/literals/bytes.lyr), [characters](../../tests/syntax/literals/characters.lyr), [text](../../tests/syntax/literals/text.lyr), [escapes](../../tests/syntax/literals/escapes.lyr), [interpolation](../../tests/syntax/literals/interpolation.lyr), [quotes](../../tests/syntax/literals/quotes.lyr), [scalars](../../tests/syntax/literals/scalars.lyr), [signed](../../tests/syntax/literals/signed.lyr), [unsigned](../../tests/syntax/literals/unsigned.lyr), byte escapes [00–1f](../../tests/syntax/literals/byte_escapes_00_1f.lyr), [20–3f](../../tests/syntax/literals/byte_escapes_20_3f.lyr), [40–5f](../../tests/syntax/literals/byte_escapes_40_5f.lyr), [60–7f](../../tests/syntax/literals/byte_escapes_60_7f.lyr), [80–9f](../../tests/syntax/literals/byte_escapes_80_9f.lyr), [a0–bf](../../tests/syntax/literals/byte_escapes_a0_bf.lyr), [c0–df](../../tests/syntax/literals/byte_escapes_c0_df.lyr), [e0–fe](../../tests/syntax/literals/byte_escapes_e0_fe.lyr) | R124, R189–R203, R205–R225, P00, P09–P13, P15, P16, P19, X000–X255, C000000–C110000, N1253–N1312 |

## Reading a case

[cases.lyr](cases.lyr) reads these fields of each product in this order.

```lyren
let byte_wraps := (
  id := "RUN.NUM.001",
  legacy := (law := "R096", boundary := "U255"),
  dialect := draft,
  form := expr,
  sha256 := "0bf28dad6f8a292292d53a89638b9f29263b35c6a36f8a32e9e4c357a49999e0",
  source := raw """
    (u8 255) + 1
    """,
  expect := (status := accepted, value := "0"),
)
```

- `legacy` names the example of a law (`R` and three digits), the half
  of a pair (`P`, two digits, `a` accepted or `b` rejected) and the
  boundary input, such as `U255`, `I1037`, `C00d800` or `F64_1`, in this
  order. A case has at least one and keeps every ID that named the same
  bytes, form, context and observation.
- `dialect := draft` records that the source keeps the grammar of the
  [earlier draft](../../spec/02-language.md#declarations-and-scope),
  where `let x = e` binds. It is no next-dialect input, and no checker
  may accept that spelling to pass a case. `dialect := next` marks a
  source that the next parser reads as written, such as R026's
  `let state := (value : rc int,)`.
- `form` is `expr`, `module` or `scenario`. Only a scenario has a
  `context`, its setup in prose.
- `sha256` is the digest of the source bytes, which the runner checks.
- `expect` holds `status`, `accepted` or `rejected`, alone for a check.
  Any other observation is accepted and names its value, such as `value`,
  `hex` or `infer`, as the [process protocol](../../../../tests/README.md#process-protocol)
  does. A trace is a product of texts in order, `("1", "2")`, `()` when
  empty and `("square(3)",)` for one text, whose comma keeps it from
  reading as a text in parentheses. A value that a plain string cannot
  hold, such as R215's `a`, a line break, two spaces and `b`, is a raw
  string. The texts of a trace are plain.

The reader refuses rather than guesses. A plain string holds printable
ASCII and well-formed UTF-8 without a backslash or a dollar sign. A raw
string opens with a run of three or more quotes and a line break, holds
printable ASCII, spaces and well-formed UTF-8 without a run of as many
quotes, and closes on a line of spaces and the same run. So four quotes
enclose `"""` and five enclose `""""`, as in R218's source. Every content
line starts with that indentation or is blank, and the last line break
belongs to the delimiter, as `syntax_contents` in
[text.lyr](../../../syntax/text.lyr) reads it. [ids.lyr](ids.lyr) checks the
shape of every ID, keeps each case ID once and each case in its shard's
family. A shard has at most 65,535 bytes. A refusal names the shard and
line on standard error, or the line of shards.txt for an empty line or a
shard that cannot be read whole, and stops the run before any audit or
adapter.
Sources with tabs, carriage returns or malformed UTF-8 stay in
[tests/cases](../../../../tests/cases/) until the reader decodes them.
R204's source is a lone ff byte on purpose, which no raw string can
hold, so it stays a file.

## Replay

The [corpus runner](../../../../tests/corpus/README.md) reads the cases
through [rows.lyr](rows.lyr), each shard that [shards.txt](shards.txt)
lists in a child process of its own. The child writes the decoded source
of each legacy ID to `DIR/ID.lyr` and the row that the ID had in
tests/cases.jsonl to `DIR/legacy`, adding `case` and naming that file,
and hands the case IDs read so far to the next child in `DIR/legacy.ids`.
`DIR/rows` is tests/cases.jsonl followed by `DIR/legacy`. The runner's
integrity check, policy probe, adapter runs and `--rows` read it, and
`--rows` stops after the check. The [report driver](../../../../.x/corpus.lyr)
audits the same rows and reads their statuses for coverage, so every
legacy ID keeps its result and its family in the report. A case costs
about 1 KB of a child's arena of 1 MiB, which nothing frees. One child
for every shard had 250,000 bytes left with 615 rows, while each child
of a shard still finishes after allocating 800,000 bytes first.

The [audit](../../../../.x/audit.lyr) moves each ID from its law, its file
in tests/cases and its row to state 3. The row of a legacy case moves a
law straight to 3 and any other ID from none, so a stale file, a second
row or a missing law example fails. At the end every ID must be at 3,
the rows must number 1,386 and the pairs 40. The digest list names each
decoded source, so `sha256sum --check` reads the bytes that adapters
receive.

An expectation is no claim that anything observes it. The checks job
requires the literal adapter to pass every boundary ID, and the full run
shows what it reproduces besides: R096, R155, R203 and R207 at this
revision. Every other legacy case is pending, whatever the compiler
adapter's report says, until an adapter checks it for its rule. An
observation that a current rule contradicts stays as history and never
counts as covered, whatever an adapter answers; [Labels](slices.md#labels)
lists those found so far, and [Effects](slices.md#effects) one that waits
for a decision. [slices.md](slices.md) records what each stage answered
when a slice moved.

## Moving a slice

1. Choose IDs that share a concept. Compare their bytes, form, context
   and observation, and give IDs of one source one case.
2. Write each case in the shard of its rule, with the next unused serial
   of the family and the digest from tests/cases.jsonl. List a new shard
   in shards.txt.
3. Delete the rows and files. tests/cases.jsonl stays below 666 lines,
   so it needs no ceiling in
   [layout.lyr](../../../../tests/compiler/tooling/layout.lyr).
4. Regenerate the manifest line anchors of
   [38-rules.md](../../spec/38-rules.md) and point each moved law at its
   case.
5. Run the runner before and after with `--verify --boundaries` and the
   full literal adapter. The sorted results must agree, and each
   `DIR/ID.lyr` must equal the deleted file byte for byte.
6. Record the slice in slices.md.

On Darwin, trim the unit as the
[runner recipe](../../../../tests/corpus/README.md#native-conformance-runner)
does and build it with [the process linker](../../../build/native_darwin.md#process-boundary).
macOS has no `/usr/bin/sha256sum` or `/usr/bin/timeout`, so a private
copy that skips them checks everything but the digests, which the Linux
jobs check.
