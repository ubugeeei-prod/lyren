# Vectors and processor features

[Contents](README.md) · [Instructions](instructions.md) · [Machine code](machine.md) ·
[Wasm](wasm.md)

Status: proposed, step F5. No tool reads these forms. Lyren has [vectors][l43] and asks
for a [checked test][l35] in front of code that needs more than the target promises.

## 1. The type

`"v128"` has 128 bits. x86-64, arm64 and Wasm all have registers of this size. The
instruction says how it reads them.

| Shape `L` | Lanes | A lane as one value |
| --- | ---: | --- |
| `i8`, `i16`, `i32` | 16, 8, 4 | `i32`, the low bits. Zeros above when it is read |
| `i64` | 2 | `i64` |
| `f32`, `f64` | 4, 2 | `f32`, `f64` |

Lane 0 has the lowest bits, and in memory the lowest address. A **mask** is a `v128`
whose lanes have only ones or only zeros. It has no type of its own.

## 2. Instructions

`v w m` are of type `v128`. Nothing here traps except an address outside of flat memory.

| Form | Result | Meaning | L |
| --- | --- | --- | --- |
| `["const","v128",a,b,c,d]` | `v128` | Four literals of 32 bits, lowest first | |
| `["splat",L,a]` | `v128` | a in every lane | all |
| `["lane",L,k,v]` | value | Lane k, a literal | all |
| `["set_lane",L,k,v,a]` | `v128` | v with a in lane k | all |
| `["shuffle",[k...],v,w]` | `v128` | 16 literals from 0 to 31. Byte i is byte k of v and w behind each other | |
| `["vadd",L,v,w]` `vsub` `vmul` | `v128` | In each lane as `add` or `fadd` and so on | all |
| `["vdiv",L,v,w]`, `["vsqrt",L,v]` | `v128` | In each lane as `fdiv`, `fsqrt` | floats |
| `["vand",v,w]` `vor` `vxor` | `v128` | Each bit | |
| `["vshl",L,v,b]` `vshr_u` `vshr_s` | `v128` | All lanes by the `i32` b, modulo the width of a lane | integers |
| `["veq",L,v,w]` `vlt_u` `vlt_s` | mask | In each lane | integers |
| `["vfeq",L,v,w]` `vflt` `vfle` | mask | In each lane. A NaN gives zeros | floats |
| `["vselect",m,v,w]` | `v128` | Each bit from v where m has 1, else from w | |
| `["vbits",L,v]` | `i32` | Bit i is the highest bit of lane i | all |
| `["load128",a]`, `["store128",a,v]` | `v128`, none | 16 bytes of flat memory, at any address | |

