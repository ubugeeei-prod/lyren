# A typed expression compiler

Give the compiler a value for `x`, a colon and one expression on stdin.
For example, `7: x * (2 + 3)` produces

```text
raw    peak 3   x  push u32 2  push u32 3  add  mul  halt
folded peak 2   x  push u32 5  mul  halt
result u32 35
```

The first run has 7, 2 and 3 on the stack just before addition. The second
pushes 5 directly. Both programs still fetch `x` at run time. The driver
checks both results against a direct evaluation of the original tree.

## Build and run

From the repository root after `./x boot`, build the driver and the tests
as two entry points. Both import the same modules. The proof is a separate
dependent unit.

```bash
lyr=$(cat .work/boot-path)
mkdir -p .work/expr
src=lyren/examples/compiler
out=.work/expr
"$lyr" build --memory 256 "$src/main.lyr" --out "$out/app"
"$lyr" build --memory 256 "$src/spec.lyr" --out "$out/tests"
printf '7: x * (2 + 3)\n' | "$out/app"
printf '0: x * true\n' | "$out/app"
"$out/tests"
```

The second request prints `error at byte 5: wrong operand types`.
Source errors are ordinary output and leave the exit status at zero.
If the driver cannot read or write its streams, it exits with status 1.
The [test entry](spec.lyr) prints `compiler tests passed` on success.
On failure it prints the case and exits with status 1. It checks values,
inferred types, peak depths, instruction order, reuse at two bindings,
diagnostic positions and malformed code, including both ways a binary
operation can underflow.

The driver reads one extra byte to distinguish a source that fits exactly
from a longer source. Try the boundary with an expression padded to 512
bytes, then add a line feed.

```bash
printf '%-512s' '0:x' | "$out/app"
printf '%-512s\n' '0:x' | "$out/app"
```

The first request ends with `result u32 0`. The second gives
`error at byte 512: source too long`.

## Source language

The driver reads through EOF with a limit of 512 bytes including whitespace.
Space, tab, CR and LF separate tokens. Offsets start at zero. The binding
and numeric literals are unsigned decimal words from 0 through 4294967295.
The parser reports the first digit that would overflow. Arithmetic wraps
modulo 2^32. Parentheses group expressions up to 64 levels deep.

Atoms are `x`, a numeric literal, `true`, `false` or a parenthesized expression.
Operators associate to the left. In descending order of precedence they are

| Operator | Both operands | Result |
| --- | --- | --- |
| `*` | u32 | u32 |
| `+`, `-` | u32 | u32 |
| `<` | u32 | bool |
| `==` | same type | bool |
| `&&` | bool | bool |
| `\|\|` | bool | bool |

Both operands are evaluated. The language has no effects or short circuiting.
For example, `1: true || x` fails at the operator because `x` is numeric.

## Follow one program

1. [parser.lyr](parser.lyr) uses precedence climbing. Each parsed part
   carries its tree, inferred type and the next unread byte. A binary node
   needs a valid [operator signature](model.lyr) before it enters the tree.
   A failed parse carries a byte offset and a reason. The driver supplies
   the wording only when it reports the error.
2. [optimizer.lyr](optimizer.lyr) classifies each subtree as a known value
   or a residual tree. Two known children become one literal. Otherwise
   the operator stays in place with both optimized children in source order.
3. [machine.lyr](machine.lyr) compiles a tree with a continuation. A binary
   node puts the left program before the right program and the operator.
   The machine pops right first. It checks types and stack depth and
   requires exactly one value at halt.
4. [main.lyr](main.lyr) displays the original and optimized programs.
   Peak counts live stack values. It excludes the instruction stream.

## Check the semantic proof

Build the standalone [dependent checker](../../compiler/dependent/README.md)
and put it on PATH as `dependent`, as in
[its build steps](../../compiler/dependent/README.md#build-the-standalone-checker).
From the repository root, check the proof alone, then append a claim that
folding may swap two known operands.

```text
src=lyren/examples/compiler
dependent < "$src/correctness.lyr"
cat "$src/correctness.lyr" tests/dependent/reject/swapped_fold.lyr | dependent
sed 's/known (f op v w)/known (f op w v)/' "$src/correctness.lyr" | dependent
```

The first check exits zero silently. The second must fail with E38 at the
call to `step_sound`. A table that returns its first argument distinguishes
the two orders. The [evidence suite](../../../tests/compiler/evidence/library.lyr)
checks both cases. The last command changes the folding rule itself and
must fail with E37.

[correctness.lyr](correctness.lyr) extends the continuation argument of
[stack_compiler.lyr](../../../tests/dependent/stack_compiler.lyr) with typed
values, a separate input instruction and a proof for constant folding.

* `preserves` proves that evaluating the restored result of folding gives
  the original value for every binding. The local lemma `step_sound` splits
  on what each child knows. It needs no commutativity assumption.
* `correct` proves that running compiled code on any stack with any suffix
  equals running that suffix with the tree's value pushed onto the stack.
  Both sides can underflow in the suffix.
* `optimized_run` composes the proofs at halt. The result is exactly the
  original stack with the original tree's value on top.

The proof quantifies over any total operator table shared by all three
semantics. The model uses the same constructors as the executable. It omits
type rejection, peak accounting and the final stack-size check. The proof
does not verify the parser, type rules, arithmetic implementation, translation
from the model to Lyren or native code generation. The executable tests cover
concrete cases across those boundaries.
