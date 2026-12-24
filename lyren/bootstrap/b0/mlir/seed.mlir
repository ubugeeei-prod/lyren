// Translate the C0 image layout in compiler.lyr (runtime and function bodies).
// Input and output are streams. Only this build tool sees instruction records.
llvm.func @read(i32, !llvm.ptr, i64) -> i64
llvm.func @memcmp(!llvm.ptr, !llvm.ptr, i64) -> i32
llvm.func @printf(!llvm.ptr, ...) -> i32
llvm.func @fflush(!llvm.ptr) -> i32
llvm.func @exit(i32)

llvm.mlir.global private constant @prefix("LB0\01\0C")
// Records 1..3 are the shared trap: Const 1048576, Load, Halt.
llvm.mlir.global private constant @trap("\01\00\00\10\00\10\00\00\00\00\00\00\00\00\00")
llvm.mlir.global internal @image(dense<0> : tensor<327685xi8>) : !llvm.array<327685 x i8>
llvm.mlir.global internal @owner(dense<0> : tensor<65536xi32>) : !llvm.array<65536 x i32>

llvm.func internal @check(%ok: i1) {
  llvm.cond_br %ok, ^done, ^bad
^bad:
  %one = llvm.mlir.constant(1 : i32) : i32
  llvm.call @exit(%one) : (i32) -> ()
  llvm.unreachable
^done:
  llvm.return
}

// Read one byte past the maximum to distinguish a full image from a prefix.
llvm.func internal @read_image() -> i32 {
  %base = llvm.mlir.addressof @image : !llvm.ptr
  %zero32 = llvm.mlir.constant(0 : i32) : i32
  %zero = llvm.mlir.constant(0 : i64) : i64
  %limit = llvm.mlir.constant(327685 : i64) : i64
  llvm.br ^more(%zero : i64)
^more(%size: i64):
  %p = llvm.getelementptr %base[%size] : (!llvm.ptr, i64) -> !llvm.ptr, i8
  %left = llvm.sub %limit, %size : i64
  %n = llvm.call @read(%zero32, %p, %left) : (i32, !llvm.ptr, i64) -> i64
  // Unsigned comparison also rejects a negative read result.
  %fits = llvm.icmp "ult" %n, %left : i64
  llvm.call @check(%fits) : (i1) -> ()
  %end = llvm.icmp "eq" %n, %zero : i64
  %total = llvm.add %size, %n : i64
  llvm.cond_br %end, ^header, ^more(%total : i64)
^header:
  %four = llvm.mlir.constant(4 : i64) : i64
  %five = llvm.mlir.constant(5 : i64) : i64
  %fifteen = llvm.mlir.constant(15 : i64) : i64
  %min = llvm.mlir.constant(29 : i64) : i64
  %long = llvm.icmp "uge" %size, %min : i64
  llvm.call @check(%long) : (i1) -> ()
  %bytes = llvm.sub %size, %four : i64
  %tail = llvm.urem %bytes, %five : i64
  %whole = llvm.icmp "eq" %tail, %zero : i64
  llvm.call @check(%whole) : (i1) -> ()
  %prefix = llvm.mlir.addressof @prefix : !llvm.ptr
  %trap = llvm.mlir.addressof @trap : !llvm.ptr
  %body = llvm.getelementptr %base[9] : (!llvm.ptr) -> !llvm.ptr, i8
  %a = llvm.call @memcmp(%base, %prefix, %five) : (!llvm.ptr, !llvm.ptr, i64) -> i32
  %b = llvm.call @memcmp(%body, %trap, %fifteen) : (!llvm.ptr, !llvm.ptr, i64) -> i32
  %diff = llvm.or %a, %b : i32
  %matches = llvm.icmp "eq" %diff, %zero32 : i32
  llvm.call @check(%matches) : (i1) -> ()
  %records = llvm.udiv %bytes, %five : i64
  %count = llvm.trunc %records : i64 to i32
  llvm.return %count : i32
}

llvm.func internal @record(%i: i32) -> !llvm.ptr {
  %image = llvm.mlir.addressof @image : !llvm.ptr
  %first = llvm.getelementptr %image[4] : (!llvm.ptr) -> !llvm.ptr, i8
  %p = llvm.getelementptr %first[%i] : (!llvm.ptr, i32) -> !llvm.ptr, !llvm.array<5 x i8>
  llvm.return %p : !llvm.ptr
}

