# Derivatives

[replay.lyr](replay.lyr) sends the modules of two tables through the stages of
[coda/grad](../../../../coda/grad/README.md), and the programs of a third one through
`lyr run`. After a boot

```sh
"$(cat .work/boot-path)" run derivatives
```

builds what they need and runs them, as a step of [CI](../../../../.x/ci/README.md) does.
[That step](../../../../.x/ci/derivatives.lyr) puts the filters beside a copy of `lyr`.

| Table | Columns | What it holds |
| --- | --- | --- |
| [values.txt](values.txt) | `NAME \| MODULE \| REQUEST \| ANSWER` | The answer of the evaluator for the module with its derivatives. `verify` has to take it first |
| [refused.txt](refused.txt) | `MODULE \| REASON` | What the stage says that refuses the module |
| [programs.txt](programs.txt) | `PROGRAM \| ANSWER` | The last line of `lyr run` for the unit in programs/, also if it refuses |

A value needs a complete request and an evaluator that exits successfully.
If a tool stops without a diagnostic, the replay reports its name and exit
status. A refusal still has to match the diagnostic in the table.

Four programs are the [examples](../../../../lyren/examples/gradients/README.md). Their
answers are what the programs find, and two of them compare the derivatives themselves.
Every other answer is a whole number worked out on paper, so an export turns the numbers
of its stub into words. `power_at 64 3 4` is the fourth power of 3 with 64 bytes of tape:
81 and 4 × 3³.

The [CLI cases](../../../stdlib/grad/transcript.txt) have what `lyr` refuses without the
filters. They fail while the filters stand beside the `lyr` of the last boot.
