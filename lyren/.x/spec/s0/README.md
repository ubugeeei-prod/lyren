# S0 revision 7

This is the input contract for C0, a strict subset for writing the next
compiler. The [current compiler](../../../bootstrap/c0/core/) implements a subset. Changes need a
new revision and a translation of the previous compiler.

## Source

Read ASCII bytes. Space, tab, LF and CR separate tokens. A double slash
starts a comment ending before LF or at EOF. Names use lowercase letters
or underscore followed by lowercase letters, digits or underscores. A lone
underscore is a wildcard. Reserved words are let, match, with, u32, bytes,
bool, true and false. Use maximal tokens, including :=, -> and |>.
Decimal numerals have one or more digits and no sign.

```text
unit    = ["let" "env.memory" ":=" decimal] decl+
decl    = "let" name ":=" "(" ("|" name [type])+ ")"
        | "let" name ":=" ("true" | "false" | decimal | name | "u32" | "bytes" | "bool")
        | "let" name [":" type] ":=" body
        | "let" name ":=" "new" type
        | "let" name ":=" "|" group+ [":" type] "->" body
        | "let" name ":=" ("|" head [":" type] "->" body)+
        | "let" name ":" type "->" type ":=" ("|" pat "->" body | arm+)
head    = "(" shape ":" type ")" | shape
shape   = decimal | "true" | "false" | name [pat] | "_"
        | "[" "]" | "[" pat "," ".." pat "]"
group   = "(" pat ":" type ("," pat ":" type)* ")" | "(" name name+ ":" type ")"
        | "()"
type    = "u32" | "bool" | "bytes" | "()" | name | "(" type ("," type)+ ")"
        | "(" field ("," field)* [","] ")"
        | "[" type "]"
field   = name ":" type [":=" expr]
pat     = "_" | name | "()" | wrapper pat | "(" pat ("," pat)+ ")"
        | "(" name ":=" pat ("," name ":=" pat)* ["," [".."]] ")"
wrapper = name
body    = expr | "match" expr "with" arm+
expr    = infix ("|>" name atom*)*
infix   = operand (op operand)*
operand = atom | name atom+
        | "(" (step ";")+ [body] ")" | "(" "match" expr "with" arm+ ")"
step    = body | "let" pat [":" type] ":=" body
atom    = "bytes" quoted | decimal | "true" | "false" | name
        | "(" expr ")" | "(" expr ("," expr)+ ")"
        | "(" name ":=" expr ("," name ":=" expr)* [","] ")" | "()"
        | "[" [expr ("," expr)* [","]] "]" | "[" (expr ",")* ".." expr "]"
arm     = "|" (decimal | "_") ["when" expr] "->" body
        | "|" (name [pat] | "true" | "false") "->" body
        | "|" ("[" "]" | "[" pat "," ".." pat "]") "->" body
op      = "+" | "-" | "*" | "/" | "%" | "<" | "="
```

