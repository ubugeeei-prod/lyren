# Proofs

Proofs that a program can pass on as values.

## Proofs about paths

[path.lyr](path.lyr) holds the first proofs for the
[dependent checker](../../compiler/dependent/paths.md). The package build
skips it. Each one is an ordinary function over `elim`, so the kernel has
no rule for it.

| Name | Input | Result |
| --- | --- | --- |
| `transport h x` | `h : a = b` between types, `x : a` | `b` |
| `symm h` | `h : x = y` | `y = x` |
| `trans h k` | `h : x = y`, `k : y = z` | `x = z` |
| `cong f h` | `h : x = y` | `f x = f y` |
| `start x` | a term `x` | `x = x`, the start of a chain |
| `to z k` | `k : y = z`, then `h : x = y` | `x = z`, one more stage |

`transport (cong f h) w` takes a value `w` of `f x` to `f y`, so a proof
about two numbers changes the type of a value that they index. The
[example](../../../tests/dependent/path/carry.lyr) reads a reply to one
version of a protocol as a reply to another. The fragment has no imports,
so put the library before the program:

```sh
cat lyren/std/proof/path.lyr tests/dependent/path/carry.lyr > unit.lyr
lyren check --dependent unit.lyr
```

Along `refl` each function reduces to its input. A path is used once and
stays at run time unless it reduces, so an `@ 0` path cannot be an input
of `transport` (E49). A bare `refl` gives no path type to an argument.
Name it first, as in `let same : bool = bool := refl`.
