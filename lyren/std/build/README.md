# env.std.build

[build.lr](build.lr) defines the values that an ordinary configuration
module computes. Each name is an ordinary type, constructor or function.
[Evaluate a module](../../compiler/build/) to publish its package.

| Name | Type |
| --- | --- |
| `request` | Pinned package name, evaluating host and product target |
| `host_arch`, `target_arch` | `request -> arch` |
| `arch` | `x86_64` or `arm64` |
| `edition` | `s0_6` or `s0_7` |
| `library`, `binary`, `suite` | `(bytes, bytes, targets) -> target` |
| `no_targets`, `more` | The empty list and `(target, targets) -> targets` |
| `package` | `(edition, targets) -> package` |

A target holds its name, its source path relative to the package and its
direct dependencies in the same package. The package lists its targets in
the order of the planner rows. The module's root has type
`request -> package`.

```lr
let project :=
  | (_ : request) -> (
    let core := library ("core", "core.lr", no_targets);
    let app := binary ("app", "main.lr", more (core, no_targets));
    package (s0_7, more (core, more (app, no_targets)))
  )
```
