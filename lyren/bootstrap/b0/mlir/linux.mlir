// Freestanding Linux x86-64 host. The VM owns validation and execution.
module attributes {llvm.target_triple = "x86_64-unknown-linux-gnu"} {
  llvm.func @b0_run(!llvm.ptr, i64, i64) -> i64

  // Keep the kernel's initial stack pointer intact until it is in %rdi.
  // The call then supplies the normal System V function-entry alignment.
  llvm.func @_start() attributes {passthrough = ["naked", "noreturn"]} {
    %entry = llvm.mlir.addressof @b0_entry : !llvm.ptr
    llvm.inline_asm has_side_effects
      "movq %rsp, %rdi\0Aandq $$-16, %rsp\0Acallq ${0:c}\0Aud2",
      "i,~{memory}" %entry : (!llvm.ptr) -> ()
    llvm.unreachable
  }

  // Linux returns a nonnegative result or -errno in the syscall number register.
  llvm.func internal @syscall(%nr: i64, %a: i64, %b: i64, %c: i64, %d: i64) -> i64 {
    %r = llvm.inline_asm has_side_effects "syscall",
      "={rax},0,{rdi},{rsi},{rdx},{r10},~{rcx},~{r11},~{cc},~{memory}"
      %nr, %a, %b, %c, %d : (i64, i64, i64, i64, i64) -> i64
    llvm.return %r : i64
  }

  llvm.func internal @exit(%status: i64) attributes {passthrough = ["noreturn"]} {
    %nr = llvm.mlir.constant(60 : i64) : i64
    llvm.inline_asm has_side_effects "syscall\0Aud2",
      "{rax},{rdi},~{rcx},~{r11},~{cc},~{memory}" %nr, %status : (i64, i64) -> ()
    llvm.unreachable
  }

  llvm.func internal @read(%fd: i64, %buf: !llvm.ptr, %len: i64) -> i64 {
    %zero = llvm.mlir.constant(0 : i64) : i64
    %eintr = llvm.mlir.constant(-4 : i64) : i64
    %addr = llvm.ptrtoint %buf : !llvm.ptr to i64
    llvm.br ^retry
  ^retry:
    %n = llvm.call @syscall(%zero, %fd, %addr, %len, %zero) : (i64, i64, i64, i64, i64) -> i64
    %again = llvm.icmp "eq" %n, %eintr : i64
    llvm.cond_br %again, ^retry, ^done
  ^done:
    llvm.return %n : i64
  }

  // Nonempty writes. Retry EINTR and short writes, report zero progress as EIO.
  llvm.func internal @write_all(%fd: i64, %buf: !llvm.ptr, %len: i64) -> i64 {
    %zero = llvm.mlir.constant(0 : i64) : i64
    %write = llvm.mlir.constant(1 : i64) : i64
    %eintr = llvm.mlir.constant(-4 : i64) : i64
    %eio = llvm.mlir.constant(-5 : i64) : i64
    %addr = llvm.ptrtoint %buf : !llvm.ptr to i64
    llvm.br ^loop(%addr, %len : i64, i64)
  ^loop(%ptr: i64, %left: i64):
    %n = llvm.call @syscall(%write, %fd, %ptr, %left, %zero) : (i64, i64, i64, i64, i64) -> i64
    %again = llvm.icmp "eq" %n, %eintr : i64
    llvm.cond_br %again, ^loop(%ptr, %left : i64, i64), ^check
  ^check:
    %progress = llvm.icmp "sgt" %n, %zero : i64
    llvm.cond_br %progress, ^advance, ^error
  ^error:
    %stalled = llvm.icmp "eq" %n, %zero : i64
    %err = llvm.select %stalled, %eio, %n : i1, i64
    llvm.return %err : i64
  ^advance:
    %next = llvm.add %ptr, %n : i64
    %rest = llvm.sub %left, %n : i64
    %done = llvm.icmp "eq" %rest, %zero : i64
    llvm.cond_br %done, ^ok, ^loop(%next, %rest : i64, i64)
  ^ok:
    llvm.return %zero : i64
  }

