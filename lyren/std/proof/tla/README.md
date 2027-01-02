# Temporal logic of actions

[Proofs](../README.md) · [Examples](../../../../tests/dependent/tla/) · [Transitions of a type](../../../elaborate/transitions.md)

These modules define what a specification of [TLA+](https://lamport.azurewebsites.net/tla/tla.html) means, for the dependent checker. They are no parser and no translation: a state is a value of any type, an action is a relation of two states, and a formula is a type that depends on a behaviour. The kernel has no rule for any of it.

Save the clock as `clock.lyr` and run `lyr check --dependent clock.lyr`.
It starts at zero. Each step either increments the hour or leaves it unchanged.

```lyren dependent
let env.core.(num.(nat), universe.(type))

let env.std.proof.temporal.linear.(action, behaviour)
let env.std.proof.tla.temporal.(itself, spec)

let hour : action nat :=
  | (x y : nat) -> y = x + 1

let clock :=
  | (b : behaviour nat) : type 0 ->
    spec {s := nat} (| (x : nat) -> x = 0) hour (itself {s := nat}) b
```

## Formulas

[temporal.lyr](temporal.lyr) has what TLA+ adds to [linear temporal logic](../temporal/README.md), where `always`, `eventually` and `leads_to` are.

| TLA+ | Here |
| --- | --- |
| a predicate, an action | `now p`, `step a` |
| `[]F`, `<>F`, `F ~> G` | `always f`, `eventually f`, `leads_to f g` |
| `[A]_v`, `<<A>>_v` | `square a v`, `angle a v` |
| `ENABLED A` | `enabled a` |
| `WF_v(A)`, `SF_v(A)` | `weakly_fair a v`, `strongly_fair a v` |
| `Init /\ [][Next]_v` | `spec init next v` |

`v` gives the variables of a state. `itself` takes the whole state.

| Rule | Says |
| --- | --- |
| `invariant` | INV1: what holds at first and is kept by each step always holds |
| `stutters` | A behaviour with some states repeated still fits its specification |
| `implements` | A specification implements another one through a mapping of the states |

[systems.lyr](systems.lyr) takes a specification for a system, so that the general rules hold for it. `needs_fairness` says that nothing is inevitable without fairness but what holds already.

[liveness.lyr](liveness.lyr) has WF1 as `fair_step` and SF1 as `strong_step`. Both take `excluded`, the law of the excluded middle, as an input. So a theorem that uses them says so in its type.

[checked.lyr](checked.lyr) has a model checker for few states and the proof that it is right. `certificate` keeps a proof for each state, and `certified_law` gives the invariant for all behaviours.

## Places

A [refinement with a second condition](../../../elaborate/transitions.md) says which value may follow another one in a place:

```text
refine t (| x -> good x) (| old new -> next old new)
```

[places.lyr](places.lyr) models a program that writes such a place. `place_law` shows that the values of the place are a behaviour of `Init /\ [][Next]_x`, whatever the program does. So `invariant` and `implements` are rules for places, too. `may_rest` shows the limit: a program that never writes has each such type, so no type of this form says that a state is reached.

This is a law of the two conditions. That the elaborator asks for them at each write is not proved here.

## Check the examples

```sh
lyr check --dependent tests/dependent/tla/die_hard.lyr
lyr check --dependent tests/dependent/tla/strong_fairness.lyr
```

The [transcript](../../../../tests/dependent/tla/transcript.txt) also has three claims that the checker refuses.
