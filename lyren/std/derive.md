# Functions that fields tell

[Standard library modules](modules.md)

To compare two users is to compare their fields. `derive` writes such a function, and
`env.std.derive` has what a program may ask it for.

```text
$ cat people.lyr
let env.core.reflect.(derive)
let env.std.derive.(eq, encode)

let user := (
  id   : u64,
  name : string,
)

let users := derive user (eq, encode)

let main :=
  | () -> (
    let ada := user (id := 7, name := "Ada");
    let bob := user (id := 7, name := "Bob");
    let row := users.encode ada;
    log (string.view row);
    users.eq ada bob
  )
$ lyr exec people.lyr
7,3:Ada,
value false
```

| Capability | What `derive` makes of it |
| --- | --- |
| `eq` | `ref t -> ref t -> bool`, whether all fields are equal |
| `hash` | `ref t -> u64`, a [hash](hash.md) of all fields. Equal values have equal ones |
| `encode` | `ref t -> string / alloc, fail oom`, the fields in a row |

`users` has these two functions and no third one. `users.hash ada` is an error until the
list asks for `hash`, so nobody finds the fields of a user in a file because somebody
compares users.

- **Types of fields.** All three know `bool`, `u8`, `u32`, `u64`, `str` and `string`. `eq`
  also takes `char`, `i32` and `i64`, `hash` also `char`, and `encode` also `i32` and `i64`.
- **A type of your own.** A capability is a record, and the label of a function in it is the
  name of the type. So another type is another field:

```lyren part
let wide := (
  ..eq,
  point :=
    | (x y : ref point) (s : bool) : bool -> s ∧ points.eq x y,
)

let users := derive user (eq, wide)
```

- **A capability of your own.** `start` is the answer for no fields. Every other
  function takes a field, or the same field of two values, and the answer so far.
- **The row of `encode`.** A number ends with a comma, and a text comes behind the count of
  its bytes. So two values of one type have the same row only if `eq` holds. The row says
  nothing of the type, and nothing here reads one back.
- **Native programs.** The generator keeps no function that lends a value with a
  `string` in it, so `derive` runs there for records that copy. It also keeps nine
  functions in one record, so a longer one such as `wide` runs in the evaluator only.