  llvm.func @b0_read() -> i64 {
    %zero = llvm.mlir.constant(0 : i64) : i64
    %one = llvm.mlir.constant(1 : i64) : i64
    %buf = llvm.alloca %one x i8 : (i64) -> !llvm.ptr
    %n = llvm.call @read(%zero, %buf, %one) : (i64, !llvm.ptr, i64) -> i64
    %got = llvm.icmp "eq" %n, %one : i64
    llvm.cond_br %got, ^byte, ^empty
  ^byte:
    %b = llvm.load %buf : !llvm.ptr -> i8
    %value = llvm.zext %b : i8 to i64
    llvm.return %value : i64
  ^empty:
    %eof = llvm.mlir.constant(4294967295 : i64) : i64
    %end = llvm.icmp "eq" %n, %zero : i64
    %result = llvm.select %end, %eof, %n : i1, i64
    llvm.return %result : i64
  }

  llvm.func @b0_write(%byte: i32) -> i64 {
    %one = llvm.mlir.constant(1 : i64) : i64
    %buf = llvm.alloca %one x i8 : (i64) -> !llvm.ptr
    %b = llvm.trunc %byte : i32 to i8
    llvm.store %b, %buf : i8, !llvm.ptr
    %result = llvm.call @write_all(%one, %buf, %one) : (i64, !llvm.ptr, i64) -> i64
    llvm.return %result : i64
  }

  // Four header bytes, 65536 five-byte instructions and one overflow byte.
  // Pass even a short or oversized image through to the VM for error precedence.
  llvm.mlir.global internal @source(dense<0> : tensor<327685xi8>) : !llvm.array<327685 x i8>
  llvm.mlir.global private constant @open_error("b0: image open: errno \00")
  llvm.mlir.global private constant @read_error("b0: image read: errno \00")

  llvm.func internal @load(%path: !llvm.ptr, %image: !llvm.ptr) -> i64 {
    %zero = llvm.mlir.constant(0 : i64) : i64
    %open = llvm.mlir.constant(2 : i64) : i64
    %close = llvm.mlir.constant(3 : i64) : i64
    %cap = llvm.mlir.constant(327685 : i64) : i64
    %plain = llvm.mlir.constant(false) : i1
    %name = llvm.ptrtoint %path : !llvm.ptr to i64
    %fd = llvm.call @syscall(%open, %name, %zero, %zero, %zero) : (i64, i64, i64, i64, i64) -> i64
    %failed = llvm.icmp "slt" %fd, %zero : i64
    llvm.cond_br %failed, ^open_error, ^loop(%zero : i64)
  ^open_error:
    %open_msg = llvm.mlir.addressof @open_error : !llvm.ptr
    %open_errno = llvm.sub %zero, %fd : i64
    llvm.call @fail(%open_msg, %open_errno, %plain) : (!llvm.ptr, i64, i1) -> ()
    llvm.unreachable
  ^loop(%used: i64):
    %dest = llvm.getelementptr %image[%used] : (!llvm.ptr, i64) -> !llvm.ptr, i8
    %left = llvm.sub %cap, %used : i64
    %n = llvm.call @read(%fd, %dest, %left) : (i64, !llvm.ptr, i64) -> i64
    %bad = llvm.icmp "slt" %n, %zero : i64
    llvm.cond_br %bad, ^read_error, ^advance
  ^read_error:
    %read_msg = llvm.mlir.addressof @read_error : !llvm.ptr
    %read_errno = llvm.sub %zero, %n : i64
    llvm.call @fail(%read_msg, %read_errno, %plain) : (!llvm.ptr, i64, i1) -> ()
    llvm.unreachable
  ^advance:
    %size = llvm.add %used, %n : i64
    %eof = llvm.icmp "eq" %n, %zero : i64
    %full = llvm.icmp "eq" %size, %cap : i64
    %stop = llvm.or %eof, %full : i1
    llvm.cond_br %stop, ^done, ^loop(%size : i64)
  ^done:
    // The image may have been opened on fd 0 if stdin was closed.
    llvm.call @syscall(%close, %fd, %zero, %zero, %zero) : (i64, i64, i64, i64, i64) -> i64
    llvm.return %size : i64
  }

  llvm.mlir.global private constant @sigpipe_error("b0: cannot block SIGPIPE\00")
  llvm.mlir.global private constant @usage("b0: usage: b0 IMAGE [FUEL]\00")

