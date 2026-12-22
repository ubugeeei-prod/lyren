# C0 visibility syntax

A top-level binding accepts one optional static scope after `let`.
Put documentation above the binding. The former `#pub` directive is invalid.

```text
binding_head = "let" [ "{" scope "}" ] name
scope        = "self" | "public" | "package" | "super" {".super"}
             | "env." name {"." name}
```

Use ordinary C0 names for the package and each component after `env.`.
Dots join adjacent components. The words `public`, `self`, `package`, `super` and
`env` remain usable as identifiers. Parentheses in comments or quoted
bytes have no effect on the nesting check.

C0 emits the ordinary declaration tokens with their original byte
offsets. The workspace interfaces pass owns scope resolution, including
whether a parent exists, and access checks. Standalone compilation
does not enforce visibility.

## Native replay

The [native replay](../native/README.md) runs the visibility cases after
building the compiler tools.

The two programs write `#A` and `B`. The replay checks each with the
checker and compares staged and direct executables before running it.
The 32 invalid inputs require exit 1 and exact diagnostics on all three
paths. The cases spell out line endings to retain CR bytes across
checkouts and to test byte offsets after a scoped binding.
