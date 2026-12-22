# Editor setup

`lr editor` lists the editors that it can connect to [lr lsp](../README.md).
`lr editor setup` installs the files that each editor needs.

```sh
lr editor
lr editor setup --dry-run
lr editor setup
lr editor setup neovim helix
```

Without names, setup selects the editors found in the current home. Names
select exactly those editors, even when they were not found.

| Editor | Found when one of these exists | Setup writes |
| --- | --- | --- |
| `neovim` | `$XDG_CONFIG_HOME/nvim`, `$XDG_DATA_HOME/nvim` | `$XDG_DATA_HOME/nvim/site/pack/lyren/start/lyren` |
| `vim` | `~/.vim`, `~/.vimrc`, `$XDG_CONFIG_HOME/vim/vimrc` | `~/.vim/pack/lyren/start/lyren` |
| `helix` | `$XDG_CONFIG_HOME/helix` | a block in `$XDG_CONFIG_HOME/helix/languages.toml` |
| `emacs` | `~/.emacs.d`, `~/.emacs`, `~/.emacs.el`, `$XDG_CONFIG_HOME/emacs` | `lyren/lyren-mode.el` and a block in the init file |

`XDG_CONFIG_HOME` defaults to `~/.config` and `XDG_DATA_HOME` to
`~/.local/share`. Setup follows each editor's own lookup order:

- Vim reads `$XDG_CONFIG_HOME/vim` only without `~/.vimrc` and
  `~/.vim/vimrc`. Setup then writes there instead of `~/.vim`.
- Emacs keeps `~/.emacs.d` when it, `~/.emacs` or `~/.emacs.el` exists, and
  otherwise uses `$XDG_CONFIG_HOME/emacs` once that exists. The init file is
  `~/.emacs.el`, then `~/.emacs`, then `init.el` in that directory.

## What works after setup

The Vim and Neovim packages contain `ftdetect/lyren.vim`,
`ftplugin/lyren.vim` and `syntax/lyren.vim`. They give `.lr` files the
`lyren` filetype, `//` comments for commenting commands, two-space
indentation and highlighting for reserved words, numerals, one-line
strings and comments.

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

The Helix block declares the `lyren` language for `.lr` files with `//`
comments, two-space indentation, `.config.lr` as root marker and `lr lsp`
as its language server. Helix 23.10 and later read this form. Helix
highlights only with a tree-sitter grammar, and there is no Lyren grammar,
so Lyren text stays unhighlighted in Helix.

The Emacs file defines `lyren-mode` with `//` comments, two-space
indentation and highlighting for reserved words and numerals, and selects
it for `.lr` files. With Emacs 29 or later it registers `lr lsp` with the
built-in Eglot client and starts Eglot in every Lyren buffer. Earlier
releases keep the mode without the server. The init block loads the mode
file by absolute path.

Setup supports no other editor yet. `lr editor` lists exactly the editors
above.

## How setup protects your files

- **Opt-in.** Only `lr editor setup` writes. No other command, build or
  server touches editor files.
- **Preview.** `--dry-run` prints the same plan and writes nothing.
- **Ownership.** Every file that setup creates begins with a line saying
  that `lr editor setup` wrote it. Setup replaces such a file only when that
  line matches. Any other file at that path stops the run.
- **Blocks in your files.** In `languages.toml` and the Emacs init file,
  setup owns only the lines from `>>> lr editor setup >>>` to
  `<<< lr editor setup <<<`. Every byte outside them stays as it was. A file
  without the block gets it appended after one blank line, completing a
  last line that lacks LF. Setup stops instead of guessing when a marker is
  missing, repeated or out of order. In `languages.toml` it also stops when
  the rest of the file already names `"lyren"` or `language-server.lyren`,
  or writes the `language` or `language-server` table inline, since Helix or
  TOML would reject a second definition. Setup does not edit a file over
  256 KiB.
- **Links and limits.** A symbolic link, a directory, an unreadable file or
  a file over 1 MiB at any target stops the run too. Setup reports every
  such target before any write, then `No files changed.`
- **Idempotence.** Running setup again reports each target as unchanged and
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
- **Pinned server.** Every generated server command is the absolute path of
  the packaged `lr` beside this tool. Neither `PATH` nor a project can
  substitute another program. Run setup again after moving the package.
  `lr lsp` itself never runs tasks, tests or user programs.

Keep your own entries outside the blocks. In `languages.toml`, a key below
the block would belong to the block's last table, so add new tables above
it. If a tool rewrites the init file, such as an Org configuration that
tangles it, run setup again afterwards.

`HOME` must be an absolute path without control bytes and at most 2048
bytes long. Setup ignores an XDG variable that is unset, empty, relative,
longer than 2048 bytes or contains a control byte, as the XDG base
directory specification requires for relative values.

To remove the integration, delete the `pack/lyren` directories, the Emacs
`lyren` directory and the lines between the markers, markers included.

## Implementation

The driver delegates `lr editor` to the `editor` program in its own
directory through the tool helper, which preserves the inherited
environment and the exit status. The packagers build that program from the
LRP4 process prefix and these files:

- [vim.lr](vim.lr) generates the Vim and Neovim files.
- [targets.lr](targets.lr) reads the environment, finds editors, names each
  target and observes it without following links.
- [blocks.lr](blocks.lr) places a block in a user's file.
- [helix.lr](helix.lr) and [emacs.lr](emacs.lr) generate their text.
- [setup.lr](setup.lr) parses arguments, plans every target, reports
  conflicts and writes.

The [native workspace fixture](../../cli/tests/workspace.lr) runs
[editor.lr](../../cli/tests/editor.lr) against the packaged `lr` in private
homes below its work directory. Each case starts `lr` through `env -i` with
an explicit `HOME`, compares the exit status and both streams, and reads
the files on disk. It covers detection, dry runs, creation, a second run,
an edited generated file, a user's file, a symbolic link, XDG directories,
missing and relative `HOME`, a broken manifest in the working directory,
`--ai`, a Helix block appended to and replaced inside a user's file, an
incomplete block, a user's own Lyren server, and Emacs with `~/.emacs` and
with only `$XDG_CONFIG_HOME/emacs`.
