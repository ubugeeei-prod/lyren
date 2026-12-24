# Coda cookbook: basic v0 and v1 programs · 4

[← 30-examples-03](30-examples-03.md) · [Contents](README.md) · [31-resources →](31-resources.md)

[Extension proposal](contracts.md#extension-proposal) · “Wire v1” here denotes the proposed format · Part 4 of 4

## 15. Target profiles for Mach-O, PE/COFF, board, and component

The complete v1 target set includes Mach-O, PE/COFF, the Thumb board profile,
and the Wasm Component profile. Each module below has the complete descriptor
fields required by
[`18-targets.md`](18-targets.md), including
the address-space set, alignment, object format, relocation model, dynamic
linking, unwinding, GC, debug, and feature-dispatch fields. Each module
declares the feature flags its constructs require.

The Mach-O profile uses `macho64`, the System V C ABI, Itanium unwinding,
traced GC metadata, and DWARF debug information:

```text
module @macho_target {
  features { "coda.v1.core" }
  target {
    triple "x86_64-apple-darwin"
    endian little
    pointer_width 64
    features { "sse2" }
    address_spaces {
      address_space 0 generic 64 little,
      address_space 1 stack 64 little,
      address_space 2 heap 64 little,
      address_space 3 global 64 little,
      address_space 4 function 64 little,
      address_space 5 constant 64 little,
      address_space 6 thread_local 64 little,
      address_space 7 device 64 little
    }
    calling_conventions { coda, c, sysv64 }
    stack_alignment 16
    max_alignment 64
    object_format macho64
    reloc_model static
    code_model small
    freestanding false
    dynamic_linking none
    dynamic_loader none
    symbol_versioning macho
    unwind_model itanium
    gc_model tracing
    debug_model dwarf
    feature_dispatch function
  }
  memory_profile @single_thread {
    model single_thread
    allow_atomics false
    allow_mmio false
    allow_volatile false
    thread_scope thread
  }
  fn @identity(%x: i32) -> (i32) cc c effects { } inline normal {
    ^entry(%x: i32):
      return %x
  }
  export @identity
}
```

The PE/COFF profile uses `coff64`, the `win64` C ABI, SEH unwinding, and
CodeView debug information:

```text
module @pe_target {
  features { "coda.v1.core" }
  target {
    triple "x86_64-pc-windows-msvc"
    endian little
    pointer_width 64
    features { "sse2" }
    address_spaces {
      address_space 0 generic 64 little,
      address_space 1 stack 64 little,
      address_space 2 heap 64 little,
      address_space 3 global 64 little,
      address_space 4 function 64 little,
      address_space 5 constant 64 little,
      address_space 6 thread_local 64 little,
      address_space 7 device 64 little
    }
    calling_conventions { coda, c, win64 }
    stack_alignment 16
    max_alignment 64
    object_format coff64
    reloc_model static
    code_model small
    freestanding false
    dynamic_linking none
    dynamic_loader none
    symbol_versioning pe
    unwind_model seh
    gc_model tracing
    debug_model codeview
    feature_dispatch function
  }
  memory_profile @single_thread {
    model single_thread
    allow_atomics false
    allow_mmio false
    allow_volatile false
    thread_scope thread
  }
  fn @identity(%x: i32) -> (i32) cc c effects { } inline normal {
    ^entry(%x: i32):
      return %x
  }
  export @identity
}
```

The board profile uses `elf32`, `aapcs32`, the board unwind model, the manual
GC model, and a board block with the flash and RAM memory map. The module
declares `coda.v1.board`, defines the startup symbol named by the board block,
and exports `coda_entry`. The startup function has the required `() -> ()`
physical signature; its state token is erased from the physical ABI:

```text
module @board_target {
  features { "coda.v1.core", "coda.v1.memory", "coda.v1.board" }
  target {
    triple "thumbv7m-unknown-none-eabi"
    endian little
    pointer_width 32
    features { "thumb2" }
    address_spaces {
      address_space 0 generic 32 little,
      address_space 1 stack 32 little,
      address_space 2 heap 32 little,
      address_space 3 global 32 little,
      address_space 4 function 32 little,
      address_space 5 constant 32 little,
      address_space 7 device 32 little
    }
    calling_conventions { coda, c, aapcs32 }
    stack_alignment 8
    max_alignment 8
    object_format elf32
    reloc_model static
    code_model small
    freestanding true
    dynamic_linking none
    dynamic_loader none
    symbol_versioning none
    unwind_model board
    gc_model manual
    debug_model dwarf
    feature_dispatch function
    board {
      flash_base 0x08000000
      flash_size 0x00100000
      ram_base 0x20000000
      ram_size 0x00020000
      stack_top 0x20020000
      vector_table 0x08000000
      startup coda_startup
      interrupts 16
      output raw_flash
    }
  }
  memory_profile @single_thread {
    model single_thread
    allow_atomics false
    allow_mmio false
    allow_volatile false
    thread_scope thread
  }
  fn @coda_startup(%s: state) -> (state) cc aapcs32 effects { external, trap } inline normal {
    ^entry(%s: state):
      return %s
  }
  fn @coda_entry() -> (i32) cc aapcs32 effects { } inline normal {
    ^entry():
      %z = const i32 0
      return %z
  }
  export @coda_entry
}
```

The Wasm Component profile uses `wasm`, `wasm_eh`, `wasm_name`, and the
component block that pins the WIT world, world version, world digest, and
Canonical ABI revision. The module declares `coda.v1.component` and uses a
component target without `coda_entry`; the WIT world defines the entry.

```text
module @component_target {
  features { "coda.v1.core", "coda.v1.component" }
  target {
    triple "wasm32-component"
    endian little
    pointer_width 32
    features { "exception-handling", "multi-value", "simd128", "threads" }
    address_spaces {
      address_space 0 generic 32 little,
      address_space 1 stack 32 little,
      address_space 2 heap 32 little,
      address_space 3 global 32 little,
      address_space 4 function 32 little,
      address_space 5 constant 32 little,
      address_space 6 thread_local 32 little
    }
    calling_conventions { coda, c, wasm }
    stack_alignment 16
    max_alignment 16
    object_format wasm
    reloc_model static
    code_model small
    freestanding false
    dynamic_linking none
    dynamic_loader none
    symbol_versioning component
    unwind_model wasm_eh
    gc_model tracing
    debug_model wasm_name
    feature_dispatch function
    wasm_profile component
    component {
      world "lyren:example/process@1.0.0"
      world_version "1.0.0"
      world_digest "sha256:0123456789abcdef0123456789abcdef0123456789abcdef0123456789abcdef"
      canonical_abi "0.2.0"
    }
  }
  memory_profile @single_thread {
    model single_thread
    allow_atomics false
    allow_mmio false
    allow_volatile false
    thread_scope thread
  }
  fn @identity(%x: i32) -> (i32) cc coda effects { } inline normal {
    ^entry(%x: i32):
      return %x
  }
}
```

## 16. Niche layouts, fast-math, and core debug

The following module uses `coda.v1.niche`, `coda.v1.fastmath`, and
`coda.v1.debug`, together with `coda.v1.fin` and `coda.v1.wideint` for the
niche payload. The niche enum uses `fin<10>`, whose representation has
invalid bit patterns, as the payload type. The fast-math attribute is attached
to a floating-point addition. The core debug record names a function, a
block, a file, a line, and a column; it has no effect token, no instruction,
and no trap.

```text
module @niche_fastmath_debug {
  features { "coda.v1.core", "coda.v1.wideint", "coda.v1.fin", "coda.v1.niche", "coda.v1.fastmath", "coda.v1.debug" }
  target {
    triple "x86_64-unknown-linux-gnu"
    endian little
    pointer_width 64
    features { "sse2" }
    address_spaces {
      address_space 0 generic 64 little,
      address_space 1 stack 64 little,
      address_space 2 heap 64 little,
      address_space 3 global 64 little,
      address_space 4 function 64 little,
      address_space 5 constant 64 little,
      address_space 6 thread_local 64 little,
      address_space 7 device 64 little
    }
    calling_conventions { coda, c, sysv64 }
    stack_alignment 16
    max_alignment 64
    object_format elf64
    reloc_model static
    code_model small
    freestanding false
    dynamic_linking none
    dynamic_loader none
    symbol_versioning elf
    unwind_model itanium
    gc_model tracing
    debug_model dwarf
    feature_dispatch function
  }
  memory_profile @single_thread {
    model single_thread
    allow_atomics false
    allow_mmio false
    allow_volatile false
    thread_scope thread
  }
  fn @niche_roundtrip(%x: i32) -> (i32) cc c effects { trap } inline normal {
    ^entry(%x: i32):
      %u = trunc i32 uint<4> %x
      %f = range_from_int fin<10> %u
      %e = enum_make enum niche { @zero: unit, @value: fin<10> } @value, %f
      %tag = enum_tag enum niche { @zero: unit, @value: fin<10> } %e
      %v = enum_payload enum niche { @zero: unit, @value: fin<10> } %e, @value
      %o = range_to_int fin<10> %v
      %r = zext uint<4> i32 %o
      %sum = add i32 %r, %tag
      return %sum
  }
  fn @fast_sum(%a: f32, %b: f32) -> (f32) cc c effects { } inline normal {
    ^entry(%a: f32, %b: f32):
      %r = fadd f32 %a, %b fast { nnan }
      return %r
  }
  fn @debug_identity(%x: i32) -> (i32) cc c effects { } inline normal {
    ^entry(%x: i32):
      return %x
  }
  export @niche_roundtrip
  export @fast_sum
  export @debug_identity
  debug @debug_identity ^entry "example.coda" 12 5
}
```

The verifier accepts the module. `@niche_roundtrip` constructs a niche enum
value with `enum_make`, reads the tag with `enum_tag`, extracts the payload
with `enum_payload`, and converts the `fin<10>` payload back to `uint<4>` and
then to `i32`. `enum_tag` and `enum_payload` trap T12 on an invalid niche
representation or a wrong variant; `range_from_int` traps T38 outside
`[0, 10)`. The function declares `trap`. `@fast_sum` attaches
`fast { nnan }` to `fadd f32`; the attribute permits the named
relaxations for that instruction, and the function has no effects. A
fast-math attribute on an integer instruction is rejected with V504; a
malformed niche layout is V650; and a malformed core debug record is V644.
The debug record does not consume the state, does not change trap order, and
does not change the effect set.
