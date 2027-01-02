# Progress snapshots

Run these commands from a trusted checkout on Linux x86-64 or Apple silicon.
Use [the boot guide](../setup.md) for the first step.

```sh
./x boot
./x progress
./x tui
```

Choose `./x tui` for a terminal or `./x dashboard` to package a portable
HTML file. Both read the same saved snapshot. Each works independently.

Use `./x progress --check` to run the same offline collector without
replacing `.work/progress.json`. It reads both shard lists together, so
a duplicate ID across files fails even when each file passes on its own.
The [local precheck](../ci/README.md) selects it for changes to the case
sources, lists, reader, collector or launcher.

## Follow main

After `./x boot`, run `./x dashboard --watch` and open the printed loopback
URL. Leave the command running. It needs Git, tar and Node 24. It fetches
the `main` branch of `origin` on startup and every 30 seconds after a check
finishes. Change the interval or port with, for example,
`./x dashboard --watch --interval 15 --port 4174`. Port zero asks the system
for a free port. Stop the server with Ctrl-C.

The host updates only the remote-tracking branch `origin/main`. It reads
the corpus, rules and handoff from one commit at a time in a private
directory. The watcher builds the collector, dialect counter, case reader
and coverage program from local sources once at startup. A refresh does not load the
checkout's `.config.lyr` again. The host refuses a commit with symbolic
links in this data or an unexpected path in a manifest. Your
current branch, index, edits and saved files in `.work` stay in place. The
live view uses the issue links in the commit. Add `--github` to
`./x dashboard --watch` to refresh open issue counts on each poll, even
when the commit stays the same. This needs `jq` and an authenticated `gh`.
The watcher does not look up individual linked issue titles or states.

The page keeps your search, comparison and open work areas when the measured
revision changes. A selected topic that no longer exists stays visible as
unavailable until it returns or you clear the filter. The watcher keeps a
private copy of the tools it needs so you can run another boot.
If a fetch or collection fails, it marks the
last good snapshot as stale and tries again. The terminal names the step that
failed but not the output of Git. Run `git fetch origin main` to see it. The
host cannot ask for a password, so set up a credential helper or an SSH agent.
If you open a local JSON file, select **Follow origin/main** to resume.
Restart the command after updating the local tools to read a newer corpus
format.

## Generate data

Only `./x progress` updates `.work/progress.json`. The
[collector](main.lyr) reads the working tree and writes a temporary file.
The launcher replaces the previous snapshot on success. If a shard fails
to parse or a case ID occurs twice, fix the reported input and run the
command again. No browser, network or JavaScript runtime is needed.

The [resources workflow](../../.github/workflows/resources.yml) runs the
collector on pushes to main, on its daily schedule and on manual runs.
Download `progress.json` and `dashboard.html` from the same resources artifact.
The workflow retains each artifact for 30 days and needs only read access.

### Lyren source share