// Both seed hosts are little endian. Records have no alignment padding.
llvm.func internal @operand(%p: !llvm.ptr) -> i32 {
  %arg = llvm.getelementptr %p[1] : (!llvm.ptr) -> !llvm.ptr, i8
  %x = llvm.load %arg {alignment = 1 : i64} : !llvm.ptr -> i32
  llvm.return %x : i32
}

llvm.func internal @function(%i: i32) -> i32 {
  %base = llvm.mlir.addressof @owner : !llvm.ptr
  %p = llvm.getelementptr %base[%i] : (!llvm.ptr, i32) -> !llvm.ptr, i32
  %f = llvm.load %p : !llvm.ptr -> i32
  llvm.return %f : i32
}

// C0 emits exactly one final Halt or Return per function, including unused
// helpers. Index those boundaries before resolving any forward references.
llvm.func internal @index(%count: i32) {
  %base = llvm.mlir.addressof @owner : !llvm.ptr
  %first = llvm.mlir.constant(4 : i32) : i32
  %one = llvm.mlir.constant(1 : i32) : i32
  %halt = llvm.mlir.constant(0 : i8) : i8
  %ret = llvm.mlir.constant(15 : i8) : i8
  llvm.br ^scan(%first, %first : i32, i32)
^scan(%i: i32, %f: i32):
  %slot = llvm.getelementptr %base[%i] : (!llvm.ptr, i32) -> !llvm.ptr, i32
  llvm.store %f, %slot : i32, !llvm.ptr
  %p = llvm.call @record(%i) : (i32) -> !llvm.ptr
  %tag = llvm.load %p : !llvm.ptr -> i8
  %stop = llvm.icmp "eq" %tag, %halt : i8
  %returns = llvm.icmp "eq" %tag, %ret : i8
  %end = llvm.or %stop, %returns : i1
  %next = llvm.add %i, %one : i32
  %owner = llvm.select %end, %next, %f : i1, i32
  %done = llvm.icmp "eq" %next, %count : i32
  llvm.cond_br %done, ^finish, ^scan(%next, %owner : i32, i32)
^finish:
  llvm.call @check(%end) : (i1) -> ()
  llvm.return
}

llvm.func internal @check_call(%target: i32, %count: i32) {
  %first = llvm.mlir.constant(4 : i32) : i32
  %body = llvm.icmp "uge" %target, %first : i32
  %inside = llvm.icmp "ult" %target, %count : i32
  %valid = llvm.and %body, %inside : i1
  llvm.call @check(%valid) : (i1) -> ()
  %owner = llvm.call @function(%target) : (i32) -> i32
  %start = llvm.icmp "eq" %owner, %target : i32
  llvm.call @check(%start) : (i1) -> ()
  llvm.return
}

llvm.func internal @validate(%count: i32) {
  %zero = llvm.mlir.constant(0 : i32) : i32
  %one = llvm.mlir.constant(1 : i32) : i32
  %first = llvm.mlir.constant(4 : i32) : i32
  %max = llvm.mlir.constant(19 : i8) : i8
  llvm.br ^scan(%first : i32)
^scan(%i: i32):
  %p = llvm.call @record(%i) : (i32) -> !llvm.ptr
  %tag = llvm.load %p : !llvm.ptr -> i8
  %arg = llvm.call @operand(%p) : (!llvm.ptr) -> i32
  llvm.switch %tag : i8, ^plain [
    1: ^advance, 12: ^branch, 13: ^branch, 14: ^call
  ]
^plain:
  %known = llvm.icmp "ule" %tag, %max : i8
  %unused = llvm.icmp "eq" %arg, %zero : i32
  %valid = llvm.and %known, %unused : i1
  llvm.call @check(%valid) : (i1) -> ()
  llvm.br ^advance
^call:
  llvm.call @check_call(%arg, %count) : (i32, i32) -> ()
  llvm.br ^advance
^branch:
  %inside = llvm.icmp "ult" %arg, %count : i32
  llvm.call @check(%inside) : (i1) -> ()
  %src = llvm.call @function(%i) : (i32) -> i32
  %dst = llvm.call @function(%arg) : (i32) -> i32
  %local = llvm.icmp "eq" %src, %dst : i32
  %trap = llvm.icmp "eq" %arg, %one : i32
  %allowed = llvm.or %local, %trap : i1
  llvm.call @check(%allowed) : (i1) -> ()
  llvm.br ^advance
^advance:
  %next = llvm.add %i, %one : i32
  %done = llvm.icmp "eq" %next, %count : i32
  llvm.cond_br %done, ^finish, ^scan(%next : i32)
^finish:
  llvm.return
}

