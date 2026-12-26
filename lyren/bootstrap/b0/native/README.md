# Native first boot

Run `./x boot` from a trusted checkout. Apple silicon links
`darwin-arm64.o` against libSystem using the installed macOS SDK and
linker. Linux x86-64 uses [linux0.static](linux0.static).
Neither path downloads or runs a compiler from a release, invokes
another compiler, or requires an existing lyr installation.

Both seeds read a B0 image on stdin. The Linux seed writes an executable.
The Mac seed writes a Mach-O object. Start with
[compiler.b0](../../c0/core/compiler.b0), link on Mac, then use C0 to
compile the current backend. The checked-in Mac object is a frozen
bootstrap input. Changes to the current backend need not change the seed.

## Where the seeds come from

Both seeds began as text for another toolchain. A program of 558 lines in the LLVM
dialect of MLIR translated a B0 image to native functions, and MLIR 17 and Clang
compiled it. Each seed is the output for the sources of one revision, which also
has that program and its recipe in `lyren/bootstrap/b0/mlir`.

| Seed | Sources and recipe |
| --- | --- |
| `linux0.static` | `1cb67b3e6` |
| `darwin-arm64.o` | `4a46f545` |

The program is no longer in the tree, because it only reproduces a seed at its own
revision, and nothing else used it. To build a seed without trusting one, check
out its revision and follow the recipe there. This still trusts
[compiler.b0](../../c0/core/compiler.b0), whose independent review is open.

## First boot on Linux

