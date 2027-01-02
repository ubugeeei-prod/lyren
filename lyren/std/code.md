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
- **No function and no data.** An entry is no function of Lyren, so the program cannot
  call it, and no `ptr`, so nothing reads or writes the code through it.
- **Between two conventions.** Nothing converts an entry. Code of the other convention
  that calls the first one, as a C compiler makes for `__attribute__((ms_abi))`, has an
  address of its own.
- **In a foreign signature.** An entry has a
  [place](../elaborate/bindings.md#foreign-functions) in the signature of a binding,
  where C has a pointer to a function, and as a field under `layout c`, as in a table of
  operations. This is a check alone. No generator calls such a function yet, so a program
  that does takes an import with a `u64` there and gives it the number of `address`.

A record of the module can be built by every other module, since the checker cannot seal a
type. So `entry (at := n,)` is a way around `unsafe` that no check finds yet.
