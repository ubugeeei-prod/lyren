# Random images

Suite 63 draws images and compares their programs with a machine that follows
the definition of [B0](../../../lyren/bootstrap/b0/README.md). Every image has
one result: a halt with its output, a trap or a lack of fuel. The lowerers for
Linux treat groups of records as one operation, and a wrong group shows only in
an image that no compiler writes.

| File | Content |
| --- | --- |
| [machine.lyr](machine.lyr) | The machine. It runs one record at a time and notes when each byte was written |
| [draw.lyr](draw.lyr) | The drawing of an image from its number |
| [replay.lyr](replay.lyr) | The comparison |

## What is drawn

A drawn image has the helpers of C0 for slots and indexes, some routines and a
program of 4 to 33 pieces. A piece computes, loads, stores, checks an index,
moves the frame, branches, loops, calls or uses a stream. At the end the program
writes its operands and the first slots of its frame.

- Most pieces find the operands that they need. Some take too many.
- One image in six starts near the end of the operands or of the return stack.
- Half of the index helpers have two wrong offsets, whose errors cancel out in a
  weighted sum. So have some moves of the frame.
- One image in two gets one to three other records, numbers or targets. So a
  branch enters a group, or a helper is only nearly the one of C0.

After the 200 random images come four that read and write a byte inside 4,096
calls or one more. The next 80 also have the function that joins the bits of two
words, as the [generator](../../../lyren/generate/bits.lyr) writes it, and the same
digits for any two slots. In the 42 behind them the operands, the return addresses or
the frames are about to run out where bits are joined, or a helper that this needs has
another number in it, or one record of the function is another one, or a branch enters
the digits.

Another 60 also find the last byte of a word, as `get4` and `put4` of C0 do. In the next
44 the word starts at one of the last six indexes or the first two, the operands are
about to run out, one of the eight records is another one or a branch enters them.

Image 430 keeps the frame of the function that joins bits and puts a large
constant where the first digit would call the load helper. Both lowerers
must read that record as a constant.

## What is compared

Each image goes through the plain lowerer, through `program` or `filter`, and as
a table with the imports of LRP4 or LRP5 through `./link`. Each program runs with
the fuel that the image needs, with 10,000 units more if it ends, with one unit less
and with a part of it. The suite changes the budget in the file of the program for that.

The exit status and the output have to agree. The message on the standard error
does not count, because the compact programs [differ
there](../../../lyren/compiler/backends/native/README.md#compact-linux-programs)
in two cases.

The images are the same in each run. The suite stops at the first difference and
names the tool, the fuel and the image. Its directory then holds the image as
`image.b0` and `image.lrp`, and the program as `image-run`. The suite also fails
if few images write something, since a trap at the start compares nothing.

## Run it

Run the suite alone as the [native replay](../native/README.md) describes, with
the parts of row 63 of [suites.lyr](../suites.lyr) and `bind` and `link` in the
root. With the lowerer and the [linker for
macOS](../../../lyren/build/native_darwin.md) it checks those two.

After a change of the generator, raise the number of images in
[replay.lyr](replay.lyr) for one run.
