# Static verifier · 3

[← 14-verifier-02](14-verifier-02.md) · [Contents](README.md) · [14-verifier-04 →](14-verifier-04.md)

[Extension proposal](contracts.md#extension-proposal) · “Wire v1” here denotes the proposed format · Part 3 of 4

## 13. Limits and resource contracts: V8xx

The hard limits are normative and deterministic. A module that exceeds a hard
limit is rejected with the corresponding V8xx code. An implementation may
impose a lower local limit, but it must reject with a V8xx code and must not
silently truncate or reinterpret the input. A limit violation is reported at
the first object that exceeds the limit, or at the length or count field that
declares the excess.

| Limit | Value | Code |
| --- | ---: | --- |
| Encoded or decoded module size | 67,108,864 bytes | V117 |
| Types per module | 65,536 | V800 |
| Functions per module | 65,536 | V801 |
| Globals per module | 65,536 | V802 |
| Sync declarations per module | 65,536 | V815 |
| Imports per module | 65,536 | V803 |
| Exports per module | 65,536 | V804 |
| Blocks per function | 65,536 | V805 |
| Instructions per function | 1,000,000 | V806 |
| Instructions per module | 16,777,216 | V806 |
| Block parameters per block | 1,024 | V807 |
| Function parameters | 1,024 | V808 |
| Function results | 1,024 | V809 |
| Struct fields per struct | 4,096 | V810 |
| Enum variants per enum | 4,096 | V811 |
| Type nesting depth | 64 | V812 |
| Identifier bytes | 96 | V201 |
| String or constant data bytes | 16,777,216 | V816 |
| Address spaces | 256 (0..255) | V815 |
| Target features | 1,024 | V815 |
| Sections per container | 4,096 | V118 |
| Array length | 4,294,967,295 (u32) | V302 |

| Code | Name | Stage | Condition | Report point |
| --- | --- | --- | --- | --- |
| V800 | `too_many_types` | 9 | Type count exceeds the limit. | 65,537th type. |
| V801 | `too_many_functions` | 9 | Function count exceeds the limit. | 65,537th function. |
| V802 | `too_many_globals` | 9 | Global count exceeds the limit. | 65,537th global. |
| V803 | `too_many_imports` | 9 | Import count exceeds the limit. | 65,537th import. |
| V804 | `too_many_exports` | 9 | Export count exceeds the limit. | 65,537th export. |
| V805 | `too_many_blocks` | 9 | Block count in a function exceeds the limit. | 65,537th block. |
| V806 | `too_many_instructions` | 9 | Instruction count in a function or module exceeds the limit. | 1,000,001st function instruction or 16,777,217th module instruction. |
| V807 | `too_many_block_parameters` | 9 | Block parameter count exceeds the limit. | 1,025th parameter. |
| V808 | `too_many_function_parameters` | 4 | Function parameter count exceeds the limit. | 1,025th parameter. |
| V809 | `too_many_function_results` | 4 | Function result count exceeds the limit. | 1,025th result. |
| V810 | `too_many_fields` | 9 | Struct field count exceeds the limit. | 4,097th field. |
| V811 | `too_many_variants` | 9 | Enum variant count exceeds the limit. | 4,097th variant. |
| V812 | `too_many_nesting_levels` | 9 | Type or aggregate nesting depth exceeds the limit. | 65th level. |
| V813 | `value_or_offset_overflow` | 0 or 9 | A value, offset, or count overflows its representation. | Field or value. |
| V814 | `unsupported_extension` | 0 | A feature or extension is not implemented by the reader. | Extension field. |
| V815 | `resource_limit_exceeded` | 7 | A static resource limit or declared budget is exceeded. | Resource field or function. |
| V816 | `string_or_constant_too_long` | 0 or 9 | A string or constant data value exceeds the 16,777,216-byte limit. | Length field or value. |
| V817 | `instruction_limit_exceeded` | 6 | An instruction-specific limit is exceeded. | Instruction. |
| V818 | `unsupported_instruction` | 6 | An instruction is not supported by the selected profile. | Instruction. |
| V819 | `module_limit_exceeded` | 9 | A module-level limit is exceeded. | Count field. |

The address-space count and target-feature count limits are V815. V306 is
reported only when an address space used by a type or instruction is not
declared, not when the declared address-space count exceeds its limit. V819
(`module_limit_exceeded`) is reserved for a module-wide limit that has no more
specific V8xx code; v1 does not emit V819 for any limit in this table.

A function may carry a resource contract with optional unsigned 64-bit
fields `max_alloc_calls`, `max_alloc_bytes`, `max_stack_bytes`, `max_work`,
`max_ops`, `max_live_heap`, and `max_suspensions`. An absent field means
unbounded. A malformed field is V627; a declared bound that the static
analysis proves cannot be met is V815. The resource checker verifies the
declared bounds after lowering and after register allocation; a required
contract that is not met blocks publication. A resource contract is not a
type; it is a function attribute.

`max_work` counts Coda work units, `max_alloc_bytes` is cumulative requested
bytes, and the cost model's `heap_bytes` is a live high-water mark.
`max_alloc_calls` bounds the number of allocation instructions executed,
including attempted allocations, and includes heap, arena, stack, GC,
channel, future, thread, task, exception-object, and dynamic loader
allocations. `max_ops` bounds the effect operation count: each instruction
with a state or control effect counts one operation, a call adds the
callee's operation count, and a `par` composition sums. `max_live_heap`
bounds the maximum live heap bytes, including heap, arena, and GC-managed
bytes but not stack bytes. `max_stack_bytes` is per thread. Exceeding
`max_alloc_calls`, `max_alloc_bytes`, `max_live_heap`, or `max_stack_bytes`
traps with T18 or T19; exceeding `max_ops` traps with T35; exceeding
`max_suspensions` traps with T34.

`max_suspensions` is a real bound on `suspend` executions in v1. A function
that uses `coda.v1.async` may declare a nonzero bound. The resource checker
requires a finite static bound on every path and rejects an unbounded
suspension loop with V815. A module that uses `suspend` without
`coda.v1.async` is V116. The earlier rule that `max_suspensions` must be 0
is superseded by ADR-064.

The parallel composition rule is part of the resource contract. A joined,
awaited, or raced child's work, operation count, allocation calls,
allocation bytes, live heap, copy bytes, and suspensions are summed into the
parent; a detached child's contract applies to the child and is not included
in the parent's bounds. A `state_split` treats both result states as
concurrent and sums their work, copy, allocation, operation, and suspension
quantities. Latency is the maximum of the two sides; stack is per thread and
bounded by each thread's own contract. The `par` flow of a source program is
represented by the v1 thread, channel, future, task, and state region
instructions; its bound is `bound l + bound r`. The effect amount `flow`
(`cost n`, `seq l r`, `alt l r`, `par l r`) has bound `n`,
`bound l + bound r`, `max (bound l) (bound r)`, and
`bound l + bound r`, respectively. A flow is a quantity; an effect row is a
set of possible operations.

## 14. Reader and writer validation

A v1 reader validates every byte it reads and every object it constructs. The
reader checks the input size before decoding and checks every declared length
before slicing or allocating. It validates section order, required sections,
and duplicate sections before decoding a section body. It validates UTF-8
and canonical integer and float encodings. It validates identifiers against
the lexical rule before interning them. It rejects an unknown required
feature, an unknown opcode, an unknown type constructor, an unknown
attribute, an unknown trap code, and an unknown error code. It never accepts
a v0 JSON module as v1 and never accepts a v1 module as v0. It does not
interpret a section it does not understand unless that section is optional
and its absence does not change the executable semantics. An unknown
optional section is skipped only after its bounds are checked.

A v1 writer emits the canonical text form and the canonical binary form. The
writer emits LF line endings, never CRLF. It emits the hexadecimal bit
pattern for a float constant. It emits integers in canonical form. It emits
sections in the fixed order and emits the feature set in a deterministic
order. It enforces every hard limit before emitting a count or a length and
rejects rather than truncating. It emits no debug information in the core
wire format; debug information and source maps travel in artifact sections.
The writer validates the module with the verifier before writing it and
refuses to write a module that fails verification.

Before publishing bytes, the writer re-reads its own output and checks that
the decoded module is structurally equal to the module it was given. A
mismatch is an internal failure, not a module rejection. The writer also
checks that a text encoding and a binary encoding of the same module decode
to the same structure. The canonical binary form is deterministic: the same
module produces the same bytes on every run and on every host. The canonical
text form is deterministic in the same sense. A cache hit must produce
byte-identical output to a cold build.

## 15. Verifier and operational semantics boundary

The verifier and the reference interpreter have disjoint responsibilities.

- The verifier decides static legality. It rejects a module with a V-code
  before any execution. A verifier rejection has no execution trace, no
  fuel charge, and no external event. It is not a trap. A module that the
  verifier rejects is not executed.
- The interpreter decides dynamic behavior. It executes an accepted module
  under the rules of [`13-execution.md`](13-execution.md). It
  produces a value, a trap with a T-code, divergence, or an inconclusive
  result. A trap is an observable termination of an accepted program.
- A condition that depends on run-time values is not a verifier error. For
  example, division by zero is T1 at run time, not V-code; a shift amount at
  or above the width is T3 at run time; a load from an address that is
  provably out of bounds on some run-time path is T4 at run time unless the
  verifier's definite-violation analysis proves it on a reachable path. The
  verifier checks that the operation and its types are legal; it does not
  decide whether the trap fires.
- The verifier may reject a module whose static obligation it cannot prove,
  such as a state that is not used exactly once on every path or a memory
  access the analysis proves invalid. The interpreter may trap on a module
  the verifier accepted, because the mandatory runtime checks are the second
  line of defense.
- The interpreter must check every guard before mutating state. A trap occurs
  before any mutation caused by the trapping instruction. The verifier does
  not model this order; the interpreter does.
- The verifier does not use the interpreter's results, and the interpreter
  does not use the verifier's diagnostics as evidence. A module is accepted
  or rejected by the verifier on its bytes; an accepted module is executed
  by the interpreter under the declared limits.
- A v0 module is verified by the v0 reader with P-codes and executed by the
  v0 scalar interpreter. A v1 module is verified by the v1 verifier with
  V-codes and executed by the v1 reference interpreter. The two paths do not
  share a diagnostic namespace and do not silently convert between them.

## 16. Worked rejection examples

The following examples are normative illustrations of the diagnostic and the
check order. Each shows the input fragment, the reported code, and the
reported offset rule.

- A function whose entry block is targeted by a `jmp` from a later block
  reports V402 at the `jmp` target. The entry block is the first block and
  has no predecessors.
- A use of `%x` in a block that is not dominated by the definition of `%x`
  reports V410 at the use. A use of `%x` before its definition in the same
  block reports V409 at the use, not V410.
- A cross-block use in an entry-unreachable block that does not travel
  through a block parameter reports V411 at the use, even when the defining
  block is also unreachable.
- A `br` whose condition is an `i32` reports V415 at the condition operand.
  The condition check runs in stage 6 after the SSA checks of stage 5.
- A `load` whose alignment literal is not a power of two reports V608 at the
  alignment literal. A `load` whose address space is not declared reports
  V607 at the address-space token, before the alignment check.
- A `div` instruction with a divisor that the module sets to zero does not
  produce a verifier diagnostic. The module is accepted and the interpreter
  traps with T1 at run time before any store that follows.
- A state value used by two instructions on the same path reports V604 at the
  second use. A state value that is never consumed before a `return` reports
  V605 at the `return`. A `cert` value used by any instruction other than
  `state_split` reports V603 at that use.
- A `state_split` whose certificate is not produced by a matching
  `cert_disjoint`, or whose certificate was produced in another block or
  after a state-consuming instruction, reports V622 or V606 at the split. A
  `state_merge` whose operands have different scopes or overlapping grants
  that are not the same grant reports V606 at the merge.
- A function whose body calls a function with effect `write` while the
  caller declares only `{ read }` reports V624 at the call. A missing
  required effect token in a signature reports V624 at the signature.
- A global whose initializer is a `load` reports V518 at the initializer.
  The constant-expression set is `const`, `null`, `addr_of @symbol`,
  `struct_make`, `array_make`, `enum_make`, and `bitcast` of constant
  expressions; `state` and `cert` cannot appear in a constant expression.
- A module with 65,537 types reports V800 at the 65,537th type, not a V301
  syntax error. The limit check runs when the type is added to the module.
- A text input with a CRLF line ending reports V103 or V110 at the first
  offending byte, depending on whether the grammar accepts the byte at that
  position. A binary input with a non-canonical integer reports V111 at the
  first byte of the integer.

## 17. Effect rows and effect polymorphism

This section fixes the verification of the general effect system of
`12-effects.md` section 14. A module that
uses only built-in tokens and no row variable or declared operation uses the
bare token set of section 11; a module that uses a row variable, an
allowance, or a declared operation requires `coda.v1.effect_rows`.

### 17.1 Row form and well-formedness

An effect row is a finite set of items plus an optional tail. An item is a
built-in token, `fail<T>`, `throw<T>`, `state<@r>`, or a declared operation
`@op<T...>`. A tail is a row variable or a union of row variables. A row
variable is bound by a function signature or by a `handler<H>` type and may
carry an allowance `e <= R`.

The verifier checks the following conditions and reports V630 at the first
offending item, variable, allowance, or operation declaration:

- every explicit token is in the closed 20-token set of section 11;
- `fail<T>` and `throw<T>` carry a first-class non-linear payload type;
- `state<@r>` names a declared `region @r`;
- `@op<T...>` names a declared `effect @op` and supplies the declared number
  and types of type arguments;
- every tail variable is bound by the enclosing function type or handler
  type, and no free row variable appears in a value position;
- every allowance is a well-formed row, and an allowance does not contain a
  row variable of its own;
- the row is in canonical form where the encoding requires canonical form:
  items are sorted by canonical name and tails are flattened.

An operation declaration has a `kind` (`state` or `control`), a non-empty
token list from the closed token set, an ordered parameter list, and a
result type or `unit`. A malformed declaration is V630. The operation
identity is nominal and is a module symbol; an unknown operation symbol is
V203, not V630.

### 17.2 Token image and coverage

The verifier computes two sets for a function body:

- the **runtime token set**, the union of the state and control tokens
  contributed by every instruction, call, and terminator;
- the **body item row**, the union of the explicit items contributed by
  every instruction, call, handler, and terminator.

An instruction contributes the row fixed by its opcode and attributes. A
call contributes the callee's row after instantiating the callee's row
variables. A `try` or `try_exc` contributes the residual row of the callee
after discharging the handled control effect, plus the handler's row. A
handler installation contributes the residual ambient row after subtracting
the handled items, plus the handler clause row. A `fail` terminator
contributes `fail<T>`; a `throw` or `resume_unwind` terminator contributes
`throw`; a `perform` contributes the operation item and the `handler` token.

The verifier checks that the declared row's token image covers the body's
runtime token set; a failure is V624. It checks that the declared item row
covers the body item row; a failure is V631. The checks run in that order in
stage 7. A bare token-set declaration uses V624 for both the token and the
item contribution, because a bare token set has no explicit item row.

The token image of a row is the union of the token images of its explicit
items. The token image of `fail<T>` is `fail`, of `throw<T>` is `throw`, of
`state<@r>` is `region`, and of a declared operation is its declared token
list. The token image of a tail variable is the union of the token images
of its allowance's items. An unconstrained variable has an unknown token
image; a function that declares an unconstrained tail must also declare an
allowance that covers every token its body may perform, otherwise the
token-image check is V630.

The token image of the residual row must be allowed by the memory profile.
A disallowed non-volatile, non-MMIO token is V625; a volatile or MMIO token
is V618. A handled operation's token image is not performed when the
handler handles it without performing it; the verifier computes the residual
token image after handler discharge and checks that image.

### 17.3 Allowance and instantiation

An allowance `e <= A` requires every instantiation `R` of `e` to satisfy
`R <= A`. The verifier checks each call site that instantiates a row
variable and each use of a function type with an allowance. An
instantiation that violates the allowance is V632 at the call or
instantiation.

The row subtyping relation is:

- for closed rows, `R1 <= R2` when every item of `R1` is an item of `R2`;
- for rows with variables, `R1 <= R2` when there is a substitution for the
  variables of `R1` and `R2` that makes the explicit items of `R1` a subset
  of the items of `R2` and satisfies every allowance constraint.

Function types are covariant in the effect row and invariant in parameter
and result types. The verifier accepts a call when the caller's declared row
covers the instantiated callee row (V631) and every allowance is satisfied
(V632). A callee whose row contains a variable is instantiated with the
caller's row or a fresh variable; the caller's declared row must cover the
instantiated row. The verifier does not infer an instantiation from the
source row; the adapter records the instantiation in the lowering record,
and the verifier checks the Coda row.

### 17.4 Handler rows and row subtraction

Installing a handler with `H` requires every item of `H` to be an explicit
item of the ambient row. The residual row is `(ambient \ H) ∪ R_handler`,
where `R_handler` is the row of the handler clauses and their cleanup. Row
subtraction is defined only for explicit items: if `R` is `{ A | T }` and
`H` is a set of explicit items contained in `A`, then `R \ H` is
`{ A \ H | T }`. An operation hidden in a tail variable cannot be
subtracted by a handler. A handler whose `H` contains an item that is not
an explicit item of the ambient row is V633. A handler whose `H` contains a
tail variable is V633.

A function that handles all of its own `fail<T>` or `throw<T>`
contributions does not declare the corresponding control effect in its
residual row. A function that lets a failure or exception escape declares
it. A function whose row has a variable may declare the variable with an
allowance that excludes the handled items; the residual row keeps the
variable. The verifier checks that the handler handles every item of `H`
and that the residual row covers the body; a failure is V633 for the
handler and V631 for the coverage.

### 17.5 Row checks and the profile

An effect row does not replace the memory profile. The token image of the
residual row must be allowed by the profile, and a `no_block` or similar
allowance is an allowance on a row variable, not a separate token. The
verifier checks an allowance that excludes `blocking`, `async`, `fail`,
`throw`, `gc`, `dynamic`, `region`, or `handler` against every call whose
instantiated row contains the excluded token; a violation is V632. A
function that is required to be total has an allowance that excludes `trap`,
`diverge`, `fail`, and `throw`; a violation is V632.

## 18. Threads, thread-local storage, channels, and blocking

This section fixes the verification of the thread features. A module that
uses `coda.v1.threads` executes on a set of threads; each thread has a thread
identity, its own state token, its own stack, its own thread-local
instances, and its own handler stack. The state token is per thread.

### 18.1 Thread handles and entry signatures

`thread<R, T>` is a linear handle. `R` is the child entry's effect row and
`T` is its single result type. A child entry with multiple results wraps them
in a struct. The child entry signature is `(state, args) -> (T, state)` when
it has state effects, and `(args) -> (T)` when it is state-pure. A missing or
invalid entry signature, a handle type that does not match the entry row or
result type, or a mismatched state position is V636.

`thread_spawn` consumes the child state and the parent state, publishes the
parent state to the child, starts the child, and returns `(thread<R, T>,
state)`. The child state must be produced by `state_split` or
`state_split_sync` in the same thread before the spawn. A child state that
is not a split result, or a parent state that is used concurrently with the
spawn, is V636. A linear argument to the spawn is moved to the child and is
not available in the parent; a use of the moved value after the spawn is
V604. The spawn requires `coda.v1.threads` and a memory profile that allows
`sync` and has a `thread_scope` of `process` or `device`; a `single_thread`
profile rejects the spawn with V625, and a target that cannot support the
declared thread model rejects it with V720.

`thread_join`, `thread_await`, and `thread_race` consume the handle or
handles and the parent state and return `(T, state)`. They perform a
synchronization merge of the child's final state into the parent state. The
child's private origins are invalidated at thread exit; the child's shared
origins are merged. Overlapping non-identical grants are V606. A child trap,
failure, or exception is delivered to the parent through the join or await;
the parent's row includes the child's corresponding control effect. A
detached child's uncaught failure, exception, or trap is an uncaught thread
termination and is not delivered to the parent.

`thread_detach` consumes the handle and the parent state and returns the
parent state. The child entry must be detached-safe: no argument and no
origin the child can reach may be a parent-local stack or thread-local
origin. A pointer to a parent-local stack or thread-local origin passed to a
detached child is V636. A detached child's contract applies to the child and
is not included in the parent's resource bounds.

### 18.2 Ownership transfer and thread affinity

The arguments to `thread_spawn` are moved to the child. A linear argument is
consumed by the spawn. A child that receives a heap or arena owner becomes
the owner for the purposes of the state; the verifier checks the linear use
and the thread affinity. A thread-private origin (stack or thread-local)
cannot cross a thread boundary; an access from another thread is V607 and
traps with T6. A heap, arena, GC, global, or external origin may be shared
subject to the memory profile and the happens-before rules.

The verifier's authority analysis treats the parent and child states as
concurrent from the spawn until the join, await, or race. A write to a shared
origin in the child requires that the child state carry the write grant; a
grant that is not partitioned by a split is V606 or V612. A data race that
the analysis cannot decide is left to the interpreter, which reports an
invalid execution, not a trap.

### 18.3 Channels

`channel<T>` is a non-linear runtime handle. `T` is a first-class non-linear
type; a linear element type is V637. `channel_new` takes a capacity and the
state and returns `(channel<T>, state)`. The blocking send and receive have
the `sync` and `blocking` effects; the non-blocking variants and
`channel_close` have `sync`. `channel_recv` and `channel_try_recv` return
`(channel_result<T>, state)`. A send on a closed channel traps with T25. A
channel transfer does not transfer a state token. A channel element that is
a GC reference is allowed; the collector treats the channel buffer as a
root while the channel is live. A malformed channel type or operation is
V637.

### 18.4 Thread-local storage

Address space 6 is thread-local. A `thread_local @name : T = init`
declaration creates one origin per thread at thread start with thread
lifetime and the initial grants `read`, `write`, `atomic`, and `volatile`.
The initializer is a constant expression and is evaluated per thread at
thread start. The declaration requires `coda.v1.tls` and a target descriptor
that declares address space 6; otherwise V707. `tls_get @name, state`
returns `(ptr<6>, state)`; `tls_set @name, %value, state` returns the state.
`tls_get` has the `read` effect and `tls_set` has the `write` effect. A TLS
access from a thread other than the owner is V607 and traps with T6. A
`free` of a thread-local origin is V615 and traps with T11. A GC reference
stored in a thread-local instance is a root; thread exit unroots it.

### 18.5 Blocking and happens-before

The `blocking` state effect means that the operation may block the executing
thread. A function that can block has a state token and declares `blocking`.
`thread_join`, `thread_await`, `channel_send`, `channel_recv`,
`blocking_point`, and imported blocking calls contribute `blocking`. A
`no_block` allowance rejects a call to a function whose row contains
`blocking`; the violation is V632. A blocking instruction whose effect the
memory or target profile does not allow is V625.

The happens-before edges are: spawn to child entry, child completion to
join, await, or race, channel send to the corresponding receive, mutex
unlock to the next acquisition, and atomic release to an acquire that reads
it. Scheduling, wall time, `thread_yield`, and a volatile access alone add no
happens-before edge. The verifier checks the declared sync, atomic, and split
justifications; it does not prove a dynamic happens-before relation. A data
race is an invalid execution, not a trap and not a static error unless the
authority analysis proves a conflicting access.

## 19. Async, futures, tasks, and cancellation

This section fixes the verification of the async features. A module that
uses `coda.v1.async` may declare `future<R, T>`, `task<R, T>`, `poll<T>`, and
the async instructions. `poll<T>` has the variants `pending` (payload
`unit`) and `ready` (payload `T`); `channel_result<T>` has the variants
`closed` (payload `unit`) and `value` (payload `T`). They are ordinary
tagged values and are matched with the enum operations.

### 19.1 Future and task handles

`future<R, T>` is a one-owner linear handle. The body is a function
`(state, args) -> (T, state)` with row `R`; a body with multiple results
wraps them in a struct. `future_new @body(args), state` creates a future and
captures the arguments. The arguments must be first-class non-linear types;
a linear capture is V638. The body does not run at `future_new`.

`future_poll %f, %w, state` consumes the future handle and the state, polls
the body once with the state, and returns `(poll<T>, future<R, T>, state)`.
The state is passed in and out and is never stored in the future. On
`ready(T)` the returned handle is ready; `future_take` consumes it and
yields `T`. On `pending` the returned handle is the suspended future. The
waker `%w` is notified when the future becomes ready. A `future_take` on a
non-ready future traps with T26. `future_waker` returns a non-linear `waker`
that can be copied and does not own the future; `wake` marks the future
ready. `future_cancel` and `future_drop` consume the future and run its
cleanup. `future_submit` consumes the future, splits the parent state into
the task state and the parent state with a synchronization split, and
returns `(task<R, T>, state)`. `task_await` merges the task state into the
parent state and returns `(T, state)`; `task_cancel` and `task_drop` cancel
or destroy a task and merge or discard its state.

A task handle holds the task's state token as a linear capability. The
state token is not stored in memory. A future, task, or thread handle is
linear and may not be stored in memory or an aggregate. A use of a consumed
handle is V638 or V604. A mismatched body row, result type, handle type, or
operation is V638.

### 19.2 Suspension and linearity

`suspend` is the suspension point inside a coroutine body. It consumes the
state token, returns `pending` with the state to the poller, and resumes with
the state supplied by the next poll. Its effect is `async`; it has no trap.
`cancel_checkpoint` is an explicit cancellation point with the `async`
effect; if a cancellation is pending, it runs the cleanup and returns the
cancelled outcome.

No linear value other than the state token passed through the suspension may
be live across a `suspend`. A region token, future handle, task handle,
thread handle, continuation, handler scope, or certificate must be consumed
before `suspend`; otherwise the verifier reports V638. The verifier checks
the live linear set at every `suspend` and `cancel_checkpoint` with the
exactly-once analysis of section 11. A function that suspends declares
`async`. A function that polls a future contributes the future body's row;
the poller's row must cover it (V631).

### 19.3 Cancellation and cleanup

Each suspension point is a commit point. Effects before the last suspension
are committed and observable. A cancellation is delivered at the next
`suspend` or `cancel_checkpoint`; effects after the commit point are not
executed. Cleanup runs for live resources in reverse acquisition order.
Cleanup is not cancelled. A cancellation does not unwind through exceptions;
it returns a cancelled outcome at the checkpoint or the cancel instruction.
An exception or failure thrown during cleanup replaces the cancellation
outcome and propagates.

The verifier checks that every cleanup path is represented by a state-
consuming terminator, a handler removal, or a cancel instruction and that
cleanup is consumed exactly once. The verifier does not reorder the cleanup;
the pass obligations of `pass-interface.md` preserve the commit order and
the cleanup exactly once.

### 19.4 Suspension bound

`max_suspensions` bounds the number of `suspend` instructions executed by
the function and the threads and tasks it joins or awaits. The verifier
requires a finite static bound on every path. A cycle that contains a
`suspend` and no decreasing counter makes the bound unbounded and is V815.
Exceeding the bound traps with T34. A module that uses `suspend` without
`coda.v1.async` is V116.
