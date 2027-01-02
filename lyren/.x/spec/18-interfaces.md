# Modules, layout and access

[17 · Modules and library contracts](17-library.md) · [Contents](README.md) · [19 · Library profile 1](19-services.md)

## Binding visibility

Every module binding has one implicit, compile-time scope argument.
Omission fixes it to `self`. No type inference, dictionary search, caller,
build profile or use site can widen it. A scope belongs to the binding.
It adds no parameter to the bound function, its type, closure or ABI.

```lyren
let normalize :=
  | input -> trim input

let {super} scan :=
  | input -> tokenize (normalize input)

let {pub} parse :=
  | input -> build_tree (scan input)
```

| Binding head | Where the name is accessible |
| --- | --- |
| `let`, `let {self}` | Defining module only |
| `let {super}` | Parent and its subtree |
| `let {super.super}` | Grandparent and its subtree. Each further `.super` ascends once. |
| `let {env.package.compiler}` | Named ancestor and its subtree |
| `let {package}`, `let {env.package}` | Current package instance |
| `let {pub}` | Public interface, subject to dependency and path access |

Resolve paths against the defining module before checking bodies.
An absolute path must name the current module or an ancestor of it.
A path denotes its entire subtree, whereas `self` is exact. Reject
crossing the package root, siblings, foreign packages and unknown paths.
Only the forms above are legal, with arbitrary ancestor components.
The current pre-alpha spelling is `let {pub}`. Migrate the old
`let {public}` by changing only the scope argument. Reject that old
scope in new source. Keep ordinary names, comments and strings intact.
Scope words are contextual. A local named `pub` cannot change the
meaning of `{pub}`. Reject computed scopes, repeated arguments,
scopes on local bindings and the former `#pub` directive.

Apply the same rule to values, functions, types, proofs and modules.
For a grouped selection such as `let {pub} env.package.parser.(parse, stringify)`,
distribute the scope to each introduced name. Check every selected name
for access and duplicate bindings. Re-exporting a binding requires its
original scope to contain the entire requested audience. An ordinary
public function may call private helpers in its body. Its signature must
be valid throughout its audience. Visibility grants no extra authority
to unfold a definition, construct a sealed value or export an ABI symbol.

Record resolved scopes and origins in interface dependencies. Recheck
affected imports on scope changes. Selecting a name runs no initializer.
Public visibility alone never roots code in a final executable. Trace
reachable uses from entry points and explicit output obligations,
including requested library exports.

