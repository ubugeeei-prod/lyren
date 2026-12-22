// Shared by the two first-boot programs. The generated functions use the
// native call stack and share a checked stack of flattened C0 values.
// Generated code calls one operation per B0 record. Every operation is
// always inlined, because at -Oz the calls cost the seed most of its time.
llvm.func @exit(i32)
llvm.func @read(i32, !llvm.ptr, i64) -> i64
llvm.func @write(i32, !llvm.ptr, i64) -> i64

llvm.mlir.global internal @words(dense<0> : tensor<4096xi32>) : !llvm.array<4096 x i32>
llvm.mlir.global internal @depth(0 : i32) : i32
llvm.mlir.global internal @memory(dense<0> : tensor<1048576xi8>) : !llvm.array<1048576 x i8>

llvm.func internal @require(%ok: i1) attributes {passthrough = ["alwaysinline"]} {
  llvm.cond_br %ok, ^done, ^fail
^fail:
  %one = llvm.mlir.constant(1 : i32) : i32
  llvm.call @exit(%one) : (i32) -> ()
  llvm.unreachable
^done:
  llvm.return
}

llvm.func internal @push(%value: i32) attributes {passthrough = ["alwaysinline"]} {
  %limit = llvm.mlir.constant(4096 : i32) : i32
  %one = llvm.mlir.constant(1 : i32) : i32
  %depth = llvm.mlir.addressof @depth : !llvm.ptr
  %n = llvm.load %depth : !llvm.ptr -> i32
  %space = llvm.icmp "ult" %n, %limit : i32
  llvm.call @require(%space) : (i1) -> ()
  %words = llvm.mlir.addressof @words : !llvm.ptr
  %slot = llvm.getelementptr %words[%n] : (!llvm.ptr, i32) -> !llvm.ptr, i32
  llvm.store %value, %slot : i32, !llvm.ptr
  %next = llvm.add %n, %one : i32
  llvm.store %next, %depth : i32, !llvm.ptr
  llvm.return
}

llvm.func internal @pop() -> i32 attributes {passthrough = ["alwaysinline"]} {
  %one = llvm.mlir.constant(1 : i32) : i32
  %depth = llvm.mlir.addressof @depth : !llvm.ptr
  %n = llvm.load %depth : !llvm.ptr -> i32
  %present = llvm.icmp "uge" %n, %one : i32
  llvm.call @require(%present) : (i1) -> ()
  %next = llvm.sub %n, %one : i32
  llvm.store %next, %depth : i32, !llvm.ptr
  %words = llvm.mlir.addressof @words : !llvm.ptr
  %slot = llvm.getelementptr %words[%next] : (!llvm.ptr, i32) -> !llvm.ptr, i32
  %value = llvm.load %slot : !llvm.ptr -> i32
  llvm.return %value : i32
}

llvm.func internal @drop() attributes {passthrough = ["alwaysinline"]} {
  %discard = llvm.call @pop() : () -> i32
  llvm.return
}

llvm.func internal @dup() attributes {passthrough = ["alwaysinline"]} {
  %x = llvm.call @pop() : () -> i32
  llvm.call @push(%x) : (i32) -> ()
  llvm.call @push(%x) : (i32) -> ()
  llvm.return
}

llvm.func internal @swap() attributes {passthrough = ["alwaysinline"]} {
  %b = llvm.call @pop() : () -> i32
  %a = llvm.call @pop() : () -> i32
  llvm.call @push(%b) : (i32) -> ()
  llvm.call @push(%a) : (i32) -> ()
  llvm.return
}

llvm.func internal @nonzero() -> i32 attributes {passthrough = ["alwaysinline"]} {
  %b = llvm.call @pop() : () -> i32
  %zero = llvm.mlir.constant(0 : i32) : i32
  %valid = llvm.icmp "ne" %b, %zero : i32
  llvm.call @require(%valid) : (i1) -> ()
  llvm.return %b : i32
}

llvm.func internal @add() attributes {passthrough = ["alwaysinline"]} {
  %b = llvm.call @pop() : () -> i32
  %a = llvm.call @pop() : () -> i32
  %x = llvm.add %a, %b : i32
  llvm.call @push(%x) : (i32) -> ()
  llvm.return
}

llvm.func internal @sub() attributes {passthrough = ["alwaysinline"]} {
  %b = llvm.call @pop() : () -> i32
  %a = llvm.call @pop() : () -> i32
  %x = llvm.sub %a, %b : i32
  llvm.call @push(%x) : (i32) -> ()
  llvm.return
}

llvm.func internal @mul() attributes {passthrough = ["alwaysinline"]} {
  %b = llvm.call @pop() : () -> i32
  %a = llvm.call @pop() : () -> i32
  %x = llvm.mul %a, %b : i32
  llvm.call @push(%x) : (i32) -> ()
  llvm.return
}

