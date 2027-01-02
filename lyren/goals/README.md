# Lyren Goals for VS Code

A companion extension for VS Code and the editors built on it, such as
VSCodium and Cursor. Put the cursor in a dependent Lyren unit and the
**Lyren Goals** view in the Explorer shows, Lean style, the hypotheses
in scope and the goal that the [dependent checker](../compiler/dependent/goals.md)
expects there. For `witness` in `identity (p n) witness` of
[proof.lyr](../../tests/dependent/proof.lyr) it reads:

```text
LYREN GOALS                                   v1 · checked
⌄ Goal                                        name at 10:20
    p : u32 -> type 0
    n : u32
    witness : p n
    ⊢ p n
  witness : p n                               at 10:20
```

A rejected unit adds the error with the title and hint that `lyr check`
shows, the expected type and the type found. When the error lies before
the cursor, the goal is labeled as the place where checking stopped.

Another rejected declaration does not hide the goals at the cursor. The
checker goes on with the rest, as Lean elaborates the next command after a
failed one, and the view adds a **Skipped declarations** branch with the error
of each one, above and below the cursor. Selecting an entry moves to that
error. The unit stays rejected. When the cursor's own declaration is rejected
too, its error follows the branch with its expected type and the type found,
since the goal is the state before that error.

On the name of a declaration with a signature the goal is that
signature. On each binder of its clause the goal is what remains of it,
as before an introduction: on `x` in `identity` the view lists
`t : type 0` above `⊢ (t) -> t`.

Selecting the goal, the name or the error moves the cursor to the place
it describes, which also brings the goal for that place. The view's
**Copy Goal** button copies the hypotheses and the goal as plain text,
one per line as the view lists them. Hovering an item shows its whole
label when a long type does not fit.

## How it works

