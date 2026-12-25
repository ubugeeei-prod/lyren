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
| `["const","v128",a,b,c,d]` | `v128` | Four 32-bit halves (signed JSON literals −2^31..2^31−1 with the same bit pattern as unsigned `u32`, per P3), lowest first | |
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
| `["vbits",L,v]` | `i32` | Bit i is the highest bit of lane i; all bits above the lane count are 0 | all |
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

1. A `call`, `tail`, `invoke`, `ref` or `thread` names it only in a reachable block
   where every required feature is known. Known features are the `needs` of the
   enclosing function (closed under the target's feature-implication DAG, e.g., `avx2`
   implies `avx`, `sse4.2`, `sse4.1`, `ssse3`, `sse3`, `sse2`), plus each `feature`
   whose **1-edge** strictly dominates the block (either an explicit case `[1, target]`
   with no other edge entering `target`, or the default edge of `[[0, b_no]]`). Unreachable
   blocks do not inherit vacuous dominance.
2. It is no export, since nobody has tested for it there.
3. A pass copies its body only into a function with the same or more `needs`, never
   merges functions with differing `needs` (`I8`), never hoists `["ref", f]` above its
   dominating `feature` edge, and never devirtualizes `call_ref` into a direct call to
   a guarded function unless the call site satisfies its `needs`.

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
| Lowering | Writes 1 for a feature that the target promises, folds foreign-arch `feature` to 0, and drops unreachable blocks before symbol emission so foreign-arch functions are omitted cleanly |
| Start code | Asks `cpuid` and `xgetbv` on x86-64 once, and the system on aarch64. `ET_REL` libraries run this via `.init_array` or lazy probe on first `feature` test. A Wasm module has no runtime test; its features are those of the build |
| Interpreter | Answers 0, or 1 for the features that its caller names. Both runs have to agree in the result |

The baseline is always there: the edge for 0 leads to code without `needs`.

### 4.1 Lowering Lyren's `has f` evidence

In Lyren ([chapter 35][l35f]), `cpu.find f` returns `option (has f)`, and
`env.target.find f` evaluates to a build-time constant of the same type. A value of
`has f` takes zero storage, may be passed into other functions, and may be kept in a
record or closure.

Because Coda checks `needs` by CFG edge dominance and function headers rather than
tracking zero-size evidence tokens, the lowering handles `has f` as follows:

1. **Direct calls (`has f` passed as an argument)**: erase the zero-size `has f`
   parameter and attach the corresponding feature name to the callee's `needs` list
   (respecting the target's feature-implication hierarchy). Any caller inside the `some`
   branch of `cpu.find f` or with the same or stronger `needs` satisfies rule 1 directly.
2. **Closed SSA / known-consumer captures**: inside the `1` branch (where `feature`
   dominates), the lowering may take a `ref` to a guarded specialization and keep it in
   an SSA value (not in memory, since `W` has no `fn`; see
   [gap #2](overview.md#10-what-is-missing-for-all-of-lyren)).
3. **Stored or escaped `has f` in memory / open callees**: because `fn` references
   cannot be stored in memory and an arbitrary later consumer may not be known at the
   `cpu.find f` site, storing a zero-size `has f` in memory currently requires
   re-testing `["feature", ...]` at the unguarded call site (cheap cached load) until a
   verified zero-size feature-evidence mechanism is added ([gap #8](overview.md#10-what-is-missing-for-all-of-lyren)).
4. **Target-guaranteed features**: when the build profile guarantees `f`, both
   `env.target.find f` and `cpu.find f` lower to the `some` branch and the lowerer
   folds `["feature", ...]` to `1`.

## 5. Lowering

| Form | x86-64, `sse2` only | aarch64 | Wasm |
| --- | --- | --- | --- |
| Register | `xmm` | `v` | `v128` |
| `vadd` `vsub` | `padd`, `psub`, `addps` and so on | `add` `sub` `fadd` `fsub` | `add` `sub` |
| `vmul` | `pmullw`, `mulps`, `mulpd`. For `i8`, `i32`, `i64` a sequence of `pmullw` or `pmuludq` | `mul`. For `i64` lane by lane | `mul` for `i16`/`i32`/`i64`; for `i8`, widen to `i16`, multiply, and extract low bytes with `i8x16.shuffle` |
| `veq`, `vlt_s` | `pcmpeq`, `pcmpgt` (with operands `(w, v)`). For `i64` a sequence | `cmeq`, `cmgt` (with operands `(w, v)`) | `eq`, `lt_s` |
| `vlt_u` | The highest bits flipped, then `vlt_s` | `cmhi` (with operands `(w, v)`) | `lt_u`. For `i64` as on x86-64 |
| `vselect` | `pand` `pandn` `por` | `bsl` | `v128.bitselect` |
| `vbits` | `pmovmskb` `movmskps` `movmskpd`; for `i16`, `packsswb(v, zero)` (or mask `& 0xff`) so upper bits are 0 | A sequence with `ushr` and `addv` | `bitmask` (`i32x4.bitmask`/`i64x2.bitmask` for `f32`/`f64`) |
| `shuffle` | `pshufd`, `punpckl` and shifts, or byte by byte. `pshufb` with `ssse3` | `tbl` | `i8x16.shuffle` |

After arithmetic on floats a NaN in a lane becomes the one pattern, as for
[single floats](machine.md#4-instructions). Any scalar float feeding `splat`,
`set_lane`, `vbits`, bitwise vector ops, `shuffle`, or `store128` must be canonicalized
first. In a function with `avx2` the lowerer may join two equal operations into one of
256 bits.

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
| Feature name prefix table | Examples use `x86_64.avx2`, while targets use `x64_linux`, `aarch64_macos`, etc. A canonical `<arch>.<feature>` registry across all seven architectures is needed |
| Vectors of 256 and 512 bits as a type | Joining two operations may be enough. A program shows it, or `v256` follows with the same forms |
| `fma`, conversions, minimum, sums with saturation | They work lane by lane. A form follows once Lyren [names the operation][l43] |
| Sum of all lanes | The order decides the result for floats. It is written with `lane` until Lyren fixes one |

[l35]: ../../../lyren/.x/spec/35-abi.md
[l35f]: ../../../lyren/.x/spec/35-abi.md#features-of-the-processor
[l43]: ../../../lyren/.x/spec/43-operations.md
