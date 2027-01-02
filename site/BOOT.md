# Cold start on Linux x86-64

[The launcher](tools/boot.lyr) builds the native site tools from a trusted
checkout without an installed Lyren compiler. It needs one separately trusted
Linux executable built from this source, an executable work directory and
`sha256sum`. It looks for that one in the
[directories of the system](../lyren/build/native/README.md#programs-of-the-system)
before `PATH`. It runs every program by path with an explicit
argument vector and empty environment. Use an isolated checkout without
credentials. The build runs project code with the caller's permissions.

## Use a reviewed launcher

Run from the repository root. In these examples the verified executable
is `../site-boot`. Each invocation needs a **new** directory. The launcher
creates `.work` if necessary and makes the requested directory private
(0700). The parent must already be trusted. Run one build at a time per
checkout because the site outputs are shared.

| Command | Result on exit 0 |
| --- | --- |
| `../site-boot .work/site-a` | Build both languages and run the native site checks |
| `../site-boot .work/site-b --wasm` | Build just the Playground assets and examples |
| `../site-boot .work/site-c --wasm .work/tools` | Also retain the Playground tools |
| `../site-boot .work/site-d --prepare` | Stop after linking the site builder |

An explicit tools destination can overwrite files. Use a fresh one. The two
build modes replace the launcher process with [the builder](tools/build.lyr)
and preserve its output and exit status. To continue after `--prepare`, run
`.work/site-d/site .work/site-d` in the same checkout. The build leaves
intermediates for inspection. On failure read the first diagnostic and the
private directory's `stderr`, discard partial output and retry in a new
directory. Dispose of the private build directories after verification.

[Input verification](tools/boot_inputs.lyr) checks the exact
[manifest](../lyren/bootstrap/b0/native/linux.sha256) and hashes private
copies of the Linux seed and compiler image before making the seed executable.
The digest provider follows the existing
[host policy](../lyren/.x/spec/32-toolchain.md#cryptographic-providers).
Review any pin update together with both input files and rebuild the launcher.
These checks do not authenticate the launcher, the provider or checkout sources.

[The first stage](tools/boot_stage.lyr) derives the plain lowerer from source,
then builds the buffered filter and C0. It requires C0 to reproduce the pinned
image before building the process binder and Linux linker. The modules of C0 are full
Lyren, which nothing can lower at this point, so the first stage takes their
[S0 in the tree](../lyren/bootstrap/pinned/README.md). Fixed units use
[the compactor](tools/compact.lyr) and must fit its 256 KiB input and C0's
135,167-byte source limit after compaction. The binder has 130,992 bytes then. Keep the
fixed source lists in order and free of multiline strings. [The resolver](tools/first.lyr) then
joins the builder with its imports. The saved lowerer image is a test oracle
only.

## Make the first launcher on Apple silicon

Use a trusted Darwin build workspace with these sources, the native site
tools in `host` and `/sbin/sha256sum`. The native `filter` and `link` must
work from the workspace root even when copied to a different tool directory.
Keep their Darwin backend and linker in the locations those tools require.
For the local Darwin harness these are `../darwin` and `../link`. Use the
following commands individually from that root in Bash. Stop at any nonzero
exit, including a failed redirection. Use unused output names.

```text
host/join "$PWD/host" --raw site/tests/boot.lyr > host/p.lyr
host/bind < host/p.lyr > host/p.ir
host/link < host/p.ir > host/p
chmod 700 host/p
host/p .work/cross "$PWD/host"
```

[The replay](tests/boot.lyr) checks a known digest, a one-byte change,
directory reuse and the [plain lowerer](../tests/bootstrap/lower.b0).
It uses the native Darwin backend to run the pinned compiler and the rebuilt
Linux code generators. It exercises the resolver and builds a Darwin
`.work/cross/site` and Linux `.work/cross/site-linux`. It checks ELF headers
and prints `Site bootstrap replay passed.` on success. The Linux launcher
is `.work/cross/site-boot`. Only the Darwin builder can run here.

## Verify before integration

Have a reviewer verify the launcher provenance and digest independently
before making it available to a fresh Linux checkout. Keep binaries out of
version control. Run the following Linux acceptance steps in an isolated
checkout with the same reviewed sources and `../site-boot`. Use Bash from
the repository root and stop on the first failure.

```text
../site-boot .work/first --prepare
.work/first/join .work/first --raw site/tests/boot.lyr > .work/first/test.lyr
.work/first/bind < .work/first/test.lyr > .work/first/test.ir
.work/first/link < .work/first/test.ir > .work/first/test
chmod 700 .work/first/test
.work/first/test .work/replay
cmp ../site-boot .work/replay/site-boot
cmp .work/first/site .work/replay/site
../site-boot .work/pages
../site-boot .work/play --wasm .work/play-tools
```

The Linux replay executes the seed and successive native generations. The job `components`
of CI runs it, which took 11 seconds on its first run, so a new compiler image fails there until
the launcher has its digest.
Expect the replay success line, two silent comparisons and exit 0 throughout.
Also check that repeating the first command exits 1 before writing to the
existing directory. These Linux steps are required to establish native
execution. A cross-build alone cannot establish it. Keep the existing
entry points until this passes and the bootstrap trust decision is reviewed.
When wiring the launcher into a build job, supply a new directory before
the previous options. Keep the separate browser and deployment checks.
