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

A line of [tools.txt](tools.txt) names a tool of this repository and the file
that it reads. The tool runs in the interpreter of Coda for that.

A line of [refused.txt](refused.txt) changes the image of a program. The last
part is what the lifter has to say about it:

```text
jump_behind | turns | record 326 12 305 | unsupported record 326
```

`record` has the place, the operation and the operand of a record, `byte` the
offset and the value of a byte, and `size` cuts the image. If C0 gives
[turns.lyr](programs/turns.lyr) or [arms.lyr](programs/arms.lyr) other records,
the places here have to follow.
