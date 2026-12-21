// Optional freestanding link for the generated first-stage programs only.
// The kernel supplies a fresh stack. Call main with the SysV alignment and
// propagate its result if it returns instead of calling exit directly.
module attributes {llvm.target_triple = "x86_64-unknown-linux-gnu"} {
  llvm.func @_start() attributes {passthrough = ["naked", "noreturn"]} {
    llvm.inline_asm has_side_effects
      "andq $$-16, %rsp\0Acallq main\0Amovl %eax, %edi\0Acallq exit\0Aud2",
      "~{memory}" : () -> ()
    llvm.unreachable
  }

  llvm.func @exit(%status: i32) attributes {passthrough = ["noreturn"]} {
    %nr = llvm.mlir.constant(60 : i64) : i64
    %code = llvm.zext %status : i32 to i64
    llvm.inline_asm has_side_effects "syscall\0Aud2",
      "{rax},{rdi},~{rcx},~{r11},~{cc},~{memory}" %nr, %code : (i64, i64) -> ()
    llvm.unreachable
  }

  llvm.func internal @io(%nr: i64, %fd: i32, %buf: !llvm.ptr, %len: i64) -> i64 {
    %file = llvm.zext %fd : i32 to i64
    %p = llvm.ptrtoint %buf : !llvm.ptr to i64
    %n = llvm.inline_asm has_side_effects "syscall",
      "={rax},0,{rdi},{rsi},{rdx},~{rcx},~{r11},~{cc},~{memory}"
      %nr, %file, %p, %len : (i64, i64, i64, i64) -> i64
    llvm.return %n : i64
  }

  llvm.func @read(%fd: i32, %buf: !llvm.ptr, %len: i64) -> i64 {
    %nr = llvm.mlir.constant(0 : i64) : i64
    %n = llvm.call @io(%nr, %fd, %buf, %len) : (i64, i32, !llvm.ptr, i64) -> i64
    llvm.return %n : i64
  }

  llvm.func @write(%fd: i32, %buf: !llvm.ptr, %len: i64) -> i64 {
    %nr = llvm.mlir.constant(1 : i64) : i64
    %n = llvm.call @io(%nr, %fd, %buf, %len) : (i64, i32, !llvm.ptr, i64) -> i64
    llvm.return %n : i64
  }
}
