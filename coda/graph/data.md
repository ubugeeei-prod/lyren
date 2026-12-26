# Start data

[Wire v1](README.md)

The memory starts with zeros. The field `data` behind `memory` and `room` gives some of its
bytes another value, before anything runs. It is a list of segments. Each has an address and
the bytes from there on, as two of the digits `0` to `9` and `a` to `f` for each byte. This
module starts with a text of six bytes and the number 65,281 in front of it.

```json
{"version":1,"memory":1,"data":[[0,"01ff"],[16,"68656c6c6f21"]],"exports":["first"],"functions":[
  {"name":"first","results":["i32"],"blocks":[
    {"args":[],"body":[["const","i32",16],["load8",0]],"end":["return",1]}
  ]}
]}
```

A segment starts at or behind the end of the one before, and ends inside of the memory. No
list and no segment is empty. All together have at most 16,777,216 bytes. A store can change
the bytes of a segment like any others, so no pass takes a load for a number because of
them.

The reader checks all segments. A tool that needs their bytes has its own room for them, and
each segment takes eight bytes more there:

| Tool | Room in bytes | With more than that |
| --- | --- | --- |
| `verify` | | It keeps none and takes all that the format allows, but for a module of much [work](README.md#refusals) |
| `optimize`, `narrow`, `compile`, `compile_wasi` | 1,599,992 | `unsupported size` |
| `evaluate` | 341,256 | `inconclusive room` |

The lowerers keep as many bytes as `optimize`. Their programs for Linux and macOS bring the
segments along and [copy them](../system/README.md#start-data) before `main` runs. A program
for a board does not have them yet, so that lowerer says `unsupported data`. Functions for C
have no memory, so the [lowerer for them](../arch/aarch64/README.md#object-file) leaves the
segments out.
