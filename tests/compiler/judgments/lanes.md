# Vectors and masks

The [adjacent programs](README.md) over fixed-width vectors that wait for a
rule. [RUN.LANE](../../../lyren/.x/tests/evaluation/lanes/vectors.lyr) holds
the programs that rules R085 and R086 and the book decide, and
[lanes.md](../../../lyren/elaborate/lanes.md) says what the checker takes.

| Case | Next to | Shows |
| --- | --- | --- |
| [lanes_numeral](cases/lanes_numeral.lyr) | bits_float | Nothing says which scalar `simd.splat 2 1` holds, where a lone `1` is a `u32`, so it is unsupported. |
| [lanes_none](cases/lanes_none.lyr) | lanes_numeral | [Chapter 43](../../../lyren/.x/spec/43-operations.md) speaks of a positive lane width and gives `simd.splat 0` no verdict, so it is unsupported. |
| [lanes_truth](cases/lanes_truth.lyr) | lanes_numeral | The scalars of a lane have no list, so only integers of 8 to 128 bits and floating numbers are lanes. |
| [lanes_named](cases/lanes_named.lyr) | lanes_none | A number of lanes that a letter names is unsupported. |
| [lanes_less](cases/lanes_less.lyr) | less | `<` would give a mask or a truth value, and no chapter says which, so it is unsupported. |
| [lanes_bits](cases/lanes_bits.lyr) | lanes_less | Rule R085 speaks of arithmetic, so `&` on vectors is unsupported. |
| [lanes_minus](cases/lanes_minus.lyr) | lanes_less | A prefix `-` on a vector is unsupported. |
| [lanes_equal_floats](cases/lanes_equal_floats.lyr) | lanes_less | `simd.eq` on floating numbers could be `ieee.equal` or `bits.equal`, so it is unsupported. |
| [lanes_less_signed](cases/lanes_less_signed.lyr) | lanes_equal_floats | What `simd.lt_u` does with signed lanes is open, so it is unsupported. |
| [lanes_stepped](cases/lanes_stepped.lyr) | lanes_loaded | `xs[i..i + 4]` of eight elements may end at 9 for an `i` below 6, and the pure result names no failure: an effect error at the end. |
| [lanes_packed](cases/lanes_packed.lyr) | lanes_less | The integer type that `simd.bitmask` gives is open, so it is unsupported. |
| [lanes_loaded](cases/lanes_loaded.lyr) | lanes_less | A load gives as many lanes as its slice has elements, and the type `slice u8` hides how many, so it is unsupported. |
