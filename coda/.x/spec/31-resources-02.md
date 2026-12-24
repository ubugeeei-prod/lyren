# Coda cookbook: memory, state tokens, effects, and concurrency · 2

[← 31-resources](31-resources.md) · [Contents](README.md) · [32-programs →](32-programs.md)

[Extension proposal](contracts.md#extension-proposal) · “Wire v1” here denotes the proposed format · Part 2 of 2

## 11. State, effects, and traps for the core memory examples

The `Traps that can fire` column is the union of the `Traps` column of every
instruction and terminator in the function. It is a syntactic union of the
declared trap sets, not a claim that every listed trap is reachable on every
path. The `State effects` and `Control effects` columns are the declared
effect sets of the function.
The examples in sections 12 through 16 state their own effects and trap
outcomes in their accompanying analysis.

| Example | State in | State out | State effects | Control effects | Traps that can fire |
| --- | --- | --- | --- | --- | --- |
| `@round_trip` | `%s0` | `%s4` | `alloc`, `write`, `read`, `free` | `trap` | T2, T4, T5, T6, T7, T8, T9, T10, T11, T12, T13, T16, T18 |
| `@copy_fill` | `%s0` | `%s7` | `alloc`, `write`, `read`, `free` | `trap` | T2, T4, T5, T6, T7, T8, T9, T10, T11, T12, T13, T16, T18, T21 |
| `@branch_state` | `%s0` | `%s1` or `%s2` | `read` | `trap` | T4, T5, T6, T7, T8, T9, T12, T13, T16 |
| `@join_state` | `%s0` | `%sj` | `read` | `trap` | T4, T5, T6, T7, T8, T9, T12, T13, T16 |
| `@bad_join_state` | `%s0` | `%s2` | `read`, `free` | `trap` | T4, T5, T6, T7, T8, T9, T10, T11, T12, T13, T16 |
| `@split_cert` | `%s0` | `%s6` | `alloc`, `write`, `read`, `sync`, `free` | `trap` | T2, T4, T5, T6, T8, T9, T10, T11, T13, T15, T16, T18 |
| `@bad_cert` | `%s0` | `%sm` | `alloc`, `sync` | `trap` | T2, T4, T6, T15, T18 |
| `@sync_split` | `%s0` | `%sm` | `read`, `write`, `sync` | `trap` | T4, T5, T6, T7, T8, T9, T12, T13, T15, T16 |
| `@atomics` | `%s0` | `%s4` | `atomic`, `read`, `write`, `sync` | `trap` | T4, T5, T6, T8, T9, T14 |
| `@device_access` | `%s0` | `%s2` | `read`, `write`, `volatile`, `mmio` | `trap` | T4, T5, T6, T7, T8, T9, T12, T13, T16 |
| `@trap_state` | `%s0` | `%s_ok` (ok path) or none (trap path) | `read` | `trap` | T8 |
| `@effect_superset` | `%s0` | `%s1` | `read`, `write` | `trap` | T4, T5, T6, T8, T9, T12, T13, T16 |

The `State effects` and `Control effects` columns are the declared effect
sets. The declared set may be a superset of the effects that the body's
instructions contribute, but it may not be a subset. The verifier's memory
analysis rejects a module when it proves a trap on a reachable path. A trap
that depends on run-time values is left to the interpreter. The state token
is consumed by every instruction in the table that has a state effect and by
the terminators `return`, `trap`, `unreachable`, and `diverge`. A branch
passes the state to every successor edge; a join receives it through a block
parameter. A `cert` is consumed only by `state_split` and may not be stored,
placed in an aggregate, returned, or passed to a call. T19 and T20 are
run-contract traps; they are not function effect tokens and are not listed in
the `Traps` column of an instruction.

## 12. Threads, channels, and thread-local storage

The following module uses `coda.v1.threads`, `coda.v1.channels`, and
`coda.v1.tls`. The target descriptor declares address space 6, and the memory
profile is `release_acquire` with a process thread scope. The module declares
a mutex protocol for the state split that creates the child state. The
`thread_spawn` instruction consumes the child state and the parent state and
returns a linear `thread<R, i32>` handle; `thread_join` consumes the handle
and merges the child state back into the parent state.

```text
module @threads_channels_tls {
  features { "coda.v1.core", "coda.v1.memory", "coda.v1.sync", "coda.v1.threads", "coda.v1.channels", "coda.v1.tls" }
  target { triple "x86_64-unknown-linux-gnu" endian little pointer_width 64 features { "sse2" } address_spaces { address_space 0 generic 64 little, address_space 1 stack 64 little, address_space 2 heap 64 little, address_space 3 global 64 little, address_space 4 function 64 little, address_space 5 constant 64 little, address_space 6 thread_local 64 little, address_space 7 device 64 little } calling_conventions { coda, c, sysv64 } stack_alignment 16 max_alignment 64 object_format elf64 reloc_model static code_model small freestanding false dynamic_linking none dynamic_loader none symbol_versioning elf unwind_model itanium gc_model tracing debug_model dwarf feature_dispatch function }
  memory_profile @mt { model release_acquire allow_atomics false allow_mmio false allow_volatile false thread_scope process }
  sync @mutex { kind mutex ordering acq_rel scope process }
  fn @worker(%s: state) -> (i32, state) cc coda effects { read } inline normal {
    ^entry(%s: state):
      %z = const i32 0
      return %z, %s
  }
  fn @spawn_worker(%s0: state) -> (i32, state) cc c effects { alloc, sync, blocking, read, trap } inline normal {
    ^entry(%s0: state):
      %sp, %sc = state_split_sync %s0, @mutex
      %h, %sp1 = thread_spawn @worker(%sc), state %sp
      %r, %sp2 = thread_join %h, state %sp1
      return %r, %sp2
  }
  fn @channel_roundtrip(%s0: state, %v: i32) -> (i32, state) cc c effects { alloc, sync, blocking, trap } inline normal {
    ^entry(%s0: state, %v: i32):
      %c, %s1 = channel_new 1, state %s0
      %s2 = channel_send %c, %v, state %s1
      %cr, %s3 = channel_recv %c, state %s2
      %got = enum_payload channel_result<i32> %cr, @value
      %s4 = channel_close %c, state %s3
      return %got, %s4
  }
  fn @send_closed(%s0: state, %v: i32) -> (state) cc c effects { alloc, sync, blocking, trap } inline normal {
    ^entry(%s0: state, %v: i32):
      %c, %s1 = channel_new 1, state %s0
      %s2 = channel_close %c, state %s1
      %s3 = channel_send %c, %v, state %s2
      return %s3
  }
  fn @bump_tls(%s0: state, %v: i32) -> (i32, state) cc c effects { read, write, trap } inline normal {
    ^entry(%s0: state, %v: i32):
      %p, %s1 = tls_get @counter, state %s0
      %s2 = store i32, %v, %p, align 4, state %s1
      %x, %s3 = load i32, %p, align 4, state %s2
      return %x, %s3
  }
  export @spawn_worker
  export @channel_roundtrip
  export @send_closed
  export @bump_tls
  thread_local @counter : i32 = const i32 0
}
```

The verifier accepts the module. `@worker` has the child entry signature
`(state) -> (i32, state)` and declares `read`; `@spawn_worker` splits the
parent state with `state_split_sync`, spawns the child with the child state,
and joins the handle. `thread_spawn` contributes `sync` and `alloc`,
`thread_join` contributes `sync`, `blocking`, the child's `read`, and the
child's control effects, and the instructions trap T15, T18, and T24. The
function declares `alloc`, `sync`, `blocking`, `read`, and `trap`.
`@channel_roundtrip` creates a capacity-1 channel, sends one value, receives
it as `channel_result<i32>`, extracts the `@value` payload with `enum_payload`,
and closes the channel. The blocking send and receive contribute `blocking`,
and `channel_new` contributes `alloc`; the function declares `alloc`, `sync`,
`blocking`, and `trap`. `@send_closed` closes the channel before sending; the
module verifies, and the send traps T25 at run time. `@bump_tls` obtains the
current thread's `ptr<6>` with `tls_get`, stores and loads the thread-local
cell, and declares `read`, `write`, and `trap`. A linear value cannot be a
channel element (V637); a thread entry whose signature is not the child
state, its arguments, and a state result is V636; a cross-thread use of a
thread-private origin is V636; and a module that uses a thread or channel
instruction without the corresponding feature is V116.

## 13. Async, futures, and cancellation

The following module uses `coda.v1.async`. The future body suspends once and
returns its argument; `future_new` captures the non-linear argument and does
not run the body, `future_waker` creates a non-linear waker, `future_poll`
polls the body and returns the future and state, and `future_cancel` consumes
the future and runs its cleanup. The memory profile is `single_thread`, which
permits cooperative async tasks because they do not require interthread
visibility.

```text
module @async_future {
  features { "coda.v1.core", "coda.v1.memory", "coda.v1.async" }
  target { triple "x86_64-unknown-linux-gnu" endian little pointer_width 64 features { "sse2" } address_spaces { address_space 0 generic 64 little, address_space 1 stack 64 little, address_space 2 heap 64 little, address_space 3 global 64 little, address_space 4 function 64 little, address_space 5 constant 64 little, address_space 6 thread_local 64 little, address_space 7 device 64 little } calling_conventions { coda, c, sysv64 } stack_alignment 16 max_alignment 64 object_format elf64 reloc_model static code_model small freestanding false dynamic_linking none dynamic_loader none symbol_versioning elf unwind_model itanium gc_model tracing debug_model dwarf feature_dispatch function }
  memory_profile @single_thread { model single_thread allow_atomics false allow_mmio false allow_volatile false thread_scope thread }
  fn @future_body(%s: state, %x: i32) -> (i32, state) cc coda effects { async } inline normal {
    ^entry(%s: state, %x: i32):
      %s1 = suspend, state %s
      return %x, %s1
  }
  fn @run_future(%s0: state, %x: i32) -> (i32, state) cc c effects { alloc, async, trap } inline normal {
    ^entry(%s0: state, %x: i32):
      %f, %s1 = future_new @future_body(%x), state %s0
      %w, %s2 = future_waker %f, state %s1
      %p, %f2, %s3 = future_poll %f, %w, state %s2
      %ok, %s4 = future_cancel %f2, state %s3
      %r = zext i1 i32 %ok
      return %r, %s4
  }
  fn @take_pending(%s0: state, %x: i32) -> (i32, state) cc c effects { alloc, async, trap } inline normal {
    ^entry(%s0: state, %x: i32):
      %f, %s1 = future_new @future_body(%x), state %s0
      %v, %s2 = future_take %f, state %s1
      return %v, %s2
  }
  export @run_future
  export @take_pending
}
```

The verifier accepts the module. `@future_body` has the body signature
`(state, i32) -> (i32, state)` and the `async` row; `suspend` consumes and
produces the state and contributes `async`. `future_new` contributes `alloc`,
`async`, and `trap`; `future_waker` contributes `async`; `future_poll`
contributes `async` plus the body row; `future_cancel` contributes `async`
plus the cleanup row and `trap`. `@run_future` declares `alloc`, `async`, and
`trap`. `@take_pending` calls `future_take` on a future whose body has not run;
the module verifies, and the take traps T26 at run time. A linear value live
across `suspend` other than the state is V638; a future body that captures a
linear value is V638; and a resource contract whose `max_suspensions` is
exceeded traps T34 at run time. A module that uses a future or task type
without `coda.v1.async` is V116.

## 14. Effect handlers, continuations, and recoverable failure

The first module uses `coda.v1.handlers` and `coda.v1.effect_rows`. It declares
the `@clock.now` operation with token image `external`, performs the operation
under a function row that contains the operation item, installs and removes a
`handler<{ @clock.now }>`, and uses one-shot continuations with `resume` and
`abort`.

```text
module @effect_handlers {
  features { "coda.v1.core", "coda.v1.memory", "coda.v1.handlers", "coda.v1.effect_rows" }
  target { triple "x86_64-unknown-linux-gnu" endian little pointer_width 64 features { "sse2" } address_spaces { address_space 0 generic 64 little, address_space 1 stack 64 little, address_space 2 heap 64 little, address_space 3 global 64 little, address_space 4 function 64 little, address_space 5 constant 64 little, address_space 6 thread_local 64 little, address_space 7 device 64 little } calling_conventions { coda, c, sysv64 } stack_alignment 16 max_alignment 64 object_format elf64 reloc_model static code_model small freestanding false dynamic_linking none dynamic_loader none symbol_versioning elf unwind_model itanium gc_model tracing debug_model dwarf feature_dispatch function }
  memory_profile @single_thread { model single_thread allow_atomics false allow_mmio false allow_volatile false thread_scope thread }
  fn @stamp(%s: state) -> (i64, state) cc coda effects { external, handler, @clock.now, trap } inline normal {
    ^entry(%s: state):
      %t, %s1 = perform @clock.now(), state %s
      return %t, %s1
  }
  fn @install_clock(%s: state, %h: handler<{ @clock.now }>) -> (handler_scope, state) cc coda effects { handler, @clock.now } inline normal {
    ^entry(%s: state, %h: handler<{ @clock.now }>):
      %scope, %s1 = handler_install %h, state %s
      return %scope, %s1
  }
  fn @remove_scope(%s: state, %scope: handler_scope) -> (state) cc coda effects { handler } inline normal {
    ^entry(%s: state, %scope: handler_scope):
      %s1 = handler_remove %scope, state %s
      return %s1
  }
  fn @install_and_remove(%s: state, %h: handler<{ @clock.now }>) -> (state) cc coda effects { handler, @clock.now } inline normal {
    ^entry(%s: state, %h: handler<{ @clock.now }>):
      %scope, %s1 = handler_install %h, state %s
      %s2 = handler_remove %scope, state %s1
      return %s2
  }
  fn @resume_cont(%s: state, %c: cont<i64, i64>, %v: i64) -> (i64, state) cc coda effects { handler, trap } inline normal {
    ^entry(%s: state, %c: cont<i64, i64>, %v: i64):
      %r, %s1 = resume %c, %v, state %s
      return %r, %s1
  }
  fn @abort_cont(%s: state, %c: cont<i64, i64>, %v: i64) -> (i64, state) cc coda effects { handler, trap } inline normal {
    ^entry(%s: state, %c: cont<i64, i64>, %v: i64):
      %r, %s1 = abort %c, %v, state %s
      return %r, %s1
  }
  fn @run_stamp(%s: state) -> (i64, state) cc c effects { external, handler, @clock.now, trap } inline normal {
    ^entry(%s: state):
      %t, %s1 = call @stamp(%s)
      return %t, %s1
  }
  export @run_stamp
  effect @clock.now {
    kind state
    token external
    params { }
    result i64
  }
}
```

The verifier accepts the module. `@stamp` performs `@clock.now`; the
`perform` instruction contributes the operation item `@clock.now`, the
`handler` token, and `trap`, and the operation item has token image
`external`. `@install_clock` and `@install_and_remove` install a handler whose
closed row `{ @clock.now }` is an explicit item of the ambient row;
`handler_install` consumes the linear handler and returns a linear
`handler_scope`, and `handler_remove` consumes the scope and runs cleanup.
`@resume_cont` and `@abort_cont` consume the linear one-shot continuation
exactly once. A handler clause that returns without consuming its continuation
is V634; a second use of a continuation is V634; a handler row that is not a
subset of the explicit ambient row is V633; and a `perform` with no installed
handler traps T28 at run time.

The second module uses `coda.v1.fail` and `coda.v1.effect_rows`. It shows the
`fail<T>` terminator, the `try` handler that discharges `fail<i32>`, and the
fallible `alloc_try` instruction. The `with attempt` source construct lowers to
this `try` form over an outlined function; a source failure is never lowered
to a trap.

```text
module @recoverable_failure {
  features { "coda.v1.core", "coda.v1.memory", "coda.v1.fail", "coda.v1.effect_rows" }
  target { triple "x86_64-unknown-linux-gnu" endian little pointer_width 64 features { "sse2" } address_spaces { address_space 0 generic 64 little, address_space 1 stack 64 little, address_space 2 heap 64 little, address_space 3 global 64 little, address_space 4 function 64 little, address_space 5 constant 64 little, address_space 6 thread_local 64 little, address_space 7 device 64 little } calling_conventions { coda, c, sysv64 } stack_alignment 16 max_alignment 64 object_format elf64 reloc_model static code_model small freestanding false dynamic_linking none dynamic_loader none symbol_versioning elf unwind_model itanium gc_model tracing debug_model dwarf feature_dispatch function }
  memory_profile @single_thread { model single_thread allow_atomics false allow_mmio false allow_volatile false thread_scope thread }
  fn @parse(%x: i32) -> (i32) cc coda effects { fail<i32> } inline normal {
    ^entry(%x: i32):
      %z = const i32 0
      %neg = icmp slt i32 %x, %z
      br %neg, ^bad(), ^ok()
    ^ok():
      return %x
    ^bad():
      fail i32, %x
  }
  fn @on_fail(%e: i32) -> (i32) cc coda effects { } inline normal {
    ^entry(%e: i32):
      %z = const i32 0
      return %z
  }
  fn @recover(%x: i32) -> (i32) cc c effects { } inline normal {
    ^entry(%x: i32):
      %r = try @parse(%x) catch @on_fail
      return %r
  }
  fn @alloc_or_fail(%s0: state) -> (ptr<2>, state) cc coda effects { alloc, fail<i32>, trap } inline normal {
    ^entry(%s0: state):
      %p, %ok, %s1 = alloc_try ptr<2>, 4, align 4, kind heap, state %s0
      %zero = const i1 0
      %failed = icmp eq i1 %ok, %zero
      br %failed, ^oom(%s1), ^done(%s1)
    ^oom(%s_oom: state):
      %code = const i32 1
      fail i32, %code, state %s_oom
    ^done(%s_done: state):
      return %p, %s_done
  }
  export @recover
}
```

The verifier accepts the module. `@parse` has the control row `{ fail<i32> }`
and no state token; `@bad` executes `fail i32, %x` without a state operand
because the function is state-pure. `@on_fail` is the state-pure handler
`(i32) -> (i32)`. The `try` instruction calls `@parse`, discharges its
`fail<i32>`, and contributes the handler row `{ }`; `@recover` therefore has
an empty row. `@alloc_or_fail` uses `alloc_try`, checks the success flag, and
raises `fail i32` on the failure path; it declares `alloc`, `fail<i32>`, and
`trap` because `alloc_try` can still trap T2, T4, or T6. A malformed failure
handler is V635; a `fail` payload type mismatch is V635; an uncaught failure is
an uncaught failure outcome, not a T-code; and a source failure is never
lowered to a trap.

## 15. State regions, arena allocation, and mutable views

The following module uses `coda.v1.state_regions`, `coda.v1.arena`,
`coda.v1.collections`, and `coda.v1.mutable_views`. The region declaration and
the `region_create` and `region_join` instructions partition and restore the
global state. The arena allocation uses the `arena` kind. The mutable view
converts a `mut slice<i32>` to a read-only `slice<i32>` with `view_read`. The
module also declares the implied `coda.v1.effect_rows` feature for the
parameterized region effect and `coda.v1.memory` for pointers and state.

```text
module @regions_arena_views {
  features { "coda.v1.core", "coda.v1.memory", "coda.v1.effect_rows", "coda.v1.state_regions", "coda.v1.arena", "coda.v1.collections", "coda.v1.mutable_views" }
  target { triple "x86_64-unknown-linux-gnu" endian little pointer_width 64 features { "sse2" } address_spaces { address_space 0 generic 64 little, address_space 1 stack 64 little, address_space 2 heap 64 little, address_space 3 global 64 little, address_space 4 function 64 little, address_space 5 constant 64 little, address_space 6 thread_local 64 little, address_space 7 device 64 little } calling_conventions { coda, c, sysv64 } stack_alignment 16 max_alignment 64 object_format elf64 reloc_model static code_model small freestanding false dynamic_linking none dynamic_loader none symbol_versioning elf unwind_model itanium gc_model tracing debug_model dwarf feature_dispatch function }
  memory_profile @single_thread { model single_thread allow_atomics false allow_mmio false allow_volatile false thread_scope thread }
  fn @region_roundtrip(%s0: state, %p: ptr<2>, %len: i64) -> (i32, state) cc c effects { region, read, trap } inline normal {
    ^entry(%s0: state, %p: ptr<2>, %len: i64):
      %r0, %s1 = region_create @r, %p, %len, state %s0
      %x, %r1 = load i32, %p, align 4, state %r0
      %s2 = region_join %r1, state %s1
      return %x, %s2
  }
  fn @arena_cell(%s0: state, %v: i32) -> (i32, state) cc c effects { alloc, write, read, free, trap } inline normal {
    ^entry(%s0: state, %v: i32):
      %p, %s1 = alloc ptr<2>, 16, align 8, kind arena, state %s0
      %s2 = store i32, %v, %p, align 4, state %s1
      %x, %s3 = load i32, %p, align 4, state %s2
      %s4 = free %p, state %s3
      return %x, %s4
  }
  fn @mut_view(%s0: state, %v: i32) -> (i32, state) cc c effects { alloc, write, read, free, trap } inline normal {
    ^entry(%s0: state, %v: i32):
      %vec, %s1 = vec_new vec<i32>, 4, state %s0
      %start = const i64 0
      %len = const i64 4
      %ms = vec_slice_mut vec<i32> %vec, %start, %len
      %s2 = slice_store i32, %ms, %start, %v, state %s1
      %ro = view_read slice<i32> %ms
      %x, %s3 = slice_load i32, %ro, %start, state %s2
      %s4 = vec_release vec<i32>, %vec, state %s3
      return %x, %s4
  }
  export @region_roundtrip
  export @arena_cell
  export @mut_view
  region @r
}
```

The complete module verifies. `@region_roundtrip` creates a region token for
the range `[%p, %p + %len)`, loads through the region token, and returns the
region grants to the global state with `region_join`. `region_create`
contributes `region` and traps T4 and T8; the load contributes `read` and
`trap`; `region_join` contributes `region` and traps T15. `@arena_cell`
allocates with kind `arena`, stores and loads one `i32`, and frees the owner;
the module declares `coda.v1.arena`. `@mut_view` creates a `vec<i32>`,
produces a `mut slice<i32>` with `vec_slice_mut`, stores through the mutable
view, converts it to a read-only `slice<i32>` with `view_read`, loads through
the read-only view, and releases the vector. A store through a read-only view
is V612; a linear element type in a view or collection is V629; a malformed
view or collection layout is V649; and a `mut slice<T>` or `mut span` without
`coda.v1.mutable_views` is V116.

## 16. Garbage collection and exceptions

The following module uses `coda.v1.gc`. It allocates two GC-managed objects,
stores the child reference into the parent object, records the edge with
`gc_barrier`, reaches a safepoint, and requests a collection. The target
descriptor uses the tracing GC model.

```text
module @gc_module {
  features { "coda.v1.core", "coda.v1.memory", "coda.v1.gc" }
  target { triple "x86_64-unknown-linux-gnu" endian little pointer_width 64 features { "sse2" } address_spaces { address_space 0 generic 64 little, address_space 1 stack 64 little, address_space 2 heap 64 little, address_space 3 global 64 little, address_space 4 function 64 little, address_space 5 constant 64 little, address_space 6 thread_local 64 little, address_space 7 device 64 little } calling_conventions { coda, c, sysv64 } stack_alignment 16 max_alignment 64 object_format elf64 reloc_model static code_model small freestanding false dynamic_linking none dynamic_loader none symbol_versioning elf unwind_model itanium gc_model tracing debug_model dwarf feature_dispatch function }
  memory_profile @single_thread { model single_thread allow_atomics false allow_mmio false allow_volatile false thread_scope thread }
  fn @gc_store(%s0: state) -> (i32, state) cc c effects { alloc, gc, write, trap } inline normal {
    ^entry(%s0: state):
      %g, %s1 = gc_alloc gc<2>, 8, align 8, state %s0
      %child, %s2 = gc_alloc gc<2>, 4, align 4, state %s1
      %s3 = store gc<2>, %child, %g, align 8, state %s2
      %s4 = gc_barrier %g, %child, state %s3
      %s5 = gc_safepoint, state %s4
      %s6 = gc_collect, state %s5
      %z = const i32 0
      return %z, %s6
  }
  export @gc_store
}
```

The verifier accepts the module. `gc_alloc` creates a GC-managed origin with
the `alloc` and `gc` effects and traps T2, T4, T6, and T18. The store of the
GC reference into the GC origin is followed by `gc_barrier` in the same block
with no intervening safepoint; the barrier contributes `gc` and traps T30 on a
non-GC origin. `gc_safepoint` and `gc_collect` contribute `gc` and have no
trap. The function declares `alloc`, `gc`, `write`, and `trap`. A missing
barrier is V640; a `free` of a GC origin is V615; a `ptrtoint` or `inttoptr`
on a GC reference is V617; and a target that cannot support GC is V723.

The following module uses `coda.v1.exceptions`. It declares an exception tag,
throws a payload, catches it with `try_exc`, and also shows a function-level
unwind pad with `landingpad` and `exception_payload`. The target descriptor
uses the Itanium unwind model.

```text
module @exception_module {
  features { "coda.v1.core", "coda.v1.memory", "coda.v1.exceptions", "coda.v1.effect_rows" }
  target { triple "x86_64-unknown-linux-gnu" endian little pointer_width 64 features { "sse2" } address_spaces { address_space 0 generic 64 little, address_space 1 stack 64 little, address_space 2 heap 64 little, address_space 3 global 64 little, address_space 4 function 64 little, address_space 5 constant 64 little, address_space 6 thread_local 64 little, address_space 7 device 64 little } calling_conventions { coda, c, sysv64 } stack_alignment 16 max_alignment 64 object_format elf64 reloc_model static code_model small freestanding false dynamic_linking none dynamic_loader none symbol_versioning elf unwind_model itanium gc_model tracing debug_model dwarf feature_dispatch function }
  memory_profile @single_thread { model single_thread allow_atomics false allow_mmio false allow_volatile false thread_scope thread }
  fn @may_throw(%x: i32) -> (i32) cc coda effects { throw<i32> } inline normal {
    ^entry(%x: i32):
      %z = const i32 0
      %neg = icmp slt i32 %x, %z
      br %neg, ^bad(), ^ok()
    ^ok():
      return %x
    ^bad():
      throw @parse_failed, %x
  }
  fn @catch_parse(%e: exception) -> (i32) cc coda effects { trap } inline normal {
    ^entry(%e: exception):
      %v = exception_payload i32, %e
      return %v
  }
  fn @recover_exc(%x: i32) -> (i32) cc c effects { trap } inline normal {
    ^entry(%x: i32):
      %r = try_exc @may_throw(%x) catch @catch_parse
      return %r
  }
  fn @may_throw_state(%s: state, %x: i32) -> (i32, state) cc coda effects { read, throw<i32> } inline normal {
    ^entry(%s: state, %x: i32):
      %z = const i32 0
      %neg = icmp slt i32 %x, %z
      br %neg, ^bad(%s), ^ok(%s)
    ^ok(%s_ok: state):
      return %x, %s_ok
    ^bad(%s_bad: state):
      throw @parse_failed, %x, state %s_bad
  }
  fn @with_pad(%s: state, %x: i32) -> (i32, state) cc c effects { read, throw<i32>, trap } unwind ^pad inline normal {
    ^entry(%s: state, %x: i32):
      %r, %s1 = call @may_throw_state(%s, %x)
      return %r, %s1
    ^pad(%s_pad: state):
      %e, %s2 = landingpad, state %s_pad
      %v = exception_payload i32, %e
      return %v, %s2
  }
  export @recover_exc
  export @with_pad
  exception @parse_failed : i32
}
```

The verifier accepts the module. `@may_throw` is state-pure with the control
row `{ throw<i32> }`; `@catch_parse` is the state-pure handler
`(exception) -> (i32)` and declares `trap` because `exception_payload` traps
T29 on a tag or payload mismatch. `@recover_exc` calls `try_exc`, which
discharges the callee's `throw<i32>` and contributes the handler row `{ trap }`.
`@with_pad` declares `unwind ^pad`; the pad block is entered only by unwinding,
starts with `landingpad`, extracts the payload, and returns normally. The
function declares `read`, `throw<i32>`, and `trap`. A trap is terminal and
cannot be caught; an exception unwinds and can be caught; an uncaught
exception is an uncaught exception outcome, not a T-code. A malformed
exception declaration, handler, landing pad, or unwind is V639; a target that
cannot support unwinding is V724; and a function with a `landingpad` that is
not the entry of a handler or an unwind pad is V639.

## 17. Runtime traps for the complete v1 features

The verifier rejects a statically provable violation with the corresponding
V-code. An accepted module can still reach a runtime guard; the table names a
module or function in this cookbook and the dynamic condition that reaches the
guard. T24 through T35 are the complete-v1 trap codes of the effects and
concurrency specification; T36 through T38 are the target-specific codes of
the target and ABI specification. A trap is terminal and is not a verifier
rejection.

| Trap | Name | Example and dynamic condition | Expected outcome |
| --- | --- | --- | --- |
| T24 | `thread_error` | A `thread_join`, `thread_await`, `thread_race`, or `thread_detach` observes a thread handle invalidated at run time; a statically invalid handle is V636. | `Trap(T24)` |
| T25 | `channel_error` | `@send_closed` in section 12 sends on a closed channel. | `Trap(T25)` |
| T26 | `future_error` | `@take_pending` in section 13 takes a future whose body has not completed. | `Trap(T26)` |
| T27 | `continuation_error` | A `resume` or `abort` uses a continuation after its handler is removed; a provable escape is V634. | `Trap(T27)` |
| T28 | `unhandled_operation` | `@stamp` in section 14 performs `@clock.now` with no installed handler. | `Trap(T28)` |
| T29 | `exception_error` | `exception_payload` observes a tag or payload type that does not match the requested type; a provable mismatch is V639. | `Trap(T29)` |
| T30 | `invalid_gc_operation` | `gc_barrier` records an edge on a non-GC origin; a provable case is V640. | `Trap(T30)` |
| T31 | `invalid_region` | A region token is used outside its region or with authority it does not hold; a provable case is V641. | `Trap(T31)` |
| T32 | `dynamic_link_error` | `@resolve_puts` in section 14 cannot load the library or resolve the symbol. | `Trap(T32)` |
| T33 | `feature_unavailable` | A dispatch in section 14 has no variant whose required feature is present; a malformed dispatch is V643. | `Trap(T33)` |
| T34 | `suspension_limit` | A resource contract with a finite `max_suspensions` bound is exceeded by a `suspend` execution. | `Trap(T34)` |
| T35 | `operation_limit` | A resource contract with a finite `max_ops` bound is exceeded by an effect operation. | `Trap(T35)` |
| T36 | `board_fault` | The board module in section 15 of the basics cookbook accesses an invalid vector-table, startup, interrupt, or memory-map entry. | `Trap(T36)` |
| T37 | `component_abi_violation` | The component module in section 15 of the basics cookbook violates a Canonical ABI lift, lower, borrow, or handle rule. | `Trap(T37)` |
| T38 | `range_violation` | A `fin` value, checked `f128` conversion, or wide-integer conversion is out of range. T13 is the separate code for an out-of-range or NaN numeric conversion and an unencodable load, store, or call-boundary value. | `Trap(T38)` |

The `single_thread` memory profile permits cooperative async tasks, effect
handlers, recoverable failure, state regions, garbage collection, exceptions,
dynamic linking, runtime feature dispatch, and thread-local storage for its
one thread. It rejects `thread_spawn`, channel operations, and every
instruction with the `sync`, `atomic`, `volatile`, or `mmio` effect with V625.
A data race is an invalid execution, not a trap and not a T-code.
