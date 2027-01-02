# Programs with a known result

Put one standalone full-dialect program in each `.lyr` file here. Start with
two comments, as in [counting runs](runs.lyr).

```lyren
// use: count runs of equal readings, including the last run
// expect: value 4
```

Give each key once, before the first blank line or declaration. Explain how
to get the answer independently. For instance, [sorting four samples](sorting_network.lyr)
returns the inputs in ascending order, with both copies of 3.

Run one from the repository root with the packed driver.

```sh
lyr exec tests/programs/runs.lyr
lyr exec --native tests/programs/runs.lyr
```

[Suite 70](../compiler/soundness/replay.lyr) in the native job finds the files
recursively, apart from `.config.lyr`. It checks the source and compares each
runner's final value with the header. A missing native run fails the case,
even if the interpreter returned the expected value. No manifest is needed.

Keep attacks and their twins in [soundness](../soundness/README.md) and
command transcripts in [Lyren](../cli/). For a rule of the language, use
the [structured cases](../../lyren/.x/tests/README.md).
