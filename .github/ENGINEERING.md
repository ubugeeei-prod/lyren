# Lyren Engineering Principles

These principles apply to Lyren, Coda, Tono, the bootstrap, the package
tools and the editor. They guide human and AI-assisted work, including
direct commits. They describe how we make decisions. For implemented
behavior, check the [stage contracts](../lyren/.x/spec/contracts.md)
and the evidence for the revision you use.
A design of the language or of the library also answers the
[three measures](../lyren/.x/spec/00-design.md#three-measures): general, controllable
and free of cost.

## State exactly what the evidence covers

Someone deciding whether to use a library, trust a proof or remove a
runtime check needs to know where the evidence ends. Name the revision,
target, inputs, assumptions and observable result. Distinguish a proposed
rule, a runnable implementation and a checked guarantee.

| Evidence | Claim it supports | What still needs evidence |
| --- | --- | --- |
| A case in the corpus | An expected outcome is recorded | The adapter ran it and observed that outcome |
| A passing execution | The selected inputs produced the expected observations | Other inputs, schedules and targets |
| A kernel-checked term | The stated judgment follows under the listed assumptions | Soundness of the kernel and correctness of the generated program |
| A verified release attestation | The artifact satisfies the checked provenance claims | The behavior of the code and the safety of its dependencies |

For example, a proof of an index bound applies to the buffer and lifetime
in its statement. Before removing a bounds check, establish that the
generated load uses the same live storage and index. If this connection
is missing, keep the check or reject the operation. See the
[kernel obligations](../lyren/.x/spec/12-kernel.md#soundness-obligations)
and [checked execution](../lyren/.x/spec/30-execution.md).

Report admitted goals, axioms, trusted foreign operations and unverified
lowering steps alongside the result. Keep timeouts, skipped cases,
unsupported cases and failures visible in [coverage](../.x/coverage.md).
For performance claims include the workload, hardware, tool versions,
build options, cold or warm cache state and repeatable measurements.
Publish regressions and the cost in storage or memory where relevant.

## Keep the expected result independent

The person accepting a change owns its consequences, including generated
code and tests. Read the diff in context. For a behavior change, identify
the rule, a reproducer and an observation that could disprove the change.

- When the same author or agent changes the rule, implementation and
  expected result, give an independent reason for the expectation. Use
  a hand-derived example, a separate model, a published test vector or
  an independently checked proof. Regenerating snapshots alone is circular.
- For a bug, preserve a minimal regression case. When feasible, show that
  it fails on the previous revision and passes on the fix. Exercise a
  nearby valid input as well as the failing boundary.
- Explain removed tests, widened tolerances, changed expected values and
  newly skipped cases. Preserve the old distinction or explain why the
  contract changed. Use differential tests, generated inputs or deliberate
  mutations where a single example could hide a systematic error.
- Identify changes to the seed, kernel, unsafe boundary, verifier, build
  isolation or release authority. Before relying on a stronger guarantee,
  obtain independent human review of the changed assumptions and record
  the review and replay evidence. Until then, mark the guarantee unverified.

## Limit what a project can do

Opening a file, requesting completion or reading a configuration must not run
project commands, disclose its contents or grant network access. Separate
planning, acquisition and execution. Give each action only its declared
inputs, outputs and capabilities. Bound work, memory and output for
untrusted input. If required isolation cannot be enforced, stop before
execution. Enforce host isolation independently of language effect checks.

The [current frozen mode](../lyren/build/packages.md) checks inputs once.
It does not sandbox tasks. Treat a checkout as executable code before
running its build, including setup commands. See the [security policy](SECURITY.md).

## Keep user data local by default

Keep telemetry, automatic crash uploads and external AI requests off by
default. Require informed opt-in for each purpose. Explain the destination,
data, retention and how to withdraw consent. Let users inspect a report
before sending it. Never include credentials or signing keys.

Review diagnostics, generated files, caches and CI logs for private module
names, absolute paths and source excerpts. Use synthetic fixtures. Check
failure paths with a harmless marker and confirm that it stays out of
shared output. Respect the same boundary when sharing context with an AI
service. Permission to read a checkout does not authorize uploading it.

## Account for dependencies throughout their lifetime

Before admitting a dependency, record its purpose, origin, version,
license, transitive inputs, update owner and removal path. Keep a
machine-readable component inventory with releases, including statically
linked code and generated sources. Preserve required notices. Review
changes to authority separately from version compatibility.

Follow the [cryptographic provider policy](../lyren/.x/spec/32-toolchain.md#cryptographic-providers).
Keep signing credentials out of build jobs and dependency control.
Verify the exact artifact and expected publisher before use. Stop on
missing evidence. Preserve the previous verified state and report what
the user can do next.

## Correct mistakes in public claims

When a guarantee fails, identify affected revisions and downstream
artifacts, limit further exposure and correct the claim wherever it was
made. Follow [coordinated reporting](SECURITY.md) for sensitive details.
After a safe disclosure, document affected versions, mitigations, the
fix, regression evidence and any remaining uncertainty.

These principles draw on the [ACM Code of Ethics and Professional Conduct](https://www.acm.org/code-of-ethics),
especially sections 1.2, 1.3, 1.6, 2.4, 2.5 and 2.9.