  llvm.func internal @b0_entry(%stack: !llvm.ptr) attributes {passthrough = ["noreturn"]} {
    %zero = llvm.mlir.constant(0 : i64) : i64
    %one = llvm.mlir.constant(1 : i64) : i64
    %two = llvm.mlir.constant(2 : i64) : i64
    %three = llvm.mlir.constant(3 : i64) : i64
    %none = llvm.mlir.constant(-1 : i64) : i64
    %plain = llvm.mlir.constant(false) : i1

    // rt_sigprocmask(SIG_BLOCK, &mask, NULL, 8) makes a broken pipe return -EPIPE.
    %sigprocmask = llvm.mlir.constant(14 : i64) : i64
    %sigpipe = llvm.mlir.constant(4096 : i64) : i64
    %bytes = llvm.mlir.constant(8 : i64) : i64
    %mask = llvm.alloca %one x i64 : (i64) -> !llvm.ptr
    llvm.store %sigpipe, %mask : i64, !llvm.ptr
    %addr = llvm.ptrtoint %mask : !llvm.ptr to i64
    %rc = llvm.call @syscall(%sigprocmask, %zero, %addr, %zero, %bytes) : (i64, i64, i64, i64, i64) -> i64
    %failed = llvm.icmp "slt" %rc, %zero : i64
    llvm.cond_br %failed, ^signal_error, ^args
  ^signal_error:
    %sig_msg = llvm.mlir.addressof @sigpipe_error : !llvm.ptr
    llvm.call @fail(%sig_msg, %none, %plain) : (!llvm.ptr, i64, i1) -> ()
    llvm.unreachable
  ^usage:
    %help = llvm.mlir.addressof @usage : !llvm.ptr
    llvm.call @fail(%help, %none, %plain) : (!llvm.ptr, i64, i1) -> ()
    llvm.unreachable
  ^args:
    // Stack words are argc, argv[0], argv[1], ... followed by NULL.
    %argc = llvm.load %stack : !llvm.ptr -> i64
    %default = llvm.mlir.constant(10000000 : i64) : i64
    %implicit = llvm.icmp "eq" %argc, %two : i64
    llvm.cond_br %implicit, ^run(%default : i64), ^explicit
  ^explicit:
    %has_fuel = llvm.icmp "eq" %argc, %three : i64
    llvm.cond_br %has_fuel, ^parse, ^usage
  ^parse:
    // Rust u64 parsing accepts an optional '+' and at least one ASCII digit.
    %arg = llvm.getelementptr %stack[3] : (!llvm.ptr) -> !llvm.ptr, !llvm.ptr
    %str = llvm.load %arg : !llvm.ptr -> !llvm.ptr
    %first = llvm.load %str : !llvm.ptr -> i8
    %plus = llvm.mlir.constant(43 : i8) : i8
    %has_plus = llvm.icmp "eq" %first, %plus : i8
    %skip = llvm.zext %has_plus : i1 to i64
    %start = llvm.getelementptr %str[%skip] : (!llvm.ptr, i64) -> !llvm.ptr, i8
    %ascii0 = llvm.mlir.constant(48 : i8) : i8
    %ten = llvm.mlir.constant(10 : i64) : i64
    %limit = llvm.mlir.constant(1844674407370955161 : i64) : i64
    %last = llvm.mlir.constant(5 : i64) : i64
    %nul = llvm.mlir.constant(0 : i8) : i8
    llvm.br ^digit(%start, %zero : !llvm.ptr, i64)
  ^digit(%p: !llvm.ptr, %acc: i64):
    %ch = llvm.load %p : !llvm.ptr -> i8
    %offset = llvm.sub %ch, %ascii0 : i8
    %d = llvm.zext %offset : i8 to i64
    %invalid = llvm.icmp "uge" %d, %ten : i64
    // Reject overflow before computing acc * 10 + d.
    %large = llvm.icmp "ugt" %acc, %limit : i64
    %at_limit = llvm.icmp "eq" %acc, %limit : i64
    %too_high = llvm.icmp "ugt" %d, %last : i64
    %carry = llvm.and %at_limit, %too_high : i1
    %overflow = llvm.or %large, %carry : i1
    %reject = llvm.or %invalid, %overflow : i1
    llvm.cond_br %reject, ^usage, ^advance
  ^advance:
    %scaled = llvm.mul %acc, %ten : i64
    %value = llvm.add %scaled, %d : i64
    %next = llvm.getelementptr %p[1] : (!llvm.ptr) -> !llvm.ptr, i8
    %peek = llvm.load %next : !llvm.ptr -> i8
    %end = llvm.icmp "eq" %peek, %nul : i8
    llvm.cond_br %end, ^run(%value : i64), ^digit(%next, %value : !llvm.ptr, i64)
  ^run(%fuel: i64):
    %slot = llvm.getelementptr %stack[2] : (!llvm.ptr) -> !llvm.ptr, !llvm.ptr
    %path = llvm.load %slot : !llvm.ptr -> !llvm.ptr
    %image = llvm.mlir.addressof @source : !llvm.ptr
    %size = llvm.call @load(%path, %image) : (!llvm.ptr, !llvm.ptr) -> i64
    %result = llvm.call @b0_run(%image, %size, %fuel) : (!llvm.ptr, i64, i64) -> i64
    llvm.call @finish(%result) : (i64) -> ()
    llvm.unreachable
  }

