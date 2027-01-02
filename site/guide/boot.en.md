# Build from source

Build the local toolchain from the repository’s seeds. Then compare the native packet reader with the reference evaluator.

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

## Check which dialect the driver chose {#dialect}

Start beside `frames.lyr` to see how `check` chooses a dialect for the example. The [package configuration](https://github.com/lyren-lang/lyren/blob/main/lyren/compiler/examples/next/.config.lyr) declares `full`. The examples under `reject/` inherit that setting too. Moving a copy into an S0 package can change the diagnosis even when every byte of the file stays the same.

If a copy fails, repeat the check with `--dialect full` immediately after `check`, before the filename. If it now passes, look for the nearest configuration that specifies a dialect. An explicit option wins over that setting. With several files in one command, start the search at the last file.

## Run a new project {#project}

From the repository root, use the driver you just built. The parentheses keep the directory change local to this example.

```sh
"$lyr" new demo
(
  cd demo || exit 1
  "$lyr" check
  "$lyr" build
  "$lyr" run
  "$lyr" test
)
```

`check` checks the sources without running the app. The default `dev` profile builds a native executable. `run` builds it if needed and prints `Hello, demo!`. The last command tests two greetings.

With several binaries, choose one by name. For example, `"$lyr" run --bin main -- Ada` passes `Ada` to the program. This app ignores arguments. To run the configured group of tasks, use `"$lyr" task check` inside the project. It also runs lint, the build and the tests.

## Compare two execution paths {#section-3}

Back at the repository root, run a file directly. In the full dialect, `run` compiles ahead of time (AOT) and starts the native program. If compilation fails, the command stops. Use `--interpret` to select the reference evaluator explicitly.

```sh
"$lyr" run lyren/compiler/examples/next/frames.lyr
"$lyr" run --interpret lyren/compiler/examples/next/frames.lyr
```

To keep a standalone executable, build the file separately.

```sh
"$lyr" build lyren/compiler/examples/next/frames.lyr
.work/next/frames
```

Expect all three runs to print the two messages and the return value of `main`. The first message reports 300 bytes, and the second reports a short packet. No network service is required to run this example.

The compiler is pre-alpha. Use the checkout’s own examples and driver together. The full dialect can report an unsupported feature even when it appears in the specification.

## Account for every line {#transcript}

Compare the [example](https://github.com/lyren-lang/lyren/blob/main/lyren/compiler/examples/next/frames.lyr) with its [recorded run](https://github.com/lyren-lang/lyren/blob/main/lyren/compiler/examples/next/transcript.txt#L44-L53). The first `println` receives `the frame has 300 bytes` because the first view includes both header bytes. The second receives `the packet is too short` because its view ends after one byte. Both calls use the same array. Typing extra input cannot change either message.

The line `value ()` reports the unit result. There is no third `println`. The transcript puts `[0]` after that line to record the exit status. Leave it out when comparing output. Likewise, `Built` or `Reused` comes from the [build command](https://github.com/lyren-lang/lyren/blob/main/lyren/build/commands.md#native-programs). Run `.work/next/frames` separately to capture just the program's output.

## Locate a failing stage {#diagnose}

First check that the driver named in `.work/boot-path` and the examples come from the same revision. Run `check` to isolate type checking. Once that succeeds, evaluate with `run --interpret`. Compare the native executable last.

If `check` stops, inspect the dialect and the first diagnostic. If evaluation succeeds but the executable behaves differently, use identical inputs and record standard output and the return value separately.

Continue to [Borrowed slices](/learn/native/). A one-character change to the guard in the example you just built reveals which fact allowed the read.

## Recognize an expected failure {#status}

Use the [weaker guard](/learn/native/#section-2) as a control. Checking `reject/frames.lyr` should give N30 at `xs[1]` and status 1. Its `main` simply returns zero. The driver checks the definition of `length` even though this entry never calls it. A successful run of the original binary tells you nothing about that rejected definition.

Now compare [two evaluator reports](https://github.com/lyren-lang/lyren/blob/main/tests/cli/transcript.txt#L102-L115). For `wide.lyr`, N35 and status 2 mean the evaluator lacks support for the expression. For `budget.lyr`, N36 and status 3 mean it ran out of steps. In the latter case a smaller input can help you investigate. Reducing the number of steps cannot teach the evaluator a missing operation.

## Assemble a program from two files {#scale-unit}

Use the driver you built to see whether a second file can use a small arithmetic library. At the end of [scale.lyr](https://github.com/lyren-lang/lyren/blob/main/tests/cli/scale.lyr), the declaration `let env.module := env.demo.scale` names the module. Back at the top, `{pub}` marks `double` as a name other files can use.

Split the first line of [uses.lyr](https://github.com/lyren-lang/lyren/blob/main/tests/cli/uses.lyr) into the module path `env.demo.scale` and the selection `(double)`. Match each part to its declaration. Then check that 21 in the call fits the argument type `u32` of `double`. You can now predict how far checking will get if you change just one of those three details.

## Tell two programs with the same result apart {#scale-control}

Using [the driver from earlier](#section-2), run `"$lyr" run tests/cli/scale.lyr tests/cli/uses.lyr` from the repository root. The first line says `twice` because `main` logs it. Then `double` adds 21 to 21, giving `value 42` on the next line. The [transcript](https://github.com/lyren-lang/lyren/blob/main/tests/cli/transcript.txt#L157-L162) omits the shared `tests/cli/` prefix from the filenames.

Now substitute `steps.lyr` and `climb.lyr` from the same directory, in that order. Adding one to 40 twice also gives `value 42`. This time there is no `twice`. Keep the first line in any test that needs to distinguish these programs. The file `steps.lyr` omits the module declaration and takes the name `env.steps` from its filename.

## Remove one piece of import information at a time {#scale-import}

First leave out the library with `"$lyr" run tests/cli/uses.lyr`. The [missing import report](https://github.com/lyren-lang/lyren/blob/main/tests/cli/transcript.txt#L195-L200) records N31 and status 2. Even though `scale.lyr` sits in the same directory, the driver cannot locate it from `env.demo.scale`. Naming the file explicitly lets the driver use its closing declaration without moving the file.

Next try `"$lyr" check tests/cli/stray.lyr tests/cli/scale.lyr`. This time the driver finds the module, but it exports no `triple`. Expect N30 at line 1, column 21 and status 1. Compare the requested name with the public declarations before looking for another file.

## Exercise: find the file to repair {#scale-argument}

The command `"$lyr" check tests/cli/scale.lyr tests/cli/misuse.lyr` also gives N30. Would adding a public name to the library help?

The [diagnostic](https://github.com/lyren-lang/lyren/blob/main/tests/cli/transcript.txt#L181-L185) points to `true` at line 5, column 18 of `misuse.lyr`. By now the checker knows the type of `double`. It needs a `u32` and received a `bool`. Replace the argument in the caller with 21 and the calculation will give 42. This file has no log statement, so running that version will produce no `twice`.

## Build time and storage on Blacksmith {#blacksmith}

This [Blacksmith run](https://github.com/lyren-lang/lyren/actions/runs/51966016779/job/160669837427) used Ubuntu 24.04 with 32 vCPUs on 27 December 2026 (JST). These are observations from one job. Runner load and cache state can change the results.

After checkout, `./x boot` took about 5.14 seconds. The job ran `./x check` and then `./x build`. The build took about 64 ms and reported 86 Built and 2 Reused entries. Both times measure the interval between the start of a step and the next step in the job log.

With no source changes, the resulting driver ran `lyr build` again in about 21 ms by wall clock. Immediately before that invocation, `du -sk .work` reported 65,256 KiB, or 63.73 MiB. This includes tools and check outputs. It measures allocated space in the working directory, separate from the checkout and from any one executable.

## The first compiler {#seeds}

On Linux x86-64 this revision starts with a 183,714-byte compiler image and a 70,696-byte translator, plus the source and the host tools described above. The bootstrap needs no other language compiler. Read the [rebuild procedure](https://github.com/lyren-lang/lyren/blob/main/lyren/bootstrap/c0/core/README.md) to see how the new compiler reproduces its original image byte for byte.

## Sources {#section-4}

:::sources
[Setup](https://github.com/lyren-lang/lyren/blob/main/.x/setup.md) ·
[Dialect selection](https://github.com/lyren-lang/lyren/blob/main/lyren/build/commands.md#dialects) ·
[Examples](https://github.com/lyren-lang/lyren/blob/main/lyren/compiler/examples/README.md)
:::
