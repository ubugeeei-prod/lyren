# Modules of a unit

A unit can join modules, as [S0](../.x/spec/s0/modules.md)
does. A header `let env.module := env.path` names the module of the
declarations before it and closes it. Another module, above or below it,
says where each name is from:

```lyren
let {pub} env.builtin.(none, option, some)
let env.core.num.(u32)

let {pub} or_one : option u32 -> u32 :=
  | (value : option u32) -> match value with
    | none   -> 1
    | some x -> x

let env.module := env.demo.option

let env.demo.option

let env.demo.option.(some)

let main :=
  | () -> option.or_one (some 3)
```

- `let env.path.(name, ...)` imports the listed names, which the module
  then writes alone.
- `let env.path` imports the module by the last name of its path, so
  `option.or_one` is the declaration `or_one` in it. Only a name with a dot
  after it means the module, so a type or a value may have the same name,
  as `option` does here, but no declaration of the importing module. Before
  a dot the module wins over a local of its name, as in S0, and after it a
  local of the name `or_one` hides nothing. A pattern selects a constructor
  the same way, as in `| shapes.line n -> n`.
- A qualified name never adds a [parameter](declarations.md). A missing
  module gives a scope error at the path and a missing member at the member,
  even for a [single letter](../.x/tests/inference/names/signatures.lyr).
- A full path such as `env.core.num.u32` selects the word of its module
  where `env` is free. A module binding hides it throughout that module.
  A clause input hides it in later inputs and the body, a named domain
  in the result and a local binding in the rest of its sequence.
  [Field labels](../.x/tests/library/modules/core_imports.lyr) bind nothing.
  Other unlinked `env` paths in types remain unsupported.
