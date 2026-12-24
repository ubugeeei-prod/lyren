# Machine code of Coda

Suite 55 checks the parts of the [path to arm64](../../../coda/machine/README.md).

## Spots

The suite builds the allocator and looks at the spots that it chooses. The
modules are those of the [graph suite](../coda-graph/modules/), and `sum` is
the [example](../../../coda/examples/sum.json). Two were written for this
suite: [kept](../coda-graph/modules/kept.json) has a loop whose two ways back
give different inputs, and [full](../coda-graph/modules/full.json) returns its
27 inputs in the opposite order.

[spots.txt](spots.txt) states the spots of every value.

```text
NAME | MODULE | ANSWER
```

"; " stands between the lines of the answer. A change of the choice changes
these lines. Look at the new ones: a value should have the register that it
arrives in or goes to, and only `slots` has values in slots.

## Wrong allocators

[refused.txt](refused.txt) shows that the witness notices a wrong choice. Each
line builds the allocator with one mistake.

```text
NAME | OLD => NEW | MODULE | ANSWER
```

The first OLD in the joined source becomes NEW. The answer ends with the
[refusal](../../../coda/machine/README.md#witness) of the witness. The mistakes
leave a register free that a value still uses, forget a call, take a register of
the system, hide one from the frame, and lose a need, a use or a wish.
`semantics_spill` is a row of the
[execution scenarios](../../../coda/.x/tests/semantics.jsonl).

A mistake that no module of a line shows can still pass. So add a line with each
new rule of the allocator, and see that it is refused.

## Generated modules

Modules of [grow.lyr](../coda-graph/README.md#generated-modules) go through the
allocator as well, 40 tame ones and 40 wild ones. Nothing states their spots.
The witness has to accept them all.

## Instructions

[words.txt](words.txt) states the words of the
[encoder](../../../coda/machine/README.md#encoder).

```text
REQUEST | ASSEMBLY | WORDS
```

[encode.lyr](encode.lyr) answers the request, which names a function of the
encoder and its numbers. The assembly was written by hand from the meaning of
the function, and the words come from clang. The suite needs no assembler. To
compare the last two columns again on macOS, print both and look for a
difference:

```bash
work=$(mktemp -d)
cut -d'|' -f2 tests/compiler/coda-machine/words.txt | tr ';' '\n' > "$work/a.s"
clang -c -arch arm64 "$work/a.s" -o "$work/a.o"
otool -X -t "$work/a.o" | cut -d' ' -f2- | tr -s ' ' '\n' | grep . \
  > "$work/clang"
cut -d'|' -f3 tests/compiler/coda-machine/words.txt | tr -s ' ' '\n' \
  | grep . > "$work/table"
diff "$work/clang" "$work/table"
```

Each function has lines for its smallest and largest numbers and for different
registers in every place. A branch also has to give back the number with which
it waits.
