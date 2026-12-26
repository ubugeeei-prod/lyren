# Construction and derived defaults

[06 · Pure guards](06-guards.md) · [Contents](README.md) · [08 · Recursive groups and productivity](08-recursion.md)

**Accepted next-dialect semantics.** Implement direct construction first.
Then derive a dictionary from the same checked operation. These are
internal milestones, with one source language and no mode switch.

## Direct construction

```lyren
let retry_count := new u8 with
  | ()       -> 3
  | (n : u8) -> n

let retries := retry_count ()
let custom  := retry_count 5
let saved   := u8 3
```

In the next dialect, write `new representation with` followed by one or
more clauses to define custom constructors. The existing word `with`
ends the representation even when it is a type application. The parser
can find this boundary without resolving names or counting type arguments.
The clauses follow the ordinary [bar rules](05-bars.md), so the same
declaration fits on one line. Together they form one
ordinary [clause expression](04-typed-clauses.md#one-lexical-overload-set).
Check each body against the representation and seal its result as the
declared type at the declaration site. Here the two inputs are unit and
u8. The first produces a retry_count containing 3, the second preserves
its argument. A numeral is incompatible with unit, so the second domain
checks 5 at u8. Never try a different constructor after a range error.

An explicit matrix replaces the implicit representation constructor.
There is no hidden raw entry point. A plain `new u8` still has its ordinary
representation constructor and no unit case. Do not add another overload
by repeating a let, importing an extension or declaring an alias. A type
alias preserves the original identity and access restrictions. A new
nominal wrapper has its own constructor set.

The syntax is ordinary application at the call site. Unit is a single
input, distinct from a nullary clause. `saved` is a value. Applying it to
unit fails. Resolve type parameters and a unique target before selecting
a constructor. Do not choose the target from the availability of defaults.
Reject an unresolved type application versus value construction. There
is no implicit zero, first sum arm or field-by-field dictionary search.

## Products

An empty product input is accepted when all required fields can be
supplied by declared initializers. Lower that path to the same unit
operation. An explicitly supplied unit case and an overlapping generated
one must not compete. Reject duplicate domains at the origin.

1. Check [label order](02-language.md#labels-spread-and-assignment),
   visibility, required fields and dependencies before
   execution. A default may depend only on earlier initialized fields.
2. Evaluate explicit arguments once in source order. Fill omitted fields
   once in declaration order using the actual preceding values. Suppress
   an overridden initializer, including its effects and obligations.
3. Propagate effects from executed initializers. On failure stop, clean
   up owned temporaries and initialized fields once in reverse acquisition
   order and publish no partial value. Never roll back unrelated effects.

## Expected record type

Check a fresh labeled product literal against a single independently
known record type in any checking position, including an annotated binding,
a result or a [positional input](02-language.md#positional-application).
For a nominal target, require its accessible ordinary product constructor.
Elaborate to that same construction with the same field checks, default
effects, moves and cleanup. Do not insert an additional copy or wrapper.
An explicit constructor matrix cannot be bypassed.

Without that expectation, infer the literal as an anonymous ordered
product. Do not search declarations by field names, choose an overload by
available fields, or convert a previously bound anonymous value into a
nominal record. An explicit constructor or annotation can fix the target.
A bare `()` remains unit. Use `settings ()` for an all-default constructor.
See [acceptance observations](../tests/defaults/products.jsonl).

## Generic default

```lyren
let env.std.default.(default)

let a : retry_count := default ()
let b := retry_count ()
```

The expected type fixes the ordinary generic parameter of default.
An abstract parameter requires evidence supplied through the generic
interface. Direct construction never consults that evidence.

Derive one canonical dictionary at the defining origin when a single
public unit entry constructs the requested type. Store a callable
reference to that checked entry. Capture no constructed value or
single-use resource. Require a repeatable operation and retain its
requirements, including implicit proofs and effect parameters. Instantiate
generic dictionaries only with the corresponding evidence. Expose no
private representation or hidden construction authority. A private unit
entry alone does not export a dictionary. Re-exports preserve origin.

Reject circular derivation, including through aliases. The implementation
of the canonical unit operation cannot use its own derived default to
justify itself. A local explicit factory is an ordinary function and does
not replace the canonical dictionary. Imports cannot change its meaning.

Derivation runs no initializer. Invoke the constructor once per request.
A plain let still shares one evaluation, subject to ownership. Never copy
a linear binding for a second use. An allocating default carries its
allocation and failure effects, including through generic code. A pure
guard cannot hide them. At a known type specialize the dictionary call to
the same target as direct construction with no extra allocation or lookup.

## Acceptance

[Suite 39](../../../tests/compiler/defaults/README.md) checks the linked
[programs](../tests/defaults/) and runs accepted scenario programs in the
reference evaluator. Its [listing](../../../tests/compiler/defaults/rows.txt)
marks [scenarios](../tests/defaults.jsonl) without programs as pending.
An accepted checker verdict alone does not establish runtime cost.
For records, use the indicated labeled fields. Check each observation independently
of diagnostic wording. Compare direct and specialized calls after
erasure, including effect traces and allocations. The [older cases](../../../tests/cases.jsonl) are historical.
R165 used shorthand. See [explicit fields](../../../tests/compiler/defaults/cases/ordered.lyr)
and [positional rejection](../../../tests/compiler/defaults/cases/bare_names.lyr).

### Values at module scope

The same expression has the same scope rules in a file and a block.
An all-initializer product such as `(a := u8 1, b := a)` is a value.
Its second component looks up an outer a. A label introduces no local.
To declare a record with defaults, start with a typed field, as in
`(a : u8 := 1, b := a)`. The initializer of b can then see a.
An expected nominal record can guide construction of a value but
cannot change this name lookup. Do not retry a failed value as a type.
