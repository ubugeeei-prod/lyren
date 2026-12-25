# Workspace visibility fixtures

These cases hold for a unit without imports. The interface filter is
`lyren/build/interfaces.lyr` with the modules below `lyren/build/interfaces/`
that it imports. Build `fixtures.lyr` on its own.

Keep the mode byte and pass the plan rows in dependency order. After
removing the workspace filename, each row starts with the unit ID and
package ID. The direct edges come next, each as `@` and a unit ID. The final field
is a TAB and a percent sign followed by the validated package-relative
source path, for example `%c0/core/image.lyr`. Keep the metadata LF, decimal
source byte count, LF and source bytes. Older rows without a path use the
package root. Use the metadata plan for all workspace
builds, including those of a single file.

An explicit scope activates module privacy for its whole package in the plan.
Library output starts with the names of the public functions in declaration
order, one to a line, and an empty line. The source still contains the scopes for
C0.

## Native replay

From the repository root, set `tools` to the directory of the
[native Mac tools](../../../../lyren/build/native_darwin.md#build-a-mac-program)
and `D` to a private temporary directory. Prepare the two inputs.

```sh
bash .x/join.sh lyren/build/interfaces.lyr > "$D/interfaces.lyr"
cat tests/compiler/visibility/link/fixtures.lyr > "$D/fixtures.lyr"
```

On arm64 macOS run these commands with `name=interfaces` and again with
`name=fixtures`.

```sh
"$tools/compiler" < "$D/$name.lyr" > "$D/$name.b0"
"$tools/lower" < "$D/$name.b0" > "$D/$name.o"
/usr/bin/ld -arch arm64 -platform_version macos 13.0 13.0 \
  -syslibroot "$(/usr/bin/xcrun --sdk macosx --show-sdk-path)" \
  -lSystem -o "$D/$name" "$D/$name.o"
```

Use the digits 0 and 1 and each letter A through U and a through x as
`id`. The fixture generator
takes two bytes. I selects the request and O selects expected stdout.
Check the filter exit code independently, even when stdout matches.
Uppercase cases require 0. The other cases require 1 and one line, which is
the unit ID, a TAB, the code, `@` and the offset of the name in the unit. `lyren`
finds the file by the ID and reports the place there.

```sh
printf 'I%s' "$id" | "$D/fixtures" > "$D/in"
printf 'O%s' "$id" | "$D/fixtures" > "$D/expected"
"$D/interfaces" < "$D/in" > "$D/actual"
printf 'filter exit %d\n' "$?"
cmp "$D/expected" "$D/actual"
```

| Cases | Contract |
| --- | --- |
| A–B | The public functions of a library in declaration order |
| C–J | Direct import, sibling privacy, each scope and legacy visibility |
| K–L | A plan without paths, strings and comments |
| M–P | Restricted library, root order, ordinary names, CRLF and same package |
| Q–S | A public value and the constructors of a scoped sum |
| T–U | A block, whose steps are no declarations, and a type on two lines, which is none |
| 0–1 | A constructor of an unmarked sum and one outside its ancestor |
| a–h | Module and package boundaries, absent and transitive edges |
| i | Root underflow |
| j–t | Invalid scopes, token boundaries, placement and duplicate marks |
| u–x | Missing declaration, a dependency's unmarked values and a local binding |