  llvm.mlir.global private constant @header("b0: invalid image: Header\00")
  llvm.mlir.global private constant @size("b0: invalid image: Size\00")
  llvm.mlir.global private constant @opcode("b0: invalid image: Opcode(\00")
  llvm.mlir.global private constant @operand("b0: invalid image: Operand(\00")
  llvm.mlir.global private constant @target("b0: invalid image: Target(\00")
  llvm.mlir.global private constant @end("b0: trap: End\00")
  llvm.mlir.global private constant @fuel("b0: trap: Fuel\00")
  llvm.mlir.global private constant @underflow("b0: trap: Underflow\00")
  llvm.mlir.global private constant @overflow("b0: trap: Overflow\00")
  llvm.mlir.global private constant @div_zero("b0: trap: DivideByZero\00")
  llvm.mlir.global private constant @missing_return("b0: trap: MissingReturn\00")
  llvm.mlir.global private constant @address("b0: trap: Address\00")
  llvm.mlir.global private constant @byte("b0: trap: Byte\00")
  llvm.mlir.global private constant @io("b0: trap: Io(\00")

  llvm.func internal @finish(%result: i64) attributes {passthrough = ["noreturn"]} {
    %status = llvm.trunc %result : i64 to i32
    %bits = llvm.mlir.constant(32 : i64) : i64
    %detail = llvm.lshr %result, %bits : i64
    %header = llvm.mlir.addressof @header : !llvm.ptr
    %size = llvm.mlir.addressof @size : !llvm.ptr
    %opcode = llvm.mlir.addressof @opcode : !llvm.ptr
    %operand = llvm.mlir.addressof @operand : !llvm.ptr
    %target = llvm.mlir.addressof @target : !llvm.ptr
    %end = llvm.mlir.addressof @end : !llvm.ptr
    %fuel = llvm.mlir.addressof @fuel : !llvm.ptr
    %underflow = llvm.mlir.addressof @underflow : !llvm.ptr
    %overflow = llvm.mlir.addressof @overflow : !llvm.ptr
    %div_zero = llvm.mlir.addressof @div_zero : !llvm.ptr
    %missing_return = llvm.mlir.addressof @missing_return : !llvm.ptr
    %address = llvm.mlir.addressof @address : !llvm.ptr
    %byte = llvm.mlir.addressof @byte : !llvm.ptr
    %io = llvm.mlir.addressof @io : !llvm.ptr
    llvm.switch %status : i32, ^unknown [
      0: ^ok,
      1: ^plain(%header : !llvm.ptr),
      2: ^plain(%size : !llvm.ptr),
      3: ^numbered(%opcode : !llvm.ptr),
      4: ^numbered(%operand : !llvm.ptr),
      5: ^numbered(%target : !llvm.ptr),
      6: ^plain(%end : !llvm.ptr),
      7: ^plain(%fuel : !llvm.ptr),
      8: ^plain(%underflow : !llvm.ptr),
      9: ^plain(%overflow : !llvm.ptr),
      10: ^plain(%div_zero : !llvm.ptr),
      11: ^plain(%missing_return : !llvm.ptr),
      12: ^plain(%address : !llvm.ptr),
      13: ^plain(%byte : !llvm.ptr),
      14: ^numbered(%io : !llvm.ptr)
    ]
  ^ok:
    %zero = llvm.mlir.constant(0 : i64) : i64
    llvm.call @exit(%zero) : (i64) -> ()
    llvm.unreachable
  ^plain(%msg: !llvm.ptr):
    %none = llvm.mlir.constant(-1 : i64) : i64
    %no = llvm.mlir.constant(false) : i1
    llvm.call @fail(%msg, %none, %no) : (!llvm.ptr, i64, i1) -> ()
    llvm.unreachable
  ^numbered(%prefix: !llvm.ptr):
    %yes = llvm.mlir.constant(true) : i1
    llvm.call @fail(%prefix, %detail, %yes) : (!llvm.ptr, i64, i1) -> ()
    llvm.unreachable
  ^unknown:
    // An out-of-contract VM result is an internal failure.
    %panic = llvm.mlir.constant(101 : i64) : i64
    llvm.call @exit(%panic) : (i64) -> ()
    llvm.unreachable
  }

