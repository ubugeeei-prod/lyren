# Specializing a checked unit to S0

Build the [standalone target](../.config.lr) with `lr build //compiler:specialize --profile release`.

[The standalone entry](specialize_main.lr) reads a [dependent unit](README.md)
on stdin and writes a complete S0 program on stdout. Its root must be named
`main` and have type `u32 -> u32` after conversion. An alias or a partial
application works. For example, [partial.lr](../../../tests/dependent/specialize/partial.lr)
specializes the level and type of an identity function and leaves the input open.

```lr
let main :=
  | (x0 : u32) : u32 -> x0
```

[The pass](specialize.lr) uses the checked environment recorded by
`check_declarations`. The checker validates **all** declarations, including
unused ones, and substitutes each argument into the next domain and body
in order. It already reduces transparent definitions to normal forms. The
pass starts at the resulting value of `main`, walks the checked Pi type and
lambda together, and identifies variables by their neutral keys. A returned
function with missing arguments gets fresh inputs. This also handles a
type argument supplied after a value, a captured value in a partial
application and functions that compute types.

Only runtime work reachable from that value enters the output. Levels,
types and statically known higher-order calls disappear during normalization.
There is no runtime dictionary, closure or generic dispatch. The checker
can still spend time and arena space normalizing dead definitions or
repeated instantiations. The sharing described below applies to the
remaining computations within one unit.

## Executing on real inputs

S0 calls `main` with zero and ignores the result. To test a function at
other inputs, use [function_entry.lr](../../../tests/dependent/specialize/function_entry.lr).
It selects `run_specializer true` and emits a function named `specialized`.
The scalar parameters stay in order. At least one is required. Parameters
and the result can be `u32` or `bool`. A function parameter must take only
scalars and return a scalar. Supply its implementation as a pure, total
S0 function named `opN`, where N is the zero-based position in the full
signature. The wrapper and operations are separate S0 source, checked by
C0. Reserve `specialized`, `opN`, `xN` and `vN` for this interface.

For example, [pipeline.lr](../../../tests/dependent/specialize/pipeline.lr)
takes three operations and two numbers. Two paths through the polymorphic
functions produce the same call. The other path reverses the composition.

```lr
let specialized :=
  | (x3 : u32) (x4 : u32) : u32 -> (
    let v0 := op0 (op1 x3);
    op2 (op2 v0 v0) (op1 (op0 x4))
  )
```

The pass memoizes semantic applications by identity and interns literals
and ordered application pairs by their contents. Hash collisions are
resolved by exact comparison. A complete call used twice gets a local.
A shared curried prefix keeps its arguments on each distinct call. Children
precede parents in arena order, which also gives the order of local bindings.
Long expressions are split every 12 nested calls for C0's parser.
[sharing.lr](../../../tests/dependent/specialize/sharing.lr) needs 15 calls
and 14 locals for a tree that would otherwise contain 32,767 calls.

Keep reads, writes, allocation and trapping operations outside this pure
interface. C0 cannot enforce purity for a supplied operation. Normalization
may drop unused arguments and the pass may share equal computations.
[wrapper.lr](../../../tests/dependent/specialize/wrapper.lr) reads each
byte once and writes the low byte of the result. The dependent checker
has no implicit I/O names.

## Native replay on Apple silicon

Run from the repository root with native C0 and Darwin ARM64 lowerer
executables named `compiler` and `lower` on PATH. Use a fresh directory.
Only proceed after a successful command.

```
work=$(mktemp -d /private/tmp/lyren-specialize.XXXXXXXX)
sdk=$(/usr/bin/xcrun --sdk macosx --show-sdk-path)
d=lyren/compiler/dependent
t=tests/dependent/specialize
cat "$d/syntax.lr" "$d/terms.lr" "$d/substitution.lr" \
    "$d/check.lr" "$d/facts.lr" "$d/specialize.lr" > "$work/core.lr"
cat "$work/core.lr" "$d/specialize_main.lr" > "$work/stage.lr"
cat "$work/core.lr" "$t/function_entry.lr" > "$work/function.lr"
cat "$work/core.lr" "$t/rejections.lr" > "$work/rejections.lr"
```

Use these commands for each name in the replay, starting with `stage`,
`function` and `rejections`.

```
name=stage
compiler < "$work/$name.lr" > "$work/$name.b0"
lower < "$work/$name.b0" > "$work/$name.o"
/usr/bin/ld -arch arm64 -platform_version macos 13.0 13.0 -syslibroot "$sdk" -lSystem -o "$work/$name" "$work/$name.o"
```

Check the scalar entry and prepare three native programs.

```
"$work/rejections"
"$work/stage" < "$t/ordered.lr" > "$work/ordered.lr"
"$work/stage" < "$t/partial.lr" > "$work/partial.lr"
"$work/stage" < "$t/constant.lr" > "$work/constant.lr"
compiler < "$work/ordered.lr" > "$work/ordered.b0"
compiler < "$work/partial.lr" > "$work/partial.b0"
compiler < "$work/constant.lr" > "$work/constant.b0"
compiler < "$t/identity_s0.lr" > "$work/id.b0"
compiler < "$t/constant_s0.lr" > "$work/max.b0"
cmp "$work/id.b0" "$work/ordered.b0"
cmp "$work/id.b0" "$work/partial.b0"
cmp "$work/max.b0" "$work/constant.b0"
"$work/function" < "$t/pipeline.lr" > "$work/body.lr"
cat "$t/operations.lr" "$work/body.lr" "$t/wrapper.lr" > "$work/generated.lr"
cat "$t/operations.lr" "$t/pipeline_s0.lr" "$t/wrapper.lr" > "$work/manual.lr"
cat "$t/operations.lr" "$work/body.lr" "$t/exhaustive.lr" > "$work/exhaustive.lr"
```

Build `generated`, `manual` and `exhaustive` as above, then compare them.

```
cmp "$work/generated.b0" "$work/manual.b0"
cmp "$work/generated.o" "$work/manual.o"
printf AB | "$work/generated" | od -An -tu1
printf BA | "$work/generated" | od -An -tu1
"$work/exhaustive"
```

Expect bytes 140 and 154 respectively. The exhaustive entry checks the
full wrapping word against `12*x + 4 - 2*y` for all 65,536 byte pairs.
It and the rejection suite succeed silently. Other function fixtures cover
a returned prefix with a Boolean argument (`prefix.lr`), 32 nested calls
(`deep.lr`) and repeated applications (`sharing.lr`).

## Limits and diagnostics

The stage inherits the checker's source, depth and arena limits. It uses
4 KiB for two bucket tables, allows at most 62 root parameters, 62 scalar
inputs plus locals combined, and 2,048 visits when counting output terms.
The entire program including any wrapper must fit C0's limits.

The standalone entries report the first error as `E<code>@<byte offset>`
and trap before emitting any S0. Existing [checker diagnostics](README.md#diagnostics-and-tests)
pass through. E39 also covers output limits. E45 means missing `main` at
end of input. E46 points to an unsupported entry signature. E47 indicates
an unexpected residual term or unbound neutral. For an embedded caller,
`specialize (b, n, library)` takes the same initialized arena and input length
as `check_declarations`, writes S0 on success and leaves errors for `failed b`.
