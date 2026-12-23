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
| EFF.STAGE | [comptime](../../tests/effects/staging/comptime.lr), [quotation](../../tests/effects/staging/quotation.lr), [conversion](../../tests/effects/staging/conversion.lr), [initialization](../../tests/effects/staging/initialization.lr) | R037–R042, R157, P04a/b, P05a/b |
| RUN.NUM | [addition](../../tests/evaluation/numbers/addition.lr), [division](../../tests/evaluation/numbers/division.lr), [widths](../../tests/evaluation/numbers/widths.lr), [exact](../../tests/evaluation/numbers/exact.lr), [floats](../../tests/evaluation/numbers/floats.lr), [approximation](../../tests/evaluation/numbers/approximation.lr), [constructions](../../tests/evaluation/numbers/constructions.lr), [negative by negative](../../tests/evaluation/numbers/negative_by_negative.lr), [negative by positive](../../tests/evaluation/numbers/negative_by_positive.lr), [zero by nonzero](../../tests/evaluation/numbers/zero_by_nonzero.lr), [positive by negative](../../tests/evaluation/numbers/positive_by_negative.lr), [positive by positive](../../tests/evaluation/numbers/positive_by_positive.lr) | R032, R033, R096–R121, R123, R125–R141, R155, P01–P03, U255, F32_0–F32_7, F64_0–F64_7, I1037–I1252 |
| EFF.TASK | [tasks](../../tests/effects/tasks/tasks.lr) | R021–R026 |
| EFF.HANDLE | [operations](../../tests/effects/handlers/operations.lr), [resumption](../../tests/effects/handlers/resumption.lr) | R049–R057 |
| TYP.CONV | [conversion](../../tests/types/conversion/conversion.lr) | R058–R060 |
| MEM.CHECK | [machine](../../tests/ownership/validation/machine.lr), [boundaries](../../tests/ownership/validation/boundaries.lr), [models](../../tests/ownership/validation/models.lr) | R084–R095 |
| MEM.OWN | [moves](../../tests/ownership/owners/moves.lr), [closures](../../tests/ownership/owners/closures.lr), [cleanup](../../tests/ownership/owners/cleanup.lr) | R001, R002, R004–R012 |
| MEM.BORROW | [borrows](../../tests/ownership/borrows/borrows.lr) | R069–R075 |
| TYP.PROOF | [proofs](../../tests/types/proofs/proofs.lr) | R034–R036, R061, R063, R064, P07a/b |
| TYP.SPEC | [specialization](../../tests/types/specialization/specialization.lr), [dictionaries](../../tests/types/specialization/dictionaries.lr) | R003, R027–R031, R122 |
| MEM.RAW | [pointers](../../tests/ownership/raw/pointers.lr), [representation](../../tests/ownership/raw/representation.lr) | R062, R076–R083 |
| MEM.ALLOC | [regions](../../tests/ownership/allocation/regions.lr), [pins](../../tests/ownership/allocation/pins.lr), [futures](../../tests/ownership/allocation/futures.lr) | R013–R020 |
| RUN.COST | [recursion](../../tests/evaluation/costs/recursion.lr), [budgets](../../tests/evaluation/costs/budgets.lr) | R043–R048 |
| RUN.EVAL | [sharing](../../tests/evaluation/terms/sharing.lr), [order](../../tests/evaluation/terms/order.lr), [clauses](../../tests/evaluation/terms/clauses.lr), [application](../../tests/evaluation/terms/application.lr) | R065–R068, R142–R154, R156, P14a/b |
| TYP.PROD | [labels](../../tests/types/products/labels.lr), [defaults](../../tests/types/products/defaults.lr), [spreads](../../tests/types/products/spreads.lr), [assignment](../../tests/types/products/assignment.lr) | R158–R188, P06a/b |
| SYN.GRAMMAR | [scope](../../tests/syntax/grammars/scope.lr), [expansion](../../tests/syntax/grammars/expansion.lr), [parsing](../../tests/syntax/grammars/parsing.lr), [runtime](../../tests/syntax/grammars/runtime.lr) | R241–R269 |
| SYN.OP | [names](../../tests/syntax/operators/names.lr), [precedence](../../tests/syntax/operators/precedence.lr), [resolution](../../tests/syntax/operators/resolution.lr) | R226–R240, P18a/b |
| SYN.LIT | [numerals](../../tests/syntax/literals/numerals.lr), [values](../../tests/syntax/literals/values.lr), [ranges](../../tests/syntax/literals/ranges.lr), [bytes](../../tests/syntax/literals/bytes.lr), [characters](../../tests/syntax/literals/characters.lr), [text](../../tests/syntax/literals/text.lr), [escapes](../../tests/syntax/literals/escapes.lr), [interpolation](../../tests/syntax/literals/interpolation.lr), [quotes](../../tests/syntax/literals/quotes.lr), [scalars](../../tests/syntax/literals/scalars.lr), [signed](../../tests/syntax/literals/signed.lr), [unsigned](../../tests/syntax/literals/unsigned.lr) | R124, R189–R203, R205–R225, P00, P09–P13, P15, P16, P19, X255, C000000–C110000, N1253–N1312 |

