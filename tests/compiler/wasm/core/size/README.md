# The size of a core library

Small programs that each use one thing, mostly from the [standard library](../../../../../lyren/std/),
as a [core library](../../../../../lyren/build/web/core.md) and in Rust. `NAME.lyr` and `NAME.rs`
do the same and answer the same. So a case that is much larger than its twin shows code that
Lyren may not need. [size.test.mjs](../size.test.mjs) keeps the bytes of code and data of each below
the bound in [cases.mjs](cases.mjs) and compares its answers with those of the twin.

```bash
node --test tests/compiler/wasm/core/size.test.mjs
node tests/compiler/wasm/core/size/table.mjs
```

The second command prints the table below. It needs `rustc` with the target
`wasm32-unknown-unknown`, and stops if two answers differ.

## Sizes

Bytes of code and, behind the plus, of data. Rust is 1.100.1 with `opt-level` `z` and `3`, `lto`
and `panic=abort`. Both sides have an allocator that never needs the host. A module of Lyren
also has `host_buffer`, which takes 12 bytes.

| Case | Lyren | Rust `z` | Rust `3` | Lyren to `z` |
| --- | ---: | ---: | ---: | ---: |
| `ascii_same` | 408 | 127 | 127 | 3.21 |
| `base64_enc` | 2310 + 151 | 768 + 74 | 913 + 74 | 2.92 |
| `bytes_le` | 91 | 31 | 31 | 2.94 |
| `char_count` | 754 | 580 | 860 | 1.30 |
| `count_byte` | 80 | 52 | 159 | 1.54 |
| `crc32` | 376 + 906 | 204 | 424 + 1034 | 6.28 |
| `gcd` | 37 | 34 | 38 | 1.09 |
| `hash_text` | 230 | 65 | 278 | 3.54 |
| `hex_decode` | 1984 + 266 | 711 | 660 | 3.16 |
| `hex_encode` | 1319 + 54 | 710 + 25 | 761 + 25 | 1.87 |
| `join_text` | 592 | 4114 + 242 | 4391 + 242 | 0.14 |
| `list_map` | 480 | 275 | 818 | 1.75 |
| `parse_f64` | 7095 + 1674 | 5815 + 12274 | 6114 + 12274 | 0.48 |
| `parse_i64` | 493 | 624 | 651 | 0.79 |
| `parse_u32` | 198 | 233 | 461 | 0.85 |
| `power` | 125 | 107 | 110 | 1.17 |
| `show_f64` | 3091 + 975 | 16079 + 1606 | 20432 + 1606 | 0.23 |
| `show_u32` | 543 | 2699 + 238 | 2703 + 238 | 0.18 |
| `str_find` | 1333 | 2319 | 2425 | 0.57 |
| `str_starts` | 251 | 112 | 112 | 2.24 |
| `upper` | 1781 + 14 | 154 | 326 | 11.66 |
| `vec_push` | 628 | 542 | 855 | 1.16 |

## What is left

- `upper`, `hex_encode`, `base64_enc` and `show_f64` write their bytes to a buffer and ask
  `str.from_utf8` for the text. The check takes about 440 bytes of code, although some of them
  write only ASCII.
- `upper`, `hash_text`, `hex_encode`, `hex_decode`, `base64_enc` and `ascii_same` take 4 to 16
  bytes per step and need a second loop for the rest. That is meant, for their speed.
- `crc32` has its tables as data, and Rust fills one of 1 KiB in each call.
- `bytes_le` copies the array of 8 bytes that a call returns once more.

## Add a case

Write `NAME.lyr` with one public function `run`, and `NAME.rs` that includes
[prelude.rs](prelude.rs). Give it a row in `cases.mjs` with answers from Rust, and a bound about 5%
above its size. Lower a bound when a case gets smaller. If a case must grow, say why in the commit.
