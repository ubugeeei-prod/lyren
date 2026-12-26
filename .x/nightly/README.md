# Lyren nightlies

Each successful push to `main` is eligible for one GitHub prerelease at
the exact commit tested. A push containing several commits builds its tip.
The date in `nightly-2026-12-26.1` is the original workflow creation date
in Japan. The positive decimal number starts at 1 each day and follows
reservation order. Nightlies never update the stable Latest pointer.

## Try a build

Download both files from the same [release](https://github.com/ubugeeei-prod/lyren/releases).
On Linux x86-64 with procfs, in a new directory, run

```sh
sha256sum -c lyren-linux-x86_64.tar.gz.sha256
tar -xzf lyren-linux-x86_64.tar.gz
cd lyren-linux-x86_64
cat VERSION
./lyr exec --dialect full frames.lyr
./lyr build --dialect full frames.lyr --out frames
./frames
```

Both commands run the same parser over a complete and a partial header.
`VERSION` gives the tag and commit. Keep the relative `lyr` link and
`workspace-tools` together. Use the [source build](../../README.md#get-started)
on other platforms. The checksum detects a damaged download. It is not a
publisher signature.

## How publication works

[Checks](../../.github/workflows/check.yml) requires bootstrap, workspace,
native replay, emulation, differential replay, coverage, site integration
and the scheduled Mac slot when selected. Pull requests exercise the
[offline driver](offline.lyr) and a relocated package without publishing.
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
   a working example and build metadata. Test the extracted archive outside
   the workspace and attach the archive and SHA-256 file as a prerelease.

Retry the original failed job. An existing tagged commit keeps its
number on that day. A completed prerelease is left alone. A reserved
tag without a release can resume. Conflicting metadata, a draft or
an inconclusive lookup stops publication. A failed run can leave a gap.

The [state machine](flow/steps.lyr) has [executable cases](steps_spec.lyr)
and a [dependent model](flow/laws.lyr). The proof covers transitions in
the model. It does not model GitHub, process execution or network failure.
[The native tests](spec.lyr) cover calendar boundaries, malformed refs,
parallel allocation and reruns. The fixture substitutes the GitHub command
and bundle via explicit source variants. Production selects neither fixture.

[GitHub refs](https://docs.github.com/en/rest/git/refs) ·
[GitHub CLI releases](https://cli.github.com/manual/gh_release_create) ·
[Workflow runs](https://docs.github.com/en/rest/actions/workflow-runs)
