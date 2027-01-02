# Native literal adapter

The adapter reads one JSON request and emits one JSON object with LF.
It inspects the decoded source only. It recognizes byte wrapping, byte
escapes and forbidden text escapes, Unicode scalar escapes, integer bounds, signed division
and decimal floating-point bit queries. Unknown syntax and inputs above
4,096 bytes return unsupported. The document reader accepts up to
262,144 bytes, and the native execution budget still applies.

Build from the repository root using the native C0 and lowerer described
in [the bootstrap guide](../../lyren/bootstrap/c0/core/).

```
bash .x/join.sh lyren/lsp/{common,json}.lyr \
  tests/corpus/{numbers,float,literals,source,adapter}.lyr > "$work/adapter.lyr"
"$work/c0" < "$work/adapter.lyr" > "$work/adapter.b0"
"$seed" < "$work/adapter.b0" > "$work/literals"
chmod 700 "$work/literals"
printf '%s\n' '{"source_b64":"KHU4IDApICsgMQ=="}' | "$work/literals"
```

The sample asks for the successor of zero and returns an accepted value
of 1. The [process contract](../README.md) describes the other fields.
[laws.txt](laws.txt) lists the examples of rules that the adapter passes.
The [report](../../.x/coverage.md#rules-and-their-evidence) reads it and
fails if a full run passes other ones.

The [integer range check](rounding/integers.lyr) skips leading zeroes
and accumulates at most 39 significant digits in four 32-bit words.
It rejects a carry out of the last word. Only negative signed values
can reach the sign bit exactly. Unsigned types allow negative zero.
The scanner checks the whole spelling before testing the range.

The [division
model](rounding/division.lyr) puts the dividend and divisor in two equal
halves of a single buffer. Each step compares just the divisor width and
a carry digit. The remainder then fits without that digit, leaving room
for the quotient in the same buffer. For opposite signs and a nonzero
remainder, `div` increases the quotient magnitude by one and `mod` uses
the difference from the divisor. The 1,024-digit negative dividend in
[edges.lyr](edges.lyr) exercises the native execution budget.

The [decimal scanner](rounding/decimal.lyr)
takes either `e` or `E` followed by an optional sign and at least one digit,
as in [the lexer](../../lyren/syntax/scalars/scalars.lyr). An incomplete exponent
is unsupported. The scanner caps its magnitude at 5,000. Even a 4,096-byte
source cannot move the point far enough to change the result beyond that
limit, and the biased position stays positive after skipping leading zeroes.

Floating-point conversion
normalizes a decimal ratio, rounds to binary64 with ties to even, and
rounds that result to binary32 when requested. This preserves the
two conversions of the initial adapter. [The full Lyren module](rounding/binary.lyr)
writes the exponent and carries a rounded fraction into it. For binary32
it reads the rounded 64 bits and omits the extra bit of the first rounding.
Two inputs near 1 distinguish a tie in binary64 from
a nonzero last bit. At 1 + 2⁻²⁴ + 2⁻⁵³ the first rounding gives 1 + 2⁻²⁴
and the second gives 1. Adding 2⁻⁵² instead keeps the last bit of the
binary64 fraction and tips the second rounding upwards.

[Boundary tests](edges.lyr)
include normal and subnormal numbers, ties, overflow, signed zero and
division errors. Replace adapter.lyr with edges.lyr and compare the
program output with [edges.jsonl](edges.jsonl) to run them separately.

The runner and both adapters use the [same full Lyren module](transport/transport.lyr)
for standard padded Base64. The writer uses the number of bytes read from
the file, even when the buffer is larger. After reading the other fields,
each adapter decodes in place inside the JSON arena. [The copy](source.lyr)
keeps every byte, including zero and invalid UTF-8. Only the literal scanner
gets an extra zero. The boundary program checks both copies, the alphabet
and padding, and refuses nonzero unused bits. A malformed field fails
decoding even if its length would exceed the literal scanner's 4096-byte
limit. A valid source above that limit is unsupported by that scanner.

## Native conformance runner

Use Linux x86-64 and a fresh private directory. Run these commands in Bash
from the repository root after `./x boot` so the joiner can lower the full
modules. The runner uses that root as its working directory.

```bash
set -eo pipefail
work=$(mktemp -d)
bash .x/first_stage.sh "$work"
source .x/first_stage.sh
{
  bash .x/join.sh -- tests/corpus/programs.lyr
  bash .x/join.sh lyren/lsp/{common,json}.lyr .x/audit.lyr \
    tests/corpus/{compare,request,verify}.lyr \
    lyren/.x/runner/legacy/{cases,ids,rows}.lyr tests/corpus/run.lyr
} | dense | "$work/bind" | "$work/link" > "$work/runner"
chmod 700 "$work/runner"
"$work/runner" "$work" --verify
```

The first join leaves the module with the native imports open. The second
appends the older sources in one scope. Like the binder itself, this unit
uses `dense` to fit the first C0's 122,879-byte limit. Keep strings on one
physical line in the joined S0.

Every run first writes `$work/rows`: the manifest, then the rows of the
[legacy cases](../../lyren/.x/runner/legacy/README.md) that left it,
whose decoded sources it writes beside them. The audit, the policies and
the adapter read those rows. `--rows` stops after checking them.

Build the adapter above in the same directory. Pass its absolute path
after `--adapter`. The runner
[looks up](../../lyren/build/native/README.md#programs-of-the-system)
`cat`, GNU `find`, `sha256sum` and `timeout` before starting them.
Each child receives an empty environment. Use a trusted adapter
and protect the scratch directory, which holds the latest request,
response and stderr. The time limit defaults to ten seconds per case.
Set `--timeout SECONDS` before the adapter command to override it.

The [transport checks](../../.x/corpus.lyr) use `env` to set a system
search path for their `printf`, `false` and `sleep` adapters. The last two
must leave the captured stderr empty. A missing tool also gives an
`ERROR` row, but the launcher then reports the failed command there.

Manifest records may use up to 4,096 bytes. The runner bounds each source
and response at 65,536 bytes. The [JSON reader](../../lyren/lsp/json.lyr)
checks nesting, duplicate keys, UTF-8 and trailing input. Each reply is
decoded in a separate process so a malformed reply counts as a single
error. The [protocol](../README.md) describes filtering and exit codes.

The [response comparison](response/response.lyr) reads the decoded strings
and 12-byte records of that JSON reader. It compares each required key
with the decoded top-level keys of the reply, skipping entire subtrees
such as diagnostics. A top-level unsupported status takes precedence
over missing or mismatched observations in either field order.
Traces must agree in length,
element type and order. Ordinary runs ignore extra fields such as diagnostics.
With `--boundaries`, a matching response with extra fields fails. An
unsupported response remains a skip and a non-object remains an error,
regardless of their sizes. Neither counts toward the 1,077 required passes.
The [policy probes](compare.lyr) exercise both modes during `--verify`.

## Compiler adapter

[compiler.lyr](compiler.lyr) answers check observations with one of two
pipelines. Every other observation and every scenario, whose setup is
prose, returns unsupported. Report the two pipelines separately.

`compiler dependent LYREN DIR` checks expression and module fragments with
`lyr --ai check --dependent`. Exit 0 is acceptance. Exit 1 is a
rejection for a type error such as E38. Syntax errors (E30 and E31),
an unknown name (E32), a [checker limit](../../lyren/compiler/dependent/README.md)
(E39), a crash and a timeout count as unsupported. Exhausting the source,
depth or step budget cannot establish a negative case. The programs
have no imports, and `lyr` names a missing one (E67) only once the kernel has
accepted the module. So E67 is an acceptance. A
rejection still does not show its reason. `0b102` and `42u32` are
unsupported because a letter behind digits is a syntax error (E31).

The [verdict reader](response/verdicts.lyr) checks the complete code
on the first line within the bytes the command wrote. A later line cannot
supply a missing code or overrule a limit. For example, neither `E670` nor
a truncated `E6` stands for `E67`. The runner tests this during `--verify`.

`compiler next DIR` checks modules with `DIR/next-parse`,
`DIR/next-groups`, `DIR/next-check` and `DIR/next-settle`. These are links
to the filters `lsp_parse`, `next_groups`, `lsp_check` and `lsp_settle` in
the `workspace-tools` of a
[boot](../../lyren/elaborate/README.md#run-the-filters-by-hand). The parse
filter writes the image, the group filter must accept it, the
checker writes a checked image, and the settling filter gives the verdict.
An empty checker output stops the pipeline. Both verdicts occupy one line
ending in LF. The group filter can append group information to `accepted`.
A rejection needs a rule name and a canonical decimal byte offset from
zero through the end of the decoded source. For a 23-byte module,
`rejected type@23` names EOF. Offsets `24`, `023` and `4294967319` cannot
establish a rejection. A recovered tree, which includes every legacy `let x = e`, a missing
feature and a limit are unsupported, except for a broken
[rule of operators](../../lyren/elaborate/notation.md#what-the-errors-say) that the
checker rejects. Expressions are unsupported.

```
n=lyren/compiler/backends/native
bash .x/join.sh "$n"/{process,host_process}.lyr lyren/build/native/host.lyr \
  lyren/lsp/{common,json}.lyr tests/corpus/{source,response/verdicts,compiler}.lyr |
  "$work/bind" | "$work/link" > "$work/compiler"
chmod 700 "$work/compiler"
"$work/runner" "$work" --adapter "$work/compiler" dependent "$work/lyr" "$work"
"$work/runner" "$work" --adapter "$work/compiler" next "$work"
```

## Lyren literal probe

Run this from the repository root in Bash after a
[boot](../../lyren/elaborate/README.md#run-the-filters-by-hand). This
directly exercises the [Lyren checker](../../lyren/elaborate/). No corpus
adapter is involved.

```bash
t=$(dirname "$(cat .work/boot-path)")/workspace-tools work=$(mktemp -d)
for src in 'let s : str := "a"' 'let s : str := "\x41"' 'let s : string := "a"' 'let s : string := "\x41"' ; do
  printf 'I%s' "$src" | "$t/lsp_parse" > "$work/image"
  printf C | cat - "$work/image" | "$t/lsp_check" > "$work/checked"
  printf C | cat - "$work/checked" "$work/image" | "$t/lsp_settle"
done
```

The target verdicts in order are accept, reject, accept, reject. The
checker prints `accepted`, `rejected literal@16`, `accepted` and
`rejected literal@19`. Check the paired controls before interpreting a
rejection as escape validation. A missing type, an unsupported feature or a
failed process never counts as a rejection.
