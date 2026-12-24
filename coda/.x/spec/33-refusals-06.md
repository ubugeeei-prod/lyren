# Coda cookbook: negative verifier examples · 6

[← 33-refusals-05](33-refusals-05.md) · [Contents](README.md) · [34-comparison →](34-comparison.md)

[Extension proposal](contracts.md#extension-proposal) · “Wire v1” here denotes the proposed format · Part 6 of 6

### V736: invalid debug model

Invalid module:

```text
module @neg {
  features { "coda.v1.core" }
  target { triple "x86_64-unknown-linux-gnu" endian little pointer_width 64 features { "sse2" } address_spaces { address_space 0 generic 64 little, address_space 1 stack 64 little, address_space 2 heap 64 little, address_space 3 global 64 little, address_space 4 function 64 little, address_space 5 constant 64 little, address_space 6 thread_local 64 little, address_space 7 device 64 little } calling_conventions { coda, c, sysv64 } stack_alignment 16 max_alignment 64 object_format elf64 reloc_model static code_model small freestanding false dynamic_linking none dynamic_loader none symbol_versioning elf unwind_model itanium gc_model tracing debug_model codeview feature_dispatch function }
  memory_profile @single_thread { model single_thread allow_atomics false allow_mmio false allow_volatile false thread_scope thread }
  fn @f() -> () cc c effects { } inline normal {
    ^entry():
      return
  }
}
```

Expected diagnostic: `V736@702`. The verifier reports V736 at the `debug_model`
field. The x86-64 ELF profile uses the `dwarf` debug model, not `codeview`.
The corrected descriptor selects `debug_model dwarf`.

Corrected module:

```text
module @neg {
  features { "coda.v1.core" }
  target { triple "x86_64-unknown-linux-gnu" endian little pointer_width 64 features { "sse2" } address_spaces { address_space 0 generic 64 little, address_space 1 stack 64 little, address_space 2 heap 64 little, address_space 3 global 64 little, address_space 4 function 64 little, address_space 5 constant 64 little, address_space 6 thread_local 64 little, address_space 7 device 64 little } calling_conventions { coda, c, sysv64 } stack_alignment 16 max_alignment 64 object_format elf64 reloc_model static code_model small freestanding false dynamic_linking none dynamic_loader none symbol_versioning elf unwind_model itanium gc_model tracing debug_model dwarf feature_dispatch function }
  memory_profile @single_thread { model single_thread allow_atomics false allow_mmio false allow_volatile false thread_scope thread }
  fn @f() -> () cc c effects { } inline normal {
    ^entry():
      return
  }
}
```

The corrected module verifies. The debug model matches the target profile.

### V739: invalid symbol versioning

Invalid module:

```text
module @neg {
  features { "coda.v1.core" }
  target { triple "x86_64-unknown-linux-gnu" endian little pointer_width 64 features { "sse2" } address_spaces { address_space 0 generic 64 little, address_space 1 stack 64 little, address_space 2 heap 64 little, address_space 3 global 64 little, address_space 4 function 64 little, address_space 5 constant 64 little, address_space 6 thread_local 64 little, address_space 7 device 64 little } calling_conventions { coda, c, sysv64 } stack_alignment 16 max_alignment 64 object_format elf64 reloc_model static code_model small freestanding false dynamic_linking none dynamic_loader none symbol_versioning macho unwind_model itanium gc_model tracing debug_model dwarf feature_dispatch function }
  memory_profile @single_thread { model single_thread allow_atomics false allow_mmio false allow_volatile false thread_scope thread }
  fn @f() -> () cc c effects { } inline normal {
    ^entry():
      return
  }
}
```

Expected diagnostic: `V739@648`. The verifier reports V739 at the
`symbol_versioning` field. The x86-64 ELF profile uses ELF symbol versioning,
not the Mach-O model. The corrected descriptor selects
`symbol_versioning elf`.

Corrected module:

```text
module @neg {
  features { "coda.v1.core" }
  target { triple "x86_64-unknown-linux-gnu" endian little pointer_width 64 features { "sse2" } address_spaces { address_space 0 generic 64 little, address_space 1 stack 64 little, address_space 2 heap 64 little, address_space 3 global 64 little, address_space 4 function 64 little, address_space 5 constant 64 little, address_space 6 thread_local 64 little, address_space 7 device 64 little } calling_conventions { coda, c, sysv64 } stack_alignment 16 max_alignment 64 object_format elf64 reloc_model static code_model small freestanding false dynamic_linking none dynamic_loader none symbol_versioning elf unwind_model itanium gc_model tracing debug_model dwarf feature_dispatch function }
  memory_profile @single_thread { model single_thread allow_atomics false allow_mmio false allow_volatile false thread_scope thread }
  fn @f() -> () cc c effects { } inline normal {
    ^entry():
      return
  }
}
```

The corrected module verifies. The symbol-versioning model matches the target
profile.
