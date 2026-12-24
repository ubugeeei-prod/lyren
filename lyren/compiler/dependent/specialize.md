# Specializing a checked unit to S0

Build the [standalone target](../.config.lr) with
`lr build //compiler:specialize --profile release`.

[The standalone entry](specialize_main.lr) reads a [dependent unit](README.md)
on stdin and writes a complete S0 program on stdout. Its root must be named
`main` and have type `u32 -> u32` after conversion. An alias or a partial
application works. For example,
[partial.lr](../../../tests/dependent/specialize/partial.lr)
specializes the level and type of an identity function and leaves the input open.

```lr
let main :=
  | (x0 : u32) : u32 -> x0
```

[The pass](specialize.lr) uses the checked environment recorded by
`check_declarations`. The checker validates **all** declarations, including
unused ones, and substitutes each argument into the next domain and body
in order. It reduces transparent definitions to normal forms. The
[kernel](kernel.lr) rechecks these before selection of the runtime root. The
pass starts at the resulting value of `main`, walks the checked Pi type and
lambda together, and identifies variables by their neutral keys. A returned
function with missing arguments gets fresh inputs. This also handles a
type argument supplied after a value, a captured value in a partial
application and functions that compute types.

Only runtime work reachable from that value enters the output. Levels,
types and statically known higher-order calls disappear during normalization.
There is no runtime dictionary, closure or generic dispatch. A
[path or refl](paths.md) used only as evidence disappears with them,
as in [paths.lr](../../../tests/dependent/specialize/paths.lr). So does an
induction, which leaves its method, as in
[induction.lr](../../../tests/dependent/specialize/induction.lr), a
[pair](pairs.md), which leaves the components that `main` uses, as in
[pairs.lr](../../../tests/dependent/specialize/pairs.lr), and a
[declared sum](sums.md), whose inductions all run, as in
[sums.lr](../../../tests/dependent/specialize/sums.lr).

## Sharing during checking

Substituting into `combine x x` can make both arguments point to the
same application. Repeating that pattern nine times gives 512 paths to
one leaf. Walking every path on the next substitution used to copy the
whole tree, even in a definition that never reaches `main`.

[The checker](substitution.lr) now remembers one result on each semantic
application. The key is the address of the substitution environment.
Opening a binder allocates a fresh environment, so two uses of a partial
application can capture different values even when their names match.
On a miss the checker substitutes the head, then the argument, then
applies the head. It still checks each source argument in order, including
arguments the function ignores.

The two cache words belong to the semantic node created by `apply`.
Parsed applications keep their source offsets. During rechecking the
kernel pairs each key with the declaration's record index. That lets it
release temporary records after every definition. An address reused under
a different binder cannot retrieve the old answer. Lowering uses the fresh
root parameter list as its key and can reuse the same two words.

## Executing on real inputs

S0 calls `main` with zero and ignores the result. To test a function at
other inputs, use
[function_entry.lr](../../../tests/dependent/specialize/function_entry.lr).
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
After counting uses, one walk in that order measures how deeply each inline
call nests. A single use that reaches 12 nested calls also becomes a local,
keeping each expression within C0's parser. A local starts a fresh
expression, so the calls inside it are measured from there. The root always
prints in place.
[sharing.lr](../../../tests/dependent/specialize/sharing.lr) needs 15 calls
and 14 locals for a tree that would otherwise contain 32,767 calls.

