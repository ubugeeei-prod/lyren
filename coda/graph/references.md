# References to functions

[Coda graphs](README.md)

A reference is a value that stands for a function of the module. A call through it does not
say which function runs. This is the profile [P2](../.x/spec/extensions.md#p2) as far as the
package has it. The verifier, the interpreter, the passes and the compilers for
[WebAssembly and WASI](#in-webassembly) know references, and so do the lowerers for all
processors for [Linux and macOS](#on-a-processor).

```text
coda 2 {
  type #0 := fn(i32) → i32
  export @main
  @next(%0: i32) → i32 {
  ^0:
    %1 := %0 + 1:i32
    ← %1
  }
  @twice(%0: #0, %1: i32) → i32 {
  ^0:
    %2 := (%0)(%1)
    ⇒ (%0)(%2)
  }
  @main(%0: i32) → i32 {
  ^0:
    %1 := &@next
    %2 := @twice(%1, %0)
    ← %2
  }
}
```

## Form

The type `fn(inputs) → results` is a signature: the types of the inputs and of the
results of a function. It stands where any other type can for inputs, results and blocks,
also inside of another signature. A `type #0 := fn(i32) → i32` line can name it, and
`coda_dis` prints it so. No literal has it.

| Form | Inputs | Result |
| --- | --- | --- |
| `%r := &@f` | The name of a function | A reference to f, with the signature of f |
| `%r := (%g)(a, ...)` | The inputs of the signature of the reference `%g` | The results of its signature |
| `⇒ (%g)(a, ...)` | The same | None. An ending that leaves the function and calls `%g` in its place, which has the same results |

- Two signatures are the same type if they have the same lists in the same order. There is no
  signature that fits another one.
- A reference comes only from `&@`. So it is never null, its function has the signature that
  the type says, and a call through it adds no trap of its own.
- It is not a word. Nothing compares, stores, prints or computes with it, and nothing makes one
  from a number. Edges, calls and returns pass it on.
- A closure is a reference and its environment, which is an input like the others.

## Refusals

These come beside the [others](README.md#refusals).

| Code | Reason |
| --- | --- |
| T8 | A `&@` to a name that the module does not have |
| T4 | A signature as the input or result of an [import](imports.md) |
| G2 | A call through a value that is not a reference, a reference where a word belongs, or one with another signature than the place requires |
| G3 | A call through a reference with another number of inputs than its signature has |
| G6 | A `⇒` through a reference whose results are not those of the function |
| G9 | A `&@` to a function whose signature is one more than the [limits](#limits) allow |
| G10 | A `&@` to an import, or an export that takes or gives a reference, as in `G10@exports.main` |
| `unsupported size` | Signatures in each other, or more of them than the limits allow |

A `.cw` module has the [codes of the reader](wire.md#answers) in place of the T codes.
For a call through a reference the reference is looked at first (G1, G2), then the number of
inputs, and then each of them. In a `⇒` the results come last. The refusals of exports come behind
those of imports and before those of the functions.

An import has the convention of foreign code, and no signature says so. A function that only
calls the import can have a reference. No reference leaves the module, since what is outside
has no way to call it. What C can call is an [export for C](c_exports.md), whose address is
an `i64` and no reference.

### Limits

| Limit | |
| --- | --- |
| Signatures of a module that differ | 2,048 |
| Signatures in each other | 16, with that of the function, so 15 in the type of an input or result |
| Bytes of all their lists: two for each type, and four for the two lists of each | 106,480 |

A signature counts once, however often the module names it. Those of functions count only if
a `&@` names the function.

The [work](README.md#refusals) for a module counts a call through a reference with the most
results that any function or signature of it has, since the count comes before the check. A
signature in a list of types counts with all types and lists in its text.

## In the interpreter

A `&@` takes one step. The other two take as many as [a call and a tail
call](README.md#run-a-module), also in fuel. A request can neither give nor get a reference,
since no export has one.

## In the passes

A function with a reference to it can be called from anywhere with any input. A call through
a reference can do anything that a function can do.

| Pass | With references |
| --- | --- |
| `uncalled` | Keeps a function if one that stays has a `&@` to it, whether anything calls through it or not |
| `merge` | Keeps every function with a `&@` to it and never rewrites a `&@` to another function |
| `given` | Keeps all inputs of a function with a reference to it, also those that each direct call gives the same number. A call through a reference keeps all of its inputs |
| `modes` | Lets each reference name the function. Only direct calls name a [copy](modes.md) |
| `inline` | Never writes a function in the place of a call through a reference. A function with a `&@` can be inlined, one with a call or `⇒` through a reference is no leaf |
| `embed` | The same, but a function with a call or `⇒` through a reference can be embedded where it is called by name. The `⇒` becomes a call. The original stays if there is a reference to it |
| `pure`, `dead` | A function that calls through a reference may act, trap and never come back, so no call of it goes or is shared, and neither does a call through a reference. A `&@` that nobody uses goes |
| `share` | One `&@` stands for a second one to the same function below it |
| `loads` | Forgets the memory at a call through a reference |
| `charges` | Joins none over a call through a reference. A `&@` is no obstacle |
| `hoist` | Leaves each `&@` where it is, and moves nothing out of a loop with a call through a reference |
| `halt` | Takes a `⇒` through a reference as one that may come back |

`fold` does not make a call through a known `&@` into a call by name yet.
That is the row I10 of the [plan](../.x/spec/optimization.md).

## In WebAssembly

`compile` and `compile_wasi` make a reference an `i32`: the place of its function in a table.
The module gets one table of `funcref` that has each function with a `&@` once, in the order
of the text, and an element segment that fills it. [table.lyr](table.lyr) writes both.

| Form | Instructions |
| --- | --- |
| `&@f` | `i32.const` with the place |
| `(%g)(a, ...)` | The inputs, the reference, `call_indirect` |
| `⇒ (%g)(a, ...)` | The inputs, the reference, `return_call_indirect`, so a loop of tail calls takes one frame |

Each signature has a type behind those of the functions and imports. In it a signature is
an `i32` as well, so two of them can be the same type for an engine. That is no gap, since the
check has compared the signatures before. An engine compares the type at each call and looks
whether the place is in the table. Both always hold, so no code around a call asks for them.

No other code writes to the table, no export shows it, and an export neither takes nor gives a
reference. So a host cannot make one from a number. A module that has a signature but no `&@`
gets an empty table, since `call_indirect` is not valid without one. Nothing can reach that
call.

## On a processor

The lowerers for all processors but the Cortex-M3 make a reference the address from which
its function runs, in a register or a slot like that of any other value. On all six, a word
of 64 bits holds it. A program and an object file can have references, and no address needs
the help of a linker.

| Processor | `&@` | Call | `⇒` |
| --- | --- | --- | --- |
| x86-64 | `lea` with the distance to the function | `call` through the register or slot | `jmp` through it, behind the end of the frame |
| aarch64 | `adr`, or a jump that the reference leads to if `adr` does not get so [far](../arch/aarch64/README.md#references) | `blr` | `br`, behind the end of the frame |
| riscv64 | `auipc` and `addi`, or a jump beside it if the function has no [place yet](../arch/riscv64/README.md#references) | `jalr` with x1 | `jalr` with x0, behind the end of the frame |
| loongarch64 | `pcaddu12i` and `addi.d`, or a jump beside it if the function has no [place yet](../arch/loongarch64/README.md#references) | `jirl` with r1 | `jirl` with r0, behind the end of the frame |
| ppc64le | `bcl 20, 31, .+4` and `addis`/`addi`, or a jump beside it if the function has no [place yet](../arch/ppc64le/README.md#references) | `mtctr` and `bctrl` | `mtctr` and `bctr`, behind the end of the frame |
| s390x | `larl` with the distance to the [function](../arch/s390x/README.md#references) | `basr` | `br`, behind the end of the frame |

The verifier has made sure that each address comes from a `&@` and that the signature fits.
So the code asks for neither. No output, no memory and no
[foreign code](imports.md) ever gets an address.

- The inputs move to their registers at once, and one of these can be the one with the
  reference. Then the call finds it in a register that no value lives in, or in a fixed place
  of the memory.
- A program with a [room](README.md#actions) needs a
  [bound of the stack](../machine/README.md#the-bound-of-the-stack). It takes a call through
  a reference as one of every function with this signature that the program has a `&@` to.
- x86-64 lets a function return before it has [paid](../arch/x64/README.md#units) for all of
  its work. A function with a `&@` to it always pays first, since its caller does not know
  which one it calls.

## The other tools

| Tool | Answer |
| --- | --- |
| `narrow` and the lowerer for the Cortex-M3 | `unsupported type` for a module that names a signature in a list of types, or `unsupported instruction` for `&@` and a call or `⇒` through a reference, whichever comes first |

[kinds.lyr](kinds.lyr) gives this answer as it does for
[floats](floats.md#the-other-tools), also for a function that nothing calls. It is the same
answer for [atomic forms](atomics.md), which x86-64 and aarch64 do not know either.

## In the cells

A list of types keeps a signature as a number from 4 on. [signatures.lyr](signatures.lyr) has
one number for each signature, so two types are equal if their numbers are. It has the lists
as well: `signatures.inputs` and `signatures.results` give them in the form that a function
has.

The type of an operation is one byte, which is too short for such a number. So these forms
have a cell for the signature:

| Form | Cells |
| --- | --- |
| `ref` | The operation, the name, the signature |
| `call_ref`, `tail_ref` | The operation, the reference, the signature, the list of the inputs |

The reader leaves 0 in that cell, and [check.lyr](check.lyr) writes the signature of the
reference there. Behind the check `code.signature` has it, so a tool needs no types of values
for it. In front of the check it is 0.

In [operands.lyr](../machine/operands.lyr) `of` and `at_end` give the inputs of these forms,
and `called` gives the reference. It has to live up to the call like each of them.

Another processor with the [shared lowerer](../arch/README.md#with-the-shared-lowerer) gets
references with a module `references` of its own, in the place of the names of
[referenceless.lyr](../machine/referenceless.lyr), and with a `must_fit` that lets them pass.
The rest is shared. `narrow` has to write each signature with an `i64` again, with
two `i32` for it.
