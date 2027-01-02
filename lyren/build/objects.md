# C code of a package

[Driver](README.md) · [Generated files](generated.md) · [Build library](../std/build/README.md)

A library can bring the C code that its `foreign` functions call. Its `objects` name one
object file for each target, and a [generated target](generated.md) of the package writes
that file with a pinned compiler:

```lyren
let env.std.build.(binary, generated, lib, package, raw_bytes, tool)

let compiled := generated (
  name      := "compiled",
  output    := "add.o",
  tool      := tool (name := "cc", version := "1.0"),
  arguments := ["-mmacosx-version-min=13.0", "-O2", "-c", "add.c", "-o", "add.o"],
  inputs    := ["add.c"],
  expect    := raw_bytes,
)

let add := lib (
  name    := "add",
  objects := [(target := "aarch64-macos", file := "add.o")],
)

let app           := binary (name := "app", deps := [add])

let {pub} project := package (targets := [compiled, add, app])
```

| Field | Meaning |
| --- | --- |
| `target` | The same name as in the [`foreign` declaration](../.x/spec/35-abi.md#foreign-functions): `aarch64-macos`, `x86_64-linux-none` or `thumbv7m-none-eabi`. A library has each one at most once |
| `file` | The object, below the directory of the package |

Programs of `lyr` run on macOS 13 and later, and the linker warns about an object for a newer
one. So the arguments name that version. There is no place for flags of the linker or for
archives. Put several C files into one object with `#include` or `ld -r`.

## What a program links

- A binary or a suite gets the objects of every library that it reaches through `deps`, each
  file once. A library comes before all those that it depends on, and a file that several
  libraries name stands where the last of them does.
- It gets them only if it reaches a C function. Otherwise it links none and runs no
  generator for one, and its bytes and its key are those of a program without `objects`.
- A function with a [`framework`](../.x/spec/35-abi.md#macos-frameworks) or a
  [`library`](../.x/spec/35-abi.md#macos-libraries) does not count, since macOS has it. So a
  library of a package can use one there and list an object for Linux alone.
- `lyr build` leaves out the generator of an object that no program and no other generator
  needs. So a package can list the objects of several machines, and each machine compiles
  its own. `lyr build //PACKAGE:NAME` runs one generator, and refuses that of another
  machine. So a generator that reads an object of another machine stops a build of
  everything.
- `lyr plan` shows each object behind its library.

Only programs for the machine that builds are linked. For another machine,
`lyr build --target NAME FILE` makes an object of a program that calls C, and that one never
has those of the libraries. On Linux a program that calls C
[cannot use the arguments of the process](../../coda/system/README.md#functions-of-c) yet,
and so no suite there calls C, with or without `objects`.

## When a program is linked again

The driver keeps a program that calls C twice below `.work/next/.cache`: as the object that
Lyren wrote, and linked. The key of the second one starts with the SHA-256 of each object in
the order of the link. So other C code links the program again without compiling its Lyren
code, and the code of before finds its old program. The linker reads copies that lie beside
the program with a number behind its name, so a program has the bytes that are in its key.
The cache removes them together with the program. As for every program that calls C, the key
does not have the program `cc` that links on Linux, and of the SDK and the linker of macOS
only the paths.

## What is refused

Each message names the library.

| Mistake | When |
| --- | --- |
| A path outside of the package, a target that `foreign` does not know or one that stands there twice | At the library in `.config.lyr`, for every command that reads it |
| A file that no generated target of the same package writes, whether it is there or not. Nobody can review its bytes | In the plan |
| A program that needs an object of a [package from Git](packages.md#packages-from-git). No generator of one runs, and an object in its repository does not count either. Other programs of the workspace build | Before the link |
| A generator that leaves no file | After it ran |
| An object for another machine, another format or an archive, as the header says. The name does not count | Before the link |
| A program that reaches a C function of a library with objects, but without one for this target | Before the link |
| A program that reaches a C function of a library with objects, but not the library through `deps` | Before the link |
| One symbol that two libraries define. The message names both and the symbol. A weak or a common symbol is no second definition | Before the link |
| A function that the program takes from a framework or a library of macOS, and that an object defines as well, even as a weak or a common symbol. The linker would take that one without a word | Before the link |
| A command that takes a file, such as `lyr exec FILE`. It knows no target and so no `deps` | After compiling |

A `foreign` declaration belongs to the library that has its file as the source. A file that no
library names, and only an import finds, belongs to the libraries of its package whose source
leads to it by imports. Functions of the system need no objects, so libraries without
`objects` can declare what they like. So can the source of a program, unless it is that of a
library with objects as well. Then a build needs the library in `deps`, and `lyr exec FILE`
refuses it in any case. A source in the folder of another member is an exception: the driver
does not find the library of the outer member that names it. A symbol that nobody defines is
still an error of the linker.

[objects.lyr](objects.lyr) finds and checks the objects,
[object_symbols.lyr](object_symbols.lyr) reads their headers and symbols, and
[c_calls.lyr](../cli/c_calls.lyr) keeps the two forms of a program. The driver has little
memory. So it compares objects only until their headers, symbol tables and names take 4 MiB
together. The linker still refuses a symbol that one of the others defines again, but names
the files and not the libraries. It says nothing of one that macOS has as well. The names of
the functions that a program reaches come from the
[compiler](../coda/README.md#native-calls). A unit so large that it is compiled
[in parts](../cli/separate.lyr) cannot call C yet if a part other than the root has code. In one
that can, the driver takes the first text `symbol := "NAME"` outside of a comment as the
declaration. It finds none with an escape in the name, a comment in between that has code on
its line, or a `//` in a string before it on its line. It gives each file of a unit the one
module that its path names, so it can miss another one that the file names itself with
`let env.module`. In all these cases it can miss the library of a function or take another one
for it. A missing object is then left to the linker, which refuses the program unless the
system or the object of another library defines the function.

The [checks](tests/objects_checks.lyr) build, change and break a package with C code.
