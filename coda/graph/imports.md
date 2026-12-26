# Imports

[Wire v1](README.md)

An import is a function whose code is somewhere else: a system call, a symbol for the
linker or a function of a WebAssembly host. `call` uses its name like that of any other
function. This module writes a line with a system call of Linux.

```json
{"version":1,"memory":1,"data":[[16,"68656c6c6f0a"]],"imports":[
  {"name":"write_out","from":["linux",1],"args":["i32",["flat","r",["arg",2,1]],"i64"],"results":["i64"],"reach":"args"}
],"exports":["main"],"functions":[
  {"name":"main","results":["i32"],"blocks":[
    {"args":[],"body":[["const","i32",1],["const","i32",16],["const","i64",6,0],["call","write_out",0,1,2],["const","i64",0,0],["lt_s",3,4]],"end":["return",5]}
  ]}
]}
```

## Form

The field `imports` stands behind `memory`, `room` and `data`. It is a list with at least
one import, and a module without any leaves it out. The fields of an import stand in this
order:

| Field | Contents |
| --- | --- |
| `name` | A name. Imports and functions have distinct names, and both count for the limits of names |
| `from` | Where the code is |
| `args` | The types of the inputs as foreign code gets them, 128 at most |
| `results` | No type or one |
| `reach` | `"args"` or `"all"` |