// The entry jump becomes a native call. A normal entry must halt. Returning
// from the top level is an error. Each function gets a local trap block so
// branches to the shared C0 trap need no indirect control flow.
llvm.mlir.global private constant @main_fmt("\0Allvm.func @main() -> i32 {\0A  llvm.call @f%u() : () -> ()\0A  %%error = llvm.mlir.constant(1 : i32) : i32\0A  llvm.return %%error : i32\0A}\0A\00")
llvm.mlir.global private constant @begin("\0Allvm.func internal @f%u() {\0A  llvm.br ^b%u\0A^b1:\0A  %%error = llvm.mlir.constant(1 : i32) : i32\0A  llvm.call @exit(%%error) : (i32) -> ()\0A  llvm.unreachable\0A\00")
llvm.mlir.global private constant @label("^b%u:\0A\00")
llvm.mlir.global private constant @stop("  %%ok = llvm.mlir.constant(0 : i32) : i32\0A  llvm.call @exit(%%ok) : (i32) -> ()\0A  llvm.unreachable\0A}\0A\00")
llvm.mlir.global private constant @ret("  llvm.return\0A}\0A\00")
llvm.mlir.global private constant @literal("  %%v%u = llvm.mlir.constant(%u : i32) : i32\0A  llvm.call @push(%%v%u) : (i32) -> ()\0A\00")
llvm.mlir.global private constant @call("  llvm.call @f%u() : () -> ()\0A\00")
llvm.mlir.global private constant @jump("  llvm.br ^b%u\0A\00")
llvm.mlir.global private constant @zero("  %%z%u = llvm.call @is_zero() : () -> i1\0A  llvm.cond_br %%z%u, ^b%u, ^b%u\0A\00")

llvm.mlir.global private constant @drop("drop\00")
llvm.mlir.global private constant @dup("dup\00")
llvm.mlir.global private constant @swap("swap\00")
llvm.mlir.global private constant @add("add\00")
llvm.mlir.global private constant @sub("sub\00")
llvm.mlir.global private constant @mul("mul\00")
llvm.mlir.global private constant @div("div\00")
llvm.mlir.global private constant @rem("rem\00")
llvm.mlir.global private constant @eq("eq\00")
llvm.mlir.global private constant @lt("lt\00")
llvm.mlir.global private constant @load("load_byte\00")
llvm.mlir.global private constant @store("store_byte\00")
llvm.mlir.global private constant @input("input\00")
llvm.mlir.global private constant @output("output\00")
llvm.mlir.global private constant @helper("  llvm.call @%s() : () -> ()\0A\00")

llvm.func internal @printed(%n: i32) {
  %zero = llvm.mlir.constant(0 : i32) : i32
  %ok = llvm.icmp "sge" %n, %zero : i32
  llvm.call @check(%ok) : (i1) -> ()
  llvm.return
}

llvm.func internal @line(%fmt: !llvm.ptr, %x: i32) {
  %n = llvm.call @printf(%fmt, %x, %x) : (!llvm.ptr, i32, i32) -> i32
  llvm.call @printed(%n) : (i32) -> ()
  llvm.return
}

