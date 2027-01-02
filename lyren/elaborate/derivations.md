# Derived functions

What the filters make of `derive t (c, d)`. Chapter 40 has
[the rules](../.x/spec/40-reflection.md#derived-functions), and
[env.std.derive](../std/derive.md) has capabilities to ask for.

```lyren
let env.std.derive.(eq, hash)

let user  := (id : u64, name : string)

let users := derive user (eq, hash)
```

[derivations.lyr](derivations.lyr) runs behind the parse and in front of the linked
image, so every later stage reads the functions as if the source had them:

```lyren
let users := (
  eq :=
    | (x : ref user) (y : ref user) ->
      eq.string x.name y.name (eq.u64 x.id y.id eq.start),
  hash :=
    | (x : ref user) -> hash.string x.name (hash.u64 x.id hash.start),
)
```

- The names `x` and `y` point at parts of the source that spell something else, so no
  name of the program can take their place and they take none from it.
- The pass reads `t`, `c` and `d` by name. It follows a name to its declaration, also in
  a module, and a selection to a field, eight steps at most.
- How many values a capability compares stands in its second field: one less than the
  function there has inputs. The pass writes one or two.
- A node of a derived function stands at the source that it comes from. So a type that
  the capability lacks is an error at the field of `t` that has it:

```text
people.lyr:8:8  error[N30] This value has no field point. Its fields are start, bool, char, u8, u32, u64, i32, i64, str, string. Write one of them, or add point to the type
  |   at : point,
  |        ^
```

**Not here yet.** These stay unwritten, and the checker tells that it knows no `derive`:
a record with a field without a label or with a type that starts with no name, a sum
type, a type parameter and a capability that a call computes. The native generator stores no
function that lends a value with an owner inside, so a program with such a record in a
derived capability runs in the evaluator only.
