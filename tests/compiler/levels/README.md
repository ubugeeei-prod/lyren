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
replay sends each program to the filter with request byte D and reads
one verdict.

- `accepted` needs exit status 0 and exactly `D` on stdout.
- `rejected` needs exit status 1 and one diagnostic `E<code>@<offset>`.
  The listing keeps the code, names the source at the offset and appends
  the rest of the diagnostic, as in
  `rejected E38 at nat: Expected type 1, found type 0.`
- A trap, any other exit status or output on stderr fails the replay.

The first word of the verdict must spell the expected status. A row
without a program is listed as `pending`. The whole listing must match
[rows.txt](rows.txt), so it pins which rule fired, where and which levels
it compared. The replay never chooses a program or an answer by id
beyond finding the program's file.

## Adjacent cases

| Case | Next to | Shows |
| --- | --- | --- |
| [self_typed](cases/self_typed.lr) | successor | `type 0` does not inhabit itself. |
| [successor_schema](cases/successor_schema.lr) | cycle | `type u` checks in `type (u + 1)`. |
| [small_nat](cases/small_nat.lr) | larger | `nat` checks in `type 0`. |
| [pi_same_level](cases/pi_same_level.lr) | pi | Quantifying over `type u` does not fit `type u`. |
| [absorb_lower](cases/absorb_lower.lr) | absorb | max(u + 1, u, 1) is never u. |
| [zero_absorbed](cases/zero_absorbed.lr) | zero | max(u + 1, 1) is u + 1. |
| [same_variable](cases/same_variable.lr) | zero | max(u, u) is u. |
| [explicit_instances](cases/explicit_instances.lr) | identity | One module uses one schema at levels 1 and 2. |
| [level_argument](cases/level_argument.lr) | storage | A level cannot fill a runtime input. |
| [late_schema](cases/late_schema.lr) | internal | A level binder after an ordinary input is rejected. |

## Controls

Each of these changes to the checker made the replay fail.

- Dropping the second level of an incomparable maximum in `maximum`:
  `levels_zero has an unexpected result`.
- Comparing universes in one direction only, which makes them
  cumulative: `levels_larger has an unexpected result`.
- Forming a function type at its codomain level alone:
  `levels_pi has an unexpected result`.

## Run on Apple silicon

Build the CLI filter like any C0 unit after trimming it, then send a
program with its request byte.

```text
cat lyren/compiler/dependent/{dialect,syntax,terms,substitution}.lr \
  lyren/compiler/dependent/{kernel,check,facts,display}.lr \
  lyren/compiler/dependent/{specialize,executable}.lr | trim > cli.lr
# c0, lower and ld the unit, then:
printf D | cat - lyren/.x/tests/levels/levels_zero.lr | ./cli
```

On darwin-01 a replica of the suite whose `build` links Mach-O objects
with the system linker took 2.4 s, including the compilation of the CLI
filter and 17 programs.
