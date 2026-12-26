# Build from source

Build the local toolchain from the repository’s seeds. Then run the same packet example in the evaluator and as a native executable.

## Choose the host {#section-1}

Use a trusted checkout or an isolated environment. Build tasks run without a sandbox. Start at the root of the Lyren repository. On x86-64 Linux, install Bash and GNU coreutils and make sure procfs is available. On Apple silicon, install the Xcode command line tools with `xcode-select --install`.

With Nix, enter `./x dev` first. On Windows x86-64, use the WSL 2 instructions linked below and run these Bash commands inside the Linux distribution.

## Bootstrap the driver {#section-2}

```sh
./x boot
lyr=$(cat .work/boot-path)
"$lyr" check lyren/compiler/examples/next/frames.lyr
```

The bootstrap starts from the compiler image and a native translator. It builds the tools from this checkout and records the driver path in `.work/boot-path`. Stop if boot fails and read `.work/x.log`. Rebuild after pulling a new revision.

## Compare two execution paths {#section-3}

```sh
"$lyr" exec lyren/compiler/examples/next/frames.lyr
"$lyr" build lyren/compiler/examples/next/frames.lyr
.work/next/frames
```

The evaluator prints the two messages and the return value of `main`. The native binary prints the two messages. The first reports 300 bytes, and the second reports a short packet. No network service is required to run this example.

The compiler is pre-alpha. Use the checkout’s own examples and driver together. The full dialect can report an unsupported feature even when it appears in the specification. Browser tutorials here use S0 revision 7.

## Locate a failing stage {#diagnose}

First check that the driver named in `.work/boot-path` and the examples come from the same revision. Run `check` to isolate type checking. Once that succeeds, evaluate with `exec`. Compare the native executable last.

If `check` stops, inspect the dialect and the first diagnostic. If evaluation succeeds but the executable behaves differently, use identical inputs and record standard output and the return value separately.

Continue to [Borrowed slices](/learn/native/). A one-character change to the guard in the example you just built reveals which fact allowed the read.

## Sources {#section-4}

:::sources
[Setup](https://github.com/ubugeeei-prod/lyren/blob/main/.x/setup.md) ·
[Dialect selection](https://github.com/ubugeeei-prod/lyren/blob/main/lyren/build/next.md#dialects) ·
[Examples](https://github.com/ubugeeei-prod/lyren/blob/main/lyren/compiler/examples/README.md)
:::
