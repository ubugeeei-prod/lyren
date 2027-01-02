# Where the code comes from

This is the first step of the [design](coverage.md#from-code-back-to-the-source) for
[chapter 45](../.x/spec/45-inspection.md#source-correspondence). With the letter `S` in
front of any other [request](README.md), `coda_finish` writes a list of source ranges
instead of the module. A refusal stays the same.

```bash
printf S | cat - marked tree | next_coda | coda_lower | coda_close | coda_finish
```

For this source

```lyren
let env.core.num.(u32)

let {pub} pick : u32 -> u32 -> u32 :=
  | a b -> a * (b + 7)
```

the list is

```text
@pick 64 84
0.0 78 83
0.1 73 84
0.end 73 84
```

A function starts with its name in the module and the range of its clause. The lines
behind it have the block and the number of an instruction, as the
[verifier](../../coda/graph/README.md) names them, or `end` for what ends the block. The
two offsets count bytes of the source that `lsp_parse` got, and the second is that of the
first byte behind the range. A literal is no instruction of the module, so it has no line.

A place can have several ranges on its line. Code of a macro, of a function that is
lowered where it is called, or of a [lambda](closures.lyr) that is called there has its
own range first. Behind it stands the range of the expression that led to this code, and
so on up to the function whose clause has the place. With

```lyren
let env.core.num.(u32)

let twice := macro (| (x : u32) : u32 -> x + x)

let {pub} six : u32 -> u32 :=
  | n -> twice n * 3
```

the function `six` is

```text
@six 105 123
0.0 65 70 112 119
0.1 112 123
0.end 112 123
```

where 65 to 70 is `x + x` and 112 to 119 is `twice n`. A lambda leads from the expression
that gave it, since that is where the lowering reads its body.

`none` says that no source has the place. The compiler made it: a runtime helper, the
wrapper around `main`, or a part of what cuts a [function that
waits](suspension.md#3-the-state-of-a-computation). An instruction that a function needs
for its frame has the range of the clause.

[builder.lyr](builder.lyr) notes the node being lowered with each instruction and each
ending. `coda_lower` passes these notes on only if the request asks for them, and
[origins.lyr](origins.lyr) keeps six bytes for each place. A node outside the ones that
led to the place before starts another use. The notes change nothing that goes into the
module. A list of more than 2 MiB of them gives `limit steps`, and so does a function with
more than 2,047 uses.

## Beside a program

`lyr build --origins` writes the list of a [native program](../build/commands.md#native-programs)
beside it, as `PROGRAM.origins`. The program has the same bytes as without the option.

```bash
lyr=$(cat .work/boot-path); dir=$(mktemp -d .work/origins.XXXXXXXX)
printf '%s\n' 'let env.core.num.(u32)' '' 'let twice : u32 -> u32 :=' \
  '  | x -> x + x' '' 'let main :=' '  | () -> twice 4' > "$dir/pick.lyr"
"$lyr" build --dialect full --origins "$dir/pick.lyr" --out "$dir/pick"
head -n 6 "$dir/pick.origins"
```

| Line | Meaning |
| --- | --- |
| `lyren-origins 1` | The form of the list |
| `program SHA256` | The bytes of the finished program that the list belongs to |
| `file N NAME` | The files of the unit from 0 on, by the names of their modules. The last one, which has `main`, has its path as the command gave it, or only its name if that starts at the root of the system |
| `@pick [FROM-TO] N START STOP` | A function, and with `0.1` or `0.end` a place in it, as above. In front of the first range stand the [bytes of the program](../../coda/targets/origins.md) that it became, such as `832-842`. Each range behind the first has its own `N START STOP`. The offsets count bytes of file N as it is on the disk |
| `gone` | The last one of its kind. The functions and places behind it had a range in the module of `coda_finish`, and no instruction of the program comes from them. A function without places behind it is only gone itself: its code went where it was called |

The driver joins the files and drops what [nothing names](../build/commands.md#modules-and-files),
so [cli/origins.lyr](../cli/origins.lyr) leads each offset back to the line of its file. The
numbers of the places are those of the module behind the passes, as the lowerer reads it.
[cli/origin_passes.lyr](../cli/origin_passes.lyr) sends the module of `coda_finish` through
the [optimizer that lists where each instruction comes from](../../coda/graph/origins.md)
and leads its places back, request by request. A place in code that was put where a
function was called has the ranges of the function first and those of the call behind them.
`none` also stands for an instruction that a pass wrote without an old one. A unit that only the
[generator](../generate/README.md) takes has no list, and neither has one that is compiled
[in parts](../cli/separate.lyr). Then the command ends without a program and says why.

The [source correspondence rules](../.x/spec/45-inspection.md#source-correspondence)
distinguish an absent byte range from an absent source. For example, in a list
with final offsets, `0.0 832-962 none` has bytes and no source. A row such as
`0.0 0 59 64` after `gone` is a removed instruction with a source in file 0.
A proof erased before the module existed has no row in either section.

The program digest alone cannot select the source. To see why, repeat the
example above with a comment in front of the same source.

```bash
(printf '%s\n' '// shifts the byte offsets'; cat "$dir/pick.lyr") > "$dir/edited.lyr"
"$lyr" build --dialect full --origins "$dir/edited.lyr" --out "$dir/edited"
cmp "$dir/pick" "$dir/edited"
grep '^@twice ' "$dir"/{pick,edited}.origins
```

The two programs agree, but both offsets of the clause move by 27 bytes.

## What is missing

- Version 1 has no source snapshot identity. Use the retained build inputs
  to establish it. A place without offsets cannot by itself tell a reader
  whether the target supplied a complete mapping.
- An instance does not name its types or the calls that asked for it.
- Only the lowerer for `x64_linux` lists the bytes of a place. On macOS a linker places the
  code, so the list there has the places without their bytes, as for a program that calls
  functions of C.
- The views of `lyr inspect` in [chapter 45](../.x/spec/45-inspection.md), which should read
  such a list.
- The places of variables.
