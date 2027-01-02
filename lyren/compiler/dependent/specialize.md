# Specializing a checked unit

Build the [standalone target](../.config.lyr) with
`lyr build //compiler:specialize --profile release`.

The [native replay](../../../.x/standalone.lyr) builds the specializer,
the rejection cases and the function entry with the single-file compiler.
Its [ELF writer](../backends/native/linux_x64.lyr) reserves 64 bytes per
instruction below the data segment. [General word reads](arena.lyr) share
one function. The record accessors, [binding lookup](faces.lyr)
and [natural number splitter](syntax.lyr) read fields directly to keep
[delayed domains](../../../tests/compiler/evidence/usages.lyr)
and [large indices](../../../tests/compiler/evidence/replay.lyr) within the
native runners' fuel budgets. The replay compares the specialized programs with their
handwritten counterparts and checks all 65,536 byte pairs.

[The standalone entry](specialize_main.lyr) reads a [dependent unit](README.md)
on stdin and writes a complete S0 program on stdout. Its root must be named
`main` and have type `u32 -> u32` after conversion and erasure of written
`@ 0` inputs. An alias or a partial application works. For example,
[partial.lyr](../../../tests/dependent/specialize/partial.lyr)
specializes the level and type of an identity function and leaves the input open.

```lyren
let env.core.num.(u32)

let main : u32 -> u32 :=
  | x0 -> x0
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
[sums.lyr](../../../tests/dependent/specialize/sums.lyr), and in
[nested.lyr](../../../tests/dependent/specialize/nested.lyr) for a tree with a list of
trees. In [layers.lyr](../../../tests/dependent/specialize/layers.lyr) a grove holds
a tree of groves. The fold through the tree and its list returns the last input.
In [nested_paths.lyr](../../../tests/dependent/specialize/nested_paths.lyr) the fold
uses the same sum with a loop at two different parameters, a tree and a list of
trees. Both path methods leave no code. In
[list_path.lyr](../../../tests/dependent/specialize/list_path.lyr) one path
goes from `twig (node xs)` to `twig (twig (node xs))`. Another identifies
`node (cons (x, nil))` with `x`. The third identifies
`node (cons (node xs, xs))` with `node xs`. The method for `cons` returns the
result for the head, so the last path uses the result for `xs` at both ends.
Folding two levels of nodes returns the input with no list, proof or induction left.

An [opaque function](README.md#opaque-definitions) stays a call during normalization.
The pass puts in its body where code calls it, as in
[opaque.lyr](../../../tests/dependent/specialize/opaque.lyr). An induction that has to
look into an opaque value has no code yet (E47).

## Typed residual graph

[The graph entry](residual_main.lyr) takes the same dependent unit as the
[function entry](tests/function_entry.lyr). Both use the graph produced by
[`checked_graph`](specialize.lyr). The graph entry writes it before S0
local assignment or source emission. For example, from the repository root
after boot on Apple silicon, run

```bash
lyr=$(cat .work/boot-path)
tools=$(dirname "$lyr")/workspace-tools
"$lyr" build //compiler:residual
"$tools/darwin_arm64" < .work/dev/compiler/residual.b0 > .work/residual.o
sdk=$(/usr/bin/xcrun --sdk macosx --show-sdk-path)
/usr/bin/ld -arch arm64 -platform_version macos 13.0 13.0 \
  -syslibroot "$sdk" -lSystem -o .work/residual .work/residual.o
