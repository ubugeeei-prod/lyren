# Indexes of types in the next-dialect checker

An index is a number in a type: the length in `array t n` and `slice t n` and
the bound in `fin n`. Two types agree only if their indexes are equal.
[indices.lyr](indices.lyr) computes them, and the
[generator](../generate/indices.lyr) computes the same numbers again.

## What an index may be

| Written | Value |
| --- | --- |
| `4` | The number, in decimal digits. |
| `m + n`, `m - n`, `m * n` | Computed with naturals, whatever the operands are. |
| `size` | The value of a declaration that holds an index, also of one with a written integer type, as `let size : u8 := 200`. |
| `u32 4` | 4, where the type holds it. |
| `(n)`, `comptime n` | That of `n`, as every index is known when the program is built. |

Equal values make one type, so `array u8 (2 + 2)` is `array u8 4`. By
[chapter 42](../.x/spec/42-inference.md#closed-indices) nothing wraps at the
width of a constant: `size + size` is 400 where `size` is the `u8` 200.

## What is refused

- A name that nothing binds, as `n` in `array u8 n`, is `rejected scope`. A value
  index adds no parameter by itself.
- A name of a type, a type parameter, a function or a truth value is
  `rejected type`.
- A value that no word holds, or one below zero, is `unsupported type` at the
  operator. So are a local, a call as in `fin (f 2)`, division and a hex numeral.

[TYP.INDEX](../.x/tests/types/indices/closed.lyr) shows each case.

## Lengths that a call finds

`{n : nat}` before the inputs makes `n` an index that no call writes:

```lyren
let at : {n : nat} -> ref (array u32 n) -> fin n -> u32 :=
  | xs i -> xs[i]
```

- The arguments of a call tell `n`, from the left on. `at more 3` for an array of
  three elements is `rejected type` at `3`, and so is an array of another length where
  an earlier argument has told `n`.
- In the body `n` equals only itself. An index `i : fin n` is below the length of
  `xs`. A numeral or an index of another type is `unsupported expression`, as no
  proof reads such a length yet.
- `at {n := 4}` gives the number itself. A number that nothing tells is
  `unsupported generic` at the name of the function.
- `{n @ 0 : nat}` says the same and lets no value of `n` reach the body, see
  [usages](usages.md). `{n @ 1 : nat}` is `unsupported binder`.

The length of a `slice` or of `stack.array` with `n` in it and `n` as a value are
unsupported. [Its cases](../.x/tests/types/indices/inputs.lyr) show what runs.

## Sums and products

`n` may stand in a sum and in a product with a number, as in `array u8 (2 * n + 1)`:

```lyren
let first : {n : nat} -> ref (array u32 (n + 1)) -> u32 :=
  | xs -> xs[0]
```

- [lengths.lyr](lengths.lyr) keeps such an index as the inputs, each with the number of
  times that it is taken, and a number. So `n + m + m` and `2 * m + n` are one length,
  and `n + 1` and `n + 2` are two.
- A call solves for `n`. An array of three elements gives 2 to `first`, and an empty one
  is `rejected type`. For `array u8 (2 * n)` so is an array with an odd length.
- `array u8 (n + m)` alone does not tell two inputs. The sum waits until another argument
  tells one of them, in either order, or until a second sum with the same two does. What
  still waits when the declaration ends is `unsupported generic` at the name of the
  function. `n + m = 0` makes both zero.
- No input is below zero. So `xs[0]` is in range where the length is `n + 1`, and so is an
  `i : fin n`. `xs[0]` for the length `n` is `unsupported expression`.
- The product of two inputs and a difference with an input are `unsupported type`, and
  so is a sum whose numbers no word holds.

[TYP.INDEX.034](../.x/tests/types/indices/sums.lyr) and the cases after it show each.

## Functions for every length

An input of a function may ask for a function that takes every length, as another one
may ask for every type, see
[polymorphic inputs](declarations.md#polymorphic-inputs):

```lyren
let both : ({n : nat} -> array u8 n -> u32) -> u32 :=
  | f -> f [1, 2, 3] + f [4]
```

Each use of `f` finds its own `n`, and `f {n := 3}` gives it. A function for arrays of
three elements alone does not fit. The generator has no instance for such an input yet.
