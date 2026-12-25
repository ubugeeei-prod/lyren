# Proofs

Proofs that a program can pass on as values.

## Proofs about paths

[path.lyr](path.lyr) holds the first proofs for the
[dependent checker](../../compiler/dependent/paths.md). The package build
skips it. Each one is an ordinary function over `elim`, so the kernel has
no rule for it.

| Name | Input | Result |
| --- | --- | --- |
| `transport h x` | `h : a = b` between types, `x : a` | `b` |
| `symm h` | `h : x = y` | `y = x` |
| `trans h k` | `h : x = y`, `k : y = z` | `x = z` |
| `cong f h` | `h : x = y` | `f x = f y` |
| `start x` | a term `x` | `x = x`, the start of a chain |
| `to z k` | `k : y = z`, then `h : x = y` | `x = z`, one more stage |

`transport (cong f h) w` takes a value `w` of `f x` to `f y`, so a proof
about two numbers changes the type of a value that they index. The
[example](../../../tests/dependent/path/carry.lyr) reads a reply to one
version of a protocol as a reply to another. The fragment has no imports,
so put the library before the program:

```sh
cat lyren/std/proof/path.lyr tests/dependent/path/carry.lyr > unit.lyr
lyren check --dependent unit.lyr
```

Along `refl` each function reduces to its input. A path is used once and
stays at run time unless it reduces, so an `@ 0` path cannot be an input
of `transport` (E49). A bare `refl` gives no path type to an argument.
Name it first, as in `let same : bool = bool := refl`.

## Laws of numbers

[numbers.lyr](numbers.lyr) holds the laws of natural numbers that need induction. The
dependent checker [adds up orders](../../compiler/dependent/numbers.md) by itself.

| Name | What it gives |
| --- | --- |
| `compare x y` | `low` with `x ≤ y` or `high` with `y < x` |
| `otherwise x y no` | `x ≤ y`, if `no` turns `y < x` into `1 ≤ 0` |
| `same h k` | `x = y` from `x ≤ y` and `y ≤ x` |
| `at_most h`, `at_least h` | `x ≤ y` and `y ≤ x` from `x = y` |
| `minus x y`, `minus_law x y h` | A difference, and `minus x y + y = x` if `y ≤ x` |
| `quotient n k`, `remainder n k` | The two results of a division |
| `parts n k h` | `k * quotient n k + remainder n k = n` if `1 ≤ k` |
| `remainder_below n k h` | `remainder n k < k` if `1 ≤ k` |
| `quotient_most n k h`, `quotient_least n k h` | `k * quotient n k ≤ n` and `n < k * quotient n k + k` |
| `only_quotient`, `only_remainder` | There is no other quotient or remainder |

## Laws of machine words

[words.lyr](words.lyr) describes the unsigned numbers of `w` bits. A number of 32 bits is
a natural number below `two 32`, and each operation wraps its result as the machine does.
There is no new rule in the kernel for them. The laws are proved from those above.

| Operation | Meaning | When it is exact |
| --- | --- | --- |
| `wrap w n` | `n` modulo `two w`, also a cast to fewer bits | `wrap_same`, `exact_wrap` |
| `add w x y`, `mul w x y` | The wrapped sum and product | `exact_add`, `exact_mul` |
| `sub w x y` | The wrapped difference | `exact_sub` |
| `shift_left w x s` | The wrapped product with `two s` | `exact_shift` |
| `shift_right x s` | The quotient by `two s` | `shift_most`, `shift_least` |
| `both w x y` | The bits that are in `x` and `y` | `both_first`, `both_second` |
| `any w x y` | The bits that are in `x` or `y` | `any_first`, `any_second`, `any_most`, `any_below` |
| `one w x y` | The bits that are in one of them only | `one_law`, `one_most` |

A result can come from other results. `means v m t` says that the number `v` is `m` less
`t`, where `m` and `t` have no width. `itself x` starts with a variable, and each law
called `exact` takes such statements for its inputs and gives one for its result.

This program computes the middle of a search by halves. The proof says that it is no
greater than `hi`, although `lo + hi` could be too large for 32 bits:

```lyren
let half :=
  | (lo hi : nat) : nat -> shift_right (sub 32 hi lo) 1

let gap := opaque
  | (lo hi : nat) (h : lo ≤ hi) (small : hi < two 32) : sub 32 hi lo + lo = hi ->
    meaning (exact_sub 32 (itself hi) (itself lo) h small)

let within := opaque
  | (lo hi : nat) (h : lo ≤ hi) (small : hi < two 32) : lo + half lo hi ≤ hi ->
    at_most (gap lo hi h small) + shift_most (sub 32 hi lo) 1

let middle :=
  | (lo hi : nat) (h : lo ≤ hi) (small : hi < two 32) : add 32 lo (half lo hi) ≤ hi ->
    at_most (
      wrap_same 32 (lo + half lo hi) (within lo hi h small + small)
    ) + within lo hi h small
```

The files have no imports, so put both libraries before a program:

```sh
cat lyren/std/proof/numbers.lyr lyren/std/proof/words.lyr \
  tests/dependent/words/middle.lyr > unit.lyr
lyren check --dependent unit.lyr
```

The two files take about 0.2 seconds and three fifths of the instructions that one check
may use. A tool with many programs sends them once to the
[filter for requests](../../compiler/dependent/requests.md). More
[programs](../../../tests/dependent/words/) show an index, a chunk of a set of bits, a
cell of a table and masks, and four that lose something. Signed numbers have no laws yet.
