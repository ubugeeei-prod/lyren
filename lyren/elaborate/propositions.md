# Proofs as inputs in the next-dialect checker

A function may ask whoever calls it for a proof, as [chapter
10](../.x/spec/10-elaboration.md#inferred-erasure-and-explicit-zero) writes it:

```lyren
let at :=
  | {n @ 0 : nat} (xs : ref (array u32 n)) (i : u32) {h @ 0 : i < n} : u32 -> xs[i]
```

The body relies on `i < n`, so it reads the element without a check, for every length.
A call gives no word for `h`. It has to show the proposition, and no caller needs a
guard where the numbers say it already.

| Call | Verdict |
| --- | --- |
| `at xs 3` for `xs : array u32 4` | Accepted: `3 < 4`. |
| `at xs i` in the arm `i when i < 4` | Accepted: the guard says it. |
| `at xs i` in a function with `{k @ 0 : i < n}` | Accepted: the caller asks for it itself. |
| `at xs 4` | `rejected evidence` at the call. |

[proofs.lyr](../syntax/proofs.lyr) says what a proof is in the tree and takes it out for
the evaluator and the generator. [claims.lyr](claims.lyr) is the checker's part. The
settling filter asks the [prover](../prove/README.md), see [evidence.lyr](evidence.lyr).

## What a proposition says

`<`, `≤`, `>`, `≥` and `=` between numbers, and `∧`, `∨` and `¬` between such ones. A
number is a numeral, the name of an input, of an index or of a declared constant, or a
sum or product of these. `=` binds more loosely than `∨`, so write `(a = b) ∨ a < 9`.

The numbers are exact, as those of an index are. `i + 1` is one more than `i` also for
the greatest `u32`, so `{h @ 0 : i < i + 1}` holds at every call. The body computes with
machine numbers all the same, and its own `i + 1` may wrap.

## What a call gives

Nothing, or a proof by the name of the input, behind the arguments:

- `f 3 {h := refl}`. `refl` shows what both sides count to.
- `f i {h := k}` for an input `k` of the caller that is a proof. The name may differ, and
  `k` may say more than `h` asks for.

What is written stands for itself. A guard around the call does not help `refl`, and a
proof that does not show the proposition is `rejected type` at its place. Without one the
prover uses everything that holds at the call, see
[facts](../prove/README.md#steps). It then says one of three things:

| The prover finds | Verdict |
| --- | --- |
| a proof | accepted |
| values for which all that holds is true and the proposition is not | `rejected evidence` at the call, or `rejected type` at a written proof |
| neither | `unsupported expression` there |

So `f (g 1)` with `{h @ 0 : i < 4}` is unsupported: the prover knows no more of `g 1`
than its type, but the program may. Give the value a guard, as in
`match g 1 with | i when i < 4 -> f i | _ -> 0`.

## Not supported yet

- A proof as an input of a function with several clauses or with a signature, of a clause
  value or of a constant: `binder` at the braces, or `type` in a signature.
- `{h @ 1 : p}`, `-` in a proposition, and one that speaks of a part of an input:
  `binder` at the place.
- A function that asks for a proof anywhere but at the head of a call with all its
  arguments, as in `map f xs`: `expression` at its name or at the call. Its type does not
  say what it asks for, so nothing would check the proof later.
- A proof other than `refl` and the name of an input: `expression` at the proof.