llvm.func internal @div() attributes {passthrough = ["alwaysinline"]} {
  %b = llvm.call @nonzero() : () -> i32
  %a = llvm.call @pop() : () -> i32
  %x = llvm.udiv %a, %b : i32
  llvm.call @push(%x) : (i32) -> ()
  llvm.return
}

llvm.func internal @rem() attributes {passthrough = ["alwaysinline"]} {
  %b = llvm.call @nonzero() : () -> i32
  %a = llvm.call @pop() : () -> i32
  %x = llvm.urem %a, %b : i32
  llvm.call @push(%x) : (i32) -> ()
  llvm.return
}

llvm.func internal @eq() attributes {passthrough = ["alwaysinline"]} {
  %b = llvm.call @pop() : () -> i32
  %a = llvm.call @pop() : () -> i32
  %same = llvm.icmp "eq" %a, %b : i32
  %x = llvm.zext %same : i1 to i32
  llvm.call @push(%x) : (i32) -> ()
  llvm.return
}

llvm.func internal @lt() attributes {passthrough = ["alwaysinline"]} {
  %b = llvm.call @pop() : () -> i32
  %a = llvm.call @pop() : () -> i32
  %less = llvm.icmp "ult" %a, %b : i32
  %x = llvm.zext %less : i1 to i32
  llvm.call @push(%x) : (i32) -> ()
  llvm.return
}

llvm.func internal @is_zero() -> i1 attributes {passthrough = ["alwaysinline"]} {
  %x = llvm.call @pop() : () -> i32
  %zero = llvm.mlir.constant(0 : i32) : i32
  %test = llvm.icmp "eq" %x, %zero : i32
  llvm.return %test : i1
}

llvm.func internal @address() -> !llvm.ptr attributes {passthrough = ["alwaysinline"]} {
  %i = llvm.call @pop() : () -> i32
  %limit = llvm.mlir.constant(1048576 : i32) : i32
  %valid = llvm.icmp "ult" %i, %limit : i32
  llvm.call @require(%valid) : (i1) -> ()
  %base = llvm.mlir.addressof @memory : !llvm.ptr
  %p = llvm.getelementptr %base[%i] : (!llvm.ptr, i32) -> !llvm.ptr, i8
  llvm.return %p : !llvm.ptr
}

llvm.func internal @byte() -> i8 attributes {passthrough = ["alwaysinline"]} {
  %x = llvm.call @pop() : () -> i32
  %max = llvm.mlir.constant(255 : i32) : i32
  %valid = llvm.icmp "ule" %x, %max : i32
  llvm.call @require(%valid) : (i1) -> ()
  %b = llvm.trunc %x : i32 to i8
  llvm.return %b : i8
}

llvm.func internal @load_byte() attributes {passthrough = ["alwaysinline"]} {
  %p = llvm.call @address() : () -> !llvm.ptr
  %b = llvm.load %p : !llvm.ptr -> i8
  %x = llvm.zext %b : i8 to i32
  llvm.call @push(%x) : (i32) -> ()
  llvm.return
}

llvm.func internal @store_byte() attributes {passthrough = ["alwaysinline"]} {
  %b = llvm.call @byte() : () -> i8
  %p = llvm.call @address() : () -> !llvm.ptr
  llvm.store %b, %p : i8, !llvm.ptr
  llvm.return
}

llvm.func internal @input() attributes {passthrough = ["alwaysinline"]} {
  %stdin = llvm.mlir.constant(0 : i32) : i32
  %one = llvm.mlir.constant(1 : i64) : i64
  %p = llvm.alloca %one x i8 : (i64) -> !llvm.ptr
  %n = llvm.call @read(%stdin, %p, %one) : (i32, !llvm.ptr, i64) -> i64
  %got = llvm.icmp "eq" %n, %one : i64
  llvm.cond_br %got, ^data, ^end
^data:
  %b = llvm.load %p : !llvm.ptr -> i8
  %x = llvm.zext %b : i8 to i32
  llvm.call @push(%x) : (i32) -> ()
  llvm.return
^end:
  %zero = llvm.mlir.constant(0 : i64) : i64
  %ok = llvm.icmp "eq" %n, %zero : i64
  llvm.call @require(%ok) : (i1) -> ()
  %eof = llvm.mlir.constant(-1 : i32) : i32
  llvm.call @push(%eof) : (i32) -> ()
  llvm.return
}

llvm.func internal @output() attributes {passthrough = ["alwaysinline"]} {
  %stdout = llvm.mlir.constant(1 : i32) : i32
  %one = llvm.mlir.constant(1 : i64) : i64
  %p = llvm.alloca %one x i8 : (i64) -> !llvm.ptr
  %b = llvm.call @byte() : () -> i8
  llvm.store %b, %p : i8, !llvm.ptr
  %n = llvm.call @write(%stdout, %p, %one) : (i32, !llvm.ptr, i64) -> i64
  %ok = llvm.icmp "eq" %n, %one : i64
  llvm.call @require(%ok) : (i1) -> ()
  llvm.return
}