llvm.func internal @emit(%i: i32, %next: i32) {
  %owner = llvm.call @function(%i) : (i32) -> i32
  %start = llvm.icmp "eq" %owner, %i : i32
  llvm.cond_br %start, ^begin, ^block
^begin:
  %head = llvm.mlir.addressof @begin : !llvm.ptr
  llvm.call @line(%head, %i) : (!llvm.ptr, i32) -> ()
  llvm.br ^block
^block:
  %label = llvm.mlir.addressof @label : !llvm.ptr
  llvm.call @line(%label, %i) : (!llvm.ptr, i32) -> ()
  %p = llvm.call @record(%i) : (i32) -> !llvm.ptr
  %tag = llvm.load %p : !llvm.ptr -> i8
  %arg = llvm.call @operand(%p) : (!llvm.ptr) -> i32
  %jump = llvm.mlir.addressof @jump : !llvm.ptr
  %drop = llvm.mlir.addressof @drop : !llvm.ptr
  %dup = llvm.mlir.addressof @dup : !llvm.ptr
  %swap = llvm.mlir.addressof @swap : !llvm.ptr
  %add = llvm.mlir.addressof @add : !llvm.ptr
  %sub = llvm.mlir.addressof @sub : !llvm.ptr
  %mul = llvm.mlir.addressof @mul : !llvm.ptr
  %div = llvm.mlir.addressof @div : !llvm.ptr
  %rem = llvm.mlir.addressof @rem : !llvm.ptr
  %eq = llvm.mlir.addressof @eq : !llvm.ptr
  %lt = llvm.mlir.addressof @lt : !llvm.ptr
  %load = llvm.mlir.addressof @load : !llvm.ptr
  %store = llvm.mlir.addressof @store : !llvm.ptr
  %input = llvm.mlir.addressof @input : !llvm.ptr
  %output = llvm.mlir.addressof @output : !llvm.ptr
  llvm.switch %tag : i8, ^invalid [
    0: ^halt, 1: ^const,
    2: ^helper(%drop : !llvm.ptr), 3: ^helper(%dup : !llvm.ptr),
    4: ^helper(%swap : !llvm.ptr), 5: ^helper(%add : !llvm.ptr),
    6: ^helper(%sub : !llvm.ptr), 7: ^helper(%mul : !llvm.ptr),
    8: ^helper(%div : !llvm.ptr), 9: ^helper(%rem : !llvm.ptr),
    10: ^helper(%eq : !llvm.ptr), 11: ^helper(%lt : !llvm.ptr),
    12: ^jump, 13: ^zero,
    14: ^call, 15: ^return,
    16: ^helper(%load : !llvm.ptr), 17: ^helper(%store : !llvm.ptr),
    18: ^helper(%input : !llvm.ptr), 19: ^helper(%output : !llvm.ptr)
  ]
^invalid:
  llvm.unreachable
^halt:
  %stop = llvm.mlir.addressof @stop : !llvm.ptr
  llvm.call @line(%stop, %i) : (!llvm.ptr, i32) -> ()
  llvm.return
^return:
  %ret = llvm.mlir.addressof @ret : !llvm.ptr
  llvm.call @line(%ret, %i) : (!llvm.ptr, i32) -> ()
  llvm.return
^jump:
  llvm.call @line(%jump, %arg) : (!llvm.ptr, i32) -> ()
  llvm.return
^zero:
  %zero = llvm.mlir.addressof @zero : !llvm.ptr
  %branch = llvm.call @printf(%zero, %i, %i, %arg, %next) : (!llvm.ptr, i32, i32, i32, i32) -> i32
  llvm.call @printed(%branch) : (i32) -> ()
  llvm.return
^const:
  %literal = llvm.mlir.addressof @literal : !llvm.ptr
  %push = llvm.call @printf(%literal, %i, %arg, %i) : (!llvm.ptr, i32, i32, i32) -> i32
  llvm.call @printed(%push) : (i32) -> ()
  llvm.br ^continue
^call:
  %call = llvm.mlir.addressof @call : !llvm.ptr
  llvm.call @line(%call, %arg) : (!llvm.ptr, i32) -> ()
  llvm.br ^continue
^helper(%name: !llvm.ptr):
  %fmt = llvm.mlir.addressof @helper : !llvm.ptr
  %text = llvm.call @printf(%fmt, %name) : (!llvm.ptr, !llvm.ptr) -> i32
  llvm.call @printed(%text) : (i32) -> ()
  llvm.br ^continue
^continue:
  llvm.call @line(%jump, %next) : (!llvm.ptr, i32) -> ()
  llvm.return
}

llvm.func @main() -> i32 {
  %zero = llvm.mlir.constant(0 : i32) : i32
  %one = llvm.mlir.constant(1 : i32) : i32
  %first = llvm.mlir.constant(4 : i32) : i32
  %count = llvm.call @read_image() : () -> i32
  llvm.call @index(%count) : (i32) -> ()
  %p = llvm.call @record(%zero) : (i32) -> !llvm.ptr
  %entry = llvm.call @operand(%p) : (!llvm.ptr) -> i32
  llvm.call @check_call(%entry, %count) : (i32, i32) -> ()
  llvm.call @validate(%count) : (i32) -> ()
  %fmt = llvm.mlir.addressof @main_fmt : !llvm.ptr
  llvm.call @line(%fmt, %entry) : (!llvm.ptr, i32) -> ()
  llvm.br ^emit(%first : i32)
^emit(%i: i32):
  %next = llvm.add %i, %one : i32
  llvm.call @emit(%i, %next) : (i32, i32) -> ()
  %done = llvm.icmp "eq" %next, %count : i32
  llvm.cond_br %done, ^finish, ^emit(%next : i32)
^finish:
  %null = llvm.mlir.null : !llvm.ptr
  %status = llvm.call @fflush(%null) : (!llvm.ptr) -> i32
  llvm.call @printed(%status) : (i32) -> ()
  llvm.return %zero : i32
}
