# Lowering

How the [generator](README.md) turns a checked unit into an S0 program.
Its [runtime](runtime.md) holds the machine named here.

Every generated function takes the machine and returns a status and a
value. Status 1 means it failed and already dropped what it held.

- **Order.** Evaluate a constructor's fields once, left to right, then
  request one slot from the selected provider and move the fields into
  it. A slot has two payload words, which the fields take one after the
  other. Where they need more, a field of several words goes into a block
  of its own first, as the elements of an [array](arrays.md) do, and its
  payload word names the block. A constructor without a payload requests
  no slot: its value is an immediate tag, as chapter 25 permits, so
  `cons (1, nil)` costs one slot and `nil` alone none, even under
  `no_alloc`.
- **Sums that copy.** This is so for a sum that names itself or holds an owner. The
  value of any other one is a row of words that copies, see [sums](sums.md), and
  its constructors request nothing.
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
  provider and locals survive. The status and the value form a
  [result](results.md). One that a sequence discards drops its owned value
  only when the handled computation succeeded.
  An owned local from outside may move into the protected part before its
  steps that can fail. One that would move after such a step is unsupported
  `expression`, since nothing would own it once the step failed.
- **Ownership.** A use of an owned local moves it and clears its entry,
  and a second use is rejected. An owned local still held when its scope
  ends is dropped there. A discarded owned value is dropped at once.
- **Calls.** Arguments are evaluated once, left to right, under the
  caller's provider, before the callee runs. Each waits on the unwind
  stack, an owned one as a live entry and a copy as a dead one, so the
  call reads them in order from the top. From the call on the callee owns
  them: their entries leave before the failure arm, and the callee drops
  an owned input on every exit where it still holds it, the last input
  first. A declared provider used as a value is its number. The input of a
  pipeline runs before the other arguments, and its operand and its type
  wait below them in two entries until the call takes it as the last one, so
  a failure of the stage drops it. A numeral there runs nothing, so it takes
  its turn and the type that the arguments before it give it, a `u8` in
  `3 |> pick (u8 1)`.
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
- **Options of more words.** An option of any other type that copies is its tag
  and then the words of what it holds, so `some (u64 3)` takes three. The words
  of `none` are all zero. It passes and leaves a group as a tuple of the same
  words does, with 0 as the status, and its tag is the first word. The arms of a
  match compare the tag and then the words behind it, so `some (some 7)` tests
  three words. `some e` tells `e` the type that is expected of it, and a `none`
  keeps its own type as an array literal does. One without any is an
  `option u32`, and where that turns out wrong the program is unsupported.
- **Bools.** A bool is the word 0 or 1, since S0's own `bool` cannot be a
  generated function's value. `true` and `false` stand for `1` and `0` and
  take no variable. S0 compares unsigned words with `<` alone, so
  `a > b` is `b < a` after both operands ran in order, and `a <= b`
  negates `b < a`:
  `let v3 := match v2 < v1 with | true -> 0 | false -> 1;`. `!a` is
  `1 - a`.
- **Integers.** A value of `u8`, `u16`, `i8`, `i16` or `i32` is one S0
  word, so it passes, returns and binds as a `u32` does. An unsigned one
  is its number. A signed one is its bits in two's complement, extended by
  copies of its sign bit to the whole word: -3 is 4294967293 at all three
  types. Equal numbers have equal words, so a match compares words. The low
  bits of a sum, a difference and a product do not depend on the bits above
  them, so S0's operator gives them and the result is cut to the width:
  `(v1 + v2) % 256` for a `u8` and `(v1 + v2 + 128) % 256 - 128` for an
  `i8`, which moves its numbers up by half the range, cuts and moves them
  back. An `i32` fills the word. Adding 2147483648 to both operands of a
  signed comparison puts the negative numbers below the others for S0's
  unsigned `<`: `match v1 + 2147483648 < v2 + 2147483648 with`.
- **Wide integers.** S0 has no word of 64 bits and gets none, so a `u64` or an
  `i64` is two words, the low and the high half of its bits, in two
  consecutive variables as an option is. It takes two parameters where it is
  an input and two words of a call, and it leaves a group as other values of
  several words do. `wide_sum` and `wide_difference` carry and borrow between
  the halves, and `wide_product` multiplies the low halves in parts of 16 bits
  and adds the low words of both mixed products to the high half. `wide_below`
  compares the high halves and then the low ones, and `signed_below` moves the
  high ones by 2147483648 first. S0 matches one word, so a wide subject first
  becomes the number of its arm, as a subject beside guards does:
  `let v3 := match true with | _ when wide_same v1 v2 7 0 -> 0 | _ -> 1;`.
  In a field, a part or an option a name copies its two words. A numeral there tests
  one word after the other, as `some 4294967296` does with 0 and then 1. A box holds at
  most two words, so one of a `u128` stays unsupported.