t=tests/dependent/specialize
graph=.work/residual
"$graph" < "$t/partial.lyr"
"$graph" < "$t/pipeline.lyr" > .work/pipeline.out
cmp .work/pipeline.out "$t/pipeline.out"
```

The first run prints exactly the following three lines.

```text
residual 1
input p0 u32
return p0 u32
```

Each line ends with LF. A single space separates fields. The header gives
the format version. The remaining rows have these forms.

| Row | Meaning |
| --- | --- |
| `input pN T` | A scalar argument at source position N, starting at zero. |
| `operation pN T...` | A supplied operation. Its last type is its result. |
| `literal vN L T` | An unsigned decimal word or a Boolean (`true` or `false`). |
| `apply vN F X T...` | Apply F to X. The types give the remaining signature. |
| `return V T` | Final row. V has scalar type T. |

Types are `u32` and `bool`. A signature lists the retained domains in order
followed by the result. An operation with every argument erased therefore
has only a result type. F, X and V refer to earlier `pN` or `vN` rows.
The signature of F begins with the scalar type of X and continues with
the signature of the application. The graph numbers literals and applications
together from zero in construction order. In the
[pipeline graph](../../../tests/dependent/specialize/pipeline.out) two
edges use `v1`. A consumer can evaluate it once.

[Suite 20](../../../tests/compiler/evidence/replay.lyr) compares both entries
on the erasure fixtures, checks the pipeline and rejects an unsupported
elimination with E47 before any graph header. The input and operation limits
below still apply. The graph can represent the [limit case](#shared-trees-and-binder-scope)
whose S0 output would exceed the local frame.

## Scalar Coda

The [Coda entry](scalar_coda.lyr) takes the same source as the graph entry.
It consumes the checked graph in the same arena, before the choice of S0
locals. It writes a Coda 2 library in [text form](../../../coda/graph/asm.md).
The ordinary assembler and verifier check the resulting module. An error
in the dependent unit produces the original diagnostic before any Coda text.

The library exports `specialized`. Pass one `i32` per retained scalar in
source order. A `u32` keeps its bits. Pass and return a `bool` as 0 or 1.
Supply each operation as a pure, total
[WebAssembly import](../../../coda/graph/imports.md#in-webassembly)
named `env.opN`, with N its position in the original signature. Omit
every erased argument of the operation. If they all disappear, supply
its constant result as one scalar input in the operation's place.

Each call follows the checked type through one retained binder at a time.
A partial application needs no instruction. Its arguments belong to
every call that completes it. Children precede parents, so each completed
call can refer to its inputs by number and takes one fresh result number.
For example, the two arguments of the first `op2` in
[the pipeline](../../../tests/dependent/specialize/pipeline_coda.out)
are both `%3`. Calls to the three imports total six per invocation.

To repeat the comparison on Apple silicon after boot, use the same operations
as [the S0 wrapper](../../../tests/dependent/specialize/operations.lyr).
The check below compares all byte pairs with the independent formula from
[exhaustive.lyr](../../../tests/dependent/specialize/exhaustive.lyr).
It uses Node.js for the host calls.

```bash
set -euo pipefail
lyr=$(cat .work/boot-path)
tools=$(dirname "$lyr")/workspace-tools
out=$(mktemp -d .work/scalar.XXXXXXXX)
t=tests/dependent/specialize
for target in compiler:scalar_coda coda/graph:{coda_asm,verify,compile}; do
  "$lyr" build "//$target"
  tool=${target#*:}
  package=${target%:*}
  "$tools/darwin_arm64" < ".work/dev/${package//\//+}/$tool.b0" > "$out/$tool.o"
  cc "$out/$tool.o" -o "$out/$tool"
done
"$out/scalar_coda" < "$t/pipeline.lyr" > "$out/pipeline.coda"
cmp "$out/pipeline.coda" "$t/pipeline_coda.out"
"$out/coda_asm" < "$out/pipeline.coda" > "$out/pipeline.cw"
"$out/verify" < "$out/pipeline.cw"
"$out/compile" < "$out/pipeline.cw" > "$out/pipeline.wasm"
node - "$out/pipeline.wasm" <<'JS'
const bytes = require("node:fs").readFileSync(process.argv[2]);
const env = { op0: x => x + 1, op1: x => 2*x, op2: (x,y) => 3*x - y };
const module_ = new WebAssembly.Module(bytes);
const { specialized } = new WebAssembly.Instance(module_, {env}).exports;
for (let x = 0; x < 256; ++x) {
  for (let y = 0; y < 256; ++y) {
    if (specialized(x,y) !== 12*x + 4 - 2*y) throw Error([x,y]);
  }
}
JS
```

The output uses the ordinary Coda size limits. The scalar entry has no
mapping for higher-order operands or a native foreign calling convention.
The type checker and kernel still decide which terms can be erased.

## Erased inputs of main

All three entries omit a [written zero](../../.x/spec/10-elaboration.md#checking-relevance)
on the checked type of `main` before testing which domains S0 can take. For example,
`let main := | {n @ 0 : nat} (x : u32) -> x` leaves just `(x1 : u32)`.
Positions still count every input, so a wrapper keeps its operation names.
Returning an erased input fails checking at the binder (E49). If no scalar
input remains, specialization fails at `main` (E46).

An inferred zero keeps its slot in the entry signature, as in
[constant.lyr](../../../tests/dependent/specialize/constant.lyr).
The [native replay](../../../tests/compiler/evidence/replay.lyr) checks the
generated signatures and runs functions with erased inputs against
[an arithmetic reference](../../../tests/compiler/evidence/binary.lyr).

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
Parsed applications keep their source offsets. Once the checker or kernel
reuses temporary storage, each key pairs a record index with a round number
above all plain addresses. Lowering uses the fresh root parameter list as
its key and can reuse the same two words.

A single-input transparent call can return a pair whose components contain
large functions. For example, several fields in a result type can each
project from `from_state s`. In the wide arena, [`finish`](calls.lyr) can
reuse the opened pair and its result type from an earlier call with the
same lambda, function type, argument and local scope. The position word
of each call holds the original function type until the kernel replaces
it with the next obligation. A pending prefix never qualifies. Inserting
levels builds a new local scope, so it also rules out reuse.

The lookup shares slots with neutral applications. It checks the live
range, tag and both children, then requires a completed entry pointing
back to the earlier call. Each occurrence still gets a fresh call record,
result entry and [kernel replay](kernel_calls.lyr).
[Cases 242–245 and 250–252](../../../tests/compiler/evidence/mutations.md)
alter a saved argument, a result or its type. The
[theorem tests](../../../tests/compiler/evidence/path_theorems.lyr) repeat the
projection under one budget and check a final field with a different state.

In [`fits`](check.lyr), the checked value and both types predate conversion.
On success only the value is needed. If comparison allocated more than eight
records, start a new round before reclaiming them. Smaller comparisons keep
their cache. At the last round keep the records too. A failed comparison
can still need the types for a weaker bound or a diagnostic.
The [path probes](../../../tests/compiler/evidence/mutations.md) compare
two functions again at the same addresses, with and without a free variable.

The [usage walk](uses.lyr) takes its starting position after counting the
head of an inserted call. Finding the head's type can open all the fields
of a structure just to read the next input's usage. Release that work by
the same rule if the multiplier and any name retained for E49 both predate
it. A symbolic usage built by the lookup must remain live. Path cases 55–58
exercise both outcomes. The numbered comparisons in 52 and 53 allocate
nine records and the lookup in 56 allocates ten. Releasing these smaller
batches in both walks leaves room to recheck all imports of
[certificates](../../../tests/dependent/theorems/certificates.lyr) in one arena.

### Steps of an induction

An induction at a numeral works out one step after the other, and each leaves about ten
records. [`climb`](drops.lyr) needs none of them for the next step but the result and the
number of steps that are left. Once the records of its steps take a 32nd of the free
room, it copies these two to the place where its first step began, goes back there and
starts a new round, as `fits` does above. The kernel does the same when it works out the
steps again.

A result can move if it consists of numerals, pairs and applications, with at most 64
records, and of any term from before the induction. Another one, such as a new function,
stays where it is, and the next steps begin behind it. So do all steps once the last
round is used.

[many_steps.lyr](../../../tests/dependent/many_steps.lyr) has 150,000 steps with a number
and 60,001 with a pair. The steps together run into the budget of 320 billion
instructions of `lyr check`, which pays for some 600,000 of the first kind, and its
message names the declaration. So several small examples can share a file. Calls that the
source itself makes keep their records until the kernel has seen them.

### Keeping a binder

For a list of bindings (25), the elaborator can keep a function, lambda or
pair type when no binding reaches it. [The scan](terms.lyr) compares keys
by identity. It follows both the domain and the body, including arguments
of applications, and spends at most 256 visits across all branches. This
covers the labeled state and its uses in the lock invariant.

In `a -> a -> b`, check the first domain before entering the body.
Pass its identity to the next function or lambda under the same bindings.
If the domains are the same record, skip the second walk over `a`.
Each binder still costs a visit. Check each key's usage and follow the
result. A bound variable in the first domain stops the scan immediately.
[Record cases 129–136](../../../tests/compiler/evidence/mutations.md#records-casesrecordslyr)
exercise this rule and the visit limit.

The final label of a pair is a spelling. In the same field of a function key a
written usage can depend on an earlier input, so it requests ordinary
freshening, as do unknown forms, low stack space and unfinished scans.

Each variable can inspect up to 32 ordinary bindings and a final saved
call. A key equal to the lower bound requests substitution immediately.
An unfinished search also falls back to freshening. Otherwise each of the 256
visits could search the entire enclosing scope again at every binder.
The actual substitution still looks up keys without this cutoff.

The kernel skips this binding search. So does the substitution of a saved
call (32). Keeping its returned lambda separate matters when replay checks
a different result, as in [kernel case 32](../../../tests/compiler/evidence/mutations.md).
Record cases 57–59 check an unused binding and a captured function in
the same body. The [CLI suite](../../build/tests/export.lyr) exports the
scheduling, maximum flow and Reed–Solomon proofs with their imports.

## Executing on real inputs

S0 calls `main` with zero and ignores the result. To test a function at
other inputs, use
[function_entry.lyr](tests/function_entry.lyr).
It selects `run_specializer true` and emits a function named `specialized`.
The scalar parameters stay in order. At least one is required. Parameters
and the result can be `u32` or `bool`. Supply a pure, total operation as `opN`,
where N is its zero-based position in the full signature. The wrapper and
operations are separate S0 source, checked by C0. Reserve `specialized`, `opN`,
`xN` and `vN` for this interface.

The checker validates every argument, including proofs and indices.
For each call the pass follows the checked function type one binder at a
time and drops arguments marked `@ 0`. Only the remaining inputs and the
result must be scalars. For example, given
`f : forall (x : u32) (n @ 0 : nat) -> u32 -> u32` in position zero,
`f x 2 y` becomes `op0 x y`. Omit the middle parameter in the S0 wrapper.
If every input of `f` disappears, supply `op0` as a scalar constant.

For example, [pipeline.lyr](../../../tests/dependent/specialize/pipeline.lyr)
takes three operations and two numbers. Two paths through the polymorphic
functions produce the same call. The other path reverses the composition.

```lyren
let env.core.num.(u32)

let specialized : u32 -> u32 -> u32 :=
  | x3 x4 -> (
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
  "$d"/{monomials,factor_keys,products,composition,transport,glue,rows,kernel{,_paths,_sums}}.lyr
  "$d"/{higher,kernel_{glue,ends,uses,calls},projections}.lyr
  "$d"/{calls,uses,numbers,paths,univalence}.lyr
  "$d"/{modules,pairs,sums,nested{,_maps,_inductions},groups,written_rows,check}.lyr
  "$d"/{solutions,evidence,implicits}.lyr
  "$d"/{signatures,declarations,facts,specialize}.lyr)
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
Expect `function` to exit 1 with only `E39@597` and a newline. The offset
points at `main`, as for an unsupported signature. The rejection suite
also checks error order, an ignored argument and two different indices
of the same type family.

The [native replay](../../../tests/compiler/evidence/replay.lyr) joins each
pair with one extra LF, so its limit case reports `E39@598`.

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
[nesting_s0.out](../../../tests/dependent/specialize/nesting_s0.out), then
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

An expression starts at its parentheses if it has some, and an unknown name at its bytes.
The standalone entries report the first error as `E<code>@<byte offset>`
and trap before emitting any S0. Existing
[checker diagnostics](README.md#diagnostics-and-tests)
pass through. E39 also covers the 62-slot limit and then points to `main`.
E45 means missing `main` at end of input. E46 points to an unsupported
entry signature at `main`. E47 indicates an unexpected residual term or
unbound neutral. For an embedded caller,
`specialize (b, n, library)` takes the same initialized arena and input length
as `declarations.check_all`, writes S0 on success and leaves errors for `failed b`.
