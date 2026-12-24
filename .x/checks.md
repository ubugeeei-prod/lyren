# Build the Linux workspace driver and run the checks

Run the commands below from the repository root. For Apple silicon, use
the [Darwin workspace guide](../lyren/build/native_darwin.md#workspace-integration).

The [native replay](../tests/compiler/native/) starts with the fixed Linux lowerer.
The Coda and document checks run in Lyren. Rust is optional for the
[benchmark comparison](compare.lr).

Build the native workspace driver on Linux x86-64 in a trusted checkout
with Bash, procfs and GNU coreutils. Keep the private `workspace-tools`
directory beside the `lr` symlink. The commands through `cmp` need no
Rust. This driver supports repository tasks, local builds,
[pinned tools](../lyren/build/native/tools/) and [editor sessions](../lyren/lsp/native/).

```bash
work=$(mktemp -d)
n=lyren/compiler/backends/native c=lyren/bootstrap/c0/core seed=lyren/bootstrap/b0/mlir/linux0.static
"$seed" < "$c/compiler.b0" > "$work/c0" && chmod 700 "$work/c0"
cat "$c"/{layout,lexer,modules,image,signatures,expressions,variants,emit,clauses}.lr "$n/process_entry.lr" | "$work/c0" | "$seed" > "$work/bind"
cat "$n"/{linux_x64,linux_process}.lr | "$work/c0" | "$seed" > "$work/link"
chmod 700 "$work/bind" "$work/link"
cat "$n"/{process,host_process,report_process}.lr lyren/build/native/records.lr \
  .x/{native_host,report,corpus,replay,standalone,compare,resources,probes}.lr |
  "$work/bind" | "$work/link" > "$work/probes"
chmod 700 "$work/probes"
"$work/probes" pack "$work"
"$work/lr" run check
cmp .work/dev/bootstrap/compiler.b0 "$c/compiler.b0"
"$work/probes" check
"$work/probes" replay
```

The replay command repeats the checks in a different working directory with a different time zone. It compares the logs. These checks exercise the prototypes and validate the corpus. Passing them does not establish language conformance or prove the theorems.
