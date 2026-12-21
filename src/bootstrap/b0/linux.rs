//! Freestanding Linux x86-64 process boundary. The VM never sees host pointers.
use crate::{image, machine};
use core::{
    arch::{asm, global_asm},
    ffi::CStr,
    fmt::{self, Write},
    panic::PanicInfo,
    ptr,
};

// Linux provides argc, argv pointers and a null pointer at the initial rsp.
// Enter Rust using the System V stack alignment and never return to a caller.
global_asm!(
    ".global _start",
    "_start:",
    "mov rdi, rsp",
    "and rsp, -16",
    "call {entry}",
    "ud2",
    entry = sym entry,
);

// The caller supplies valid pointers for the requested Linux syscall.
unsafe fn syscall(n: usize, a: usize, b: usize, c: usize, d: usize) -> isize {
    let result: isize;
    unsafe {
        asm!("syscall", inlateout("rax") n => result, in("rdi") a, in("rsi") b,
             in("rdx") c, in("r10") d, lateout("rcx") _, lateout("r11") _,
             options(nostack));
    }
    result
}

fn exit(status: usize) -> ! {
    // SYS_exit. This program never creates threads.
    unsafe { asm!("syscall", "ud2", in("rax") 60usize, in("rdi") status, options(noreturn)) }
}

#[panic_handler]
fn panic(_: &PanicInfo) -> ! {
    exit(101)
}

fn read(fd: usize, bytes: &mut [u8]) -> Result<usize, i32> {
    loop {
        // SYS_read writes at most bytes.len() bytes during this call.
        match unsafe { syscall(0, fd, bytes.as_mut_ptr() as usize, bytes.len(), 0) } {
            -4 => continue, // EINTR
            e if e < 0 => return Err(-e as i32),
            n => return Ok(n as usize),
        }
    }
}

fn write_all(fd: usize, mut bytes: &[u8]) -> Result<(), i32> {
    while !bytes.is_empty() {
        // SYS_write borrows the slice only for the duration of the syscall.
        match unsafe { syscall(1, fd, bytes.as_ptr() as usize, bytes.len(), 0) } {
            -4 => continue,
            0 => return Err(5), // No progress. Treat as EIO.
            e if e < 0 => return Err(-e as i32),
            n => bytes = &bytes[n as usize..],
        }
    }
    Ok(())
}

struct Stderr;
impl Write for Stderr {
    fn write_str(&mut self, s: &str) -> fmt::Result {
        write_all(2, s.as_bytes()).map_err(|_| fmt::Error)
    }
}

fn fail(reason: fmt::Arguments<'_>) -> ! {
    let _ = writeln!(Stderr, "b0: {reason}");
    exit(1)
}

fn load(path: &CStr, buffer: &mut [u8]) -> usize {
    // SYS_open, read-only, with a kernel-provided NUL-terminated path.
    let fd = unsafe { syscall(2, path.as_ptr() as usize, 0, 0, 0) };
    if fd < 0 {
        fail(format_args!("image open: errno {}", -fd));
    }
    let mut used = 0;
    while used < buffer.len() {
        match read(fd as usize, &mut buffer[used..]) {
            Ok(0) => break,
            Ok(n) => used += n,
            Err(e) => fail(format_args!("image read: errno {e}")),
        }
    }
    // SYS_close. Release the image even when stdin was initially closed.
    unsafe {
        syscall(3, fd as usize, 0, 0, 0);
    }
    used
}

unsafe extern "C" fn entry(stack: *const usize) -> ! {
    // Block SIGPIPE so a closed output pipe reports a VM I/O trap.
    let mask = 1u64 << (13 - 1);
    // SYS_rt_sigprocmask(SIG_BLOCK, &mask, NULL, sizeof(kernel_sigset_t)).
    if unsafe { syscall(14, 0, ptr::addr_of!(mask) as usize, 0, 8) } < 0 {
        fail(format_args!("cannot block SIGPIPE"));
    }
    let usage = || fail(format_args!("usage: b0 IMAGE [FUEL]"));
    // The kernel guarantees argc readable argv pointers and terminated strings.
    let argc = unsafe { *stack };
    if !(2..=3).contains(&argc) {
        usage();
    }
    let arg = |i: usize| unsafe {
        let start = *stack.add(i + 1) as *const u8;
        let mut len = 0;
        // Keep the scan freestanding: CStr::from_ptr can emit a libc strlen call.
        while start.add(len).read_volatile() != 0 {
            len += 1;
        }
        CStr::from_bytes_with_nul_unchecked(core::slice::from_raw_parts(start, len + 1))
    };
    let fuel = if argc == 3 {
        arg(2)
            .to_str()
            .ok()
            .and_then(|s| s.parse::<u64>().ok())
            .unwrap_or_else(|| usage())
    } else {
        10_000_000
    };

    // One extra byte distinguishes an oversized image from a full valid image.
    // These zero-initialized objects live in .bss. Entry runs exactly once and
    // the single thread holds the only mutable references until process exit.
    const CAP: usize = image::HEADER.len() + image::LIMIT * image::WIDTH + 1;
    static mut SOURCE: [u8; CAP] = [0; CAP];
    static mut CODE: [image::Op; image::LIMIT] = [image::Op::Halt; image::LIMIT];
    static mut MEMORY: [u8; 1 << 20] = [0; 1 << 20];
    static mut DATA: [u32; machine::DEPTH] = [0; machine::DEPTH];
    static mut CALLS: [usize; machine::DEPTH] = [0; machine::DEPTH];
    let (source, code, memory, data, calls) = unsafe {
        (
            &mut *ptr::addr_of_mut!(SOURCE),
            &mut *ptr::addr_of_mut!(CODE),
            &mut *ptr::addr_of_mut!(MEMORY),
            &mut *ptr::addr_of_mut!(DATA),
            &mut *ptr::addr_of_mut!(CALLS),
        )
    };
    let size = load(arg(1), source);
    let ops = image::decode_into(&source[..size], code)
        .unwrap_or_else(|e| fail(format_args!("invalid image: {e:?}")));
    machine::run_vm(
        ops,
        fuel,
        memory,
        data,
        calls,
        || {
            let mut byte = [0];
            Ok(if read(0, &mut byte)? == 0 {
                u32::MAX
            } else {
                u32::from(byte[0])
            })
        },
        |byte| write_all(1, &[byte]),
    )
    .unwrap_or_else(|e| fail(format_args!("trap: {e:?}")));
    exit(0)
}
