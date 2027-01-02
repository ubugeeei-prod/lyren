# C0 core

C0 compiles the [bootstrap dialect](../../../.x/spec/s0/) and is itself written in full
Lyren. Its modules are the files of this directory. None of them reads, writes or stops a
program: a function gives back what it found, and the first refusal stays in the arena.
[host.lyr](../host.lyr) makes a program of them. That file is S0, as are its entry
[b0_entry.lyr](../b0_entry.lyr) and the tools that append another one.

C0 cannot read its own source, so the modules have their
[S0 in the repository](../../pinned/). The [tools of a boot](../../../modules/) write that
S0 from the files here, C0 compiles it to `compiler.b0`, and this image is the C0 that the
next boot starts with. `./x boot` and `./x pins` check both steps byte for byte.

| Source | Responsibility |
| --- | --- |
| [layout.lyr](layout.lyr) | Where C0 keeps its state, and with it the limits of a unit |
| [arena.lyr](arena.lyr) | Words, octets and refusals in the arena |
| [types.lyr](types.lyr) | Types as numbers, interned products and lists |
| [image.lyr](image.lyr) | B0 instructions, the count of the stack and frames |
| [runtime.lyr](runtime.lyr) | The helpers at the start of every image |
| [locals.lyr](locals.lyr) | Names and slots of the open function |
| [primitives.lyr](primitives.lyr) | The words of S0, byte literals and records |
| [patterns.lyr](patterns.lyr) | Patterns and the slots that they name |
| [annotations.lyr](annotations.lyr) | Written types and the inputs of a clause |
| [clauses.lyr](clauses.lyr) | Clause groups and what they cover |
| [signatures.lyr](signatures.lyr) | The headers of all declarations |
| [blocks.lyr](blocks.lyr) | The signs of steps on lines of their own |
| [calls.lyr](calls.lyr) | Calls, uses of values and tail calls |
| [variants.lyr](variants.lyr) | Arms and the fields of a payload |
| [expressions.lyr](expressions.lyr) | Expressions, matches and sequences |
| [definitions.lyr](definitions.lyr) | The body of each declaration and the order of values |
| [emit.lyr](emit.lyr) | Reachability and relocation |
| [lexer.lyr](lexer.lyr) | Tokens and their offsets in the source |
| [modules.lyr](modules.lyr) | Modules of a joined unit and their imports |
| [analysis.lyr](analysis.lyr) | The passes over one unit |

[core.files](../core.files) lists them for [join.sh](../../../../.x/join.sh) in the order
of the functions in the image, with the host behind them. A tool puts its own entry
behind the list.

## Rebuild the compiler

