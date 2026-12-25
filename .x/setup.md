# Set up a machine

Run setup and builds only in a checkout that you trust or in an isolated environment.
Even the [frozen mode](../lyren/build/packages.md) does not put tasks in a sandbox.
Every command runs from the root of the repository.

`./x boot` builds `lyren` and its tools from the [native
seeds](../lyren/bootstrap/b0/native/README.md) of the repository and writes the path of
the new `lyren` to `.work/boot-path`. `./x` uses it from then on. Run `./x boot` again
after a pull, or set `LYREN` to the absolute path of another driver.

## With Nix

`./x dev` opens a shell with all tools. Run `./x boot` there once. To build without a
shell, run `./x dev -c ./x boot`. The launcher names the pinned flake by its path, so a
checkout with SHA-256 objects works even if Nix cannot open the repository.

## On Apple silicon

Install the Command Line Tools of Xcode for the SDK, Clang and the linker:

```sh
xcode-select --install
./x boot
```

`./x` links with [mold](https://github.com/rui314/mold) if `ld64.mold` is on the path,
as in the shell of Nix. Its linker for the Mac is a beta. `LYREN_LD=` selects Apple's
linker and `LYREN_LD=/path/to/linker` another one. The [Mac
guide](../lyren/build/native_darwin.md#workspace-integration) has every step of the
boot.

## On Linux

An x86-64 system needs Bash, procfs and GNU coreutils. The [Linux guide](checks.md)
shows how to compare the compiler with its seed and how to run the
[corpus](../tests/README.md).

## On Windows

1. Run `wsl --install` as administrator and restart.
2. Open Ubuntu once and choose a user. This
   [WSL](https://learn.microsoft.com/windows/wsl/install) distribution has all that a
   boot needs.
3. Run `./x.ps1 boot` in PowerShell. `./x.ps1` takes the same commands as `./x` and runs
   them in the default distribution, which has to use WSL 2.

If PowerShell refuses scripts, allow those of your own computer with
`Set-ExecutionPolicy -Scope CurrentUser RemoteSigned`. A checkout in the home
directory of Ubuntu is much faster: start `./x` there, and a check takes 3 seconds
instead of about a minute on a Windows drive. [CI](../.github/workflows/windows.yml)
runs `./x.ps1`.

## Tasks

`./x` lists the tasks of [.config.lyr](../.config.lyr).

| Command | What it does |
| --- | --- |
| `./x check` | Lint and tests, as many at a time as there are processors, printed in the order of the plan |
| `./x check --jobs 1` | The same, one after the other |
| `./x check --explain` | Show what depends on what |
| `./x build` | Every binary in the dev profile, without those that are up to date |
| `./x build --dry-run` | Show the labels |
| `./x build //editor:server` | One of them |
| `./x stage` | The bootstrap compiler alone |

`.work/x.log` has the full output of the last run. Look there first if a boot fails.

## The strings

On a terminal each step is a string of a lyre. A thin string waits, a vibrating one
runs, a solid one is done and a broken one has failed. Each finished tool or test
plucks the strings, so a string that hangs falls quiet.

On Apple silicon the first boot compiles a small painter as soon as the new tools can,
and the strings fly into a lyre that stands in space. It sways while the work runs,
turns around once after a success, and loses its color after a failure. A larger window
gets a larger lyre, and a terminal that sets `COLORTERM=truecolor` the full colors.

With Bash 5 you can play it during the boot: the mouse strums the strings, and the
number keys pluck them. A click or the wheel leaves the mouse to the terminal until the
next number. Text that you type goes to the next prompt.

`LYREN_MOTION=reduced` keeps the strings plain and still. The launcher prints plain
lines in CI, with `NO_COLOR=1` or `TERM=dumb`, and if its output goes to a file.