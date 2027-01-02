## Reference

Read what you need from the repository snapshot, as you would for a new
language. Good places are `lyren/build/commands.md`, `lyren/std/*.md` and
programs under `tests/cli/` and `lyren/std/`. S0 is a different dialect.
Use only the following commands for reference material. The last two limit
output to 60 matches. Every request returns at most 120 lines of 160 bytes.

- `./read file PATH [FIRST [LAST]]` reads lines starting at 1 by default.
- `./read list DIRECTORY` lists tracked files below a directory.
- `./read find WORD DIRECTORY` finds a literal in files below a directory.
