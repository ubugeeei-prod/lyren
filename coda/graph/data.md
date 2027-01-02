# Start data

[Coda graphs](README.md)

The memory starts with zeros. A `data` line behind `memory` and `room` gives some of its
bytes another value, before anything runs. Each such line is a segment. It has an address
and the bytes from there on, as `x"..."` with two of the digits `0` to `9` and `a` to `f`
for each byte, or as a [byte string](../.x/spec/wire-v2-text.md#3-literals) `b"..."`. This
module starts with a text of six bytes and the number 65,281 in front of it.

```text
coda 2 {
  memory 1
  data 0 = x"01ff"
  data 16 = x"68656c6c6f21"
  export @first
  @first() → i32 {
  ^0:
    %0 := ld8 [16:i32]
    ← %0
  }
}
```

A segment starts at or behind the end of the one before (T10), and ends inside of the
memory (T10). No segment is empty (T11). All together have at most 16,777,216 bytes. A store
can change
the bytes of a segment like any others, so no pass takes a load for a number because of
them.

The reader checks all segments. A tool that needs their bytes has its own room for them, and
each segment takes eight bytes more there:

| Tool | Room in bytes | With more than that |
| --- | --- | --- |
| `verify` | | It keeps none and takes all that the format allows, but for a module of much [work](README.md#refusals) |
| `optimize`, `narrow`, `compile`, `compile_wasi` | 1,599,992 | `unsupported size` |
| `evaluate` | Up to 341,256 | `inconclusive room` |

The interpreter uses the space that the [Wire reader](wire.md) leaves for start
data. The segments sit just behind the inputs of the first frame until the
interpreter copies them to the initial memory. Neither the frame nor the segments
share bytes with code or [owned type records](owned.md). The reader checks that
the code and records fit together before the interpreter links the module.

The lowerers keep as many bytes as `optimize`. Their programs, also those for a board, bring
the segments along and [copy them](../system/README.md#start-data) before `main` runs.
Functions for C have no memory, so the [lowerer for them](../arch/aarch64/README.md#object-file)
leaves the segments out.
