# Judgment scenario programs

Each program realizes one row of [judgments.jsonl](../judgments.jsonl)
under [formal judgments and evidence](../../spec/41-semantics.md) in the
next dialect. Its first line names the row. The
[judgment replay](../../../../tests/compiler/judgments/README.md) checks
each program with the [next-dialect checker](../../../elaborate/), runs
each one that the checker accepts in the
[reference evaluator](../../../interpret/) and lists the verdict that
each row's words call for.

The octets and truth values of the F1–F4 fragment are `u8` and `bool`
here. Lyren has no `if`, so a choice is a match on a truth value. The
[finite model](../judgments.lyr) checks the same local rules without the
checker.
