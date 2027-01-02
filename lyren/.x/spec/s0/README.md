# S0 revision 7

Input contract for C0, a strict subset for writing the next compiler. The [current compiler](../../../bootstrap/c0/core/) implements a subset; changes require a new revision and a translation of the previous compiler.

## Source

Read ASCII bytes; space, tab, LF, and CR separate tokens. `//` starts a comment ending before LF or at EOF. Names start with a lowercase letter or `_` followed by lowercase letters, digits, or `_`; lone `_` is a wildcard. Reserved words: `let`, `match`, `with`, `u32`, `bytes`, `bool`, `true`, `false` (and `when`, added in revision 5). Use maximal tokens including `:=`, `->`, and `|>`. Decimal numerals have one or more digits and no sign.

```text
unit    = ["let" "env.memory" ":=" decimal] decl+
decl    = "let" name ":=" "(" ("|" name [type])+ ")"
        | "let" name ":=" ("true" | "false" | decimal | name | "u32" | "bytes" | "bool")
        | "let" name [":" type] ":=" body
        | "let" name ":=" "new" type
        | "let" name ":=" "|" group+ [":" type] "->" body
        | "let" name ":=" ("|" head [":" type] "->" body)+
        | "let" name ":" type ("->" type)+ ":=" ("|" input+ "->" body | arm+)
input   = pat | "(" pat ")"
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

Write `:=` to bind and `=` to compare numbers, matching [Lyren](../10-elaboration.md#binding-update-and-equality). Earlier sources wrote `==` and `=`: `==` is E8, and `=` right after a `let` name, type, or pattern is E9 (both reported at the sign).

Each application takes one argument (a product is one argument); operators follow [precedence](#pipelines-and-operator-precedence). Explicit signatures resolve first, enabling recursion. Types are nominal and constructors are globally unique; payload-less constructors are values, others take one argument. Locals can [shadow](shadowing.md) any name; initializers evaluate outside the new binding. Functions are never values. A complete program defines `main` with `u32` or `()` input and result; it receives `0` or `()` and its result is dropped. Any other `main` is E46 at its name (including in checks). A missing `main` is E22 at EOF (allowed in checks).

## Layout

Separate top-level declarations with one blank line; keep adjacent imports grouped and leading comments attached to their declaration. Local bindings may stay together. In a sum declaration, put each constructor on its own line below `(` with aligned `|` bars. A `match` after `->` needs no grouping.

## Evaluation

Evaluation is strictly left to right. Match a `bool` or sum exactly once per alternative in any order; only the selected arm runs, and all arms share one type. Product patterns destructure both fields. Every type must have a finite representation; recursive sums store payloads by arena reference.

All arithmetic operates on `u32` (literals must fit). `+`, `-`, and `*` wrap modulo `2^32`; quotients truncate and zero divisors trap. Comparisons operate on unsigned words and return `bool`. There are no conversions.

| Primitive | Type | Behavior |
| --- | --- | --- |
| `alloc` | `u32 -> bytes` | Allocate that many zero bytes |
| `size` | `bytes -> u32` | Return length |
| `get` | `(bytes, u32) -> u32` | Read one unsigned byte |
| `put` | `(bytes, (u32, u32)) -> u32` | Write one byte and return it |
| `get4` | `(bytes, u32) -> u32` | Read 4 bytes from index as little-endian `u32` |
| `put4` | `(bytes, (u32, u32)) -> u32` | Write `u32` as 4 little-endian bytes and return it |
| `read` | `u32 -> u32` | Ignore argument; return byte or `4294967295` at EOF |
| `write` | `u32 -> u32` | Write one byte and return it |
| `slack` | `() -> u32` | Return minimum remaining [nested calls](nested-calls.md#what-slack-answers) |

A file imports these names at its top (e.g. `let env.s0.io.(write)`), specifying [where each word comes from](modules.md#the-words-of-the-language). Allocations live until invocation ends; copies of `bytes` alias the same region; empty regions are valid. Out-of-bounds accesses, values above `255` in `write`/`put`, overflowing allocation sizes, and arena exhaustion trap before modifying storage; I/O failures propagate. There is no pointer arithmetic, resizing, explicit free, or persistent state.

### Nested calls

Active frames share `64,512` bytes; insufficient space stops the program. Tail calls release the caller's frame regardless of callee, so loops require tail position. At least `1,008` calls can nest when each function holds up to `16` words in locals; see [Nested calls](nested-calls.md) for sizes, examples, and `slack ()`.

### Memory

Programs default to `1` MiB (`64` KiB for frames, the rest for allocations). Request more with a top-of-file header before imports and declarations:

~~~lyren
let env.memory := 4

let env.core.num.(u32)
let env.s0.io.(write)
let env.s0.mem.(alloc, put)

let main :=
  | (_ : u32) : u32 -> (
    let table := alloc 2000000;
    write (put (table, 1999999, 65))
  )
~~~

This program writes `A`. The decimal count in MiB can be 1 to 15 or a power of
two from 16 to 1,024. It is recorded in the
[image](../../../bootstrap/b0/README.md#memory) so backends reserve that memory, bounds-check
every access, and give the tools of the boot five billion instructions per MiB. A program
that [`lyr` builds](../../../build/commands.md#steps) has no such limit. The header is
not a declaration and cannot be read at runtime. In a package, it belongs only at the top
of a program or suite file; in a library it is E10. Out-of-range numbers are E4;
non-decimal, duplicate, or non-top headers (other than after comments) are E10.

### Filter memory and module capacity

A filter that needs more than 15 MiB asks for the next power of two, as with
`let env.memory := 32`. Both C0 configurations, the B0 machine and every lowerer take it,
and report E4 for 24, which is only the tag of 16 MiB in an
[image](../../../bootstrap/b0/README.md#memory). Ask only for what the input needs: each MiB
adds five billion instructions to the budget of every run of that filter, so a loop that
does not end is found later. Never add a host capability to a filter just to obtain memory.

The tools of Coda that change or check a whole module ask for 32 MiB, since a program of
ninety modules had more than the 1,200,000 code cells that fit into 15
([#10809](https://github.com/lyren-lang/lyren/issues/10809)). Their tables take 2,400,000
cells and [8,192 functions](../../../../coda/graph/README.md#graph-capacity). Take 16,384
functions once a real module needs them, and keep the room for code.

## Examples for the complete S0 compiler

Each row adds an expression to [examples.lyr](examples.lyr):

| Valid | Result | Reject |
| --- | --- | --- |
| `inc 4294967295` | `0` | `inc 4294967296` (literal range) |
| `inc 1` | `2` | `inc true` (argument type) |
| `first (7, 8)` | `7` | `first 7` (missing pair) |
| `unwrap (value 5)` | `5` | `value false` (payload type) |
| `unwrap empty` | `0` | `(match empty with \| empty -> 0)` (missing value arm) |
| `(let x := 3; inc x)` | `4` | `(let x := x; x)` (unbound initializer) |
| `roundtrip 255` | `255` | `roundtrip 256` (byte trap) |
| `size (alloc 0)` | `0` | `get (alloc 0, 0)` (bounds trap) |
| `(match true with \| true -> 1 \| false -> (1 / 0))` | `1` | `1 / 0` (division trap) |

## Revisions 1 to 6

- **Revision 1 to 2**: Outer `match` parentheses may be omitted in function bodies, arms,
  local initializers, and final expressions of binding blocks (keep parentheses as operands
  or arguments). Boolean matches consume 2 distinct arms; nominal matches consume one arm
  per variant (or end in `_`), delimiting inner matches. Binding blocks admit sequential
  local declarations (e.g. `let choose : bool -> u32 := | enabled -> match enabled with | true -> 65 | false -> 66`).
- **Flat products (revision 4)**: `(a, b, c)` abbreviates `(a, (b, c))` in types,
  patterns, and expressions; explicit left pairs stay grouped. Evaluation is left to right;
  a final binding captures the remaining product. The `62`-word frame limit still applies.
  Revision 3 sources remain accepted.
- **Ordered scalar matches (revision 5)**: Match `u32` against distinct decimal literals
  or guarded wildcards ending in an unguarded wildcard (`bool` also admits guarded
  wildcards plus fallback). `when` is reserved. Subject evaluates once, guards in source
  order; all arms share one type.
- **Local patterns (revision 6)**: `let` accepts product patterns with annotations on the
  whole initializer (including wildcards), checking nominal identity and product structure
  before binding. The initializer evaluates once; duplicate field names and self-references
  are errors.
- **Guarded literals (revision 6)**: Numeric patterns accept boolean guards evaluated only
  on literal match; `false` continues with the same subject. Later arms may repeat a
  literal unless an earlier unguarded arm handled it. The final arm is unguarded `_` or a
  variable (which may also be guarded in earlier arms):

~~~lyren
let env.core.bool.(bool)
let env.core.num.(u32)

let classify : (u32, bool) -> u32 :=
  | (status, ready) -> match status with
    | 0 when ready  -> 1
    | 0             -> 2
    | n when n < 10 -> n
    | _             -> 3
~~~

## Byte literals in revision 3

`bytes "abc"` allocates a fresh mutable 3-byte region on each evaluation (empty regions
allowed). Quotes hold printable ASCII; escape `"` and `\` with `\`, plus `\n` (LF), `\r`
(CR), `\t` (tab), and `\xHH` (exactly two hex digits of either case for any byte). Comment
markers inside quotes are data; raw line breaks are invalid.

## Uniform definitions in revision 7

~~~lyren
let env.core.num.(u32)
let env.s0.io.(write)

let user_id := new u32

let post_id := new u32

let uid     := user_id

let raw     :=
  | (user_id n : uid) -> n

let main    :=
  | (_ : u32) -> write (raw (uid 65))
~~~

This writes `A`. Clauses have one or more input groups; comma-separated annotations form
one product input. Result types are inferred from the body and exposed to later
definitions (calling before inference reports E28; use explicit signatures for recursion
and forward calls). Names can also bind [computed values](#computed-values); locals
evaluate once.

Each `new` declaration creates a distinct nominal identity (`uid` aliases `user_id`'s
identity). Construction checks exact representation and wrapper patterns expose it; passing
`post_id` or bare `65` for `uid` is E11. Neither emits extra instructions. `new` is an
ordinary identifier elsewhere. Top-level type aliases require a previously defined type on
the RHS. Parenthesized sum declarations are unchanged; package export lists declare only
functions. Revision 6 sources translate unchanged; C0 accepts the common superset in
standalone files and packages with no revision flag or legacy parser.

### Explicit clause results

A `: type` after the parameter group fixes the clause's result type without conversions;
all branches must agree. Annotated results are collected before checking bodies, enabling
forward calls and mutual recursion (`| (ok : bool, value : u32) : u32 -> ...`).

### Functions of several inputs

A signature places `->` after each input and the clause gives each a pattern (prefer this
over typed groups like `| (span (low, high) : span) (step n : u32) : u32 -> ...`; both
dialects read the signature form and emit the same image):

~~~lyren
let env.core.num.(u32)
let env.s0.io.(write)

let span := new (u32, u32)

let inside : span -> u32 -> u32 -> u32 :=
  | (span (low, high)) step n -> low + (n * step) % (high - low)

let main : () -> u32 :=
  | () -> write (inside (span (65, 91)) 1 27)
~~~

This writes `B`. Parenthesize wrapper patterns with payloads. A refutable pattern (such as
`0`) in a multi-input function is E50; bind the input and `match` it in the body.

### Clauses that name a shape

When a typed function's first row starts with a numeral, boolean, variant, or list, its
rows act as `match` arms on the input (`_` or a numeric name may close them; a name where
a variant is expected is E24):

~~~lyren
let env.core.num.(u32)
let env.s0.io.(write)

let shape := (
  | small
  | circle u32
)

let area : shape -> u32 :=
  | small    -> 5
  | circle r -> r

let total : [shape] -> u32 :=
  | []          -> 0
  | [x, ..rest] -> area x + total rest

let main :=
  | (_ : u32) -> write (total [circle 60, small])
~~~

This writes `A`. Definitions whose rows accept [several types](../../../compiler/clauses/)
omit a single signature and type each row's input. A previously declared variant needs no
type; a list, name, or `_` takes the prior rows' type and may cover remaining variants.
Missing variants are E53, duplicate variants E25, and rows after full coverage E54 (see
[static clauses](../../../compiler/clauses/)).

### Currying and products

`(x y : u32)` equals `(x : u32) (y : u32)` (type `u32 -> u32 -> u32`), whereas
`(x : u32, y : u32)` takes one product; no automatic packing occurs. S0 supports direct
calls and partially applied prefixes bound to locals (`let inc := add 1; write (inc 64)`),
evaluating supplied arguments once left-to-right in the frame without closures for full
calls. Returning, storing, or passing prefixes as arguments is outside this subset.

### Computed values

A top-level name may bind any expression (call, constructor, product, match, block),
evaluated at each use (two byte-literal uses yield two regions; values should be
effect-free). A bare literal costs one instruction; any other value costs a call.

Inferred value types are visible below their declaration; annotate (`let limit : u32 := 3`)
for forward use. Too-early use is E28; dependency cycles (including through defaults) are
E29 at the closing name (cycles through functions are unchecked and diverge). Type
mismatch is E11. A value may hold a call prefix (`let inc := add 1`) only if unannotated.
A lone RHS name (or one in brackets) is a type alias if it names a type, else an earlier
value; an undeclared name is treated as a type (E13). An empty RHS is E27.

### Unit and sequences

`()` is a zero-size type and its sole value, used for action-only results or empty inputs.
`a; b` executes `a` then `b` (like `let () := a; b`); any non-`()` step before `;` is E64
at its first token (bind or drop with `let _ :=`, including for `write` and `put`). A
group evaluates to its last expression, or `()` if followed by `;` (e.g. `(a; b;)`).

`;` also terminates the final arm of a `match`, so a `match` step needs no parentheses. A
comma after `;` in the same group (e.g. `(a; b, c)`) is E10 at the comma.
[Blocks](blocks.md) spell sequences one step per line without these delimiters. Pattern
`()` matches only `()` (E11 otherwise); after a labeled-payload constructor, `shape ()`
still applies all [defaults](#default-values-of-fields).

### Labeled products

Labels (`x : u32` in types, `x := 60` in expressions and patterns) are part of the type:
`(x : u32, y : u32)`, `(y : u32, x : u32)`, and `(u32, u32)` are distinct with no
conversion. Fields appear in declared order; duplicate labels are E15 at first occurrence.

Wrappers and constructors validate payload fields at each position: missing, unknown,
repeated, or misplaced fields are E12 at the offending token; type mismatches are E11 at
the value's first token. In patterns, wrong labels are E12, omitted trailing fields are
E10, and trailing `..` skips unnamed fields while preserving order (e.g.
`point (y := row, ..)`). Single-field products require a trailing comma `(x := 1,)` except
as a wrapper/constructor payload; trailing commas are optional elsewhere. Labels occupy a
separate namespace (so `(x := x,)` reads local `x` and fields may match type names) and
leave no trace in the compiled image.

### Default values of fields

~~~lyren
let env.core.num.(u32)
let env.s0.io.(write)

let shape := new (wide : u32 := 60, tall : u32 := 3 + low,)

let low   := 3

let area  :=
  | (shape (wide := w, tall := t) : shape) : u32 -> w + t

let main  :=
  | (_ : u32) -> (
    let _ := write (area (shape ()));
    write (area (shape (tall := 7)))
  )
~~~

This writes `BC`. Labeled fields of wrappers and constructor payloads accept defaults
(`label : type := value`); omitting them uses the default (`shape ()` omits all), while
fields without defaults are required. Defaults are computed values seeing unit
declarations (never call-site locals), evaluated at each omission in field order. Wrong
default types are E11 even when unused. Defaults belong only to the wrapper or constructor
(E10 at `:=` in input types, nested products, or unlabeled components); non-literal
payloads (`shape both`) supply all fields.

### Lists

`[t]` is an immutable homogeneous list type (`[a, b]`, optional trailing comma; `[a, b, ..rest]`
with no trailing comma). Element type mismatches are E11; elements evaluate left to right.
List matches require one `[]` arm and one `[x, ..rest]` arm (in either order) with
irrefutable subpatterns; duplicate arms are E25 at `[`, wrong kinds E18, missing arms E10
after the first arm.

`[]` inhabits every list type and stays polymorphic when unconstrained (`let none := []`),
joining any list including inside products. Annotate a clause group's result type when its
first row returns `[]`. A list occupies `2` words; each element is an arena record of item
words plus `2` (up to `60` words per item), enabling self-referential types via lists
(`node [tree]`, `after : [task]`). Direct self-reference in a wrapper has infinite size
(E13).

### Modules and imports

Files import every used name they do not declare (e.g. `let env.lib.arith.(double)`,
`let env.s0.io.(write)`). See [Modules and imports](modules.md) for rules and standard
modules.

### Pipelines and operator precedence

~~~lyren
let env.core.num.(u32)
let env.s0.io.(write)

let scale :=
  | (factor x : u32) : u32 -> factor * x

let main  :=
  | (_ : u32) -> (
    let area := 2 + 3 * 21;
    area - 10 - 22 |> scale 2 |> write
  )
~~~

This writes `B`. `x |> f a` evaluates `x`, then `a`, and calls `f a x` (passing the left
value as the final argument to a function, constructor, primitive, or local prefix). A
stage with no remaining input is E11; one needing further inputs is E21. Pipes associate
left and bind loosest (`1 + 2 |> scale 2` is `scale 2 (1 + 2)`); parenthesize pipelines
used as operands or inputs.

Precedence from tightest to loosest: application, then `*` `/` `%`, then `+` `-`, then `=`
`<`, then `|>`. Each level associates left (`a - b - c` is `(a - b) - c`). Comparisons
return `bool` and do not chain. Lyren parses these identically; previously
accepted sources retain their meaning and compiled image.
