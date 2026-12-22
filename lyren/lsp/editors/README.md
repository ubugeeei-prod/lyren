# Editor setup

`lr editor` lists the editors that it can connect to [lr lsp](../README.md).
`lr editor setup` installs the files that each editor needs.

```sh
lr editor
lr editor setup --dry-run
lr editor setup
lr editor setup neovim vim
```

Without names, setup selects the editors found in the current home. Names
select exactly those editors, even when they were not found.

| Editor | Found when one of these exists | Setup writes |
| --- | --- | --- |
| `neovim` | `$XDG_CONFIG_HOME/nvim`, `$XDG_DATA_HOME/nvim` | `$XDG_DATA_HOME/nvim/site/pack/lyren/start/lyren` |
| `vim` | `~/.vim`, `~/.vimrc`, `$XDG_CONFIG_HOME/vim/vimrc` | `~/.vim/pack/lyren/start/lyren` |

`XDG_CONFIG_HOME` defaults to `~/.config` and `XDG_DATA_HOME` to
`~/.local/share`. Vim reads its XDG directory only without `~/.vimrc` and
`~/.vim/vimrc`, so setup then writes below `$XDG_CONFIG_HOME/vim` instead.

## What works after setup

Both packages contain `ftdetect/lyren.vim`, `ftplugin/lyren.vim` and
`syntax/lyren.vim`. They give `.lr` files the `lyren` filetype, `//`
comments for commenting commands, two-space indentation and highlighting
for reserved words, numerals, one-line strings and comments.

The Neovim package adds `lsp/lyren.lua` and `plugin/lyren.lua`. Neovim 0.11
and later start `lr lsp` for every Lyren buffer, with the nearest
`.config.lr` or `.git` directory as root. The server publishes diagnostics,
answers hover requests (`K`), completes math mnemonics such as `\forall`
through the omnifunc that Neovim sets (`<C-x><C-o>`) and formats a whole
document (`:lua vim.lsp.buf.format()`). It offers no rename or semantic
highlighting yet. To keep the files but not start the server, call
`vim.lsp.enable('lyren', false)` in your configuration.

Vim has no built-in LSP client. Setup installs no client plugin, so Vim
gets the filetype, comment settings and highlighting only.

Setup supports no other editor yet. `lr editor` lists exactly the editors
above.

## How setup protects your files

- **Opt-in.** Only `lr editor setup` writes. No other command, build or
  server touches editor files.
- **Preview.** `--dry-run` prints the same plan and writes nothing.
- **Ownership.** Every generated file begins with a line saying that
  `lr editor setup` wrote it. Setup replaces a file only when that line
  matches. Any other file, a symbolic link, a directory, an unreadable file
  or a file over 1 MiB at a target stops the run before any write. Setup
  reports every such target, then `No files changed.`
- **Idempotence.** Running setup again reports each file as unchanged and
  writes nothing.
- **Order of writes.** Setup first creates the missing directories with
  `/bin/mkdir -p`. It then writes each file completely to `NAME.lr-new`
  without following a link and renames it over the target with
  `/bin/mv -f`. If a write fails after an earlier rename, the rows already
  printed list every changed file.
- **No project access.** Setup reads `HOME`, `XDG_CONFIG_HOME` and
  `XDG_DATA_HOME` with `/usr/bin/printenv`. It checks for editor
  directories with `/bin/test -e`, which follows links. It never reads the
  working directory or a workspace manifest. It neither starts an editor
  nor downloads anything.
- **Pinned server.** The generated Neovim configuration starts the absolute
  path of the packaged `lr` beside this tool. Neither `PATH` nor a project
  can substitute another program. Run setup again after moving the package.
  `lr lsp` itself never runs tasks, tests or user programs.

`HOME` must be an absolute path without control bytes and at most 2048
bytes long. Setup ignores an XDG variable that is unset, empty, relative,
longer than 2048 bytes or contains a control byte, as the XDG base
directory specification requires for relative values. To remove the
integration, delete the `pack/lyren` directory that setup created.

## Implementation

The driver delegates `lr editor` to the `editor` program in its own
directory through the tool helper, which preserves the inherited
environment and the exit status. The packagers build that program from the
LRP4 process prefix, [vim.lr](vim.lr), [targets.lr](targets.lr) and
[setup.lr](setup.lr). `vim.lr` generates the file contents. `targets.lr`
reads the environment, finds editors and observes each target without
following links. `setup.lr` parses arguments, plans every target, reports
conflicts and writes.

The [native workspace fixture](../../cli/tests/workspace.lr) runs
[editor.lr](../../cli/tests/editor.lr) against the packaged `lr` in private
homes below its work directory. Each case starts `lr` through `env -i` with
an explicit `HOME`, compares the exit status and both streams, and reads
the files on disk. It covers detection, dry runs, creation, a second run,
an edited generated file, a user's file, a symbolic link, XDG directories,
missing and relative `HOME`, a broken manifest in the working directory and
`--ai`.
