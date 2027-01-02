# Features of the processor

A function that needs an instruction which not every processor has takes evidence, as
[chapter 35](../.x/spec/35-abi.md#features-of-the-processor) says:

```lyren full
let env.core.(num.(u32), option.(none, some))
let env.std.(cpu, cpu.(avx2, feature, has))

let wide : has avx2 -> u32 -> u32 :=
  | _ n -> n * 2

let main :=
  | () -> match cpu.find avx2 with
    | some proof -> wide proof 4
    | none       -> 5
```

- `cpu.find f` and `env.target.find f` have the type `option (has f)`. They have no
  effect. `env.target.find` needs no import, and `let env.target` gives it as
  `target.find`. The same holds for `env.target.name`, which only
  [arms for targets](bindings.md#arms-for-targets) read.
- Nothing else makes a `has f`, so a call of `wide` stands behind a test. A number in its
  place is a type error. The evidence copies, and a record, a cell or a function may keep
  it.
- `avx2` has type `feature`. The [evaluator](../interpret/README.md) prints the
  constructor as `avx2` even when the test gives `none`. Both tests also take an
  immutable local of this type. A feature copies, including through a type
  parameter. Writing `has f` in an annotation does not count as a use of `f`.
  Evidence for that local belongs to its binder. Two tests of the same binder agree
  on the evidence type, even when one asks the target. Evidence for another binder
  or for `avx2` has a different type.
- A call does not substitute a feature argument into a type yet. The checker
  reports `unsupported type` if a type that mentions `has f` leaves the scope of
  the binder `f`, even inside an option, a function or a record. For example,
  [returning the test](../../tests/elaboration/features/feature_escape.lyr) would give the
  same evidence type to every call. The rule includes
  [a default that fails with evidence](../../tests/elaboration/features/feature_failure.lyr),
  since constructing the record later can raise that failure. A match inside
  the scope can still return a Boolean.
- `avx2` and `sha256` are the features with names, since a name arrives with the first function
  that needs it. Any other name is a scope error, in the import too.
- `cpu.sha256_rounds` and `cpu.sha256_words` are the two instructions of `sha256`. Each takes
  the evidence first and then vectors `simd u32 4`, see
  [chapter 35](../.x/spec/35-abi.md#features-of-the-processor).
  [sha256.lyr](../../tests/elaboration/features/sha256.lyr) has one block with them. Evidence of
  `avx2` in the place of the other one is a type error.
- No proof reads the answer. A match needs both cases, and an index that depends on the
  answer needs a guard.
- `comptime (cpu.find f)` is `rejected stage` at `cpu.find`. A function that `comptime`
  calls and that asks is accepted here, and the evaluator refuses it with
  `comptime unsupported 2`. `comptime (env.target.find f)` has a value.
- The [evaluator](../interpret/README.md) has no feature, so both functions give `none`. A
  profile that guarantees a feature does not reach these stages yet.

[next_coda](../coda/README.md#features-of-the-processor) lowers `cpu.find avx2` to a test that
the program makes once, and gives a function that takes the evidence the instructions of
AVX2. For `sha256` it asks for the SHA extensions of x86-64 or FEAT_SHA256 of aarch64, which
every Mac with Apple silicon has. A function that takes both kinds of evidence has the
instructions of both.

[library.lyr](library.lyr) gives the names their meaning in the parse filter,
[features.lyr](features.lyr) checks the calls and the type, and
[ABI.CPU](../.x/tests/abi/cpu/features.lyr) shows each rule.

The [generator](../generate/README.md) writes S0, which cannot probe the processor.
By rule 3 it answers `none` unless the profile guarantees the feature. On Apple
silicon `cpu.find sha256` gives `some` evidence. The generator represents each
`simd u32 4` as four words in lane order and emits the SHA-256 operations using
wrapping word arithmetic. The evidence itself takes no word. The generator compiles
both arms even when the answer is known.
[ABI.CPU.030 to 045](../.x/tests/abi/cpu/evidence.lyr) cover the distinction from
`()` and the results of the rounds and message schedule.

Not yet supported are testing a mutable place or an arbitrary expression, using
`cpu.find` or an instruction of `sha256` as a value, evidence in a binder of braces,
the size of a `has f` and, in the generator, a cell of nothing but evidence.
No chapter lists the features that another one includes, so evidence of one opens
no other.