[b0_entry.lyr](../b0_entry.lyr) behind the core translates [S0](../../../.x/spec/s0/) to a
B0 image. From the root of the repository in Bash on Linux x86-64, translate the
[initial image](compiler.b0) with the [fixed lowerer](../../b0/native/#first-boot-on-linux).
Compare two successive generations and execute the example. `join.sh` takes the S0 of the
modules from `pinned`. The fixed lowerer does not know the
[routines](calling-convention.md#runtime) that C0 writes today, so its programs take about
eight times the instructions of those that
[the lowerer of the tree](../../../compiler/backends/native/) makes.
`.x/first_stage.sh` builds the tools of a boot with that one.

```bash
set -e
work=$(mktemp -d) c=lyren/bootstrap/c0
seed=lyren/bootstrap/b0/native/linux0.static
bash .x/join.sh "$c"/{core.files,b0_entry.lyr} > "$work/c0.lyr"
"$seed" < "$c/core/compiler.b0" > "$work/c0"
chmod 700 "$work/c0"
"$work/c0" < "$work/c0.lyr" > "$work/c0.b0"
cmp "$c/core/compiler.b0" "$work/c0.b0"
"$seed" < "$work/c0.b0" > "$work/next"
chmod 700 "$work/next"
"$work/next" < "$work/c0.lyr" > "$work/next.b0"
cmp "$c/core/compiler.b0" "$work/next.b0"
"$work/next" < lyren/compiler/examples/example.lyr > "$work/example.b0"
"$seed" < "$work/example.b0" > "$work/example"
chmod 700 "$work/example"
"$work/example"
```

Expect A followed by a newline. Discard partial output on failure.

## Change the compiler

Edit a module and write its S0 with the install of the last boot. Then let the old image
compile the new C0, and that one compile itself:

```bash
set -e
work=$(mktemp -d) c=lyren/bootstrap/c0
"$(cat .work/boot-path)" exec --native .x/ci/pins.lyr -- write
bash .x/first_stage.sh "$work"
bash .x/join.sh "$c"/{core.files,b0_entry.lyr} > "$work/c0.lyr"
"$work/c0" < "$work/c0.lyr" > "$work/first.b0"
"$work/filter" < "$work/first.b0" > "$work/next"
chmod 700 "$work/next"
"$work/next" < "$work/c0.lyr" > "$work/second.b0"
cp "$work/second.b0" "$c/core/compiler.b0"
```

Repeat this until the image stays the same. Put its digest into
[linux.sha256](../../b0/native/linux.sha256) and
[boot_inputs.lyr](../../../../site/tools/boot_inputs.lyr), then run `./x boot`. Last,
`./x pins` lowers every module with tools that the new C0 has compiled and compares the S0.

The source uses only what [`next_module`](../../../modules/README.md#what-it-writes) can
write as S0. Its state is one buffer, which every function borrows. A function that
writes to it has the effect `state`, and one that calls itself has `diverge`.

## Scope

Typed clauses infer results in declaration order. Explicit signatures allow forward and recursive calls. See [revision 7](../../../.x/spec/s0/#uniform-definitions-in-revision-7) for nominal wrappers, aliases and examples.
`link_modules` resolves [modules and imports](../../../.x/spec/s0/modules.md)
between the lexer and the parser and removes their headers, so later
passes see one unit. A unit without headers skips the pass. Otherwise
each top-level name takes a second row of the symbol table and each path one.
While declaring names, the search for a free row resumes at the latest
alias of that spelling. No row becomes free during declaration, so all
the searches for one spelling together make at most one trip around the table.
[Phase 40 of suite 65](../../../../tests/compiler/native/README.md#coverage-and-failure-diagnosis)
checks wraparound and exhaustion in both layouts.

C0 knows the words of S0 by itself, so no unit holds a source for the
[modules that declare them](../../../.x/spec/s0/modules.md#the-words-of-the-language).
`words_at` gives the words of such a module as a set of bits, one for each token kind,
and `import_words` checks the names of an import against it.

A [computed value](../../../.x/spec/s0/#computed-values) compiles to a function
without inputs, which `computed` calls at each use. The
[default of a field](../../../.x/spec/s0/#default-values-of-fields) is one without
a name. `use_value` records which value uses which, and `settle_all` visits
these rows once after the last definition to reject a cycle.
The type of a [list](../../../.x/spec/s0/#lists) is the interned product of
bytes and its item, moved by `list_types`.
`joined` gives the type that two values share when one holds an empty list.
Operators follow [their precedence](../../../.x/spec/s0/#pipelines-and-operator-precedence)
and a pipe passes its left value as the last input. `pipeline` compiles the
left side first and leaves its type in `at_piped` for the call that takes it.
`block` compiles the steps of a [sequence](../../../.x/spec/s0/#unit-and-sequences)
in a loop, so they do not count as depth. The type `()` is 5 and has no words.
A [block](../../../.x/spec/s0/blocks.md) leaves the signs of a sequence out. The
lexer draws them into its rows while it reads: a `;` where a step begins and a
`)` where the block ends, both at the end of the line before, and a `(` with the
second step, at the first token of the block. No later stage knows of blocks.
A body of one step gets no signs, so its image is that of the step alone.
The compiler checks u32, bool, bytes, (), nested products with
scalar or nominal fields, local bindings, unsigned operations and exhaustive
boolean and nominal matches. All arms must produce the same type. After an arrow the
two arms delimit a boolean match, so grouping is optional there. The
compiler jumps where a [call is in tail
position](calling-convention.md#calls-in-tail-position), also to another function. Any
other call takes a
[frame](calling-convention.md#frames) with the slots that its function needs, at
most 62. A small function is [copied](calling-convention.md#copies-of-small-functions)
to its calls and takes none. A byte region occupies two slots. Region bounds are
checked before access.

A sum can have up to 128 variants. An enumeration, a sum whose variants are
all bare names, takes one word for the tag. Any other sum takes two, the tag
and either an inline scalar or a pointer to its arena payload. A match tests
the tag in every arm but the last, so one over two bare names compiles to the
[same image](../../../../tests/compiler/semantics/programs/switch.lyr) as one
over a bool.
Forward and mutual recursion are supported. [Tree traversal](../../../compiler/examples/tree.lyr)
demonstrates a shared subtree. [Labels](../../../.x/spec/s0/#labeled-products)
are part of a product's type and take no space: `components` reads types and
values alike and interns each labeled field as its label and type. Products are interned by their ordered
fields (2,048 distinct shapes) and flattened into at most 62 words.
Primitive names are reserved. Program input is limited to 135,167 source bytes,
37,498 nonterminal tokens, 2,048 interned names, bounded expression depth
and 47,872 output instructions. Resource exhaustion can still trap.
A byte literal takes two instructions for each four bytes, five or fewer
for each byte left over and six around them. The runtime's word writer
passes the bytes through the address 12.
While it emits a function, C0 counts the words that each instruction leaves on the
stack. `emit` keeps the count beside the number of instructions, `zero_jump` and
`land` carry it over branches, and `call_helper` and `direct` know what a call
takes and leaves. `leave` turns the largest counts and the number of slots into the
size of the frame.
The runtime reserves 64 KiB for its frames and the rest of the
[memory](../../../.x/spec/s0/#memory) for an invocation arena. `unit_start`
reads the header that asks for more than one MiB before the lexer starts and
leaves the number in the magic word of the image, where `memory_end` finds it.
Frames do not escape a call.

## Units with more tokens

Every limit above comes from the places in layout.lyr. The arena leaves no
room to raise one of them alone. The file [layout.wide.lyr](layout.wide.lyr) and the
[header](../memory.lyr) in front of it ask for 14 MiB of memory. That compiler reads
2,883,583 source bytes, 585,982 tokens and 16,384 interned names and emits up to 653,000
instructions. Lyren's filters need 1.1 to 1.4 for each token, so either can run out
first. Not every tool takes an image of that [length](../../b0/README.md#length).
[wide.files](../wide.files) lists it. The seed refuses an image that
asks for more than 1 MiB, so build the lowerer of this tree before it:

```bash
native=lyren/compiler/backends/native
cat "$native"/{linux_x64,lower_entry}.lyr | "$work/c0" | "$seed" > "$work/lower"
chmod 700 "$work/lower"
bash .x/join.sh lyren/bootstrap/c0/{wide.files,b0_entry.lyr} > "$work/c0_wide.lyr"
"$work/c0" < "$work/c0_wide.lyr" | "$work/lower" > "$work/c0_wide"
```

It accepts the same language and writes the same image for a unit that both
read. lyr carries it as `c0_wide` for
[the targets that it builds](../../../build/README.md#limits-of-a-target). The
workspace builder uses it for every packaged filter but `lower`, the
conformance replay for its filters and the native suites through
`compile_wide`. The binder that the builder makes has the same layout, so the
processes `lyr`, `lsp` and `editor` have these limits as well. Give a new
place a name in both files.

## Output and diagnostics

The compiler buffers code before writing an image. A recognized rejection
writes E followed by a decimal reason, @, a byte offset and LF to stdout,
then intentionally stops via a byte trap. B0 has no separate exit instruction
with a status argument. A trap without the diagnostic is a compiler failure.
The harness checks the diagnostic separately from the status. Reasons 1–6
cover source size, invalid bytes, symbols, literal overflow, tokens and image
size. Reason 8 is a `==` and reason 9 a `=` where a binding needs `:=`.
Reasons 10–22 cover expected token, type mismatch, product shape, type name,
identifier, duplicate declaration, frame size, a name twice in one clause head or
pattern, arm, unknown name,
depth, expression and missing entry. Reasons 23–25 cover variant count, arm
name and duplicate arm. Reason 46 is a `main` whose input or result is neither
u32 nor `()`, at its name. Reason 64 is a step of a sequence that does not give
`()`, and reason 65 a line of a block that stands at the column of no step.
The dependent stage has 30 to 49 and shares 46.
Parser positions refer to the current lookahead. A size error may report
offset zero.

## Origin of the starting image

The first 29,284-byte image came from a temporary Rust transcription of
the grouped Lyren compiler, evaluated with wrapping u32 arithmetic. That
one-time host tool is not part of this checkout. The resulting image
compiled a version accepting bare matches. That version compiled its own
rewritten source, followed by the input validation and binding changes.
The resulting 29,774-byte image compiled the nominal sum extension. That
35,519-byte compiler compiled structural products. Each generation is checked against its own source. Rebuilding
requires this image or an independent implementation of the subset.

When the core moved to full Lyren, the C0 before it built the tools that write its S0.
That C0 compiled this S0 to an image which then reproduced itself. So the new image comes
from the old one as all others do.

Two identical builds check reproducibility. They cannot detect a mistake
shared by the transcription and the image. Nobody has made an
independent translation of this image, and no person has reviewed it. The test harness also compiles the [original
digit, decimal and word-packing probes](../../../../tests/bootstrap/c0/) and checks their observable results.

## Extended arithmetic replay

The [native differential runner](../../../../tests/compiler/differential/)
checks each generated program against an arithmetic observation and a
malformed neighbor against a diagnostic class and byte offset. The first
and rebuilt compiler must produce identical bytes for both inputs. The
cases cover depth 1–4, both line endings and all four result bytes.

The [full Lyren model](../../../../tests/compiler/differential/seeds/seeds.lyr)
reads decimal seeds, computes the inclusive range and supplies one draw
per leaf and operation. A zero divisor selects equality without consuming
another draw. The [renderer](../../../../tests/compiler/differential/generate.lyr)
gives each malformed neighbor an exact expected offset. E4 points at the
overflowing final digit, E19 at the start of `missing`, and E10 and E11 at
the end of the input. The runner also checks carries across a word boundary,
the largest seed and an overflowing interval before starting the workers.

On Linux x86-64, run from a fresh checkout as in
[the differential job](../../../../.github/workflows/differential.yml).
Use the plain lowerer to make the first compiler, since the runner compares
it byte for byte with the generation it builds using that same lowerer.
Join the runner so its full module is lowered before binding.

```bash
set -eo pipefail
c=lyren/bootstrap/c0
bash .x/first_stage.sh .
./lower < "$c/core/compiler.b0" > plain_c0
chmod 700 plain_c0
bash .x/join.sh tests/compiler/differential/replay.lyr | ./bind | ./link > differential
chmod 700 differential
work=$(mktemp -d)
bash .x/join.sh "$c"/{core.files,b0_entry.lyr} > "$work/compiler.lyr"
./differential "$work" ./plain_c0 ./lower 0 64 1
```

The last three arguments are the first seed, case count and maximum
workers. To reproduce a failure pass the reported seed followed by
`1 1`. The generator uses the high word after multiplying the unsigned
64-bit state by 6364136223846793005 and adding one modulo 2^64.
The upper half includes the carry from the lower 32-bit product.

For the recursive payload extension, the product compiler first built
the extended compiler with the old runtime. That image rebuilt the same
source with the new payload helpers. The next two generations agree.
The change in the embedded runtime is expected at the first rebuild.

The runner forks a batch at a time, sharing one immutable rebuilt compiler.
The [workflow](../../../../.github/workflows/differential.yml) uses the
available processors up to the runner's limit of 64 workers. Each push to
main runs 512 pairs. Dispatch S0 differential replay with a starting seed
for 8,192 pairs. A failing seed replays unchanged with a single worker.

See the [C0 calling convention](calling-convention.md) for argument order, layouts, tail calls and frame limits.

## Counting the compiler's work

[spec.lyr](../spec.lyr) is a suite that compiles a program in its own memory and
runs the image. With `--profile` it shows which functions of the compiler
that program enters, exactly and the same on every host.

```
$ lyr test --profile //bootstrap:spec
ok compiles a program that counts the ways to make change
1 passed
entries 11019
runner 39
hot 3120 of 11019 word lyren/bootstrap/c0/core/arena.lyr:24:11
hot 1885 of 11019 put_word lyren/bootstrap/c0/core/arena.lyr:40:11
...
```

The machine that runs the image is one function that loops, so it counts
once. To count a whole build of C0, give its sources to `lyr profile` both
as the program and as its input. Run this in Bash from the repository root
with `lyr` on PATH. The [join script](../../../../.x/join.sh) removes the
individual files' imports. Put the imports of the whole program at the top
and select S0 explicitly because the temporary file is outside the workspace.

```bash
set -e
c=lyren/bootstrap/c0 work=$(mktemp -d)
cat > "$work/c0.lyr" <<'EOF'
let env.core.bool.(bool, false, true)
let env.core.num.(u32)
let env.s0.io.(read, write)
let env.s0.mem.(alloc, bytes, get, get4, put, put4, size)
EOF
bash .x/join.sh "$c"/{core.files,b0_entry.lyr} >> "$work/c0.lyr"
lyr profile --dialect s0 "$work/c0.lyr" "$work/c0.b0" < "$work/c0.lyr"
cmp "$work/c0.b0" "$c/core/compiler.b0"
```

The report ends with `run completed` and `cmp` prints nothing.

## Checking a fragment

For `//compiler:check`, join [core.files](../core.files) and
[check_entry.lyr](../../../compiler/check_entry.lyr) and compile
the result with `compiler.b0`. It accepts one or
more complete declarations, including forward references, without requiring
an entry point. A `main` that is there must be able to start (E46). It performs
the same name resolution, type checks and layout checks as executable mode, but
never emits an image or runs user code. An accepted input produces no output.
The same error protocol applies. An extra closing parenthesis is diagnosed during
delimiter scanning (E10) before expression parsing. Nesting over 64 parentheses
reports E20.

Revision 3 decodes byte literals in the consumed part of the input buffer.
Token positions still refer to the original source. E7 denotes a bad escape,
nonprintable literal byte or missing closing quote. Literal expansion counts
against the ordinary instruction and allocation limits. The revision 2
image compiled the updated sources unchanged and the next rebuild produced
the same image.

The revision 3 image built revision 4 using only the earlier syntax.
The next generation produced identical bytes. Flat products have the
same right-associated representation and calling convention.

## Reachability and library images

C0 checks every definition before removing code. Executables retain main
and all functions reachable through direct calls, including recursive
groups. The pass preserves declaration order and rewrites absolute call
and branch targets. It always retains the shared runtime. This works at
function granularity. A call in an untaken arm still retains its callee.
The instruction limit applies before compaction.

For `//compiler:lib`, compile [core.files](../core.files) followed by
[library_entry.lyr](../../../compiler/library_entry.lyr). Supply one implementation identifier per line, a blank
line, then the source. All lines use LF. Empty exports are allowed.
At most 8192 entries and 32768 prefix bytes including the blank line fit.
Unknown exports and non-functions produce E26 at a prefix byte offset. So
does a name whose rows name several input types, which has no single entry.
Source diagnostics remain relative to the start of the source.

The driver writes a decimal instruction index and LF for each requested
name in input order, then a blank line and a B0 image. The consumer
retains names, aliases and signatures separately. Only requested names
have table entries. Their private callees remain internal. The image
initializes the runtime and halts when launched alone. It never invokes
main implicitly. Tests call each relocated entry via the B0 calling
convention and compare images with and without dead recursive functions.
