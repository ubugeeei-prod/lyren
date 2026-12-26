# References to functions

[Wire v1](README.md)

A reference is a value that stands for a function of the module. A call through it does not
say which function runs. This is the profile [P2](../.x/spec/extensions.md#p2) as far as the
package has it. The verifier, the interpreter, the passes and the compilers for
[WebAssembly and WASI](#in-webassembly) know references, and so do the lowerers for
[x86-64 and aarch64](#on-a-processor).

```json
{"version":1,"exports":["main"],"functions":[
  {"name":"next","results":["i32"],"blocks":[
    {"args":["i32"],"body":[["const","i32",1],["add",0,1]],"end":["return",2]}
  ]},
  {"name":"twice","results":["i32"],"blocks":[
    {"args":[["fn",["i32"],["i32"]],"i32"],"body":[["call_ref",0,1]],"end":["tail_ref",0,2]}
  ]},
  {"name":"main","results":["i32"],"blocks":[
    {"args":["i32"],"body":[["ref","next"],["call","twice",1,0]],"end":["return",2]}
  ]}
]}
```

## Form

The type `["fn",[inputs],[results]]` is a signature: the types of the inputs and of the
results of a function. It stands where any other type can for inputs, results and blocks, also
inside of another signature. No literal has it.

| Form | Inputs | Result |
| --- | --- | --- |
| `["ref",f]` | The name of a function | A reference to f, with the signature of f |
| `["call_ref",r,a...]` | A reference, then the inputs of its signature | The results of its signature |
| `["tail_ref",r,a...]` | The same | None. An ending that leaves the function and calls r in its place, which has the same results |

- Two signatures are the same type if they have the same lists in the same order. There is no
  signature that fits another one.
- A reference comes only from `ref`. So it is never null, its function has the signature that
  the type says, and a call through it adds no trap of its own.
- It is not a word. Nothing compares, stores, prints or computes with it, and nothing makes one
  from a number. Edges, calls and returns pass it on.
- A closure is a reference and its environment, which is an input like the others.

## Refusals

These come beside the [others](README.md#refusals).

| Code | Reason |
| --- | --- |
| P5 | A `ref` to a name that the module does not have |
| P8 | A list in the place of a type that does not start with `"fn"`, or a narrow or hidden type in one. A signature as the input of an [import](imports.md) |
| P9 | A signature inside of more than 15 others, or one more signature than the [limits](#limits) allow |
| P11 | A signature as the result of an import |
| G2 | A call through a value that is not a reference, a reference where a word belongs, or one with another signature than the place requires |
| G3 | A call through a reference with another number of inputs than its signature has |
| G6 | A `tail_ref` through a reference whose results are not those of the function |
| G9 | A `ref` to a function whose signature is one more than the limits allow |
| G10 | A `ref` to an import, or an export that takes or gives a reference, as in `G10@exports.main` |

For a call through a reference the reference is looked at first (G1, G2), then the number of
inputs, and then each of them. In a `tail_ref` the results come last. The refusals of exports come behind those of imports and before those of the
functions.

An import has the convention of foreign code, and no signature says so. A function that only
calls the import can have a reference. No reference leaves the module, since what is outside
has no way to call it. A callback for C needs a function made for that, which no tool has
yet. An older tool refuses all of these forms with P8.

### Limits

| Limit | |
| --- | --- |
| Signatures of a module that differ | 2,048 |
| Signatures in each other | 16 |
| Bytes of all their lists: two for each type, and four for the two lists of each | 106,480 |

A signature counts once, however often the module names it. Those of functions count only if
a `ref` names the function.

The [work](README.md#refusals) for a module counts a call through a reference with the most
results that any function or signature of it has, since the count comes before the check. A
signature in a list of types counts with all types and lists in its text.

## In the interpreter

A `ref` takes one step. The other two take as many as [a call and a tail
call](README.md#run-a-module), also in fuel. A request can neither give nor get a reference,
since no export has one.

## In the passes

A function with a reference to it can be called from anywhere with any input. A call through
a reference can do anything that a function can do.

| Pass | With references |
| --- | --- |
| `uncalled` | Keeps a function if one that stays has a `ref` to it, whether anything calls through it or not |
| `given` | Keeps all inputs of a function with a reference to it, also those that each direct call gives the same number. A call through a reference keeps all of its inputs |
| `inline` | Never writes a function in the place of a call through a reference. A function with a `ref` can be inlined, one with a `call_ref` or a `tail_ref` is no leaf |
| `embed` | The same, but a function with a `call_ref` or a `tail_ref` can be embedded where it is called by name. The `tail_ref` becomes a `call_ref`. The original stays if there is a reference to it |
| `pure`, `dead` | A function that calls through a reference may act, trap and never come back, so no call of it goes or is shared, and neither does the `call_ref` itself. A `ref` that nobody uses goes |
| `share` | One `ref` stands for a second one to the same function below it |
| `loads` | Forgets the memory at a `call_ref` |
| `charges` | Joins none over a `call_ref`. A `ref` is no obstacle |
| `hoist` | Leaves each `ref` where it is, and moves nothing out of a loop with a `call_ref` |
| `halt` | Takes a `tail_ref` as one that may come back |

`fold` does not make a `call_ref` of a known `ref` into a call yet. That is the row I10 of the
[plan](../.x/spec/optimization.md).

## In WebAssembly

`compile` and `compile_wasi` make a reference an `i32`: the place of its function in a table.
The module gets one table of `funcref` that has each function with a `ref` once, in the order
of the text, and an element segment that fills it. [table.lyr](table.lyr) writes both.

| Form | Instructions |
| --- | --- |
| `ref` | `i32.const` with the place |
| `call_ref` | The inputs, the reference, `call_indirect` |
| `tail_ref` | The inputs, the reference, `return_call_indirect`, so a loop of tail calls takes one frame |

Each signature has a type behind those of the functions and imports. In it a signature is
an `i32` as well, so two of them can be the same type for an engine. That is no gap, since the
check has compared the signatures before. An engine compares the type at each call and looks
whether the place is in the table. Both always hold, so no code around a call asks for them.

No other code writes to the table, no export shows it, and an export neither takes nor gives a
reference. So a host cannot make one from a number. A module that has a signature but no `ref`
gets an empty table, since `call_indirect` is not valid without one. Nothing can reach that
call.

## On a processor

The lowerers for x86-64 and aarch64 make a reference the address from which its function runs,
in a register or a slot like that of any other value. On both, a word of 64 bits holds it. A
program and an object file can have references, and no address needs the help of a linker.

| Form | x86-64 | aarch64 |
| --- | --- | --- |
| `ref` | `lea` with the distance to the function | `adr`, or a jump that the reference leads to if `adr` does not get so [far](../arch/aarch64/README.md#references) |
| `call_ref` | `call` through the register or slot | `blr` |
| `tail_ref` | `jmp` through it, behind the end of the frame | `br`, behind the end of the frame |

The verifier has made sure that each address comes from a `ref` and that the signature fits.
So the code asks for neither. No output, no memory and no
[foreign code](imports.md) ever gets an address.

- The inputs move to their registers at once, and one of these can be the one with the
  reference. Then the call finds it in a register that no value lives in, or in a fixed place
  of the memory.
- A program with a [room](README.md#actions) needs a
  [bound of the stack](../machine/README.md#the-bound-of-the-stack). It takes a call through
  a reference as one of every function with this signature that the program has a `ref` to.
- x86-64 lets a function return before it has [paid](../arch/x64/README.md#units) for all of
  its work. A function with a `ref` to it always pays first, since its caller does not know
  which one it calls.

## The other tools

| Tool | Answer |
| --- | --- |
| `narrow` and the lowerers for riscv64, loongarch64, ppc64le, s390x and the Cortex-M3 | `unsupported type` for a module that names a signature in a list of types, or `unsupported instruction` for `ref`, `call_ref` and `tail_ref`, whichever comes first |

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
