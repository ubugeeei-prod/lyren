# Shared libraries

[Standard library modules](modules.md)

A plugin is a file that the program finds while it runs. `env.std.ffi.library` opens such
a file with the loader of the system and looks for a function by its name. What it finds is
an [entry](code.md), an address of code whose type says the convention, the inputs and the
result. A [binding for that type](code.md#calls) calls it.

```lyren
let env.core.(
  effect.(fail, state),
  failure.(oom),
  mem.(alloc),
  num.(f64, i32),
  option.(none, some),
  ptr.(unsafe),
  result.(err, ok),
)
let env.std.(ffi.library, ptr.code.(entry, sysv64))

let scaled : entry sysv64 (f64, i32) f64 -> f64 -> i32 -> f64 / unsafe := foreign (
  symbol     := "__coda_entry",
  target     := "x86_64-linux-none",
  convention := "sysv64",
  failure    := "infallible",
)

let eightfold : f64 -> f64 / alloc, fail oom, state :=
  | x -> with unsafe
    match library.open "libm.so.6" with
      | err _  -> x * 8.0
      | ok lib -> match library.find "ldexp" lib with
        | none   -> x * 8.0
        | some f -> scaled f x 3
```

| Function | Answer |
| --- | --- |
| `open path` | The library at this path, or the text of the loader if it cannot open it. A name without a slash is one that the system looks for |
| `find name lib` | The entry with this name in the library or in one that it needs, or `none` |

- **An owner.** The library goes when its owner ends, and C may run code of it then. An
  entry does not know of its library, so no call of it may come later.
- **Who vouches.** `open` runs code of the file, and `find` believes the type that the
  program asks for. Nothing compares it with the function. So both are `unsafe`, and the
  program says with `with unsafe` that it knows the file.
- **Everything is found at once.** A library that needs a symbol which nobody has does not
  open. It does not fail later in a call.
- **One process.** The code of a plugin can do all that the program can. It is no way to run
  code that nobody trusts.
- **Where it runs.** On Linux on x86-64, with the C library of the system. The evaluator
  and every other target refuse a program that reaches it. A build for Linux then needs the
  linker of the system, as for each [function of C](../coda/hosts.md#4-calls-between-lyren-and-c).

This is not the
[contract for verified plugins](../.x/spec/36-freestanding.md#dynamic-linking-and-plugins),
whose loader compares what both sides expect before any code runs and never calls `dlopen`.
What a plugin promises here is up to both authors, for example by a function that gives a
version:

```lyren
let env.core.(
  effect.(fail, state),
  failure.(oom),
  mem.(alloc, ref),
  num.(u32),
  option.(none, some),
  ptr.(unsafe),
)
let env.std.(ffi.library, ffi.library.(library), ptr.code.(entry, sysv64))

let asked : entry sysv64 () u32 -> u32 / unsafe := foreign (
  symbol     := "__coda_entry",
  target     := "x86_64-linux-none",
  convention := "sysv64",
  failure    := "infallible",
)

let version : ref library -> u32 / alloc, fail oom, state, unsafe :=
  | lib -> match library.find "plugin_version" lib with
    | some f -> asked f
    | none   -> 0
```

[Programs](../../tests/compiler/coda/next/c_programs.txt) whose names begin with `entry_`
run both modules against code of a C compiler.
