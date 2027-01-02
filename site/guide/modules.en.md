# Modules and imports

To trace a call across files, find the module path, the name the module publishes and the spelling the caller imports. Each can change independently. These examples cover full-dialect units and S0 packages.

## Module boundaries and main {#units}

In the full dialect, a file and the modules it imports form a unit. The driver can also take several files together. Here is [scale.lyr](https://github.com/lyren-lang/lyren/blob/main/tests/cli/scale.lyr) without its opening comment.

```lyren
let env.core.num.(u32)

let {pub} double : u32 -> u32 :=
  | n -> n + n

let env.module := env.demo.scale
```

Start at the last line and read upwards. It closes the declarations above it under the path `env.demo.scale`. An explicit closing header lets a file supplied to the driver live elsewhere than its path suggests. When the driver discovers a file by import, a conflicting header disqualifies it.

The final module has no closing header. This is where the checker looks for `main`. In [uses.lyr](https://github.com/lyren-lang/lyren/blob/main/tests/cli/uses.lyr) the import precedes the first declaration.

```lyren
let env.demo.scale.(double)
let env.std.io.(println)

let main :=
  | () -> (
    println "twice";
    double 21
  )
```

The [recorded run](https://github.com/lyren-lang/lyren/blob/main/lyren/build/commands.md#modules-and-files) of `lyr run scale.lyr uses.lyr` logs `twice` and reports `value 42`. The log belongs to the caller. The imported function only adds its input to itself.

## Resolve an env path {#paths}

For a full-dialect entry outside a package, `env.text.lines` looks for `text/lines.lyr` or `text/lines/lines.lyr` beside the entry. Inside a package, `env.package.lines` starts at the importing file's package. In package `kit`, `env.package` alone selects its root module `kit.lyr`.

Use `env.deps.kit.lines` for the workspace package `kit` and its file `lines.lyr`. For `env.std.text.ascii`, the driver looks in the workspace member `std` or falls back to the library shipped with the driver. In the [full-dialect resolver](https://github.com/lyren-lang/lyren/blob/main/lyren/build/commands.md#modules-and-files), a reserved filename such as `match.lyr` gives the path `env.match_`.

## Qualified names and named imports {#selection}

`let env.demo.scale` makes the last component available as a qualifier. Write `scale.double 21`. With `let env.demo.scale.(double)`, write `double 21`. A module import and a named import from that module can coexist. Place both before any declarations.

A public sum makes its constructors available under their own names. To use a constructor in a pattern, qualify it as in `shapes.line n` or import `line` separately. Listing only the type leaves the short constructor name out of the list. The [module rules](https://github.com/lyren-lang/lyren/blob/main/lyren/elaborate/modules.md) also describe `env.builtin`, which lets a full-dialect module name or re-export words of the prelude.

## Renaming and visibility in the full dialect {#aliases}

In `let env.demo.arith.(double := twice, next)`, read the left side as the local name and the right side as the published one. In [LIB.MOD.029 and 030](https://github.com/lyren-lang/lyren/blob/main/lyren/.x/tests/library/modules/renames.lyr), `next (double 3)` gives 7. Calling `twice 3` through that import fails because only `double` was introduced for it.

Only `{pub}` declarations can be imported here. Renaming a private `seed` to `start` still fails at `seed`. An import with `{pub}` in turn offers its listed names to other modules. Repeating a local name or declaring it again creates a conflict at the second occurrence. Two different names can still refer to the same declaration.

## S0 package scopes and dependencies {#s0}

In an [S0 package build with imports](https://github.com/lyren-lang/lyren/blob/main/lyren/build/packages.md#scopes), check both the build plan and the scope after `let`. For a declaration in `check/terms.lyr`, no scope or `{self}` keeps the name in that file. `{super}` reaches the enclosing `check` module and its descendants. `{package}` reaches the whole package. `{pub}` lets direct consumers of the library import a name it offers.

The workspace linker checks access before C0 and can issue E26. A standalone C0 check cannot verify package dependencies. In a [joined S0 unit](https://github.com/lyren-lang/lyren/blob/main/lyren/.x/spec/s0/modules.md), importing a private name gives E19 and importing a name twice gives E15. Keep the full dialect's rename syntax separate from S0's module and name lists.

## Exercise — follow a public import {#facade}

A client depends directly on the `facade` library in [shared](https://github.com/lyren-lang/lyren/blob/main/lyren/build/tests/packages/shared/.config.lyr). Can it call `answer`? Can it import the helper `increment`? Start with [facade.lyr](https://github.com/lyren-lang/lyren/blob/main/lyren/build/tests/packages/shared/facade.lyr).

```lyren
let env.core.num.(u32)

let {pub} env.package.constant.(answer)

let {pub} identity : u32 -> u32 :=
  | n -> n
```

Use `let env.deps.shared.facade.(answer)`. In [constant.lyr](https://github.com/lyren-lang/lyren/blob/main/lyren/build/tests/packages/shared/constant.lyr), `answer` ignores its input and calls `increment 41`, so `answer 0` gives 42. The helper stays private. Importing directly from `env.deps.shared.constant` would require a direct dependency on that library, even though the facade already depends on it.

## Exercise — locate a broken call {#lookup}

Compare the [two failures](https://github.com/lyren-lang/lyren/blob/main/tests/cli/transcript.txt#L181-L200) for `uses.lyr` alone and for `scale.lyr` with [misuse.lyr](https://github.com/lyren-lang/lyren/blob/main/tests/cli/misuse.lyr). Which one can you fix by supplying another file?

Only the first. N31 at line 1, column 5 marks the unresolved module. Supply `scale.lyr` before the entry. A full-dialect import also gives N31 if it finds only an S0 file. In the second case N30 points at `true` on line 5, column 18. The checker already has the signature. Replace the Boolean with a `u32` such as 21.
