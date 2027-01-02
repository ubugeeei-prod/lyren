# Memory of a program

Suite 54 runs programs with 1, 4, 15, 16, 256 and 1,024 MiB of
[memory](../../../lyren/bootstrap/b0/README.md#memory). Touching the last byte
passes. One byte more, or an address or a length that wraps, has to end with
exit 1 and leave nothing on the standard output.

| Checks | Inputs |
| --- | --- |
| Loads and stores | [Raw images](images.lyr) whose fourth byte names the memory |
| Arrays | [reach.lyr](reach.lyr) allocates all that the frames leave, then one byte more |
| Words that a backend reads at once | [words.lyr](words.lyr) at the end of 4 MiB and across the first one. The same image also runs with 1, 2 and 3 MiB, where C0's own check of the array lets the word pass |
| Slices of a process | Each import of LRP4 and LRP5 that takes one, with 1 and 4 MiB. [slices.lyr](slices.lyr) reads, writes and opens a file above the first MiB |
| Linux program memory | [wide.lyr](wide.lyr) lowers an image with the [user program lowerer](../../../lyren/compiler/backends/native/program_entry.lyr) at every power of two from 16 to 1,024 MiB. The writable ELF segment must hold the decoded size and one MiB for the stacks. |
| More than 15 MiB | [wide.lyr](wide.lyr) checks addresses and arrays in filters and processes, then words, two slices and the worker row in processes with 16, 256 and 1,024 MiB, and touches each address that has one bit too many. An index past an array of 16 bytes has to end the program there too. The linker refuses a fourth byte that is no size, with and without workers. The binder refuses a wrong number |
| Workers | A worker finds the last byte of the memory in its own copy. Each of its stacks takes 4,096 entries. One more ends the worker, and so does a return without a call |
| Entries | A branch enters an import where no call is left, in a process and in a worker. The return of the import has to trap |
| Budget | The number of [instructions](../../../lyren/bootstrap/b0/README.md#memory) that a program loads at its start, plain and linked for every size. A [budget of its own](../../../lyren/build/native_darwin.md#a-budget) replaces that number with each memory, also for workers, or takes the limit away. The linker refuses one of 0 and one that is too large |
| Length | The longest image that a [tool](../../../lyren/bootstrap/b0/README.md#length) takes, built and run, then one record more. A linker with a 32nd of its budget also links a 32nd of the image that costs it most, with a tenth in reserve |

The suite writes the header `let env.memory` in front of the programs, so one
file serves every size. The [semantics suite](../semantics/) holds the headers
that C0 rejects.

Run the suite alone as the [native replay](../native/README.md) describes, with
the parts of row 54 of [suites.lyr](../suites.lyr). It expects the binder and
the process linker of the checkout as `bind` and `link` in the root. Nothing in
it needs Linux: with the [Darwin linker](../../../lyren/build/native_darwin.md)
under that name, it checks the Mach-O backend. Take the object that the lowerer
writes. The suite changes a copy of the linker, and macOS kills a signed program
whose bytes changed.