  // Print a literal followed by an optional unsigned number (-1 means absent),
  // an optional closing parenthesis and a newline. Ignore stderr failures.
  llvm.func internal @fail(%msg: !llvm.ptr, %number: i64, %paren: i1) attributes {passthrough = ["noreturn"]} {
    %zero = llvm.mlir.constant(0 : i64) : i64
    %one = llvm.mlir.constant(1 : i64) : i64
    %stderr = llvm.mlir.constant(2 : i64) : i64
    %nul = llvm.mlir.constant(0 : i8) : i8
    llvm.br ^scan(%zero : i64)
  ^scan(%len: i64):
    %p = llvm.getelementptr %msg[%len] : (!llvm.ptr, i64) -> !llvm.ptr, i8
    // Volatile keeps the scan independent of libc strlen.
    %ch = llvm.load volatile %p : !llvm.ptr -> i8
    %end = llvm.icmp "eq" %ch, %nul : i8
    %next = llvm.add %len, %one : i64
    llvm.cond_br %end, ^prefix, ^scan(%next : i64)
  ^prefix:
    %rc = llvm.call @write_all(%stderr, %msg, %len) : (i64, !llvm.ptr, i64) -> i64
    %failed = llvm.icmp "slt" %rc, %zero : i64
    llvm.cond_br %failed, ^exit, ^suffix
  ^suffix:
    // Fill backwards. A u32 needs at most ten digits plus ')' and LF.
    %cap = llvm.mlir.constant(12 : i64) : i64
    %buf = llvm.alloca %cap x i8 : (i64) -> !llvm.ptr
    %lf = llvm.mlir.constant(10 : i8) : i8
    %close = llvm.mlir.constant(41 : i8) : i8
    %line = llvm.getelementptr %buf[11] : (!llvm.ptr) -> !llvm.ptr, i8
    %right = llvm.getelementptr %buf[10] : (!llvm.ptr) -> !llvm.ptr, i8
    llvm.store %lf, %line : i8, !llvm.ptr
    llvm.store %close, %right : i8, !llvm.ptr
    %two = llvm.mlir.constant(2 : i64) : i64
    %tail = llvm.select %paren, %two, %one : i1, i64
    %none = llvm.mlir.constant(-1 : i64) : i64
    %absent = llvm.icmp "eq" %number, %none : i64
    %ten = llvm.mlir.constant(10 : i64) : i64
    %ascii0 = llvm.mlir.constant(48 : i64) : i64
    llvm.cond_br %absent, ^emit(%line, %one : !llvm.ptr, i64), ^digits(%number, %tail : i64, i64)
  ^digits(%value: i64, %used: i64):
    %remaining = llvm.udiv %value, %ten : i64
    %digit = llvm.urem %value, %ten : i64
    %ascii = llvm.add %digit, %ascii0 : i64
    %byte = llvm.trunc %ascii : i64 to i8
    %size = llvm.add %used, %one : i64
    %idx = llvm.sub %cap, %size : i64
    %dest = llvm.getelementptr %buf[%idx] : (!llvm.ptr, i64) -> !llvm.ptr, i8
    llvm.store %byte, %dest : i8, !llvm.ptr
    %done = llvm.icmp "eq" %remaining, %zero : i64
    llvm.cond_br %done, ^emit(%dest, %size : !llvm.ptr, i64), ^digits(%remaining, %size : i64, i64)
  ^emit(%start: !llvm.ptr, %count: i64):
    llvm.call @write_all(%stderr, %start, %count) : (i64, !llvm.ptr, i64) -> i64
    llvm.br ^exit
  ^exit:
    llvm.call @exit(%one) : (i64) -> ()
    llvm.unreachable
  }
}
