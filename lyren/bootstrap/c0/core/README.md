# C0 core

The nine files below form one compilation unit. Their order in
[the bootstrap package](../../.config.lyr) fixes the order of emitted
functions, including forward calls between expressions and clauses.

| Source | Responsibility |
| --- | --- |
| [layout.lyr](layout.lyr) | Where C0 keeps its state, and with it the limits of a unit |
| [lexer.lyr](lexer.lyr) | Arena access, source offsets, diagnostics, tokenization and the signs of blocks |
| [modules.lyr](modules.lyr) | Modules of a joined unit and their imports |
| [image.lyr](image.lyr) | B0 instructions, frame slots and runtime support |
| [signatures.lyr](signatures.lyr) | Types, function headers and local bindings |
| [expressions.lyr](expressions.lyr) | Calls, expressions and whole-unit analysis |
| [variants.lyr](variants.lyr) | Nominal types, constructors, guards and match arms |
| [emit.lyr](emit.lyr) | Field layout, entry points, reachability and relocation |
| [clauses.lyr](clauses.lyr) | Clause groups, coverage checks, static dispatch and product patterns |

## Rebuild the compiler

Append [b0_entry.lyr](b0_entry.lyr) to the core to translate [S0](../../../.x/spec/s0/)
to a B0 image. From this directory in Bash on Linux x86-64, translate the
[initial image](compiler.b0) with the [fixed lowerer](../../b0/native/#first-boot-on-linux).
Compare two successive generations and execute the example. With its comments the
core is longer than a program that C0 reads, so drop the lines that hold nothing
else. The fixed lowerer does not know the [routines](calling-convention.md#runtime)
that C0 writes today, so its programs take about eight times the instructions of
those that [the lowerer of the tree](../../../compiler/backends/native/) makes.
`.x/first_stage.sh` builds the tools of a boot with that one.

```
set -e
work=$(mktemp -d)
seed=../../b0/native/linux0.static
sed '/^[[:space:]]*\/\//d' {layout,lexer,modules,image,signatures,expressions,variants,emit,clauses}.lyr b0_entry.lyr > "$work/c0.lyr"
"$seed" < compiler.b0 > "$work/c0"
chmod 700 "$work/c0"
"$work/c0" < "$work/c0.lyr" > "$work/c0.b0"
cmp compiler.b0 "$work/c0.b0"
"$seed" < "$work/c0.b0" > "$work/next"
chmod 700 "$work/next"
"$work/next" < "$work/c0.lyr" > "$work/next.b0"
cmp compiler.b0 "$work/next.b0"
"$work/next" < ../../../compiler/examples/example.lyr > "$work/example.b0"
"$seed" < "$work/example.b0" > "$work/example"
chmod 700 "$work/example"
"$work/example"
```

Expect A followed by a newline. Discard partial output on failure.

## Scope

Typed clauses infer results in declaration order. Explicit signatures allow forward and recursive calls. See [revision 7](../../../.x/spec/s0/#uniform-definitions-in-revision-7) for nominal wrappers, aliases and examples.
`link_modules` resolves [modules and imports](../../../.x/spec/s0/#modules-and-imports)
between the lexer and the parser and removes their headers, so later
passes see one unit. A unit without headers skips the pass. In any other
each top-level name takes a second row of the symbol table and each path one,
and the pass adds about a sixth to the steps of the compiler.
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
Primitive names are reserved. Program input is limited to 122,879 source bytes,
33,097 nonterminal tokens, 4,096 interned names, bounded expression depth
and 51,136 output instructions. Resource exhaustion can still trap.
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
room to raise one of them alone. The file [layout_wide.lyr](layout_wide.lyr)
asks for 8 MiB of memory. It reads 1,310,719 source bytes, 327,678 tokens and
16,384 interned names and emits up to 455,000 instructions. The next
dialect's filters need 1.1 to 1.4 for each token, so they run out of tokens
first. Not every tool takes an image of that [length](../../b0/README.md#length).
Build that compiler from the same core and entry. The seed refuses an image that
asks for more than 1 MiB, so build the lowerer of this tree before it:

```bash
native=../../../compiler/backends/native
cat "$native"/{linux_x64,lower_entry}.lyr | "$work/c0" | "$seed" > "$work/lower"
chmod 700 "$work/lower"
sed '/^[[:space:]]*\/\//d' {layout_wide,lexer,modules,image,signatures,expressions,variants,emit,clauses}.lyr \
  b0_entry.lyr > "$work/c0_wide.lyr"
"$work/c0" < "$work/c0_wide.lyr" | "$work/lower" > "$work/c0_wide"
```

It accepts the same language and writes the same image for a unit that both
read. lyren carries it as `c0_wide` for
[the targets that it builds](../../../build/README.md#limits-of-a-target). The
workspace builder uses it for every packaged filter but `trim` and `lower`, the
conformance replay for its filters and the native suites through
`compile_wide`. The binder that the builder makes has the same layout, so the
processes `lyren`, `lsp` and `editor` have these limits as well. Give a new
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
identifier, duplicate declaration, frame size, shadowing, arm, unknown name,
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

Two identical builds check reproducibility. They cannot detect a mistake
shared by the transcription and the image. An independent translation and
review remain open under #8. The test harness also compiles the [original
digit, decimal and word-packing probes](../../../../tests/bootstrap/c0/) and checks their observable results.

## Extended arithmetic replay

The [native differential runner](../../../../tests/compiler/differential/)
checks each generated program against an arithmetic observation and a
malformed neighbor against a diagnostic class and byte offset. The first
and rebuilt compiler must produce identical bytes for both inputs. The
cases cover depth 1–4, both line endings and all four result bytes.

Build the binder, linker and C0 using the [native replay steps](../../../../tests/compiler/native/#build).
From the root with the same variables, build the differential runner.

```
cat "$N/process.lyr" "$N/host_process.lyr" "$H/host.lyr" \
  "$T/run.lyr" "$T/elf.lyr" tests/compiler/differential/generate.lyr \
  tests/compiler/differential/replay.lyr > "$BUILD/differential.lyr"
"$BUILD/bind" < "$BUILD/differential.lyr" > "$BUILD/differential.lrp"
"$BUILD/link" < "$BUILD/differential.lrp" > "$BUILD/differential"
chmod 700 "$BUILD/differential"
work=$(mktemp -d)
sed '/^[[:space:]]*\/\//d' "$C"/{layout,lexer,modules,image,signatures,expressions,variants,emit,clauses}.lyr "$C/b0_entry.lyr" > "$work/compiler.lyr"
"$BUILD/differential" "$work" "$BUILD/c0" "$LOWER0" 0 64 1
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

LYREN_JOBS selects up to 64 workers. The runner forks a batch at a time,
sharing one immutable rebuilt compiler. The main
workflow runs 512 pairs on 16 cores when bootstrap or Lyren tooling changes.
Dispatch S0 differential replay with a starting seed for 8,192 pairs on
32 cores. A failing seed replays unchanged with a single worker.

See the [C0 calling convention](calling-convention.md) for argument order, layouts, tail calls and frame limits.

## Counting the compiler's work

[spec.lyr](spec.lyr) is a suite that compiles a program in its own memory and
runs the image. With `--profile` it shows which functions of the compiler
that program enters, exactly and the same on every host.

```
$ lyren test --profile //bootstrap:spec
ok compiles a program that counts the ways to make change
1 passed
entries 6139
runner 39
hot 2082 of 6139 save lyren/bootstrap/c0/core/lexer.lyr:6:14
hot 514 of 6139 peek lyren/bootstrap/c0/core/signatures.lyr:5:5
...
```

The machine that runs the image is one function that loops, so it counts
once. To count a whole build of C0, give its sources to `lyren profile` both
as the program and as its input.

```bash
c=lyren/bootstrap/c0/core work=$(mktemp -d)
sed '/^[[:space:]]*\/\//d' "$c"/{layout,lexer,modules,image,signatures,expressions,variants,emit,clauses,b0_entry}.lyr > "$work/c0.lyr"
lyren profile "$work/c0.lyr" "$work/c0.b0" < "$work/c0.lyr"
cmp "$work/c0.b0" "$c/compiler.b0"
```

## Checking a fragment

For `//compiler:check`, join [the nine core sources](#c0-core) and
[check_entry.lyr](../../../compiler/check_entry.lyr) with LF and compile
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

For `//compiler:lib`, compile [the nine core sources](#c0-core) followed by LF and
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