| `from` | Means |
| --- | --- |
| `["linux",n]` | System call n of the target, from 0 to 2147483647. At most six inputs that are not hidden, and an `i64` as the result |
| `["c","symbol"]` | An identifier of C, whose case counts |
| `["wasm","module","name"]` | An import of the WebAssembly module. Both strings have printable ASCII without `"` and `\`, and can be empty |
| `["start","service"]` | One of the four [services of the process](#services-of-the-process) |

| Type | Value in Coda | Foreign code gets |
| --- | --- | --- |
| `"i32"`, `"i64"` | The same | The word. A system call of Linux gets zeros above an `i32` |
| `"f32"`, `"f64"` | The same [float](floats.md) | All of its bits, for `c` and `wasm` only |
| `"s8"`, `"s16"`, `"u8"`, `"u16"` | An `i32` | The low bits, extended by their sign or by zeros. A result is extended before Coda sees it |
| `["flat",mode,length]` | An `i32`, the address where the range starts | The range. It may read one with the mode `"r"`, and also write one with `"rw"` |
| `"hidden"`, `["hidden","i64"]` | An `i32`, an `i64` | Nothing. Such an input serves as a length |

A length is a number of bytes from 0 on, or `["arg",k,s]`. That is input k, read without a
sign, times s, which is 1 or more. Input k has the type `i32`, `i64` or a hidden one, and
can stand behind the range. A range needs a module with `memory`. It cannot be a result,
and neither can a hidden type. If a range is not in the memory, the call is a trap and
foreign code does not run. An empty range may start at the end of the memory and not
behind it, as in `copy`.

## Services of the process

A program gets its arguments and its end from the process that it runs in. The
[contract](../.x/spec/extensions.md#f0) says what these services do. It gives them no names,
so the names and types here are a choice of this format.

| `from` | `args` | `results` | What it does |
| --- | --- | --- | --- |
| `["start","argc"]` | `[]` | `["i32"]` | Say how many arguments there are. The first one is the name with which the program was called |
| `["start","arg_size"]` | `["i32"]` | `["i32"]` | Say how many bytes the argument with this index has, without the zero that ends it |
| `["start","arg_copy"]` | `["i32",["flat","rw",["arg",2,1]],"i32"]` | `[]` | Copy the first bytes of that argument to the range, as many as the last input says |
| `["start","exit"]` | `["i32"]` | `[]` | Write the output that waits and end the process with the lowest eight bits as its status. Nothing behind the call runs |

An import has exactly these types, or it is refused (P13). The first index is 0. These calls
trap, and no byte of the memory has changed then:

- an index that is not below `argc`, read without a sign,
- an `arg_copy` of more bytes than the argument has, so the zero is out of reach, too,
- an `arg_copy` to a range that is not in the memory.

A copy of no bytes still needs an index of an argument. Arguments are bytes in any encoding,
and they stay the same as long as the program runs. A service calls no export and touches
nothing but its range, so `"args"` is the right reach. This writes the second argument if it
has at most 65,536 bytes:

```json
{"version":1,"memory":1,"imports":[
  {"name":"size","from":["start","arg_size"],"args":["i32"],"results":["i32"],"reach":"args"},
  {"name":"take","from":["start","arg_copy"],"args":["i32",["flat","rw",["arg",2,1]],"i32"],"results":[],"reach":"args"}
],"exports":["main"],"functions":[
  {"name":"main","results":[],"blocks":[
    {"args":[],"body":[["const","i32",1],["const","i32",0],["call","size",0],["call","take",0,1,2]],"end":["jump",[1,1]]},
    {"args":["i32"],"body":[["lt_u",3,2]],"end":["switch",4,[[0,3]],[2]]},
    {"args":[],"body":[["load8",3],["write",5],["add",3,0]],"end":["jump",[1,6]]},
    {"args":[],"body":[],"end":["return"]}
  ]}
]}
```

## What a module promises

With the reach `"args"` the foreign code touches no memory other than the ranges among its
inputs, keeps none of them behind the call and calls no export. With `"all"` it may do all
that. An address that is passed as a plain `i32` grants no range. Nobody can check the
types or the reach, so whoever writes the import has to know them. Write `"all"` if you do
not know the reach.

## Refusals

These come beside the [others](README.md#refusals). Each stands behind the part of the text
that is wrong, and one about a length, a system call or a service behind the list that shows it.

| Code | Reason |
| --- | --- |
| P2 | A symbol that is no identifier of C, or another character in a name for WebAssembly |
| P5 | A second import or function of one name, or an export that names an import |
| P8 | An empty list of imports, or an unknown origin, service, type, mode or reach |
| P9 | A symbol, or a name for WebAssembly, with more than 4,096 letters |
| P11 | More than one result, or a range or a hidden type as the result |
| P12 | A length that names no input, a narrow one or a range, or a factor of 0 |
| P13 | A system call with more than six inputs that are not hidden, with a float, or with another result than one `i64`. A [service](#services-of-the-process) with other types than its own |
| G6 | A tail call to an import. Foreign code has another convention, so call it and return |
| G7 | A range in a module without memory. The refusal names the import, as in `G7@imports.write_out`, and comes before those of the functions |
| G10 | A [reference](references.md) to an import, since foreign code has another convention |

A call has to give the values that the table of types states (G2, G3).

## What each tool does

| Tool | With imports |
| --- | --- |
| `verify` | Checks all of the above |
| `evaluate` | Checks the module and answers `inconclusive import` before the run starts, also if nothing calls the import. It knows no foreign code, and a run finds all imports [before it starts](../.x/spec/extensions.md#f0) |
| `optimize` | Keeps all imports in their order, also those that nothing calls |
| `x64_linux`, `aarch64_linux` | [Bind](../system/README.md#imports) each `["linux",n]` and `["start",service]`. A module with another origin is an `unsupported imports`, also if nothing calls that import |
| `x64_linux`, `aarch64_macos` | Leave each `["c",symbol]` with the reach `"args"` and without a float to [the linker](../system/README.md#functions-of-c), and refuse any other one. No module has a symbol and a service |
| `compile` | [Calls them](#in-webassembly) if all come from `"wasm"`, and answers `unsupported imports` otherwise |
| `compile_wasi` | The same, for the functions of WASI Preview 1 |
| `narrow` and every other lowerer for a processor | `unsupported imports` |

The [work](README.md#refusals) for an import is that of its cells and sixteen more. It has
five cells for each input, one for its type and one for each letter of its origin.

## In WebAssembly

An import `["wasm",module,name]` becomes an entry of the import section with these two
names. Its type has an `i64`, `f32` or `f64` for each of these and an `i32` for everything else,
without the hidden inputs. The entries stand behind those for `read` and `write`, in the order of the
text, and an import that nothing calls has one too. WebAssembly permits two entries with one
name, so a module can import `env.read` and also use `read`.

Before a call the compiled code traps if a range leaves the memory. It computes the length
and the end in 64 bits, and compares an `i64` with the largest count that can fit before it
multiplies. So nothing wraps, and a range of no bytes can start at the end of the memory.
Then it extends the narrow inputs, and behind the call a narrow result.

**A library.** `compile` makes a library of a module with imports. The host keeps one
instance for each load, whose memory stays between the calls. Each export goes through a
small function of [library.lyr](library.lyr) with these rules of the
[contract](../.x/spec/extensions.md#f0):

- Each call from outside starts with the full `room`, also a call from within an import.
  The room of the call around it comes back afterwards.
- No export runs after a trap or an exhausted budget. It traps at once.
- An import with the reach `"all"` can call an export. One with `"args"` promised not to, so
  that export traps.

The compiled code cannot see that the host itself failed inside of an import with the reach
`"all"`. Such a host has to drop the instance. The budget of `spend` belongs to the instance,
so no call renews it. A module without imports has none of this. Its host makes a new
instance for each run.

**A command.** `compile_wasi` takes the 46 functions that the
[list for WASI Preview 1](../.x/spec/wasm.md#wasi-preview-1) names, each with the types from
there. The result can be a `"u16"`, since every error number fits. For another module or
name it prints `unsupported WASI import`, and for other types `unsupported WASI signature`.
This writes six bytes:

```json
{"version":1,"memory":1,"data":[[16,"2000000006"],[32,"68656c6c6f0a"]],"imports":[
  {"name":"put","from":["wasm","wasi_snapshot_preview1","fd_write"],"args":["i32",["flat","r",["arg",2,8]],"i32",["flat","rw",4]],"results":["u16"],"reach":"args"}
],"exports":["main"],"functions":[
  {"name":"main","results":[],"blocks":[
    {"args":[],"body":[["const","i32",1],["const","i32",16],["const","i32",0],["call","put",0,1,0,2]],"end":["return"]}
  ]}
]}
```

The range among the inputs is the list of buffers. That a buffer lies in the memory is not
checked here, since no input says where it is.

## What a pass may assume

A call of an import counts as one that writes memory, uses the streams, traps and may never
come back, whatever its reach is. So it keeps its place and all of its inputs, no pass drops
or shares it, and a load behind it does not get a value from in front of it. An import with
the reach `"all"` can also call an export while the module runs. So `given` follows no number
through the memory in a module with imports. A pass that uses the narrower reach `"args"` has
to keep the ranges out of what it knows.

## In the cells

[imports.lyr](imports.lyr) has the form. An import stands in front of the functions, at
`imports.first`, and starts like a function without blocks. So `names.code`, `code.inputs`
and `code.results` give the types of its values, and `code.is_import` tells it from a
function. A tool that can call imports starts its walk over the functions at `imports.stop`
and not at `places.code`. [boundary.lyr](boundary.lyr) reads them.