The [C0 workspace](../../build/packages.md#scopes) enforces the scopes of
functions, values, sums and `new` types and of the names that a module passes
on. The constructors of a sum have its scope there. A build without imports
keeps its [older rules](../../build/packages.md#builds-without-imports) for now.
The general binding rules above describe the language target. See the [semantic cases](../tests/interfaces.jsonl)
and [executable fixtures](../../../tests/compiler/visibility/README.md).

### Types without their constructors

The signature `: type` in front of a nominal type publishes its name alone. Its
constructors belong to the defining module, whatever scope the name has:

```lyren
let env.core.(num.(u32), universe.(type))

let {pub} token : type := new u32

let {pub} issue : u32 -> token :=
  | n -> token (n + 1)

let {pub} shown : token -> u32 :=
  | (token n) -> n
```

Another module can hold a `token`, pass it on and give it back. `token 4` and the
pattern `(token n)` are scope errors there, at the word, and so is the import of a
constructor of a sum that is written this way. A level may be given, as in `: type 0`.
Only `: type` and `: type u` hide constructors. A family signature such as
`: type 0 -> type 0` leaves the constructors in the scope of the family.
What the type is made of stays out of the interface, so a change of it is no change for
clients, except for what it does to copying, `send`, `sync` and the
[layout](24-layout.md), which the interface names. A binding without the signature
publishes the constructors with the name. No other word or scope is needed for it.

## GPU loop opt-in

A full-dialect program opts in with an ordinary binding, for example
`let {pub} total_gpu := gpu.offload total` after `let env.std.gpu`. It may
give the result the type `gpu.kernel (u32 -> u32 -> u32)`. The names,
visibility, type applications and [effects](19-services.md) follow
the ordinary rules. The binding grants no additional visibility to
`total` or to its callees. An ordinary call of `total` stays on the CPU.

The [GPU library request](../../coda/README.md#gpu-library-mode) recognizes
the resolved [library operation](../../std/gpu.md) on a named function.
It selects the public descriptor as the export. A [loop request](../../../coda/spirv/teams.md#recognizing-a-loop)
must establish a supported schedule or report refusal. Neither operation
launches a device. A call such as `gpu.dispatch total_gpu n seed` requests
execution, with the effects of `gpu.execute`. Failure does not retry the
source function on the CPU.

## Derivatives opt-in

A full-dialect program asks for derivatives with a declaration whose whole value is
`grad.reverse` applied to clauses, for example
`let {pub} cube_grad : f64 -> (f64, f64) := grad.reverse (| x -> (cube x, 0))` after
`let env.std.grad`. The names, visibility, types and [effects](19-services.md) follow the
ordinary rules, as if the clauses stood there alone. One effect comes on top: a
`mut` input takes a shadow or the tape, and the derivative writes there, so the type of a
function with such an input has to name `state`. The name that counts is the resolved
one, so a renamed import asks as well and a value of the program called `grad` does not.

The [library operation](../../std/grad.md) says what the clauses may hold and which
derivatives the function gives. An implementation that does not write them must refuse a
program that reaches the function. It may not run the clauses as they are. The same holds
for each other use of `grad.reverse`, such as one on the name of a function.

A declaration whose whole value is `grad.rule` applied to the name of a function and to
clauses says what the derivative of that function is. For example
`let exp_slope : f64 -> f64 -> f64 -> f64 := grad.rule math.exp (| _ y d -> d * y)` is
the rule for `math.exp`. It is a function like any other, as if the clauses stood there
alone, and each implementation may run it. The name resolves as in an expression. It
must be a declared function that is no rule itself, has no type parameters and no `mut`
input, and cannot fail. A rule holds in the whole program, wherever it stands and
whether or not it is public, so a program with two rules for one function is an error.
An implementation that derives a function must use its rule in place of its body. The
name of a function never makes it a rule, and each other use of `grad.rule` is refused
like one of `grad.reverse`.

## Loading and coherence

The pinned package target lists source roots and a single root module.
A root source maps to `env.package`. Map other declared relative paths
`a/b.lyr` to `env.package.a.b`. Directories form namespaces.

Use the same basename for a module file and its child directory. For
example, with source root `src/` and a separately declared package root,
the following declared files coexist.

| Source | Module |
| --- | --- |
| `src/json.lyr` | `env.package.json` |
| `src/json/parser.lyr` | `env.package.json.parser` |
| `src/json/parser/token.lyr` | `env.package.json.parser.token` |

A package `kit` that depends on this one as `text` reaches its modules as
`env.deps.text.json.parser`, and those of the standard library as
`env.std.num.u32`. A file with the name of its directory is the module of that
directory, so `json/json.lyr` is `env.package.json`. Reject a second file for
the same path.

A module can have variants, for example one for each system. `json.linux.lyr` and
`json.darwin.lyr` are both `env.package.json`. The target lists the variant that
it wants, and never the host. All variants of a module export the same names with
the same types. A file name has one variant part at most.

A package can also declare a directory of variants. Each directory right below
it is one variant and holds the same modules. If `arch` is such a directory,
`arch/x64/frame.lyr` and `arch/arm64/frame.lyr` are both `env.package.arch.frame`,
and a file right below `arch` belongs to no variant. No name of a file or
directory makes a variant without the declaration. A target takes all files of
such a directory from one variant, so an import inside of a variant leads to the
same variant. Reject a target with files from two of them.

Adding the first child leaves the parent's file, path and declaration
identities unchanged. The parent file owns its declarations and can
selectively re-export public child bindings. For example, in `json.lyr`,
`let {pub} env.package.json.parser.parse` exposes `json.parse` without
also exposing the `json.parser` path. Adding a file alone grants no access
and creates no public binding. A directory without a corresponding file
contributes only a namespace. Never probe for a file that the target does not
declare.
The basename `mod` has no special role. A declared `json/mod.lyr` denotes
`env.package.json.mod`, never an alternate source for `env.package.json`.

Use [identifier normalization](03-syntax.md) per component. Reject duplicate normalized names, collisions of fields
with child modules, path escapes, symlink aliases and names differing
only in portable case folding. Never search an undeclared sibling on disk.
Relative parent lookup stops at the package. Never derive package
identity from checkout location.

Reject package dependency cycles, macro import cycles and eager
initialization cycles. Within one package collect a module SCC's explicit
crossing signatures before checking bodies. Require a signature on each
cyclic edge. Check recursive groups together. Reject eager back edges even
through default arguments. Initialize permitted dependencies once before
clients, using normalized path order for independent ready modules.
No hidden effectful top-level initialization.

Several modules can also share one source text. There the header
`let env.module := env.path` names the module of the declarations before
it and closes it, and any other module of the text imports from it by that
path. No path may have two headers. Every file of a program is closed in this
way. The root file stands last and needs no header unless another file imports
from it. The own file of a test suite stays open, because the code that runs its
cases is added to it.

The public bindings form the module’s exported product. No special
field name is required. Bind local names with := in grouped imports.
An alias and a re-export preserve the defining package instance, module
path and declaration identity. The instance includes logical origin,
locked version, role, target and [supplied bindings](44-packages.md#host-supplied-dependencies). Distinct simultaneous versions never unify automatically.
Track content separately. Private definitions may reduce only inside
their transparency boundary. Export a sealed operation by signature
and checked laws. Never unfold its private implementation for client
conversion, even when inlined for execution. Reject escaping private names
without a public abstract identity. Privileged construction is an
explicitly selected operation of the defining module, never a magic name.

A dictionary key contains the protocol origin, nominal head and checked
parameters. Resolve an explicit argument first, then a unique lexical
candidate, then the canonical defining-origin dictionary. A tie within
the selected tier fails. No priority from file order or import order.
Only the nominal owner may register a canonical implementation, which is
the module that declares the type. The first type argument of the protocol
has the head of the key. For structural or built-in heads the protocol
owner controls it. Require
disjoint heads at registration, rejecting unresolved potential overlap.
Diamond imports deduplicate identical evidence. An alternative for a
foreign type is an explicit ordinary value. Record chosen and absent
candidates in query dependencies. Default construction follows the
[stronger origin restriction](07-defaults.md).

### One operation, one name

An operation that several types have is one general function. A protocol names what a
type has to bring, and the general function takes that dictionary as an implicit input:

```lyren
let env.core.mem.(ref)

let {pub} sized :=
  | t -> (len : ref t -> index,)

let {pub} len : {d : sized t} -> ref t -> index :=
  | xs -> d.len xs
```

A program imports the general name, and the type of the data chooses the
implementation. The data comes last, so a nested call can be a pipeline:

```lyren
let env.core.(
  array.(slice),
  mem.(ref),
  num.(u8),
)
let env.std.sized.(len)

let payload : ref (slice u8) -> index :=
  | xs when 2 ≤ len xs -> xs[2..len xs] |> len
  | _                  -> 0
```

1. The implementation for a type stands in the module of that type under the name of the
   operation, as `slice.len`, `str.len` and `u32.trailing_zeros`. A module does not get
   a name of its own for one width or type, as `bits64` would be.
2. The path to an implementation stays an ordinary function. It says the type where the
   general name leaves it open, and it needs no dictionary.
3. The general function finds a dictionary by the tiers above. A type of a program
   takes part once its owner gives it one, and no list of types stands in the library.
4. A numeral has no type of its own, so it chooses nothing. `trailing_zeros 40` is
   ambiguous, while `trailing_zeros (u32 40)` and `u32.trailing_zeros 40` are 3.
5. The choice is made before code is generated and costs nothing at run time. What the
   checker knows of an implementation it knows of the general call as well: at a slice
   the guard `i < len xs` proves `xs[i]`.
6. An operation that only one type has gets no general name.

`len` answers in constant time. A function that counts one item after another is called
`size`, as that of a linked list.

### Implicit bindings

In the full dialect, the same typed braces that request an implicit
argument introduce evidence at a definition. No new keyword is needed.

```lyren
let env.core.num.(u32)

let {pub} ticket := new u32

let {pub} score :=
  | t -> (run : t -> u32,)

let {pub} read : {d : score t} -> t -> u32 :=
  | x -> d.run x

let {pub} {points : score ticket} := (run := (| (ticket n) -> n),)

let bonus : score ticket := (run := (| _ -> u32 9),)

let a := read (ticket 2)

let b := read {d := bonus} (ticket 2)
```

Here a is 2 and b is 9. The colon at the top level inside braces
distinguishes a typed binder from a scope path. Require one name, a
complete protocol application and one initializer. An optional scope
comes first at module level. Never treat an untyped scope as a binder.
Keep the name available as an ordinary value. Plain typed definitions
remain explicit even if only one such value exists.

A protocol is a named family of obligations such as sized. Preserve its
defining identity through aliases. Check the record against that family
before reducing it to fields. A structurally similar record does not
register for a second family. A module-level implicit binding registers
the canonical entry for the key above, subject to ownership and access.
A hidden entry does not authorize outside use. Require public evidence
to have a public signature. Re-export preserves the key and origin.
Resolve through the visible defining interface without searching imports.
Importing a value by name creates no second candidate.

Inside a block the binder supplies lexical evidence from the end of
its initializer to the end of the block. A function's implicit parameters
participate in the same lexical tier. Two applicable lexical bindings
require explicit selection, even across nested scopes and even where
both name one value, since no rule compares values here. Lexical
evidence never registers a global instance. A named alternate such as
a product monoid can always be passed explicitly. Keep sum and product
explicit when neither is canonical. No priority from their names.

Resolve prerequisites recursively on strictly smaller normalized keys
or checked well-founded measures. Reject cycles, unresolved overlap and
unjustified recursive search. Block on unknown input heads. Check law
fields against these exact methods. Implicit search may not construct an
owner, run initialization effects or duplicate an affine capture. Require
reusable evidence with a pure, total initializer. Runtime configuration
and consuming policies travel as explicit arguments. Resolve statically
known methods to direct calls. Erase unused fields and proofs only under
[the relevance rules](10-elaboration.md#inferred-erasure-and-explicit-zero).
Include selected origins and negative lookups in incremental dependencies.
See [selection cases](../tests/inference/evidence/selection.lyr) and
[derived operations](46-library-laws.md).

## Interface contracts

The [mathematical foundations](48-mathematical-foundations.md#tracking-and-checking-trust)
record the target for exporting logical hypotheses and transitive admitted-axiom
dependencies, including those of opaque definitions.

Use typed products in the defining module's interface metadata. These
records describe exported declarations by resolved identity. They cannot
amend an imported declaration. The following values illustrate the fields
of one entry. Names on the right denote checked library values.

```lyren
let stream_contract := (
  subject := stream,
  moves   := ["buffer"],
)

let header_contract := (
  subject   := header,
  layout    := c_layout,
  fields    := (tag := 0, count := 4),
  alignment := 4,
  size      := 8,
)
```

Supply these values through the package target's contracts input. Resolve
the subject and NFC field paths relative to the defining module during
interface checking, before checking clients. Only declaration references
and constant metadata are allowed. No runtime construction or reflection.
Reject stale paths, duplicate entries, unavailable fields and concealed
layout changes. A moves list grants exactly the [validated projections](26-destruction.md).
Omission grants none for custom destruction. Emit the checked contract in
the module signature. Configuration evaluation may select the metadata
source but cannot depend on compiling the consumer first.

For a [mutable input](09-types.md#state-at-return) include the checked
`post` input position, exit kinds, resolved predicates and evidence
dependencies in the interface fingerprint. Renaming a binder preserves
the contract. Inlining, re-export and separate compilation must use the
same promises. An unchecked entry provides no facts to clients.

Recursive sums and records use
[unique handles where needed](25-placement.md#finite-representation-and-costs).
A placement provider selects storage, never an incompatible field representation.
For a distinct internal representation choose a nominal wrapper with
an explicit checked conversion. Pool indices carry pool identity,
generation and bounds, with no reuse of a live generation. Inline layouts
require an acyclic sized expansion. Reject remaining infinite layout
cycles. Rc and arc are explicit ownership changes. Never infer either
from the allocator or copy a tree to meet a representation request.

## Raw access model

Use a tree of loans over allocation identities and projected ranges.
Each reborrow derives a child with at most its parent's rights. Shared
children freeze overlapping writes outside declared interior mutable
cells. An active exclusive child suspends all conflicting ancestor and
sibling accesses until release. Reservations follow the [loan rules](26-destruction.md).
Check every dereference against its live origin and all overlapping
loans. A raw copy shares its origin and grants no new exclusivity.
Ending a child restores only still-valid parent rights. Explicitly
ending a loan invalidates its descendants. A raw access through a
suspended parent is invalid while the conflict persists. No operation
revives a dead origin. Interior mutation still requires synchronization
or a valid single-thread contract. Concurrent conflicting ordinary
access without happens-before is invalid. Optimizers may assume
disjointness only over the proven ranges and active lifetimes. Export
no blanket no-alias fact for an entire function from a temporary loan.
See [address authority](23-provenance.md) for unchecked access obligations.
