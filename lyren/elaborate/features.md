# Features of the processor

A function that needs an instruction which not every processor has takes evidence, as
[chapter 35](../.x/spec/35-abi.md#features-of-the-processor) says:

```lyren
let env.std.cpu
let env.std.cpu.(avx2, has)

let wide : has avx2 -> u32 -> u32 :=
  | _ n -> n * 2

let main :=
  | () -> match cpu.find avx2 with
    | some proof -> wide proof 4
    | none       -> 5
```

- `cpu.find f` and `env.target.find f` have the type `option (has f)`. They have no
  effect. `env.target.find` needs no import, and `let env.target` gives it as
  `target.find`.
- Nothing else makes a `has f`, so a call of `wide` stands behind a test. A number in its
  place is a type error. The evidence copies, and a record, a cell or a function may keep
  it.
- `avx2` is the one feature with a name, since a name arrives with the first function that
  needs it. Any other name is a scope error, in the import too.
- No proof reads the answer. A match needs both cases, and an index that depends on the
  answer needs a guard.
- `comptime (cpu.find f)` is `rejected stage` at `cpu.find`. A function that `comptime`
  calls and that asks is accepted here, and the evaluator refuses it with
  `comptime unsupported 2`. `comptime (env.target.find f)` has a value.
- The [evaluator](../interpret/README.md) has no feature, so both functions give `none`. A
  profile that guarantees a feature does not reach these stages yet.

[library.lyr](library.lyr) gives the names their meaning in the parse filter,
[features.lyr](features.lyr) checks the calls and the type, and
[ABI.CPU](../.x/tests/abi/cpu/features.lyr) shows each rule.

Not yet, and unsupported: the type `feature` and a local that holds a feature,
`cpu.find` as a value, evidence in a binder of braces, the size of a `has f` and the
generator. No operation of the language needs a feature yet, so nothing checks that a
function names the evidence for an instruction in its body. No chapter lists the features
that another one includes, so evidence of one opens no other.