- `let env.path.(local := name)` imports `name` and calls it `local`, so two
  modules may give one name. Types, constructors and prelude words take a new
  name the same way. An element of a list is either of the two forms, or
  [an operator](notation.md#operators-of-another-module), as in `let env.path.((_ ⊗ _))`.
- `let env.path.(first.(name, ...), second)` holds a list for each of several modules, by
  [chapter 17](../.x/spec/17-library.md#lists-of-imports). [nested.lyr](nested.lyr) writes
  an import of its own for each element into the tree before anything else reads it, so
  every filter sees the flat form. Each keeps the place of its element for the errors.
  A new name for a whole module or for a list is the missing feature `import`.
- `let {pub} env.path.(name, ...)` imports the names and gives them to
  other modules too. Each keeps the declaration that it had. A narrower
  [scope](#scopes) gives them to fewer modules.
- `env.package` at the start of an import is the package of the importing module, by its
  path: `env.deps.kit` in `env.deps.kit.text`, and `env.std` in each module of the
  library. A module of any other path has none, so that import is the missing feature
  `import`. `let env.package` alone imports the root module `env.deps.kit` as `kit`. The
  last module of a unit has no header, so its first line may say
  `let env.package := env.deps.kit`, or `env.deps.kit.text.run` to name the module itself.
- `env.builtin` stands for the prelude, whose words stay in scope without
  an import. A module may have the name of one, as `env.std.vec` has. Then
  `vec.push` is still the operation of the prelude, unless the module declares a
  `push`, and any other name behind the dot is one of the module. Only the module
  of the library has this, so `env.demo.vec` hides the word.

- `let env.std.sized.(len)` gives the [general `len`](slices.md#general-length), unless
  a closed module of the unit has that path. `sized` gives the name of its protocol, for
  which no unit [binds a dictionary](dictionaries.md) yet. Nothing else
  of `env.std.sized` is read, so an import of another name or of the whole module is the
  missing feature `import`.
- `env.std.vec` reexports the [storage operations](vecs.md#fixed-storage-and-tail-guards)
  from `env.core.vec` and the growing operations from `env.alloc.vec`.
  Named imports can rename an operation. The selections `vec.push`, `vec.pop`
  and `vec.view` keep their prelude meaning through the reexport.
- `let env.std.cpu`, `let env.std.cpu.(avx2, has)` and `let env.target` give the names of
  the [features of the processor](features.md) in the same way.
  [library.lyr](library.lyr) has the names of these modules.

The last module has no header, and `main` is looked up there. A unit without headers
is one module.

### Types without their constructors

With [`: type` or `: type 0`](../.x/spec/18-interfaces.md#types-without-their-constructors),
a module gives the type alone. The linker keeps the alternatives of a sum out of the
exports. A record or a `new` type uses the same name as its constructor, so the checker
compares the module of the original type with that of the enclosing declaration.
The checker keeps the enclosing declaration above the low byte of a deferred
coverage check. [Settling](settle.lyr) restores it so that only the defining
module can use a private field or payload to prove that a type has no values.
The [group filter](recursion.lyr) resolves names in every record field. For
a record with either signature, the field types can be private. A public
function that returns such a field still has to expose a type its callers
can name. See the [record](../../tests/cli/kept_fields.lyr) and the
[rejected result type](../../tests/cli/leaked_field.lyr).

Only the defining module can construct or open the value, including by a numeral,
a record literal or a field selection. Without the signature the constructors have
the scope of the type. See [the cases](../.x/tests/library/modules/sealed.lyr).

### Scopes

The scope of a binding says which modules may import the name, by [chapter
18](../.x/spec/18-interfaces.md#binding-visibility). In `env.deps.kit.text.lines`:

| Scope | Modules that may import the name |
| --- | --- |
| none, `{self}` | none |
| `{super}` | `env.deps.kit.text` and all below it |
| `{super.super}`, `{package}` | `env.deps.kit` and all below it |
| `{env.package.text}` | `env.deps.kit.text` and all below it |
| `{pub}` | all |

- An import that a scope does not reach is rejected for `scope` at the name, and so is one
  that passes a name on further than the scope of that name goes.
- A scope that steps out of the package, or names a module that does not lie around its
  own, is rejected for `scope` at the scope.
- Who sees a binding has to see each name in its interface, see [binding
  scopes](README.md#binding-scopes).
- A path that names no package, as `env.steps`, belongs to one package without a name,
  whose root is `env`. So `{package}` and `{super}` in `env.steps` reach the other files
  beside the program and no module of `env.deps` or `env.std`. The last module lies
  directly below `env` unless its first line says more. `lyr` writes that line where a
  file of the unit has such a scope.

[audience.lyr](audience.lyr) has these rules. Headers leave the tree, so a scope keeps
how many steps its module lies below `env`. Two scopes that one module can name lie both
around it, so the one with fewer steps is the wider one, which is all that the later
filters ask.

### Declared words

A module whose path starts with `env.core` declares a word of the prelude, by [chapter
17](../.x/spec/17-library.md#declared-words):

```lyren full
let {pub} just : a -> option a := env.builtin.some

let env.module := env.core.option

let env.core.(num.(u32), option.(just, option))

let read : option u32 -> u32 :=
  | (just x) -> x
  | _        -> 0
```

- The whole body is the path `env.builtin.some`. The name stands for the word itself in
  its own module and in each one that imports it, as if an import had renamed the word.
  So patterns, their coverage, layouts and codes stay as they are, and the declaration is
  gone when the program runs. [primitives.lyr](primitives.lyr) does this in the parse
  filter.
- The written type has to be the whole type of the word, with a letter for each type that
  is open. `u32 -> option u32` is rejected for `type`, although it is true of `some`. A
  type or an effect writes its sort, as `type 0 -> type 0` for `option` and `effect` for
  `diverge`. [sorts.lyr](sorts.lyr) compares both. A declaration of an alias of another
  type may write its sort too, as `let word : type := u32`. The bare word leaves the
  level open. `type 0` states it, and [universes.lyr](universes.lyr) compares that. A type
  that binds a type is in `type 1`, and so is each type with such a part, as a record with
  a field of `({a : type 0} -> a -> a) -> u32`. All other types here are in `type 0`. A
  type behind the type of a value, as in `let count : u32 := u32`, is rejected for `type`.
- A word has no written type if none can tell all that it does. That goes for `alloc`,
  `state` and `int`, which mean two things, for the handler `attempt`, for namespaces as
  `checked`, and for words without a code. A type there is unsupported `type`.
- An import from `env.core` needs no module in the unit. [core_words.lyr](core_words.lyr)
  has a row for each module that chapter 17 lists, with its words, so `lyr` opens no file
  for the import. The [files](../std/core/) declare the same words with their types, and a
  [test](../../tests/compiler/modules/words.lyr) holds the chapter, the files, the rows
  and the prelude against each other. A closed module of the unit with the same path wins.
- `env.core.abi` has no row. Its [source](../std/core/abi.lyr) goes into the unit as a
  module of `env.std` does, and the link marks the signature of `status` there, so that
  the [failure policy](bindings.md#status-results-and-owners) can tell the type from one
  that only looks alike. `owned` is a word that no spelling has, as `print`.
- A path of `env.core` that has no row is rejected for `scope`, and so is each import from
  `env.s0`, whose words S0 alone has.
- The path as a value in any other module is rejected for `scope`, and so is a word that
  the prelude does not have.

- Request `I` of the group filter lists the words that a module uses and does not import.
  [needed.lyr](needed.lyr) reads them on the walk that looks for recursive groups, so a
  local or a declaration of that name goes before the word, as in every check, and so does
  an imported module in front of a dot, as in `vec.push`. `lyr fix` [writes the
  imports](../build/commands.md#missing-imports). A module that declares a word itself is one
  of `env.core` and has no line.
- Request `N` writes those lines followed by the verdict of `W`.
- Request `J` writes one `N42` diagnostic per missing core module at its first
  use. Each module's findings follow source order. A tie keeps the first
  path in the core table. The [editor](../lsp/README.md#imports) uses these
  rows for local documents. Request `D` appends the verdict of `W` for the
  [driver](../cli/unimported.lyr). Both report the findings after type checking.
- Request `P` counts the words of proofs too, such as `elim` and `path`, which only the
  dependent checker reads so far. This dialect takes an import of one and refuses a use
  for `scope`.
- The parse filter writes `lazy`, `expr`, `quote`, `splice` and `derive` out, so no tree
  has them later. `spend_word` marks the name of each, and `index_spent` collects the marks
  by module in one walk over the node records. `note_spent` reads just that module's
  list. The scan for the import position also resumes at the preceding boundary
  unless the next declaration points back into earlier source.

[core_words.lyr](../.x/tests/library/modules/core_words.lyr) and
[core_imports.lyr](../.x/tests/library/modules/core_imports.lyr) have a case for each
rule.

### Linking

The parse filter links the unit once, after the parse, and writes the
result into the tree image. A name of a closed module, or one imported from
it, holds the number of the module that declares it, so the group filter,
the checker, the evaluator and the generator compare that number with the
spelling when they look a declaration up and need no other rule. Headers
and imports that link are no longer in the tree, and a unit without either
has the image it had. Their nodes stay in the arena, where the names of a path lose their
codes, since the `mem` in `let env.core.mem.(ref)` is not the word. `option.or_one` is one name with the span of the
selection, which no local is spelled like, and a name that an import renamed
keeps its own span, where findings point. Both have the name that the module
gives as their child, which `denoted_name` in
[arena.lyr](../syntax/arena.lyr) reads for a lookup.
[modules.lyr](modules.lyr) describes the table of what each module gives.

An import from `env.builtin` may give each word of the prelude another name, as
`let env.builtin.(word := u32)`. Every filter then reads the word that the name stands
for. Most words have a code, which `denoted_word` in [arena.lyr](../syntax/arena.lyr)
gives. Some have none, since a pattern may bind their names: `div`, `mod`, `quot`, `rem`,
`fma`, `sqrt`, `fast`, `drop`, `linear`, `refine`, `lazy`, `stack`, `succ`, `refl`, the
orders of memory and the integer types of any width. `spelling_name` gives the name
whose spelling tells such a word. After `let env.builtin.(drop := log)` no use of `drop`
drops a value.

The effects of the [host](host.md), as `io` and `fs.read`, are read by their text, see `host_effect_of` in
[tree.lyr](tree.lyr). So a program may import a module `fs`, or call another
function `read`, and `/ fs.read` still names the effect. An import gives no
effect these names either, and an imported module `fs` need not have a `read`: `env.std.fs`
has none.

These are rejected for `scope`: a name that its module does not give, at
the name; a local name imported twice, or both imported and declared, at the
second; an import after a declaration, one from the module itself, a second
import of one module and a second header of one path, at the path. A name
that modules only pass on to each other is one that none of them gives. A
path that no closed module of the unit has is the missing feature `import`,
since the unit cannot tell whether that module exists, and so are an empty
list, a selection inside a list, as `(option.map)`, and an import of a whole module
with a scope. A bare input may shadow a renamed prelude word without a code,
as in [the square root cases](../.x/tests/types/arithmetic/roots.lyr). Other
renamed imports still need a type on the input that hides them.

A unit holds at most 160 closed modules and one open module. The first 126 retain
module numbers 128 through 253. The next 34 use 92 through 125 on name nodes. The linker
keeps the rows in source order. Detail 127 still marks a text binder.
The parse filter stops at the first header beyond that bound with `L9`
([N43](../build/commands.md)). The last two
module numbers stand for built-in and unresolved names. Leaving the tail
unlinked would make the checker report a missing import even for a built-in.
LIB.MOD shows each rule, for [imports](../.x/tests/library/modules/imports.lyr),
the [order](../.x/tests/library/modules/order.lyr) of modules, their
[packages](../.x/tests/library/modules/package.lyr) and
[scopes](../.x/tests/library/modules/scopes.lyr),
[patterns](../.x/tests/library/modules/patterns.lyr),
[declared words](../.x/tests/library/modules/core_words.lyr) and
[renames](../.x/tests/library/modules/renames.lyr). The pass hashes the names
that each closed module gives. Importing 480 of 1,200 names takes 1.47 of the
5 billion units of native fuel, 1.26 of them for the parse and the 1,200
declarations.
