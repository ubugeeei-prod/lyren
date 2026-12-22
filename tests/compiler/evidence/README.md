# Dependent checking through native execution

[One corpus](corpus.lr) supplies 20 sources and independent expectations.
Each case runs nine observations in order. The native harness checks the exit
status, empty stderr and exact stdout through EOF. A trap alone cannot pass.

| Cases | What changes |
| --- | --- |
| 0–2 | Wrong index in an unused proof after main, or a mistyped witness |
| 3–8 | Level instantiation, non-cumulativity, a wrong level and partial calls |
| 9–13 | Expected domain or argument selects a clause, ambiguity, no match, overlap |
| 14 | Two runtime calls use a value checked against an indexed family |
| 15–17 | Missing main, open type parameter, unavailable implicit I/O |
| 18–19 | One trailing space takes the same valid unit from 65,535 to 65,536 bytes |

The checker accepts 8 sources. The scalar stage accepts 5 and the function
stage accepts 6. Missing main (E45) and unsupported signatures (E46) are
stage errors. All 12 checker failures keep the same code and byte offset.
[The embedded entry](rejection.lr) requires a recorded failure, no first fact
and empty stdout for all 14 function rejections.

For each successful function the runner joins [scalar.lr](scalar.lr) or
[binary.lr](binary.lr) with the actual emitted S0, then compiles and runs it.
The scalar driver exposes four full words. The binary driver checks
`8*x - 3*y` on all 65,536 byte pairs and two full-width pairs.

## Native replay

The [suite registry](../suites.lr) runs [replay.lr](replay.lr) under `--all`
with the third-generation compiler and lowerer. The editor tests share the
[same assembly](../native/dependent.lr) of the dependent checker and renderer.
Each join adds one LF between files. Under `lyren/compiler/dependent/`, core
consists of `syntax.lr`, `terms.lr`, `substitution.lr`, `kernel.lr`, `check.lr`,
`facts.lr` and `display.lr` in that order. The CLI filter exceeds C0's
81,919 source bytes, so the joined core drops indentation and whole-line
comments through [bind_input.lr](../../../lyren/cli/native/bind_input.lr).
The compiled image is the same. The pass adds `specialize.lr`.

| Filter | Files in order |
| --- | --- |
| check | core, `main.lr` |
| stage | pass, `specialize_main.lr` |
| function | pass, `tests/dependent/specialize/function_entry.lr` |
| rejection | pass, `tests/compiler/evidence/rejection.lr` |
| cli | `dialect.lr`, pass, `executable.lr` |
| render | editor prefix, core, `lyren/lsp/render.lr` |

The editor prefix joins `lyren/lsp/common.lr` and `lyren/lsp/response.lr`.

For a stream probe, compile the host, native run and ELF helpers followed by
`corpus.lr`, `editor.lr`, `observations.lr` and `probe.lr` with C0.
Send three raw bytes for case (0–19), observation and direction. Direction 0
returns stdin, or the driver filename for execution. Direction 1 returns
the expected decimal exit status, LF and all expected stdout bytes.

Observations 0–8 are checker, scalar stage, auto check, forced check, types,
hover, diagnostics, function stage and execution or silent rejection.
Observations 2–4 invoke the CLI filter. The next two invoke the editor
renderer. Both run without transport or a packaged driver. They cover
explicit arguments, inferred results and ordinary proof terms. Ownership,
implicit insertion and tactics remain outside this checker. Supplied
operations must be pure.

## Usage annotations

Before the corpus, [binders.lr](binders.lr) reads every row of
[binders.jsonl](../../elaboration/binders.jsonl) and sends its exact source
to the CLI filter with request byte D. An accepted row must return D with
status 0. A rejected row must exit 1 with E31, E32, E48 or E49 for the
parse, resolve, kind or usage phase. A parser that refuses every at-sign
reports E30 and fails the parse rows. The grouped and expanded rows must
print the same interface for `target` under T.

Four rows stay pending and are skipped by id. `binder_explicit` and
`binder_polymorphic` need shorthand type binders such as `a`,
`binder_ordinary` a product and `binder_patterns` literal patterns. The
other 15 must pass. Ten adjacent sources check the code of each rejection:
calls into erased and ordinary inputs, a linear input used twice or at
`q`, an unused linear input in an overload arm, usage in conversion, a
positional implicit argument, an implicit split, a level or global name
after `@` and the literal 2. The [usage fixture](../../dependent/usage.lr)
must check and print braces and each written usage in its interface.

## Erasure rows

