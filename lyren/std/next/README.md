# Library modules of the next dialect

The modules here are written in the [next dialect](../../build/next.md). The
S0 libraries of the same names stay beside them until every user has moved, as
the [plan](../surface.md#when-a-module-is-done) asks. Each file ends with the
header of its module, and a program imports it by that path.

| File | Module |
| --- | --- |
| [option.lyr](option.lyr) | `env.std.option` |
| [num/bits.lyr](num/bits.lyr) | `env.std.num.bits` |

Name the file of a module before the program that uses it:

```text
$ cat name.lyr
let env.std.option

let user := (
  age  : u32,
  name : string,
)

let grown : ref user -> bool :=
  | u -> 17 < u.age

let name : user -> string :=
  | u -> u.name

let shown : option user -> string :=
  | found ->
    found
      |> option.filter grown
      |> option.map name
      |> option.or_value "nobody"

let main :=
  | () -> shown (some (user (age := 30, name := "Ada")))
$ lyren exec --next lyren/std/next/option.lyr name.lyr
value "Ada"
```

## Optional values

An option holds one value or none, and the caller has to say what happens
without one. The option comes last in every function, so a pipeline reads in the
order in which it runs. [Chapter 43](../../.x/spec/43-operations.md#optional-values)
has the signatures and the laws.

| Function | Answer |
| --- | --- |
| `fold x f` | `x` without a value, `f y` for the value `y` |
| `map f` | An option of `f y` |
| `and_then f` | `f y`, where `f` may find nothing itself |
| `flatten` | The option inside an option |
| `filter keep` | The same option if `keep` admits its value, which it only reads |
| `or_value x` | The value, or `x` without one |
| `or_else f` | The same option, or `f ()` without a value |

A function that is passed runs at most once. A value that the answer does not
hold is dropped, so an option may hold a file or another owner.

`map` with a function that may find nothing gives an option in an option. The
type check rejects it where one option is expected, and `and_then` is what the
program wants. The [transcript](../../../tests/next/transcript.txt) shows that
error after a run of the [laws](../../../tests/next/option_laws.lyr).

Still missing:

- **The type itself.** `option`, `some` and `none` are words of the prelude,
  which the module passes on. `checked.add` and `slice.get` answer with that
  type, so a sum of the module's own would be a second type of the same name.
  It can move here once these two answer with the declared sum, and once the
  200 or so cases and test programs that write `some` without an import have
  one, as [chapter 17](../../.x/spec/17-library.md#discovery-and-scope) asks.
- **Finding the file.** No command looks for the file of an import, so the
  command line names it.
- **Effects.** No signature here can pass on the effects of the function that
  it takes, so only a pure one fits.
- **Native code.** The generator refuses generic functions and functions as
  inputs. The reference evaluator runs both.

## Bits of a word

The functions take a `u32`, answer for every word and request no effect.
Their names and argument order are those of the
[S0 module](../num/README.md#bits-of-a-word), so the word comes last.

```text
$ cat turn.lyr
let env.std.num.bits

let main :=
  | () -> bits.rotate_left 1 2147483648 + bits.count 7
$ lyren exec --next lyren/std/next/num/bits.lyr turn.lyr
value 4
```

| Function | Answer |
| --- | --- |
| `count` | How many bits are 1 |
| `width` | How many bits the word needs, 0 for zero |
| `leading_zeros`, `trailing_zeros` | Zeros above the highest 1 and below the lowest 1, 32 for zero |
| `rotate_left by`, `rotate_right by` | The bits moved in a circle, by any count |
| `reverse`, `reverse_bytes` | The bits or the bytes in the other order |

The operators `&`, `|`, `^`, `~`, `<<` and `>>` are the rest of the S0 module.
Only a count that is no numeral has no operator yet.

[library_bits](../../../tests/compiler/placement/values/library_bits.lyr) calls
each function on edge words. Suite 41 runs it as a native program, and the
[transcript](../../../tests/next/transcript.txt) runs it in the reference
evaluator.
