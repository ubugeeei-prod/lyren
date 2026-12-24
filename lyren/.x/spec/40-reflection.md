# Reflection and generated terms

[Contents](README.md) · [Cases](../tests/reflection.jsonl)

## What can be inspected

Use ordinary values under env.core.reflect and env.core.syntax. The input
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
