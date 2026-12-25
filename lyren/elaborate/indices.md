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

An index of this kind is a bare name so far. A sum or a product with one, as
`array u8 (n + 1)`, the length of a `slice` or of `stack.array`, and `n` as a value are
unsupported. [Its cases](../.x/tests/types/indices/inputs.lyr) show what runs.