Overview shows the share of tracked `.lyr` files that select Lyren at the
snapshot revision. The [counter](../languages/README.md#tracked-lyren-dialects)
reads the commit in both modes, even when a local snapshot reads unstaged
corpus changes. A watcher supplies the same revision it archived. The counter
never evaluates configurations from that revision.

The optional `sourceDialects` object partitions those files into `full`,
`s0`, `configurations` and `unresolved`. The denominator includes all four
counts, including test fixtures. The last two keep S0 configuration files
and uncertain selections visible. Command overrides, embedded programs and
boot units need separate checks. Older snapshots omit this panel.

### Link GitHub issues

Add one case ID or rule ID and one issue number per line to
[issues.txt](issues.txt). Use a single space. A target can have several
issues and an issue can cover several targets. For example, the three
cases named in [#3114](https://github.com/lyren-lang/lyren/issues/3114)
include `RUN.PROG.142 #3114`. Unknown IDs and invalid numbers fail collection.

The collector writes the case rows once, in manifest order. After the case
reader checks uniqueness, the index stores an address for each ID. It reads
the rows in windows so that the report does not need a second copy of every
claim in its arena. The watch test links every case in reverse order, then
adds an unknown ID and checks that the previous snapshot survives.

The [indexer](issues.lyr) also reads the test file links and inclusive rule
ranges under `Scope` in the [decision queue](../../lyren/.x/spec/39-open.md),
and the issue links in the [handoff](../../.github/START_HERE.md#current-handoff).
The [target reader](parse/check_targets.lyr) checks each linked test path
against a whole line in the shard manifest. A decision row with several
files and issues lists the issues in order for each file.
The [source check](parse/check_sources.lyr) distinguishes an unrelated
file from an unlisted Lyren source. An unclosed second link fails after
the first file's associations have been written to the temporary report.
An issue about a file appears once for that file. Only direct associations
count as linked cases. Closing an issue leaves all claims unchanged.

`./x progress` collects these links offline. Use `./x progress --github`
with `jq` and an authenticated `gh` to look up titles and states for linked
numbers and labels for all open issues. Both queries are read-only. If either
fails, the last snapshot stays in place. A later offline refresh drops the
metadata. The viewers label issues without a recorded state **Unverified**.

Run `./x dashboard` to see **Open issues** on Overview and Issues. The total
counts each open GitHub issue once and excludes pull requests. An issue can
count under several labels. T0, T1 and T2 break down the bugs by priority.
Each count links to the matching GitHub search. The terminal overview shows
the total and the bug counts. These counts are independent of linked issues.
The resources workflow collects open issues but skips this panel if GitHub
is unavailable. A snapshot without counts never implies zero open issues.

### Check the collector

The [command planner](parse/commands.lyr) separates queries that read from
`/dev/null` from filters that consume a new record. The
[plan check](parse/check_commands.lyr) pins the Git tree and batch arguments,
the local tools and their input files.
The native collector fills in paths and the revision, then forwards each
child's standard error. On a nonzero exit it also sends the command line
and captured standard output to standard error before failing collection.
Only a successful child contributes data to the snapshot.

The [shard check](parse/check_shards.lyr) distinguishes the final zero byte
from a zero inside a path. Each path must end with LF. The first space on a
T row separates its case ID from the claims. A row without a space retains
the whole ID and fails the missing-claims check.
The [case row check](parse/check_case_rows.lyr) distinguishes the final
zero byte from a read past it. Detail text after the last claim is allowed.
The same text by itself leaves the case without claims.

The [claim reader](parse/claims.lyr) pairs a phase with a complete
`pass` or `pending` word before a space, semicolon or LF in a T row.
For example, `a passed b pass; c pending` contributes only `b` and `c`.
The phase totals come independently from the [U report](../../lyren/.x/runner/summary.lyr).
The [header check](parse/check_headers.lyr) bounds each label to its line.
A missing count label stops before `caseCount`. A missing phase label stops
after the count and the opening of `phases`. Neither failure publishes the
partial snapshot.

The [decimal check](parse/check_decimal.lyr) covers both summary and
coverage counts. Like [the report reader](../report.lyr), the collector
accepts a digit after 429496728 but rejects one after 429496729. A space
or control byte ends the count. A nondecimal byte above space reports a
bad digit before the size check.

The [decimal writer](parse/check_numbers.lyr) emits every JSON integer
into bytes 16 through 25 of the [transfer window](../../lyren/build/native/records.lyr).
It returns the width of the suffix to write, leaving the four driver words
intact. The collector writes that suffix before the next transfer.

The [phase check](parse/check_phases.lyr) covers both entries in
`syntax 86 pass and 0 pending, run 1 pass and 20 pending` and distinguishes
a truncated field from a wrong pass or pending label.
The [totals check](parse/check_totals.lyr) adds the two phases to get
87 passes and 20 pending claims. It checks wrapping addition and the
first error when both counts are malformed.

The [evidence check](parse/check_evidence.lyr) exercises the four counts
and the two witness columns of the [coverage report](../coverage.lyr).
A header beginning with `Rule` is skipped. A row starting with `R` and a
digit must include both pipe separators, even if a witness is absent.
The [count check](parse/check_counts.lyr) keeps the search for all four
counts on the third line. The collector reads the rule total before
reporting a missing intermediate field or a missing final count.

The [witness check](parse/check_witnesses.lyr) skips non-rule lines and
tracks the title and both witness spans. A leading dash gives JSON `null`.
An empty cell gives `""`. An unterminated rule can reach the writer before
the next read fails.

The [case scanner](parse/cases.lyr) feeds the same hash to insertion and
lookup. The [collector unit](report.files) joins it with the record store
and JSON writer. The check below splits both an ID and its claims across
windows. For `AB` the hash is 65 × 31 + 66, or 2081. The five-slot table
puts it at byte offset 8 after mixing.

The [window check](parse/check_index.lyr) resumes a split ID at a different
buffer offset. Its address in the record store stays fixed. A zero address
means the ID was already indexed, so scanning resumes in the claims until
the next LF.

The [window insertion check](parse/check_window.lyr) follows a split ID,
a second row and a failed insertion through the same two slots. The
[reader](parse/cases.lyr) first scans the immutable record window. It passes
the resulting event to `advance_index` with the writable table. Keeping
these operations separate lets the [module writer](../../lyren/modules/README.md)
enforce its rule against passing two potentially aliased buffers from S0.

The [insertion check](parse/check_slots.lyr) places `ABI.EDGE.094` and
`ABI.EDGE.095` in a five-slot index. Both start at byte 16, so the second
address wraps to byte zero. Addresses use four little-endian bytes and
zero marks an empty slot. A lookup compares the space after the ID too,
so `ABI.EDGE.09` cannot select either row.

The [lookup check](parse/check_probe.lyr) exercises the record boundary.
A candidate at address 262 fits a four-byte comparison ending at 266.
If the record ends at 265 the lookup skips that candidate and wraps to
the next slot. The native driver compares only complete spans.
The [case key check](parse/check_keys.lyr) compares the in-memory issue
target with a candidate in a record window. The hash excludes the space
after the ID, but the comparison includes it. A long target can cross
windows without reading the issue list from the record store again.

Keep the insertion diagnostic in the failure branch. An S0
[byte literal](../../lyren/.x/spec/s0/README.md#byte-literals-in-revision-3)
allocates on every evaluation. A message per ID can exhaust the arena
before the first batch of issue links. The
[watch test](../dashboard/watch.test.mjs) links every ID in reverse order
to exercise this path.

The [Lyren reader](parse/links.lyr) splits the issue list into batches
of 128 nonempty rows and reads the decimal numbers in each source of links.
The [row check](parse/check_rows.lyr) exercises blank lines, a missing
target, a doubled space and an unterminated final row. The collector supplies
the final zero byte. It validates each issue number before looking up the
target, so a bad number cannot be masked by an unknown case or rule.
The [reference check](parse/check_references.lyr) pairs an invalid rule
with an invalid issue number, then corrects the number to expose the rule
error. An ID beginning with `R` but longer than four bytes goes to the
case index.

The [span searches](parse/spans.lyr) stop at the end of the current field
or line. The [handoff check](parse/check_handoff.lyr) looks for the header
at a line start and skips one separator line. A missing header and an empty
table have separate diagnostics. If the scan reaches an unterminated line
before the first row, collection stops silently with status 1.

A handoff column needs a space on each side of the pipe. An escaped
pipe inside a cell stays in the text, and a partial separator at the end of
a row cannot supply a missing column. The area list and its issue links
use the same [three cell spans](parse/check_cells.lyr), including empty
cells. The [area check](parse/check_areas.lyr) covers both passes' row
reader. A missing separator fails before a missing closing pipe. A complete
final row without LF is written before the next read exits silently with
status 1.

The [decision queue check](parse/check_queue.lyr) distinguishes a level-two
heading, a `Scope ` line and an issue table row. A heading starts a new
scope even when it has no issue link. A deeper heading leaves it unchanged.
The [queue reader check](parse/check_decisions.lyr) skips unrelated lines
and returns the offsets of the next heading, scope or source row. The issue
column must end on the same line. A missing final LF still causes a silent
failure after the last line.

In a decision queue scope, both `R001-R003` and `R001–R003` include
all three rules. The [scope check](parse/check_scope.lyr) follows a mixed
line through both separators and a singleton, then checks that the writer
stops after the upper endpoint. The [range check](parse/check_rules.lyr) uses the same
upper bound for explicit targets and both endpoints of a range.
Validate the first rule before checking that the second
has all three digits. For example, `R000–R02` fails on zero first, while
`R001–R02` reports an incomplete range.
The [rule writer](parse/check_rule_text.lyr) reuses four bytes per range.
It writes the leading `R` and all three digits each time. A short buffer
or a value outside 1 through 999 leaves the previous target intact.

The [field scanner](parse/fields.lyr) leaves ordinary UTF-8 runs intact.
It distinguishes quotes, backslashes, tabs and carriage returns from the
other control bytes below 32, which fail collection.
The [escape check](parse/check_escapes.lyr) verifies both bytes of each
JSON escape. An invalid control byte stops the writer before it emits the
current run. A previous run ending in a valid escape has already been written.

Run the focused Lyren checks with the packed driver, then exercise
the joined collector.

```sh
lyr=$(cat .work/boot-path)
for source in .x/progress/parse/check_*.lyr; do
    "$lyr" build "$source" --out .work/check_progress || exit 1
    .work/check_progress || exit 1
done
./x progress
```

### JSON version 1

| Field | Meaning |
| --- | --- |
| `schemaVersion` | Integer 1 |
| `revision`, `generatedAt` | Git HEAD for links and UTC collection time. Local edits can differ from HEAD. |
| `caseCount` | Distinct conformance IDs checked by request U of the [case reader](../../lyren/.x/runner/lists.lyr) |
| `claims`, `phases` | Numbers marked `pass` and `pending`, in total and for each phase |
| `shards` | Each [listed](../../lyren/.x/tests/README.md#where-to-add-a-case) path relative to `lyren/.x/tests/` and its cases. Each case has an `id`, a `claims` map from phase to status, and the remaining text of its T row in `detail`. |
| `ruleCounts` | Rule totals for compiler evidence on `both` sides or `one` side, `model` evidence alone, and `none` |
| `rules` | Rule ID, title, accepting and rejecting witnesses from [coverage](../coverage.md#rules-and-their-evidence). A missing witness is null. |
| `areas` | The area, current state and next step in the [handoff](../../.github/START_HERE.md#current-handoff). These cells retain inline Markdown and the observation date in the guide applies. |
| `issueLinks` | Array of `{number, kind, target}`. Kind is `case`, `source`, `rule` or `area`. Targets are case IDs, shard paths, rule IDs or original area cells. Older snapshots can omit the array. |
| `issues` | Optional array of `{number, title, state}` from GitHub. State is `OPEN` or `CLOSED` at collection time. |
| `openIssues` | Optional array of `{number, labels}` for every open issue in the repository. Labels are names. An empty array means no open issues. |
| `performance` | Optional [resource measurements](#performance) taken by CI on this revision. |
| `performanceHistory` | Up to 30 earlier measurements, each with `generatedAt` and `performance`. Optional. |

One case can claim a passing check and a pending execution. It counts
once among cases and twice among claims. The pass rate for a phase uses
only claims that name that phase. A rule may have no rejecting example.
These counts describe recorded expectations. Use the [replay](../checks.md)
to verify the behavior of the current compiler.

## Display data

### Terminal

`./x tui [progress.json]` uses Node 24 and the boot tools. The default path
is `.work/progress.json`. The [host](../dashboard/terminal.mjs) uses the
same [snapshot reader](../dashboard/snapshot.js) as the browser. It passes
validated rows and keystrokes to the [Lyren viewer](../dashboard/tui.lyr).
No npm install or HTML build is required. A pipe or `TERM=dumb` prints a plain
summary with Node alone.

For an interactive session the launcher builds the whole viewer
with the selected `lyr`. The host sends a table of UTF-8 rows once,
then a key and the size of the window for each frame. The viewer keeps the table
and a reusable index of matching rows. [Keys](../dashboard/core/keys.lyr)
distinguishes browsing, editing a query and reading details. Only a change
of page or query needs a new index. [Filters](../dashboard/core/filter.lyr)
match issue and category tags exactly and fold ASCII letters in free text.
[Layout](../dashboard/core/layout.lyr) measures and wraps at character boundaries.
[Screen](../dashboard/screen.lyr) writes the terminal escapes and ends each
frame with a zero byte and a byte for the lyre. Exit 42 asks the host to reload.

The overview draws each phase as a string of `./x boot`. The thick part in brass is what
passes and the thin part is what waits. In a window of at least 104 columns and 24 rows
the lyre of the boot stands beside it, with the six phases as its strings from left to
right. A string of dots is a phase in which nothing passes yet. Select a phase to pluck
its string. The lyre needs `.work/lyre`, which a boot in a terminal keeps on a Mac with
Apple silicon. If its sources have changed since, or on another system, the overview
stands alone.

`NO_COLOR` turns the colors off, a locale without UTF-8 gives an ASCII form, and
`LYREN_MOTION=reduced` shows the lyre at rest.

| Key | Action |
| --- | --- |
| `1` to `5`, Tab, left or right | Switch between Overview, Cases, Rules, Areas and Issues |
| `j` / `k`, arrows, PgUp / PgDn, `g` / `G` | Move, page, jump to the start or end |
| `/`, then Enter | Search text or an exact issue number such as `#3114`. In Cases, try `@pending` or `@syntax`. |
| Enter | Follow a group, issue or file, or open the selected record |
| `i` / `d` | Visit the first linked issue or read the full detail |
| Esc | Close detail, clear the search or go back |
| `r` / `q` | Reload the saved file or quit |

For example, press `5`, type `/#3114` and press Enter twice to see the
linked cases and files separately. A second terminal can refresh the JSON
while the viewer is open. Press `r` to return to the updated overview.

### Browser

Open `.work/dashboard.html` after `./x dashboard`. Follow a phase, topic or
rule to its cases, or search for `#3114` to follow its links. **Open JSON**
replaces the current view. **Compare** takes one or more earlier files and shows
the current counts minus those of the newest file selected. The performance
chart uses all selected runs. Save a copy with **Download JSON**
before refreshing if you need a local baseline.

On the overview, **Compare** also matches each claim by case ID and phase.
It separates claims that now pass, claims that went back to pending, new
pending claims and pending claims that disappeared. Moving a case to a
different file keeps the match. Removing a phase does not resolve its claim.

The [viewer](../dashboard/index.html) has no compiler dependency. Open it
directly and choose a file, or serve the root of the repository over HTTP and open
`/.x/dashboard/index.html`. It takes `progress.json` from its own directory or else from
`.work`. Reload after replacing the JSON. The viewer checks the schema, unique IDs and
totals before replacing the display. It reads selected files locally.

For one portable file, `./x dashboard` embeds the saved JSON, the viewer, the
fonts and the mark in `.work/dashboard.html`. The file loads nothing else. The command
runs no probes. A previously packaged HTML file keeps its snapshot until you open another
JSON file or package it again.

### Performance

Open the `dashboard.html` in a [resources artifact](../../.github/workflows/resources.yml)
or use **Open JSON** with its `progress.json`. Use **Compare** with a second
artifact's earlier JSON. The browser shows medians, ranges and sample counts.
The run link leads to the original reports. Local collection and watch mode
do not run benchmarks. Open a CI snapshot for measured values.

The job attaches `performance` after collection. The reader checks its
`revision` against the snapshot. `run` is the Actions run ID. `host` records
the OS, architecture, CPU name, family/model/stepping and logical CPU count.
The fields `native`, `resources` and `timing` give the step outcomes. A failed,
cancelled or skipped step contributes no measurements.

| Input | Fields and units |
| --- | --- |
| [Native CSV](../bench/reports/native.lyr), `lyr` and `mix_full` | `program` holds the [S0](../bench/mix.lyr) result and `full` the [Lyren](../bench/mix_full.lyr) result. Each records executable `bytes`, `samples`, `medianNs`, `minNs`, `maxNs` and peak RSS in `peakKiB` (null when unavailable). Wall time includes startup and file I/O. |
| Other rows in the same CSV | `peers` holds the same fields for each available compiler among `rust`, `go` and `zig`. |
| [Vector searches](../bench/std/search.lyr) | `searchSeconds.regular` and `searchSeconds.pure` hold seven process times each for `vec.search` and `vec.search_pure`. Both use the same two million queries and check the result before timing. |
| [Compiler build](../resources.lyr) | `buildKiB.miss` and `buildKiB.hit` are process peaks from separate, verified builds. |
| Hyperfine exports | `seconds.miss`, `seconds.hit` and `seconds.dag` hold the raw samples for the compiler builds and the [100,000-node graph](../bench/scale.md). These run on the schedule and manual dispatches. |
| [Boot sizes](../tool_sizes.lyr) | `tools` contains each tool's `name`, `bytes` and byte `limit`. The fullest budgets come first. The change compares bytes even if the limit changed. |

The search probe runs on scheduled and manual resource jobs. The viewer
compares both medians within a run. Trends require the same host and
`inputs.search` source hash. A failed or skipped probe carries its status in
`search` and no samples. Snapshots from before this probe remain readable.

The comparison table divides the Lyren median by the median of each
implementation in that run. Values above 1 mean the full build took longer.
Earlier snapshots with only `program` label the numerator as S0. They never
supply a baseline for a full build. All new successful native reports require
both Lyren rows with the same [seven seeds](../bench/README.md#native-process-probe).

**Trends** covers the 7 or 30 days ending at the current snapshot's UTC time.
Each point links to a run. The viewer counts a run ID once. It skips missing
values and different hosts. For native and graph results it also compares
the Git blob IDs of the benchmark sources in `inputs.mix` (S0), `inputs.mixFull`
(full) and `inputs.dag` (graph). Compiler builds always target `//bootstrap:compiler`.

The resources job restores recent measurements from the Actions cache.
Only scheduled runs save the next history, keeping at most 30 distinct runs.
A missing or invalid cache leaves the current snapshot usable. Select
additional snapshots with **Compare** to fill gaps or include push runs.
**Clear comparison** removes the selected comparisons and keeps the embedded history.

Percent changes use the earlier measurement as denominator. The chart
compares its first and last points. **Increases to recheck** compares the
current value to the previous matching run for each metric. Even with the
same CPU, CI runs can differ in load and software. Verify a suspected change with repeated
[paired measurements](../bench/performance.md) of the same workload.

The packaged HTML also embeds the [Are We Fast Yet?](../bench/awfy/README.md)
reference table. Select a language for the geometric mean of 12 Lyren-to-peer
median ratios. The date, timing conditions and table come from the same
`## Results on …` section. When updating it, keep the conditions in the first
paragraph as plain text. These historical values never enter the CI chart or
the list of increases.

### The look

The dashboard and the [site](../../site/DESIGN.md) are one product. Colors and faces come
from [palette.css](../../site/ui/palette.css), and [style.css](../dashboard/style.css)
brings only the layout. Both are dark in either setting of the system. A print has dark
ink on white paper.

The overview answers four questions in order. How far is it? The large ring shows the
share of the claims that pass, with its number inside and the rest as the headline. A
ring of the same form follows for each phase and each topic, the topic with the lowest
share first, and one for the rules of the specification. Is main green? A snapshot cannot
know, so the filled button leads to the checks of its commit. What is in work? The open
linked issues, those with the most cases, files, rules and areas first. What is next? The
next step of each work area.

A ring starts at the top and goes with the clock. Its angle is the share, so rings can be
compared with each other. No number rounds to 100% while a claim is pending, and the gap
of a ring never gets too small to see. With **Compare** a line across each ring shows
where the share stood in the earlier file.

Shapes carry each state, so the page also reads without its colors:

| State | Shape |
| --- | --- |
| Claims that pass | A solid ring or string |
| Pending claims | A gap in the ring or a row of dots |
| Rule with evidence on both sides, on one side | A star, half a star. In the ring its full width, half of it |
| Rule with models only, without evidence | A small ring, a dot |
| Issue that is open, closed, unverified | A ring, a disk, a broken ring |

Around the large ring each string is one file of cases, the files of a topic stand
together, and each star on a string is a pending claim. Point at a string to read its
name, and click it to see its cases. The search on the page Cases does the same for the
keyboard.

## Verify

The [protocol test](../dashboard/terminal.test.mjs) compares complete frames,
including both final bytes, and checks short input without a terminal.
Use Expect for the [pseudo-terminal test](../dashboard/terminal.test.exp).
Use Node 24 with Playwright and Chromium for the
[browser tests](../dashboard/dashboard.test.mjs).

```sh
./x progress
node --test .x/dashboard/terminal.test.mjs
env -u NO_COLOR expect .x/dashboard/terminal.test.exp
./x dashboard
node --test .x/dashboard/watch.test.mjs
node --test .x/dashboard/{dashboard,dialects,issues,performance}.test.mjs
```

The tests recount claims, check the manifest, exercise linked issues,
filtering, comparison and invalid files, and check desktop and phone widths.
They also check that the page loads nothing, the contrast of each text on the screen
and in print, the way of the keyboard, reduced motion and very long titles.
The terminal test also checks that quitting and Ctrl+C restore terminal settings, the
forms without color and without UTF-8, and the lyre if there is a painter.