## Reading a case

[cases.lr](cases.lr) reads these fields of each product in this order.

```lr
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
[text.lr](../../../syntax/text.lr) reads it. [ids.lr](ids.lr) checks the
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
through [rows.lr](rows.lr), each shard that [shards.txt](shards.txt)
lists in a child process of its own. The child writes the decoded source
of each legacy ID to `DIR/ID.lr` and the row that the ID had in
tests/cases.jsonl to `DIR/legacy`, adding `case` and naming that file,
and hands the case IDs read so far to the next child in `DIR/legacy.ids`.
`DIR/rows` is tests/cases.jsonl followed by `DIR/legacy`. The runner's
integrity check, policy probe, adapter runs and `--rows` read it, and
`--rows` stops after the check. The [report driver](../../../../.x/corpus.lr)
audits the same rows and reads their statuses for coverage, so every
legacy ID keeps its result and its family in the report. A case costs
about 1 KB of a child's arena of 1 MiB, which nothing frees. One child
for every shard had 250,000 bytes left with 615 rows, while each child
of a shard still finishes after allocating 800,000 bytes first.

The [audit](../../../../.x/audit.lr) moves each ID from its law, its file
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
counts as covered, whatever an adapter answers; [Labels](#labels) lists
those found so far, and [Effects](#effects) one that waits for a
decision. The sections below record what each stage answered when a
slice moved.

## Moving a slice

1. Choose IDs that share a concept. Compare their bytes, form, context
   and observation, and give IDs of one source one case.
2. Write each case in the shard of its rule, with the next unused serial
   of the family and the digest from tests/cases.jsonl. List a new shard
   in shards.txt.
3. Delete the rows and files, and lower the tests/cases.jsonl ceiling
   in [layout.lr](../../../../tests/compiler/tooling/layout.lr).
4. Regenerate the manifest line anchors of
   [38-rules.md](../../spec/38-rules.md) and point each moved law at its
   case.
5. Run the runner before and after with `--verify --boundaries` and the
   full literal adapter. The sorted results must agree, and each
   `DIR/ID.lr` must equal the deleted file byte for byte.

On Darwin, trim the unit as the
[runner recipe](../../../../tests/corpus/README.md#native-conformance-runner)
does and build it with [the process linker](../../../build/native_darwin.md#process-boundary).
macOS has no `/usr/bin/sha256sum` or `/usr/bin/timeout`, so a private
copy that skips them checks everything but the digests, which the Linux
jobs check.

## The first slice

Six pairs of IDs named identical bytes, form, context and observation.
Their identities differ: a law example, a pair half or a boundary point.
Their grammar does not: each module pair keeps the earlier draft, and
each expression pair is a fragment in both families. The accepted halves
P04a, P05a and P10a moved with their pairs.

| Case | IDs | Observation |
| --- | --- | --- |
| EFF.STAGE.002 | R040, P05b | check rejected |
| RUN.NUM.001 | R096, U255 | value 0 |
| RUN.NUM.002 | R155, F64_1 | value 0x8000000000000000 |
| EFF.STAGE.004 | R157, P04b | check rejected |
| SYN.LIT.002 | R190, P10b | check rejected |
| SYN.LIT.003 | R203, X255 | hex ff |

At this revision the [literal adapter](../../../../tests/corpus/adapter.lr)
reproduces the three expression cases and answers `unsupported` for the
six module IDs. No stage checks a module case for its rule:

- The [dependent checker](../../../compiler/dependent/), asked with `D`,
  accepts P10a. It rejects R190 and P10b with E36 at `u32`, because it
  reads `42u32` as a numeral applied to an argument, so the
  [compiler adapter](../../../../tests/corpus/README.md#compiler-adapter)
  counts a rejection that the suffix rule did not make. It stops at the
  unknown name `comptime` (E32) in P05a and at `()` or `| ->` (E31) in
  the other three sources.
- The next-dialect group filter answers `unsupported tree@0` for every
  `let x = e`. It accepts `let x := 42`, yet leaves `let x := 42u32`
  unsupported too, so no stage rejects a token suffix yet.

The staging fixtures call `random ()` with nothing in scope. Chapter 19
draws entropy only through `random.entropy` from an explicit source, so
P04a's acceptance needs such a source, and a rejection of P04b, R040 or
R157 must come from the stage, not from an unknown name. That decision
is open.

## Numerals

The pairs P00, P11, P12, P13 and P19 and the laws R189, R191, R192 and
R193 joined SYN.LIT: spellings in numerals.lr, exact values in values.lr
and destination ranges in ranges.lr. Each source had one ID. The literal
adapter answers `unsupported` for all fourteen.

- With `D` the dependent checker stops at the unknown name `u8` (E32) in
  P00, at a point (E30) in P11, P12 and P13, and rejects both halves of
  P19 with E36, reading `0b101` as `0` applied to `b101`. The compiler
  adapter therefore fails P19a and passes P19b for that reason alone.
- In the next dialect `let x : u8 := 1` is accepted and `:= 256` rejected
  as `type`, so the range rule runs there. `0.5`, `1.0` and `0x1.8p1`
  reach the checker, which leaves a fraction unsupported, and `.5`, `1.`,
  `0x1.8p`, `0b101` and `0b102` stay `unsupported tree@0`.
- Chapter 14 names no binary numerals and the next lexer reads `0b101`
  as an error token, so P19a's acceptance has no rule yet. The rules of
  R189, R191, R192 and R193 are observed by the next lexer's own tests in
  [tests/compiler/syntax](../../../../tests/compiler/syntax/numerals.md),
  apart from these cases.

## Stages

The laws R037–R042 follow the rows of chapter 9's stage table, so they
joined EFF.STAGE: the quotation laws R037, R038 and R039 in
quotation.lr, R041's embedded array beside R040 in comptime.lr and R042's
reduced length in conversion.lr. Each source had one ID, and three keep
the setup of a scenario in their context. The literal adapter answers
`unsupported` for all five. With `D` the dependent checker stops at the
list literal (E30) in R041 and R042, at the unknown name `expr` (E32) in
R037 and at `quote` (E31) in R038 and R039, so all five are pending.

## Arithmetic

The book's division and precision laws R125–R138 and the pairs P01, P02
and P03 joined RUN.NUM: quotients and zero divisors in division.lr,
fixed widths in widths.lr, two roundings beside R155 in floats.lr and
growth, tolerance and library laws in approximation.lr. P01b and R128
both reject a zero denominator but differ in bytes, so they stay apart.
The literal adapter answers `unsupported` for all twenty, and with `D`
the dependent checker stops at a slash or a name in every module case
(E30, E31, E32). In the next dialect `let x := u32 1 + u32 2` is
accepted and `u32 1 + u8 2` rejected as `type`, so P02's rule runs
there; `div` is no name in scope and a slash is unsupported, so P01 and
P03 have no next-dialect control yet.

## Machine and mathematical numbers

The laws R097–R109 joined RUN.NUM. The float laws went to floats.lr,
R100 and R101 to exact.lr with R125's growth, R105 to approximation.lr
beside R136, and the four library laws to constructions.lr, which also
took R137 and R138: that shard follows chapter 14's paragraph on library
constructions law by law. Moving a case kept its ID. The literal adapter
answers `unsupported` for all thirteen. R097 stops the dependent checker
at its fraction (E30), and spelled `let x : f32 := f32 1.5` the next
checker rejects `f32` as `scope`, so no stage knows the float types yet.

## Conversions

The book's inference and conversion laws R110–R124 are numeric rules
too, so all but R122 joined the RUN.NUM shards of their concept: ties,
pi at binary32 and strict order in floats.lr, the rational default,
immediate storage and exact scaling in exact.lr, comptime folding in
widths.lr, rounding error, the sine lemma and explicit approximation in
approximation.lr, and static shapes and units in constructions.lr.
R124's literal at the nominal `yen` joined SYN.LIT's ranges. R122, the
dispatch of known dictionaries, belongs to chapter 9 and stays in
tests/cases for a slice of its own. The literal adapter answers
`unsupported` for all fourteen.

## Evaluation

The book's values and computation laws R142–R154 and R156 state how
chapter 2's terms evaluate, so they form RUN.EVAL: sharing, delay and
memoization in sharing.lr, argument and component order and laziness in
order.lr, arm priority, skipped guards and structural recursion in
clauses.lr, and partial application, currying, captures and saturated
calls in application.lr. Six observe traces, which the reader takes as
products of texts and the runner gives back as the JSON arrays that the
rows held. The literal adapter answers `unsupported` for all fourteen.
R139, R140 and R141, the scale, range and generalization of numbers,
went to the numeric shards, as [Scale and range](#scale-and-range)
records.

## Text

The laws R194–R202 complete the rule index's group of literals and
characters, so they joined SYN.LIT with the pairs P09 and P15: the
scalar of a char in characters.lr, the bytes of text beside R203 in
bytes.lr, and decoding, views, indexing, graphemes, normalization and
ASCII in text.lr. R201 and P09b both reject `'ab'` but differ by P09b's
annotation, so they stay apart. R194, R200 and R202 hold UTF-8 beyond
ASCII, which the reader decodes as the lexer does. No stage checks any
of the thirteen for its rule:

- The literal adapter answers `unsupported` for all thirteen.
- With `D` the dependent checker stops at the opening quote of each char
  and text literal (E30) and at R197's `| ->` (E31), which the compiler
  adapter counts as unsupported.
- In the next dialect `let s := "abc"` is accepted, but the lexer reads
  no char literal, so `let x : char := 'a'` and `'ab'` stay
  `unsupported tree@0`, and `let x : array u8 4 := "abcd"` stops the
  checker at the array (`unsupported type@8`).

Chapter 14 states every law here, but no rule lets a text literal
elaborate at an array, so P15a's acceptance comes from the pair alone.
`utf8.decode`, `str.view`, `own` and `ascii_str` are names of the
earlier draft. [Chapter 43](../../spec/43-operations.md) decodes with
`text.from_utf8` and iterates with `text.graphemes`. R200 observes only
the nfc half of its law, and no case compares the two spellings without
nfc or writes a code point past U+10FFFF as a char.

## Labels

The book's labeled product laws R158–R171 and the pair P06 follow
chapter 2's labels, spread and assignment and chapter 7's products, so
they form TYP.PROD: construction, lookup, order and repeated, unknown,
missing or shorthand fields in labels.lr, initializers in defaults.lr
and spreads in spreads.lr. R162 and P06b both reject a repeated label but
differ in bytes, so they stay apart. The literal adapter answers
`unsupported` for all sixteen, and with `D` the dependent checker stops
at the `=` of the first field (E31) in R162, P06a and P06b.

[Chapter 2](../../spec/02-language.md#labels-spread-and-assignment)
supersedes the draft examples R158, R160, R161 and R165 wherever they
conflict, and three of them do:

| Case | ID | Legacy observation | Current rule |
| --- | --- | --- | --- |
| TYP.PROD.001 | R158 | `()` asks connect for its defaults | A bare `()` remains unit ([chapter 7](../../spec/07-defaults.md#expected-record-type)) |
| TYP.PROD.004 | R161 | Fields out of declaration order are accepted | Explicit fields follow declaration order |
| TYP.PROD.010 | R165 | A bare `x` reads as `x = x` | `(x, y)` is positional, with no shorthand |

R160's anonymous product keeps its observation under the current rules.
The next checker shows the current side of R161 and R165 on suite 39's
programs: [ordered](../../../../tests/compiler/defaults/cases/ordered.lr)
is accepted, [reversed](../../../../tests/compiler/defaults/cases/reversed.lr)
is `rejected type@160` and
[bare_names](../../../../tests/compiler/defaults/cases/bare_names.lr)
`rejected type@154`. It also rejects a repeated label in a product
literal, `let p := (x := u32 1, x := u32 2)`, as `scope@22`, an unknown
field as `type@91` and a missing required one as `type@66`, and accepts
`(a := u32 1, b := u32 2)`, so R162, R163, R164 and P06 have controls in
the next dialect. There a product of one field needs its trailing comma:
`(x := u32 42,)` is accepted and `(x := u32 42)` stays
`unsupported tree@0`, while chapter 2 says only that a trailing comma
can mark a singleton.

## Updates

The laws R172–R188 finish chapter 2's section: spread names, overrides,
competing sources, ownership, privacy, forwarding and dependent lengths
joined spreads.lr, and simultaneous assignment's snapshot, order,
failure, shape, invariants, swaps, aliasing, capacity, storage and
atomicity form assignment.lr. Each source had one ID, and the current
rules agree with every observation, read with the next dialect's `:=`
for the draft's `=`. Chapter 2 orders the right sides left to right,
chapter 21 keeps capacity apart from initialized length and chapter 25
keeps an ordinary assignment a move or copy, which needs no heap for
R187's swap. Chapter 25 forbids a whole temporary only for a direct
initializer such as `box.init`, so R177's forwarding for a plain spread
comes from the rule index. The literal adapter answers
`unsupported` for all seventeen. With `D` the dependent checker stops at
R174's first field (E31) and at R185's first semicolon (E30). The next
parser reads `(..a, ..b)` and `(p, q) := (q, p);`, but the next checker
leaves a spread unsupported (`expression`) and stops at `mut` before any
assignment, so neither concept has a next-dialect control yet.

## Scale and range

The rule index files R139, R140 and R141 under values and computation,
but chapter 14 states them, so they joined RUN.NUM: R139's fixed scale
beside the other output precision laws in approximation.lr, R140's range
in widths.lr and R141's two instantiations of `1 / 3` beside the
rational default in exact.lr. Each source had one ID. No chapter names
R140's `parse_as`; chapter 14 states its range rule for literals, which
the case applies to parsed text. The literal adapter answers
`unsupported` for all three. With `D` the dependent checker stops at
R141's slash (E30), and the next checker leaves `let third := 1 / 3`
unsupported as well. R122, the dispatch of known dictionaries, joined
TYP.SPEC under [Ownership](#ownership), since chapter 9 states it.

## Costs

The rule index files R043–R048 under metaprogramming and staging, but
they state costs and termination, so they form RUN.COST: divergence,
mutual tail calls and tail construction in recursion.lr, and an unmet
stack limit, peak against cumulative allocation and the query algebra
in budgets.lr. Each source had one ID. Chapter 8 lets uncertified
recursion carry `diverge`, and chapters 21 and 31 state the budgets
exactly: sixteen cumulative bytes and eight peak bytes for two steps of
eight, sequential sums, the largest branch, and rejection of a hard
limit that cannot be justified. Two observations are the laws' alone:
chapter 31 gives tail position no credit and asks the final image for
evidence of stack reuse, so R044's constant stack is no promise of the
current chapters, and chapter 25 forbids staging allocations only for a
promised direct initializer, so R045's zero auxiliary allocations for a
plain `map` is none either.

The literal adapter answers `unsupported` for all six. The next group
filter observes R043's rule on its next-dialect spelling: without a
written signature, `let forever := | (x : u32) : u32 -> forever x` is
`accepted diverge forever`, while `let forever : u32 -> u32 := | x ->
forever x` asks to be total and is `rejected termination@37`. The next
checker then leaves the accepted group `unsupported recursion@4`, and no
stage measures a stack, allocation or query budget yet.

## Allocation

The rule index's allocation and address laws R013–R020 follow chapter
21's placement and costs, so they form MEM.ALLOC: the caller's region,
exhaustion and initialization in regions.lr, pinned handles and local
pins in pins.lr, and awaiting and cancelling futures in futures.lr.
R018 and R019 name the same bytes, `t.await`, but differ in context and
observation, so they stay two cases with one digest. The other sources
had one ID each. Chapter 21 states R013, R014 and R016–R019, chapter 25
adds that a full arena never retries on the heap, and chapter 29 never
retries parent cancellation (R020). R015 boxes `large ()`, and chapter
21 promises direct initialization only for `box.init`, so its zero
full-size temporaries are the law's alone. The literal adapter answers
`unsupported` for all eight, the compiler adapter has no scenario
setup, and the next checker rejects `box` as `scope`, so none is checked
for its rule yet.

## Effects

The rule index's effects and public contracts R049–R060 split by
concept. Operations, resolution, composition, bounds, partial signatures
and local mutation (R049, R053–R057) and the three handler laws R050–R052
follow chapter 21's effects and handlers, so they form EFF.HANDLE.
R058–R060 state what definitional equality may use, a pure
interpretation of local state, no unfolding of an opaque export and no
simplifier rule, so they form TYP.CONV. Each source had one ID. The
literal adapter answers `unsupported` for all twelve, and with `D` the
dependent checker stops at R056's `| ->` (E31) and R057's effect slash
(E30).

R056 waits for a decision. Its law, "Infer omitted effects from a body
even with explicit argument and result types", has the draft infer
stdout for `let f : int -> unit = | n -> print n`. The next checker's
[contract](../../../elaborate/README.md) gives "a function type in a
signature" exactly the effects it names and lets only a clause infer
them, and chapter 21 does not say which reading holds. On this
revision, with `noisy` declared `| (x : u32) : u32 / log -> ...`, the
next checker rejects `let quiet : u32 -> u32 := | (x : u32) -> noisy x`
as `effect@66` and accepts `let quiet := | (x : u32) : u32 -> noisy x`.
Until the specification settles it, the case keeps its observation and
counts as neither covered nor failed.

## Memory

The rule index files R069–R072 under proofs and patterns and R073–R083
under borrows and memory, but chapter 21 states all fifteen nearly word
for word. Places, disjointness, reservations, argument positions, last
use, reborrows and disjoint access sets follow its usage and lifetime,
so they form MEM.BORROW. Provenance, element offsets, alignment,
initialization, foreign layout, byte order, bit fields and volatile
reads follow its places, bits and raw memory, so they form MEM.RAW, in
pointers.lr and representation.lr. Each source had one ID, and every
observation agrees with the current rules. All but R081 are scenarios
whose setup is prose, so neither compiler pipeline reads them, and the
literal adapter answers `unsupported` for all fifteen. R061–R068
followed in [Proofs and patterns](#proofs-and-patterns).

## Ownership

The rule index's usage and ownership laws follow chapter 21's usage and
lifetime, so eleven of them form MEM.OWN: duplication, drops, exclusive
arms and guarded moves in moves.lr, captures and one-shot closures in
closures.lr, and partial moves, fallible close, scoped cleanup and
escaping references in cleanup.lr. R003 erases bounds evidence and
R122 dispatches a known dictionary, which chapter 9 states together:
"Specialize known dictionaries and remove unused evidence." They form
TYP.SPEC. Each source had one ID, and every observation agrees with the
current rules; R008's guard follows chapter 2, where only a successful
guard commits moves. The literal adapter answers `unsupported` for all
thirteen. R001 and R002 observe inferred requirements, which neither
compiler pipeline reads, the rest are scenarios, and the next checker
leaves a product result such as `(u32, u32)` unsupported, so no stage
checks these rules yet.

## Tasks

The concurrency laws R021–R026 follow chapter 21's sharing and
asynchronous work and chapter 29's commitment, so they form EFF.TASK:
pending captures, race cleanup, ordered attempts, scoped children, a
migrating executor and rc inside a product. R032 and R033 multiply
matrices, which chapter 14's library constructions state, so they
joined RUN.NUM beside R111 and R138; they name the same bytes, `matmul
a b`, under a static and a dynamic setup, so they stay two cases with
one digest. The other sources had one ID each, and every observation
agrees with the current rules.

R026's source, `let state := (value : rc int,)`, binds with `:=`, so
the reader now also takes `dialect := next` and refuses any other
dialect by line. The next parser and group filter accept that source,
and the next checker stops at `rc int` (`unsupported type@22`). The
literal adapter answers `unsupported` for all eight.

## Dictionaries

R027–R031 resolve, derive and specialize dictionaries, so they joined
TYP.SPEC: derivation, an imported alternative and a local dictionary
for a foreign pair in dictionaries.lr, which chapter 9 states nearly
word for word, and a static branch on a type description and
guaranteed CPU features in specialization.lr beside R003 and R122. No
chapter states R030's static branch, and chapter 36 only lets a board
descriptor name the CPU and its features, so R030's first arm and
R031's absent runtime probe are the laws' alone. Each source had one
ID. The literal adapter answers `unsupported` for all five, which are
scenarios whose setup is prose. R034–R036, refinement, search and
tactics, followed with R061–R068.

## Proofs and patterns

Refinement, search and tactics (R034–R036) and linear transport,
reflection and NaN equality (R061, R063, R064) state what evidence and
conversion accept, so they form TYP.PROOF in proofs.lr: chapter 9's
propositions and equality, chapter 27's checked transport, by which a
mathematical equivalence alone preserves no runtime resource, chapter
40's refusal to analyze arbitrary inhabitants of type, and chapter 14's
note that IEEE comparison with NaN differs from path reflexivity. R062's
size of a concrete representation joined MEM.RAW, and the guard and
pattern laws R065–R068 joined RUN.EVAL's clauses.lr: a positive guard's
evidence, guards that cover no input by themselves, a failed extractor
and a prism round trip, as chapters 2 and 6 state them. Each source had
one ID, and every observation agrees with the current rules. The literal
adapter answers `unsupported` for all eleven. This finishes the rule
index's groups of concurrency and derivation and of proofs and
patterns.

## Grammars

The rule index's syntax scope laws R241–R256 follow chapter 2's
operators and extension scopes, so they form SYN.GRAMMAR: introduction,
visibility, scope exit and re-export in scope.lr, hygiene, expansion
types, origins, rename, free references and inspection in expansion.lr,
and embedding, ambiguity, invalidation, formatting and agreement in
parsing.lr. Chapter 2 states all but two nearly word for word, and
chapter 32's editing and conformance supplies the rest: formatting
requires idempotence (R252) and rename follows resolved identity (R251).
R249 and R256 name the same bytes, `sql "select a"`, under different
setups and observations, so they stay two cases with one digest; R250
keeps its `${id}`, which a raw string preserves. The other sources had
one ID each, and every observation agrees with the current rules. The
literal adapter answers `unsupported` for all sixteen, which are
scenarios whose setup is prose.

The syntax extension runtime laws R257–R269 joined SYN.GRAMMAR in
runtime.lr: shared checking, isolation at the delimiter, optional
completion, first-class parsers, build effects, reproduction, capture
by spelling, forged nodes, nested origins, observed settings, recovery,
completion budgets and fragment order. Chapter 2's operators and
extension scopes state them, with chapter 9's ban on untracked host
effects during build evaluation for R261. Each source had one ID, and
every observation agrees with the current rules. The literal adapter
answers `unsupported` for all thirteen. This finishes the rule index's
syntax extension groups.

## Operators

The rule index's names and operators R226–R240 form SYN.OP: scripts,
arrow glyphs and NFC identifiers in names.lr, which chapter 3's tokens
and source spans state; chains, precedence, mixfix, associativity,
transitivity, cycles, unrelated operators and selective imports in
precedence.lr; and partial application, overloading, recovery and
formatting in resolution.lr, which chapter 2's operators and extension
scopes and chapter 32's idempotent formatting state. Each source had one
ID, and every observation agrees with the current rules. The contexts
of R230, R233, R235 and R236 name `⊗` and `⊕`, so plain strings now
hold well-formed UTF-8 too, and a malformed sequence in one stops the
reader at its line (`precedence.lr:32: expected the end of a plain
string`). The literal adapter answers `unsupported` for all fifteen.
The syntax README's links to R229 and R232 follow the cases.

## Pairs

Four of the six pairs left joined the families of their rules: P07's
refl over equal and unequal numerals in TYP.PROOF, P14's wildcard
against a lone clause for 0 in RUN.EVAL beside R066's coverage, P16's
bool against a numeral in SYN.LIT's ranges, and P18's left operand
against a wildcard argument in SYN.OP beside R237. Each half had its
own bytes, and both halves of each pair agree with the current rules.
The literal adapter answers `unsupported` for all eight. P08, an array
of two elements at lengths 2 and 3, and P17, nat at type 0 and type 1,
stay in tests/cases: chapter 9 states them under levels and dependent
terms, which the levels work owns.

## Quotation

Sixteen of the rule index's strings and interpolation laws joined
SYN.LIT: borrowing, ownership, C strings and the three lengths of a
grapheme in text.lr; scalar and byte escapes, empty quotes, an unknown
escape and decoded spans in escapes.lr; and SQL parameters, piped,
streamed, plain and nested holes, static concatenation and separators
in interpolation.lr. Chapter 14's text representations and quotation
and interpolation state each of them; R212's source is that chapter's
own example. Each source had one ID, and every observation agrees with
the current rules. The literal adapter still reproduces R207 from its
decoded source and answers `unsupported` for the other fifteen. Six
laws stay in tests/cases until the reader decodes them: R204's lone ff
byte, the escaped values of R214 and R219, and R215, R217 and R218,
whose sources hold three quotes in a row.

## Validation

The rule index's low-level validation laws R084–R095 form MEM.CHECK:
atomic orders, lane arithmetic, lane masks and assembly outputs in
machine.lr, address spaces, calling conventions, C layout and the
unsafe boundary in boundaries.lr, and model-checked accesses and
generated inputs in models.lr. Chapters 21, 14, 35 and 23 state nine of
them. Three are the laws' alone: no chapter states R086's lane count
rule, R094's fitting generated inputs or R095's shrinking. R092 and
R093 name the same bytes, `unsafe (ptr.write p 1)`, under different
setups and observations, so they stay two cases with one digest. The
other sources had one ID each. The literal adapter answers
`unsupported` for all twelve, which are scenarios or expressions without
a literal value. This leaves six laws in tests/cases, besides P08, P17
and the boundary families.

## Quotes

Five of those six joined SYN.LIT in quotes.lr: R214's `raw "\n${x}"`
and R219's `raw "\d+"` keep their backslashes and markers, R217 keeps
the line break between its lines, R215 loses the closing indentation and
keeps the relative one, and R218's four quotes enclose a run of three.
Chapter 14's quotation and interpolation states each of them, and the
next lexer's `syntax_contents` decodes each source to its expected text,
as [contents.lr](../../../../tests/compiler/syntax/contents.lr) checks
too. The reader now takes a delimiter of three or more quotes and raw
values, so the sources of R215, R217 and R218 keep their bytes inside
four and five quotes, and the values with line breaks, quotes,
backslashes and dollar signs read as raw strings. A run as long as the
delimiter inside a raw string, fewer than three quotes after `raw`, a
raw text in a trace and a raw string without its closing line each stop
the reader at their line. Each source had one ID, and the literal
adapter answers `unsupported` for all five. Of the laws, only R204 stays
in tests/cases, besides P08, P17 and the boundary families.

## Boundary families

The boundary families C, F, N and I moved whole, each into the shards
of its rule. Each case has a boundary ID alone, and each source had one
ID. None is pending: the checks job's literal adapter reproduces every
one from the decoded sources, and a copy with one wrong expectation
fails, as `C000080 FAIL observation mismatch` shows for c2 81 of
`\u{80}`, `N1258` for an accepted `let n : i8 := 128` and `I1053` for
`div (-128) (3)` truncated to -42.

- C, the 17 scalar escapes of bytes literals, joined SYN.LIT in
  scalars.lr. As chapter 3's literals state, a scalar up to `\u{7f}`
  writes one byte, up to `\u{7ff}` two, up to `\u{ffff}` three and up to
  `\u{10ffff}` four, while the surrogates `\u{d800}` to `\u{dfff}` and
  `\u{110000}` name no scalar and are rejected. The cases sit at the ends
  of these ranges.
- F, the IEEE patterns that `bits` reads of zero, 1.5, 0.1, 16777217,
  -3.125, 1e-40 and 1e-5 at f32 and f64 and of negative zero at f32,
  joined RUN.NUM in floats.lr beside R155, whose source F64_1 already
  named. Chapter 14 rounds a literal directly to its destination with
  ties to even, so 16777217 becomes 16777216 at f32, 1e-40 is subnormal
  there, and negative zero keeps its sign bit. The floats header keeps
  its four lines, so the anchors into floats.lr hold.
- N, `let n : T := v` at the least and greatest values of each integer
  width from 8 to 128 bits, their inner neighbors and one past either
  end, joined SYN.LIT in signed.lr and unsigned.lr. Chapter 14 checks
  the sign-sensitive value against the destination's range. The sources
  bind with `:=`, so they are `dialect := next`.
- I, `div`, `mod`, `quot` and `rem` of the dividends -128, -17, -7, -1,
  0, 1, 7, 17 and 127 by the divisors -7, -3, -1, 1, 3 and 7, joined
  RUN.NUM in five shards named for the signs of the operands. Chapter 16
  rounds the quotient of div down and truncates that of quot, so the two
  pairs differ only where the signs differ and the division is inexact.
  The comment above each operand pair derives its four values. The
  operands are unconstrained whole numbers, so `div (-128) (-1)` is 128
  at arbitrary precision, while R130 keeps -128 at i8.
