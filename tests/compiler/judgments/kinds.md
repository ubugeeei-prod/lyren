# Adjacent cases of higher kinds and ranks

The [judgment replay](README.md) checks these programs with its other adjacent
cases. They show what a type parameter that stands for a constructor, as `f` in
`f a`, leaves open. The [rules](../../../lyren/elaborate/declarations.md#higher-kinds)
say why.

| Case | Next to | Shows |
| --- | --- | --- |
| [kind_copy](cases/kind_copy.lyr) | sum_copy | `f` may stand for `vec`, so a value of type `f a` never copies: its second use is unsupported. |
| [kind_open](cases/kind_open.lyr) | unsolved_guard | No input of `three` names its parameter, so no use tells it: unsupported, and nothing is chosen for it. |
| [kind_order](cases/kind_order.lyr) | kind_open | Arguments in braces follow the order of the binders. Another order is unsupported, since no chapter says that it works. |
| [kind_row](cases/kind_row.lyr) | unsolved_twice | No use has told the constructor of an input of `k`, and each use of `k` still has effects of its own: a pure one, then one that logs. |
| [kind_settled](cases/kind_settled.lyr) | kind_row | `noisy` gives `k` a type `f (u32 -> u32 / log)`. It keeps the `log` until `some quiet` tells `f`, so no function that has to be pure fits: a type error. |
| [kind_named](cases/kind_named.lyr) | kind_order | A binder takes the name of a declaration: unsupported, since the later stages read the names in types without their scope. |
| [kind_unit](cases/kind_unit.lyr) | kind_named | A binder takes the word `unit`: unsupported for the same reason, since the word names the type `()`. |
| [kind_slash](cases/kind_slash.lyr) | kind_named | `{log : type}` makes `log` a type, so it is no effect after a slash: a type error. |
| [kind_whole](cases/kind_whole.lyr) | kind_open | `let small := mut u32` names an exclusive loan: unsupported, never an unbound name, since `let maybe := option` and `let word := option u32` work. |
| [kind_escape](cases/kind_escape.lyr) | kind_open | `f` stands for `box` in the region of the scope, so `keep (box 1)` gives a box that outlives its arena: a region error. |
| [kind_region](cases/kind_region.lyr) | kind_escape | `f` is one constructor, so `pick older later` has the region of the box whose arena ends first, as with a letter `a` for the boxes: an older cell may not take it, a region error. |
| [kind_held](cases/kind_held.lyr) | kind_region | A sum notes the arena that its value may keep, and so does `f a` for it: an older cell is unsupported. |
| [kind_task](cases/kind_task.lyr) | kind_region | `f a` would hide the scope of a task, which it may not leave: unsupported, never a type error. |
| [kind_passed](cases/kind_passed.lyr) | kind_region | Braces pass no value, so `store {a := box u32} b c` may keep the box of `b` in the older cell `c`, as `store b c` may: unsupported. |
| [kind_unknown](cases/kind_unknown.lyr) | kind_whole | Nothing declares `bag`, so `bag u32` holds an unbound name as `bag` alone does: a scope error. |
| [kind_delayed](cases/kind_delayed.lyr) | kind_unknown | [Chapter 8](../../../lyren/.x/spec/08-recursion.md) gives `lazy` its meaning, never an unbound name. The argument that `hold` leaves out does not run. |

## Polymorphic inputs

These show what an input with [type parameters of its
own](../../../lyren/elaborate/declarations.md#polymorphic-inputs) leaves open.
What it accepts and rejects is in
[INF.RANK](../../../lyren/.x/tests/inference/rank/inputs.lyr).

| Case | Next to | Shows |
| --- | --- | --- |
| [rank_lent](cases/rank_lent.lyr) | kind_copy | `a` stands for a loan. The clause for `f` writes no type and works for every `a`: accepted, 3. |
| [rank_typed](cases/rank_typed.lyr) | rank_lent | An input that `ref a` types lends without a type in its clause, since request `E` says so: accepted, 3. |
| [rank_letter](cases/rank_letter.lyr) | rank_lent | The `a` of `id` would stand for a type with a polymorphic input: unsupported. |
| [rank_option](cases/rank_option.lyr) | rank_letter | An `option` would hold a function that keeps its parameter: unsupported. |
| [rank_unnamed](cases/rank_unnamed.lyr) | kind_open | The function type does not name `a`, so no use of `f` would tell it: unsupported. |
| [rank_shared](cases/rank_shared.lyr) | kind_named | The later stages read a name in a type without its scope, so a second `a` is unsupported. |
| [rank_hidden](cases/rank_hidden.lyr) | rank_open | The input `use` hides the function `use`, so nothing tells the type of `f`: unsupported. |
| [rank_open](cases/rank_open.lyr) | rank_hidden | `choose` states a type that names its own `b`, which this use would have to find out: unsupported. |
| [rank_cause](cases/rank_cause.lyr) | rank_open | `start 3` proposes `result u32` for `f`, and the clause value needs the function from `a` to `result a string`: unsupported. |
| [usage_closed](cases/usage_closed.lyr) | clause_headless | A [proof as an input](../../../lyren/elaborate/propositions.md) can say that two function types are one. Here each side writes its usage. |
| [usage_open](cases/usage_open.lyr) | usage_closed | The usage `q` of one side comes from the call. At `q := 1` the two types are one, so the declaration cannot decide it: unsupported. |

## Letters of a clause

Each clause under a signature names the parameters for itself. What the checker
accepts and rejects is in [INF.NAME](../../../lyren/.x/tests/inference/names/spellings.lyr).

| Case | Next to | Shows |
| --- | --- | --- |
| [letter_elsewhere](cases/letter_elsewhere.lyr) | rank_unnamed | Only the first clause calls the parameter `b`. In the body of the second one `b` is a new letter: unsupported. |