- **Longer integers.** A `u128` or an `i128` is four words of its bits, the lowest
  first, and passes as a `u64` does. A program writes the functions that it needs
  after its own, one for each type or number of words, as `sum_u128`, `below_4`
  and `same_4`. A sum and a difference hand a carry from word to word with
  `word_sum`, and the lowest words of a product are the rows of one number by each
  word of the other, added from the top: `row_4 a0 a1 a2 a3 b0 (row_4 ...)`. A row
  by a zero only moves the words. `below_4` compares from the highest word down,
  and a signed comparison moves both highest words by 2147483648 first. A numeral
  stands as its words, `lr_f m 3 0 0 0`, which the generator reads from its
  digits. To show a number the program writes its words into the machine, where
  `divide_words` divides them by ten once for each digit.
- **Values of several words.** An option uses the status and the value of a
  group for its two words. A wide integer and a function value that holds more
  have no word that is free to mean a failure, and the type of a group is not
  known yet where its first failure arm is written. So every group gives a
  pair, and a value leaves it as `(0, v1 + keep m 0 v2)`, the status and the
  first word. `keep` writes the other one into the machine and gives zero, and
  each further word adds one more to the chain, which takes a single level of C0
  for any number of words. The code after the step reads
  them first: `let (v3, v4) := lr_f m v1 v2;`, the failure arm, then
  `let v5 := kept m 0;`, or `let (v5, v6) := (kept m 0, kept m 1);` for a
  value of three words. Drops at the end of a group come before `keep` and
  nothing runs between it and `kept`, so one place in the machine is enough, a
  failure stays `(1, 0)`, and a tail call passes its callee's pair on
  untouched. The words of a value need not be neighbors, see
  [aliases.lyr](aliases.lyr): the generator notes which operand each one is and
  writes that operand wherever the word is used, so no line copies them.
