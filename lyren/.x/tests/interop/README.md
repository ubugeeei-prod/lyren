# Foreign peer fixtures

Only test clients use foreign toolchains. All four implement the same
two-way handshake. A provider exports ly_add and ly_change. A caller
exports peer_run, calls both by value, and returns 42 for success.
Build independent translation units. Never compare or initialize padding
by reading it. Replace either role with the Lyren implementation when
external lowering is available. Passing a foreign pair alone does not
prove Lyren ABI conformance.

## C17 and C++20

Save this shared source as peer.c. Select its role with PROVIDER. The
header declarations are also the required generated C surface. Use
separate objects for the two roles.

```c
#include <stddef.h>
#include <stdint.h>
#ifdef __cplusplus
#define ASSERT static_assert
#define ALIGN alignof
#define SAFE noexcept
extern "C" {
#else
#define ASSERT _Static_assert
#define ALIGN _Alignof
#define SAFE
#endif
typedef struct { uint8_t tag; uint32_t count; } ly_header;
ASSERT(sizeof(ly_header) == 8, "size");
ASSERT(ALIGN(ly_header) == 4, "alignment");
ASSERT(offsetof(ly_header, count) == 4, "offset");
uint32_t ly_add(uint32_t, uint32_t) SAFE;
ly_header ly_change(ly_header) SAFE;
uint32_t peer_run(void) SAFE;
#ifdef PROVIDER
uint32_t ly_add(uint32_t a, uint32_t b) SAFE { return a + b; }
ly_header ly_change(ly_header h) SAFE {
    h.tag ^= 1;
    h.count += 2;
    return h;
}
#else
uint32_t peer_run(void) SAFE {
    ly_header h = { 1, 40 };
    ly_header r = ly_change(h);
    return r.tag == 0 && r.count == 42 &&
           ly_add(UINT32_MAX, 2) == 1 ? r.count : 0;
}
#endif
#ifdef __cplusplus
}
#endif
```

## Rust 2024

Use a library object with panic abort. Compile once with --cfg provider
for exports and once without for imports. The caller requires the specified
symbols with matching prototypes and no unwinding.

```rust
#![no_std]
#[repr(C)]
pub struct Header { tag: u8, count: u32 }
const _: () = {
    assert!(core::mem::size_of::<Header>() == 8);
    assert!(core::mem::align_of::<Header>() == 4);
    assert!(core::mem::offset_of!(Header, count) == 4);
};

#[cfg(provider)]
#[unsafe(no_mangle)]
pub extern "C" fn ly_add(a: u32, b: u32) -> u32 { a.wrapping_add(b) }

#[cfg(provider)]
#[unsafe(no_mangle)]
pub extern "C" fn ly_change(h: Header) -> Header {
    Header { tag: h.tag ^ 1, count: h.count.wrapping_add(2) }
}

#[cfg(not(provider))]
unsafe extern "C" {
    fn ly_add(a: u32, b: u32) -> u32;
    fn ly_change(h: Header) -> Header;
}

#[cfg(not(provider))]
#[unsafe(no_mangle)]
pub extern "C" fn peer_run() -> u32 {
    // The fixture supplies matching C symbols operating on plain integers.
    let h = unsafe { ly_change(Header { tag: 1, count: 40 }) };
    let n = unsafe { ly_add(u32::MAX, 2) };
    if h.tag == 0 && h.count == 42 && n == 1 { h.count } else { 0 }
}
```

## Zig 0.15.2

Prefix each role with the following declarations.

```zig
const Header = extern struct { tag: u8, count: u32 };
comptime {
    if (@sizeOf(Header) != 8 or @alignOf(Header) != 4 or
        @offsetOf(Header, "count") != 4) @compileError("header ABI");
}
```

Provider

```zig
export fn ly_add(a: u32, b: u32) u32 { return a +% b; }
export fn ly_change(h: Header) Header {
    return .{ .tag = h.tag ^ 1, .count = h.count +% 2 };
}
```

Caller

```zig
extern fn ly_add(a: u32, b: u32) u32;
extern fn ly_change(h: Header) Header;
export fn peer_run() u32 {
    const r = ly_change(.{ .tag = 1, .count = 40 });
    return if (r.tag == 0 and r.count == 42 and
        ly_add(0xffffffff, 2) == 1) r.count else 0;
}
```

## Linux x86-64 test entry

This host-only entry exits zero for a matching pair and one otherwise.
Never put this syscall in a firmware image. Save as start.S.

```asm
.text
.global _start
_start:
    call peer_run
    xor %edi, %edi
    cmp $42, %eax
    setne %dil
    mov $60, %eax
    syscall
.section .note.GNU-stack,"",@progbits
```

For example, in a fresh test directory with the extracted sources run
the following, then swap the provider and caller compilers. For a negative
control change the provider increment to 3 and require exit 1.

```sh
cc -c start.S -o start.o
cc -std=c17 -Os -ffreestanding -fno-pie -DPROVIDER -c peer.c -o provide.o
c++ -x c++ -std=c++20 -Os -ffreestanding -fno-pie -fno-exceptions -fno-rtti -c peer.c -o call.o
ld -static --gc-sections -e _start start.o provide.o call.o -o peer
./peer
readelf -lW peer
nm -u peer
size -A peer
```

For the other roles use the same linker inputs. Extract the Rust block
to peer.rs and concatenate the shared Zig block with each role separately.

```sh
rustc --edition=2024 --crate-type=lib --emit=obj -C panic=abort -O --cfg provider peer.rs -o provide.o
rustc --edition=2024 --crate-type=lib --emit=obj -C panic=abort -O peer.rs -o call.o
zig build-obj provide.zig -O ReleaseSmall -femit-bin=provide.o
zig build-obj call.zig -O ReleaseSmall -femit-bin=call.o
```

Require no undefined symbols, interpreter or dynamic segment. Compare the
executable sections with the [size contract](../../spec/36-freestanding.md).
Record host compiler versions. An unavailable tool is an unsupported
matrix entry, never a successful test.