Keep reads, writes, allocation and trapping operations outside this pure
interface. C0 cannot enforce purity for a supplied operation. Normalization
may drop unused arguments and the pass may share equal computations. A
local can also run before calls to its left, as
[Evaluation order](#evaluation-order) shows.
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
cat "$d/arena.lr" "$d/syntax.lr" "$d/terms.lr" "$d/substitution.lr" \
    "$d/kernel.lr" "$d/kernel_sums.lr" "$d/paths.lr" "$d/pairs.lr" \
    "$d/sums.lr" "$d/check.lr" "$d/facts.lr" "$d/specialize.lr" > "$work/core.lr"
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
/usr/bin/ld -arch arm64 -platform_version macos 13.0 13.0 \
    -syslibroot "$sdk" -lSystem -o "$work/$name" "$work/$name.o"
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

### Shared trees and binder scope

Concatenate [tree.lr](../../../tests/dependent/specialize/tree.lr) with
one suffix below. Feed that unit to `function`, append
[tree_check.lr](../../../tests/dependent/specialize/tree_check.lr) to the
generated S0 and build the result as above. Supply the indicated byte on
stdin. Success is silent. The operation computes `3*x - y`, so equal
children double and reversing unequal children changes the answer.
The test checks a closed formula at every byte and at `4294967295`.

| Suffix | Byte | Expected wrapping result | S0 locals |
| --- | --- | --- | ---: |
| `repeated.lr` | `r` | `2048*x` | 10 |
| `distinct.lr` | `d` | `4608*x - 3072` | 32 |
| `dead.lr` | `u` | `x` | 0 |
| `large.lr` | `l` | `65536*x` | 15 |
| `scope.lr` | `s` | `20*x - 84` | 2 |

With `limit.lr` as the suffix, eight distinct trees need 64 locals.
Expect `function` to exit 1 with only `E39@556` and a newline. The offset
points at `main`, as for an unsupported signature. The rejection suite
also checks error order, an ignored argument and two different indices
of the same type family.

The [native replay](../../../tests/compiler/evidence/replay.lr) joins each
pair with one extra LF, so its limit case reports `E39@557`.

On Darwin arm64, seven alternating launches per version gave these median
times and peak RSS readings for the native function stage. Each launch
read the concatenated unit and wrote S0 to a file. zsh measured wall time
and RSS with `TIMEFMT='%*E %M'`. Output bytes matched in every pair.

| Input | Wall ms | Peak RSS KiB | S0 bytes |
| --- | ---: | ---: | ---: |
| Repeated | 186 → 15 | 2064 → 1840 | 313 |
| Distinct | 192 → 18 | 2064 → 1856 | 977 |
| Dead | 109 → 14 | 1984 → 1840 | 46 |

The large case previously exhausted the arena at byte 694. It now emits
453 bytes. The fixed arena allocation remains 964,096 bytes.

### Placing locals after sharing

[placement.lr](../../../tests/dependent/specialize/placement.lr) first
reaches a shared fan one call deep, which puts the three arguments of `k`
12 calls below the top. Measured from the top, each argument needed a
local, and so did the fan. The fan's local starts a fresh expression, so
`function` now emits exactly
[placement_s0.lr](../../../tests/dependent/specialize/placement_s0.lr).

```
"$work/function" < "$t/placement.lr" > "$work/placement.lr"
cmp "$t/placement_s0.lr" "$work/placement.lr"
cat "$work/placement.lr" "$t/placement_check.lr" > "$work/placed.lr"
cat "$work/placement.lr" "$t/placement_trace.lr" > "$work/traced.lr"
```

Build both units as above. `placed` checks `6*x + 30` at every byte and at
`4294967295` and succeeds silently. Its operation `3*a - b + c` exposes an
exchanged argument. `traced` writes one letter per call and must print
`fffkfffffffffffk<`, the strict source order with the shared fan run once.
Both placements produce the same values and calls. With the same drivers
on Darwin arm64 the sizes are as follows.

| Placement | Locals | S0 bytes | Checked B0 bytes | Checked object bytes |
| --- | ---: | ---: | ---: | ---: |
| From the top | 4 | 223 | 1949 | 12096 |
| After sharing | 1 | 175 | 1889 | 11760 |

Cutting a call only when it reaches the limit needs the fewest locals for
a tree of single uses. The other fixtures and benchmark cases emit the same
S0 bytes as before. Only the cuts in `deep.lr` move. Its two locals now
hold the innermost 24 of its 32 calls.

### Nesting at the limit

[nesting.lr](../../../tests/dependent/specialize/nesting.lr) reaches 12
nested calls three ways. The first argument of `k` nests 11 calls, so the
prefix of `k` and the root nest 12 and still print in place. The second
argument nests 24 calls and becomes two locals of exactly 12. Compare the
output with
[nesting_s0.lr](../../../tests/dependent/specialize/nesting_s0.lr), then
append [nesting_check.lr](../../../tests/dependent/specialize/nesting_check.lr)
and build the result. It checks `3*x - y + 9` at every byte of `x` and at
`4294967295` and succeeds silently. A lost call, exchanged inputs or
exchanged arguments change that value.

In a minimal unit, C0 built from this checkout accepts 23 nested calls as
a local's initializer and rejects 24 with `E20`. The pass stops at 12.

### Evaluation order

Each residual call runs once per invocation, after its arguments. Locals
run before the body in arena order, so a local cut for depth runs before
any calls to its left in the source.
[hoisted.lr](../../../tests/dependent/specialize/hoisted.lr) passes `g x`
and 13 calls of `f` to `k`, and the innermost 12 calls become a local.
Append [hoisted_trace.lr](../../../tests/dependent/specialize/hoisted_trace.lr)
to the output of `function`. Its operations write one letter per call, so
the program must print `ffffffffffffgfkM`. Strict source order would run
`g` first. Cutting from the top used to move only the innermost 2 calls
ahead of `g`. Both orders return `M`. Keeping source order exactly would
need a local for every earlier call, against the 62-slot frame, so the
interface requires pure operations instead.

## Limits and diagnostics

The stage inherits the checker's source, depth and arena limits. It uses
2 KiB for one bucket table and allows at most 62 root parameters and 62
scalar inputs plus locals combined. Counting uses has no budget of its
own, because a call that already has a mark is never walked again. The
entire program including any wrapper must fit C0's limits.

The standalone entries report the first error as `E<code>@<byte offset>`
and trap before emitting any S0. Existing
[checker diagnostics](README.md#diagnostics-and-tests)
pass through. E39 also covers the 62-slot limit and then points to `main`.
E45 means missing `main` at end of input. E46 points to an unsupported
entry signature at `main`. E47 indicates an unexpected residual term or
unbound neutral. For an embedded caller,
`specialize (b, n, library)` takes the same initialized arena and input length
as `check_declarations`, writes S0 on success and leaves errors for `failed b`.
