// B0 v1. The process enters b0_run once. The loader supplies zero-filled
// storage, and only the two byte-stream callbacks cross the VM boundary.
module {
  llvm.func @b0_read() -> i64
  llvm.func @b0_write(i32) -> i64

  // Decoded records hold the opcode in the low word and operand in the high
  // word. Calls save the next instruction index, which can be 65536.
  llvm.mlir.global internal @b0_code(dense<0> : tensor<65536xi64>) : !llvm.array<65536 x i64>
  llvm.mlir.global internal @b0_data(dense<0> : tensor<4096xi32>) : !llvm.array<4096 x i32>
  llvm.mlir.global internal @b0_calls(dense<0> : tensor<4096xi32>) : !llvm.array<4096 x i32>
  llvm.mlir.global internal @b0_memory(dense<0> : tensor<1048576xi8>) : !llvm.array<1048576 x i8>

  // Five-byte records can place a word at any byte alignment.
  llvm.func internal @b0_le32(%p: !llvm.ptr) -> i32 {
    %p1 = llvm.getelementptr %p[1] : (!llvm.ptr) -> !llvm.ptr, i8
    %p2 = llvm.getelementptr %p[2] : (!llvm.ptr) -> !llvm.ptr, i8
    %p3 = llvm.getelementptr %p[3] : (!llvm.ptr) -> !llvm.ptr, i8
    %b0 = llvm.load %p : !llvm.ptr -> i8
    %b1 = llvm.load %p1 : !llvm.ptr -> i8
    %b2 = llvm.load %p2 : !llvm.ptr -> i8
    %b3 = llvm.load %p3 : !llvm.ptr -> i8
    %w0 = llvm.zext %b0 : i8 to i32
    %w1 = llvm.zext %b1 : i8 to i32
    %w2 = llvm.zext %b2 : i8 to i32
    %w3 = llvm.zext %b3 : i8 to i32
    %s8 = llvm.mlir.constant(8 : i32) : i32
    %s16 = llvm.mlir.constant(16 : i32) : i32
    %s24 = llvm.mlir.constant(24 : i32) : i32
    %hi1 = llvm.shl %w1, %s8 : i32
    %hi2 = llvm.shl %w2, %s16 : i32
    %hi3 = llvm.shl %w3, %s24 : i32
    %lo = llvm.or %w0, %hi1 : i32
    %hi = llvm.or %hi2, %hi3 : i32
    %word = llvm.or %lo, %hi : i32
    llvm.return %word : i32
  }

  llvm.func @b0_run(%image: !llvm.ptr, %byteLen: i64, %fuel: i64) -> i64 {
    %zero = llvm.mlir.constant(0 : i32) : i32
    %one = llvm.mlir.constant(1 : i32) : i32
    %two = llvm.mlir.constant(2 : i32) : i32
    %depth = llvm.mlir.constant(4096 : i32) : i32
    %capacity = llvm.mlir.constant(1048576 : i32) : i32
    %maxByte = llvm.mlir.constant(255 : i32) : i32
    %zero64 = llvm.mlir.constant(0 : i64) : i64
    %one64 = llvm.mlir.constant(1 : i64) : i64
    %headerLen = llvm.mlir.constant(4 : i64) : i64
    %width = llvm.mlir.constant(5 : i64) : i64
    %shift = llvm.mlir.constant(32 : i64) : i64
    %code = llvm.mlir.addressof @b0_code : !llvm.ptr
    %data = llvm.mlir.addressof @b0_data : !llvm.ptr
    %calls = llvm.mlir.addressof @b0_calls : !llvm.ptr
    %memory = llvm.mlir.addressof @b0_memory : !llvm.ptr

    %short = llvm.icmp "ult" %byteLen, %headerLen : i64
    llvm.cond_br %short, ^headerError, ^header
  ^header:
    %magic = llvm.mlir.constant(0x0130424C : i32) : i32
    %prefix = llvm.call @b0_le32(%image) : (!llvm.ptr) -> i32
    %matches = llvm.icmp "eq" %prefix, %magic : i32
    llvm.cond_br %matches, ^size, ^headerError
  ^size:
    %bytes = llvm.sub %byteLen, %headerLen : i64
    %limit = llvm.mlir.constant(65536 : i64) : i64
    %records = llvm.udiv %bytes, %width : i64
    %tail = llvm.urem %bytes, %width : i64
    %partial = llvm.icmp "ne" %tail, %zero64 : i64
    %empty = llvm.icmp "eq" %records, %zero64 : i64
    %large = llvm.icmp "ugt" %records, %limit : i64
    %outside = llvm.or %empty, %large : i1
    %badSize = llvm.or %outside, %partial : i1
    %count = llvm.trunc %records : i64 to i32
    %first = llvm.getelementptr %image[4] : (!llvm.ptr) -> !llvm.ptr, i8
    llvm.cond_br %badSize, ^sizeError, ^decode(%zero, %first : i32, !llvm.ptr)

  // Validate every record in order before checking fuel or touching streams.
  ^decode(%index: i32, %record: !llvm.ptr):
    %tagByte = llvm.load %record : !llvm.ptr -> i8
    %tag = llvm.zext %tagByte : i8 to i32
    %operandPtr = llvm.getelementptr %record[1] : (!llvm.ptr) -> !llvm.ptr, i8
    %operand = llvm.call @b0_le32(%operandPtr) : (!llvm.ptr) -> i32
    %tagLimit = llvm.mlir.constant(20 : i32) : i32
    %unknown = llvm.icmp "uge" %tag, %tagLimit : i32
    llvm.cond_br %unknown, ^opcodeError, ^validate
  ^validate:
    llvm.switch %tag : i32, ^reserved [
      1: ^save, 12: ^target, 13: ^target, 14: ^target
    ]
  ^reserved:
    %unused = llvm.icmp "eq" %operand, %zero : i32
    llvm.cond_br %unused, ^save, ^operandError
  ^target:
    %valid = llvm.icmp "ult" %operand, %count : i32
    llvm.cond_br %valid, ^save, ^targetError
  ^save:
    %low = llvm.zext %tag : i32 to i64
    %wide = llvm.zext %operand : i32 to i64
    %high = llvm.shl %wide, %shift : i64
    %decoded = llvm.or %low, %high : i64
    %slot = llvm.getelementptr %code[%index] : (!llvm.ptr, i32) -> !llvm.ptr, i64
    llvm.store %decoded, %slot : i64, !llvm.ptr
    %i = llvm.add %index, %one : i32
    %following = llvm.getelementptr %record[5] : (!llvm.ptr) -> !llvm.ptr, i8
    %done = llvm.icmp "eq" %i, %count : i32
    llvm.cond_br %done, ^loop(%zero, %zero, %zero, %fuel : i32, i32, i32, i64), ^decode(%i, %following : i32, !llvm.ptr)

  // The Rust fuel loop tests its budget before fetching, even at pc == count.
  ^loop(%pc: i32, %sp: i32, %rp: i32, %left: i64):
    %exhausted = llvm.icmp "eq" %left, %zero64 : i64
    llvm.cond_br %exhausted, ^fuelError, ^fetch
  ^fetch:
    %past = llvm.icmp "uge" %pc, %count : i32
    llvm.cond_br %past, ^endError, ^dispatch
  ^dispatch:
    %ptr = llvm.getelementptr %code[%pc] : (!llvm.ptr, i32) -> !llvm.ptr, i64
    %inst = llvm.load %ptr : !llvm.ptr -> i64
    %op = llvm.trunc %inst : i64 to i32
    %upper = llvm.lshr %inst, %shift : i64
    %arg = llvm.trunc %upper : i64 to i32
    %next = llvm.add %pc, %one : i32
    %remaining = llvm.sub %left, %one64 : i64
    %full = llvm.icmp "eq" %sp, %depth : i32
    %noData = llvm.icmp "eq" %sp, %zero : i32
    llvm.switch %op : i32, ^invalid [
      0: ^halt, 1: ^const, 2: ^pop, 3: ^dup, 4: ^pair,
      5: ^pair, 6: ^pair, 7: ^pair, 8: ^pair, 9: ^pair,
      10: ^pair, 11: ^pair, 12: ^jump, 13: ^pop, 14: ^call,
      15: ^return, 16: ^pop, 17: ^pop, 18: ^read, 19: ^pop
    ]
  ^invalid:
    llvm.unreachable
  ^halt:
    llvm.return %zero64 : i64

  // Growing operations check capacity before any side effects.
  ^const:
    llvm.cond_br %full, ^overflow, ^push(%arg : i32)
  ^dup:
    llvm.cond_br %full, ^overflow, ^pop
  ^read:
    llvm.cond_br %full, ^overflow, ^input
  ^input:
    %input = llvm.call @b0_read() : () -> i64
    %readFailed = llvm.icmp "slt" %input, %zero64 : i64
    %word = llvm.trunc %input : i64 to i32
    llvm.cond_br %readFailed, ^ioError(%input : i64), ^push(%word : i32)
  ^push(%value: i32):
    %free = llvm.getelementptr %data[%sp] : (!llvm.ptr, i32) -> !llvm.ptr, i32
    llvm.store %value, %free : i32, !llvm.ptr
    %grown = llvm.add %sp, %one : i32
    llvm.br ^loop(%next, %grown, %rp, %remaining : i32, i32, i32, i64)

  // Inspect the top word. Dup keeps it, Load replaces it, the others pop it.
  ^pop:
    llvm.cond_br %noData, ^underflow, ^top
  ^top:
    %popped = llvm.sub %sp, %one : i32
    %topPtr = llvm.getelementptr %data[%popped] : (!llvm.ptr, i32) -> !llvm.ptr, i32
    %top = llvm.load %topPtr : !llvm.ptr -> i32
    llvm.switch %op : i32, ^invalid [
      2: ^drop, 3: ^push(%top : i32), 13: ^zero, 16: ^load,
      17: ^byte, 19: ^byte
    ]
  ^drop:
    llvm.br ^loop(%next, %popped, %rp, %remaining : i32, i32, i32, i64)
  ^zero:
    %isZero = llvm.icmp "eq" %top, %zero : i32
    %dest = llvm.select %isZero, %arg, %next : i1, i32
    llvm.br ^loop(%dest, %popped, %rp, %remaining : i32, i32, i32, i64)
  ^load:
    %readable = llvm.icmp "ult" %top, %capacity : i32
    llvm.cond_br %readable, ^loadByte, ^addressError
  ^loadByte:
    %src = llvm.getelementptr %memory[%top] : (!llvm.ptr, i32) -> !llvm.ptr, i8
    %loaded = llvm.load %src : !llvm.ptr -> i8
    %extended = llvm.zext %loaded : i8 to i32
    llvm.store %extended, %topPtr : i32, !llvm.ptr
    llvm.br ^loop(%next, %sp, %rp, %remaining : i32, i32, i32, i64)

  // Store checks the value before attempting to pop the address.
  ^byte:
    %tooBig = llvm.icmp "ugt" %top, %maxByte : i32
    llvm.cond_br %tooBig, ^byteError, ^sink
  ^sink:
    %storeOp = llvm.mlir.constant(17 : i32) : i32
    %storing = llvm.icmp "eq" %op, %storeOp : i32
    llvm.cond_br %storing, ^store, ^write
  ^write:
    %output = llvm.call @b0_write(%top) : (i32) -> i64
    %writeFailed = llvm.icmp "slt" %output, %zero64 : i64
    llvm.cond_br %writeFailed, ^ioError(%output : i64), ^drop
  ^store:
    %missing = llvm.icmp "eq" %popped, %zero : i32
    llvm.cond_br %missing, ^underflow, ^address
  ^address:
    %rest = llvm.sub %popped, %one : i32
    %addrPtr = llvm.getelementptr %data[%rest] : (!llvm.ptr, i32) -> !llvm.ptr, i32
    %addr = llvm.load %addrPtr : !llvm.ptr -> i32
    %writable = llvm.icmp "ult" %addr, %capacity : i32
    llvm.cond_br %writable, ^storeByte, ^addressError
  ^storeByte:
    %dst = llvm.getelementptr %memory[%addr] : (!llvm.ptr, i32) -> !llvm.ptr, i8
    %byte = llvm.trunc %top : i32 to i8
    llvm.store %byte, %dst : i8, !llvm.ptr
    llvm.br ^loop(%next, %rest, %rp, %remaining : i32, i32, i32, i64)

  ^jump:
    llvm.br ^loop(%arg, %sp, %rp, %remaining : i32, i32, i32, i64)
  ^call:
    %callsFull = llvm.icmp "eq" %rp, %depth : i32
    llvm.cond_br %callsFull, ^overflow, ^saveReturn
  ^saveReturn:
    %link = llvm.getelementptr %calls[%rp] : (!llvm.ptr, i32) -> !llvm.ptr, i32
    llvm.store %next, %link : i32, !llvm.ptr
    %deeper = llvm.add %rp, %one : i32
    llvm.br ^loop(%arg, %sp, %deeper, %remaining : i32, i32, i32, i64)
  ^return:
    %noCalls = llvm.icmp "eq" %rp, %zero : i32
    llvm.cond_br %noCalls, ^missingReturn, ^resume
  ^resume:
    %shallower = llvm.sub %rp, %one : i32
    %saved = llvm.getelementptr %calls[%shallower] : (!llvm.ptr, i32) -> !llvm.ptr, i32
    %resumePc = llvm.load %saved : !llvm.ptr -> i32
    llvm.br ^loop(%resumePc, %sp, %shallower, %remaining : i32, i32, i32, i64)

  // Swap and the binary operators need both words before doing any work.
  ^pair:
    %shortPair = llvm.icmp "ult" %sp, %two : i32
    llvm.cond_br %shortPair, ^underflow, ^binary
  ^binary:
    %ai = llvm.sub %sp, %two : i32
    %bi = llvm.sub %sp, %one : i32
    %ap = llvm.getelementptr %data[%ai] : (!llvm.ptr, i32) -> !llvm.ptr, i32
    %bp = llvm.getelementptr %data[%bi] : (!llvm.ptr, i32) -> !llvm.ptr, i32
    %a = llvm.load %ap : !llvm.ptr -> i32
    %b = llvm.load %bp : !llvm.ptr -> i32
    llvm.switch %op : i32, ^invalid [
      4: ^swap, 5: ^add, 6: ^sub, 7: ^mul, 8: ^div, 9: ^rem, 10: ^eq, 11: ^lt
    ]
  ^swap:
    llvm.store %b, %ap : i32, !llvm.ptr
    llvm.store %a, %bp : i32, !llvm.ptr
    llvm.br ^loop(%next, %sp, %rp, %remaining : i32, i32, i32, i64)
  ^add:
    %sum = llvm.add %a, %b : i32
    llvm.br ^result(%sum : i32)
  ^sub:
    %difference = llvm.sub %a, %b : i32
    llvm.br ^result(%difference : i32)
  ^mul:
    %product = llvm.mul %a, %b : i32
    llvm.br ^result(%product : i32)
  ^div:
    %divZero = llvm.icmp "eq" %b, %zero : i32
    llvm.cond_br %divZero, ^divideByZero, ^quotient
  ^quotient:
    %q = llvm.udiv %a, %b : i32
    llvm.br ^result(%q : i32)
  ^rem:
    %remZero = llvm.icmp "eq" %b, %zero : i32
    llvm.cond_br %remZero, ^divideByZero, ^remainder
  ^remainder:
    %r = llvm.urem %a, %b : i32
    llvm.br ^result(%r : i32)
  ^eq:
    %equal = llvm.icmp "eq" %a, %b : i32
    %eqWord = llvm.zext %equal : i1 to i32
    llvm.br ^result(%eqWord : i32)
  ^lt:
    %less = llvm.icmp "ult" %a, %b : i32
    %ltWord = llvm.zext %less : i1 to i32
    llvm.br ^result(%ltWord : i32)
  ^result(%answer: i32):
    llvm.store %answer, %ap : i32, !llvm.ptr
    llvm.br ^loop(%next, %bi, %rp, %remaining : i32, i32, i32, i64)

  ^headerError:
    llvm.return %one64 : i64
  ^sizeError:
    %sizeStatus = llvm.mlir.constant(2 : i64) : i64
    llvm.return %sizeStatus : i64
  ^opcodeError:
    %opcodeStatus = llvm.mlir.constant(3 : i64) : i64
    llvm.br ^invalidRecord(%opcodeStatus : i64)
  ^operandError:
    %operandStatus = llvm.mlir.constant(4 : i64) : i64
    llvm.br ^invalidRecord(%operandStatus : i64)
  ^targetError:
    %targetStatus = llvm.mlir.constant(5 : i64) : i64
    llvm.br ^invalidRecord(%targetStatus : i64)
  ^invalidRecord(%reason: i64):
    %position = llvm.zext %index : i32 to i64
    llvm.br ^pack(%reason, %position : i64, i64)
  ^endError:
    %endStatus = llvm.mlir.constant(6 : i64) : i64
    llvm.return %endStatus : i64
  ^fuelError:
    %fuelStatus = llvm.mlir.constant(7 : i64) : i64
    llvm.return %fuelStatus : i64
  ^underflow:
    %underflowStatus = llvm.mlir.constant(8 : i64) : i64
    llvm.return %underflowStatus : i64
  ^overflow:
    %overflowStatus = llvm.mlir.constant(9 : i64) : i64
    llvm.return %overflowStatus : i64
  ^divideByZero:
    %divideStatus = llvm.mlir.constant(10 : i64) : i64
    llvm.return %divideStatus : i64
  ^missingReturn:
    %returnStatus = llvm.mlir.constant(11 : i64) : i64
    llvm.return %returnStatus : i64
  ^addressError:
    %addressStatus = llvm.mlir.constant(12 : i64) : i64
    llvm.return %addressStatus : i64
  ^byteError:
    %byteStatus = llvm.mlir.constant(13 : i64) : i64
    llvm.return %byteStatus : i64
  ^ioError(%negative: i64):
    %ioStatus = llvm.mlir.constant(14 : i64) : i64
    %errno = llvm.sub %zero64, %negative : i64
    llvm.br ^pack(%ioStatus, %errno : i64, i64)
  ^pack(%status: i64, %detail: i64):
    %bits = llvm.shl %detail, %shift : i64
    %packed = llvm.or %bits, %status : i64
    llvm.return %packed : i64
  }
}