Next, [erasure.lr](erasure.lr) sends each row of
[erasure.jsonl](../../elaboration/erasure.jsonl) with request byte D,
which selects the dependent grammar for these next-dialect modules. An
accepted row must return D with status 0. Its `zero` list must name
exactly the inputs of the outer telescope of `target` that print `@ 0`
under T. Usages inside a domain belong to a nested function. Every
rejected row must report the usage violation E49.

Five rows pass: `explicit`, `forward`, `return_zero`, `implicit_zero` and
`runtime_call`. The other 15 are skipped by id and the replay requires
exactly five checked rows.

- `inferred`, `retained`, `implicit_operation`, `freeze` and `regression`
  need inferred erasure. Without it every unannotated input is retained:
  `inferred` fails, while the empty lists of `retained` and
  `implicit_operation` would pass vacuously. The last two rows also replay
  an old client against a new interface.
- `branch`, `capture`, `implicit_runtime`, `invalid_proof` and `transport`
  need `match`, closures, named implicit arguments or paths. They stop
  with E31.
- `index`, `bound`, `strict_read` and `linear` need references, arrays,
  bounds, effects or linear types, and `literal_pattern` literal patterns.

Six adjacent sources check numerals under D. An expected `nat` accepts
4,294,967,296 and an argument takes the type of its domain. The same
literal at `u32` reports E30. A `nat` value, a call returning `nat` and a
numeral defaulted to `u32` without an expected type each report E38 in
the other type.

## Rechecking closed evidence

[The kernel probe](kernel.lr) takes a single raw byte. Compile the core
followed by the probe. First the source must elaborate and pass
[the rechecker](../../../lyren/compiler/dependent/kernel.lr). Then the probe
can change the resulting graph before checking it again. Each rejection hides all
occurrences and every run must restore the original arena cursor.

| Byte | Evidence | Exit and stdout |
| --- | --- | --- |
| 0–2 | Identity, two symbolic levels, indexed witness | 0, K |
| 3–4 | Free variable or reused binder identity | 1, E38@4 and LF |
| 5–6 | Wrong result index or wrong argument | 1, E38@4 and LF |
| 7–9 | Bad second arm, escaped level, wrong universe | 1, E38@4 and LF |
| 10–11 | Syntax node or cyclic binder | 1, E38@4 and LF |
| 12 | Application with itself as head | 1, E39@37 and LF |
| 13 | Substitution exposes a type family redex | 0, K |
| 14 | Application reused outside the scope of its head | 1, E38@39 and LF |
| 15 | Recheck 512 unused six-parameter functions twice | 0, K |
| 16 | Both main and a later unused declaration are invalid | 1, E38@4 and LF |
| 17 | Only the unused declaration is invalid | 1, E38@18 and LF |
| 18–19 | Ignored argument has the wrong type or a free level | 1, E38@4 and LF |
| 20 | Ignored argument has a locally bound type | 0, K |
| 21 | Free variable in place of the ignored parameter | 1, E38@4 and LF |
| 22 | Wrong input after specializing the domain to u32 | 1, E38@4 and LF |
| 23 | Level argument refers to an enclosing binder | 0, K |
| 24 | Invalid input in a later unused declaration | 1, E38@18 and LF |
| 25 | Recheck 6,000 calls with a constant u32 result type | 0, K |
| 26 | Change the argument of identity from zero to one | 1, E38@4 and LF |
| 27 | Change an intermediate result discarded by its caller | 1, E38@4 and LF |
| 28 | Partially apply two level binders | 0, K |
| 29 | Replace a constant function by identity | 1, E38@4 and LF |
| 30 | Substitute a function into the head of an application | 0, K |
| 31 | Lose a level variable before applying its binder to zero | 1, E38@4 and LF |
| 32 | Select the wrong remaining parameter | 1, E38@4 and LF |
| 33 | Reuse a binder identity under a pending substitution | 0, K |
| 34 | Replace both fields of the second arm with the first | 1, E38@4 and LF |
| 35–36 | Move the split before or after the first difference | 1, E38@4 and LF |
| 37–38 | Rename type and level binders in common prefixes | 0, K |
| 39 | Supply the largest u32 as the split index | 1, E38@4 and LF |
| 40 | Recheck 320 overloads with five common inputs | 0, K |
| 41 | Record a discarded number as a boolean | 1, E38@4 and LF |
| 42 | Record a partially applied level schema as a number | 1, E38@4 and LF |
| 43 | Return a witness of a locally bound family at zero | 0, K |
| 44 | Change only the recorded result index to one | 1, E38@4 and LF |
| 45 | Put a boolean value in a function domain | 1, E38@4 and LF |
| 46 | Use the bound number as the result type | 1, E38@4 and LF |
| 47 | A signature of depth 40 disagrees with the number | 1, E38@4 and LF |
| 48 | One more binder exhausts the depth budget | 1, E39@13 and LF |
| 49 | The function type `u32 -> type 0` inhabits `type 1` | 0, K |
| 50 | Claim that same function type inhabits `type 0` | 1, E38@4 and LF |
| 51 | Replace the lambda's parameter by the literal zero | 1, E38@4 and LF |
| 52–53 | Reuse an enclosing value or level identity | 1, E38@4 and LF |
| 54 | Shadow a name with a distinct identity | 0, K |
| 55 | Use a parsed name as the level parameter | 1, E38@4 and LF |
| 56 | Apply a constant function to zero | 0, K |
| 57–58 | Change zero to a boolean or a free variable | 1, E38@4 and LF |
| 59 | Apply a function on `type (u + 1)` to `type u` | 0, K |
| 60 | Use `type 0` before specializing `u` to zero | 1, E38@4 and LF |
| 61 | Give the second call to the same lambda a boolean | 1, E38@30 and LF |
| 62 | Hide a mistyped result by sharing the next call's entry | 1, E38@30 and LF |
| 63 | Assign the inner result to the outer call | 1, E38@30 and LF |
| 64 | Keep distinct entries for two identical results | 0, K |
| 65 | Hide the only call as an ordinary substitution | 1, E38@4 and LF |
| 66 | Hide a call inside an unused declaration | 1, E38@18 and LF |
| 67 | Hide a call before another declaration | 1, E38@4 and LF |
| 68 | Clear the result link and hide the call | 1, E38@4 and LF |
| 69–70 | Change a global to a local, without and with a call | 1, E38@4 and LF |
| 71 | Change a call into a declaration | 1, E38@4 and LF |
| 72 | Clear the registration of a nested call | 1, E38@30 and LF |
| 73 | Clear the registration of a global | 1, E38@4 and LF |
| 74 | Append a call with no enclosing declaration | 1, E38@0 and LF |
| 75 | Recheck 4,294,967,295 with a full arena | 0, K |
| 76 | Raise that number to 4,294,967,296 | 1, E38@4 and LF |
| 77–78 | Recheck each boolean literal with a full arena | 0, K |
| 79 | Replace true with the successor syntax tag | 1, E38@4 and LF |
| 80 | Recheck 4,294,967,296 at `nat` | 0, K |
| 81 | Remove the `nat` mark from `7` declared as `nat` | 1, E38@4 and LF |
| 82 | Mark the `u32` result of a function as `nat` | 1, E38@4 and LF |

