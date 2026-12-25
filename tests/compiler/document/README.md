# Document suite

The Linux bootstrap job runs [runner.lyr](runner.lyr) with the staged workspace
tools. It builds the [programs over line
documents](../../../lyren/document/tests/README.md) one after another in a single
executable slot. Each run gets a fresh arena. From the same slot it then builds
the [next-dialect syntax tests](../syntax/) and, with
[shards.lyr](shards.lyr), the [conformance shards](../../../lyren/.x/tests/).

The lists of these shards then give the [evidence for the
rules](../../../.x/coverage.md#rules-and-their-evidence). [rules.txt](rules.txt)
is a sample of such evidence, and [rules.out](rules.out) is its page.

Last it prints how far [ownership, dependent types and
effects](../../../lyren/.x/tests/finish.md) are, as
[finish.lyr](../../../lyren/.x/runner/finish.lyr) counts it. The page and the
cases in [finish.txt](finish.txt) have their answer in [finish.out](finish.out).
