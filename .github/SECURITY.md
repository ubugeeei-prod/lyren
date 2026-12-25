# Security policy

Lyren is pre-alpha. There is no stable security support window. Include
the exact commit or artifact you tested. Reports about older revisions
are welcome, especially if the problem may affect current builds.

## Report a concern privately

Use **Report a vulnerability** on the [repository advisories page](https://github.com/ubugeeei-prod/lyren/security/advisories)
when the option is available. If it is unavailable, open a [contact request](https://github.com/ubugeeei-prod/lyren/issues/new)
asking only how to reach a maintainer privately. A suitable public message
is “Please provide a private security contact.” Wait for a private channel
before sharing details. See [GitHub's reporting guide](https://docs.github.com/en/code-security/how-tos/report-and-fix-vulnerabilities/report-privately).

Report suspected unsound proofs, unsafe behavior in safe code, unintended
code execution, leaked private data and package verification failures.
In private, include the affected component, revision, platform, expected
and observed behavior, likely impact and a minimal synthetic example if
safe to share. Remove credentials, personal information and proprietary
source. Keep sensitive details out of public issues, commits and CI logs.

`internal proof` as the verdict of `lyren check` means that two checks of one proof
disagree. Lyren does not accept that program, but one of the two is wrong, and it may
take a wrong proof elsewhere. Report the program as a suspected unsound proof.

## Using pre-alpha builds

Run workspace commands only on trusted inputs or in an isolated environment
without credentials. The [bootstrap lock](../lyren/build/packages.md)
detects accidental changes. It provides no publisher authentication.
Frozen builds do not isolate tasks. Check the [implementation stage](../lyren/.x/spec/contracts.md)
before relying on a design guarantee.

A proof about numbers that lets `lyren check` leave a check out counts only if [two
replays](../lyren/audit/README.md) that share no code accept its certificate. No kernel
checks it. What both replays rest on is [listed](../lyren/audit/README.md#what-it-cannot-see).

## Maintainer response

Limit access to the report. Reproduce in isolation and determine which
releases, cached outputs and downstream builds may be affected. Coordinate
a mitigation, fix and disclosure with the reporter and affected maintainers.
Keep sensitive regression inputs private until disclosure is safe.
Publish the affected range, corrective actions, verification evidence
and remaining limitations. Correct inaccurate safety claims promptly.
