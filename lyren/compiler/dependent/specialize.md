# Specializing a checked unit to S0

Build the [standalone target](../.config.lyr) with
`lyr build //compiler:specialize --profile release`.

[The standalone entry](specialize_main.lyr) reads a [dependent unit](README.md)
on stdin and writes a complete S0 program on stdout. Its root must be named
`main` and have type `u32 -> u32` after conversion. An alias or a partial
application works. For example,
[partial.lyr](../../../tests/dependent/specialize/partial.lyr)
specializes the level and type of an identity function and leaves the input open.

```lyren
let main :=
  | (x0 : u32) : u32 -> x0
```

[The pass](specialize.lyr) uses the checked environment recorded by
`declarations.check_all`. The checker validates **all** declarations, including
unused ones, and substitutes each argument into the next domain and body
in order. It reduces transparent definitions to normal forms. The
[kernel](kernel.lyr) rechecks these before selection of the runtime root. The
pass starts at the resulting value of `main`, walks the checked Pi type and
lambda together, and identifies variables by their neutral keys. A returned
function with missing arguments gets fresh inputs. This also handles a
type argument supplied after a value, a captured value in a partial
application and functions that compute types.

Only runtime work reachable from that value enters the output. Levels,
types and statically known higher-order calls disappear during normalization.
There is no runtime dictionary, closure or generic dispatch. A
[path or refl](paths.md) used only as evidence disappears with them,
as in [paths.lyr](../../../tests/dependent/specialize/paths.lyr). So does an
induction, which leaves its method, as in
[induction.lyr](../../../tests/dependent/specialize/induction.lyr), a
[pair](pairs.md), which leaves the components that `main` uses, as in
[pairs.lyr](../../../tests/dependent/specialize/pairs.lyr), and a
[declared sum](sums.md), whose inductions all run, as in
[sums.lyr](../../../tests/dependent/specialize/sums.lyr).

