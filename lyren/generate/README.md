# Next-dialect code generation

This library translates a complete next-dialect unit from the
[syntax library](../syntax/) to S0 source, which C0 compiles to B0 and
the native backends to machine code. It covers the fragment that
[construction in place](../.x/spec/25-placement.md) needs: recursive
sums, constructors, functions with typed inputs that may call
themselves, local bindings, `u32`, `bool`, unit, providers as values,
preallocated providers and the
[first-class handlers](../.x/spec/28-computation.md#handler-values)
`alloc p` and `attempt` with their scopes `with h (e)` and
`let _ := with h;`. The generated program requests each payload slot
from the selected provider, in evaluation order, and undoes what it
holds on every failure. The [next-dialect checker](../elaborate/)
reads only a part of this fragment, with no signature that names `alloc`
or `fail`, so the generator resolves it itself and refuses everything
else.

`alloc.in p e` is the earlier stage spelling of `with (alloc p) (e)`.
[placement.jsonl](../.x/tests/placement.jsonl) still uses it, and it
lowers the same way.

The generator does not parse. The checker's parse filter writes a tree
image and the generator loads it, so its units carry only the parser's
arena. Build the parse filter as the [checker](../elaborate/) describes.
Generation runs in two filters, since one unit would not fit C0: the
collect filter reads the image and writes the table of the unit's
declarations, and the generator reads the image and that table and
writes the program. Both units start with the same files:
`lyren/syntax/arena.lr`, `lyren/elaborate/tree.lr`,
[arena.lr](arena.lr), which holds the registers, tables, limits and
verdicts, [declarations.lr](declarations.lr), which finds names and
reads written types, literals and the prelude's words, and
[report.lr](report.lr), which writes the output and a verdict. These
files follow in this order, one LF between files.

| Collect filter | Generator |
| --- | --- |
| [lyren/syntax/text.lr](../syntax/text.lr) and [fragments.lr](../syntax/fragments.lr) decode a literal's fragments. | [emit.lr](emit.lr) writes the output, a text as an S0 literal, and counts frame words. |
| [collect.lr](collect.lr) collects names, reads sums, constructors, their fields and providers, decodes the literals, writes the table and is the filter. | |
| | [expressions.lr](expressions.lr) lowers names, literals, groups and sequences, and emits the steps that can fail. |
| | [applications.lr](applications.lr) lowers constructors, options, calls, `u32` and `alloc.in`, and installs and restores providers. |
| | [handlers.lr](handlers.lr) lowers handler values, scopes and bindings with a handler, and discards their results. |
| | [functions.lr](functions.lr) loads the table, types and emits functions and the entry, and provides `generate_unit`. |
| | [regions.lr](regions.lr) tracks which providers a value reaches and opens and closes local providers. |
| | [boxes.lr](boxes.lr) lowers `box e` and the direct initializer `box.init e`. |
| | [matches.lr](matches.lr) lowers matches on a word, a bool, an option or a sum, read in place or consumed, one group per arm. |
| | [comparisons.lr](comparisons.lr) lowers `<`, `>`, `<=` and `>=` of words, `&&`, `\|\|` and `!`. |
| | [bits.lr](bits.lr) lowers `&`, `\|`, `^`, `~`, `<<` and `>>` of words and writes the helpers they call. |
| | [main.lr](main.lr) is the filter. |

Drop indentation, whole-line comments and spaces that separate no two
tokens from both units with [bind_input.lr](../build/native/bind_input.lr)
as the workspace builder does. The collect filter reads an image on
standard input and writes the table: the bytes `LTD2`, the numbers of
declarations and of declared providers as words, the declaration
records, the name buckets, the numbers of texts and of their bytes as
words, the text records and the text bytes, as they lie in the
generator's arena. A recovered tree or one without declarations gives an
empty table, so the generator reports it. The generator reads a request byte, the image and
the table, and prints the program. Either filter prints one verdict line
instead and traps, so no partial table or program escapes, and a verdict
of the collect filter is the generator's: the first verdict wins, as in
one filter. The request names the build restriction: `G` none, `H`
`no_heap`, `A` `no_alloc`. `V` has none, and its program also prints
main's value after the outcome, see [Values](#values). A malformed image
or table is an unsupported tree, and a table's links are not checked,
as an image's are not. Join [runtime.lr](runtime.lr) and the program
with one LF and compile the result with C0.

```text
$ printf I | cat - unit.lr | parse > unit.image
$ collect < unit.image > unit.table
$ printf G | cat - unit.image unit.table | generate > program.lr
```

## Example

The chapter's tree, with a counting arena of three slots:

```lr
let tree :=
  | a -> (
    | leaf a
    | node (tree a, tree a)
  )

let sample :=
  | -> node (leaf 1, leaf 2)

let r := arena 3

let main :=
  | -> with (alloc r) (sample ())
```

`sample` becomes this function. Both leaves are built before the parent
requests its slot, and a failed request drops the fields it held right to
left. A comment names the constructor of each request, so the layout and
tag codes that `slot_place` takes need no lookup.

```lr
let lr_sample :=
  | (m : bytes) : (u32, u32) -> (
    // leaf
    let (v1, v2) := slot_place m 1 0 1 0;
    match v1 with
      | 1 -> (1, 0)
      | _ -> (
        // leaf
        let (v3, v4) := slot_place m 1 0 2 0;
        match v3 with
          | 1 -> (
            let _ := slot_drop m v2;
            (1, 0)
          )
          | _ -> (
            // node
            let (v5, v6) := slot_place m 15 1 v2 v4;
            match v5 with
              | 1 -> (
                let _ := slot_drop m v4;
                let _ := slot_drop m v2;
                (1, 0)
              )
              | _ -> (
                (0, v6)
              )
          )
      )
  )
```

The program prints `r+1`, `r+2`, `r+N`, `heap 0` and `success`. With
two slots it prints `r+1`, `r+2`, `r!N`, `r-2`, `r-1`, `heap 0` and
`fail oom`.

A function that writes its result type may call itself:

```lr
let build :=
  | (n : u32) : tree u32 -> match n with
    | 3 -> leaf 3
    | _ -> node (leaf n, build (n + 1))
```

With seven slots in `r`, `with (alloc r) (build 0)` prints `r+0`,
`r+1`, `r+2`, `r+3`, then `r+N` three times, each parent after its
children. With five, the second parent fails, and each call drops what
it holds: `r-N`, `r-3`, `r-2`, then `r-1` and `r-0`.

## Values

The [next-dialect checker](../elaborate/) and the
[reference evaluator](../interpret/) read a program whose `main` takes
unit. The same image runs natively:

```lr
let add :=
  | (a : u32) (b : u32) : u32 -> a + b

let main :=
  | () -> add 2 3
```

```text
$ printf C | cat - add_call.image | elaborate
accepted
$ printf R | cat - add_call.image | interpret
entries 0 body - drops - value 5
$ collect < add_call.image > add_call.table
$ printf V | cat - add_call.image add_call.table | generate > add_call.s0
```

A unit input binds nothing and takes no parameter, so `lr_main` takes
the machine alone. Request `V` ends the entry with a report:

```lr
let main :=
  | (_ : u32) -> (
    let m := machine_new 0;
    let (outcome, result) := lr_main m;
    let _ := machine_finish m outcome result 0;
    report_word outcome result
  )
```

The program prints `heap 0`, `success` and `value 5`. A value is
reported as the evaluator prints it, a word in decimal, a bool as `true`
or `false`, unit as `()`,
text between quotes, as `value "hello Lyren"` for RUN.UNIT.002, and an
option of a word as its constructor applies, `none` or `some 3`, and
only after a success. A value of another type has no report yet, so `V`
leaves such an entry unsupported. Requests `G`, `H` and `A` print no
value, and the programs they give are the same as before `V` existed.

The evaluator's [panic-free fallback](../.x/tests/execution/interpret/panic_free_fallback.lr)
matches an option of a word, and its `payload none` reports `value 0`
natively too. An option is a value, never a slot:

```lr
let lr_payload :=
  | (m : bytes) (v1 v2 : u32) : (u32, u32) -> (
    match v1 with
      | 2 -> (
        (0, v2)
      )
      | _ -> (
        (0, 0)
      )
  )
```

Its input `o` is the parameters `v1`, the tag, and `v2`, the payload,
and the arm `some x` reads `x` from `v2`, as [Lowering](#lowering)
describes for options.

## Fragment

| Declaration | Meaning |
| --- | --- |
| `let t := \| a -> ( \| c a \| d (t a, t a) )` | A sum with at most one type parameter. |
| `let f := \| -> body` | A nullary function. |
| `let f := \| () -> body` | A function of the unit input, which binds nothing. |
| `let f := \| (p : provider) (t : tree u32) -> body` | A function with typed inputs. |
| `let f := \| (n : u32) : tree u32 -> body` | A function that writes its result type, so it may call itself. |
| `let f : u32 -> string := \| (n : u32) -> body` | A function whose signature types its one clause. |
| `let r := arena 3` | A preallocated counting provider with three slots. |
| `let main := \| () -> body` | The entry, a function of no input or of the unit input. |

An input's type is `u32`, `bool`, `str`, `string`, `option u32`, `provider` or
a declared sum, applied or not, or the input is `()`, which matches
unit. The prelude's types other than `option` take no argument, so
`str u32` is unsupported, as the checker reads it. A function takes at
most 14 inputs besides unit ones.

A signature is an arrow from each input's written type, `()` for a unit
input, to the result, as `string -> string` for `| (t : string) -> body`.
The collect filter compares it with the clause's written inputs and
result, and the generator checks the body against the result it writes,
as against a written result type, so `let f : u32 -> string := | (x :
u32) -> x` is rejected for type at the body, where the checker rejects it
at the signature. A signature that differs from its clause, one with
effects, one of several clauses and one of anything but a function are
unsupported.

Every constructor has no payload, one field or a parenthesized pair of
them, as in `( | nil | cons (a, list a) )`. A field is the type
parameter, `u32` or a declared sum, applied or not. A field of the
parameter holds one word, so the parameter is instantiated at `u32`
only, and a written type such as `tree bool` is unsupported.

An expression is a `u32` literal, a text literal, ordinary, multiline or
raw, whose holes hold a word or a text, a `string`, `()`, a local, a
declared provider,
`c e` or `c (e, e)` for a constructor, `none` and `some e` of a word
`e`, `log t` of a string `t`, whose value is unit,
`f ()` or `f a b` with every argument and no more,
as `f () 3` for a nullary `f` would apply a word,
`u32 e`, `a + b`, `a - b` and `a * b` of two words, which wrap modulo
2^32 as chapter 14 reduces unsigned operations, so `0 - 1` is
4294967295, `a & b`, `(a | b)`, `a ^ b` and `~a` of words, `a << 3` and
`a >> 3` by a numeral below 32, `a < b`, `a > b`, `a <= b` and `a >= b` of two words, `true`,
`false`, `a && b`, `a || b` and `!a` of bools, `box e`, `box.init e`, the handler `alloc p` for
any provider expression `p`, the handler `attempt`, a scope `with h (e)`
for any handler expression `h`, `alloc.in p e`, a parenthesized
expression or a sequence of `let x := e;` and `let _ := e;` bindings and
discarded expressions that ends with an expression. `let x : t := e;`
checks `e` against the written type `t`, as a body is checked against a
written result, so `let b : bool := 3;` is rejected for type at `3` and
`let s : str := "a";` lends the literal's text. In a sequence,
`let _ := with h;` protects the rest of the sequence with the handler
`h`, as `let _ := with (alloc r);` and `let _ := with attempt;` do, and
`let a := arena 3;` opens a local provider for the rest. A match takes a
`u32` subject and unguarded arms: `u32` numerals that no earlier arm
names, then a final `_` or name, which binds the value for its arm, as
in `match k with | 0 -> leaf 7 | n -> leaf n`. A match on a local of a
declared sum reads it through a shared loan, as in
`match t with | leaf x -> leaf x | node (_, _) -> leaf 0`: each arm
names a constructor of the sum with a pattern for each field, or is a
final `_`. A word field's name binds a copy. A handle field's name takes
the field, so the match consumes its subject, as `mirror` does:

```lr
let mirror :=
  | (t : tree u32) : tree u32 -> match t with
    | leaf x -> leaf x
    | node (l, r) -> node (mirror r, mirror l)
```

A sum that no local holds, such as `find 3` in
`match find 3 with | some x -> leaf x | none -> leaf 0`, is matched the
same way. A match on an option of a word takes `some` with a name or `_`
for the payload, `none` and a final `_` or name, unguarded, and without
the final arm needs both constructors. A match on a bool takes `true`,
`false` and a final `_` or name the same way. A constructor of another
type is a type error in either and in a match on a word. The prelude gives `option`,
`some` and `none`, unless the unit declares its own, as the cases of the
[placement replay](../../tests/compiler/placement/README.md) do.

## Lowering

Every generated function takes the machine and returns a status and a
value. Status 1 means it failed and already dropped what it held.

- **Order.** Evaluate a constructor's fields once, left to right, then
  request one slot from the selected provider and move the fields into
  it. A field is a word or a handle, so nothing larger is staged. A
  constructor without a payload requests no slot: its value is an
  immediate tag, as chapter 25 permits, so `cons (1, nil)` costs one
  slot and `nil` alone none, even under `no_alloc`.
- **Unwinding.** An owned field, an owned local and an installed
  provider each push an entry. A request or a call that fails opens a
  group whose first arm undoes the live entries newest first: it drops
  handles and restores providers, then returns the failure. The rest of
  the function nests in the second arm.
- **Handlers.** A handler is an ordinary value. `alloc p` evaluates `p`
  once and holds its number, so it copies and can be bound, reused and
  returned, and it reaches what `p` reaches. Making or binding it
  requests nothing and installs nothing. `attempt` holds nothing.
- **Scopes.** `with h (e)` evaluates `h` once under the surrounding
  provider. For `alloc p` it installs `p`, evaluates `e` right there and
  restores the previous provider on success and in every failure arm.
  Nothing delays `e` in a thunk, wraps its value or moves a value that
  `e` merely names to `p`. `let _ := with h;` does the same for the rest
  of its sequence, and `alloc.in p e` is `with (alloc p) (e)`. A value
  of another type is no handler: rejected for type.
- **Failure handlers.** `attempt` runs what it protects in a group of its
  own. A failure arm inside it ends that group instead of the function
  and undoes only what the protected part acquired, so the enclosing
  provider and locals survive. The status and the value form a result,
  which can only be discarded so far: a discarded result drops its owned
  value only when the handled computation succeeded.
- **Ownership.** A use of an owned local moves it and clears its entry,
  and a second use is rejected. An owned local still held when its scope
  ends is dropped there. A discarded owned value is dropped at once.
- **Calls.** Arguments are evaluated once, left to right, under the
  caller's provider, before the callee runs. Each waits on the unwind
  stack, an owned one as a live entry and a copy as a dead one, so the
  call reads them in order from the top. From the call on the callee owns
  them: their entries leave before the failure arm, and the callee drops
  an owned input on every exit where it still holds it, the last input
  first. A declared provider used as a value is its number.
- **Unit.** `()` holds nothing, so its operand is zero, a unit input
  takes no parameter of the generated function and a unit argument
  passes none: `five ()` for `| () : u32 -> 5` calls `lr_five m`. A
  word where unit is expected, as `five 3`, and unit where a word is, as
  `next ()` for `| (n : u32) : u32 -> n + 1`, are type errors at the
  argument, where the checker rejects them too.
- **Options.** An option of a word is a value of two words, its tag and
  its payload, in two consecutive variables, and it requests no slot:
  chapter 25 asks for a handle to a tagged payload only of a directly
  recursive sum. An input of `option u32` takes two parameters and an
  argument passes both. A group's status is 1 when it failed, so a group
  that gives an option gives the tag as its status and the payload as its
  value, and the tags stay apart from a failure: `none` is 0 and `some` is
  2. `(1, 0)` still ends every failed group, and the runtime counts any
  status but 1 as a success. A match reads the tag in S0, and `some x`
  binds `x` to the payload's variable.
- **Bools.** A bool is the word 0 or 1, since S0's own `bool` cannot be a
  generated function's value. `true` and `false` stand for `1` and `0` and
  take no variable. S0 compares unsigned words with `<` alone, so
  `a > b` is `b < a` after both operands ran in order, and `a <= b`
  negates `b < a`:
  `let v3 := match v2 < v1 with | true -> 0 | false -> 1;`. `!a` is
  `1 - a`.
- **Bits.** S0 has no operator on bits, so they become its arithmetic.
  `~a` is `4294967295 - a`, `a << 3` is `a * 8`, `a >> 3` is `a / 8` and a
  mask of low bits such as `a & 255` is `a % 256`. Any other `a & b`,
  `a | b` or `a ^ b` calls `word_and`, `word_or` or `word_xor`, which only
  a program that joins bits ends with. `word_and` adds sixteen digits of
  two bits: digits `a` and `b` have the product 0, 1, 2, 3, 4, 6 or 9,
  and `177 % (a * b + 1) % 4` is the digit of `a & b` for each. `a | b` is
  `a + b - word_and a b`, and `a ^ b` takes the shared bits off twice.
  See their [cost](#limits-and-cost). A count of 32 or more is a type
  error, as in the checker. A count that is no numeral is unsupported: it
  needs the check of
  [chapter 30](../.x/spec/30-execution.md#operation-preconditions), whose
  failure this generator does not raise yet.
- **Logical demand.** `a && b` and `a || b` match the word of `a`. The
  arm that it decides is `(0, 0)` or `(0, 1)`, and the other one runs `b`
  in a group of its own, as a match arm runs, so nothing of a skipped `b`
  happens and a failure inside it undoes only what `b` acquired before the
  expression fails and undoes the rest. `b` may not move an owned value
  from outside, which the deciding arm would still hold. That is
  unsupported, as for a match arm. The requests of `b` count under
  `no_heap` and `no_alloc` whether it runs or not, and a call in `b` is
  checked, so it is no tail call.
- **Text.** A text value is a word that names its text in the machine,
  so it copies, and it takes no variable: a literal stands for
  `(text_of m N "hey")`, which copies the text the first time under the
  literal's node `N` and finds it there after. The text is what the
  collect filter decoded with [fragments.lr](../syntax/fragments.lr):
  escapes read, a multiline literal's framing line breaks and closing
  indentation gone and a raw literal's bytes kept. The S0 literal spells
  a quote, a backslash and every byte outside printable ASCII as `\xHH`,
  which C0 reads as that byte, so `"a\tb"` stands for
  `(text_of m N "a\x09b")`.
- **Holes.** A literal with holes makes a new `string` each time it runs,
  each hole's value rendered between its fragments, as chapter 14 asks.
  The values come first, left to right: a word in decimal, which
  `text_word` renders into a text of its own, and a text as it is. Then
  `text_open` starts the string, `text_put` copies each fragment and each
  value in source order and `text_close` ends it, so nothing else builds
  in between and the string lies in one piece. A fragment is a text under
  the node of the hole after it, or of the literal for the last one, and
  an empty one puts nothing. A hole of another type is unsupported, and
  so is a literal with holes where a `str` is checked, which cannot hold
  new text, as in the checker. `str` and `string` stay
  two types, as the checker reads them. A literal is a `string`, and
  where a `str` is checked, a literal in any parentheses lends its text
  and is a `str`, as `greet "Lyren"` for a `str` input. A match or a
  sequence there would check its parts against `str`, which the
  generator does not do yet, so a `string` from one is unsupported, and
  any other `string`, as an input of `string` passed on, is a type error.
  `log` takes a `string`, so `log t` of a `str` is a type error too.
- **Types.** A function is typed by lowering it without output, a callee
  on its first call, then lowered again with output. Both passes follow
  the same path. A written result type is the function's type, and the
  body is checked against it, as text describes. A match that is the
  body checks each arm against it, as the checker does, so under `: str`
  the arm `"b"` lends its text. Any other mismatch rejects the function
  for type.
- **Recursion.** Only a function that writes its result type may call
  itself. Such a call has the written type and reads what the previous
  pass found: the first requests and the regions that the result may
  reach. Typing repeats until those stop changing. A first request
  changes once and regions only grow, so a few passes settle them, and
  limit 4 stops a function that has not settled in 40. A function `turn`
  with providers `p`, `q` and `t` that calls `turn q t p 0` settles in
  four passes, and its result may reach all three. A call of another
  function whose typing is still running, as when two functions call
  each other, is unsupported recursion. Termination is not checked:
  [chapter 08](../.x/spec/08-recursion.md) certifies total recursion by
  a descending argument, or lets a runtime definition carry `diverge`,
  while the generator accepts `build`, whose argument grows toward its
  arm `3`, with neither.
- **Tail calls.** A call that is a match arm's whole body, when the arm
  holds nothing else, gives the callee's status and value as the arm's,
  unchecked. A match that is a function's body, when the function holds
  nothing, gives the selected arm's status and value as the function's.
  So a function whose body is a match and whose arm calls the function
  makes an S0 tail call, which runs in constant depth as
  [rule R044](../.x/spec/index.json#L264) asks of tail calls:
  `| (n : u32) : u32 -> match n with | 100000 -> n | _ -> count (n + 1)`
  returns. A call that an arm outlives, as when the arm still holds an
  owned local or adds to the call's value, stays a step. R044's own
  case, `even` and `odd` calling each other, waits on mutual recursion.
- **Restrictions.** `no_heap` and `no_alloc` are build conditions on the
  work main reaches, not declaration attributes. Each function records
  its first slot request and its first one that no provider it installed
  serves, a call reaching its callee's at the call. Under `no_alloc` any
  request main reaches is rejected for effect, under `no_heap` one the
  heap would serve. An unreached function never counts.
- **Regions.** A local provider closes when its scope ends, on every
  exit. Each variable has the set of providers its value may reach: the
  local providers its function opened, its inputs and the provider its
  caller selected. A slot's handle reaches the provider that granted it
  and whatever its fields reach, and moving a handle to another provider,
  as `with (alloc r) (x)` does, changes nothing. A handler `alloc a`
  reaches `a`, so it cannot outlive a local `a` even when it was never
  installed. A call's result reaches what
  its callee's summary names, with the arguments and the selected
  provider in place of the inputs and the caller's provider. A value that
  reaches a local provider when the provider's scope ends is rejected for
  region, whatever outlives it, so a longer-lived parent never prolongs a
  child.
- **Direct initialization.** `box e` is an ordinary strict call: it
  evaluates `e`, then requests the box's slot, like a constructor with
  one field. `box.init e` reserves the box's slot first and runs `e`
  only when the reservation succeeds, then fills the slot once with its
  value. A failure of `e` returns the reserved slot, which never held a
  payload, so it prints no cleanup. The value of `box.init` must own a
  slot, since the reservation already promises a handle.
- **Matches.** The subject is evaluated once, then S0 selects one arm.
  Each arm runs in a group of its own whose floor is the unwind stack as
  the match found it, like the part that `attempt` protects: a failure
  inside the arm undoes what the arm acquired, and then the match fails
  and undoes the rest. Only the selected arm runs, so a destination threads
  through it: `box.init (match k with | 0 -> leaf 0 | _ -> leaf 1)`
  reserves the box, then builds one leaf. Every arm gives the type that
  the match is checked against, or else the first arm's type, as the
  checker checks each arm against the result that earlier arms fixed.
  After an arm of `string`, an arm of `str` is unsupported: the checker
  accepts it where a `str` is expected around the match, which the
  generator does not see, and rejects it anywhere else. The value
  reaches what any arm's value reaches. A
  match without a final `_` or name is rejected for coverage, and C0
  would refuse a repeated or an unreachable arm, so those are
  unsupported.
- **Matches on a sum.** A local subject must still hold its value. The
  match reads it where it is: `slot_tag` selects the arm by the
  constructor's tag, and an arm copies its word fields with `slot_word`
  before its body. Nothing is moved, so the local keeps the value and its
  scope drops it, as `r+5 s+5 r-5` shows for a leaf read under `s`. A
  sum that no local holds belongs to the match, which drops it once the
  selected arm has its value, or with the rest when the match fails:
  `match sample () with | leaf x -> leaf x | _ -> leaf 9` prints
  `heap+9` before `heap-N heap-2 heap-1`. Without a final `_` every
  constructor needs its arm, and a constructor of another sum is a type
  error.
- **Consuming matches.** Reading a handle field in place would make it a
  loan into the value. So when an arm names a handle field, the match
  consumes its subject instead, as
  [chapter 26](../.x/spec/26-destruction.md) allows for a value without a
  custom destructor: a local subject moves into the match, and the local
  is then moved. An arm that names a handle field reads every handle
  field of its constructor into a value it owns, under its name or none,
  then frees the node with `slot_free`, which prints nothing. Any other
  arm holds the whole value. Each arm drops what it still holds at its
  end, after its value, so `mirror` of `sample ()` prints
  `r+2 r-2 r+1 r-1` between the input's `r+N` and the new node's.

## Runtime

A machine holds the providers, the slots they granted and the provider
that serves the next request. The heap is provider zero. A request on a
provider without capacity fails and never falls back to the heap. Each
grant, failed request and payload cleanup prints one event: the
provider's name, `+`, `!` or `-`, then `N` for a payload that holds a
handle or its first word otherwise. A log entry is an event too, `log`
and its text, in order with the others, so `(log "start"; note 4)`
prints `log start`, then the callee's `log note`. The evaluator's
request `L` lists the same entries, as in `logs start,note`. A log entry
and a reported value spell their text as the evaluator prints it, so
one line holds any text: a quote, a backslash and a `$` take a
backslash, a tab, a line break, a carriage return and NUL take `\t`,
`\n`, `\r` and `\0`, any other control takes `\u{H}`, and every other
byte, UTF-8 beyond ASCII included, stands for itself. A text lives in a
table of 64 texts and 4,096 bytes, in which `text_of` copies a literal's
text the first time it runs, so a literal that a loop runs again takes
no more room. Limit 12 keeps every generated program within the table,
so a full table, which would be a fault, stays out of reach. A text that
the program builds lives in a second table, of 256 texts and 16,384
bytes. Built texts copy, as every text does, so nothing frees them yet,
and the 257th built text or the 16,385th byte is a fault: `log "${n}"`
builds two texts a turn, so 128 turns fit and a 129th stops with
`fault: text space full`.
Dropping a node reports it, then drops its fields right to left. A
constructor without a payload stores
nothing: its value is an immediate tag from `tag_immediate`, above every
slot's handle, which no provider grants and whose drop prints nothing.
A match reads a value's tag with `slot_tag` and its fields with
`slot_word`, and reading a slot that is not live is a fault. A match
that took a node's fields frees the node with `slot_free`, which prints
nothing.

Slots are never reused, so the machine checks ownership as it runs. A
request fills a fresh slot exactly once, and dropping a slot that is not
live is a fault. At the end the result must own every live slot exactly
once after a success, and no slot may be live after a failure. A fault
prints its reason and traps. The final teardown runs no drops, so it
prints no events. Then the machine prints `heap` with the number of heap
grants, and `success` or `fail oom`.

A local provider takes the next free number when it opens. When it
closes, none of the slots it granted may still be live, and a later
request on it is a fault, so an escape the generator missed would stop
the program. Scopes nest, so the newest provider closes first and frees
its number for the next one. Each number counts its generations, and a
provider's handle is its number plus 16 times its generation, so a
handle that outlived its provider faults instead of reaching the one
that took its number. A loop that opens one arena per step therefore
runs as long as it likes, while at most 15 providers, declared and
local, are open at once. A reserved slot is filled once or returned,
and one left reserved at the end is a fault too.

## Verdicts

The first verdict wins and the filter prints it with its source offset,
as in `rejected type@312`. A missing feature or an exhausted limit is
never a rejection, and neither is a recovered tree, since a construct
that the parser does not read yet leaves repairs too. The one exception
is a scope without its body: chapter 28 gives every scope a
parenthesized body, and the parser keeps a missing body where the
handler is not followed by one, as in `with (alloc r)`. Such a tree is
rejected for `syntax` at the first such scope, whatever else the parser
repaired, while `(let x := with (alloc r))`, a binding without the rest
it scopes over, stays an unsupported tree.

A name that no local, declaration or word of this generator gives a
meaning is rejected for `scope`, as `missing 3` is, at the same offset
where the checker rejects it. A word of the
[prelude](../elaborate/words.lr) that this generator does not read yet,
as `u8` or `await`, is unsupported `name` instead, never out of scope.

| Verdict | Detail |
| --- | --- |
| `rejected` | `scope`, `type`, `ownership`, `effect`, `region`, `syntax` or `coverage` |
| `unsupported` | `tree`, `declaration`, `recursion`, `input`, `field`, `expression`, `instance`, `entry`, `name` or `handler` |
| `limit` | the number of the exceeded limit below |

## Limits and cost

| Limit | Bound |
| --- | --- |
| 1 | 256 declarations, constructors included, in 256 name buckets |
| 2 | 128 locals in scope |
| 3 | 256 unwind entries |
| 4 | 200,000 steps |
| 5 | depth 28: nested expressions and bindings |
| 6 | 56 frame words per generated function, counting every binding |
| 7 | 24 open groups per generated function |
| 8 | 49,152 bytes of output |
| 9 | 15 providers |
| 10 | 4 functions typed within one another |
| 11 | 16 local providers per function |
| 12 | 64 decoded text literals with 4,096 bytes of text |

B0 code has 255 native frames. A level of depth takes at most six and a
nested typing about eight, so the depth and nesting limits keep the
generator clear of a silent native trap. The frame-word and group limits
keep each generated function within C0's 62 frame words and nesting.
A generated program runs in the same 255 frames, and nothing counts its
calls yet. A tail call takes none, but every other call takes one: on
Apple silicon `count (n + 1) + 0` from `0` up to `252` under `main`
returned, and one level more trapped silently with exit status 1.
A scope holds its handler, the previous provider and a live entry that
restores it, so eight nested scopes around a leaf fit one function and
a ninth reaches limit 6 before any output. A local provider takes two
frame words, its binding and the wildcard of its close, so thirteen fit
one function and a fourteenth reaches limit 6 at the first one, whose
close comes last. Limit 11 is a bound that limit 6 keeps out of reach.
A comparison or `!` takes one variable and `&&` or `||` two and a group,
so a function that only joins names with `&&` fits thirteen of them, or
nine comparisons.
A shift by a numeral, `~` and a low mask take two B0 instructions beside
the read of their operand. A call of `word_and` takes 1,516 and one of
`word_or` or `word_xor` about 1,790, where an addition takes 34, because
C0 reads a word from memory in some 30 and each digit reads both. A loop
of 1,000,000 calls took about 2.4 µs for each on Linux x86-64, a shared
machine. A table of 256 nibble pairs in the machine took as long, and a
loop over the 32 bits more than ten times as many instructions. So a
format that packs disjoint fields is much cheaper with `+` than with `|`.
The three helpers take 1.2 KB of the output, and `word_and` 371 B0
instructions of a program that calls it.
Fifteen declared providers fit, and a sixteenth reaches limit 9 at its
capacity. Four functions typed within one another fit, and a fifth
reaches limit 10 at its name. The collect filter counts every literal of
the tree that decodes, run or not, before any program is written, so
limit 12 is its verdict: 64 texts of 64 bytes fit, and a 65th text or a
4,097th byte reaches it at that literal.

The arena takes 70,528 bytes beside the syntax arena in each filter.
The generator's trimmed unit has 88,799 of the 143,359 input bytes and
about 23,500 of the 36,998 tokens that the [wide compiler](../bootstrap/c0/core/README.md#units-with-more-tokens)
reads, and the collect filter's 40,567 bytes and about 11,100 tokens with the
text and fragment decoders. In one unit, before the collect filter took the declarations,
generation had 81,152 bytes and 21,964
tokens, so the next feature had no room. The parser's node builders,
which took 1,626 bytes and 525 tokens of each, stay out of the syntax
arena that both join, and so do the registers and the token table of a
parse in progress, 1,917 bytes and 565 tokens, which live in
lyren/syntax/tokens.lr. The second filter reads the image again: on
darwin-01 a unit of 240 functions, a 77,824-byte image, took 0.07 s to
collect and 0.15 s to generate, as long as one filter took for both.
While it still parsed its input, before the trim dropped spaces between
tokens, it had 81,179 bytes and 19,799 tokens.
The runtime holds 4,096 slots, 64 literal texts and 256 built ones in
89,472 bytes and walks trees recursively for drops and the final check.

## Not yet

Other handlers, naming a handler's input as in `let x := with h;`,
a written type of a local provider, as in `let p : provider := arena 3;`,
inputs of handler type, results kept or returned, partial application
and several clauses, other instantiations of a type parameter, guarded
arms, an arm that moves an owned value from outside the match, reading a
handle field through a loan without consuming the value, division,
`==` and `!=`, since [chapter 10](../.x/spec/10-elaboration.md#binding-update-and-equality)
gives this dialect no default `==`, a chain such as `a < b < c`, an order
on anything but words and the other operators,
explicit region annotations, a direct initializer that names its
destination, pinning, cancellation and direct arrays are missing, and so
are grouped inputs such as `(a b : u32)`, which the checker does not
read either, options of anything but a word, as `some (some 3)`, which
the checker accepts, guarded option arms, a report of a value other than
a word, a bool, unit, text or an option of a word, the other prelude words that
the checker reads, as `u8`, a `bool`, `str` or `string` field, a match or a
sequence checked against `str`, a hole of another type than a word or a
text, as a bool, and freeing a built text.
Functions that call each other and a function that calls itself
without a written result type are unsupported, termination is not
checked, and no generated program bounds its own call depth. See the
[placement replay](../../tests/compiler/placement/README.md).
