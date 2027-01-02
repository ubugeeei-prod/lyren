# Addresses of machine code

[Standard library modules](modules.md)

A C library may keep the address of a function and call it later. The code behind that
address follows one calling convention, and a caller of another one hands over its inputs
in the wrong registers. So `env.std.ptr.code` writes the convention into the type:
`entry sysv64 u32 u32` is the address of a function from `u32` to `u32` that follows the
System V convention.

```lyren
let env.core.(
  effect.(state),
  mem.(mut),
  num.(u32),
)
let env.std.(ptr.code, ptr.code.(ms_x64, sysv64))

// The callbacks that a program of two compilers keeps.
let hooks := (
  own     : code.entry sysv64 u32 u32,
  plugged : code.entry ms_x64 u32 u32,
)

let plug : mut hooks -> code.entry ms_x64 u32 u32 -> () / state :=
  | slots callback -> (
    slots.plugged := callback;
  )
```

The step `slots.own := callback` there is a type error, since `entry ms_x64 u32 u32` is
another type than `entry sysv64 u32 u32`. The programs of
[the same](../../tests/elaboration/rules/memory/same_convention.lyr) and
[another convention](../../tests/elaboration/rules/memory/other_convention.lyr) show both.

| Function | Answer |
| --- | --- |
| `at_address n` | The address `n` as an `entry c a b`. Its effect is `unsafe` |
| `address e` | The number, as a register holds it in a foreign call |

- **Types.** `c` is `sysv64`, `ms_x64` or `aapcs64`, the convention, `a` the input or the
  product of the inputs and `b` the result, `()` for none. All three have to agree in an
  assignment, an argument and a result.
- **Who vouches.** No part of the compiler looks at the code behind an address. With
  `with unsafe (code.at_address n)` the program says that code of this type is there as
  long as it runs.
- **No function and no data.** An entry is no function of Lyren, so the program needs a
  [binding](#calls) to call it, and no `ptr`, so nothing reads or writes the code through
  it.
- **Between two conventions.** Nothing converts an entry. Code of the other convention
  that calls the first one, as a C compiler makes for `__attribute__((ms_abi))`, has an
  address of its own.
- **In a foreign signature.** An entry has a
  [place](../elaborate/bindings.md#foreign-functions) in the signature of a binding,
  where C has a pointer to a function, and as a field under `layout c`, as in a table of
  operations. A program for Linux can hand one to C or get one from there.

## Calls

A foreign binding with the symbol `__coda_entry` calls the code at an address. Its first
input is the address, and then come the inputs of the code one after the other:

```lyren
let env.core.(num.(i32, u32), ptr.(unsafe))
let env.std.ptr.code.(entry, sysv64)

let plug : entry sysv64 (u32, i32) u32 -> u32 -> i32 -> u32 / unsafe := foreign (
  symbol     := "__coda_entry",
  target     := "x86_64-linux-none",
  convention := "sysv64",
  failure    := "infallible",
)
```

- **One binding for a signature.** `plug` calls any entry of its type. A unit has as many
  of these bindings as it likes, and none of them asks the linker for a symbol.
- **It agrees with the type.** The convention, the inputs and the result of the binding
  are those of the entry. A tuple in the type has the inputs in their order, and `()`
  none. Everything else is a type error, as
  [another convention](../../tests/elaboration/rules/memory/entry_other_convention.lyr),
  [another input](../../tests/elaboration/rules/memory/entry_other_input.lyr) and
  [a number](../../tests/elaboration/rules/memory/entry_by_number.lyr) in front.
- **It is unsafe.** Nobody looks at the code, so the row
  [names `unsafe`](../../tests/elaboration/rules/memory/entry_without_unsafe.lyr).
- **Where it runs.** Only a program for Linux on x86-64 does this so far. Another target
  refuses the unit that reaches such a call, and the evaluator runs no foreign code.

[env.std.ffi.library](library.md) finds entries in a shared library. Entries of the program
itself do not exist yet, so C cannot [call back](../coda/hosts.md#callbacks).

A record of the module can be built by every other module, since the checker cannot seal a
type. So `entry (at := n,)` is a way around `unsafe` that no check finds yet.