An [opaque function](README.md#opaque-definitions) stays a call during normalization.
The pass puts in its body where code calls it, as in
[opaque.lyr](../../../tests/dependent/specialize/opaque.lyr). An induction that has to
look into an opaque value has no code yet (E47).

## Sharing during checking

Substituting into `combine x x` can make both arguments point to the
same application. Repeating that pattern nine times gives 512 paths to
one leaf. Walking every path on the next substitution used to copy the
whole tree, even in a definition that never reaches `main`.

[The checker](substitution.lyr) now remembers one result on each semantic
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
[function_entry.lyr](tests/function_entry.lyr).
It selects `run_specializer true` and emits a function named `specialized`.
The scalar parameters stay in order. At least one is required. Parameters
and the result can be `u32` or `bool`. A function parameter must take only
scalars and return a scalar. Supply its implementation as a pure, total
S0 function named `opN`, where N is the zero-based position in the full
signature. The wrapper and operations are separate S0 source, checked by
C0. Reserve `specialized`, `opN`, `xN` and `vN` for this interface.

For example, [pipeline.lyr](../../../tests/dependent/specialize/pipeline.lyr)
takes three operations and two numbers. Two paths through the polymorphic
functions produce the same call. The other path reverses the composition.

```lyren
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
[sharing.lyr](../../../tests/dependent/specialize/sharing.lyr) needs 15 calls
and 14 locals for a tree that would otherwise contain 32,767 calls.

Keep reads, writes, allocation and trapping operations outside this pure
interface. C0 cannot enforce purity for a supplied operation. Normalization
may drop unused arguments and the pass may share equal computations. A
local can also run before calls to its left, as
[Evaluation order](#evaluation-order) shows.
[wrapper.lyr](../../../tests/dependent/specialize/wrapper.lyr) reads each
byte once and writes the low byte of the result. The dependent checker
has no implicit I/O names.

## Native replay on Apple silicon

Run `./x boot` once, then these commands in Bash from the repository root.
The checker needs the [wide C0](../../bootstrap/c0/core/README.md#units-with-more-tokens),
which the boot builds beside the Darwin lowerer. Use a fresh directory. Only
proceed after a successful command.

```bash
work=$(mktemp -d /private/tmp/lyren-specialize.XXXXXXXX)
sdk=$(/usr/bin/xcrun --sdk macosx --show-sdk-path)
tools=$(dirname "$(cat .work/boot-path)")/workspace-tools
compiler() { "$tools/c0_wide"; }
lower() { "$tools/darwin_arm64"; }
d=lyren/compiler/dependent
t=tests/dependent/specialize
core=("$d"/{arena,syntax,terms,faces,substitution,arithmetic}.lyr
  "$d"/{composition,transport,glue,kernel,kernel_paths,kernel_sums,higher}.lyr
  "$d"/{kernel_glue,uses,numbers,paths,univalence,modules,pairs,sums,groups}.lyr
  "$d"/{check,declarations,facts,specialize}.lyr)
bash .x/join.sh "${core[@]}" "$d/specialize_main.lyr" > "$work/stage.lyr"
bash .x/join.sh "${core[@]}" "$d/tests/function_entry.lyr" > "$work/function.lyr"
bash .x/join.sh "${core[@]}" "$d/tests/rejections.lyr" > "$work/rejections.lyr"
```

Use these commands for each name in the replay, starting with `stage`,
`function` and `rejections`.

```
name=stage
compiler < "$work/$name.lyr" > "$work/$name.b0"
lower < "$work/$name.b0" > "$work/$name.o"
/usr/bin/ld -arch arm64 -platform_version macos 13.0 13.0 \
    -syslibroot "$sdk" -lSystem -o "$work/$name" "$work/$name.o"
```

Check the scalar entry and prepare three native programs.

```
"$work/rejections"
"$work/stage" < "$t/ordered.lyr" > "$work/ordered.lyr"
"$work/stage" < "$t/partial.lyr" > "$work/partial.lyr"
"$work/stage" < "$t/constant.lyr" > "$work/constant.lyr"
compiler < "$work/ordered.lyr" > "$work/ordered.b0"
compiler < "$work/partial.lyr" > "$work/partial.b0"
compiler < "$work/constant.lyr" > "$work/constant.b0"
compiler < "$t/identity_s0.lyr" > "$work/id.b0"
compiler < "$t/constant_s0.lyr" > "$work/max.b0"
cmp "$work/id.b0" "$work/ordered.b0"
cmp "$work/id.b0" "$work/partial.b0"
cmp "$work/max.b0" "$work/constant.b0"
"$work/function" < "$t/pipeline.lyr" > "$work/body.lyr"
cat "$t/operations.lyr" "$work/body.lyr" "$t/wrapper.lyr" > "$work/generated.lyr"
cat "$t/operations.lyr" "$t/pipeline_s0.lyr" "$t/wrapper.lyr" > "$work/manual.lyr"
cat "$t/operations.lyr" "$work/body.lyr" "$t/exhaustive.lyr" > "$work/exhaustive.lyr"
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
a returned prefix with a Boolean argument (`prefix.lyr`), 32 nested calls
(`deep.lyr`) and repeated applications (`sharing.lyr`).

### Shared trees and binder scope

Concatenate [tree.lyr](../../../tests/dependent/specialize/tree.lyr) with
one suffix below. Feed that unit to `function`, append
[tree_check.lyr](../../../tests/dependent/specialize/tree_check.lyr) to the
generated S0 and build the result as above. Supply the indicated byte on
stdin. Success is silent. The operation computes `3*x - y`, so equal
children double and reversing unequal children changes the answer.
The test checks a closed formula at every byte and at `4294967295`.

| Suffix | Byte | Expected wrapping result | S0 locals |
| --- | --- | --- | ---: |
| `repeated.lyr` | `r` | `2048*x` | 10 |
| `distinct.lyr` | `d` | `4608*x - 3072` | 32 |
| `dead.lyr` | `u` | `x` | 0 |
| `large.lyr` | `l` | `65536*x` | 15 |
| `scope.lyr` | `s` | `20*x - 84` | 2 |

With `limit.lyr` as the suffix, eight distinct trees need 64 locals.
Expect `function` to exit 1 with only `E39@556` and a newline. The offset
points at `main`, as for an unsupported signature. The rejection suite
also checks error order, an ignored argument and two different indices
of the same type family.

The [native replay](../../../tests/compiler/evidence/replay.lyr) joins each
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
453 bytes. The arena had 964,096 bytes in both runs.

### Placing locals after sharing

[placement.lyr](../../../tests/dependent/specialize/placement.lyr) first
reaches a shared fan one call deep, which puts the three arguments of `k`
12 calls below the top. Measured from the top, each argument needed a
local, and so did the fan. The fan's local starts a fresh expression, so
`function` now emits exactly
[placement_s0.out](../../../tests/dependent/specialize/placement_s0.out).

```
"$work/function" < "$t/placement.lyr" > "$work/placement.lyr"
cmp "$t/placement_s0.out" "$work/placement.lyr"
cat "$work/placement.lyr" "$t/placement_check.lyr" > "$work/placed.lyr"
cat "$work/placement.lyr" "$t/placement_trace.lyr" > "$work/traced.lyr"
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
S0 bytes as before. Only the cuts in `deep.lyr` move. Its two locals now
hold the innermost 24 of its 32 calls.

### Nesting at the limit

[nesting.lyr](../../../tests/dependent/specialize/nesting.lyr) reaches 12
nested calls three ways. The first argument of `k` nests 11 calls, so the
prefix of `k` and the root nest 12 and still print in place. The second
argument nests 24 calls and becomes two locals of exactly 12. Compare the
output with
[nesting_s0.lyr](../../../tests/dependent/specialize/nesting_s0.lyr), then
append [nesting_check.lyr](../../../tests/dependent/specialize/nesting_check.lyr)
and build the result. It checks `3*x - y + 9` at every byte of `x` and at
`4294967295` and succeeds silently. A lost call, exchanged inputs or
exchanged arguments change that value.

In a minimal unit, C0 built from this checkout accepts 23 nested calls as
a local's initializer and rejects 24 with `E20`. The pass stops at 12.

### Evaluation order

Each residual call runs once per invocation, after its arguments. Locals
run before the body in arena order, so a local cut for depth runs before
any calls to its left in the source.
[hoisted.lyr](../../../tests/dependent/specialize/hoisted.lyr) passes `g x`
and 13 calls of `f` to `k`, and the innermost 12 calls become a local.
Append [hoisted_trace.lyr](../../../tests/dependent/specialize/hoisted_trace.lyr)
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
as `declarations.check_all`, writes S0 on success and leaves errors for `failed b`.
