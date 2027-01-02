# Modules of Lyren in the tools that lower them

Five filters turn a module of the full dialect into S0: `lsp_parse`, `next_groups`,
`lsp_check`, `lsp_settle` and [`next_module`](../../modules/README.md). C0 compiles them
at the start of a boot, when nothing can lower a module yet. So a module that one of them
contains has its S0 here, under its path with `+` for each `/`. So do the modules of
[C0 itself](../c0/core/), which compiles this S0 to
[its own image](../c0/core/README.md#change-the-compiler).

[join.sh](../../../.x/join.sh) takes the S0 from here for every unit, so the first
filters and the last ones get the same text.

## Edit such a module

The [boot](../../../.x/boot.sh) compares each module with its sum in `sources.sha256`. It
stops before it builds anything if one has changed, and the install of the boot before
stays. Let that install write the S0, then boot and compare:

```bash
"$(cat .work/boot-path)" exec --native .x/ci/pins.lyr -- write
./x boot
./x pins
```

The step [`pins`](../../../.x/ci/pins.lyr) lowers each module again with the tools of the
new boot. They contain the S0, so they have to give it back byte for byte. CI runs the
step too. If it fails after a change to the filters, write and boot once more. Never edit
the S0 by hand. After a change to C0 its image needs
[a rebuild](../c0/core/README.md#change-the-compiler) as well.

## Add a module

1. Port the file to a package with `dialect := full`. It has to keep to what
   [`next_module` writes](../../modules/README.md#what-it-writes) and can import
   `env.core` and other modules that stand here, as
   [characters.lyr](../../syntax/scalars/characters.lyr) does with
   `env.deps.syntax.scalars`. In S0 such a name stands in front of each word of the
   other module. Where both share one scope, `join.sh` takes the import and that name
   away.
2. Put its path into the lists in front of its first caller. These units have one scope
   for all names, so a private name must not occur in any of them.
3. Name it behind `write` in the command above, as in
   `-- write lyren/syntax/scalars/scalars.lyr`.

If the filters stop using a module, remove its file here and run `write` again. Then it
is lowered during the boot like any other one. The directory goes with the
[last S0](../../.x/spec/32-toolchain.md#retiring-s0).
