# Modules of a unit

A unit can join modules, as [S0](../.x/spec/s0/README.md#modules-and-imports)
does. A header `let env.module := env.path` names the module of the
declarations before it and closes it. Another module, above or below it,
says where each name is from:

```lyren
let {pub} env.builtin.(none, option, some)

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
- `let env.path.(local := name)` imports `name` and calls it `local`, so two
  modules may give one name. Types, constructors and prelude words take a new
  name the same way. An element of a list is either of the two forms.
- `let {pub} env.path.(name, ...)` imports the names and gives them to
  other modules too. Each keeps the declaration that it had.
- `env.package` at the start of an import is the package of the importing module, by its
  path: `env.deps.kit` in `env.deps.kit.text`, and `env.std` in each module of the
  library. A module of any other path has none, so that import is the missing feature
  `import`. `let env.package` alone imports the root module `env.deps.kit` as `kit`. The
  last module of a unit has no header, so its first line may say
  `let env.package := env.deps.kit`.
- `env.builtin` stands for the prelude, whose words stay in scope without
  an import. A module may have the name of one, as `env.std.vector` has. Then
  `vector.push` is still the operation of the prelude, unless the module declares a
  `push`, and any other name behind the dot is one of the module. Only the module
  of the library has this, so `env.demo.vector` hides the word.

- `let env.std.sized.(len)` gives the [general `len`](slices.md#general-length), unless
  a closed module of the unit has that path. Nothing else of `env.std.sized` is read
  yet, so an import of more than `len` or of the whole module is the missing feature
  `import`.
- `let env.std.cpu`, `let env.std.cpu.(avx2, has)` and `let env.target` give the names of
  the [features of the processor](features.md) in the same way.
  [library.lyr](library.lyr) has the names of all three modules.

Only `{pub}` declarations can be imported, and a public sum gives its
constructors, each under its own name. The last module has no header, and
`main` is looked up there. A unit without headers is one module.

The parse filter links the unit once, after the parse, and writes the
result into the tree image. A name of a closed module, or one imported from
it, holds the number of the module that declares it, so the group filter,
the checker, the evaluator and the generator compare that number with the
spelling when they look a declaration up and need no other rule. Headers
and imports that link are no longer in the tree, and a unit without either
has the image it had. `option.or_one` is one name with the span of the
selection, which no local is spelled like, and a name that an import renamed
keeps its own span, where findings point. Both have the name that the module
gives as their child, which `denoted_name` in
[arena.lyr](../syntax/arena.lyr) reads for a lookup.
[modules.lyr](modules.lyr) describes the table of what each module gives.

The effects of the [host](host.md), as `io` and `fs.read`, are read by their text, see `host_effect_of` in
[tree.lyr](tree.lyr). So a program may import a module `fs`, or call another
function `read`, and `/ fs.read` still names the effect. An import gives no
effect these names either. Where the imported module `fs` has no `read`,
`/ fs.read` is the missing feature `effects`, at `read`.

These are rejected for `scope`: a name that its module does not give, at
the name; a local name imported twice, or both imported and declared, at the
second; an import after a declaration, one from the module itself, a second
import of one module and a second header of one path, at the path. A name
that modules only pass on to each other is one that none of them gives. A
path that no closed module of the unit has is the missing feature `import`,
since the unit cannot tell whether that module exists, and so are an empty
list, a selection inside a list, as `(option.map)`, and an import with any
scope but `{pub}`. An input without a written type cannot take the name
of a renamed import yet, unsupported `binder`. A unit holds at most 126
closed modules, and a header past them is unsupported too.
LIB.MOD shows each rule, for [imports](../.x/tests/library/modules/imports.lyr),
the [order](../.x/tests/library/modules/order.lyr) of modules, their
[packages](../.x/tests/library/modules/package.lyr),
[patterns](../.x/tests/library/modules/patterns.lyr) and
[renames](../.x/tests/library/modules/renames.lyr). The pass hashes the names
that each closed module gives. Importing 480 of 1,200 names takes 1.47 of the
5 billion units of native fuel, 1.26 of them for the parse and the 1,200
declarations.
