# Machine code of Coda

[Suite 55](replay.lyr) checks the parts of the [path to arm64](../../../../coda/machine/README.md).

## Spots

The suite builds the allocator and looks at the spots that it chooses. The
modules are those of the [graph](../graph/modules/), and `sum` is
the [example](../../../../coda/examples/sum.json). Two were written for this
suite: [kept](../graph/modules/kept.json) has a loop whose two ways back
give different inputs, and [full](../graph/modules/full.json) returns its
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
[refusal](../../../../coda/machine/README.md#witness) of the witness. The mistakes
leave a register free that a value still uses, forget a call, take a register of
the system, hide one from the frame, and lose a need, a use or a wish.
`semantics_spill` is a row of the
[execution scenarios](../../../../coda/.x/tests/semantics.jsonl).

A mistake that no module of a line shows can still pass. So add a line with each
new rule of the allocator, and see that it is refused.

## Instructions

[words.txt](words.txt) states the words of the
[encoder](../../../../coda/machine/README.md#encoder).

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
cut -d'|' -f2 tests/compiler/coda/machine/words.txt | tr ';' '\n' > "$work/a.s"
clang -c -arch arm64 "$work/a.s" -o "$work/a.o"
otool -X -t "$work/a.o" | cut -d' ' -f2- | tr -s ' ' '\n' | grep . \
  > "$work/clang"
cut -d'|' -f3 tests/compiler/coda/machine/words.txt | tr -s ' ' '\n' \
  | grep . > "$work/table"
diff "$work/clang" "$work/table"
```

Each function has lines for its smallest and largest numbers and for different
registers in every place. A branch also has to give back the number with which
it waits.

## A model of the processor

The suite runs on Linux and x86-64, so it cannot start the code.
[processor.lyr](processor.lyr) is a model of arm64 for the instructions that
the lowerer writes. It takes a word apart as the manual of the processor does
and shares nothing with the encoder. The arithmetic is that of the
interpreter, whose results
[suite 3](../graph/README.md#runs) compares with Python.

The model stops at any word that it does not know, and at a load or store
outside of the inputs, the results and the stack in use. Registers and the
stack start with odd numbers. At the end the caller's registers have to be as
they were, and an i32 has to have zeros above it.

[simulate.lyr](simulate.lyr) lowers a module and runs a
[request](../../../../coda/graph/README.md#run-a-module) on the model. Its answer
is that of the interpreter, but without fuel.

- All [runs of suite 51](../graph/runs.txt) that end with a result or a
  trap have to end the same way. One of them computes 469 rows of numbers.
- [runs.txt](runs.txt) has runs that show other limits: the machine code may
  use 256 KiB of stack, and a call can pass 15 values.
- Modules of [grow.lyr](../graph/README.md#generated-modules) run in the
  interpreter and on the model, 40 tame ones and 40 wild ones.

## Object files

Each line of [objects.txt](objects.txt) lowers a module to an
[object file](../../../../coda/machine/README.md#object-file) and starts an export
on the model.

```text
NAME | MODULE | EXPORT RESULTS HALF... | ANSWER
```

The file knows no types, so the request has the number of results and both
halves of each input. ANSWER is what the entry returned, and after a 0 both
halves of each result. [start.lyr](start.lyr) reads the file as its format
says. It refuses a relocation, an unknown command and a wrong size.

## Wrong lowerers

Each line of [wrong.txt](wrong.txt) puts a mistake into the lowerer and runs a
request.

```text
NAME | OLD => NEW | MODULE | REQUEST | ANSWER
```

ANSWER is a wrong result, a refusal of the
[witness](../../../../coda/machine/README.md#witness), or the reason why the model
stopped. It shows that a run notices the mistake.