Write `:=` to bind and `=` to compare two numbers, as the
[next dialect](../10-elaboration.md#binding-update-and-equality) does. Earlier
sources wrote `==` and `=` instead. `==` is E8, and a `=` right after a name,
its type or a pattern of `let` is E9. Both errors are at the sign.

Each application supplies one argument. A product is one argument.
[Precedence](#pipelines-and-operator-precedence) orders the operators. Resolve explicit
signatures first, allowing recursion. Types are nominal and constructors are globally
unique. Constructors without payloads are values, others take one argument. Bind each
local once in its scope, with no shadowing. The initializer is outside the new binding.
Functions are never values. A complete program has a main whose input and result are
each u32 or (). It gets zero or (), and its result is dropped. Any other main is E46 at
its name, also in a check. Without a main it is E22 at the end, which a check allows.

## Layout

Separate top-level declarations with one blank line. Imports on adjacent
lines form a group. Keep leading comments with the declaration they
describe. Local bindings can stay together. In a sum declaration, put each
constructor on its own line below the opening parenthesis and align the
bars. A match after an arrow needs no grouping.

## Evaluation

Evaluate strictly left to right. Match a bool or sum exactly once per
alternative, in any order. Only the selected arm runs. All arms have the
same type. Product patterns destructure both fields. Each type must have
a finite representation. Recursive sums use an arena reference for payloads.

All arithmetic takes u32. Literals must fit. Addition, subtraction and
multiplication wrap modulo 2^32. Quotients truncate, zero divisors trap.
Comparisons take unsigned words and return bool. There are no conversions.

| Primitive | Type | Behavior |
| --- | --- | --- |
| alloc | u32 -> bytes | Allocate that many zero bytes |
| size | bytes -> u32 | Return the length |
| get | (bytes, u32) -> u32 | Read one unsigned byte |
| put | (bytes, (u32, u32)) -> u32 | Write one byte and return it |
| read | u32 -> u32 | Ignore the argument, return a byte or 4294967295 at EOF |
| write | u32 -> u32 | Write one byte and return it |
| slack | () -> u32 | Return how many more calls can [nest](#nested-calls) |

All allocations live until the invocation ends. Copies of bytes alias the
same region. Empty regions are valid. Reject an access at or beyond length,
values above 255 on output or store, overflowing allocation sizes and arena
exhaustion before modifying storage. Propagate I/O failures. There is no
pointer arithmetic, resizing, explicit free or persistent state.

### Nested calls

Each call that has not returned holds a frame. A program has 255 frames,
one of them for `main`, and a call that finds none left stops it. A direct
call of a function to itself in tail position takes over the frame of its
caller. So a loop in this form runs for any number of rounds, and every loop
over data needs it, with the result so far as an input.

~~~lyren
let sum :=
  | (data : bytes) (at total : u32) : u32 -> match at = size data with
    | true  -> total
    | false -> sum data (at + 1) (total + get (data, at))
~~~

The last arm could also add `get (data, at)` to the result of `sum`. Then each
byte keeps a frame, and a text of 254 bytes already stops the program. Calls
between two functions, also in tail position, hold a frame each.

`slack ()` answers how many more calls can nest: 254 in `main`, and 0 where the
next call would stop the program. A walk over nested data asks before it goes
deeper, so that it can still name the place that is too deep.

~~~lyren
let visit :=
  | (tree : bytes) (node : u32) : u32 -> match true with
    | _ when slack () < 20 -> too_deep node
    | _                    -> visit_parts tree node
~~~

The answer counts the frame of every function, so it changes when a function is
split. Leave room for the calls that do not ask.

### Memory

A program runs with one MiB of memory. Its frames take 64 KiB, and all
allocations share the rest. A unit that needs more says so in a header at its
top, before its imports and declarations.

~~~lyren
let env.memory := 4

let main :=
  | (_ : u32) : u32 -> (
    let table := alloc 2000000;
    write (put (table, 1999999, 65))
  )
~~~

The program writes A. The number counts MiB and is a decimal from 1 to 15. It
goes into the [image](../../../bootstrap/b0/README.md#memory), so each backend
reserves that much and checks every access against it. It also stops the program
after five billion instructions for each MiB. The header is not a declaration,
and a program cannot read the number.

In a package, the header stands at the top of the file of the program or of the
suite. A library leaves the memory to its program, so its header is E10.

Another number is E4. A value that is not one decimal is E10, and so is a
second header or one that is not at the top. Only comments may precede it.

## Examples for the complete S0 compiler

Each row adds a function body or expression to the definitions in
[examples.lyr](examples.lyr). The rejection column names the exact boundary.

| Valid | Result | Reject |
| --- | --- | --- |
| inc 4294967295 | 0 | inc 4294967296 (literal range) |
| inc 1 | 2 | inc true (argument type) |
| first (7, 8) | 7 | first 7 (missing pair) |
| unwrap (value 5) | 5 | value false (payload type) |
| unwrap empty | 0 | (match empty with \| empty -> 0) (missing value arm) |
| (let x := 3; inc x) | 4 | (let x := x; x) (unbound initializer) |
| roundtrip 255 | 255 | roundtrip 256 (byte trap) |
| size (alloc 0) | 0 | get (alloc 0, 0) (bounds trap) |
| (match true with \| true -> 1 \| false -> (1 / 0)) | 1 | 1 / 0 (division trap) |

## Revision 1 to 2

All grouped matches remain valid. In a function body, an arm, a local
initializer or the final expression of a binding block, the outer match
parentheses may be omitted. The current compiler consumes exactly two
distinct boolean arms before returning to the enclosing expression.
A nominal match consumes one arm per declared variant. Each constructor
must occur exactly once. This also determines where an inner match ends.
Keep grouping for a match used as an operand or argument. Binding blocks admit a sequence of local
declarations, as used in the revision 1 examples.

```text
let choose : bool -> u32 :=
  | enabled -> match enabled with
    | true  -> 65
    | false -> 66
```

## Byte literals in revision 3

The expression `bytes "abc"` produces a fresh mutable three-byte region on
each evaluation. Empty regions are allowed. Between double quotes use
printable ASCII, escaping double quotes and backslashes with a backslash.
The escapes \n, \r and \t denote LF, CR and tab. The escape \xHH accepts
exactly two hexadecimal digits of either case and can represent any byte.
Comment markers inside the quotes are data. Raw line breaks are invalid.

## Flat products in revision 4

In types, patterns and expressions, (a, b, c) abbreviates (a, (b, c)).
An explicit pair on the left stays grouped. Evaluation proceeds left to
right. A final binding can capture the entire remaining product. The
62-word frame limit still applies. Revision 3 source remains accepted.

## Ordered scalar matches in revision 5

Match a u32 against distinct decimal literals or guarded wildcards.
End the list with an unguarded wildcard. A bool may also use a sequence
of guarded wildcards followed by the fallback. The word when is reserved.
Evaluate the subject once, then guards in source order until a match.
All branch results must have the same type.

## Local patterns in revision 6

Local bindings accept the same product patterns as function arguments.
The annotation applies to the complete initializer, including wildcard
positions. The compiler checks nominal identity and product structure
before introducing any of the names.

~~~lyren
let example : (u32, bool) -> u32 :=
  | input -> (
    let (n, ready) : (u32, bool) := input;
    match ready with
      | true -> n
      | false -> 0
  )
~~~

The initializer evaluates once. Reusing an existing name, naming a
field twice, and referring to a new name from its initializer are errors.

## Guarded literals in revision 6

A numeric pattern may have a boolean guard. Only a matching literal
evaluates its guard. A false result continues with the next arm, keeping
the original subject. A later arm may match the same literal unless a
previous unguarded arm has already handled it. A final unguarded wildcard
is still mandatory.

~~~lyren
let classify : (u32, bool) -> u32 :=
  | (status, ready) -> match status with
    | 0 when ready -> 1
    | 0 -> 2
    | _ -> 3
~~~

## Uniform definitions in revision 7

~~~lyren
let base := 33

let double :=
  | (x : u32) -> x + x

let main :=
  | (_ : u32) -> (
    let result := double base;
    write result
  )
~~~

This program writes B. Each clause has one or more input groups. Comma-separated
annotations form one product input. The compiler infers the result from
the body and exposes it to later definitions. Calling a function before
its result is available reports E28. Keep an explicit signature for
recursion and forward calls. A name can also stand for
[a computed value](#computed-values). Local bindings evaluate once.

~~~lyren
let user_id := new u32

let post_id := new u32

let uid     := user_id

let raw :=
  | (user_id n : uid) -> n

let main :=
  | (_ : u32) -> write (raw (uid 65))
~~~

The program writes A. Each new declaration has its own identity. The
alias uid shares the identity of user_id. Construction checks the exact
representation and a wrapper pattern explicitly exposes it. Substituting
post_id for uid at the call or passing a bare 65 fails with E11. Neither
operation emits instructions beyond those for the representation itself.
In other positions new remains an ordinary identifier.

A name on the right of a top-level alias must denote a type. Define the
type before the alias. The existing parenthesized sum declaration retains
its meaning. Declare only functions in a package export list.

Revision 6 compiler sources translate unchanged. Revision 7 adds forms
that revision 6 rejected. C0 accepts this common superset in standalone
files and in packages alike. No configuration names a revision, so none
can select a separate legacy parser.

### Explicit clause results

~~~lyren
let choose :=
  | (ok : bool, value : u32) : u32 -> match ok with
    | true -> value
    | false -> 0
~~~

The colon after the parameter group fixes the result of the whole clause.
Every branch must agree. This check performs no conversion. The compiler
collects annotated results before checking bodies, so the same spelling
supports forward calls and mutual recursion. Omit the annotation when the
body determines the result before its first use.

### Clauses that name a shape

~~~lyren
let shape := (
  | small
  | circle u32
)

let area : shape -> u32 :=
  | small    -> 5
  | circle r -> r

let total :=
  | ([] : [shape]) : u32 -> 0
  | [x, ..rest]          -> area x + total rest

let main :=
  | (_ : u32) -> write (total [circle 60, small])
~~~

The program writes A. The rows of a function with a written type are the arms
of a match on its input when the first one starts with a number, a Boolean, a
variant or a list. They follow the rules of that match.

A definition with `:=` writes the type of its input in the rows, and its rows
can name variants and lists as well as numbers and Booleans. A variant of a
type above needs no type, and a list, a name or `_` takes the type of the rows
above. There a name or `_` can stand for all remaining variants. A type without
a row for each variant is E53, a second row for one is E25 and a row after the
others cover the type is E54. See [static clauses](../../../compiler/clauses/)
for rows of several types.

### Currying and products

~~~lyren
let add :=
  | (x y : u32) : u32 -> x + y

let main :=
  | (_ : u32) -> (
    let inc := add 1;
    write (inc 64)
  )
~~~

The grouped names mean the same as `(x : u32) (y : u32)`.
The type of add is `u32 -> u32 -> u32` and inc has type `u32 -> u32`.
In contrast, `(x : u32, y : u32)` accepts one product, as in `add (1, 64)`.
No automatic packing changes one form into the other.

S0 accepts direct calls and partially applied prefixes held in a local
binding. It evaluates the supplied arguments once, left to right, and
keeps them in the frame. A later application can bind another prefix.
A fully applied call needs no intermediate closure. Returning a prefix,
storing it in a data structure or passing it as an argument is outside
this executable subset.

### Computed values

~~~lyren
let base   := 64

let letter := base + 1

let add :=
  | (x y : u32) : u32 -> x + y

let inc := add 1

let limit : u32 := 3

let chosen := match limit with
  | 3 -> letter
  | _ -> 90

let main :=
  | (_ : u32) -> write (inc chosen)
~~~

The program writes B. A top-level name stands for the value of any
expression: a call, a constructor with its payload, a product, a match or a
block. C0 evaluates the expression at each use, so two uses of a byte literal
have two regions, and a value should be free of effects. A literal alone
costs one instruction. Any other value costs a call.

Like the result of a function, the type of a value is known below its
declaration. Write it, as in `let limit : u32 := 3`, to use the value above.
A use that comes too early is E28 at the name. A value that needs itself,
also through other values or defaults, is E29 at a name that closes the cycle.
A cycle through a function is not checked and does not end. An expression of another type than the written one is E11. A value can
hold the prefix of a call, as `inc` does, unless its type is written.

A name alone on the right is an alias when it names a type, and otherwise a
value, which must be declared above. The same holds for a name alone in
brackets. A name that nothing declares yet is taken for a type and gives E13.
Nothing at all on the right is E27.

### Unit and sequences

`()` is a type and its only value. It takes no space. A function gives `()`
when it only acts, and has it as its input when it needs nothing.

~~~lyren
let line :=
  | (a b : u32) -> (
    let _ := write a;
    let _ := write b;
    ()
  )

let greet :=
  | () -> (
    line 72 73;
    line 33 10
  )

let count :=
  | (n : u32) : () -> (
    match n with
      | 0 -> ()
      | _ -> count (n - 1);
    line (48 + n) 10
  )

let main :=
  | (_ : u32) -> (
    greet ();
    count 2;
    write 46
  )
~~~

This prints `HI!`, the lines 0, 1 and 2 and a full stop. `a; b` runs `a` and
then `b`, as `let () := a; b` does. So each step before a semicolon has type
`()`. A step of another type is E64 at its first token: bind its value, or
write `let _ :=` in front to drop it on purpose. This holds for `write` and
`put` too, which return the byte. The group has the value of its last
expression. A semicolon behind that expression gives `()` instead, as in
`(a; b;)`.

A semicolon also ends the last arm of a match, so a match is a step without
parentheses of its own. A comma does not follow a semicolon in the same group.
`(a; b, c)` is E10 at the comma. [Blocks](blocks.md) spell a sequence without
these signs, one step on each line.

The pattern `()` takes a value of this type and binds nothing. It is E11 for
any other type. After a constructor whose payload has labels, `shape ()` still
means that every field takes its [default](#default-values-of-fields).

### Labeled products

~~~lyren
let point := new (x : u32, y : u32)

let across :=
  | (point (x := left, y := right) : point) : u32 -> left + right

let main :=
  | (_ : u32) -> write (across (point (x := 60, y := 6)))
~~~

The program writes B. In a type `x : u32` labels a component, and `x := 60`
gives it a value or, in a pattern, matches it. Labels belong to the type:
`(x : u32, y : u32)`, `(y : u32, x : u32)` and `(u32, u32)` are three types,
and none converts to another. Write the fields in the order of the type. A
repeated label is E15 at its first place, in a type and in a product that
stands alone.

A wrapper or a constructor knows the fields of its payload, so it checks each
one where it is written: a missing, unknown, repeated or misplaced field is
E12 at the token that stands in its place, and a value of another type is E11
at its first token. In a pattern a wrong label is E12 at the label, and a
pattern that ends before the last field is E10. A pattern that ends in `..`
passes over the components that it does not name, as in
`point (y := row, ..)`. The others keep their order.

A single field needs its comma, as in `(x := 1,)`, except in the payload that
a wrapper or a constructor takes. A comma may follow the last labeled field
of any product. A label shares no scope with other
names, so `(x := x,)` reads the local `x` and a field can have the name of its
own type. Constructors take labeled products too. The labels leave no trace
in the image, which is the one that the positional product gives.

### Default values of fields

~~~lyren
let shape := new (
  wide : u32 := 60,
  tall : u32 := 3 + low,
)

let low := 3

let area :=
  | (shape (wide := w, tall := t) : shape) : u32 -> w + t

let main :=
  | (_ : u32) -> (
    let _ := write (area (shape ()));
    write (area (shape (tall := 7)))
  )
~~~

The program writes BC. A labeled field of a wrapper or of a constructor's
payload can have a default, `label : type := value`. A construction can leave
out such a field, and `shape ()` leaves out all of them. A field without a
default is required.

A default is a computed value of the field's type. It sees the declarations
of the unit but no local of the place that leaves the field out. C0 evaluates
it at each such place, in the order of the fields. A default of another type
is E11 at its first token, also when no construction uses it. The defaults
belong to the wrapper or the constructor, not to the type of its payload. So
a default is E10 at its `:=` in the type of an input, in a product inside a
payload and at a component without a label. A payload that is not written out
there, as in `shape both`, has all its fields.

### Lists

~~~lyren
let sum :=
  | (items : [u32]) : u32 -> match items with
    | []          -> 0
    | [x, ..rest] -> x + sum rest

let main :=
  | (_ : u32) -> write (sum [30, 30, 6])
~~~

The program writes B. `[t]` is the type of lists with items of type `t`, and
`[a, b]` is a list with its items in order. A comma may follow the last one.
All items have the same type. An item of another type is E11 at its first
token. C0 evaluates the items from left to right. A list is immutable. A last
`..rest` continues with the items of the list `rest`, as in `[a, b, ..rest]`.
No comma follows it.

A match on a list has one arm for `[]` and one for `[x, ..rest]`, in any order.
The second one matches the first item and the list of the others. Both places
take any pattern that always matches, such as `_`, a name or the pattern of a
product. A second arm of the same form is E25 at its bracket, an arm of
another kind is E18 and a missing arm is E10 at the token after the first.

The empty list is a value of every list type. Where nothing gives it one, as
in `let none := []`, it stays without an item type and still joins any list,
also inside a product. So the arms of a match can give `[]` and `[1]`. The
rows of a group of clauses compare with the first row, so write their result
type when that row gives `[]`.

A list takes two words. Each item is an arena record of its own words and two
more, so a type can hold a list of itself, as in `node [tree]` for a sum `tree`
or `after : [task]` for a wrapper `task := new (...)`. A wrapper that names
itself elsewhere would have no finite size and is E13 at the name. An item has
at most 60 words.

### Modules and imports

~~~lyren
let {public} double := | (x : u32) -> x + x

let hidden := 1

let env.module := env.lib.arith

let env.lib.arith

let hidden := 5

let main :=
  | (_ : u32) -> write (arith.double 30 + hidden)
~~~

The program writes A. C0 reads one unit, so files are joined before it
runs. A header `let env.module := env.path` names the module of the
declarations before it and closes it. Another module says where each name
that it uses is from, in one of two ways.

- `let env.path` imports the module. Its name is the last one of the path,
  and `arith.double` is the declaration `double` in it. The name selects types
  and variants too, also in a pattern such as `shapes.line n`.
- `let env.path.(name, ...)` imports the names in the list, which the module
  then writes alone. A comma may follow the last one.

The modules can stand in any order and import from each other. A function
that is used above its declaration needs its written result type there too.
A name with any scope but `{self}` can be imported, and one without a scope
has that scope. C0 knows no packages, so the
[workspace build](../../../build/packages.md) checks that the scope reaches
the module that imports. One module can be imported in both ways.

An import list can have a scope too, as in `let {public} env.path.(name)`.
Then the module passes the names on, and others import them from its own
path as if it had declared them.

Imports stand at the top of their module, before every declaration. Only
comments and the header for the [memory](#memory) may precede them. No name
of a closed module is in scope without an import, so a module can reuse any
name that it does not import. Importing a type does not bring its variants.
Labels belong to their type and need no import. The last module needs no
header, because no other one can then import from it. Its names are those of
the unit, and the entry is what `main` means there, declared or imported.

An import after a declaration is E10, and so is a malformed header. An
unknown path is E19 at its last name, or at the first name of the list. An
unknown name is E19 at the name, and so is one with the scope `{self}` or
one that modules only pass on to each other. The name of a module that
stands alone, with no dot after it, is E19 there, since a module is not a
value. A name imported twice is E15, and so is the name of a module. A name
both imported and declared is E15 at the declaration, and a second header
for one path is E15 at the last name of that path. An empty list is E14, as
is a reserved word in it or after a module's dot. A unit without headers is
one module. Modules leave no trace in the image, which is the one that
distinct names give.

### Pipelines and operator precedence

~~~lyren
let scale :=
  | (factor x : u32) : u32 -> factor * x

let main :=
  | (_ : u32) -> (
    let area := 2 + 3 * 21;
    area - 10 - 22
      |> scale 2
      |> write
  )
~~~

The program writes B. `x |> f a` evaluates `x`, then `a`, and calls `f a x`:
the left value is the last input of the stage on its right. A stage is a
function, a constructor, a primitive or a local prefix with the inputs
before the last. A stage that leaves no input for the value is E11, and
one that needs a further input is E21. Pipes group from the left and bind loosest, so
`1 + 2 |> scale 2` is `scale 2 (1 + 2)`. Group a pipeline to use it as an
operand or an input.

Application binds tighter than every operator. Then `*`, `/` and `%` bind
tighter than `+` and `-`, and those tighter than `=` and `<`. Operators of
one level group from the left, as `a - b - c` is `(a - b) - c`. A comparison
returns bool, which no operator takes, so comparisons do not chain. The
next dialect reads these forms alike. A source that was accepted before
keeps its meaning and its image.