- `load_at` and `store_at` take `"v128"` as their `W` when step F2 exists.
- The two memory forms are actions. All others move freely.
- Each lane has the result of the scalar form, bit for bit, with the one pattern of a
  [NaN](instructions.md#3-floats). So every target gives the same answer.

## 3. How a Lyren vector arrives

| Lyren | In Coda |
| --- | --- |
| `simd t n` | As many `v128` as its lanes fill. Lanes of the last one that do not exist hold anything, and no result depends on them |
| `simd` of 128-bit integers, `f16` or `f128` | One scalar for each lane |
| Mask, `select_lanes` | A mask, `vselect` |
| `simd.count_true` | `vbits` with one bit for each lane, and the bits of that word are counted |
| `simd.load`, `simd.store` | Accesses of 16 bytes. A rest is read lane by lane |

No access reaches past the last element, not even one whose result is dropped. The first
bits of `vbits` behind the last real lane are masked away.

This function counts the zero bytes among the 16 bytes at an address.

```json
{"version":1,"memory":1,"exports":["zeros"],"functions":[
  {"name":"zeros","results":["i32"],"blocks":[
    {"args":["i32"],"body":[["load128",0],["const","i32",0],["splat","i8",2],["veq","i8",1,3],["vbits","i8",4]],"end":["jump",[1,5,2]]},
    {"args":["i32","i32"],"body":[],"end":["switch",6,[[0,3]],[2]]},
    {"args":[],"body":[["const","i32",1],["sub",6,8],["and",6,9],["add",7,8]],"end":["jump",[1,10,11]]},
    {"args":[],"body":[],"end":["return",7]}
  ]}
]}
```

## 4. Processor features

A **feature** is a group of instructions that a processor has or lacks, such as
`"x86_64.avx2"`. The list stands with each [target](machine.md#13-features-of-the-processor).
The answer is the same during a whole run.

| Form | Meaning |
| --- | --- |
| `["feature","x86_64.avx2"]` | `i32`, 1 if the processor has it and the system saves its registers. A name of another architecture gives 0. It is no action |
| Field `needs` of a function, behind `name` | A list of features. The lowerer may use their instructions in this function |

A function that needs something is **guarded**:

1. A `call`, `tail`, `invoke`, `ref` or `thread` names it only where all of its features
   are known. Those are the `needs` of the function around it, and each `feature` whose
   edge for 1 dominates the block.
2. It is no export, since nobody has tested for it there.
3. A pass copies its body only into a function with the same or more `needs`.

A reference may be kept and called later, since the answer does not change. So a program
chooses once and not in every turn of a loop.

```json
{"version":1,"exports":["sum"],"functions":[
  {"name":"wide","needs":["x86_64.avx2"],"results":["i32"],"blocks":[{"args":["i32"],"body":[],"end":["return",0]}]},
  {"name":"plain","results":["i32"],"blocks":[{"args":["i32"],"body":[],"end":["return",0]}]},
  {"name":"sum","results":["i32"],"blocks":[
    {"args":["i32"],"body":[["feature","x86_64.avx2"]],"end":["switch",1,[[1,1]],[2]]},
    {"args":[],"body":[],"end":["tail","wide",0]},
    {"args":[],"body":[],"end":["tail","plain",0]}
  ]}
]}
```

| Who | Does what |
| --- | --- |
| Verifier | Checks the three rules. An unknown name is P8 |
| Lowering | Writes 1 for a feature that the target promises, so nothing is asked at run time. Leaves out functions for another architecture |
| Start code | Asks `cpuid` and `xgetbv` on x86-64 once, and the system on arm64. A Wasm module has no test. Its features are those of the build |
| Interpreter | Answers 0, or 1 for the features that its caller names. Both runs have to agree in the result |

The baseline is always there: the edge for 0 leads to code without `needs`.

### 4.1 Lowering Lyren's `has f` evidence

In Lyren ([chapter 35][l35f]), `cpu.find f` returns `option (has f)`, and
`env.target.find f` evaluates to a build-time constant of the same type. A value of
`has f` takes zero storage, may be passed into other functions, and may be kept in a
record or closure.

Because Coda checks `needs` by CFG dominance and function headers rather than tracking
zero-size evidence tokens, the lowering bridges `has f` in two ways:

1. **Direct calls (`f` passed as an argument)**: erase the zero-size `has f` parameter
   and attach the corresponding feature name to the callee's `needs` list. Any caller
   inside the `some` branch of `cpu.find f` (dominated by `["feature", ...]`) or with
   the same `needs` satisfies rule 1 directly.
2. **Stored or escaped `has f`**: when a program stores `has f` in a data structure or
   closure and uses it where `["feature", ...]` no longer dominates, the lowering takes
   a `ref` to the guarded specialization inside the `1` branch (which rule 1 allows)
   and carries that function reference (or calls through the specialization's `needs`
   closure) rather than naming the guarded function from an unguarded block.
3. **Target-guaranteed features**: when the build profile guarantees `f`, both
   `env.target.find f` and `cpu.find f` lower to the `some` branch and the lowerer
   folds `["feature", ...]` to `1`.

## 5. Lowering

| Form | x86-64, `sse2` only | arm64 | Wasm |
| --- | --- | --- | --- |
| Register | `xmm` | `v` | `v128` |
| `vadd` `vsub` | `padd`, `psub`, `addps` and so on | `add` `sub` `fadd` `fsub` | `add` `sub` |
| `vmul` | `pmullw`, `mulps`, `mulpd`. For `i8`, `i32`, `i64` a sequence of `pmullw` or `pmuludq` | `mul`. For `i64` lane by lane | `mul`. For `i8` through `i16` |
| `veq`, `vlt_s` | `pcmpeq`, `pcmpgt`. For `i64` a sequence | `cmeq` `cmgt` | `eq` `lt_s` |
| `vlt_u` | The highest bits flipped, then `vlt_s` | `cmhi` | `lt_u`. For `i64` as on x86-64 |
| `vselect` | `pand` `pandn` `por` | `bsl` | `v128.bitselect` |
| `vbits` | `pmovmskb` `movmskps` `movmskpd`, for `i16` with `packsswb` | A sequence with `ushr` and `addv` | `bitmask` |
| `shuffle` | `pshufd`, `punpckl` and shifts, or byte by byte. `pshufb` with `ssse3` | `tbl` | `i8x16.shuffle` |

After arithmetic on floats a NaN in a lane becomes the one pattern, as for
[single floats](machine.md#4-instructions). In a function with `avx2` the lowerer may
join two equal operations into one of 256 bits.

## 6. What is refused

| Reason | Code |
| --- | --- |
| A shape that the form does not have, an unknown feature | P8 |
| A lane or a byte number that is too large | New reason |
| An operand of another type | G2 |
| A guarded function named where a feature is not known, or exported | New reason |

## 7. Open points

| Question | State |
| --- | --- |
| Vectors of 256 and 512 bits as a type | Joining two operations may be enough. A program shows it, or `v256` follows with the same forms |
| `fma`, conversions, minimum, sums with saturation | They work lane by lane. A form follows once Lyren [names the operation][l43] |
| Sum of all lanes | The order decides the result for floats. It is written with `lane` until Lyren fixes one |

[l35]: https://github.com/ubugeeei-prod/lyren/blob/ba91ef2f3/lyren/.x/spec/35-abi.md
[l35f]: https://github.com/ubugeeei-prod/lyren/blob/ba91ef2f3/lyren/.x/spec/35-abi.md#features-of-the-processor
[l43]: https://github.com/ubugeeei-prod/lyren/blob/ba91ef2f3/lyren/.x/spec/43-operations.md
