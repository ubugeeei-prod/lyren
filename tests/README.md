# Conformance corpus

Start new behavioral coverage with [structured Lyren cases](../lyren/.x/tests/README.md).

The tests are grouped by what they exercise. Each area selects Lyren
inside the compiler's bootstrap workspace.

| Area | Coverage |
| --- | --- |
| [CLI](cli/) | File commands, imports, scopes, diagnostics and process status |
| [Elaboration](elaboration/) | Language rules, inference and rejected programs |
| [Standard library](stdlib/) | Public modules, laws and host interactions |
| [Filesystem](fs/) | Files, directory trees and mapped views in a private copy |
| [Tooling](tooling/) | Debugging, repairs and guide examples |
| [WebAssembly](compiler/wasm/) | [Commands](compiler/wasm/commands/) and [WIT worlds](compiler/wasm/world/) |

## Which dialect to use

[Current work and handoff](../.github/START_HERE.md) ·
[Binding rules](../lyren/.x/spec/02-language.md#declarations-and-scope) ·
[Literal rules](../lyren/.x/spec/03-syntax.md#literals)

For new conformance work use Lyren. Use `:=` for bindings
and `=` for Path. The target specification takes precedence over older
fixtures. Keep bootstrap S0 and dependent-fragment tests in their own
recorded grammars. Do not make the Lyren checker accept a legacy spelling
to improve corpus coverage.

| Inputs | Contract |
| --- | --- |
| T000–T255 | Every `let s : str := "\xHH"` is rejected, including ASCII and NUL. |
| X000–X255 | Every `bytes "\xHH"` yields the exact octet, including 80 through ff. |
| N | Typed integer bindings use `:=`. Keep their range expectations. |
| U, I, C, F | Expression observations retain their existing spellings. |
| R, P | Historical rule examples and pairs. Review individually before using as Lyren acceptance evidence. |

Use `"\0"` or `"\u{0}"` for text NUL. The first 128 T cases used to
accept ASCII escapes. That split applies to decoding a single actual
octet, covered by [std_tests](../lyren/bootstrap/libraries.lyr). No decoded octet
exists for an illegal text escape. See the [paired controls](corpus/edges.lyr).

When migrating a historic case, preserve the intended observation and
review binding, label, update and Path positions separately. Update the
source, SHA-256 and any justified expectation in [cases.jsonl](cases.jsonl)
together. Preserve arbitrary source bytes. Avoid global replacements.
Run the manifest verifier and the affected adapter, then record which
pipeline observed the result.

Cases move out of this manifest into the families of
[lyren/.x/tests](../lyren/.x/tests/README.md) by concept. Each keeps its
IDs, digest and observation as a [legacy case](../lyren/.x/runner/legacy/README.md),
and one case holds every ID that named the same source.

## Running the corpus

Build the [native runner and partial adapter](corpus/) on Linux x86-64.
Run the following commands in the repository root with a private, executable
temporary directory in `work`.

```
"$work/runner" "$work" --verify
"$work/runner" "$work" --boundaries --adapter "$work/literals"
"$work/runner" "$work" --prefix F --adapter "$work/literals"
```

Every invocation checks rule identities, paths and SHA-256 digests.
Verification also probes response handling for all 1,386 IDs, the legacy
cases' among them. The second command requires exact matches on the
1,077 boundary inputs. The third
selects 16 floating-point examples. The [report driver](../.x/coverage.md)
also checks the [finite model](reference.lyr), compatibility and build traces.
The [compiler adapter](corpus/README.md#compiler-adapter) checks expression
and module fragments with `lyr check --dependent`. Other observations remain
unsupported.

See [Lyren CLI cases](cli/) for the sources that `lyr check`,
`lyr exec` and `lyr build` take in the CLI harness, with a
[transcript](cli/transcript.txt) of their output and exit statuses.
[Rule examples](elaboration/rules/) include the ones that show a rule of the specification. Such
a file starts with `// R101: ` and says what the rule makes of it. List a new
directory in [groups.txt](elaboration/rules/groups.txt), and the CLI harness replays it and
the [report](../.x/coverage.md#rules-and-their-evidence) counts it.

Keep ordinary full-dialect programs with a known result in
[programs](programs/README.md). Suite 70 requires both the interpreter and the
native program to give that result.

See [soundness](soundness/README.md) for programs that try to get something wrong past a
checker. Add one there for each hole that is found.

See [elaboration cases](elaboration/) for the separate Lyren suite
and its executable dependent-checker controls.

## Bootstrap and compiler checks

The [native replay](compiler/native/) verifies ELF structure, standalone
tools, exact output and native bootstrap fixed points on Linux x86-64.
[bootstrap/c0](bootstrap/c0/) preserves the early hand-translated images.
[Places](compiler/places/) refuses two constants of a filter that name the same byte of
its state.
[Audit](compiler/audit/) makes mistakes in Tono and in the second replay of its proofs
and shows that the other one notices each.
The [Wasm](compiler/wasm/) and [partial application](compiler/curry/) suites use the same native process host.

## Process protocol

Place the adapter command last. The runner starts one process per input, with a JSON object on stdin containing id, form, context, observe and source_b64. Decode source_b64 as bytes. Some inputs deliberately contain invalid UTF-8. Forms are expr, module and scenario. The 175 scenarios need the setup in context. Use --portable to omit them.

Write one JSON object to stdout and exit with code zero on a completed exchange. Examples of separate responses follow.

```jsonl
{"status":"accepted","infer":"requires(copy x)"}
{"status":"accepted","value":"42"}
{"status":"accepted","trace":["a","b"]}
{"status":"rejected"}
{"status":"unsupported"}
```

The runner checks the fields in expect with their exact types. Extra diagnostics are ignored. For check, only status matters. Other accepted observations use the field named by observe. A trace is an ordered list of strings. Other observed values use canonical strings. Return unsupported for unimplemented observations.

Abnormal exits, timeouts or invalid JSON produce ERROR. Runner exit codes are 0 for all passed, 1 for failures or errors and 2 for incomplete coverage or an empty selection without failures.

## Coverage

| Family | Subject |
| --- | --- |
| R | One example per [draft rule](../lyren/.x/spec/38-rules.md) |
| P | 20 acceptance and rejection pairs |
| U, X, T | All 256 byte values for addition, byte escapes and forbidden text escapes |
| I, N | Signed division and integer representation boundaries |
| F, C | Selected floating-point bit patterns and Unicode scalars |

The partial adapter reads a restricted set of expression shapes and uses decimal digit arrays, UTF-8 decoding and binary rounding in Lyren. The selected float examples do not establish correct rounding for arbitrary literals. Compatibility and incremental scenarios model policies separately from the source corpus.

Run the [finite model](reference.lyr) after boot with
`"$(cat .work/boot-path)" exec tests/reference.lyr`. The
[full Lyren checks](reference/observations.lyr) visit 399 small terms,
all 65,536 byte sums, 10,000 pairs of small ranges and 36 usage matrices.
The four lines count 62 well-typed terms and the completed sweeps.
Term operands name earlier nodes so the two recursive walks can recover
them without allocating trees. Suite 65 changes the modulus of the lowered
sum from 256 to 255 and requires a trap after the first line.

The [F7 contract](../lyren/.x/spec/contracts.lyr) uses half-open intervals
with natural endpoints. After testing each length for zero, compare the
distance between starts with the earlier length. Separate controls cover
two lengths whose product wraps to zero and ranges at the last byte of
the word-sized address space.

To replay public contracts, join [compat.lyr](compat.lyr) with
[join.sh](../.x/join.sh) and compile it. Feed contract.jsonl followed by
compat.jsonl. A disagreement traps. Each checked row writes one digit
from 0 through 5 in order of severity (compatible, rebuild, review, major,
ABI break, block). A later change cannot hide a higher severity.

The S0 reader compares decoded strings and ordered array items. JSON
escape spelling and spacing between items cannot change the verdict.
The [full Lyren policy](compat/policy.lyr) chooses the comparison for each
field and ranks the differences. Parameters keep their order. Requirements,
guarantees and the constructors of an open sum use inclusion instead.
After boot, replay the
[extra cases](compiler/models/extra.jsonl) of suite 65 with

```sh
cat tests/contract.jsonl tests/compiler/models/extra.jsonl |
  "$(cat .work/boot-path)" exec tests/compat.lyr
```

Expect `04520423050300300004203` without a newline. An ABI change needs a rebuild
unless the contract promises stability. With a Unicode change in the same
edit, a review outranks the rebuild in either field order. A stable ABI
break outranks both. Compare budgets against the last published edit,
which may have raised or lowered the original limit.

Join [build_model.lyr](build_model.lyr) in the same way. Feed
build-defaults.jsonl then edits.jsonl. Each line in build-trace.txt was
captured from the prior Python model. It lists misses in execution order
for a cache large enough for both builds, then 0, 64, 256 and 1024 bytes.
Each group ends in a vertical bar. A through P follow the stages array in
build-defaults.jsonl. An empty group means all queries hit.

The `base` and `edit` fields are objects. Two string settings compare by
their decoded bytes, including bytes after a NUL. Re-escaping an unchanged
edition or body must leave the cache trace alone. A number and a string
with the same digits remain distinct. The `must` and `skip` fields are
arrays of stage names. A scalar cannot stand for an empty list.

The [full Lyren model](build_model/cache.lyr) interns exact pairs within
each scenario. Both builds use the same 256 slots. A collision advances
to the next slot, wrapping at the end. Only a match on both 32-bit words
can reuse a handle. Before reading the scenarios the program probes three
colliding pairs across that boundary, fills the table and checks that a failed
insertion leaves the original handles available.

The model replays both builds with the cache slots after the event log.
It returns one bit per miss of the second build and a final bit for
publication. The JSON boolean `publish` must agree with the actual product.
The `must` and `skip` lists can also name `publish`. B001 publishes and
B007 withholds its image. Neither decision adds a letter or takes a cache slot.

The cache stores the most recently used event first. Each slot holds
the event number plus one, leaving zero for an unused slot. A hit must
agree with the fresh result in all four bytes. [Suite 65](compiler/native/models.lyr)
changes the high byte of the second result for the unchanged resolve key
in B001. The replay must stop before it prints a stage or separator.

Each simulated entry costs 64 bytes regardless of how the model stores
the slot. The trace measures policy, with no measurement of resident memory.
