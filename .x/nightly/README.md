# Lyren nightlies

Each successful push to `main` is eligible for one GitHub prerelease at
the exact commit tested. A push containing several commits builds its tip.
The date in `nightly-2026-12-26.1` is the original workflow creation date
in Japan. The positive decimal number starts at 1 each day and follows
reservation order. Nightlies never update the stable Latest pointer.

## Try a build

Download both files from the same [release](https://github.com/lyren-lang/lyren/releases).
On Linux x86-64 with procfs, in a new directory, run

```sh
sha256sum -c lyren-linux-x86_64.tar.gz.sha256
tar -xzf lyren-linux-x86_64.tar.gz
cd lyren-linux-x86_64
cat VERSION
./lyr run --interpret frames.lyr
./lyr build frames.lyr --out frames
./frames
```

Both commands run the same parser over a complete and a partial header.
`VERSION` gives the tag and commit. Keep the relative `lyr` link and
`workspace-tools` together. Use the [source build](../../README.md#get-started)
on other platforms. On Linux AArch64 take `lyren-linux-aarch64.tar.gz` instead, see
[what differs there](../setup.md#on-linux-aarch64). The checksum detects a damaged download. It is not a
publisher signature.

## How publication works

[Checks](../../.github/workflows/check.yml) requires bootstrap, workspace,
native replay, emulation, differential replay, coverage, site integration
and the scheduled Mac slot when selected. Pull requests exercise the
[offline driver](offline.lyr) and a relocated package without publishing.
The test process uses the [local command helpers](local.lyr) directly.
This keeps the GitHub launcher out of the joined test unit. The offline
publisher still exercises that launcher against the fixture CLI.

The ordinary first-stage binder reads the entire joined unit, including
unused functions in each imported module. For taking prefixes, joining
arguments and filling a tag, import [text.parts](../../lyren/bootstrap/text/parts.lyr)
directly. This avoids bringing the search, case conversion and repeat
implementations into all three units. The [text.copy](../../lyren/bootstrap/text/copy.lyr)
module reexports those same operations for general callers.

Keep the offline suite within that limit by reusing the full [substring reader](../../lyren/std/text/rules/substrings.lyr)
for byte comparisons and the [word routines](../../lyren/std/num/words/words.lyr)
for both parsing and writing serial numbers.

The [calendar reader](core/refs.lyr) checks the complete UTC timestamp
`YYYY-MM-DDTHH:MM:SSZ` from the original run. At 15:00 UTC Japan starts
the following day. The reader advances the Gregorian date in a private
copy, rejecting a rollover past year 9999. The result is independent of
the host clock, time zone and date utility. Run
`lyr exec .x/nightly/core/check_refs.lyr` for midnight,
month and century boundaries and invalid timestamps.

The [reply reader](core/replies.lyr) belongs to the GitHub adapter.
Both publishers use it, but the offline test driver only needs the
[planner](core/refs.lyr). The reader compares the final commit or tag
in place and checks the fields immediately before it. A workflow reply
must start those fields after exactly 20 timestamp bytes. Release headers
can vary in length. Only a failed lookup needs an HTTP status. The reader
accepts an initial `HTTP/2 `, `HTTP/2.0 ` or `HTTP/1.1 ` followed by three
digits. Later headers cannot override the first status. Check lookup and
reservation decisions with `lyr exec .x/nightly/core/check_replies.lyr`.

The [mock CLI](mock.lyr) handles `release` first. For API calls the
[endpoint reader](core/records.lyr) matches the entire second argument.
The selected handler still checks every argument before recording the
call. Run the prefix and trailing-slash cases separately with
`lyr exec .x/nightly/core/check_endpoints.lyr`.
The [offline readers](core/records.lyr) own the case names and retry trace.
The mock passes the fixture bytes unchanged. An extra byte in a case name
selects the ordinary reply. Only the exact retry trace changes the reservation
result, while later steps keep the second tag. Run the selector checks with
`lyr exec .x/nightly/core/check_cases.lyr`.
The listing reader requests the reservation result
only on a repeated lookup without a known tag. Check the two lookup
paths with `lyr exec .x/nightly/core/check_listings.lyr`.
Keep imports from each reader together. The joined source includes the
import lists and has little room left in the first-stage binder.

Only the final job for a push to the upstream main branch has write access.
Its last step supplies the job token to the [publisher](publish.lyr).
The [host](host.lyr) passes explicit arguments to programs. Only the
GitHub CLI inherits the environment. No credentials are written to disk.

1. Check the commit against the checkout and the original Actions run.
2. [Read the matching refs](github.lyr). The [planner](version.lyr)
   rejects duplicate serials or ambiguous targets and checks the increment
   for overflow. It uses the largest numeric suffix, including across gaps.
3. Reserve the tag with a create-only Git reference. A concurrent winner
   forces another lookup, with up to 16 retries. No tag is moved or deleted.
4. [Package](bundle.lyr) only the boot manifest's tool files, the license,
   a working example and build metadata. Make the [package for AArch64](../arm_pack.sh)
   from the same install. The [arm workflow](../../.github/workflows/arm.yml) tests that
   package on such a machine. Test the extracted archive outside
   the workspace and attach the archive and SHA-256 file as a prerelease.

Retry the original failed job. An existing tagged commit keeps its
number on that day. A completed prerelease is left alone. A reserved
tag without a release can resume. Conflicting metadata, a draft or
an inconclusive lookup stops publication. A failed run can leave a gap.

The [bundler](bundle.lyr) lends the manifest buffer and the byte count to
[`pack_tools`](core/packing.lyr). Only a complete selection gives the host
a length to save. The full Lyren loop creates the two ASCII markers once
with [literal octets](../../lyren/modules/README.md) and keeps both cursors.
This lets the [module writer](../../lyren/modules/border.lyr) accept a
single writable buffer. Each [read](core/manifest.lyr) ends before the
in-place copy begins. A copy includes its LF and never overtakes the next
record. Each selected or skipped row consumes at least one LF, so the byte
count bounds both loops. A bad tail still rejects the entire selection.
The offline suite checks an overlapping copy followed by a skipped record.

Join the publisher-only packing step to the reader for the Lyren tests.
Keep the source package configuration beside each temporary unit in this
guide. A loose file directly under `.work` inherits the workspace S0 setting.
The tests check the last selection, skipped tail, empty list, failed
copy, adjacent marker positions, bad records and the read limit.

```bash
mkdir -p .work
trial=$(mktemp -d .work/nightly.XXXXXXXX)
cp .x/nightly/core/.config.lyr "$trial/"
{
  cat .x/nightly/core/manifest.lyr
  printf '\nlet env.module := env.x.nightly.core.manifest\n\n'
  cat .x/nightly/core/packing.lyr
  printf '\nlet env.module := env.x.nightly.core.packing\n\n'
  cat .x/nightly/core/check_packing.lyr
} > "$trial/packing.lyr"
lyr exec "$trial/packing.lyr"
```

The [Lyren reference reader](core/refs.lyr) tracks either the highest
serial seen or the serial to retry. A retry is provisional until every row
has passed. `open_listing` validates the date and commit before
returning serial 1 for an empty listing. On nonempty input `daily_row` compares
the fixed prefix, date and dot in place before reading the decimal serial.
The reader scans at most 64 hexadecimal digits for the object ID.
It checks the ASCII ranges directly because no caller needs the value
of a digit. [The planner test](core/check_refs.lyr) compares every
possible final byte with the [numeric decoder](../../lyren/std/num/words/hex.lyr).
Only 40 or 64 digits immediately followed by LF complete a row, including
after a match. An overlong field fails without scanning its remainder.
The full reader counts consecutive serials starting at one. Every number
through that count has appeared exactly once, even when a retry has already
matched. A repeat in that range is invalid. The last row can finish without
a table if it is the first gap. Empty and single-row inputs also need no table.

A completed plan is `no_serial`, `new_tag n` or `existing_tag n`. A malformed
listing or an exhausted range carries no serial. A match at the maximum
serial can still resume. After a conflict, `after_lookup` requires a new
serial to advance. A tag already at this commit can keep an earlier serial.
It rejects a zero supplied in either case.

The reader returns `planned result` when it has an answer. At the first gap
with more rows to read it returns `gap (room, high, first)`. Only that case
needs storage. The [adapter](version.lyr) allocates a zeroed table sized for
the remaining bytes, including the gap row, and inserts that saved row
before reading another. `record_serial`
checks each serial against the initial range and the table through the last
row. The [module writer](../../lyren/modules/border.lyr) requires the
writable table to cross the S0 boundary separately from the listing.
The length-only `prepare` entry point still gives a worst-case size.
For a valid tag, `tag_layout` counts the 19 bytes of `nightly-YYYY-MM-DD.`
and the decimal digits. The adapter allocates the final buffer once and
copies the prefix and date. `write_suffix` checks the remaining length
before writing the dot and serial. The final digit must end at the
buffer length. Check the prefix, first row, tag sizes and two-slot table with
`lyr exec .x/nightly/core/check_refs.lyr`.
The [offline tests](spec.lyr) cover collisions, both orders of a retry,
the largest possible serial and failures after a match.

The [state machine](flow/steps.lyr) has an [executable matrix](flow/matrix.lyr)
and a [dependent model](flow/laws.lyr). The [offline suite](spec.lyr)
checks the matrix directly and reports a failure at `publication transitions`
for a mismatch across eight stages, four observations and three retry budgets.
The suite also checks when another reservation must
advance the serial and when the caller receives a smaller retry budget.
The matrix translates the numeric stages of the model into calls to
`after_lookup`, `respond` and `uploaded`. Check it with the same module names
that [the join script](../join.sh) gives them in the offline suite.

```sh
mkdir -p .work
trial=$(mktemp -d .work/nightly.XXXXXXXX)
cp .x/nightly/flow/.config.lyr "$trial/"
{
  cat .x/nightly/flow/steps.lyr
  printf '\nlet env.module := env.x.nightly.flow.steps\n\n'
  cat .x/nightly/core/refs.lyr
  printf '\nlet env.module := env.x.nightly.core.refs\n\n'
  cat .x/nightly/flow/matrix.lyr
} > "$trial/matrix.lyr"
lyr check "$trial/matrix.lyr"
```

The [publisher](publish.lyr) sends the request selected by `after_lookup`
and keeps the same request to interpret the reply. A reservation can create
a ref or report a conflict. An inspection can report a missing or a
published release. [The state machine](flow/steps.lyr) stops on a reply
for a different request. Only a creation conflict can consume a retry.
Only the upload action lets the host bundle assets. The standalone
`reserve` and `inspect` adapters keep their [numeric results](flow/commands.lyr).

Check the [dispatch cases](flow/check_commands.lyr) with the same module
names. Running the last file alone cannot resolve the two workspace
imports under their joined names.

```sh
mkdir -p .work
trial=$(mktemp -d .work/nightly.XXXXXXXX)
cp .x/nightly/flow/.config.lyr "$trial/"
{
  cat .x/nightly/flow/steps.lyr
  printf '\nlet env.module := env.x.nightly.flow.steps\n\n'
  cat .x/nightly/flow/commands.lyr
  printf '\nlet env.module := env.x.nightly.flow.commands\n\n'
  cat .x/nightly/flow/check_commands.lyr
} > "$trial/commands.lyr"
lyr exec "$trial/commands.lyr"
```

The proof covers transitions in the model. The serial and retry decisions
of the publisher are tested separately. The model omits GitHub, process
execution and network failure.
[The native tests](spec.lyr) cover calendar boundaries, malformed refs,
parallel allocation and reruns. The fixture substitutes the GitHub command
and bundle via explicit source variants. Production selects neither fixture.

[GitHub refs](https://docs.github.com/en/rest/git/refs) ·
[GitHub CLI releases](https://cli.github.com/manual/gh_release_create) ·
[Workflow runs](https://docs.github.com/en/rest/actions/workflow-runs)
