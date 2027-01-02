# Modules of Lyren in S0

This library writes a checked module of Lyren as a module of S0, so a tool
that C0 compiles can import it. It is the filter `next_module`. The
[generator](../generate/) makes a whole program with an entry and a `main`. This filter
makes one module without them, and its text can be read beside its source:

| Source | Written module |
| --- | --- |
| `let {pub} digit : u8 -> bool :=` | `let {pub} digit :=` |
| <code>&#124; code -> code - 48 < 10</code> | <code>&#124; (code : u32) : bool -> ((code + 208) % 256) < 10</code> |

The writer reads the image that request `M` of the [checker](../elaborate/) writes and,
behind it, the tree image that the checker read. It takes the type of each node and what
each name denotes from the [marks](../elaborate/marks.lyr) and computes neither again.
The [type reader](types.lyr) starts at the resolved mark and follows each
loan through a new type link. Let the settling filter accept the unit first.

```bash
printf I | cat - module.lyr > request && lsp_parse < request > tree
printf M | cat - tree > request && lsp_check < request > marked
printf C | cat - marked tree > request && lsp_settle < request # accepted
cat marked tree | next_module > written.lyr
```

A form that is not in the table below ends the filter with exit 1 and one line with the
place of the form, as `unsupported type@40`. The writer never guesses.

## What it writes

