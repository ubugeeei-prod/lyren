# Exports for C

[Graph tools](README.md) · [Rules](../.x/spec/host.md#32-exports-with-a-signature) · [Imports](imports.md)

An export can have a symbol and a signature for C. Only such an export has an address:

```text
coda 2 {
  memory 1
  imp @sort = c "qsort" (flat.rw[%1 × 8], i32, i64, i64) → () !all
  export @compare as c "ly_compare" (i64, i64) → i32
  export @sorted
  @compare(%0: i64, %1: i64) → i32 {
  ^0:
    %2 := %0 - %1
    %3 := wrap %2
    ← %3
  }
  @sorted(%0: i32) → () {
  ^0:
    %1 := addr_of @compare
    @sort(0:i32, %0, 8:i64, %1)
    ←
  }
}
```

`verify`, `coda_asm`, `coda_dis`, `evaluate` and `optimize` take it. Each tool that lowers
a module answers `unsupported export`, and so does [`narrow`](README.md). None makes the
entry that C can call yet, and a program without it would hand out a wrong address.

## The signature

It has the types `i32`, `i64`, `f32`, `f64`, `s8`, `s16`, `u8` and `u16`. A narrow one fits
an `i32` of the function, and any other fits its own type. `flat` and `hid` describe an
[import](imports.md) and are refused. There is one result or none, or the words of a
[record](imports.md#records-of-c). Only the first result can be narrow.

[exported.lyr](exported.lyr) compares both lists with the types of the function:

| Answer | Reason |
| --- | --- |
| `G10@exports.NAME` | A type or a count that does not fit the function |
| `G10` at an instruction | An `addr_of` of an import, of an internal function or of an export without a signature |
| T13, D10 | A symbol that is no identifier of C, a type that only an import has, or a second result outside of a record |
| T7, D10 | A symbol that another export has |
| `unsupported export` | `ptr`, `own` or `state` in the signature, or `as irq` |

## The address

`addr_of` takes no value and gives an `i64`. A pass can copy it, share two of the same
function or drop one that nobody uses. It knows nothing about the addresses of two functions,
not even that they differ.

`evaluate` has no machine code. Export number `n` of those for C, counted from 0, gets the
address 2^32 + 4096 + 16 `n`. This keeps them distinct and out of the flat memory. A program
must not rely on these numbers, since a target has its own.

The line in front of a module runs an export as C would call it. Only the low bits of a
narrow input or result count, and its type says how they go on. So `mix 200 65535` with
`(s8, u16) → s16` adds −56 and 65535 and returns −57. A call from inside passes whole
values of an `i32`.

## In the tables

[c_exports.lyr](c_exports.lyr) keeps the symbol, both lists and a number for each export
among the spellings of [names.lyr](names.lyr), in front of a copy of the name. They share
its room of 80 KiB, so about 1,500 exports with short names fit, and `unsupported size`
stands for more. The instruction has the cells `198 name 0`.

A module [needs no profile](../.x/spec/wire-v2-binary.md) for either of them.
[The tests](../../tests/compiler/coda/wire/README.md) have the bytes of a module by hand, each
refusal and [runs behind every pass](../../tests/compiler/coda/wire/callback_runs.txt).