The extension holds the goal reporter as `goals.wasm`: the grammar scan,
the checker, `display.lyr`, `goals.lyr` and `goals_main.lyr`, compiled by the
[wide C0](../bootstrap/c0/core/README.md#units-with-more-tokens), lifted to
[Coda](../../coda/lift/README.md) and compiled to WebAssembly by
[Coda](../../coda/graph/README.md#compile-a-module). These
are the bytes whose native build suite 37 replays. The module uses
multi-value functions and tail calls (WebAssembly 3.0). The view runs no `lyr`
process and needs no CLI setup.

200 ms after an edit, a cursor move or a change of editor, the extension
encodes the document as UTF-8, prefixes the cursor's byte offset and runs
the module once in a fresh worker thread. The reply is the reporter's
JSON. The view is a native tree with plain text labels, codicons and the
theme's colors.

## Outdated answers

Each check carries a ticket with the document, its version, the cursor
and the UTF-8 source it saw. An edit or cursor move cancels the worker
immediately, before the timer for the next check starts. Only the latest
ticket may update the view. Each position counts UTF-16 units up to the
reported byte offset in that ticket's source. Until a
reply arrives, the view keeps the last answer, says `outdated` next to its
version and shows progress. A check that times out, traps or writes too
much clears the view with a message instead of keeping an old answer.
Selecting an item of an outdated answer moves nothing and says so in the
status bar, since its offsets belong to an earlier text.

## Safety with untrusted source

The companion checks source without running it, and it never executes
workspace code or tools.

- **Nothing to inject.** There is no webview. Tree labels, descriptions
  and tooltips are plain text, so no reply can add markup or commands.
  An item's only command reveals an offset in the same text, and the
  reveal command checks that offset and the editor's document and version
  first, since any extension can run it.
- **No process and no files.** The extension reads the active editor's
  text and its own two bundled files. It starts no process, opens no
  network connection and writes nothing but the clipboard, when asked.
- **Nothing to configure.** It contributes no setting, so a workspace
  cannot point it at another program. It declares support for untrusted
  and virtual workspaces.
- **Bounded work.** Source over 65,535 bytes is refused before a worker
  starts. The module must import only `env.read` and `env.write` and
  export `main`. Its memory is fixed at 13 MiB. It counts no steps, so only
  the deadline below ends a check that takes too long. The checker lists
  the first eight [rejected declarations](../compiler/dependent/goals.md#rejected-declarations)
  and writes its reply after checking the document. The worker's old
  generation heap is capped at 64 MiB and its reply at 262,144 bytes. A
  check that takes five seconds is terminated.

## Working with the base extension

[`lyr editor setup`](../editors/README.md) and its base extension
`lyren.lyren` own the CLI, the `lyren` language, its grammar and
configuration, and `lyr lsp`. This companion, `lyren.lyren-goals`,
contributes only the `lyrenGoals.view` view and its own **Copy Goal**
command, `lyrenGoals.copy`, and declares no language. It
follows the `lyren` language id that the base extension assigns and also
recognizes `.lyr` files by name. It declares no `extensionDependencies`,
since it needs nothing from the base extension at run time and should
also load where that is not installed, such as the private profile below.
It leaves `.config.lyr` manifests to `lyr`, never starts the language server
and adds no command or setting under `lyren.`.

## Build the extension

On Linux x86-64 run `./x boot` and then these commands from the repository root.
Stop at the first failure.

```sh
set -eo pipefail
tools=$(dirname "$(cat .work/boot-path)")/workspace-tools
work=$(mktemp -d)
ext="$work/lyren-goals"
mkdir "$ext"
dependent=lyren/compiler/dependent
goals=lyren/goals
build() {
  bash .x/join.sh "$1" | "$tools/c0_wide" | "$tools/lower" > "$2"
  chmod 700 "$2"
}
build coda/graph/compile_main.lyr "$work/compile"
bash .x/join.sh "$dependent"/{dialect,arena,syntax,terms,faces,substitution}.lyr \
  "$dependent"/{arithmetic,monomials,factor_keys,products,composition,transport,glue,rows,kernel}.lyr \
  "$dependent"/{kernel_paths,kernel_sums,higher,kernel_glue}.lyr \
  "$dependent"/{kernel_{ends,uses,calls},projections,calls,uses}.lyr \
  "$dependent"/{numbers,paths,univalence,modules,pairs,sums}.lyr \
  "$dependent"/{nested{,_maps,_inductions},groups,written_rows,check}.lyr \
  "$dependent"/{solutions,evidence,implicits,signatures,declarations}.lyr \
  "$dependent"/{facts,display_rows,display,goals,goals_main}.lyr \
  > "$work/goals.lyr"
"$tools/c0_wide" < "$work/goals.lyr" > "$work/goals.b0"
{ printf F; cat "$work/goals.b0"; } | "$tools/lift" > "$work/goals.coda"
"$work/compile" < "$work/goals.coda" > "$ext/goals.wasm"
for f in files host session vsix; do build "$goals/${f}_main.lyr" "$work/$f"; done
printf p | "$work/files" > "$ext/package.json"
printf w | "$work/files" > "$ext/worker.js"
"$work/host" < /dev/null > "$ext/extension.js"
"$work/session" < /dev/null >> "$ext/extension.js"
for f in package.json extension.js worker.js goals.wasm
do wc -c < "$ext/$f" | tr -d ' '; cat "$ext/$f"; done > "$work/frames"
"$work/vsix" < "$work/frames" > "$work/lyren-goals-0.1.0.vsix"
```

On Apple silicon use the native C0 and lowerer from the
[Darwin guide](../build/native_darwin.md#build-a-mac-program). Lower each
B0 program to an object and link it with `/usr/bin/ld` instead of running
the seed on it. The wasm1 output does not depend on the host.

The generators read no input beyond the request byte, so the same sources
always give the same files. The files generator writes `package.json` for
`p` and `worker.js` for `w`, and traps on any other request. The scripts
are fixed text apart from the limits in [limits.lyr](limits.lyr) and the
titles and hints from [lyren/lsp/common.lyr](../lsp/common.lyr), which
go through the editor's JSON quoting. Each program is one main file, and
[join.sh](../../.x/join.sh) finds the modules that it imports.

| File | Size | Budget |
| --- | --- | --- |
| `goals.wasm` | about 276 KB | 1 MiB |
| `extension.js` | about 13.5 KB | 16 KiB |
| `worker.js`, `package.json` | under 1 KB each | 2 KiB each |

## Package a VSIX

The last two commands pack the directory as `lyren-goals-0.1.0.vsix`,
about 293 KB, which VS Code, VSCodium, Cursor and Open VSX accept as an
extension package. The packager reads `package.json`, `extension.js`,
`worker.js` and `goals.wasm` in that order. Each frame starts with one to
seven decimal digits and LF, followed by exactly that many bytes. Leading
zeros count toward the seven digits.

The packager checks every frame against the budgets above and requires the
wasm1 header before it writes a byte. A count over a budget, an empty or
malformed count, another module version, a short module or a trailing byte
stops it with no output.

The archive is a ZIP of stored entries with one fixed time, 1980-01-01,
so the same files always give the same package. It holds
`[Content_Types].xml`, `extension.vsixmanifest` and the four files under
`extension/`. Both `package.json` and the manifest take the name,
publisher, version, title, summary and engine from
[identity.lyr](identity.lyr). [crc.lyr](crc.lyr) computes CRC-32 with
arithmetic, since S0 has no bitwise operators. A 64 KiB table of byte
pairs keeps a 1 MiB module within the fuel of two MiB of memory, for which
[vsix_main.lyr](vsix_main.lyr) asks. The seed supports one, so the programs go
through the lowerer that the commands above build.

## Try it without installing

Start the editor with a private profile and extension directory and load
the built directory as a development extension. Nothing is installed and
your own profile stays untouched. `codium` and `cursor` take the same
flags.

```sh
profile=$(mktemp -d)
code --user-data-dir "$profile/user" --extensions-dir "$profile/extensions" \
  --extensionDevelopmentPath "$ext" tests/dependent/proof.lyr
```

To try the package itself, install it into the same private extension
directory first, then start the editor with that profile:

```sh
code --user-data-dir "$profile/user" --extensions-dir "$profile/extensions" \
  --install-extension "$work/lyren-goals-0.1.0.vsix"
code --user-data-dir "$profile/user" --extensions-dir "$profile/extensions" \
  tests/dependent/proof.lyr
```

Expand **Lyren Goals** in the Explorer and check these, in order:

1. On the last `witness` (line 10), check that the goal lists `p`, `n` and
   `witness` and ends with `⊢ p n`. The description reads `v1 · checked`.
   Select the name in the tree. It should take you to 10:20. The `∀`
   on line 5 takes three UTF-8 bytes and one UTF-16 unit.
2. Type a space after `witness`. The description says `outdated` until
   the next answer and then shows the new version.
3. Open `tests/dependent/reject/proof.lyr` and put the cursor on the last
   `witness`. The view shows `E38 Declared result mismatch.` with
   `Expected p 1` and `Found p 0`, and a goal `⊢ p 1` under
   `p` and `witness : p 0`.
4. Open `tests/dependent/goals/scope.lyr` and put the cursor on the inner
   `x` in the last line. The outer binder shows as `x✝ : u32`.
5. Open an S0 program such as `lyren/compiler/examples/tree.lyr`. The view
   says that S0 source has no dependent goals.
6. Back in `tests/dependent/reject/proof.lyr`, move the cursor to line 1,
   then select the E38 item. The cursor moves to `witness` at 4:50.
7. Choose **Copy Goal** in the view's title bar and paste. The text reads
   `p : u32 -> type 0`, `witness : p 0` and `⊢ p 1` on three lines.
8. Edit the file, then select an item before the answer updates. Nothing
   moves and the status bar says that the answer is outdated.
9. In a new file `skip.lyr`, write `let a : type 0 := 7`, a blank line and
   `let b := | (x : u32) : u32 -> x`. On the last `x` the goal is
   `x : u32 ⊢ u32`, labeled `Goal`, with E38 and a **Skipped
   declarations** branch naming E38 at 1:19.
10. Replace that `x` with `a` and put the cursor on it. The goal stays
    `x : u32 ⊢ u32`, and E32 at 3:31 follows the branch, since `a` is
    rejected.

### Change the goal at the same cursor

In an unsaved copy of [the rejected proof](../../tests/dependent/reject/proof.lyr),
keep the cursor on the last `witness` after each edit. Change only the digits
in the last line. The positions stay fixed while the types change.

| Binder | Result | View |
| --- | --- | --- |
| `witness : p 0` | `p 0` | Checked, goal `p 0` |
| `witness : p 0` | `p 1` | E38, expected `p 1`, found `p 0` |
| `witness : p 1` | `p 1` | Checked, hypothesis and goal both use `p 1` |

Repeat the edits while a check is running. A reply to the first check
must never mark the second revision as checked. Reopen the final text in
another editor and compare the hypothesis, goal and verdict.

## Checks

[Suite 37](../../tests/compiler/evidence/README.md#the-vs-code-companion)
builds `goals.wasm` and the three files from this checkout twice and
requires identical bytes. It checks the budgets above, the module's
imports, the limits and settings the safety section names, and the
absence of webviews, processes, file access and configuration in the
scripts. It then packs the VSIX twice and reads it back with a ZIP reader
of its own, after checking the CRC against published values. No editor
and no JavaScript engine runs in CI. The extension needs the manual check
above in an editor.

## Limits

- Desktop editors only. The worker uses Node's worker threads, so the web
  editions of VS Code cannot load it.
- The view shows what the reporter knows: the checker's display of
  types, no span ends, and partial state after a rejection. The use of a
  rejected declaration is rejected too. See the
  [reporter's limits](../compiler/dependent/goals.md).
- Hypotheses have no source location to reveal, and Copy Goal copies the
  goal only, not the error or the name at the cursor.
