# Static unary clauses

C0 checks these declarations in ordinary S0 programs. The checker,
type queries, process binder and native compiler use the same implementation
in [clauses.lyr](../../bootstrap/c0/core/clauses.lyr).

~~~lyren
let describe :=
  | (0 : u32) -> "zero"
  | (n : u32) -> "positive"
  | true      -> "yes"
  | false     -> "no"

let main :=
  | (_ : u32) -> write (get (describe (read 0), 0))
~~~
A row can also name a variant of a sum, with or without a pattern of its
payload, or one of the two forms of a list.

~~~lyren
let shape := (
  | small
  | circle u32
)

let area :=
  | (small : shape) : u32   -> 1
  | circle r                -> 3 * r * r
  | ([] : [shape])          -> 0
  | ([x, ..rest] : [shape]) -> area x + area rest
~~~

[report.lyr](report.lyr) is a separate executable consumer. It translates
a C0 or clause diagnostic and the original input into a one-based byte
location, explanation, source line and caret. Its reason table uses
one-domain clauses. Its output routine selects text, decimal or EOF
rendering from the static argument type. The location scan, reason lookup
and byte display rules are separate from ordered reads and writes.

## Checking and lowering

Each name owns a list of ordinary function symbols, one per input type,
ordered by first appearance. Each symbol links rows in source
order, even across interleaved domains. Row cursors point into the original
C0 tokens. A fresh binding scope maps only the selected arm's binder to
the argument slot. C0 prohibits shadowing globals. Its numeric duplicate
chain retains the original literal values.

The callee marker lives in the compiler's symbol table. The ordinary atom
checker consumes and emits the argument once. Its returned type selects
the exact symbol before C0 dispatch, forward linking and tail-call
lowering. This handles inferred locals, aliases, calls, builtins, grouped
operations and grouped matches. No type tag, dictionary or dispatch code
enters the program. A multi-row group uses S0 scalar match lowering,
including the retained word comparison or Boolean branch. A single binder
needs no comparison. All bodies are checked before reachability pruning.
A row over a sum or a list tests the tag in the first slot of the argument.
The payload, or the record of the first item, unpacks into the slots after
the argument. The rows are checked for coverage where their code is made, so
a sum can stand below them.

* Use one unary input per row. Typed binders, typed literals and typed
  wildcards accept u32, bool, bytes, sums, lists and their transparent
  aliases. Boolean literals can stand alone, and so can a variant of a sum
  that is declared above. A bare decimal is u32 in a single group.
  A bare name, underscore or list can follow one already determined group.
  None of these inferred heads can participate in a split.
* A numeric group needs a final binder or wildcard. A Boolean group needs
  both values or a covering binder. Bytes supports a binder or wildcard.
  A sum needs every variant and a list both forms, or a binder or wildcard
  for the rest. The payload, the first item and the rest take a pattern that
  always matches. A name that is no variant binds the whole argument.
  An argument `[]` selects the only list group and needs its type if there
  are several.
  Each result annotation constrains every body in that group. Otherwise
  its first checked body supplies the result. Annotate forward references
  and recursive calls that precede inference. The entry contract selects
  main's u32 group and requires a u32 result.
* Parenthesize a match used as a matrix body, also where it is the only step
  of a [block](../../.x/spec/s0/blocks.md). Behind another step it needs no
  parentheses. Ordinary single S0 functions retain ungrouped matches,
  products, currying and their existing syntax.
  The rows of a function with a written type, as in
  `let f : shape -> u32 := | small -> 1 | circle r -> r`, are the arms of a
  match on its input and follow the rules of that match.
  A quoted atom abbreviates the S0 bytes literal. The u32 prefix checks
  its operand without conversion.
* No split on multiple inputs, products, wrappers, guards, byte contents,
  dependent patterns, unsaturated references, higher-order selection or
  exported overload sets. The matrix pass does not add top-level computed
  initializers. It lowers directly inside C0 without printing S0 text.

## Diagnostics and negative replay

As in C0, a rejection writes one Ecode@offset line and traps with status
1 before publishing an image. Offsets count bytes from zero in the original
source. Ordinary errors retain C0's lookahead convention. E11 covers
incompatible patterns, results and annotations. E24 covers a payload after a
name that is no variant. E25 covers duplicates.
E28 requests an unavailable result type. The body of a row can stand in a
block, which has [errors](../../.x/spec/s0/blocks.md#errors) of its own, as
E65 for a line at the column of no block.

| Code | Meaning |
| --- | --- |
| E50 | Unsupported input head or no type for a default |
| E51 | An inferred pattern would have to select an overload |
| E52 | Group the match expression in this row |
| E53 | Incomplete group, pointing at its last pattern |
| E54 | Pattern follows complete coverage |
| E55 | No function for the argument's static type |
| E56 | Clause arena exhausted |
| E57 | Missing argument at a clause reference |

## Reproduction

Build C0 using the [bootstrap instructions](../../bootstrap/c0/core/).
Compile [report.lyr](report.lyr) with C0, lower it with the native backend
and feed it one diagnostic followed by the source. See the expected display
of a [wrong type](../../../tests/compiler/clauses/unused.txt), of a
[misplaced line](../../../tests/compiler/clauses/column.txt) and of a
[missing value](../../../tests/compiler/clauses/last.txt).

Native replay checks [dispatch](../../../tests/compiler/clauses/dispatch.lyr)
against the [explicit implementation](../../../tests/compiler/clauses/direct.lyr)
byte for byte in B0 and ELF. The [checked program](../../../tests/compiler/clauses/checked.lyr)
covers all 256 inputs, forward references, aliasing and 50,000 tail calls.
The [same program in blocks](../../../tests/compiler/clauses/checked_steps.lyr)
gives the same executable.
The [negative manifest](../../../tests/compiler/clauses/rejections.txt)
pins status 1 and the exact diagnostic for each invalid source.

The compiler reserves 28 bytes per domain and 16 per row after byte
934,999. Executable compilation has 43,000 bytes for this table. Library
compilation has 14,000 and reuses the export name buffer for root indices.
Each call stores the selected symbol in its identifier token for type
queries. An overloaded declaration has no single function type.
