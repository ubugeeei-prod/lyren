# Programs of Coda on x86-64

[Suite 69](programs.lyr) lowers modules to
[programs for Linux](../../../../coda/arch/x64/README.md) and starts them. What they
write and how they end has to be what the interpreter says about the same module.

- The [runs of suite 51](../graph/README.md#runs) that end with a result or a trap,
  as they are and after all passes. [wrap.lyr](../machine/wrap.lyr) gives each
  module a `main`.
- The [programs of the lifter](../lift/README.md), from C0 over the passes.
- Modules of [grow.lyr](../graph/README.md#generated-modules), 40 of the kind
  `values` and 40 of the kind `crowded`, which has many values in slots.

[programs.txt](programs.txt) states what the interpreter does not say: the exit
status and the line on stderr. Its lines end a budget exactly or one unit too
early, fill the stack, and use all pages. Those with the module
[owing](../graph/modules/owing.json) run out of units while the code still
[owes](../../../../coda/arch/x64/README.md#units) some, right before a check, an access or
a tail call that would trap or go on. The module [filled](../graph/modules/filled.json)
fills the buffer of the output more than once. The line has `A times 300000` for a
long output of one byte.

```text
NAME | MODULE | REQUEST | END
```

[wrong.txt](wrong.txt) puts a mistake into the lowerer, and the program has to end in
another way. The first OLD in the joined source becomes NEW, so `|` cannot be part
of it.

```text
NAME | OLD => NEW | MODULE | REQUEST | END
```

[wrapped.lyr](../wrapped.lyr) has what this suite shares with
[suite 64](../machine/README.md#programs), which runs programs for aarch64 on a model.
The [encoder](../machine/README.md#instructions) has its table in suite 55.