| Lyren | S0 |
| --- | --- |
| `bool`, `()` | the same |
| [`char`](../.x/spec/14-data.md), its literals, patterns and comparisons | The Unicode scalar as a `u32` |
| `u1` to `u32`, `i1` to `i32`, `fin n` | `u32`. A signed number has its sign bit in all bits above it, so `-1` is 4294967295 in each type. |
| `+`, `-` and `*` on fewer than 32 bits | The operation in `u32` and `%` by the span of the type |
| `&`, `\|`, `^`, `~`, `<<` and `>>` on integers of at most 32 bits | Helpers `word_and`, `word_or`, `word_xor` and `word_power` (added with the first use), subtraction from all ones for `~`, and `*` or `/` by a power of two for shifts, wrapping narrow `<<`. Signed `>>` calls `word_shr` to copy the sign bit. |
| `<` and `>` on signed numbers | Both sides with half a span added, which orders the patterns as the numbers |
| `≤`, `≥`, `∧`, `∨`, `¬` | Matches on `<`, `>` or the first operand |
| A tuple with or without labels | A tuple with the same labels |
| A record, `new t` | A product with the same labels, `new t`. A field is read through a pattern. |
| A checked [refinement](../elaborate/transitions.md) | Its carrier. Public inputs and public aliases cannot require proof. |
| `let c := mut (cursor …)` and `c.mode := v` in the same block | A local record and a fresh binding for each [field update](#local-field-updates). |
| A sum | A sum with the same constructors. A private one with a payload of several words is a `new` product of the number of the constructor and a place for each payload, up to 16 words, and its constructors are functions. |
| `ref (array u8 n)`, `mut (array u8 n)`, `slice u8` | `bytes`. A fixed length is checked on entry. |
| An exported alias for `array u8 n` | An alias for `bytes`. Passing the array by value is refused because `bytes` does not copy. |
| `slice.len`, `len` on octets | `size` |
| `b[0..slice.len b]`, `b[0..len b]` on a local byte buffer | `b` |
| `str.bytes "abc"` | An S0 [byte literal](../.x/spec/s0/README.md#byte-literals-in-revision-3) with the decoded UTF-8 bytes of a fixed string |
| `option t` | The tuple `(bool, t)`. The bool of `some x` is true, and that of `none` is false and stands before some value of `t` that nobody reads. |
| `result t e` | The tuple `(bool, t, e)` in the same way, with true for `ok`. A sum without a name, `(t \| e)`, is unsupported |
| A match on numbers, a bool, a sum or an option with patterns of one level | The same match |
| Any other match: a pattern inside another one, a guard on a constructor, several inputs | `match true with` and a test for each arm, behind which its names are bound |
| A name of another module, as `shapes.line` or `line` behind an import | `shapes.line`, and an import of the module |
| `(x @ 1 : t)` | An input. How often the body uses it says nothing to S0. |
| `checked.add`, `checked.sub` and `checked.mul` through 32 bits | A private helper such as `checked_add_at0` on first use. The suffix keeps `checked_add` free for the public API. |
| `overflowing.add`, `overflowing.sub` and `overflowing.mul` through 32 bits | The same overflow test as in the corresponding `checked` function, returning only the flag |
| `saturating.add`, `saturating.sub` and `saturating.mul` through 32 bits | The exact result if it fits and the nearest endpoint otherwise |
| `div`, `mod`, `quot` and `rem` of unsigned numbers | `/` and `%` |
| [Signed division](../.x/spec/16-division.md) through 32 bits | `word_divide_at0` divides magnitudes and wraps narrow quotients. Only a nonzero remainder with unlike operand signs needs the floor adjustment for `div` and `mod`. The checker proves the divisor nonzero. |
| A name of a type for another one | Nothing, unless it is public |
| `x |> f a` | `f a x`. If `x` is not a name or a numeral, it gets a name first, so it still runs first. |
| A public byte accessor with `fail bounds`, optionally with `state` or `diverge` | `get` or `put` stops the program on an invalid index. |
| A private function with [one or two failures](#two-failures) | A result tuple, or a nested result with one flag per failure type |
| `/ diverge` | Nothing. S0 names no effects. |

The [specialization verifier](../../.x/bench/specialization/core/prints.lyr) uses
`str.bytes` for its printer markers. Each evaluation makes a fresh S0 region, even for
an empty literal. The [string reader](../syntax/text.lyr) decodes escapes and
multiline indentation. The writer spells control bytes, quotes, backslashes
and bytes above ASCII as `\xHH` in S0. Only the two delimiters remain as
quotes, so the depth check can skip the literal.
[Suite 67](../../tests/compiler/modules/README.md)
checks the decoded bytes and refuses a computed string or another member of `str`.

The whole view of a local byte buffer lets a writer pass a shared slice to a
reader. Its start must be literal zero and its end must call the prelude
length operation on the same binding. These bounds cover exactly the buffer,
even when empty. The reader still checks each index. A different local, a
user-defined length function or a partial range keeps the original refusal.

[octets.lyr](octets.lyr) recognizes a little-endian word read from a byte
buffer. For example, `word_at` in [suite 67](../../tests/compiler/modules/cases/values.txt)
widens four successive bytes to `u32` and combines them as
`a + 256 * (b + 256 * (c + 256 * d))`. The writer emits a single
[`get4`](../bootstrap/c0/core/calling-convention.md) when every access
uses the same local buffer and the same local `u32` index plus offsets
0 through 3. This also works at unaligned positions. The load checks the
whole range, including index overflow. An index of a narrower type could
wrap earlier, so it keeps its four separate accesses.

For a write, the corresponding block extracts the low through high bytes
of one local `u32` by division and remainder, stores each at its offset
and returns either the word or `()`. The writer emits `put4` and discards
its result for `()`. A pair of unused reads of the first and last bytes
can precede the stores. The combined store checks the whole range before
changing any byte. A check of a different index must stay. A scale can
be a literal or a [closed product](../elaborate/constant_products.lyr)
of unsigned constants through 32 bits. The writer follows the same
bindings and width rules as the settling filter.

A call in last position stays one, so C0 makes a loop of it.

Either operand of a `checked`, `overflowing` or `saturating` operation can be a
[shared loan](../.x/spec/26-destruction.md#numbers-behind-a-loan). The checker
establishes the common number type. The writer passes the word to the helper
once per operand. For narrower or signed words, `word_fails_at0` compares
the magnitude of the second operand with the distance to the relevant endpoint
for addition and subtraction. For a nonzero multiplier it divides the allowed
magnitude by the magnitude of the multiplier, including when the result can
be the least signed value. On overflow the operands determine the direction
of saturation. A sum follows the sign of its second operand, a difference
the opposite sign and a product the signs of both operands. For a full
unsigned word only subtraction can go below zero.
[Suite 67](../../tests/compiler/modules/README.md) checks
[`u32` boundaries](../../tests/compiler/modules/cases/values.txt),
[other widths and signs](../../tests/compiler/modules/cases/matches.txt) and
[clipping across modules](../../tests/compiler/modules/cases/imports.txt).

Tuples of S0 lie in the frame, and two modules agree on their types. A sum of S0 whose
payload has several words takes memory for each value until the program ends. So a loop
that makes a million `option (u32, u32)` or as many values of such a private sum runs in
any memory. One that makes as many of a public sum may stop, since S0 callers match on
it, and so may one of a sum that holds itself, as a tree does.

A public name must keep its spelling. The writer refuses a public name that S0
cannot read or that could collide with a generated name. For example, `a_at0`
ends in `_at` and one or more digits, so the writer reserves it. Both `a_at` and
`a_at1x` are available.

The writer can rename a private declaration or local binding. It adds the node
number, as in `count_at41`, when a name hides another one, uses a reserved word
such as `size`, contains letters S0 cannot read or looks like a generated name.

## Local field updates

The checker proves the initial condition when the record is made and the
transition on each write. For example, the [trimmer](../build/trim/trim.lyr)
can return from `escaped` to `quoted` or start a new line. It cannot go
straight to `body`. The predicates leave no code in S0.

[The writer](records.lyr) evaluates the new field once with the old binding
in scope. It copies the other fields and uses the new record for subsequent
reads of the same binder. A last write gives unit. A branch may choose the
value on the right of an assignment.

A [match](joins.lyr) can update records declared in the immediately
surrounding block. The writer collects the bindings that a direct field
assignment or a helper call can update. It identifies each binding by its
declaration, so a local of the same name inside an arm stays local.

Each arm starts with the same incoming values. A unit statement returns each
record's last version, keeping the incoming value for a record it did not
change. For several records the writer uses the same order for each tuple
and the pattern that receives it.

In `let p := match …` each arm returns a pair of its value and those records.
The pattern receives both from a single evaluation. Their combined width
must fit the S0 frame. A match that ends the block can read the updated
records and return just its value. See `returned_write`, `bound_write`,
`record_order`, `shadowed_record` and `nested_records` in the
[match cases](../../tests/compiler/modules/cases/matches.txt).

A `mut point -> () / state` helper can write fields of its single record
parameter directly in its body block. Inside the module its implementation
takes and returns a `point`. The statement `bump a;` binds the returned
record for the next use of the local `a`. The writer refuses a call in an
expression that would lose this binding.

### Public record updates

The checker enforces exclusive access in the source. At the S0 border a
function that updates its argument takes a labelled product
`(update : point,)` and returns a `point`.
A read-only function still takes the record directly and returns unit.
An S0 caller of the
[update module](../../tests/compiler/modules/cases/imports.txt) can write

```lyren
let p := shared_updates.point (x := 255, y := 2);
let () := shared_updates.look p;
let next := shared_updates.bump (update := p,);
```

The border checks the fields before the first write. Here `x` wraps to zero
and the next write adds that zero to `y`. The caller sees both writes in
`next`. Its old `p` still holds 255 and 2. An S0 caller that explicitly
discards the result keeps only the old value. The writer refuses a public
update of a record containing a buffer, since copying it could retain an
alias to the same storage.

Each run of the writer reads the checked declarations of the unit, including
imports, before it writes any calls. It uses the same direct field writes
to choose the convention on both sides. Rebuild callers when a function
starts or stops writing its parameter. C0 rejects a label mismatch in
either direction, even for `let _ := shared_updates.bump p`, where a change
to the result type alone would let the stale call pass.

The [border](border.lyr) still sees the original type. It refuses a refined
input even inside a record because S0 can supply any value of the carrier.
See `decreasing_budget`, `field_versions`, `next_phase`, `borrowed_field`
and `borrowed_transition` in
[suite 67](../../tests/compiler/modules/cases/values.txt) and the corresponding
[refusals](../../tests/compiler/modules/cases/refusals.txt).

## Two failures

A private function may have a row of one or two [typed
failures](../.x/spec/21-resources.md#typed-failure-composition). Each failure
payload must be a truth value or fixed-width integer of at most 32 bits. A
one-failure function returns `(passed, value, error)` for a scalar or scalar
`result`; a two-failure function returns `(passed_b, (passed_a, value, a), b)`
for a scalar. `fail x`, tail calls to private failing functions and selective
`attempt` calls can end the body, a block or a match arm in return position.

For `risky : u32 -> u32 / fail u8, fail bool`, a caller can catch both at once
with `with attempt (with (attempt u8) (risky n))`, or catch one in a helper
`inner : u32 -> result u32 u8 / fail bool` (`with attempt u8` around `risky n`)
and let its caller handle the remaining failure with `with attempt (inner n)`.
Success gives `ok (ok n)` if the function returns `n`. The octet goes to
`ok (err x)` and a truth value to `err b`. The inner handler can also select
`bool`. The writer uses the checked types before it turns numbers of different
widths into `u32`. [Suite 67](../../tests/compiler/modules/cases/values.txt)
tries both orders directly in `picked_width`, and
[failures](../../tests/compiler/modules/cases/failures.txt) tests selective
propagation (`propagated_failure`, `propagated_width`), tail chains
(`propagated_chain`), pure `attempt` inside a failing function
(`pure_attempt_in_failing`) and discarded unit blocks (`discarded_attempt`).

A single `attempt` over two failures needs an anonymous sum. Such sums,
non-tail calls to failing functions and non-tail selective `attempt` remain
unsupported. S0 callers cannot receive a failure payload.

For a public function with a byte buffer input, the final arrow may request
`fail bounds`, optionally with `state`, `diverge` or both. A successful
call returns its usual value. An out-of-range read or write stops at the
S0 access with exit 1, including on an empty slice.

A public accessor can call another such function or itself if the callee
requests only effects in the caller's row. For example, a recursive scan
can delegate to a byte reader. The writer suspends this rule inside
`attempt`, where a trap would bypass the handler. Other public failure
rows remain unsupported.

## Imports

The unit holds the module as its last one and before it every module that it needs, each
with its header as in any [unit](../elaborate/modules.md). Only the last one is written.
It may have a header too, if nothing follows that. The text has no header. It imports
each module that it takes a name from, by the path in the header, and writes the name
behind the last one of the path. So it does not matter how the source spells an import,
and a type can come from a module that the source does not import at all, where only a
function of a third one gives it.

Write the other modules in the same way, each at the end of its own unit. Join the texts
with a header behind each. Two written modules agree on every type, since each stays
with the module that declares it and options and results are tuples.

S0 has one scope for modules and declarations and no import with a new name. A private
declaration that is called like a module of the unit gets a number. The module is refused
for `import` if a public one is, if it takes names from two modules whose paths end
alike, or if it passes on names of a module, as in `let {pub} env.demo.shapes.(area)`.
The words of the prelude are no loss there.

## The border

A caller in S0 can give 256 where the source says `u8`. So a public function whose inputs
have fewer values than their S0 types becomes two: one with its name checks what it gets
and ends the program with exit 1 if the type has no such value, and a private one with the
body, which every call inside the module takes. The checks look into tuples, records, new
types, options and sums, and ask an array or a fixed-length slice for its length.
An unsized byte slice already has the S0 representation. If no input
requires a check, the writer emits the body directly under its public name.
A single writable slice can use that same entry. A possible alias or a
record update still goes through the border.
For a character the checks exclude the surrogates U+D800 through U+DFFF and values above
U+10FFFF. An absent `option char` has no scalar to check.

[border.lyr](border.lyr) refuses a public function that S0 could call in a way that the
source forbids: with an erased input, or with two buffers if it writes to one of them, as
a caller could give the same one twice. A function, an owner and a type parameter are
refused as types, and a public record as well if S0 cannot read one of its labels.
Everything but `let {self}` and a plain `let` is public here.

## Not yet

Every form that the table leaves out: numbers of 64 and 128 bits, floating point, texts,
functions as values, type parameters, ranges, arrays by themselves, cells and other stores,
other failure rows, patterns on texts and `new t with`. S0 has the
[limits](../bootstrap/c0/core/README.md) of C0: 62 words in the frame of a function and
48 levels of expressions. Inputs of more words end the writer with `limit bindings` and
46 locals in a row are the most before `limit nesting`, each at the name of the
declaration. The depth check skips the contents of an S0 byte literal. For example,
a semicolon there cannot introduce a local and a right parenthesis cannot close
the surrounding expression. A match returning a product known to exceed 62 words gives
`limit bindings` at the match. The locals of a function and the arguments
of its calls count too, and where only these pass a limit C0 refuses the
written text.

## Files

[module.files](module.files) names the files of the filter in their order: what the
filters of the [checker](../elaborate/README.md#add-a-file) share, some more files from
there and these.

1. [output.lyr](output.lyr) holds the written text and counts what the module needs.
2. [names.lyr](names.lyr) chooses a name for each binder and declaration.
3. [imports.lyr](imports.lyr) writes names from other modules and imports.
   [headers.lyr](headers.lyr) finds the path of a module in the source, for the checker
   too.
4. [types.lyr](types.lyr) writes types.
5. [options.lyr](options.lyr) writes options, results and values that nobody reads.
6. [sums.lyr](sums.lyr) writes sums whose payloads need no memory.
7. [expressions.lyr](expressions.lyr) writes expressions, operators and bindings.
8. [calls.lyr](calls.lyr) writes calls and the forms of the prelude.
   [helpers.lyr](helpers.lyr) records which arithmetic operations need helpers
   and writes each requested definition once, after the declarations.
   [failures.lyr](failures.lyr) writes the two failures and their handlers.
9. [records.lyr](records.lyr) writes constructions, field reads and updates.
10. [matches.lyr](matches.lyr) writes matches. [joins.lyr](joins.lyr) carries
    updated records out of their arms.
11. [patterns.lyr](patterns.lyr) writes patterns, their tests and their names.
12. [border.lyr](border.lyr) writes the checks of public functions.
13. [limits.lyr](limits.lyr) looks for what C0 cannot read.
14. [main.lyr](main.lyr) writes the declarations and is the filter.

[Suite 67](../../tests/compiler/modules/README.md) runs written modules in S0. The
[document suite](../../tests/compiler/document/README.md) writes every program of the
conformance cases and compares its value with that of the evaluator.
