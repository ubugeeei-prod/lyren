# Reflection and generated terms

[Contents](README.md) · [Cases](../tests/reflection.jsonl)

## What can be inspected

Use ordinary values under `env.core.reflect` and `env.core.syntax`. The input
to reflect.fields is a description supplied by the declaration owner,
indexed by the subject and view. The elaborator may synthesize a public
view for a concrete visible declaration. An abstract type parameter needs
explicit description evidence, propagated like any other dictionary.
No new quoting delimiter, attribute, implicit search through dependencies
or case analysis on arbitrary inhabitants of type.

A description contains retained declaration identity, public labels,
constructor order, checked field types under earlier binders, visibility
and the projections or constructors actually granted. Enumerate in source
order after spread resolution, including stable positional indices for
unlabelled fields. A partial view exposes no private field count, hidden
offset or proof body. Distinguish a complete view from a projection. A
generic decoder requiring total construction must have the whole
constructor telescope or an explicitly authorized builder. An encoder
over projections needs read access only. A private view cannot escape via
generated syntax, diagnostics or an exported dictionary. Validate the
resulting public interface after expansion.

For example a derived encoder over public fields x and y emits them in
that order even when layout puts y first. Adding a private cache does not
change that view. Deriving a decoder for the same projection fails if no
operation can initialize the cache. A dependent field length is bound
before checking its payload. Never read the field to infer its own length.