- **Tuples.** The value of `(e, f)` is the words of its parts in a row, so making
  one, passing it and taking it apart request nothing. The parts run left to
  right, and the words of each wait on the unwind stack, as those of a call's
  arguments do. Then the tuple is an argument and its words are the next
  parameters, `lr_turn m 3 v1 1`, or the generator keeps where each word
  stands, and the tuple takes no variable of its own. A tuple that ends a body
  leaves as `(0, v2 + keep m 0 v4)`. A pattern `(x, y)` of an input or an arm names these words and copies
  none. So an arm that takes every value tests nothing, and its body stands where
  the match does: `match split 47 with | (tens, ones) -> ones * 10 + tens` is
  `let v4 := v3 * 10; let v5 := v4 + v2;` after the call. Any other arm tests its
  parts left to right, as [decisions](#lowering) do the fields of a sum. Each tuple
  type has one entry with the types of its parts, so two that are written apart
  are equal words. A program that prints one ends with its own `report_product`.
- **Records.** A record is a tuple whose entry names its declaration too, so its
  value is the words of its fields in the order of the declaration. `p.x` names the
  words of `x` and copies none: `p.x + p.y` is `let v3 := v1 + v2;`. A construction
  that gives every field is the tuple of its values. Otherwise the explicit values
  run first. Then each field becomes a local under its label, and an initializer
  runs where its field is omitted and sees the fields before it alone. The checker
  has proved who owns the record and that nothing changes it while it is lent, so a
  record of plain fields has no drop and `ref point` takes a copy of the words. Where the
  checker says that `p.x` moves, `p` gives up its value and its other fields drop there.
  If `p` is used elsewhere, [its words have records](owners.md#fields-that-move).
- **Types of their own.** `let port := new u16` has an entry with its declaration and
  one part without a label. So `port 80` is `80`, and only what a program prints
  tells it from one. A pattern `port n` reads the same words as `n`, and so does
  `point (x := a, y := b)` as `(x := a, y := b)`.
- **Names of the unit.** `let word := u32` and `let start := next` name what the
  other name does, so they add nothing. A use of `let limit : u32 := next 5` is
  the lowered `next 5`, where no local and no type parameter around the use is in
  scope. The checker allows it no effect, so nobody can tell that it runs at each
  use. A value that uses another one twice doubles the work and the text: a chain
  of six such values reaches limit 7.
- **Floating numbers.** S0 has none, so the program computes on the bits of
  IEEE 754. An `f32` is a word and an `f64` is two, which pass, return and land
  as the halves of a `u64` do. The generator rounds the exact value of a
  numeral once, to nearest with ties to even, as the
  [evaluator](../interpret/floats.md#literals) does and with the same code, and
  spells its bits: `f32 0.1` is `1036831949`. `f32_order` and `f64_order` give 0
  for the first number below the second, 1 for equal ones, as the two zeros
  are, 2 for the first above and 3 with a NaN. An order selects from them:
  `let v5 := match f64_order v1 v2 v3 v4 with | 0 -> 1 | 1 -> 1 | _ -> 0;` is
  `x ≤ y`, which is not the negation of `y < x`, since a NaN stands in no
  order. `ieee.equal` is the 1 alone, and `bits.equal` compares the words. A
  number is its bits, so `bits.u64 x` and its siblings take no step but for a
  numeral, whose operand spells the type that it has there.
  `let v3 := f32_sum v1 v2;` and `let (v5, v6) := f64_product v1 v2 v3 v4;` call
  the operators. Each opens the exponents and the significands, computes with
  more bits below than a format keeps and rounds once. A bit lost under those
  sets the lowest one, so a tie still differs from what lies above it. The
  exponent counts from 4096, since S0 has no negative number. A quotient comes
  eight bits at a time at `f32` and eleven at `f64`, as many as fit above a
  remainder in one word and in two, and the last remainder counts as a bit lost.
  A numeral counts the work on its digits, a step for each eight bytes of the
  long integers. One of 2,000 digits fits, and one of 4,000 reaches limit 4. An
  order of two `f32`s takes about 1,060 B0 instructions and one of two `f64`s
  3,040. A sum or a difference takes about 5,900 and 11,500, and a product 6,700
  and 17,600, where `wide_product` of two `u64`s takes 2,000. A quotient takes
  6,900 and 34,500. A program with one sum or product at `f64` has about 1,050
  more, one with a quotient 1,310, and one that prints an `f64` 740 more than one
  that prints a `u64`.
- **Numerals.** A numeral has the type it is checked against, and its sign
  counts before the range, as chapter 14 asks: `i8 (-128)` is a value,
  while `i8 128`, `u8 256` and `u8 (-1)` are type errors. A written result,
  an input, a local's written type and an integer type such as `u8` check
  their value, through parentheses, the end of a sequence, the body of a
  scope and the arms of a match. Of two operands one that is no numeral
  gives the type, as `u8` in `256 - u8 1`, a type error at `256`. A later
  arm of a match is checked against the type of the earlier ones. Where no such
  type meets a numeral, it has the one that the checker found from its uses and
  names in its answer to request `E`: the `0` of `let n := 0; u8 1 + n` is a `u8`,
  and the arm `1` before an arm `i64 3` an `i64`. The answer has no row for a `fin`
  or for an `int`, which only a comparison or a hole of numerals alone computes
  with. Without a row a numeral is a word, as is `1 + 2`, and a negative one is
  unsupported. Once the generator took one for a word, two integer types
  that differ are unsupported in the rest of the program instead of rejected,
  even where both are written, and so are a numeral that a `u32`
  does not hold, as in `n + (-1)`, and a count that it does not shift by, as
  in `n << 40`.
- **Conversions.** `u32 n` for a `u8`, or `u8 n` below a guard, is a number of
  another integer type. The checker alone finds the
  [evidence](../elaborate/conversions.lyr) that the number fits. Its answer to request
  `E` has the type of `n` and the conversions to check. The numerals that give `n` its
  value take that type. Without a row, and where `n` has another type here, as a `u32`
  that a numeral became, the conversion is unsupported. So none ever changes a number,
  and a number that two types hold has the same word in both, a signed one with copies
  of its sign. Only more words take a step, for the ones above its own:
  `let (v5, v6) := (v4, 0);`, or `0 - v4 / 2147483648` for a signed one. A check of
  `u8 n` comes first: `match 255 < v1 with | true -> failed_with m 773 | false -> (0, 0)`.
- **Bits.** S0 has no operator on bits, so they become its arithmetic. `~a` is
  `4294967295 - a`, `a << 3` is `a * 8`, `a >> 3` is `a / 8` and a mask of low bits
  such as `a & 255` is `a % 256`. Any other `a & b`, `a | b` or `a ^ b` calls
  `word_and`, with which only a program that joins bits ends. It adds sixteen digits of
  two bits: digits `a` and `b` have the product 0, 1, 2, 3, 4, 6 or 9, and
  `177 % (a * b + 1) % 4` is the digit of `a & b` for each. `a | b` is
  `a + b - word_and a b`, and `a ^ b` takes the shared bits off twice. The lowerer for
  Linux makes [one instruction](limits.md) of `word_and`. A smaller type wraps `<<` as
  it does a product, `~a` of a `u8` is `255 - a`, and the copies of a sign join like
  other bits. A longer number joins word by word, so `a & 0x7ff0000000000000` of a
  `u64` is `(0, word_and v2 2146435072)`, and its shift takes bits from the word
  beside: `a >> 7` is `(v1 / 128 + v2 * 33554432, v2 / 128)`. A count of the width
  or more is a type error, as in the checker. `>>` of a signed number is
  unsupported there and here. Any other count without a proof is checked and fails with
  `invalid_shift`, see `mark_places` in [conversions.lyr](conversions.lyr). Then
  `a << n` is `a * power_u1 n`, and `a >> n` is `a / power_u1 n`. The program writes
  that function once: a factor for each bit of `n`. A longer number calls `up_u64` or
  `down_u64`, which move whole words as long as `n` is 32 or more.
- **Equality.** `decide_bool (a = b)` of two integers of one type or two bools
  compares them as an order does, both halves of a 64-bit integer, and `&&`, `||`
  and `!` join such equalities. A [guard](guards.md) is such a proposition or a bool.
- **Results that may overflow.** A sum of two words leaves the range just when the
  second one is more than `4294967295 - a`, which borrows nothing. `checked.add a b` is
  an option, whose tag and payload are
  `match 4294967295 - v1 < v2 with | true -> (0, 0) | false -> (2, v1 + v2)`.
  `overflowing.add a b` takes the arms `1` and `0`, a bool, and `saturating.add a b` the
  arms `4294967295` and `v1 + v2`. A difference is out of range when `v1 < v2`, and
  saturates at 0. A product is when `4294967295 / v2 < v1`, asked in a match on `v2`
  whose arm `0` fits, so nothing divides by zero. For another type a function of
  [runtime_integers.lyr](runtime_integers.lyr) such as `wide_sum_side` gives the side of
  the result, 0 within the type, 1 above and 2 below, and then the result. A match on
  the side takes the arm of the family. A `u128` and an `i128` call functions that the
  program writes for each, as `checked_sum_i128`. A product there is made with twice the
  words by `row_8` and fits when the upper ones are zero or copies of the sign. None of
  them can fail or request a slot. The operands run and take their types as those of the
  operator do, but `b |> checked.add a` runs `b` before `a`, as [chapter
  02](../.x/spec/02-language.md#projections-and-pipelines) asks.
- **Division.** `div a 3` and `quot a 3` are `a / 3`, and `mod a 3` and `rem a 3` are
  `a % 3`, which for words are the same pair. A zero numeral is a type error, as in the
  checker, so no test stands before the division. Any other divisor `y` gets the check
  of [chapter 16](../.x/spec/16-division.md#failure-and-evidence): the step
  `match y with | 0 -> zero_failed m | _ -> (0, x / y)` fails as a refused request does,
  and word 52 of the machine keeps the two apart. The checker decides which divisors may
  fail and names those that its prover showed to be no zero, see `mark_places` in
  [conversions.lyr](conversions.lyr). They get no test. The test still stands where an
  arm for 0 has excluded zero, although the chapter asks for none. The input of a
  pipeline is the divisor and runs before the dividend. Two numbers of a signed type go
  to `signed_div`, `signed_mod`, `signed_quot` or `signed_rem` of
  [runtime_integers.lyr](runtime_integers.lyr), which divide the sizes and set the
  signs, and the result is cut to the width, since `div (i8 (-128)) (-1)` is -128. A
  `u64` or an `i64` is divided by the functions of the same names behind `wide_` and
  `wide_signed_`. They divide digits of 16 bits, with a quicker way for a divisor of one
  word, and check the divisor in a step of its own. A `u128` or an `i128` goes to
  `quad_divided` of [runtime_quotients.lyr](runtime_quotients.lyr), which divides the
  sizes in the memory of the machine, a word of the quotient at a time.
- **Logical demand.** `a && b` and `a || b` match the word of `a`. The
  arm that it decides is `(0, 0)` or `(0, 1)`, and the other one runs `b`
  in a group of its own, as a match arm runs, so nothing of a skipped `b`
  happens and a failure inside it undoes only what `b` acquired before the
  expression fails and undoes the rest. `b` may not move an owned value
  from outside, which the deciding arm would still hold. That is
  unsupported, as for a match arm. The requests of `b` count under
  `no_heap` and `no_alloc` whether it runs or not, and a call in `b` is
  checked, so it is no tail call.
- **Text.** A text value is a word that names its text in the machine, so it copies, and
  it takes no variable: a literal is its place in the table of texts, counted from
  65,536. S0 copies a literal each time it evaluates one, so `load_text m "hey"` puts
  the text into the machine once, before `main` runs. The text is what the collect filter
  decoded with [fragments.lyr](../syntax/fragments.lyr): escapes read, a multiline
  literal's framing line breaks and closing indentation gone and a raw literal's bytes
  kept. The S0 literal spells a quote, a backslash and every byte outside printable
  ASCII as `\xHH`, which C0 reads as that byte, so `"a\tb"` is loaded by
  `load_text m "a\x09b"`.
- **Octets.** `bytes "a\xff"` is two words, where its octets start in the machine and
  how many there are, see [slices](arrays.md#slices). The record of the literal holds
  the octets that it names, also those that are no UTF-8. The collect filter
  marks the literal, since `\xff` in a text is not allowed. `say_bytes` prints
  every octet but a printable ASCII character as `\xHH`, as the evaluator does.
- **Reading a text.** `str.len`, `str.get`, `str.slice`, `str.bytes` and `str.from_utf8`
  call `text_length`, `text_byte`, `text_part`, `text_span` and `text_checked` of
  [runtime.lyr](runtime.lyr), which find the record of the text. A part is one more record
  over the same bytes, so a text stays one word and no byte moves. `string.view` is the
  word that it takes. The offsets run before the text, and after it if a pipeline gives it.
- **Comparing texts.** An order calls `text_order`, which gives 0, 1 or 2, and an
  equality calls `text_same`, which first compares the words and the lengths. A
  literal beside a `str` lends its text on either side.
- **Holes.** A literal with holes makes a new `string` each time it runs,
  each hole's value rendered between its fragments, as chapter 14 asks.
  The values come first, left to right. Then
  `text_open` starts the string, a step for each fragment and each
  value adds to it in source order and `text_close` ends it, so nothing else builds
  in between and the string lies in one piece. `text_put` copies a text, and
  `put_decimal`, `put_signed`, `put_wide` or `put_wide_signed` writes an integer in
  decimal. A `u128` goes through `put_u128`, which the program writes for itself. A
  literal that starts with a text in a hole starts with `text_extend`
  instead: if that text is the newest one, its bytes are the last ones already and the
  new text goes on behind them. So a loop that gives `"${made}${part}"` to its next
  turn copies each byte once. A fragment is a text under
  the node of the hole after it, or of the literal for the last one, and
  an empty one puts nothing. A hole of another type is unsupported, and
  so is a literal with holes where a `str` is checked, which cannot hold
  new text, as in the checker. `str` and `string` stay
  two types, as the checker reads them. A literal is a `string`, and
  where a `str` is checked, a literal in any parentheses lends its text
  and is a `str`, as `greet "Lyren"` for a `str` input. So does one in the arms of a
  match or at the end of a sequence there. Any other `string` from one of
  these is unsupported, and
  any other `string`, as an input of `string` passed on, is a type error.
  `log` takes a `string`, so `log t` of a `str` is a type error too.
- **Types.** A function is typed by lowering it without output, a callee
  on its first call, then lowered again with output. Both passes follow
  the same path. A written result type is the function's type, and the
  body is checked against it, as text describes. A match that ends the
  body checks each arm against it, as the checker does, so under `: str`
  the arm `"b"` lends its text. Any other mismatch rejects the function
  for type.
- **Instances.** A generic function is a template that is never typed or
  written itself. A call lowers its arguments in order, reads from their
  types what each parameter stands for and calls the template's instance at
  those types: `same 3` and `same "a"` call `lr1_same` and `lr2_same`, each
  a function of its own, and a second `same 4` calls `lr1_same` again. An
  instance owns, drops and fails as a function that writes its types does,
  so `first (sample ()) (leaf 3)` drops the leaf in `first`. A parameter
  that stands for unit takes no parameter of the generated function. A tuple
  is read part by part: at `label (true, 200, "n")` the first part of
  `(a, u8, str)` tells `a`, and the others check their literals. An input
  whose type is written nowhere is a parameter of its own, so `let id := | x -> x`
  is a template as well.
  A numeral without a row in the answer to request `E` is a word here, while the
  checker may take `same 3` as a `fin 5` from what surrounds it. So once a call gave a
  parameter the type `u32`, two integer types that differ are unsupported
  `expression` and no type error. The same holds for `str` and `string` once a
  parameter took `string`, since the text may be a literal, which the checker
  lends as a `str`. In `ref a` the letter stands for what a copied loan lends, so
  `ref a -> ref a -> bool` takes a function of two `ref point`. A loan of a cell, an
  array or another owner gives no parameter its type: it holds no region here, so two
  that the checker tells apart in `(x : a) (y : a)` would pass as one type. For
  `mut a` the [place](pointers.lyr) that the argument names tells what `a` is.
  A call that needs a further instance of a function while one of its
  instances is still being typed, as `grow (leaf n) (n - 1)` inside
  `grow : a -> u32 -> u32`, is unsupported recursion at that call: its types
  could grow without end, which nothing here bounds but limit 14.
  Before the arguments the type around a call tells, as `str` does in
  `greet (same "hey")` for `greet : str -> str`. [Sums](sums.md) have instances too.
- **Function values.** Chapter 28 asks for direct application of known code
  and inline storage of a known environment, so the type of a function value
  names its code and the types that it holds, and its value is the held words
  alone. `inc` is no word, `(| (x : u32) -> x + k)` the word of `k` and
  `add 4` the word 4. A clause holds a copy of each local that it names, but
  neither `_` nor a name that one of its inputs takes. A name that its body
  binds still counts as the local around it. Of a place that it writes or hands to a
  [`mut` input](lending.lyr) it holds the records, as that does. An array that it writes
  or exchanges elements of stays where it is, and the clause has a loan. A function that takes one is a template, so `apply inc 3` calls an
  instance of `apply` for `inc`, in which `f x` is `lr_inc m v1`. A clause is a
  template too. Its instance has what the clause holds as its first parameters and the
  name of the function around it, as `lr1_main`. S0 sees neither a function value nor
  an indirect call, and nothing is requested for one. Too few arguments start no call:
  the value holds them until one gives the rest. More arguments apply to the result
  once the call gave it, so they run after it, as in the evaluator.
- **Held values.** A function value holds at most 8 values in 40 words: integers,
  bools, texts, unit, options, functions and loans, all of which copy, and
  [owners](owners.md#function-values). A clause or a future that names an owner
  around it, as a list, an array or a cell, holds a loan of it, and the owner
  stays with its scope. When the body moves the owner, as `close xs` does, the
  function value takes it instead. Only that body tells, so the unit is lowered
  again then, see [taken.lyr](taken.lyr). The type says how the owners drop where
  nothing calls the function. A provider and a handler are unsupported `input`. So
  is `head (cons (3, nil))`, whose loan would outlive the list. A task or a child
  of `join` that holds an owner is unsupported `expression`.
- **Held elements.** A clause that only reads `xs[1]` or `s.r[1]`, with numerals alone,
  may outlive the owner, so it holds a copy of that element and no loan, see
  [copied_parts.lyr](copied_parts.lyr). Each path that it spells is one of its 8 values.
  An element that is no number, bool, text, option or tuple without an owner is
  unsupported `expression`. A clause that writes an element holds the loan and reads the
  others through it. So does one that reads an element of a vector.
- **Arrows.** A function meets an arrow where one is written: at an input, a
  result or a binding. It is typed there, whether anything calls it or not, and
  the two tell each other what their type parameters stand for. In
  `pick greet "hey" "you"` with `pick : (a -> b) -> a -> b -> b`, `greet` gives
  a `str`, so the literal `"you"` is lent as one. A clause that writes no result
  is asked for the one that the arrow gives, so the numeral in
  `(| (x : u32) -> 4294967296)` is a `u64` for `(f : u32 -> u64)`. A generic
  function that the arrow does not settle, as `same` in `apply same 3`, stays
  open. Its type keeps what it has learned, and it meets the arrow again after
  the last argument, as does `apply same` in `apply (apply same) 3`. One that is
  still open then is unsupported `instance`. So is one that a binding names
  without an arrow, as in
  `let f := same;`: the checker finds the one type of all its uses, which may
  make a `u8` of a numeral, and the generator does not look ahead.
- **One function for a result.** Code that a call reaches is known, so a match
  whose arms give two is unsupported `expression` but for a [place](stored.md). A
  recursive function that gives a function is typed until its passes agree: a call of
  itself has the function that an earlier pass found, and the last pass compares
  every arm with it. So `pick m` beside `add 1` gives `add 1`, whichever arm
  comes first, and where an inner match puts `pick k` beside another function
  the program is unsupported.
- **Futures.** `future e` is the value of the clause `| -> e`: its type names `e`
  and its words are the copies of the locals that `e` names. So making one runs
  and requests nothing, and one that nothing awaits leaves no trace. `f.await`
  calls the code of `f` with these words, under the provider that serves at the
  await, as [chapter 28](../.x/spec/28-computation.md#suspension) asks, so the box
  of `future (box 1)` comes from the provider around the await. The
  call runs to its end unless it [pauses](turns.md), and an await that ends a
  body is a tail call. What a function value may not do holds for a future too:
  one that names an owner is unsupported `input`, and two of them in the arms of
  a match are unsupported `expression`.
- **Tasks.** `fork f` in `with scope (e)` writes nothing: which tasks wait is known
  where each step is written, so the generator keeps a record of each task and its
  value holds no word. As in the evaluator, the await of a task that waits calls all
  tasks of its scope that wait, in the order of their forks, and the end of `e` calls
  those that are left. Each result stays in variables of its own until an await reads
  it. A task that fails ends the function or the attempt around the scope, so the
  tasks after it never start. An arm of a match, an `attempt` or a handler inside
  `e` may not run, may fail apart from the scope or have another provider. So a
  `fork` for the scope in one of them, and an await there of a task that still waits,
  are unsupported `expression`. So is a task whose result owns storage. A `fork`
  outside of a scope is unsupported `handler`, and a task in the value of its scope
  is rejected for `region`.
- **Joins.** `join (f, g)` and `race (f, g)` write nothing either: a record names the
  children, whose words stay where they are. The await of a join calls each child in
  its order, or awaits one that is a task or another join, and puts the results in a
  row as a tuple. That of a race calls the first child alone. Only children that
  [pause](turns.md#children-that-pause) take turns. A race has the type that every
  child gives. Where the generator reads another type for one of them, as for
  `race (future 1, future (u8 2))`, the race is unsupported `expression`. So is one
  with a join behind its first child, a result that owns storage, and a join that an
  arm, an `attempt` or a function gives.
- **Recursion.** A call of a function whose typing is still running, its
  own or that of a function it calls, needs the callee's result type
  written, in its clause or its signature. Without one the call is
  unsupported recursion. A function's call of itself reads what the previous
  pass found: the first requests and the regions that the result may
  reach. Typing repeats until those stop changing. A first request
  changes once and regions only grow, so a few passes settle them, and
  limit 4 stops a function that has not settled in 40. A function `turn`
  with providers `p`, `q` and `t` that calls `turn q t p 0` settles in
  four passes, and its result may reach all three. When a function calls
  another one that is still being typed, the whole unit is typed again
  until no function's requests and regions change, since each may have read
  too little of the other. Termination is not checked:
  [chapter 08](../.x/spec/08-recursion.md) certifies total recursion by
  a descending argument, or lets a runtime definition carry `diverge`,
  while the generator accepts `build`, whose argument grows toward its
  arm `3`, with neither.
- **Calls that cannot fail.** Such a call has no failure arm and opens no group. The
  program names its callee, which is typed, may not pause, is in no group of functions
  that call each other with the caller and has no step that may give the status 1.
  [calls.lyr](calls.lyr) decides that from the steps that were lowered, and any
  other call is checked.
- **Tail calls.** The step that ends the body of a function or of an arm gives
  its status and value as the body's own, unchecked, when the body holds
  nothing else. It is a call or a match, also in parentheses or behind the
  other steps of a sequence, and the arms of such a match end in the same way.
  So a function that calls itself there makes an S0 tail call. It runs in constant
  depth, see [rule R044](../.x/spec/rules/04-metaprogramming-and-staging.json#L48):
  `| (n : u32) : u32 -> match n with | 100000 -> n | _ -> count (n + 1)`
  returns, and so it does with `(log "${n}"; count (n + 1))` in its arm. A call
  that an arm outlives, as when the arm or the code around it holds an owner, lent
  a cell that it made or adds to the call's value, stays a step, and so does one that a
  handler protects. The records of written locals end before a call that takes none.
- **Groups.** S0 keeps a frame for a tail call of another function, while
  R044's own case, `even` and `odd` calling each other, needs constant
  depth too. So functions that call each other, directly or through others,
  become one S0 function that calls itself. It takes the first member's
  name, and its first input selects the member by its place in the unit:

  ```lyren
  let lr_even :=
    | (m : bytes) (v0 v1 : u32) : (u32, u32) -> match v0 with
      // even
      | 0 -> ...
      // odd
      | _ -> ...
  ```

  `odd (n - 1)` in tail position becomes `lr_even m 1 v3`, and
  `even 100001` returns. The group takes the inputs of its widest member,
  and a call passes zeros for those its callee lacks. Each member keeps the
  frame words of a function of its own beside those inputs, since S0 takes
  an arm's back at its end.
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
  child. The provider of `with (alloc (arena 1)) (e)` has no name: it opens before
  `e`, closes after it and is called `arena` in the events. That of
  `let h := alloc (arena 1);` lasts for the rest of the sequence. Any other `arena n`
  without a name is unsupported, as an argument is.
- **Local state.** `cell e` evaluates `e` and calls `cell_new`, which keeps the value in
  a record of the machine's table. A cell is a place of its computation and no slot, so
  it requests nothing, prints no event and counts under neither `no_heap` nor
  `no_alloc`. `cell.set c e` evaluates `c`, then `e`, then `cell_set` replaces the
  contents and drops the old ones there, in the running call, as the reference evaluator
  does. When `e` fails, nothing is written. In `cell.replace c e`, `cell_swap` gives the
  old contents back, and `cell.get c` copies them with `cell_read` if they are one word.
  Only a program that calls these two helpers gets them. A cell is owned: it moves, and
  its last owner drops its contents and gives the record back.
- **Loans of a cell.** A `ref` input takes the number of the cell's record, so every
  loan sees a write. A local cell stays with its scope and may not move while the later
  arguments run: `f c (use c)` is an ownership error at the lent `c`. The caller keeps a
  cell made for the call on its unwind stack and drops it after the callee returned or
  failed, so such a call is no tail call. The evaluator drops it with the callee's
  inputs, the last first, which is the same order unless an owned argument stands before
  a cell that holds a handle, so that is unsupported. The input of a pipeline, as in
  `c |> f 9`, is lent before the other arguments run. Regions have no meaning
  at run time, so `{r}` and the effect `state r` leave nothing in the
  program.
- **Loans of an owner.** `ref list` and `mut (box t)` take the handle of the slot, whose
  local keeps it and drops it. Nothing writes an owner through a loan, since a
  pointer to one is unsupported, so the two kinds differ only in their type codes, and
  an exclusive loan passes for a shared one. The caller keeps a value made for the call
  and drops it afterwards, as it does with a cell. A function may give a loan of any
  owner but a cell back, but none of a value made for the call, which would be gone.
  The checker proves the rest: that no loan outlives its owner, and that an exclusive
  one is alone. A match on such a loan reads the slot where it is, whatever its arms
  name, and a sum that they name is the handle in the slot, a loan again.
- **Regions of a cell.** A cell reaches what its first contents reach, and
  a write whose contents reach another local provider, input or caller's
  provider is unsupported, since they might outlive it in the cell. A
  declared provider lives as long as the program, so `swap` below may store
  a leaf of `r` in any cell:

  ```lyren
  let swap : ref {q} (cell t) -> u32 / state q :=
    | c -> (let _ := with (alloc r); cell.set c (leaf 2); 5)
  ```

- **Pointers and writes.** `with unsafe (e)` is `e`. A write to a place ends every
  `ptr t` to it, so a pointer that may still be read has the value that the place had when
  `ptr.from_ref` made it, and it holds that value. A local that may be written has a
  record in the table of the cells for each word, which a use reads and the end of its
  scope gives back: one that its scope writes as `x := e;` or `x.y := e;` or hands to a
  call. A `mut t` is the [numbers of these records](places.lyr), so those of a field are
  some of them. A name that passes such a loan on, as `k` in `let j := k;`, gives these
  numbers, and any other use reads the value. The checker tells which, see `passes_loan`
  in [conversions.lyr](conversions.lyr). A function that gives a `mut t` back returns
  these numbers, and its caller writes there or reads what the place holds. An element
  `xs[i]` that such a call takes or gives is the [place of its words](lent_parts.lyr) in
  the block of `xs`, or that of [its bytes](small_places.lyr) for a `u8` and the like.
  A `ptr_mut t` is one number, and a guard proves nothing about such a local. An access
  that the [evaluator](../interpret/pointers.md) ends as invalid is not found here.
  Unsupported are a pointer to anything but a named number or bool, one in a
  tuple, a record or an option, a write to a tuple with labels, and a function
  that lends such a local on, since it holds a copy.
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
  match on a word without a final `_` or name is rejected for coverage. An
  arm that no value selects is unsupported, since no chapter says whether
  it is an error, except a final `_` or name after every constructor of a
  bool or an option, which the checker accepts.
- **Matches on a sum in a slot.** A local subject must still hold its value,
  which moves into the match, as
  [chapter 26](../.x/spec/26-destruction.md) says. `slot_tag` selects the arm by the
  constructor's tag, and an arm copies its word fields with `slot_first` and
  `slot_second` before its body. The match drops the value once the
  selected arm has its own, or with the rest when the match fails:
  `match sample () with | leaf x -> leaf x | _ -> leaf 9` prints
  `heap+9` before `heap-N heap-2 heap-1`.
- **Decisions.** An arm that looks inside a payload, as `cons (x, nil)`
  does, can fail after its constructor matched, and a later arm may still
  match. So when some arm of a match does, the match first reads the
  subject in place and decides which arm matches, as one S0 expression that
  gives the arm's number, and then selects the arm by that number. For
  `last`, line breaks added:

  ```lyren
  let v2 := match slot_tag m v1 with
    | 1 -> (match slot_tag m (slot_second m v1) with | 0 -> 0 | _ -> 1)
    | _ -> 2;
  ```

  A decision requests, moves and drops nothing, so an arm that fails, at
  any depth, leaves the subject as it was, and each arm's body stands once
  in the program. It tests one place at a time, left to right, and reads
  only fields that the constructors found so far have. The same walk, run
  without output, finds a value that no arm takes and an arm that no value
  selects.
- **Consuming matches.** Reading a handle field in place would make it a loan into the
  value. So when an arm names a handle field, a box too, the match consumes its subject
  instead, as [chapter 26](../.x/spec/26-destruction.md) allows for a value without a
  custom destructor: a local subject moves into the match, and the local is then moved.
  An arm that names a handle field reads every handle field of its constructor into a
  value it owns, under its name or none, then frees the node with `slot_free`, which
  prints nothing. A field whose own pattern names a handle is taken apart the same way,
  and any other field stays whole, so `node (node (c, _), leaf 5)` takes `c`, frees two
  nodes and holds the inner node's right field and the leaf. Any other arm holds the
  whole value. Each arm drops what it still holds at its end, after its value, so
  `mirror` of `sample ()` prints `r+2 r-2 r+1 r-1` between the input's `r+N` and the new
  node's.
- **Values that arms take.** An arm may move a value that a local outside the
  match owns, as `| 0 -> xs | _ -> nil` moves `xs`. The match gives such a value to
  all its arms: each owns it from its start on and drops at its end what it
  did not move. A first pass over the arms finds what they move, and the
  second one writes them, see [given.lyr](given.lyr). A value goes at the end
  of its own scope. Where that is not the end of the arm, and one arm moves the value
  while another keeps it, the kept one goes on behind the match with a word that
  says which arm ran, and its drop asks that word, see [perhaps.lyr](perhaps.lyr).
  A move out of an attempt is unsupported.
