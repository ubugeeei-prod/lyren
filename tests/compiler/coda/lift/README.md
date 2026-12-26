# Suite of the lifter

[replay.lyr](replay.lyr) runs programs of C0 twice, as B0 images and as the
modules that the [lifter](../../../../coda/lift/README.md) makes of them.
[machine.lyr](machine.lyr) runs an image. It is an interpreter of B0 that shares
no code with Coda and counts the records. The module runs in the interpreter of
Coda, as it is and after all passes.

The two runs have to agree in the output and in the end. If the program halts
they also spend the same units, and with fewer units both run out. The head of
[replay.lyr](replay.lyr) says what holds for the other ends.

## Tables

A line of [runs.txt](runs.txt) names a program of [programs](programs), its
budget with the input and the output, and its end:

```text
numbers_zero | numbers | 1000000 < 5 0 > 5,5,0,0,0,1, | trap
```

No line states how many units a program spends, because that changes with C0.

[joined.lyr](programs/joined.lyr) has two sums that become an `and`. The suite counts
them, since a program does the same without.

A line of [tools.txt](tools.txt) names a tool of this repository and the file
that it reads. The tool runs in the interpreter of Coda for that.

A line of [refused.txt](refused.txt) changes the image of a program. The last
part is what the lifter has to say about it:

```text
jump_behind | turns | record 289 12 268 | unsupported record 289
```

`record` has the place, the operation and the operand of a record, `byte` the
offset and the value of a byte, and `size` cuts the image. `table` writes a table of
imports in front, with a number and the first record for two of them. The image of
[meets.lyr](programs/meets.lyr) is too much as it is, so its line changes nothing.

A line of [processes.txt](processes.txt) gives [asks.lyr](programs/asks.lyr) such a table.
Two of its functions become [imports](../../../../coda/lift/README.md#processes) this way:
one writes bytes to a stream, the other ends the program. No interpreter of B0 can run that
image, since the bodies come from a linker. So the line states what the module does, and
it has to do the same after all passes.

A line of [changed.txt](changed.txt) has such changes, too, but the image still
runs. The parts behind them are the input, the output and the end. A branch enters
the sum of [entered.lyr](programs/entered.lyr) there, so it must not become an `and`.

If C0 gives [turns.lyr](programs/turns.lyr), [arms.lyr](programs/arms.lyr),
[entered.lyr](programs/entered.lyr) or [asks.lyr](programs/asks.lyr) other records, the
places in these three tables have to follow.