Aliases preserve subject identity. A nominal wrapper owns a fresh view.
A path can transport indexed data under the [transport rules](27-transport.md).
It supplies no authority to reopen syntax, private access or layout.
Target [layout queries](24-layout.md#a-checked-domain-per-type) require a
closed representation and record the layout revision. They cannot select a
polymorphic body on an erased type.
In particular, a program abstract over A cannot decide whether A was
written using an alias. A syntax tool can inspect the submitted tokens.

## Derived functions

`derive` of `env.core.reflect` takes a record type and a list of
capabilities. It gives a record with one function for each of them.

```lyren
let env.core.reflect.(derive)
let env.std.derive.(eq, hash)

let user := (
  id   : u64,
  name : string,
)

let users := derive user (eq, hash)

let same : ref user -> ref user -> bool :=
  | a b -> users.eq a b
```

- The answer has the capabilities of the list and no other one. So
  `users.encode` is an error, as is any field that a record does not have.
- A capability is a declared record. Its first field is the answer for a
  value without fields, or a function that makes it from `()`. The label of
  each other field names a type, and its function takes a field of that type
  and the answer for the fields before it. One that compares takes the field
  of either value first.
- The fields come in source order. Each label is that of the type as the
  record writes it, without its arguments. A capability that lacks one
  is an error at the type of that field.
- `derive` writes source, which gets every check that a written function
  gets. It takes no evidence that `eq` and `hash` agree. A capability that
  claims so carries that law itself.

## Typed quotations

`env.core.syntax` gives three words, each of which takes one argument.
`expr t` is the type of code whose expression has the type `t`. `quote e` is
the code of `e`, and nothing runs. `splice c` stands for the expression that
`c` is the code of.

```lyren
let env.core.syntax.(expr, quote, splice)

let power : u32 -> expr u32 -> expr u32 :=
  | 0 _ -> quote 1
  | n x -> quote (splice x * splice (power (n - 1) x))

let cube : u32 -> u32 :=
  | y -> splice (power 3 (quote y))
```

- `expr t` is a type of its own. Nothing but `quote` makes a value of it and
  nothing but `splice` runs one. So a function `() -> t` is no code, and
  `splice c` has the type `t` wherever it stands, also in another quotation.
- Every name in a quotation means what it means where the source writes it.
  A binding around a splice takes no name of the code that comes there, and
  code finds no name of the place that it goes to.
- `quote` puts its argument one stage later and `splice` one stage earlier
  than the expression around it. A name bound at one stage has no value at an
  earlier one, so in `| n -> splice (pick n)` it is rejected. At a later stage
  code may hold it, under the rules of a function that captures it. Code that
  gives an owner away may stand in one place only.
- `expr (t / e)` is the type of code with the effects `e`. A quotation has
  none of them, and a splice has all of them. Computing the code itself
  admits only [build effects](52-comptime.md#effects-and-private-storage)
  and contributes no runtime effect.

## Observations for tools

A tool can ask the parser and checker about a document at run time. Give
this interface its own version. It returns immutable syntax, diagnostics
and semantic results such as resolved names and types. Keep the format
independent of compiler arenas, addresses, private kernel records and the
order in which the compiler visited the nodes.

The caller supplies a source snapshot and the context it may read. A
query grants no access to other files, declarations or services. It
cannot run user code or perform an expansion on behalf of a transformer.
The [rules for editing](32-toolchain.md#editing-and-conformance) apply.

- Identify a result by the interface version, the query and its revision.
  A revision fixes the document identity, exact source bytes, edition,
  options, target and the revisions of the interfaces and tracked inputs
  on which resolution and checking depend. A change to any of these
  invalidates the old answer for the new request, even at the same offset.
- Keep all source bytes, including comments, line endings and invalid
  bytes. A missing token occupies an empty interval. A diagnostic names
  the revision, code and byte range. Convert positions for an editor
  against those same bytes.
- Report what is incomplete and why. Distinguish recovery, unresolved
  dependencies and an exhausted budget from a completed rejection.
  A tool may show a recovered tree or some inferred types alongside
  errors. Silence on a region that was never checked implies nothing.
- A node reference identifies a result inside its issuing snapshot.
  Refuse unknown, mismatched and stale references. Even a valid reference
  to a checked node confers no authority to splice it, discharge a goal
  or publish an interface. A client-supplied index or verdict cannot
  replace checking. Recheck a proposed edit in its destination context.

For example, a tool reading [this file](../../../tests/cli/node_missing.lyr)
can reproduce the comment and the blank line before `main`. The right side
of `let code : expr u32 :=` is missing. The insertion point is the empty
range `[153, 153)` in that revision. The [CLI transcript](../../../tests/cli/transcript.txt)
records N10 at byte 153, line 9, column 23.

Inserting [`quote 1`](../../../tests/cli/node_quoted.lyr) there gives a
new revision. The parser keeps three declarations, including `main`.
Replacing the quotation with a [record of two numbers](../../../tests/cli/node_forged.lyr)
also keeps three. Only the first edit checks. The record can describe
what a tool displays, but it has type `node`, where the program needs
`expr u32`. The transcript checks this distinction with today's commands.
It does not require an external client library.

## Expansion judgment

1. Parse with [scoped syntax](03-syntax.md). Resolve a transformer and
   its declared input phase without using its expansion. Accept tokens,
   scoped trees, checked terms or explicit descriptions according to the
   signature. A checked input must elaborate in the caller's existing
   scope. An unresolved expected type required by the transformer blocks
   expansion. Reject a dependency cycle through its own generated output.
2. Evaluate at comptime with declared tracked inputs only. Allocate each
   generated binder a fresh identity from invocation identity and local
   ordinal. Resolve introduced free names at definition, splices at use.
   Deliberate reference to a caller binding requires its resolved handle.
   A string creates no binding authority. Never implicitly duplicate
   an effectful splice. Bind a value once for reuse and check its usage.
3. Check output category, scope, stage and visibility, then elaborate the
   resulting tree in the original expected context. Require the same
   evidence, effect, lifetime, positivity and coverage checks as source.
   No trusted typed-node insertion. Generated obligations cannot certify
   the transformer that produced them. Reject residual comptime handles.
4. Spend the [shared expansion limits](03-syntax.md) on the entire tree.
   Cache only checked outputs with transformer identity, expected context,
   input views, consulted target facts, positive and negative dependencies,
   logical charges and origin graph. Rebind fresh identities on reuse.
   Incomplete editor trees support previews only. Compare clean and
   incremental expansions up to fresh renaming with identical user origins.
