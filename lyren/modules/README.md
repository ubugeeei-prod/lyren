# Modules of the next dialect in S0

This library writes a checked module of the next dialect as a module of S0, so a tool
that C0 compiles can import it. It is the filter `next_module`. The
[generator](../generate/) makes a whole program with an entry and a `main`. This filter
makes one module without them, and its text can be read beside its source:

| Source | Written module |
| --- | --- |
| `let {public} digit : u8 -> bool :=` | `let {public} digit :=` |
| <code>&#124; code -> code - 48 < 10</code> | <code>&#124; (code : u32) : bool -> ((code + 208) % 256) < 10</code> |

The writer reads the image that request `M` of the [checker](../elaborate/) writes and,
behind it, the tree image that the checker read. It takes the type of each node and what
each name denotes from the [marks](../elaborate/marks.lyr) and computes neither again.
It trusts them, so let the settling filter accept the unit first.

```bash
printf I | cat - module.lyr > request && lsp_parse < request > tree
printf M | cat - tree > request && lsp_check < request > marked
printf C | cat - marked tree > request && lsp_settle < request # accepted
cat marked tree | next_module > written.lyr
```

A form that is not in the table below ends the filter with exit 1 and one line with the
place of the form, as `unsupported type@40`. The writer never guesses.

## What it writes

| Next dialect | S0 |
| --- | --- |
| `bool`, `()` | the same |
| `u1` to `u32`, `i1` to `i32`, `fin n` | `u32`. A signed number has its sign bit in all bits above it, so `-1` is 4294967295 in each type. |
| `+`, `-` and `*` on fewer than 32 bits | The operation in `u32` and `%` by the span of the type |
| `&`, `\|`, `^`, `~`, `<<` and unsigned `>>` on integers of at most 32 bits | Helpers `word_and`, `word_or`, `word_xor` and `word_power` (added with the first use), subtraction from all ones for `~`, and `*` or `/` by a power of two for shifts, wrapping narrow `<<` |
| `<` and `>` on signed numbers | Both sides with half a span added, which orders the patterns as the numbers |
| `≤`, `≥`, `∧`, `∨`, `¬` | Matches on `<`, `>` or the first operand |
| A tuple with or without labels | A tuple with the same labels |
| A record, `new t` | A product with the same labels, `new t`. A field is read through a pattern. |
| A sum | A sum with the same constructors. A private one with a payload of several words is a `new` product of the number of the constructor and a place for each payload, up to 16 words, and its constructors are functions. |
| `ref (array u8 n)`, `slice u8` | `bytes`. An array by itself is refused, since a `bytes` does not copy. |
| `slice.len`, `len` on octets | `size` |
| `option t` | The tuple `(bool, t)`. The bool of `some x` is true, and that of `none` is false and stands before some value of `t` that nobody reads. |
| `result t e` | The tuple `(bool, t, e)` in the same way, with true for `ok`. A sum without a name, `(t \| e)`, is unsupported |
| A match on numbers, a bool, a sum or an option with patterns of one level | The same match |
| Any other match: a pattern inside another one, a guard on a constructor, several inputs | `match true with` and a test for each arm, behind which its names are bound |
| A name of another module, as `shapes.line` or `line` behind an import | `shapes.line`, and an import of the module |
| `(x @ 1 : t)` | An input. How often the body uses it says nothing to S0. |
| `checked.add`, `checked.sub` and `checked.mul` of `u32` | A function `checked_add` and so on, which the module gets with the first use |
| `div`, `mod`, `quot` and `rem` of unsigned numbers | `/` and `%` |
| A name of a type for another one | Nothing, unless it is public |
| `x |> f a` | `f a x`. If `x` is not a name or a numeral, it gets a name first, so it still runs first. |
| `/ diverge` | Nothing. S0 names no effects. |

A call in last position stays one, so C0 makes a loop of it.

Tuples of S0 lie in the frame, and two modules agree on their types. A sum of S0 whose
payload has several words takes memory for each value until the program ends. So a loop
that makes a million `option (u32, u32)` or as many values of such a private sum runs in
any memory. One that makes as many of a public sum may stop, since S0 callers match on
it, and so may one of a sum that holds itself, as a tree does.

A public name keeps its spelling, and the module is refused if S0 cannot read it. Any
other name changes when S0 would refuse or mistake it: when it hides another one, is a
word that S0 keeps, as `size`, has letters other than `a` to `z`, or looks like a name
of the writer. It then ends in the number of its node, as `count_at41`.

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
alike, or if it passes on names of a module, as in `let {public} env.demo.shapes.(area)`.
The words of the prelude are no loss there.

## The border

A caller in S0 can give 256 where the source says `u8`. So a public function whose inputs
have fewer values than their S0 types becomes two: one with its name checks what it gets
and ends the program with exit 1 if the type has no such value, and a private one with the
body, which every call inside the module takes. The checks look into tuples, records, new
types, options and sums, and ask an array or a fixed-length slice for its length.

[border.lyr](border.lyr) refuses a public function that S0 could call in a way that the
source forbids: with an erased input, or with two buffers if it writes to one of them, as
a caller could give the same one twice. A function, an owner and a type parameter are
refused as types, and a public record as well if S0 cannot read one of its labels.
Everything but `let {self}` and a plain `let` is public here.

## Not yet

Every form that the table leaves out: numbers of 64 and 128 bits, floating point, texts,
functions as values, type parameters, ranges, arrays by themselves, cells and stores,
effects other than `diverge`, patterns on texts and `new t with`. S0 has the
[limits](../bootstrap/c0/core/README.md) of C0: 62 words in the frame of a function and
48 levels of expressions. Inputs of more words end the writer with `limit bindings` and
46 locals in a row are the most before `limit nesting`, each at the name of the
declaration. The locals of a function and the arguments of its calls count too, and
where only these pass a limit C0 refuses the written text.

## Files

[module.files](module.files) names the files of the filter in their order: what the
filters of the [checker](../elaborate/README.md#add-a-file) share, some more files from
there and these.

1. [output.lyr](output.lyr) holds the written text and counts what the module needs.
2. [names.lyr](names.lyr) chooses a name for each binder and declaration.
3. [imports.lyr](imports.lyr) writes names from other modules and imports.
4. [types.lyr](types.lyr) writes types.
5. [options.lyr](options.lyr) writes options, results and values that nobody reads.
6. [sums.lyr](sums.lyr) writes sums whose payloads need no memory.
7. [expressions.lyr](expressions.lyr) writes expressions, operators and bindings.
8. [calls.lyr](calls.lyr) writes calls and the forms of the prelude.
9. [records.lyr](records.lyr) writes constructions and reads fields.
10. [matches.lyr](matches.lyr) writes matches.
11. [patterns.lyr](patterns.lyr) writes patterns, their tests and their names.
12. [border.lyr](border.lyr) writes the checks of public functions.
13. [limits.lyr](limits.lyr) looks for what C0 cannot read.
14. [main.lyr](main.lyr) writes the declarations and is the filter.

[Suite 67](../../tests/compiler/modules/README.md) runs written modules in S0. The
[document suite](../../tests/compiler/document/README.md) writes every program of the
conformance cases and compares its value with that of the evaluator.
