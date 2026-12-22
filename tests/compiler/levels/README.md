# Level scenario replay

Suite 46 checks the [level scenarios](../../../lyren/.x/tests/levels.jsonl)
of [universe schemas and conversion](../../../lyren/.x/spec/11-levels.md)
with the [dependent checker](../../../lyren/compiler/dependent/).
[replay.lr](replay.lr) builds the same CLI filter as the
[acceptance rows](../evidence/README.md#usage-annotations): the grammar
scan, the checker core trimmed by `bind_input.lr`, the specializer and
the CLI entry. [binders.lr](../evidence/binders.lr) supplies the row
helpers.

A row runs when [lyren/.x/tests/levels](../../../lyren/.x/tests/levels/)
holds a program named by its id, and every
[adjacent case](cases.jsonl) needs its program in [cases/](cases/). The
replay sends each program to the filter with request byte T and reads
one verdict.

- `accepted` needs exit status 0 and `D` followed by the checked
  occurrences. For a scenario row the listing appends the type printed
  for the program's last declaration, the interface a client sees, as in
  `accepted: type 1`. An adjacent case keeps the status alone.
- `rejected` needs exit status 1 and one diagnostic `E<code>@<offset>`.
  The listing keeps the code, names the source at the offset and appends
  the rest of the diagnostic, as in
  `rejected E38 at nat: Expected type 1, found type 0.`
- `blocked` needs exit status 1 and E39, the checker's code for a source,
  arena or depth limit. A check stopped by a limit is incomplete, as
  [the checking boundary](../../../lyren/.x/spec/11-levels.md#checking-boundary)
  requires, so E39 never counts as a rejection. A limit found while
  checking the last declaration reports the end of the program.
- A trap, any other exit status or output on stderr fails the replay.

The first word of the verdict must spell the expected status. A row
without a program is listed as `pending`. The whole listing must match
[rows.txt](rows.txt), so it pins which rule fired, where, which levels
it compared and how an accepted interface prints. The replay never chooses a program or an answer by id
beyond finding the program's file.

## Adjacent cases

| Case | Next to | Shows |
| --- | --- | --- |
| [self_typed](cases/self_typed.lr) | successor | `type 0` does not inhabit itself. |
| [successor_schema](cases/successor_schema.lr) | cycle | `type u` checks in `type (u + 1)`. |
| [small_nat](cases/small_nat.lr) | larger | `nat` checks in `type 0`. |
| [pi_same_level](cases/pi_same_level.lr) | pi | Quantifying over `type u` does not fit `type u`. |
| [order_formation](cases/order_formation.lr) | order | `b -> a` forms its maximum from `b` first and still has `type (max u v)`. |
| [absorb_formation](cases/absorb_formation.lr) | absorb | Function type formation takes max (u + 1) (max u 1), which is u + 1. |
| [absorb_lower](cases/absorb_lower.lr) | absorb | That maximum is never u. |
| [zero_formation](cases/zero_formation.lr) | zero | `a -> type 0` for `a : type u` is formed in `max u 1`, not `u`. |
| [zero_absorbed](cases/zero_absorbed.lr) | zero | max (u + 1) 1 is u + 1. |
| [same_variable](cases/same_variable.lr) | zero | max u u is u. |
| [offset_partial](cases/offset_partial.lr) | offset | The successor raises v too, so max (u + 1) v differs. |
| [max_argument](cases/max_argument.lr) | offset | A schema applied to `max u v` substitutes the maximum. |
| [explicit_instances](cases/explicit_instances.lr) | identity | One module uses one schema at levels 1 and 2. |
| [implicit_level](cases/implicit_level.lr) | identity | An implicit u of an input in `type u` is the level of the argument's type. |
| [implicit_function](cases/implicit_function.lr) | identity | A u32 function lives in `type 0`, so `id` keeps it at level 0. |
| [implicit_variable](cases/implicit_variable.lr) | identity | For `y : t` with `t : type v` in scope, `id y` fixes u as v. |
| [implicit_polymorphic](cases/implicit_polymorphic.lr) | identity | `pid` quantifies over `type 0`, so `id pid` fixes u as 1. |
| [implicit_universe](cases/implicit_universe.lr) | identity | `nat` fixes a as `type 0`, which does not inhabit `type 0`. |
| [implicit_unsolved](cases/implicit_unsolved.lr) | identity | No argument type fixes u, and no level is chosen for it. |
| [implicit_positional](cases/implicit_positional.lr) | identity | A positional argument fills only explicit inputs, so `1` is `x`. |
| [implicit_later](cases/implicit_later.lr) | identity | Once `1` fixes a as u32, a later input of type a expects u32. |
| [named_level](cases/named_level.lr) | identity | `{u := 2}` names the level that no argument type fixes. |
| [named_instances](cases/named_instances.lr) | identity | `id {u := 1} {a := type 0} nat` states the instance of `id nat`. |
| [named_universe](cases/named_universe.lr) | identity | With u as 1, the named `type 1` does not inhabit `type 1`. |
| [named_skip](cases/named_skip.lr) | identity | Spec chapter 2's `id {a := nat} 42` skips u, which nat's type fixes as 0. |
| [named_order](cases/named_order.lr) | identity | `{a := u32}` cannot skip a u that a's domain `type 0` leaves open. |
| [named_explicit](cases/named_explicit.lr) | identity | A named argument cannot fill an explicit input. |
| [first_class](cases/first_class.lr) | identity | `id` declared as `forall (x : nat) -> nat` is instantiated at nat. |
| [first_class_argument](cases/first_class_argument.lr) | identity | `id` passed where a u32 function is expected is instantiated at u32. |
| [first_class_result](cases/first_class_result.lr) | identity | Instantiated at nat, `id` does not return the declared u32. |
| [implicit_clause](cases/implicit_clause.lr) | identity | A clause binding only `x` takes the signature's implicit `a` under its name. |
| [implicit_clause_mono](cases/implicit_clause_mono.lr) | identity | Fixing `x` as a u32 does not hold for every `a`. |
| [schema_signature](cases/schema_signature.lr) | identity | A signature's leading `{u : level}` forms a schema that a clause schema converts to. |
| [schema_mismatch](cases/schema_mismatch.lr) | identity | An input one level higher makes a different schema. |
| [eligible_level](cases/eligible_level.lr) | fresh | An unbound `u` in `type u` is a level parameter, which `same nat` and `same (type 0)` fix as 1 and 2. |
| [eligible_order](cases/eligible_order.lr) | fresh | `u` and `v` in `type (max u (v + 1))` become level binders in the order of their first occurrence. |
| [eligible_swapped](cases/eligible_swapped.lr) | fresh | Stating them as `{v : level}` before `{u : level}` gives a different schema. |
| [eligible_reserved](cases/eligible_reserved.lr) | fresh | A later binder `(u : nat)` reserves `u`, so `type u` stays unbound. |
| [eligible_long](cases/eligible_long.lr) | fresh | Only one letter is eligible, so `type uv` stays unbound. |
| [eligible_global](cases/eligible_global.lr) | fresh | A global `u := 1` resolves first and is not a level. |
| [eligible_role](cases/eligible_role.lr) | fresh | Once `type u` makes `u` a level, `u` cannot be the type of `x`. |
| [level_argument](cases/level_argument.lr) | storage | A level cannot fill a runtime input. |
| [max_value](cases/max_value.lr) | storage | A maximum cannot be a runtime value. |
| [late_schema](cases/late_schema.lr) | internal | A level binder after an ordinary input is rejected. |
| [schema_late](cases/schema_late.lr) | internal | So is one after an ordinary input of a signature. |
| [fuel_within](cases/fuel_within.lr) | fuel | The same comparison at 32 nested function types is decided equal. |
| [fuel_unequal](cases/fuel_unequal.lr) | fuel | Within the guard, two and three nested function types are rejected. |
| [fuel_arena_within](cases/fuel_arena_within.lr) | fuel | Thirteen applications of `wrap a = a -> a` fit the arena. |
| [fuel_arena](cases/fuel_arena.lr) | fuel | Fourteen exhaust it, since the kernel reconstructs the type of `a` at both uses. The arena is another limit, so the check is blocked. |

## Controls

Each of these changes to the checker made the replay fail.

- Dropping the second level of an incomparable maximum in `maximum`:
  `levels_zero has an unexpected result`.
- Comparing universes in one direction only, which makes them
  cumulative: `levels_larger has an unexpected result`.
- Forming a function type at its codomain level alone:
  `levels_pi has an unexpected result`.
- Raising the shared depth guard from 40 to 250, which lets the 64
  nested function types of `levels_fuel` compare equal:
  `levels_fuel has an unexpected result`.
- Reading E39 as a rejection in the replay:
  `levels_fuel has an unexpected result`.
- Shifting a maximum as if it were a single level:
  `levels_offset has an unexpected result`.
- Keeping the written order of a maximum: the listing differs at
  `levels_order`, whose interface prints `type (max v u)` for `t`, and at
  `levels_zero`, which reports `type (max u 1)`.
- Copying every application and binder that a substitution reaches, even
  without a binding that can occur in it:
  `fuel_arena_within has an unexpected result`.
- Leaving implicit inputs to positional arguments, as before:
  `levels_identity has an unexpected result`.
- Taking one level too many as the sort of a universe: the checker still
  accepts `id nat`, but the kernel's recheck of the filled inputs rejects
  `small` with E38, so `levels_identity has an unexpected result`.
- Letting a later binder take the name of an inserted level: the forward
  reference in `eligible_reserved` becomes a level and the clause fails
  with E38, so the listing differs at `eligible_reserved`.

## Run on Apple silicon

Build the CLI filter like any C0 unit after trimming it, then send a
program with its request byte.

```text
cat lyren/compiler/dependent/{dialect,syntax,terms,substitution}.lr \
  lyren/compiler/dependent/{kernel,check,facts,display}.lr \
  lyren/compiler/dependent/{specialize,executable}.lr | trim > cli.lr
# c0, lower and ld the unit, then:
printf T | cat - lyren/.x/tests/levels/levels_order.lr | ./cli
```

On darwin-01 a replica of the suite whose `build` links Mach-O objects
with the system linker took 3.5 s, including the compilation of the CLI
filter and 28 programs.
