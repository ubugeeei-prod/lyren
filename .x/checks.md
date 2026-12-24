# Build the Linux workspace driver and run the checks

Run the commands below from the repository root. For Apple silicon, use
the [Darwin workspace guide](../lyren/build/native_darwin.md#workspace-integration).

The [native replay](../tests/compiler/native/) starts with the fixed Linux lowerer.
The Coda and document checks run in Lyren. Rust is optional for the
[benchmark comparison](compare.lyr).

Build the native workspace driver on Linux x86-64 in a trusted checkout
with Bash, procfs and GNU coreutils. Keep the private `workspace-tools`
directory beside the `lyren` symlink. The commands through `cmp` need no
Rust. This driver supports repository tasks, local builds,
[pinned tools](../lyren/build/native/tools/) and [editor sessions](../lyren/lsp/native/).

```bash
work=$(mktemp -d)
n=lyren/compiler/backends/native c=lyren/bootstrap/c0/core seed=lyren/bootstrap/b0/mlir/linux0.static
"$seed" < "$c/compiler.b0" > "$work/c0" && chmod 700 "$work/c0"
sed '/^[[:space:]]*\/\//d' "$c"/{layout,lexer,modules,image,signatures,expressions,variants,emit,clauses}.lyr "$n/process_entry.lyr" | "$work/c0" | "$seed" > "$work/bind"
cat "$n"/{linux_x64,lower_entry}.lyr | "$work/c0" | "$seed" > "$work/lower"
chmod 700 "$work/lower"
bash .x/join.sh "$n"/{process_table,linux_{x64,code,records,segments,threads,process}}.lyr | sed '/^[[:space:]]*\/\//d' | "$work/c0" | "$work/lower" > "$work/link"
chmod 700 "$work/bind" "$work/link"
bash .x/join.sh lyren/build/native/records.lyr \
  .x/{native_host,report,evidence,corpus,replay,standalone,compare,resources,probes}.lyr |
  "$work/bind" | "$work/link" > "$work/probes"
chmod 700 "$work/probes"
"$work/probes" pack "$work"
"$work/lyren" run check
cmp .work/dev/bootstrap/compiler.b0 "$c/compiler.b0"
"$work/probes" check
"$work/probes" replay
```

The replay command repeats the checks in a different working directory with a different time zone. It compares the logs. These checks exercise the prototypes and validate the corpus. Passing them does not establish language conformance or prove the theorems.