The kernel checks both arms before comparing their signatures. It opens
the right prefix under the left binder identities, including named levels.
The recorded split must distinguish `u32` from `bool`. The normal signatures
alone cannot distinguish a declared input from a function in a result.
The elaborator still checks the declared arities.

Case 40 keeps all 320 overloads live. Renaming both prefixes to fresh
variables would cost two extra records per shared input, or 64,000
bytes across the unit. That would exceed the arena before rechecking.

The rechecker reconstructs types from binder identities and domains. It
shares the arena representation, natural numbers, substitution and
conversion with the elaborator. It discards previous application caches
and checks the signature separately before comparing it with the derived
type. Cases 18–24 all reduce the call to `true`. They exercise argument
checks that cannot be recovered from that result alone. The kernel checks
the supplied context and argument against the retained lambda domain.
It then repeats substitution and compares the result by conversion.
Case 31 needs a fresh symbolic level during comparison. Replacing that
level with zero would make the changed function appear correct.

Cases 41–44 keep both the argument and the normal value intact. The
kernel must validate the recorded result type in the call's own scope
and compare it with the type derived from that value.

Checking that a function type is well formed requires a domain and
a codomain that each inhabit a universe. Check the codomain under
the new binder. When the function type is itself a value, the kernel
also needs the maximum of those two universe levels. Cases 49 and 50
exercise that distinction.

In cases 56–58 the supplied function ignores its argument and returns
`true`. After substitution the normal result hides both mutations.
In case 60 the two levels coincide only after substitution. Checking the
open body catches each error while the parameter is still symbolic.

Cases 65–74 change the records used to discover obligations. Each
declaration or reducing call reserves a second byte beside its tag.
The kernel checks their agreement while rebuilding the list. It cannot
detect coordinated changes that erase both bytes. An orphan has no
declaration name, so the diagnostic uses offset zero.

The input is an internal graph with valid record references and
natural encodings. This check does not validate serialized bytes, prove
that every source call was recorded, or check effects or ownership.
