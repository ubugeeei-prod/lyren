---
name: lyren-workspace
description: Use for Lyren setup, missing lyren, stale workspace tools, selecting the right local test command or reproducing Linux and Apple silicon CI failures.
---

# Bootstrap a workspace and select checks

Start at the repository root. Follow [project instructions](../../../AGENTS.md).

Use a trusted checkout. Read [Linux instructions](../../../.x/checks.md) or
[Apple silicon instructions](../../../lyren/build/native_darwin.md#workspace-integration).
Inspect [the launcher](../../../x) and [boot script](../../../.x/boot.sh) if these disagree.

```bash
uname -sm
git rev-parse HEAD
git status --short --branch
./x boot
./x
./x std_tests
./x check
```

The launcher takes task names. For a CLI subcommand use the packed driver.

```bash
lyren=$(cat .work/boot-path)
"$lyren" tasks
"$lyren" check --dependent tests/dependent/evidence.lyr
```

- An explicit LYREN environment variable overrides the recorded path. Check
  it before debugging an unexpected result. Reboot after changing packed
  tool sources or moving a checkout. Preserve the adjacent workspace-tools
  directory. A successful boot updates the marker at the end.
- Use `./x dev` for SHA-256 checkouts. Use `./x dev --full` to run
  `mlir-translate` directly. On Apple silicon check Xcode command line
  tools. Normal boot needs no MLIR installation. A Linux target artifact cannot run on macOS.
- Inspect [task definitions](../../../.config.lyr). The check group runs lint,
  a bootstrap build, smoke and selected suites. For a CLI, parser or LSP
  regression use the bootstrap job in [checks](../../../.github/workflows/check.yml).
  For reproducibility run the check job. For compiler suites use native.
  Use the current job body with Bash and pipefail in a disposable checkout
  with an empty, private, executable RUNNER_TEMP. Native writes files in
  the checkout root. Some workspace tests require no previous build output.
- If a job fails, keep the first failing stage, input and stderr. Verify a
  writable executable temp directory, tool paths, joined source size and
  platform before changing expectations. Record unavailable comparisons.
