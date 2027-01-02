# Specification and corpus report

The report has three parts. The first one shows the
[evidence for each rule](#rules-and-their-evidence). Then come the matches
of the literal adapter, by family and by specification group, and the totals
of the [compiler adapter](../tests/corpus/README.md#compiler-adapter).
[coverage.lyr](coverage.lyr) prints the first two.
The [progress snapshot](progress/README.md) combines the rule table with the
claims of each shard and the current handoff for the offline dashboard.

For a manual report, build the [native workspace driver](checks.md) and
`probes`. Build the [runner and adapter](../tests/corpus/README.md) in the same
directory `$work`, and
[the lists of all shards](../lyren/.x/tests/README.md#reproduce) in
`$work/lists`. Run
`"$work/runner" "$work" --verify` separately to check fixtures. Run the
full adapter on the same checkout, without a prefix, portable filter or
verification output. Exit 2 means unsupported cases remain. Preserve any
other nonzero exit as a CI failure even if a report can be rendered.

```bash
"$work/runner" "$work" --adapter "$work/literals" > adapter.log
{
  xargs cat < lyren/.x/spec/rules.files
  echo
  tail -c +2 "$work/lists"
  for suite in defaults destruction execution guards inference judgments; do
    echo "# $suite"
    cat "lyren/.x/tests/$suite.jsonl" "tests/compiler/$suite/"{cases.jsonl,rows.txt}
  done
  cat tests/corpus/laws.txt
  echo
  jq -r '[.id,.expect.status] | @tsv' "$work/rows"
  echo
  cat adapter.log
} | "$work/lyr" exec .x/coverage.lyr > report.md
```

[evidence.lyr](evidence.lyr) also writes a line for each program of a transcript,
which this recipe leaves out. For the table of rules alone, end the input with the
empty line behind `laws.txt`, as the document runner does. The first `U` of
`$work/lists` is a request. `$work/rows` holds every legacy ID: the runner writes the manifest
and the rows of the [legacy cases](../lyren/.x/runner/legacy/README.md).

The third section describes case expectations. Each R case links to one rule
by ID. The last section lists every non-pass.
The runner omits individual passes, so the report infers matches from
the remaining IDs and checks all four counts against the final dictionary
before writing Markdown. Truncating the log, duplicating a non-pass or
changing its ID to an unknown one must trap with empty stdout.

A rule with a fixture can still be skipped. A passing rejection means the
adapter matched a rejection expectation. No compiler is invoked on the
corpus by this adapter. The denominator includes unsupported cases.
`probes corpus` then runs the
[compiler adapter](../tests/corpus/README.md#compiler-adapter) twice: with
the lyr of the boot, recorded in compiler.log, and with the
Lyren filters of the same boot, recorded in next.log. It appends both
totals to the report. They never fail the step.

The reader accepts LF lines up to 4,095 bytes, IDs up to 12 bytes, 269 rules
numbered from R001 without a gap, and
246 groups with Markdown-safe names up to 111 bytes. Its fixed table
holds 8,192 distinct IDs. Extend `family_id` and `label` for new families.

## Rules and their evidence

The table has a row for every rule of
[rules.files](../lyren/.x/spec/rules.files): the case that the rule accepts,
the case that it rejects, and the stages that ran each of the two. No row is
written by hand. [laws.lyr](laws.lyr) makes them from what the cases say.

| Evidence | Where it names its rule | Which stages it shows |
| --- | --- | --- |
| [Case families](../lyren/.x/tests/README.md#authoring) | `law := "R131"` in the case | Those of each claim that passes: parser, Lyren checker, dependent checker, evaluator, generator or a model |
| Rows of the suites defaults, destruction, execution, guards, inference and judgments | `"law": "R146"` behind the `"id"` of the row | Those that the pinned rows.txt lists: group analysis, Lyren checker, dependent checker and evaluator |
| [Programs](../tests/elaboration/rules/groups.txt) of the transcripts below tests/elaboration/rules | `// R101: ...` in the first line of the file | Those of the command: `exec`, `exec --native`, `cost`, `check`, `check --dependent`, `fmt`, `expand`, `complete` or `reparse`. A refusal shows the stage of its first error code |
| [laws.txt](../tests/corpus/laws.txt) | The rule itself | The literal adapter, whose log must pass exactly these rules |

`exec --native` counts as the generator, also for a unit that `lyr` compiles straight
[through Coda](../lyren/build/commands.md#native-programs), and so do a case with
[`through := coda`](../lyren/.x/tests/README.md#compiled-code) and `cost`, whose last
program names the rule. A pending claim shows nothing.
Neither does a verdict such as `limit`, `pending` or `unsupported`. In a transcript such
a verdict is an error, since a program that lyr cannot judge has no place there. If
several cases show the same side, the table names the one that the later stages ran.

The group filter runs before the Lyren checker in every replay, but only the
listing of the inference suite prints its verdict, so only a row of that
suite can show group analysis. The
[compiler adapter](../tests/corpus/README.md#compiler-adapter) passes none of
the examples R001 to R269, so it shows no rule.

A model and the literal adapter run no compiler. A rule that they alone show
counts as run by models only. A model computes a value, so its case stands
on the accepting side.

The [document runner](../tests/compiler/document/shards.lyr) prints the line of
numbers over the table and holds a bound for it, how many rules at least run on
both sides. Changes that add evidence need no new number. When it fails there, a
rule lost evidence, so look for the reason before you move the bound. No rule may
rely on a model alone or have nothing. Give a new rule a compiler case.
[One-sided rules](rule-sides.md) explains each remaining empty cell and
the observation to make instead. [rules.txt](../tests/compiler/document/rules.txt) holds
evidence of every kind for an index of its own, and
[rules.out](../tests/compiler/document/rules.out) the page for it.

## CI report driver

Follow the [Linux build steps](checks.md) in a trusted checkout.
Build one LRP7 unit from [`records.lyr`](../lyren/build/native/records.lyr),
[`native_host.lyr`](native_host.lyr) and the following files in this order.
[join.sh](join.sh) puts the process imports of `records.lyr` in front.

| Source | Responsibility |
| --- | --- |
| [report.lyr](report.lyr) | Capture commands, store reports and render the summary |
| [evidence.lyr](evidence.lyr) | Collect the evidence for the rules, for the document runner too |
| [corpus.lyr](corpus.lyr) | Audit fixtures, run models and check adapter responses |
| [replay.lyr](replay.lyr) | Check the pinned Mac seed and the languages of the tree, then compare the UTC and Tokyo runs in separate trees |
| [standalone.lyr](standalone.lyr) | Rebuild native tools and check specialization |
| [bench/reports/native.lyr](bench/reports/native.lyr) | Verify native samples and report timings and RSS |
| [resources.lyr](resources.lyr) | Check builds, storage, smoke tests and timing limits |
| [probes.lyr](probes.lyr) | Dispatch commands and stage packages |

```bash
bash .x/join.sh lyren/build/native/records.lyr \
  .x/{native_host,report,evidence,corpus,replay,standalone,resources,probes}.lyr |
  "$work/bind" > "$work/probes.lrp"
"$work/link" < "$work/probes.lrp" > "$work/probes"
chmod 700 "$work/probes"
```

Count the entire joined source against C0's 122,879-byte limit. The bound unit
starts with `LRP7`, 33 little-endian import indices and the four-byte B0
header. Each remaining instruction takes five bytes. C0's limit of 51,136
instructions applies before it removes unreachable code.

The driver starts processes with inherited environment variables and
captures both streams to anonymous files. Handles are offsets into
a separate file of length-prefixed byte strings, limited to less than 2 GiB.
The driver uses 32 KiB of scratch space to copy and compare large artifacts.
The standalone single-file CLI has no report imports.

A boot builds the [workspace tools](workspace.lyr) with the [packer](pack.lyr).
The resource, smoke and timing steps run its driver with tracing disabled.
`probes units "$work"` lists, in `workspace-tools.c0-units.tsv`, what C0 sees in each
packaged filter, the binder and the linker, the `lyr` and `lsp` processes
and the harness units the checks workflow binds, as [join.sh](join.sh) writes
them: a line that holds only a comment is empty. A row gives the
source bytes, the instructions C0 emits before removing unreachable code and
the tokens it reads, as counted by [c0_count.lyr](c0_count.lyr) built from the
nine core sources. That compiles each unit once more, so only the report does it.
The report fails a packaged tool above 121,855 bytes, 50,111 instructions or
32,585 tokens: 2 KiB, 1,024 and 512 below C0's limits.
Every filter but `lower` and `link` goes through the
[wide compiler](../lyren/bootstrap/c0/core/README.md#units-with-more-tokens),
which C0 compiles first, and keeps the same margins from the limits of that
one. So do the processes `lyr`, `lsp` and `editor`, since the builder makes a
binder with those limits first. The [CLI harness](ci/cli.files)
also needs the wide layout. The report checks the other harnesses against
the smaller 51,136-instruction and 33,097-token limits themselves.
The report also shows the full staging directory size, with a breakdown in
`native-tools-kib.txt`. The checks workflow runs the offline CLI checks and
the manifest, linker, native test and WASI suites with this same package.

A Linux x86-64 boot writes the size, limit and name of each executable to
`workspace-tools.sizes.tsv`. The first two columns count bytes. The limits in
[tool_sizes.lyr](tool_sizes.lyr) count KiB. Add a row for a new tool and
remove it when the tool goes away. Update `tool_count` in the same edit.
An extra or missing executable stops the boot before it writes the report.
The [earlier changes](tool_sizes.md) explain the budgets.

The newly packed driver builds the checker from the source and the
[CI package settings](ci/.config.lyr) staged in the install directory.
The frame reservation requires direct compilation. The checker reads the
ELF headers and file sizes without starting a process per tool. Run
`bash .x/ci/precheck_test.sh --darwin` after a Mac build to exercise the
same reader on a sample directory, including a name mismatch.

For each tool above its limit the boot prints a warning and continues.
The job `check` fails and the report shows the same rows. Follow the
[checks before pushing](ci/README.md#choose-checks-before-pushing) to
catch an increase locally. Keep the tool within its existing limit.
The macOS boot skips this table.

The optional Rust benchmark records the compiler version in `compare.log` when
available.

The builder feeds each B0 tool image directly to the lowerer through an
anonymous file. It runs GNU `sha256sum` on the resulting executable and saves
the 64 hexadecimal bytes in a sibling `.id` file. The workspace driver reads
those identities once per tool per invocation for its cache keys. Keep the
trusted package together and rebuild it after changing any filter. The
identities are cache inputs and provide no runtime integrity check.

From the workspace root on Linux x86-64, create `reports/` with
`mkdir -p reports`. Run `"$work/probes" verify "$work"` for fixture and model
checks, then `"$work/probes" corpus "$work"` for the adapter report. The driver
uses the fixed Linux lowerer to compile and run the coverage renderer natively.
It preserves the adapter log even when checks fail.

After the measurements the workflow opens the pages of the book in the Chrome of
its image. [Suite 61](../tests/compiler/browser/) checks them and leaves the
table of their sizes and times for the report.

Use a clean Linux x86-64 checkout for the full Actions workflow. Its first
compiler build expects a cache miss. The following build must reuse the
same output. The timing step moves only that generated key between cold
builds. Raw RSS measurements, native CSV, Hyperfine JSON and step outcomes
are archived alongside index.md. The limits of the timing step stand in
[resources.lyr](resources.lyr) with the medians that they come from. They leave
five to eleven times as much, since the runners are not equally fast.
