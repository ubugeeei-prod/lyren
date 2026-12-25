# Modules of proofs

A dependent file imports others at its top, as [an S0 file does](../../build/packages.md#modules):

```lyren
let env.std.proof.path
let env.std.proof.path.(symm)

let back :=
  | {a : type 0} {x y : a} (h : x = y) : y = x -> symm h

let around :=
  | {a : type 0} {x y : a} (h : x = y) : x = x -> path.trans h (back h)
```

`lyren check` and `lyren types` find the files of the modules and their imports. An import of
a module gives its name, here `path`, and one with a list gives the names in it. Only a
`{public}` declaration can be imported, and a sum gives its constructors too.

- **One unit.** The [linker](../../build/interfaces/) puts the modules in front of the file and
  closes each with a header, `let env.module := env.std.proof.path`. The checker reads the
  joined unit, so the kernel sees every definition of every module.
- **Scope.** A module sees its own names and those that it imports. The same name can
  mean something else in another one. A name that nothing brings is unknown (E32), and
  one that has a second meaning in its module is a duplicate (E33).
- **Identity.** A name that is imported is the same constant. A definition computes in
  every module, and an [opaque](README.md#opaque-definitions) one in none.
- **Errors.** The checker stops after the first module that has one, since the later ones
  stand on it. The driver shows the error in the file that it belongs to.
- **Grammar.** The text of the file alone selects it. A file that imports a dependent one
  needs a mark of the dialect too, such as a `type 0`.

## Checked once

`lyren check` proves the modules one after the other, each behind those that it stands
on. For each one that the kernel accepts it writes the whole unit into `.work/proofs`,
behind the SHA-256 of `lyren` and of the checker. The next check takes the module as
accepted if a file there has the same bytes, up to the last module, and names the
same two programs. The name of that file is only a hash, so it counts for nothing.

The checker reads an accepted module again, but not the proofs in it. Of a
[theorem](README.md#opaque-definitions) it reads the statement up to the next
declaration. Every other definition can compute in a type, so it elaborates that one
again, and the kernel does not.

| Three modules with 3.7 KB, one theorem about groups in the last | Time of the checker |
| --- | --- |
| All of them, first check | 0.18 s |
| The last one behind two accepted modules | 0.01 s |

- **Trust.** Whoever can write into `.work` can claim a proof, as with every cache of the
  driver. Delete `.work/proofs` to see all proofs again.
- **Errors.** The first module with an error ends the check.
- **No header of your own.** A file that closes a module itself, as in
  `let env.module := NAME`, is refused (E26). So it cannot pass for an accepted one.

[proofs.lyr](../../build/proofs.lyr) has this part of the driver. The checker gets the
number of the accepted bytes in front of the unit, see [executable.lyr](executable.lyr).

[modules.lyr](modules.lyr) keeps the names of one module at a time in the buckets of the
arena. A header moves them into a record of the module, so a lookup never meets the names
of another one. The [cases](../../.x/tests/evidence/units/modules.lyr) pin the scopes.

A program with imports is not specialized yet: `lyren exec` and a build take a proof file
that imports nothing.
