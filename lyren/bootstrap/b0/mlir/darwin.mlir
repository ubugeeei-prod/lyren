// Hosted first stage only. The same VM validates both bootstrap images.
// libSystem buffers the byte streams. A failed final flush invalidates output.
module {
  llvm.func @b0_run(!llvm.ptr, i64, i64) -> i64
  llvm.func @fopen(!llvm.ptr, !llvm.ptr) -> !llvm.ptr
  llvm.func @fread(!llvm.ptr, i64, i64, !llvm.ptr) -> i64
  llvm.func @ferror(!llvm.ptr) -> i32
  llvm.func @fclose(!llvm.ptr) -> i32
  llvm.func @getchar() -> i32
  llvm.func @putchar(i32) -> i32
  llvm.func @fflush(!llvm.ptr) -> i32
  llvm.mlir.global external @__stdinp() : !llvm.ptr
  llvm.mlir.global private constant @mode("rb\00")
  llvm.mlir.global internal @image(dense<0> : tensor<327685xi8>) : !llvm.array<327685 x i8>

  llvm.func @b0_read() -> i64 {
    %ch = llvm.call @getchar() : () -> i32
    %zero = llvm.mlir.constant(0 : i32) : i32
    %byte = llvm.zext %ch : i32 to i64
    %end = llvm.icmp "slt" %ch, %zero : i32
    llvm.cond_br %end, ^check, ^ok
  ^check:
    %address = llvm.mlir.addressof @__stdinp : !llvm.ptr
    %input = llvm.load %address : !llvm.ptr -> !llvm.ptr
    %error = llvm.call @ferror(%input) : (!llvm.ptr) -> i32
    %failed = llvm.icmp "ne" %error, %zero : i32
    %failure = llvm.mlir.constant(-1 : i64) : i64
    %result = llvm.select %failed, %failure, %byte : i1, i64
    llvm.return %result : i64
  ^ok:
    llvm.return %byte : i64
  }

  llvm.func @b0_write(%byte: i32) -> i64 {
    %ch = llvm.call @putchar(%byte) : (i32) -> i32
    %result = llvm.sext %ch : i32 to i64
    llvm.return %result : i64
  }

  llvm.func @main(%argc: i32, %argv: !llvm.ptr) -> i32 {
    %zero = llvm.mlir.constant(0 : i32) : i32
    %one = llvm.mlir.constant(1 : i32) : i32
    %two = llvm.mlir.constant(2 : i32) : i32
    %null = llvm.mlir.null : !llvm.ptr
    %valid = llvm.icmp "eq" %argc, %two : i32
    llvm.cond_br %valid, ^open, ^fail
  ^open:
    %slot = llvm.getelementptr %argv[1] : (!llvm.ptr) -> !llvm.ptr, !llvm.ptr
    %path = llvm.load %slot : !llvm.ptr -> !llvm.ptr
    %mode = llvm.mlir.addressof @mode : !llvm.ptr
    %file = llvm.call @fopen(%path, %mode) : (!llvm.ptr, !llvm.ptr) -> !llvm.ptr
    %missing = llvm.icmp "eq" %file, %null : !llvm.ptr
    llvm.cond_br %missing, ^fail, ^load
  ^load:
    // One byte past the largest legal image distinguishes overflow from EOF.
    %buf = llvm.mlir.addressof @image : !llvm.ptr
    %width = llvm.mlir.constant(1 : i64) : i64
    %limit = llvm.mlir.constant(327685 : i64) : i64
    %n = llvm.call @fread(%buf, %width, %limit, %file) : (!llvm.ptr, i64, i64, !llvm.ptr) -> i64
    %read = llvm.call @ferror(%file) : (!llvm.ptr) -> i32
    %closed = llvm.call @fclose(%file) : (!llvm.ptr) -> i32
    %error = llvm.or %read, %closed : i32
    %ready = llvm.icmp "eq" %error, %zero : i32
    llvm.cond_br %ready, ^execute, ^fail
  ^execute:
    %fuel = llvm.mlir.constant(5000000000 : i64) : i64
    %status = llvm.call @b0_run(%buf, %n, %fuel) : (!llvm.ptr, i64, i64) -> i64
    %code = llvm.trunc %status : i64 to i32
    %flushed = llvm.call @fflush(%null) : (!llvm.ptr) -> i32
    %errors = llvm.or %code, %flushed : i32
    %ok = llvm.icmp "eq" %errors, %zero : i32
    %exit = llvm.select %ok, %zero, %one : i1, i32
    llvm.return %exit : i32
  ^fail:
    llvm.return %one : i32
  }
}