Run from this directory on x86-64 Linux. The seed translates B0 records to ELF. It
takes no path argument. Compile the backend with native C0, then reproduce both
tools with the freshly built backend. The seed does not know the
[routines](../../c0/core/calling-convention.md#runtime) that C0 writes today, so its
programs differ from those of the backend, which reproduces itself from its second
generation on. The [digests](linux.sha256) pin the seed and the compiler's image.
`./x boot` gets to a faster lowerer sooner, see
[first_stage.sh](../../../../.x/first_stage.sh).

```bash
set -e
sha256sum -c linux.sha256
work=$(mktemp -d)
core=../../c0/core
native=../../../compiler/backends/native
./linux0.static < "$core/compiler.b0" > "$work/c0"
chmod 700 "$work/c0"
cat "$native/linux_x64.lyr" "$native/lower_entry.lyr" > "$work/linux.lyr"
"$work/c0" < "$work/linux.lyr" > "$work/linux.b0"
cmp ../../../../tests/bootstrap/lower.b0 "$work/linux.b0"
./linux0.static < "$work/linux.b0" > "$work/lower"
chmod 700 "$work/lower"
sed '/^[[:space:]]*\/\//d' "$core"/{layout,lexer,modules,image,signatures,expressions,variants,emit,clauses}.lyr \
  "$core/b0_entry.lyr" > "$work/compiler.lyr"
"$work/c0" < "$work/compiler.lyr" > "$work/rebuilt.b0"
cmp "$core/compiler.b0" "$work/rebuilt.b0"
"$work/lower" < "$work/linux.b0" > "$work/lower.next"
chmod 700 "$work/lower.next"
"$work/lower.next" < "$work/linux.b0" > "$work/lower.last"
cmp "$work/lower.next" "$work/lower.last"
"$work/lower.next" < "$work/rebuilt.b0" > "$work/c0.next"
chmod 700 "$work/c0.next"
"$work/c0.next" < "$work/compiler.lyr" > "$work/last.b0"
cmp "$core/compiler.b0" "$work/last.b0"
```

The [standalone build](../../../../.x/standalone.lyr) checks the same fixed point
before building the single-file driver and process replay.

## Verify the Mac object

The seed is trusted code. The checksum detects accidental damage. A
self-rebuild checks consistency but cannot establish provenance. Independent
human review of the bootstrap trust base remains outstanding.

There are two Mac objects. `./x boot` links the one in this directory and
first checks it against [darwin.sha256](darwin.sha256). The release
[bootstrap-v1](https://github.com/ubugeeei-prod/lyren/releases/tag/bootstrap-v1)
has an older one. Each object can be rebuilt from the sources of one revision.

| Object | Sources | SHA-256 |
| --- | --- | --- |
| This directory | `4a46f545` | `5f3208e3fee7d5924ba417ddc2b5c66357c2ea7a5fbfcaba110ccf48a719f763` |
| Release | `70b2abd6` | `9493802fee0a0f72a621b903dd17b321980a71bee50b2836e5b9a25db9037646` |

A new object in this directory changes the first row and `darwin.sha256`.
The release stays as it is, and so do its row and
[its checksums](bootstrap-v1.sha256). A new Linux seed leaves them alone
too. The [replay](../../../../.x/replay.lyr) of each pull request compares
both rows with the two manifests. It also checks that the second manifest is
still the file `SHA256SUMS` of the release.

For an independent build path, use the source at `4a46f545` and follow the recipe
for Apple silicon in its `lyren/bootstrap/b0/mlir/README.md` through creation of
`lower.o`. Compare it to this directory's `darwin-arm64.o` with `cmp`.
To check the native path at the same source revision, run in Bash from
the root with the seed object available in this directory. That revision
still used the extension `.lr`.

```bash
set -eo pipefail
seed=lyren/bootstrap/b0/native
(cd "$seed" && /usr/bin/shasum -a 256 -c darwin.sha256)
w=$(mktemp -d)
sdk=$(/usr/bin/xcrun --sdk macosx --show-sdk-path)
link_mach() {
    /usr/bin/ld -arch arm64 -platform_version macos 13.0 13.0 \
        -syslibroot "$sdk" -lSystem -o "$1" "$2"
}
link_mach "$w/seed" "$seed/darwin-arm64.o"
"$w/seed" < lyren/bootstrap/c0/core/compiler.b0 > "$w/c0.o"
link_mach "$w/c0" "$w/c0.o"
cat lyren/compiler/backends/native/{darwin_macho,darwin_word,darwin_segment,darwin_arm64}.lr |
    "$w/c0" | "$w/seed" > "$w/rebuilt.o"
cmp "$seed/darwin-arm64.o" "$w/rebuilt.o"
```

For the release's object, take the sources of `70b2abd6` and link the
downloaded object as the seed. That revision has only `darwin_macho.lr` and
`darwin_arm64.lr`.

## When a boot stops

The last line of a boot that fails names its step. The lines before it say why.
A compiler refuses a unit with a code and an offset, and the boot shows that
line:

```text
The unit pack does not compile: E19@48211
    let _ := install_text dir;
The boot stopped with status 1 in the step "Building workspace packer".
```

The unit is the text that [join.sh](../../../../.x/join.sh) makes of the files
in [boot.sh](../../../../.x/boot.sh) or of the lists of the
[packer](../../../../.x/workspace.lyr). It has every line of them, and one that
holds only a comment is empty. On Apple silicon the packer builds several tools
at once, and those that were under way still finish behind the message. The
install from before stays the current one.

## Reuse

The install that `.work/boot-path` names and the one before it are eligible, if they
are for the same system: on a Mac also for this SDK and this linker. The launcher
verifies the hashes of their files. The sources are the `.lyr` and `.files` files of
every tree that a tool is built from: `.config.lyr`, `lyren/`, `coda/`, `tono/` and on
a Mac `.x/lyre/`. The list is in [boot.sh](../../../../.x/boot.sh). A source that leads
into another tree adds it there. If one of the two installs has the same sources, it checks
that driver, names it and returns immediately. Otherwise a boot goes through these
parts, and each one depends only on what the part before it has made.

| Part | It stays if |
| --- | --- |
| The programs that the launcher builds: C0, the binder, the linker and the packer | the seed and their joined texts are the same |
| Coda's programs, which make the filters | they and the part above have the same texts |
| A tool | its complete text is the same, and the programs that make it are, byte for byte |

So a new comment in Coda builds Coda again, but no tool, since its programs come out
as before. A change in how Coda translates builds all of them. On Linux the first part
goes along with the second one, because an install does not keep the lowerer from
before Coda. Tools that stay are links to the previous files, which macOS has scanned
before. The packer regenerates auxiliary files, and on Linux all programs that call the
system. A failed build leaves the previous marker in place. Use
`LYREN_BOOT_REBUILD=1 ./x boot` for a clean build. Keep the checkout and its
private .work directory under trusted control.

## Old installs

Each boot makes a new directory `.work/boot.XXXXXXXX` of about 20 MiB. Then
[old_installs.lyr](../../../../.x/old_installs.lyr) removes the ones that nobody
uses. If it has removed any, it says so, for example
`Removed 3 old installs (61 MiB)`. These stay:

- The install that `.work/boot-path` names and the one before it.
- An install whose `lyr` runs. Each `lyr` command holds a shared lock on the
  file `workspace-tools/lock` until it ends, and `lyr lsp` leaves it to the
  language server. A boot removes only what it can lock for itself at once. A
  server that somebody starts as `workspace-tools/lsp` holds no lock.
- An install that an editor starts. `lyr editor setup` lists the files that
  name its driver in `workspace-tools/editors`. The install stays as long as
  one of them does so.
- An unfinished install, for a day. By then its boot has ended without success.
- A directory without the file `history` that a boot writes, for example an
  install of an earlier version, or one that got another name.

If `.work` is a link, nothing goes, because another checkout can use what is
there. An install moves to `.work/old-boots` before it is deleted, so an
interruption leaves nothing incomplete under its name. The next boot deletes the
rest.

## C0 recovery set

The [bootstrap-v1 checksums](bootstrap-v1.sha256) are those of the release.
They cover the two seed inputs, the B0 image and six native C0 compilers.
These compilers read source, not B0. A C0 executable alone does not provide
a workspace driver.

| Host | ARM64 | x86-64 |
| --- | --- | --- |
| macOS | c0-macos-arm64 | c0-macos-x86_64 |
| Linux | c0-linux-arm64 | c0-linux-x86_64 |
| Windows | c0-windows-arm64.exe | c0-windows-x86_64.exe |

For recovery, download the set and check it against the manifest of a
trusted checkout. Run this from the root of that checkout.

```bash
sums=$PWD/lyren/bootstrap/b0/native/bootstrap-v1.sha256
w=$(mktemp -d)
gh release download bootstrap-v1 -R ubugeeei-prod/lyren -D "$w"
(cd "$w" && shasum -a 256 -c "$sums")
```

Restore execute permission on Unix. The set was built from `70b2abd6`, which
still used the extension `.lr`. At that revision, concatenate the sources in
`lyren/bootstrap/c0/core/` in this order and compare the C0 output byte for
byte with `compiler.b0` after checking the exit status.

```bash
cat lexer.lr image.lr signatures.lr expressions.lr variants.lr \
  emit.lr clauses.lr b0_entry.lr > "$w/core.lr"
"$w/c0" < "$w/core.lr" > "$w/rebuilt.b0"
cmp compiler.b0 "$w/rebuilt.b0"
```

PowerShell has no `<` and may change the bytes behind `>`, so let `cmd.exe`
redirect them. [CI](../../../../.github/workflows/windows.yml) does this each week
with both programs for Windows and compares the image with `compiler.b0`.

```powershell
cmd.exe /c 'c0-windows-x86_64.exe < core.lr > rebuilt.b0'
```
