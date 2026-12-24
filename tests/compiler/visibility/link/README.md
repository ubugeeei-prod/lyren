# Workspace visibility fixtures

These cases hold for a unit without imports. The files `input.lyr`,
`scan.lyr`, `modules.lyr`, `single.lyr` and `places.lyr` in
`lyren/build/interfaces/` and then `lyren/build/interfaces.lyr` form the
interface filter, as in the package of `lyren/build`. Build `fixtures.lyr` on
its own.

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

From the repository root, set `T` to the native tool directory and `D` to
a private temporary directory. Prepare the two inputs.

```sh
bash .x/join.sh lyren/build/interfaces/{input,scan,modules,single,places}.lyr \
  lyren/build/interfaces.lyr \
  > "$D/interfaces.lyr"
cat tests/compiler/visibility/link/fixtures.lyr > "$D/fixtures.lyr"
```

On arm64 macOS run these commands with `name=interfaces` and again with
`name=fixtures`. Check that lint emits nothing.

```sh
"$T/readability/lint" < "$D/$name.lyr"
"$T/clauses/c0" < "$D/$name.lyr" > "$D/$name.b0"
"$T/seed/lower" < "$D/$name.b0" > "$D/$name.o"
/usr/bin/ld -arch arm64 -platform_version macos 13.0 13.0 \
  -syslibroot "$(/usr/bin/xcrun --sdk macosx --show-sdk-path)" \
  -lSystem -o "$D/$name" "$D/$name.o"
```

Use the digits 0 and 1 and each letter A through S and a through w as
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
| 0–1 | A constructor of an unmarked sum and one outside its ancestor |
| a–h | Module and package boundaries, absent and transitive edges |
| i | Root underflow |
| j–t | Invalid scopes, token boundaries, placement and duplicate marks |
| u–w | Missing declaration, a dependency's unmarked value and a local binding |
