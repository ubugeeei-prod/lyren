# C headers

A filter that reads the declarations of a C17 header and writes the Lyren module with the
raw binding of one function, the *import* of
[chapter 36](../.x/spec/36-freestanding.md#header-import-and-peer-generation). It is a
filter in S0 alone. No command of `lyr` and no build action runs it yet.

```bash
t=$(dirname "$(cat .work/boot-path)")/workspace-tools
bash .x/join.sh lyren/headers/import.files | "$t/c0_wide" | "$t/lower" > .work/import
chmod 700 .work/import
printf 'ly_scan\nuint32_t ly_scan(const uint8_t *data, uint64_t len);\n' | .work/import
```

Standard input has the name of the function, LF and the preprocessed header, up to
262,144 bytes. Standard output has the module:

```lyren
// The raw binding of ly_scan in a C17 header, see lyren/headers/README.md.
let env.core.(num.(u8, u32, u64), ptr.(ptr, unsafe))

let ly_scan : ptr u8 -> u64 -> u32 / unsafe := foreign (
  symbol     := "ly_scan",
  target     := "x86_64-linux-none",
  convention := "sysv64",
  failure    := "infallible",
)
```

or one line with a rule and the offset of a token in the header, and exit status 1:

```text
rejected abi_signature@13: C17 gives no parameter prototype here
```

`abi_symbol` says that the header declares no such function, and `unsupported` that C has
a form for it here but this importer has none.

## What it reads

The target is `x86_64-linux-none`, where `long` has 64 bits. The names of `<stdint.h>` with
an exact width are known, and a header may declare them again with the same type. The
importer runs no compiler and reads no other file.

| C | Lyren |
| --- | --- |
| Integers of 8 to 64 bits, `float`, `double` | The number of the same width and sign, `f32`, `f64` |
| `const T *`, `T *` | `ptr T`, `ptr_mut T` |
| `void *` | A pointer to `c_void`, a type of the module without a size |
| A record without a body, behind a pointer | A type of the module without a size |
| A record with a body | `layout c` and the offsets that the record has in C, as a comment |
| A pointer to a function | [`code.entry sysv64`](../std/code.md) |
| A parameter `T p[n]` or a function | The pointer that C makes of it, without a length |

Every binding asks for `unsafe`, also one with numbers alone, since no prototype says what
the function does. A `const` of the parameter itself and `restrict` say nothing about the
call and go.

What the function does not reach may be anything in C that ends where a declaration ends.
What it reaches is refused at its token if a binding would have to guess or to forget: an
open parameter list, a bit field, a union, an enum, plain `char`, `long double`, an array
in a record, `volatile`, `_Atomic`, an attribute, an alignment, a directive or a line
marker that is left, a function with a body, two declarations that disagree and a name that
means something else in Lyren. Write an adapter in C for these.

A record that leads back to itself is `unsupported`. The importer writes no manifest, takes
no checked binding beside the header and names the token without the path that led to it.

## The sources

[import.files](import.files) has them in their order.

| File | Role |
| --- | --- |
| [scan.lyr](scan.lyr) | Words, brackets and refusals |
| [types.lyr](types.lyr) | The types of C as values |
| [specifiers.lyr](specifiers.lyr) | What stands in front of a declarator, with records |
| [declarators.lyr](declarators.lyr) | Pointers, parameters, arrays |
| [declarations.lyr](declarations.lyr) | The names of the header, and declarations of one name |
| [admission.lyr](admission.lyr) | Which types a binding can say |
| [project.lyr](project.lyr) | The module |
| [import.lyr](import.lyr) | The filter |

[ABI.LINK.131 to 150](../.x/tests/abi/link/headers.lyr) give a header and the module or the
refusal. The [document suite](../../tests/compiler/document/README.md) runs this filter on
them, and the checker takes each module.
