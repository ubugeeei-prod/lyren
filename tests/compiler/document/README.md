# Document suite

The Linux bootstrap job runs [runner.lyr](runner.lyr) with the staged workspace
tools. It builds the [programs over line
documents](../../../lyren/document/tests/README.md) one after another in a single
executable slot. Each run gets a fresh arena. From the same slot it then builds
the [next-dialect syntax tests](../syntax/) and, with
[shards.lyr](shards.lyr), the [conformance shards](../../../lyren/.x/tests/).
