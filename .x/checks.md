# Build the Linux workspace driver and run the checks

Run the commands below from the repository root. For Apple silicon, use
the [Darwin workspace guide](../lyren/build/native_darwin.md#workspace-integration).

The [native replay](../tests/compiler/native/) starts with the fixed Linux lowerer.
The Coda and document checks run in Lyren. Rust is optional for the
[benchmark comparison](bench/reports/native.lyr).

On Linux x86-64, a [boot](../lyren/bootstrap/b0/native/README.md) in a trusted
checkout needs Bash, procfs and GNU coreutils. It leaves the driver, its private
`workspace-tools` and the binder and linker in one directory under `.work`. The
`check` job of each pull request runs these commands. They need no Rust. The
[packer](pack.lyr) sends all filters
[through Coda](../coda/arch/x64/README.md#the-tools-of-a-boot). The driver supports repository tasks, local builds,
[pinned tools](../lyren/build/native/tools/) and [editor sessions](../lyren/lsp/native/).

```bash
./x boot
./x check
./x build
cmp .work/dev/bootstrap/compiler.b0 lyren/bootstrap/c0/core/compiler.b0
work=$(dirname "$(cat .work/boot-path)")
bash .x/join.sh lyren/build/native/records.lyr \
  .x/{native_host,report,evidence,corpus,replay,standalone,resources,probes}.lyr |
  "$work/bind" | "$work/link" > "$work/probes"
chmod 700 "$work/probes"
"$work/probes" check
"$work/probes" replay
```

The replay command runs the checks twice at the same time, the second time in another directory and time zone. It compares the logs. These checks exercise the prototypes and validate the corpus. Passing them does not establish language conformance or prove the theorems.
