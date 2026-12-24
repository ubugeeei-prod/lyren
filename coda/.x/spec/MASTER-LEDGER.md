# Coda Wire v1 Master Ledger

Status: master ledger of the Coda Wire v1 design proposal. The
[README](README.md) states what "normative" means before approval.
This file fixes the names, types, instructions, error codes, trap codes,
targets, limits, effects, and ADR identifiers used by every file under
`coda/.x/spec/`. It is normative for the new v1 documents in this
directory. It does not change the existing Wire v0 reader, the existing
implementation, or the existing `semantics.md` requirements.

Current project name: **Coda**. Legacy name: **Plectra**. The rename
direction in the repository history is `plectra/` to `coda/` (commit
`1ca47c67`).

## 1. Scope and versioning

- Wire v0 is the existing JSON format. It is frozen and keeps its own
  reader, verifier, error codes P1-P9, and Wasm v1 emitter.
- Wire v1 is a new format. It uses typed SSA, an explicit CFG, explicit
  memory state tokens, explicit traps, and explicit target metadata.
- Wire v1 has a canonical text form and a canonical binary form. JSON is
  not a Wire v1 encoding. JSON remains only the Wire v0 encoding.
- A v0 reader must never accept a v1 module as v0. A v1 reader may expose
  a separate v0 compatibility mode; it must not silently upgrade v0
  semantics to v1 semantics.
- Wire v1 is complete. The types, instructions, effects, targets, and
  features in this ledger are the complete v1 design. The v1 feature set is
  closed; unknown type constructors, opcodes, attributes, error codes, trap
  codes, target triples, and features are rejected.
- In scope for v1, selected by `coda.v1.*` feature flags: SIMD and vector
  types; arbitrary-width integers, `f128`, and `fin`; exception handling and
  unwinding; async and coroutine intrinsics; effect handlers and
  continuations; thread creation, join, channels, TLS, and blocking;
  garbage-collected references; dynamic linking; niche layouts; core debug
  information; Mach-O, PE/COFF, board, Thumb, and AAPCS32 targets; Wasm
  Component; fast-math; mutable borrowed views; runtime target feature
  dispatch; fail/with attempt; state regions; arena and stack lexical
  scopes; and slice/vec/tuple forms. These are v1 features, not later wire
  versions. The complete feature list and flag names are in ADR-064.
- The closed v1 feature set has exactly 30 flags, and the closed v1 target
  set has exactly 12 triples. Every feature and target is v1 supported; the
  implementation roadmap orders the work and is not a wire-version deferral.
- No Lyren 0.15 requirement is deferred to a later wire version. The
  implementation roadmap may implement the features in phases; that is an
  implementation order, not a wire-version deferral.
- Source maps travel in artifact sections. Core debug information is a v1
  feature selected by `coda.v1.debug`.

## 2. Naming and lexical conventions

- Module-level symbols use `@name`: functions, globals, type aliases,
  sync declarations, memory profiles, imports, exports, effect declarations,
  regions, exceptions, thread-local declarations, dynamic imports, and
  dispatch declarations.
- An operation name is `@` followed by an identifier and zero or more `.`
  identifier segments, for example `@fs.read`. Each segment obeys the
  identifier rule.
- Local SSA values use `%name`: instruction results and block parameters.
- Local SSA value names are unique within a function across all blocks.
  Reusing `%name` in another block of the same function is a duplicate
  value definition (V408).
- Basic block labels use `^name`.
- Every identifier matches `[a-z][a-z_0-9]{0,95}`. The maximum encoded
  identifier length is 96 bytes.
- Identifiers are case-sensitive and are compared by exact UTF-8 byte
  sequence. Uppercase letters are not valid in v1 identifiers.
- Integer literals are decimal or `0x` hexadecimal, with an optional
  leading `-` for signed values. The literal must fit the declared type.
  An arbitrary-width `int<N>` or `uint<N>` literal denotes an `N`-bit
  pattern; the canonical writer emits the unsigned decimal bit pattern.
- `i1` literals are `0` or `1`.
- Floating-point literals are either an exact hexadecimal bit pattern
  (`0x` followed by 4, 8, 16, or 32 hexadecimal digits for `f16`, `f32`,
  `f64`, or `f128`) or a decimal/exponent literal rounded to nearest-even.
  The canonical writer emits the hexadecimal bit pattern.
- Pointer constants are `null` of a declared `ptr<AS>` type. Non-null
  pointer constants are not allowed; use `addr_of` for a module symbol or
  compute a pointer at run time.
- Comments in the text form start with `//` and end at LF.
- Text uses UTF-8 with LF line endings. A writer emits LF, not CRLF.
- The text grammar and binary encoding are defined in
  `02-ir-v1/wire-format.md`.

## 3. Type system

### 3.1 Primitive and special types

| Type | Meaning | Size (bytes) | Alignment (bytes) | Valid values | May be stored in memory |
| --- | --- | ---: | ---: | --- | --- |
| `i1` / `bool` | 1-bit integer; `bool` is an alias | 1 | 1 | 0 or 1 | yes |
| `i8` | 8-bit two's-complement integer | 1 | 1 | all 8-bit patterns | yes |
| `i16` | 16-bit two's-complement integer | 2 | 2 | all 16-bit patterns | yes |
| `i32` | 32-bit two's-complement integer | 4 | 4 | all 32-bit patterns | yes |
| `i64` | 64-bit two's-complement integer | 8 | 8 | all 64-bit patterns | yes |
| `i128` | 128-bit two's-complement integer | 16 | 16 | all 128-bit patterns | yes |
| `f16` | IEEE 754 binary16 | 2 | 2 | all bit patterns | yes |
| `f32` | IEEE 754 binary32 | 4 | 4 | all bit patterns | yes |
| `f64` | IEEE 754 binary64 | 8 | 8 | all bit patterns | yes |
| `f128` | IEEE 754 binary128 | 16 | 16, capped at target maximum | all bit patterns | yes |
| `int<N>` | signed `N`-bit two's-complement integer, `1 <= N <= 65535` | `ceil(N/8)` | largest power of two dividing the size, capped | all `N`-bit patterns | yes |
| `uint<N>` | unsigned `N`-bit integer, `1 <= N <= 65535` | `ceil(N/8)` | largest power of two dividing the size, capped | all `N`-bit patterns | yes |
| `fin<N>` | unsigned range type with values in `[0, N)`, `1 <= N <= 2^64 - 1` | layout of `uint<w>` | layout of `uint<w>` | `0` through `N - 1` | yes |
| `range<T, L, H>` | integer range type over base `T` with values in `[L, H]` | layout of `T` | layout of `T` | `L` through `H` | yes |
| `vector<T, N>` | `N` lanes of lane type `T`, `1 <= N <= 65535` | `N * size(T)` | `align(T)`, capped | lane values | yes |
| `mask<N>` | `N` truth lanes, `1 <= N <= 65535` | `ceil(N/8)` | 1 | `N` mask bits | yes |
| `slice<T>` / `mut slice<T>` | borrowed contiguous view of `T` | `2P` | `align(ptr<0>)` | view record | yes |
| `span` / `mut span` | borrowed byte view | `2P` | `align(ptr<0>)` | view record | yes |
| `owned_span` | owned byte buffer with a release function | `4P` | `align(ptr<0>)` | view record | yes |
| `vec<T>` | owned growable buffer of `T` | `4P` | `align(ptr<0>)` | view record | yes |
| `tuple<T1, ..., Tn>` | positional product | struct layout | struct layout | element values | yes |
| `gc<AS>` | non-linear GC reference in address space `AS` (v1 requires 2) | `P` | `align(ptr<AS>)` | valid or null reference | yes |
| `channel<T>` | non-linear channel handle with non-linear element `T` | `P` | `align(ptr<0>)` | runtime handle | yes |
| `waker` | non-linear wake handle | `P` | `align(ptr<0>)` | runtime handle | yes |
| `module_handle` | non-linear dynamic-loader handle | `P` | `align(ptr<0>)` | runtime handle | yes |
| `exception` | non-linear opaque caught-exception handle | no memory representation | no memory representation | one caught exception | no |
| `poll<T>` | built-in sum `@pending: unit` or `@ready: T` | enum layout | enum layout | pending or ready | yes |
| `channel_result<T>` | built-in sum `@closed: unit` or `@value: T` | enum layout | enum layout | closed or value | yes |
| `ptr<AS>` | opaque pointer in address space AS | target pointer width | target pointer alignment | valid pointer or null | yes |
| `state` | linear memory/effect state token | no memory representation | no memory representation | one linear token | no |
| `region<@r>` | linear state token restricted to region `@r` | no memory representation | no memory representation | one linear token | no |
| `future<R, T>` | linear one-owner future handle with body row `R` and result `T` | no memory representation | no memory representation | one linear token | no |
| `task<R, T>` | linear submitted-task handle with body row `R` and result `T` | no memory representation | no memory representation | one linear token | no |
| `thread<R, T>` | linear thread handle with entry row `R` and result `T` | no memory representation | no memory representation | one linear token | no |
| `cont<A, B>` | linear one-shot continuation expecting `A`, returning `B` | no memory representation | no memory representation | one linear token | no |
| `handler<H>` | linear handler value for closed row `H` | no memory representation | no memory representation | one linear token | no |
| `handler_scope` | linear installed-handler scope token | no memory representation | no memory representation | one linear token | no |
| `cert` | linear verifier certificate token | no memory representation | no memory representation | one linear token | no |
| `unit` | single value with no payload | 0 | 1 | the single unit value | no |
| `never` | uninhabited type | 0 | 1 | no values | no |
| `fn<...>` | function reference | target pointer width | target pointer alignment | code pointer | yes |

`P` is the pointer width of address space 0. `int<N>` and `uint<N>` are
distinct types and are distinct from the closed `iN` spelling of the same
width. Unused high bits of an arbitrary-width integer or mask in memory are
zero on store and must be zero on load. A vector has no inter-lane padding.
`fin<N>` and `range<T, L, H>` check the range on arithmetic, conversion, and
load/store; an out-of-range representation traps T13. A niche enum uses the
least invalid representation of its payload type for the payload-free variant.
The lane types are `i8`, `i16`, `i32`, `i64`, `i128`, `int<N>`, `uint<N>`,
`f16`, `f32`, `f64`, and `f128`; an `i1` lane is written as `mask<N>`.

`AS` is an unsigned integer in `0..255`. Address space 0 is the generic
address space. The standard address space identifiers are:

| AS | Name | Meaning |
| ---: | --- | --- |
| 0 | `generic` | default address space |
| 1 | `stack` | stack-allocated storage |
| 2 | `heap` | heap-allocated storage |
| 3 | `global` | module globals |
| 4 | `function` | function code |
| 5 | `constant` | constant data |
| 6 | `thread_local` | thread-local storage |
| 7 | `device` | device or MMIO space |
| 8..255 | target-defined | declared by the target descriptor |

Every address space used by a module must be declared by its target
descriptor. Address space 0 is always declared. The target descriptor
defines the pointer width, endianness, and legal operations for each
declared address space. Address space 6 is thread-local on hosted ELF64,
Mach-O, PE/COFF, and Wasm profiles; a `ptr<6>`, a `thread_local`
declaration, or a TLS access requires `coda.v1.tls`. A GC reference is
restricted to the heap address space 2 and cannot be converted to or from
an integer or pointer.

### 3.2 Aggregate types

| Constructor | Syntax | Meaning |
| --- | --- | --- |
| struct | `struct { @field: T, ... }` | product with named fields |
| enum | `enum { @variant: T, ... }` | sum with named variants |
| enum niche | `enum niche { @variant: T, ... }` | sum with a niche-encoded payload-free variant |
| array | `array N T` | fixed-length array of `N` elements |
| tuple | `tuple<T1, ..., Tn>` | positional product |
| built-in sum | `poll<T>`, `channel_result<T>` | fixed-variant sums |

Rules:

- Struct field names and enum variant names are identifiers and are
  unique within their aggregate.
- A struct may have zero fields; it is equivalent to `unit` for layout
  and has size 0 and alignment 1.
- An enum must have at least one variant. A variant payload may be
  `unit` for a payload-free variant.
- A niche enum requires exactly one payload-free variant and at least one
  payload-carrying variant; all payload-carrying variants have the same
  payload type `T`, and `T` is `fin<N>`, `range<T, L, H>`, or an
  `int<N>`/`uint<N>` whose width is not a multiple of 8. The tag is omitted;
  the payload-free variant uses the least invalid representation of `T`.
- A tuple has at most 4,096 elements. `tuple<>` is the empty product with
  size 0 and alignment 1. A tuple is structural and uses the struct layout.
- `poll<T>` and `channel_result<T>` use the enum layout and the enum
  instructions with their fixed variant names; they are distinct from every
  user enum and have no niche form.
- An array length `N` is an unsigned 32-bit integer. `N` may be 0; a
  zero-length array has size 0 and alignment 1.
- The layout algorithm is defined in `02-ir-v1/type-system.md`:
  fields are placed in declaration order at the next multiple of their
  alignment; the struct alignment is the maximum field alignment; the
  total size is rounded up to the struct alignment. An enum is laid out
  as a tag followed by a payload union whose size and alignment are the
  maximum of its variants. Padding bytes are unspecified but are not
  poison and are not observable through language-level equality.
- A struct, enum, or array may contain another aggregate or a pointer.
  It may not contain a linear type, `exception`, `never`, `unit`, or
  `multi`. An `exception` in a field or element is V639.
- Recursive aggregate definitions are rejected. Recursion through a
  pointer is represented by an opaque pointer and does not require the
  pointee type in the pointer type.

### 3.3 Function and multiple-result types

A function type is written:

```
fn<cc coda, effects { read }, (state, i32, ptr<0>) -> (i32, state)>
```

- `cc` is one of the calling conventions in section 8.
- `effects` is an effect row from section 4. A closed row is a set of
  built-in tokens, parameterized operation items, and declared operation
  items. A row with a tail variable is effect-polymorphic and requires
  `coda.v1.effect_rows`.
- A function declaration may bind row variables before the parameter list,
  for example `fn @f<e <= { read, write }>(...)`. A row variable is
  universally quantified; an allowance is a closed upper bound.
- The parameter and result lists are ordered.
- If a function has at least one non-region state effect, its first parameter
  is `state` and its last result is `state`. A function with region effects
  has one `region<@r>` parameter and result per region: the global `state`
  first, then the region tokens in declaration order, and on the result side
  the region tokens first, then the global `state` last. A function with only
  region state effects has the region tokens as its state tokens and no
  global `state`.
- Multiple results are a signature-level list. They are not a first-class
  aggregate. A call instruction produces one SSA value per result.
- `multi` is the internal name for a signature result list. It is not a
  first-class type and cannot appear in a struct, enum, array, global,
  or function parameter.
- `fn` types are structural. Two `fn` types are equal only if their row
  binders are alpha-equivalent and their calling convention, effect rows,
  parameter types, and result types are equal. Function types are covariant
  in the effect row and invariant in parameter and result types.
- Function references are values of `fn` type. `addr_of @function`
  produces a function reference. `call_indirect` consumes one.
- A function declaration may carry `requires { "feature", ... }` and
  `unwind ^pad`. `requires` requires `coda.v1.feature_dispatch` and a target
  descriptor `feature_dispatch` of `function`; a call on a target lacking a
  required feature traps T33 at the checked entry. `unwind ^pad` names a
  block entered only by unwinding; it starts with `landingpad` and requires
  `coda.v1.exceptions`.

### 3.4 Type aliases and equality

- `type @name = <type>` defines a transparent alias.
- Type aliases are expanded before equality and layout checks.
- Two types are equal when their expanded forms are structurally equal.
- There are no nominal types in v1. Distinct aliases with the same
  expanded type are interchangeable.
- Type aliases may refer to other aliases in the same module. The alias
  dependency graph must be acyclic. A cycle is rejected with V219.
- A type alias cannot refer to a type that is not defined in the module
  or is not a primitive type. A forward reference is allowed and is
  resolved before checking; a cycle is still rejected.

### 3.5 Linear types

- The linear types are `state`, `cert`, `region<@r>`, `future<R, T>`,
  `task<R, T>`, `thread<R, T>`, `cont<A, B>`, `handler<H>`, and
  `handler_scope`.
- A linear value is defined once and must be used exactly once on every
  execution path that continues.
- A linear value may be a function parameter, a function result, a block
  parameter, an instruction result, or an instruction operand.
- A linear value may not be stored in memory, placed in an aggregate, or
  passed through a global.
- A `state` value may not be duplicated or dropped except by a terminator
  that consumes it (`return`, `trap`, `unreachable`, `diverge`, `fail`,
  `throw`, `resume_unwind`, or a branch that passes it to every successor).
- A `region<@r>` value is a state token restricted to the origins granted to
  region `@r`. It is created by `region_create`, split by `region_split`,
  merged by `region_merge`, and joined by `region_join`; it is thread-local
  and cannot be captured by a future or passed to a thread.
- A `future`, `task`, or `thread` handle is consumed by its owning
  operations. A `cont<A, B>` is consumed exactly once by `resume` or `abort`.
  A `handler<H>` is consumed by `handler_install`; a `handler_scope` is
  consumed by `handler_remove` or implicitly by a state-consuming terminator
  of the current function. A `cont` cannot cross a thread boundary.
- A `cert` value is consumed by `state_split`. It may not be used for any
  other instruction.
- The result of `cert_disjoint` must be consumed by a `state_split` in the
  same block, with no state-consuming or state-producing instruction
  between them. A `cert` passed through a block parameter, branch edge, or
  switch edge is rejected with V606.
- The verifier's linearity rules are defined in
  `03-memory-and-effects/state-tokens-and-linearity.md` and
  `04-verification/static-verifier.md`.

### 3.6 Non-linear handles, references, and built-in sums

- `gc<AS>` is a non-linear GC reference. In v1 `AS` must be the heap address
  space 2. A GC reference cannot be converted to or from an integer or a
  pointer: `ptrtoint`, `inttoptr`, `addrspacecast`, and a non-identity
  `bitcast` are rejected. GC references are roots when they are a global, a
  `gc_root` slot, a live SSA value at a safepoint, a channel buffer, an
  exception object, or a thread-local instance.
- `channel<T>` is a non-linear handle whose element type `T` is first-class
  and non-linear. A linear element is rejected with V637.
- `waker` and `module_handle` are non-linear runtime handles. `exception` is
  a `value` but is not memory-storable; it cannot appear in an aggregate,
  global, or memory access.
- `poll<T>` and `channel_result<T>` are built-in sums with the fixed
  variants of section 3.2. `poll<T>` is `@pending: unit` or `@ready: T`;
  `channel_result<T>` is `@closed: unit` or `@value: T`.
- `handler<H>` requires `H` to be a closed row of explicit operation items;
  a tail variable in `H` is rejected with V633.

## 4. Function effects and pure/state-pure/total terminology

Effect tokens are a closed set of 16 state tokens and 4 control tokens. With
`coda.v1.effect_rows`, a function's effect position is a general row whose
token image is a set of these tokens.

| Effect | Kind | Meaning |
| --- | --- | --- |
| `read` | state | reads memory |
| `write` | state | writes memory |
| `alloc` | state | creates an allocation |
| `free` | state | destroys an allocation |
| `external` | state | calls an external function or observes an external boundary |
| `sync` | state | synchronizes or splits/merges state |
| `atomic` | state | performs an atomic operation or fence |
| `volatile` | state | performs a volatile operation |
| `mmio` | state | performs a memory-mapped device operation |
| `trace` | state | emits an external trace event |
| `blocking` | state | may block the executing thread |
| `async` | state | suspends, resumes, polls, wakes, or cancels a task or future |
| `gc` | state | creates, roots, barriers, or collects a GC origin |
| `region` | state | uses, splits, merges, or joins a state region token |
| `dynamic` | state | resolves, loads, or unloads a dynamic symbol or library |
| `handler` | state | installs, removes, performs, resumes, or aborts an effect handler |
| `trap` | control | can trap |
| `diverge` | control | can diverge or not return |
| `fail` | control | can raise a recoverable failure |
| `throw` | control | can raise an exception and unwind |

Terminology:

- **state-pure**: the effect set contains no state effect. It may contain
  `trap`, `diverge`, `fail`, and `throw`.
- **total**: the effect set contains none of `trap`, `diverge`, `fail`, and
  `throw`.
- **pure**: the effect set is empty.
- Coda's `total` and `pure` are properties of the declared effect set. The
  `trap` effect is syntactic: an instruction with a non-empty Traps column
  contributes `trap` even when the verifier proves the trap unreachable. A
  Lyren total or pure function can therefore lower to a Coda function whose
  declared effect set contains `trap`. Coda does not prove source
  total/pure; the adapter's validation record carries that claim.
- A function with one or more non-region state effects has exactly one
  `state` parameter (first) and exactly one `state` result (last). A function
  with region effects has region tokens as described in section 3.3.
- A function with no state effect has no `state` parameter or result.
- A call to a function with state effects consumes one state operand and
  produces one state result. A call to a state-pure function consumes no
  state and produces no state result.
- A function's declared effect row must cover the effects of every
  instruction and every call in its body. The row's token image is the union
  of the token images of its items. A malformed row is V630, a coverage
  mismatch is V631, and an allowance violation is V632.
- An instruction's state effects are determined by its opcode and
  attributes, as listed in section 5.
- An instruction whose `Traps` column is non-empty contributes the
  `trap` control effect to its containing function's effect set, in
  addition to the state effects listed in its `Effects` column. The
  `trap` effect therefore means that the function may trap, whether by
  an explicit `trap` or `unreachable` terminator or by an implicit trap
  of an instruction.
- A `call`, `call_indirect`, `tailcall`, or `tailcall_indirect`
  contributes the callee's control effects and its effect row after
  instantiation to the caller. The `diverge` effect is contributed only by a
  `diverge` terminator or by a call to a function with the `diverge` effect.
  A `fail`, `throw`, or `resume_unwind` terminator contributes `fail` or
  `throw`. A call to a function with a `fail<T>` or `throw<T>` item
  contributes that item.
- `trap`, `unreachable`, `diverge`, `fail`, `throw`, and `resume_unwind` are
  control effects. They consume the current state if the containing function
  has a state token.
- A pure function has no effects and no state token. A state-pure function
  may trap or diverge but has no state token.
- T19 (`stack_overflow`) and T20 (`fuel_exhausted`) are run-contract
  traps. They are not function effect tokens. A pure or total function
  has no `trap` effect, but a run contract can still stop its execution
  with T19 or T20. The effect set describes the program's declared
  control effects; the run contract describes the bounded execution
  environment.
- The Coda effect row is an over-approximation of runtime operations and
  does not replace source effect-row checking. A row is a finite set of
  built-in tokens, parameterized operation items (`fail<T>`, `throw<T>`,
  `state<@r>`, and declared `@op<T...>`), and an optional tail variable. An
  allowance is a closed upper bound on a tail variable. Row union, subtyping,
  and subtraction for handlers are defined in
  `03-memory-and-effects/effects-and-concurrency.md` section 14. A handler
  subtracts only explicit items; an operation hidden in a tail variable
  cannot be subtracted. A function type is covariant in its effect row. The
  adapter records the source row and the Coda row.

## 5. Instruction set

The following is the complete v1 instruction set. Opcodes 0 through 101 are
the core instructions of sections 5.1 through 5.8; opcodes 102 through 226
are the v1 feature instructions of sections 5.9 through 5.16; opcodes 227
through 229 are the terminators `fail`, `throw`, and `resume_unwind`. The
"Results" column lists SSA result types; a dash means no result. A result
list in parentheses is a multi-result instruction. "State" in the operands
column means the instruction consumes a state token and produces a new state
token in its results. Every instruction has the following general form:

```
%r1, %r2 = mnemonic <type-or-attribute-operands> <value-operands>
```

### 5.1 Constants, addresses, and values

| Mnemonic | Operands | Results | Effects | Traps | Notes |
| --- | --- | --- | --- | --- | --- |
| `const` | type, literal | T | none | none | integer, float, or `null` pointer |
| `addr_of` | `@symbol` | `ptr<AS>` or `fn<...>` | none | none | symbol must be a global or function |
| `select` | `i1`, T, T | T | none | none | T is a first-class non-linear type |
| `bitcast` | T, value | T2 | none | none | same size; legal source/destination pairs in 5.5 |

### 5.2 Integer arithmetic and bit operations

All integer instructions operate on `i1`, `i8`, `i16`, `i32`, `i64`, or
`i128`, with both operands of the same type unless stated otherwise.

| Mnemonic | Operands | Results | Effects | Traps | Semantics |
| --- | --- | --- | --- | --- | --- |
| `add` | T, T | T | none | none | wrapping modulo 2^width |
| `sub` | T, T | T | none | none | wrapping modulo 2^width |
| `mul` | T, T | T | none | none | wrapping modulo 2^width |
| `udiv` | T, T | T | none | T1 | unsigned division; divisor 0 traps |
| `sdiv` | T, T | T | none | T1, T2 | signed division; divisor 0 or INT_MIN / -1 traps |
| `urem` | T, T | T | none | T1 | unsigned remainder; divisor 0 traps |
| `srem` | T, T | T | none | T1, T2 | signed remainder; divisor 0 or INT_MIN / -1 traps |
| `shl` | T, T | T | none | T3 | shift count must be < width; result wraps |
| `lshr` | T, T | T | none | T3 | logical right shift; count < width |
| `ashr` | T, T | T | none | T3 | arithmetic right shift; count < width |
| `rotl` | T, T | T | none | none | rotate left; count modulo width |
| `rotr` | T, T | T | none | none | rotate right; count modulo width |
| `and` | T, T | T | none | none | bitwise AND |
| `or` | T, T | T | none | none | bitwise OR |
| `xor` | T, T | T | none | none | bitwise XOR |
| `not` | T | T | none | none | bitwise complement |
| `ctlz` | T | T | none | none | count leading zeros; zero input returns width |
| `cttz` | T | T | none | none | count trailing zeros; zero input returns width |
| `ctpop` | T | T | none | none | population count |
| `bitreverse` | T | T | none | none | reverse all bits |
| `bswap` | T | T | none | none | byte swap; T must have width 8, 16, 32, 64, or 128 |
| `umin` | T, T | T | none | none | unsigned minimum |
| `umax` | T, T | T | none | none | unsigned maximum |
| `smin` | T, T | T | none | none | signed minimum |
| `smax` | T, T | T | none | none | signed maximum |
| `uadd_with_overflow` | T, T | `(T, i1)` | none | none | unsigned wrapping result and overflow flag |
| `sadd_with_overflow` | T, T | `(T, i1)` | none | none | signed wrapping result and overflow flag |
| `usub_with_overflow` | T, T | `(T, i1)` | none | none | unsigned wrapping result and overflow flag |
| `ssub_with_overflow` | T, T | `(T, i1)` | none | none | signed wrapping result and overflow flag |
| `umul_with_overflow` | T, T | `(T, i1)` | none | none | unsigned wrapping result and overflow flag |
| `smul_with_overflow` | T, T | `(T, i1)` | none | none | signed wrapping result and overflow flag |
| `icmp` | predicate, T, T | `i1` | none | none | predicates in 5.4 |
| `select` | `i1`, T, T | T | none | none | listed in 5.1 |

### 5.3 Floating-point arithmetic and conversion

All floating-point instructions operate on `f16`, `f32`, or `f64`, with
both operands of the same type unless stated otherwise. All operations
use IEEE 754 semantics with round-to-nearest-even. NaNs are not
canonicalized. Fast-math flags do not exist in v1.

| Mnemonic | Operands | Results | Effects | Traps | Semantics |
| --- | --- | --- | --- | --- | --- |
| `fadd` | T, T | T | none | none | IEEE addition |
| `fsub` | T, T | T | none | none | IEEE subtraction |
| `fmul` | T, T | T | none | none | IEEE multiplication |
| `fdiv` | T, T | T | none | none | IEEE division |
| `frem` | T, T | T | none | none | IEEE remainder |
| `fneg` | T | T | none | none | sign-bit negation |
| `fabs` | T | T | none | none | absolute value |
| `copysign` | T, T | T | none | none | magnitude of first, sign of second |
| `fma` | T, T, T | T | none | none | fused multiply-add |
| `fsqrt` | T | T | none | none | IEEE square root |
| `fceil` | T | T | none | none | IEEE ceiling |
| `ffloor` | T | T | none | none | IEEE floor |
| `ftrunc` | T | T | none | none | IEEE truncation toward zero |
| `froundeven` | T | T | none | none | IEEE round to nearest-even |
| `fcmp` | predicate, T, T | `i1` | none | none | predicates in 5.4 |
| `fptrunc` | T2, T1 | T1 | none | none | T2 is a wider float; T1 is narrower |
| `fpext` | T1, T2 | T2 | none | none | T1 is a narrower float; T2 is wider |
| `fptoui` | T, integer | integer | none | T13 | out-of-range or NaN traps |
| `fptosi` | T, integer | integer | none | T13 | out-of-range or NaN traps |
| `uitofp` | integer, T | T | none | none | exact conversion or round-to-nearest-even |
| `sitofp` | integer, T | T | none | none | exact conversion or round-to-nearest-even |

### 5.4 Comparison predicates

`icmp` predicates:

`eq`, `ne`, `ult`, `ule`, `ugt`, `uge`, `slt`, `sle`, `sgt`, `sge`.

For `i1` and other integers, all ten predicates are legal. For pointer
comparison, only `eq` and `ne` are legal. A pointer ordering comparison
is rejected with V507.

`fcmp` predicates:

`oeq`, `one`, `olt`, `ole`, `ogt`, `oge`, `ord`, `uno`, `ueq`, `une`,
`ult`, `ule`, `ugt`, `uge`.

The `o` predicates are false for NaN; the `u` predicates are true for
NaN; `ord` is true when neither operand is NaN; `uno` is true when
either operand is NaN.

### 5.5 Conversions

| Mnemonic | Operands | Results | Conditions | Traps |
| --- | --- | --- | --- | --- |
| `trunc` | larger integer, smaller integer | smaller integer | source wider than destination | none |
| `zext` | smaller integer, larger integer | larger integer | destination wider | none |
| `sext` | smaller integer, larger integer | larger integer | destination wider | none |
| `fptrunc` | wider float, narrower float | narrower float | source wider | none |
| `fpext` | narrower float, wider float | wider float | destination wider | none |
| `fptoui` | float, integer | integer | float to unsigned integer | T13 |
| `fptosi` | float, integer | integer | float to signed integer | T13 |
| `uitofp` | integer, float | float | unsigned integer to float | none |
| `sitofp` | integer, float | float | signed integer to float | none |
| `bitcast` | T, T2 | T2 | same size; legal pairs below | none |
| `ptrtoint` | `ptr<AS>`, integer | integer | pointer width equals integer width | none |
| `inttoptr` | integer, `ptr<AS>` | `ptr<AS>` | pointer width equals integer width | none |
| `addrspacecast` | `ptr<AS1>`, `ptr<AS2>` | `ptr<AS2>` | both address spaces declared; target allows the cast | T8 |
| `ptr_add` | `ptr<AS>`, `i64` | `ptr<AS>` | offset is signed bytes | T2, T4 |
| `ptr_sub` | `ptr<AS>`, `i64` | `ptr<AS>` | offset is signed bytes | T2, T4 |
| `ptr_diff` | `ptr<AS>`, `ptr<AS>` | `i64` | both pointers have the same live origin | T8 |

`bitcast` legal pairs:

- integer of width N to integer of width N (identity bitcast);
- `f16` to `i16` and back;
- `f32` to `i32` and back;
- `f64` to `i64` and back;
- `ptr<AS>` to `ptr<AS>` (identity);
- `fn<...>` to `ptr<AS>` and back when the target uses a function
  address space; the target descriptor must declare the mapping.

A `bitcast` that changes size, a pointer bitcast across address spaces,
or a bitcast involving `state`, `cert`, `never`, or `unit` is rejected.

### 5.6 Aggregate operations

| Mnemonic | Operands | Results | Effects | Traps | Semantics |
| --- | --- | --- | --- | --- | --- |
| `struct_make` | type, fields | struct type | none | none | construct a struct value |
| `struct_extract` | type, value, field | field type | none | none | read a field |
| `struct_insert` | type, value, field, field value | struct type | none | none | replace a field |
| `array_make` | array type, elements | array type | none | none | construct an array value |
| `array_extract` | array type, value, integer literal | element type | none | none | constant index; index must be < N |
| `array_insert` | array type, value, integer literal, element | array type | none | none | constant index; index must be < N |
| `enum_make` | enum type, variant, payload | enum type | none | none | construct an enum value |
| `enum_tag` | enum type, value | `i32` | none | none | zero-based variant index |
| `enum_payload` | enum type, value, variant | payload type | none | T12 | traps if the current tag is not the requested variant |

`array_make` and `array_insert` take exactly `N` elements for an array
of length `N`. `array_extract` and `array_insert` use an integer literal
index, not a dynamic SSA value. Dynamic indexing is performed through a
pointer obtained by `ptr_add` on the array's memory address.

### 5.7 Memory operations

Every memory operation in this section consumes exactly one `state`
operand and produces exactly one `state` result, except `cert_disjoint`,
`state_split`, `state_split_sync`, and `state_merge` as noted.

| Mnemonic | Operands | Results | Effects | Traps | Semantics |
| --- | --- | --- | --- | --- | --- |
| `alloc` | result pointer type, `i64` size, align literal, kind, state | `(ptr<AS>, state)` | `alloc` | T2, T4, T6, T18 | allocate a fresh origin; size > 0; align power of two; kind in 5.7.1 |
| `free` | pointer, state | state | `free` | T8, T10, T11, T6 | destroy the matching allocation; `free(null)` is T11, and invalid or double free traps |
| `load` | type, pointer, align literal, state, optional `volatile`/`mmio` | `(T, state)` | `read` plus `volatile`/`mmio` if set | T4, T5, T6, T7, T8, T9, T12, T13, T16 | checked load; uninitialized/out-of-bounds/alignment/permission and invalid-representation traps |
| `store` | type, value, pointer, align literal, state, optional `volatile`/`mmio` | state | `write` plus `volatile`/`mmio` if set | T4, T5, T6, T8, T9, T13, T16 | checked store; value must be encodable |
| `copy` | dest pointer, source pointer, `i64` length, align literal, overlap literal, state | state | `read`, `write` | T4, T5, T6, T7, T8, T9, T21 | copy bytes; overlap false traps on overlap |
| `fill` | dest pointer, `i8` byte, `i64` length, align literal, state | state | `write` | T4, T5, T6, T8, T9 | fill bytes |
| `atomic_load` | type, pointer, ordering, align literal, state | `(T, state)` | `atomic`, `read` | T4, T5, T6, T8, T9, T14 | atomic load; T is i8/i16/i32/i64/i128 or ptr |
| `atomic_store` | type, value, pointer, ordering, align literal, state | state | `atomic`, `write` | T4, T5, T6, T8, T9, T14 | atomic store; same T set |
| `atomic_rmw` | operation, type, value, pointer, ordering, align literal, state | `(T, state)` | `atomic`, `read`, `write` | T4, T5, T6, T8, T9, T14 | atomic read-modify-write; operations in 5.7.2 |
| `cmpxchg` | type, expected, replacement, pointer, success ordering, failure ordering, align literal, state | `(T, i1, state)` | `atomic`, `read`, `write` | T4, T5, T6, T8, T9, T14 | compare-and-swap; returns old value and success flag |
| `fence` | ordering, state | state | `atomic`, `sync` | none | memory fence |
| `trace` | event id literal, state | state | `trace` | none | emit an external trace event |
| `cert_disjoint` | pointer a, `i64` length a, pointer b, `i64` length b | `cert` | none | none | produce a disjointness certificate; verifier checks it |
| `state_split` | state, cert | `(state, state)` | `sync` | none | split state after a verified disjointness certificate; partition `write`, `atomic`, `volatile`, and `mmio` grants by the certified ranges and duplicate `read` grants; no runtime trap |
| `state_split_sync` | state, sync symbol | `(state, state)` | `sync` | T15 | split state under a declared synchronization protocol; both results inherit the input grants; T15 is only a violation of the protocol the interpreter models |
| `state_merge` | state a, state b | state | `sync` | T15 | merge two states; union the grants of a matching split or sync; a control-flow join intersects; identical grants merge idempotently; non-identical overlapping grants are V606/T15 |

#### 5.7.1 Allocation kinds

`alloc` kind is one of:

- `heap`: an explicit heap allocation; `free` is required.
- `arena`: an allocation from a caller-provided arena; `free` is
  required to release the arena-owned object. The arena context is
  created, selected, and reset by an external runtime contract, not by a
  core opcode.
- `stack`: an allocation with automatic lifetime ending at function
  return; `free` on a stack allocation is rejected. A lexical-scope stack
  value is lowered by function outlining or by an explicit `free` of a
  heap or arena allocation.

The target descriptor may restrict which address spaces support which
allocation kinds. An allocation in an address space that does not support
the kind is rejected with V607 or V706.

#### 5.7.2 Atomic read-modify-write operations

`atomic_rmw` operations are:

`add`, `sub`, `and`, `or`, `xor`, `xchg`, `min`, `max`, `umin`, `umax`.

`add`, `sub`, `and`, `or`, `xor`, `min`, `max`, `umin`, `umax` operate
on `i8`, `i16`, `i32`, `i64`, and `i128`. `xchg` operates on those
integer types and on `ptr<AS>`. `min`, `max`, `umin`, `umax` have the
signed or unsigned interpretation named by the operation. All atomic
operations require an address aligned to the access size.

#### 5.7.3 Memory model summary

Authority is a set of grants. A grant is a triple
`(origin, [lo, hi), atom)`, where the atom is `read`, `write`, `atomic`,
`volatile`, `mmio`, or `execute`. The state token carries the current
grant set. The initial authority covers the whole origin range:

| Origin kind | Initial authority |
| --- | --- |
| `heap`, `arena`, `stack` | `read`, `write`, `atomic`, `volatile` |
| mutable `global` | `read`, `write`, `atomic`, `volatile` |
| `constant` global and constant data | `read` |
| function code | `execute` |
| `thread_local` | `read`, `write`, `atomic`, `volatile` |
| external mapping | the authority declared by the external contract |
| device mapping | `mmio`, the access direction, and `volatile` when the device contract declares volatile access |

The memory profile's `allow_atomics` and `allow_volatile` flags still
control whether the `atomic` and `volatile` effects are permitted; the
initial grant does not replace the profile check.

`state_split` partitions the `write`, `atomic`, `volatile`, and `mmio`
grants of the input state according to the two certified ranges. For each
such grant, the first result receives the part that intersects the first
certified range and the second result receives the remainder; the parts
are disjoint and their union is the original grant. `read` grants may be
duplicated. `state_split_sync` keeps the input grants in both results
under the declared protocol. `state_merge` of the two results of a
matching split or sync produces the union of the grant sets; identical
grants merge idempotently, and overlapping grants that are not the same
grant are rejected with V606 and trap with T15 if reached at run time. A
control-flow join intersects the grant sets of the incoming edges.
Neither a merge nor a join can mint authority.

`state_split` has no runtime trap: its certificate is a static proof with
no runtime representation. `state_split_sync` traps with T15 only when
the reference interpreter observes a violation of the protocol it models;
a run that depends on an unmodeled protocol is
`Inconclusive(unsupported_model)`. `cert_disjoint` is a runtime
disjointness certificate over live origins and ranges, not a source proof
term.

`free` requires a `write` grant over the full extent and the owner
capability; there is no `free` permission atom. `free(null)` is T11.

### 5.8 Control instructions

Terminators are listed in section 6. Non-terminator control instructions
are:

| Mnemonic | Operands | Results | Effects | Traps | Semantics |
| --- | --- | --- | --- | --- | --- |
| `call` | callee symbol, arguments | callee results | callee effects | callee traps | direct call |
| `call_indirect` | function reference, arguments | callee results | callee effects | callee traps, T13, T8 | indirect call; signature must match |

`call` and `call_indirect` are ordinary instructions. They may return
multiple values. A call to a function with state effects consumes one
state argument and produces one state result, in the positions fixed by
the signature.

### 5.9 Wide, `f128`, and range instructions

The integer, bit, comparison, overflow-result, and conversion instructions
of sections 5.2 through 5.5 accept `int<N>` and `uint<N>` for every width
from 1 through 65,535. `int<N>` and `uint<N>` fix the signedness of the
signed predicates and signed division forms. `f128` is accepted by every
floating-point instruction and conversion that accepts `f16`, `f32`, or
`f64`. `fin<N>` and `range<T, L, H>` are accepted by the integer
arithmetic, comparison, and conversion instructions with checked range
semantics: an out-of-range result traps T2, a range conversion traps T13,
and an invalid range representation on load or store traps T13. A
floating-point arithmetic, comparison, or conversion instruction may carry
the optional `fast { nnan, ninf, nsz, arcp, contract, reassoc, afn }`
attribute when `coda.v1.fastmath` is declared. Two instructions are new:

| Opcode | Mnemonic | Operands and results | Effects | Traps |
| ---: | --- | --- | --- | --- |
| 193 | `range_from_int` | range type, base value -> range value | none | T13 |
| 194 | `range_to_int` | range type, range value -> base value | none | none |

### 5.10 Vector and mask instructions

The vector and mask types of section 3.1 are operated on only by the
instructions below and the vector memory instructions. A lane index is a
static lane index where the instruction takes one; a dynamic lane index is
not part of v1. A floating-point vector instruction may carry the fast-math
attribute. The lane count is 1 through 65,535 and the total vector bit
width is at most 65,536.

| Opcode | Mnemonic | Operands and results | Effects | Traps |
| ---: | --- | --- | --- | --- |
| 156 | `v_splat` | vector type, lane value -> vector | none | none |
| 157 | `v_load` | vector type, pointer, state -> vector, state | `read` | T4, T5, T7, T8, T9 |
| 158 | `v_store` | vector type, vector, pointer, state -> state | `write` | T4, T5, T6, T8, T9 |
| 159 | `v_load_unaligned` | as `v_load`, alignment 1 | `read` | T4, T7, T8, T9 |
| 160 | `v_store_unaligned` | as `v_store`, alignment 1 | `write` | T4, T6, T8, T9 |
| 161 | `v_load_masked` | vector type, mask, pointer, state -> vector, state | `read` | T4, T5, T7, T8, T9 |
| 162 | `v_store_tail` | vector type, vector, pointer, count, state -> state | `write` | T4, T5, T6, T8, T9 |
| 163 | `v_mask_from_count` | lane count, count -> mask | none | T4 |
| 164-173 | `v_eq`, `v_ne`, `v_lt`, `v_le`, `v_gt`, `v_ge`, `v_ult`, `v_ule`, `v_ugt`, `v_uge` | vector type, vector, vector -> mask | none | none |
| 174 | `v_select` | vector type, mask, vector, vector -> vector | none | none |
| 175 | `v_count_true` | mask -> `i64` | none | none |
| 176-177 | `v_any`, `v_all` | mask -> `i1` | none | none |
| 178-183 | `v_add`, `v_sub`, `v_mul`, `v_and`, `v_or`, `v_xor` | vector type, vector, vector -> vector | none | none |
| 184 | `v_shuffle` | vector type, vector, vector, static indices -> vector | none | none |
| 185 | `v_reduce` | reduction operation, lane type, vector -> lane | none | none |
| 186 | `v_cast` | conversion kind, source and destination vector types, vector -> vector | none | T13 |
| 187-188 | `v_lane_extract`, `v_lane_insert` | vector type, vector, static index, optional lane -> lane or vector | none | none |
| 189-192 | `mask_and`, `mask_or`, `mask_xor`, `mask_not` | mask, mask (or mask) -> mask | none | none |

The reduction operations are `add`, `mul`, `and`, `or`, `xor`, `min`, and
`max`. A reduction folds lanes in increasing index order with one rounding
after each step and does not reassociate or fuse unless the instruction
carries the fast-math attribute. The vector conversion kinds are the kinds of
section 5.5. `v_cast` that narrows and can trap traps T13 before producing
any result.

### 5.11 View, collection, and tuple instructions

The view and collection types of section 3.1 are first-class. `slice<T>`,
`span`, and `owned_span` are read-only unless the type is `mut`. The pure
view instructions have no state operand and no effect; the owned-buffer
operations consume and produce the state.

| Opcode | Mnemonic | Operands and results | Effects | Traps |
| ---: | --- | --- | --- | --- |
| 195 | `slice_make` | slice type, `ptr<0>`, `i64` -> slice | none | T4 |
| 196 | `slice_len` | slice -> `i64` | none | none |
| 197 | `slice_addr` | slice -> `ptr<0>` | none | none |
| 198 | `slice_sub` | slice type, slice, start, length -> slice | none | T4 |
| 199 | `slice_load` | element type, slice, index, state -> element, state | `read` | T4, T5, T7, T8, T9, T13 |
| 200 | `slice_store` | element type, mutable slice, index, value, state -> state | `write` | T4, T5, T6, T8, T9 |
| 201 | `span_make` | span type, `ptr<0>`, `i64` -> span | none | T4 |
| 202 | `span_len` | span -> `i64` | none | none |
| 203 | `span_addr` | span -> `ptr<0>` | none | none |
| 204 | `span_sub` | span type, span, offset, length -> span | none | T4 |
| 205 | `span_load` | element type, span, byte offset, state -> element, state | `read` | T4, T5, T7, T8, T9, T13 |
| 206 | `span_store` | element type, mutable span, byte offset, value, state -> state | `write` | T4, T5, T6, T8, T9 |
| 207 | `vec_new` | vec type, capacity, state -> vec, state | `alloc` | T18 |
| 208 | `vec_release` | vec type, vec, state -> state | `free` | T11, T18 |
| 209 | `vec_len` | vec -> `i64` | none | none |
| 210 | `vec_capacity` | vec -> `i64` | none | none |
| 211 | `vec_data` | vec -> `ptr<2>` | none | none |
| 212 | `vec_reserve` | vec type, vec, new capacity, state -> vec, state | `alloc` | T18 |
| 213 | `vec_push` | vec type, vec, element, state -> vec, state | `alloc` | T18 |
| 214 | `vec_pop` | vec type, vec, state -> element, state | none | T4 |
| 215 | `vec_clear` | vec type, vec, state -> state | none | none |
| 216 | `vec_truncate` | vec type, vec, new length, state -> state | none | T4 |
| 217 | `vec_slice` | vec type, vec, start, length -> slice | none | T4 |
| 218 | `vec_slice_mut` | vec type, vec, start, length -> mutable slice | none | T4 |
| 219 | `owned_span_release` | owned span, state -> state | `free` | T11, T18 |
| 220 | `owned_span_len` | owned span -> `i64` | none | none |
| 221 | `owned_span_addr` | owned span -> `ptr<0>` | none | none |
| 222 | `owned_span_slice` | owned span -> mutable span | none | none |
| 223 | `tuple_make` | tuple type, elements -> tuple | none | none |
| 224 | `tuple_extract` | tuple type, tuple, index -> element | none | none |
| 225 | `tuple_insert` | tuple type, tuple, index, element -> tuple | none | none |
| 226 | `view_read` | read-only view type, mutable view -> view | none | none |

### 5.12 Thread, channel, blocking, and TLS instructions

The state token is per thread. A thread's state is created by
`state_split`/`state_split_sync` and passed to `thread_spawn`; a join, await,
or race merges the child state. Address space 6 is thread-local.

| Opcode | Mnemonic | Operands and results | Effects | Traps |
| ---: | --- | --- | --- | --- |
| 102 | `thread_spawn` | entry function, child state, state -> thread handle, state | `sync`, `alloc` | T18, T24 |
| 103 | `thread_join` | thread handle, state -> result, state | `sync`, `blocking`, child row | T15, T24, child traps |
| 104 | `thread_await` | thread handle, state -> result, state | `sync`, `blocking`, `async`, child row | T15, T24, child traps |
| 105 | `thread_race` | two thread handles, state -> result, state | `sync`, `blocking`, both child rows | T15, T24, both child traps |
| 106 | `thread_detach` | thread handle, state -> state | `sync` | T24 |
| 107 | `thread_yield` | state -> state | `sync` | none |
| 108 | `blocking_point` | state -> state | `blocking` | none |
| 109 | `channel_new` | capacity, state -> channel, state | `alloc`, `sync` | T18, T25 |
| 110 | `channel_send` | channel, value, state -> state | `sync`, `blocking` | T25 |
| 111 | `channel_try_send` | channel, value, state -> flag, state | `sync` | T25 |
| 112 | `channel_recv` | channel, state -> channel result, state | `sync`, `blocking` | T25 |
| 113 | `channel_try_recv` | channel, state -> channel result, state | `sync` | T25 |
| 114 | `channel_close` | channel, state -> state | `sync` | T25 |
| 154 | `tls_get` | thread-local symbol, state -> `ptr<6>`, state | `read` | T8, T6 |
| 155 | `tls_set` | thread-local symbol, value, state -> state | `write` | T8, T6, T13 |

A send happens-before the corresponding receive. A blocking send, receive,
join, await, race, or `blocking_point` contributes `blocking`; a `no_block`
allowance rejects a blocking call. A channel element type must be
first-class and non-linear.

### 5.13 Async, future, task, and cancellation instructions

`future<R, T>` is a one-owner linear handle; `future_poll` consumes and
returns it and passes the state through the body. `suspend` is the
suspension point; no linear value other than the state may be live across
it. Cancellation commits at a suspension point or `cancel_checkpoint` and
runs cleanup in reverse acquisition order.

| Opcode | Mnemonic | Operands and results | Effects | Traps |
| ---: | --- | --- | --- | --- |
| 115 | `future_new` | body function, captured non-linear arguments, state -> future, state | `alloc`, `async` | T18, T26 |
| 116 | `future_poll` | future, waker, state -> poll, future, state | `async`, body row | body traps, T26 |
| 117 | `future_take` | future, state -> result, state | `async` | T26 |
| 118 | `future_waker` | future, state -> waker, state | `async` | none |
| 119 | `wake` | waker, state -> state | `async` | none |
| 120 | `future_cancel` | future, state -> flag, state | `async` | T26 |
| 121 | `future_drop` | future, state -> state | `async` | T26 |
| 122 | `future_submit` | future, state -> task, state | `async`, `sync`, `alloc` | T18, T26 |
| 123 | `task_await` | task, state -> result, state | `async`, `blocking`, task row | task traps, T26 |
| 124 | `task_cancel` | task, state -> flag, state | `async` | T26 |
| 125 | `task_drop` | task, state -> state | `async` | T26 |
| 126 | `suspend` | state -> state | `async` | none |
| 127 | `cancel_checkpoint` | state -> state | `async` | none |

### 5.14 Handler, failure, and exception instructions

`handler<H>` is a linear handler value for a closed row `H`.
`handler_install` consumes it and returns a linear `handler_scope`;
`handler_remove` consumes the scope and runs cleanup. `perform` invokes the
nearest handler with the operation arguments and a one-shot
`cont<A, B>`. `fail<T>` is a recoverable control operation; `try`
discharges it. `throw` and `try_exc` are the exception mechanism.
`resume_unwind` resumes an unwind from a landing pad.

| Opcode | Mnemonic | Operands and results | Effects | Traps |
| ---: | --- | --- | --- | --- |
| 128 | `handler_new` | handler implementation -> handler | none | none |
| 129 | `handler_install` | handler, state -> handler scope, state | `handler` | none |
| 130 | `handler_remove` | handler scope, state -> state | `handler` | cleanup control effects |
| 131 | `perform` | operation, arguments, state -> results, state | `handler`, operation item | T28 |
| 132 | `resume` | continuation, value, state -> results, state | `handler` | T27 |
| 133 | `abort` | continuation, value, state -> results, state | `handler` | T27 |
| 134 | `try` | callee, arguments, failure handler, state -> results, state | residual callee row, handler row | residual callee traps, handler traps |
| 135 | `try_exc` | callee, arguments, exception handler, state -> results, state | residual callee row, handler row | residual callee traps, handler traps, T29 |
| 136 | `exception_tag` | exception -> `i32` | none | T29 |
| 137 | `exception_payload` | type, exception -> payload | none | T29 |
| 138 | `landingpad` | state -> exception, state | none | none |
| 227 | `fail` (terminator) | type, value, optional state | `fail` | none |
| 228 | `throw` (terminator) | exception tag, value, optional state | `throw` | none |
| 229 | `resume_unwind` (terminator) | exception, optional state | `throw` | none |

A `perform` with no installed handler and no matching residual row traps
T28. A continuation used after its handler is removed traps T27. A clause
must consume its continuation exactly once (V634). `landingpad` is only the
entry of a handler function or a function-level `unwind ^pad` block. A
function-level pad runs cleanup and ends with `resume_unwind` or a normal
return. An exception object is owned by the unwinding runtime for the
dynamic extent of the catching handler; an uncaught exception and an
uncaught failure are distinct termination outcomes, not T-codes.

### 5.15 Recoverable allocation, GC, and state region instructions

`alloc` remains terminal on exhaustion (T18); `alloc_try` returns a success
flag and does not trap T18. GC references are non-linear and are rooted and
barriered explicitly. A region token is a linear state token restricted to
the region's origins.

| Opcode | Mnemonic | Operands and results | Effects | Traps |
| ---: | --- | --- | --- | --- |
| 143 | `alloc_try` | result pointer type, size, align, kind, state -> pointer, flag, state | `alloc` | T2, T4, T6 |
| 144 | `gc_alloc` | gc type, size, align, state -> gc reference, state | `alloc`, `gc` | T2, T4, T6, T18 |
| 145 | `gc_root` | stack slot, state -> state | `gc` | T8, T6 |
| 146 | `gc_unroot` | stack slot, state -> state | `gc` | T8, T6 |
| 147 | `gc_barrier` | GC object, GC reference, state -> state | `gc` | T30 |
| 148 | `gc_collect` | state -> state | `gc` | none |
| 149 | `gc_safepoint` | state -> state | `gc` | none |
| 150 | `region_create` | region, pointer, length, state -> region token, state | `region` | T4, T8 |
| 151 | `region_split` | region token, certificate -> two region tokens | `region`, `sync` | none |
| 152 | `region_merge` | two region tokens -> region token | `region`, `sync` | T15 |
| 153 | `region_join` | region token, state -> state | `region` | T15 |

`gc_barrier` is required after a GC-reference store into a GC origin in the
same block with no intervening safepoint. A collection requires all threads
to reach a safepoint or be stopped. A collected origin traps T8 on use. A
region access outside the region is V612 or V641. A local region effect is
discharged when its token is created and joined within one function.

### 5.16 Dynamic linking, feature dispatch, and core debug

`dynamic_load`, `dynamic_resolve`, and `dynamic_unload` have the `dynamic`
and `external` effects and trap T32. A resolved symbol is an external
origin declared by the loader contract. `feature_test` is pure and returns
`i1`. Core debug records have no effect, no instruction, and no trap; they
are declared in section 9 and checked with V644.

| Opcode | Mnemonic | Operands and results | Effects | Traps |
| ---: | --- | --- | --- | --- |
| 139 | `dynamic_load` | library, state -> module handle, state | `dynamic`, `external` | T32 |
| 140 | `dynamic_resolve` | module handle, symbol, state -> pointer, state | `dynamic`, `external` | T32 |
| 141 | `dynamic_unload` | module handle, state -> state | `dynamic`, `external` | T32 |
| 142 | `feature_test` | feature -> `i1` | none | none |

## 6. Terminators

Every basic block ends with exactly one terminator. The following is the
complete terminator set:

| Terminator | Syntax | Effects | Traps | Semantics |
| --- | --- | --- | --- | --- |
| `br` | `br %cond, ^then(args), ^else(args)` | none | none | conditional branch; `%cond` is `i1`; only the selected edge executes |
| `jmp` | `jmp ^target(args)` | none | none | unconditional branch |
| `switch` | `switch iN %v, default ^d(args), case C1 ^a(args), ...` | none | none | switch on an integer; cases are unique constants; default is required |
| `return` | `return args` | none | none | return values matching the function signature |
| `trap` | `trap T<code>, state %s` or `trap T<code>` | `trap` | T<code> | unconditional trap; consumes state if present |
| `unreachable` | `unreachable, state %s` or `unreachable` | `trap` | T0 | always traps with T0; consumes state if present |
| `diverge` | `diverge, state %s` or `diverge` | `diverge` | none | never returns; consumes state if present |
| `tailcall` | `tailcall @callee(args)` | callee effects | callee traps | tail call; no state or results after the terminator |
| `tailcall_indirect` | `tailcall_indirect %fn(args)` | callee effects | callee traps, T8, T13 | indirect tail call; signature must match |
| `fail` | `fail T, %value, state %s` or `fail T, %value` | `fail` | none | raise a recoverable failure of type `T`; consumes state if present |
| `throw` | `throw @tag, %value, state %s` or `throw @tag, %value` | `throw` | none | raise an exception of the declared tag; consumes state if present |
| `resume_unwind` | `resume_unwind %e, state %s` or `resume_unwind %e` | `throw` | none | resume an unwind from a landing pad; consumes state if present |

Branch and switch edge arguments are matched by position against the
successor's block parameters. All edge operands are evaluated
simultaneously before any successor block parameter is assigned. A
branch that carries a state token passes it to every successor edge
exclusively; the verifier treats the two edge uses as mutually exclusive
uses of one linear state. The state is not duplicated at run time.

## 7. Trap codes

Trap codes are a closed set. The verifier checks the code is listed. The
runtime maps each trap to observable termination with the same code. A
trap occurs before any mutation caused by the trapping instruction.

| Code | Name | Meaning |
| --- | --- | --- |
| T0 | `unreachable` | executed an unreachable terminator |
| T1 | `div_zero` | integer division or remainder by zero |
| T2 | `overflow` | signed division overflow, pointer arithmetic overflow, allocation size overflow |
| T3 | `shift_range` | shift amount is at least the integer width |
| T4 | `bounds` | access outside the live allocation or out of bounds |
| T5 | `alignment` | access alignment is less than required |
| T6 | `permission` | access lacks the required permission |
| T7 | `uninitialized` | access reads an uninitialized byte |
| T8 | `invalid_pointer` | pointer has no live origin or is invalid for the access |
| T9 | `null_deref` | null pointer dereference |
| T10 | `double_free` | free of an already-freed allocation |
| T11 | `invalid_free` | free of null or of a pointer that is not an allocation owner |
| T12 | `invalid_enum` | enum payload extraction with the wrong tag |
| T13 | `invalid_conversion` | out-of-range or NaN numeric conversion; unencodable value |
| T14 | `atomic_violation` | invalid atomic ordering, type, or operation at run time |
| T15 | `sync_violation` | violation of a modeled synchronization protocol, or a merge of overlapping grants that are not the same grant |
| T16 | `mmio_fault` | MMIO or volatile access fault |
| T17 | `external_failure` | external call reported failure |
| T18 | `resource_exhausted` | allocation, arena, or resource budget exhausted |
| T19 | `stack_overflow` | native stack limit exceeded |
| T20 | `fuel_exhausted` | bounded execution fuel exhausted |
| T21 | `overlap` | copy with `overlap false` observed overlapping ranges |
| T22 | `invalid_operation` | operation not valid for the target or value |
| T23 | `invalid_state` | invalid state token use at run time, not a `state_split` certificate mismatch |
| T24 | `thread_error` | invalid thread handle or thread operation |
| T25 | `channel_error` | invalid channel operation, including a send on a closed channel |
| T26 | `future_error` | invalid future or task operation, including take or await on a non-ready handle |
| T27 | `continuation_error` | invalid continuation operation, including use after handler removal |
| T28 | `unhandled_operation` | a `perform` has no installed handler |
| T29 | `exception_error` | invalid exception handle or malformed exception operation |
| T30 | `invalid_gc_operation` | invalid GC operation, including a barrier on a non-GC origin |
| T31 | `invalid_region` | invalid region token or region authority use |
| T32 | `dynamic_link_error` | dynamic symbol resolution, load, unload, or relocation failure |
| T33 | `feature_unavailable` | a required target feature is absent at run time |
| T34 | `suspension_limit` | the declared `max_suspensions` bound is exceeded |
| T35 | `operation_limit` | the declared `max_ops` bound is exceeded |
| T36 | `board_fault` | board vector table, startup, interrupt, or memory-map access is invalid |
| T37 | `component_abi_violation` | Canonical ABI lift, lower, borrow, handle, or component boundary is invalid |
| T38 | `range_violation` | `fin`, `f128`, or wide-integer conversion is out of range |

Trap codes are distinct from verifier error codes. A verifier rejection
has no execution trace and is reported before execution.

## 8. Calling conventions and memory orderings

### 8.1 Calling conventions

| Name | Meaning |
| --- | --- |
| `coda` | internal Coda convention; target-specific register/stack assignment; not a stable external ABI |
| `c` | platform C ABI for the target |
| `sysv64` | System V AMD64 ABI |
| `aapcs64` | AArch64 AAPCS64 ABI |
| `win64` | Windows x64 ABI |
| `aapcs32` | ARM AAPCS32 ABI for the board profile |
| `wasm` | WebAssembly calling convention |

A target descriptor must declare exactly the calling-convention set of
the selected target profile. It must declare exactly the profile's
address-space set and every required baseline feature. It may add
optional recognized features. A function or
function type may use only a supported convention. The internal `coda`
convention is defined in `05-targets-and-abi/abi-and-calling-convention.md`.
Its internal ABI version is 1. The version identifies the physical
contract of the `coda` convention and is independent of the compiler
revision, the wire version, the target descriptor version, and the
library version.
The external `c` convention follows the target's platform ABI. The
explicit `sysv64`, `aapcs64`, `win64`, and `aapcs32` conventions are used
only on matching targets. The closed convention set has seven names:
`coda`, `c`, `sysv64`, `aapcs64`, `win64`, `aapcs32`, and `wasm`.

### 8.2 Memory orderings

The memory orderings are a closed set:

`relaxed`, `acquire`, `release`, `acq_rel`, `seq_cst`.

Allowed uses:

| Instruction | Allowed orderings |
| --- | --- |
| `atomic_load` | `relaxed`, `acquire`, `seq_cst` |
| `atomic_store` | `relaxed`, `release`, `seq_cst` |
| `atomic_rmw` | `relaxed`, `acquire`, `release`, `acq_rel`, `seq_cst` |
| `cmpxchg` success | `relaxed`, `acquire`, `release`, `acq_rel`, `seq_cst` |
| `cmpxchg` failure | `relaxed`, `acquire`, `seq_cst` |
| `fence` | `acquire`, `release`, `acq_rel`, `seq_cst` |

An invalid ordering is rejected with V619.

### 8.3 ABI version record and ABI extension records

Every emitted ET_REL object, ET_EXEC image, ET_DYN image, ELF32 object, raw
flash image, Wasm module, component, Mach-O object or executable, and PE/COFF
object or executable carries the internal ABI version and the target
descriptor digest in the canonical 42-byte `CABI` record. The record is
mandatory on every target. Its bytes are:

| Bytes | Field |
| --- | --- |
| 0..4 | ASCII `CABI` |
| 4 | Record format version, 1 |
| 5 | Internal ABI version, 1 in Wire v1 |
| 6 | Wire major version, 1 |
| 7 | Wire minor version, 0 |
| 8..40 | SHA-256 of the canonical target descriptor identity sequence |
| 40..42 | ABI extension flags, unsigned 16-bit little-endian |

The ABI extension flags are bits 0 through 15: `dynamic`, `unwind`, `gc`,
`debug`, `component`, `board`, `feature_dispatch`, `exceptions`, `tls`,
`mutable_views`, `simd`, `wideint`, `f128`, `fin`, `handlers`, and
`collections`. A flag is set only when the corresponding metadata is present
and the corresponding module feature is declared. A flag without its metadata
or metadata without its flag is rejected with V735.

An object that sets an extension flag carries one or more `CABX` extension
records. The header is magic `CABX`, format version 1, extension type, zero
flags, zero reserved byte, a 32-bit payload length, a SHA-256 digest of the
payload, and the payload. The extension types are 1 `dynamic`, 2 `unwind`,
3 `gc`, 4 `debug`, 5 `component`, 6 `board`, and 7 `feature_dispatch`. The
records are ordered by ascending type and then by payload digest, and they
are part of artifact identity and every dependent cache key. A linker,
loader, or host that reads the record rejects a different internal ABI
version, wire version, or target descriptor digest with V718.

## 9. Module-level declarations

A Wire v1 module contains exactly one target descriptor and exactly one
memory profile. It may contain type aliases, sync declarations, globals,
imports, functions, exports, effect declarations, region declarations,
exception declarations, thread-local declarations, dynamic imports, dynamic
exports, dispatch declarations, and core debug records.

### 9.1 Target descriptor

The target descriptor contains:

| Field | Type | Meaning |
| --- | --- | --- |
| `triple` | string | target triple from section 11 |
| `endian` | `little` or `big` | target byte order |
| `pointer_width` | `32` or `64` | default pointer width |
| `features` | set of strings | recognized target features; must contain every required baseline feature |
| `address_spaces` | list of address-space records | exactly the address-space set of the target profile |
| `calling_conventions` | set of names | exactly the calling-convention set of the target profile |
| `stack_alignment` | u32 | required stack alignment in bytes |
| `max_alignment` | u32 | maximum supported alignment |
| `object_format` | name | `elf64`, `elf32`, `macho64`, `coff64`, or `wasm` |
| `reloc_model` | name | `static`, `pic`, `pie`, or `dynamic`, as allowed by the profile |
| `code_model` | name | `small` or `large`; v1 supports `small` |
| `freestanding` | bool | no libc, CRT, runtime, or host OS assumption |
| `dynamic_linking` | name | `none`, `imports`, `exports`, or `both` |
| `dynamic_loader` | name | `none`, `elf`, `macho`, `pe`, `wasm`, or `component` |
| `symbol_versioning` | name | `none`, `elf`, `macho`, `pe`, `wasm`, or `component` |
| `unwind_model` | name | `itanium`, `seh`, `wasm_eh`, or `board` |
| `gc_model` | name | `manual`, `tracing`, or `generational` |
| `debug_model` | name | `dwarf`, `codeview`, or `wasm_name` |
| `feature_dispatch` | name | `none`, `module`, or `function` |
| `wasm_profile` | optional name | `core32`, `wasi_preview1`, or `component` |
| `component` | optional block | WIT `world`, `world_version`, `world_digest`, and `canonical_abi` |
| `board` | optional block | `flash_base`, `flash_size`, `ram_base`, `ram_size`, `stack_top`, `vector_table`, `startup`, `interrupts`, and `output` |

An address-space record contains `id`, `name`, `pointer_width`, and
`endian`. The target descriptor must declare address space 0. An address
space identifier used by a type or memory instruction must be declared.
The target descriptor is part of the module identity and of every cache
key.

The canonical target identity sequence is the UTF-8 text, with one LF after
every line, of the triple, default C ABI, endianness, decimal pointer width,
sorted feature list, internal ABI version, object format, relocation model,
code model, stack alignment, maximum alignment, freestanding flag, dynamic
linking, dynamic loader, symbol versioning, unwind model, GC model, debug
model, feature dispatch, Wasm profile or `none`, the five component fields or
`none`, and the nine board fields or `none`. In Wire v1 the internal ABI
version is 1. The target descriptor digest is the SHA-256 of this sequence.
For a component target, the component identity tuple adds the WIT world
content digest, the WIT world version, and the Canonical ABI revision. The
complete sequence is in `05-targets-and-abi/target-descriptor.md` section 10.

### 9.2 Memory profile

A module contains exactly one memory profile:

```
memory_profile @single_thread {
  model single_thread
  allow_atomics false
  allow_mmio false
  allow_volatile false
  thread_scope thread
}
```

The closed model set is:

| Model | Meaning |
| --- | --- |
| `single_thread` | no interthread visibility; atomics, sync split/merge, and MMIO are rejected |
| `release_acquire` | explicit acquire/release orderings; atomics allowed; no seq_cst requirement |
| `sequentially_consistent` | all atomics and fences are sequentially consistent |
| `device` | device/MMIO ordering; volatile and MMIO allowed |

`allow_atomics`, `allow_mmio`, and `allow_volatile` are booleans.
`thread_scope` is `thread`, `process`, or `device`. An instruction whose non-volatile, non-MMIO effect is not allowed by the module's memory or target profile is rejected with V625. A volatile or MMIO access that the memory profile,
address space, or access type does not allow is rejected with V618.
A module that uses threads executes on a set of threads. The state token is
per thread; a spawned child state comes from `state_split` or
`state_split_sync`, and a join, await, or race merges the child state. The
handler stack is per thread and is part of the state.

### 9.3 Sync declarations

A sync declaration is:

```
sync @mutex {
  kind mutex
  ordering acq_rel
  scope process
}
```

Closed `kind` set: `mutex`, `rwlock`, `semaphore`, `atomic`, `external`.
Closed `ordering` set: the memory orderings in section 8.2.
Closed `scope` set: `thread`, `process`, `device`.

A sync declaration is an external synchronization assumption. The
verifier checks its syntax, kind, ordering, and scope, and records it in
the module contract. The verifier does not prove that the implementation
of the named protocol is correct. A `state_split_sync` using the sync
symbol inherits that assumption. The assumption is part of the
translation-validation record.

### 9.4 Globals

```
global @counter : i32 = const i32 0 align 4 linkage internal visibility default constant
```

Fields:

- `name`: module symbol.
- `type`: a first-class non-linear type. `state`, `cert`, `never`, and
  `multi` are rejected.
- `initializer`: a constant expression of the declared type. The closed
  constant-expression set is: `const`, `null`, `addr_of @symbol`,
  `struct_make`, `array_make`, `enum_make`, and `bitcast` of constant
  expressions. `state` and `cert` cannot appear in a constant expression.
- `align`: power-of-two byte alignment. If omitted, the natural alignment
  of the type is used.
- `linkage`: `private`, `internal`, `external`, `weak`, or `linkonce`.
- `visibility`: `default`, `hidden`, or `protected`.
- `constant`: optional flag; if present, the global is read-only after
  initialization.

A global has a static allocation origin. Its address is produced by
`addr_of @global`.

### 9.5 Imports and exports

- `import @name : fn<...>` declares an external function with a complete
  signature and effect set. The import name is a module symbol.
- `export @name` exports a defined function or global under its own name.
- `export @name as @alias` exports it under `@alias`.
- Exported names must be unique.
- An import must have a signature whose effects are supported by the
  target and memory profile. An import whose effect the memory or target
  profile does not allow is rejected with V625, or with V618 for `volatile`
  or `mmio`. The stage 7 V625 check precedes the stage 8 V618 check.
- The module may export zero or more symbols. A module that is used as a
  process entry point must export the entry symbol named by the target
  profile.
- A `dynamic_import @name : <function type> from "<library>" [as "<symbol>"]
  [version "<version>"]` declares a dynamically loaded external function. A
  `dynamic_export @name [as "<symbol>"] [version "<version>"]` declares a
  dynamic export of a defined function. A dynamic export cannot target an
  import. Both require `coda.v1.dynamic`.
- A `dispatch @name : <function type> { variant @fn priority <u32> ... }`
  selects the first variant whose required feature set is satisfied by the
  runtime feature mask. The dispatch type must match every variant function
  type; every variant must carry a `requires` attribute; a dispatch with no
  matching variant traps T33. A dispatch requires
  `coda.v1.feature_dispatch`.
- Exports support kind 0 global, 1 function, 2 thread-local, and 3 dispatch.
  Effect, region, exception, and dynamic import declarations are not
  exportable.

### 9.6 Functions

```
fn @main(%arg0: i32) -> (i32) cc coda effects { } inline normal {
  ^entry(%arg0: i32):
    %0 = const i32 42
    return %0
}
```

Function fields:

- `name`: module symbol.
- `row_binders`: optional ordered list of row variables, each with an optional
  closed allowance. A row variable is bound for the function type and body.
- `params`: ordered list of types; the entry block's parameters must match
  them in count, order, and type.
- `results`: ordered list of types. If the function has state effects,
  the last result is `state`; if it has no state effects, no `state`
  result is allowed.
- `cc`: calling convention.
- `effects`: effect row from section 4. It may contain built-in tokens,
  parameterized operation items, declared operation items, and a tail
  variable bound by `row_binders`.
- `inline`: `normal`, `always`, or `never`; default `normal`.
- `requires`: optional set of target feature names. It requires
  `coda.v1.feature_dispatch` and a target descriptor `feature_dispatch` of
  `function`; the features must be a subset of the target descriptor features.
- `unwind`: optional `^pad` block. It requires `coda.v1.exceptions`; the pad
  block starts with `landingpad` and ends with `resume_unwind` or a normal
  return.
- `resource`: optional resource contract with the fields in section 12.
- Functions have no linkage or visibility field. Every function is
  module-internal unless it is exported. An exported function is
  external with default visibility. Every import is external. Only
  globals carry the linkage and visibility fields of section 9.4.
- `body`: one or more basic blocks. The first block is the entry block.
  The entry block has no predecessors. Every block ends with exactly one
  terminator.

### 9.7 Effect, region, exception, thread-local, and debug declarations

- `effect @name { kind state|control; token <built-in-token>, ...; [type_params
  { ... }]; params { @field: T, ... }; result T|unit }` declares a named
  operation. `kind` is `state` or `control`; `token` is a non-empty list of
  built-in tokens and is the operation's token image. The operation identity
  is nominal and is a module symbol. `type_params` binds the type arguments of
  a declared `@op<T...>` item. The declaration requires
  `coda.v1.effect_rows`.
- `region @r` declares a state region. `state<@r>` is an effect item with
  token image `region`; `region<@r>` is a linear state token. The declaration
  requires `coda.v1.state_regions`.
- `exception @name : T` declares an exception tag with payload type `T`. It
  requires `coda.v1.exceptions`.
- `thread_local @name : T = <constant-expression> [align u32] linkage
  visibility` declares one thread-local origin per thread in address space 6.
  It requires `coda.v1.tls`.
- `debug @function [^block] [%value] "<file>" <line> <column> ["name"]`
  records a core debug location. It has no effect, instruction, or trap and
  is checked with V644. It requires `coda.v1.debug`.
- Effect, region, exception, thread-local, dynamic import, and dispatch
  declarations are module symbols with their own name spaces. Duplicate
  names are V202; a reference to an undeclared symbol is V203. The declaration
  tables and their contents are part of module identity and every cache key.

## 10. Verifier error codes

The v1 verifier uses the V-code namespace. The v0 verifier keeps P1-P9.
A code not listed here is reserved and must not be emitted. A reader
that encounters an unknown code in a diagnostic is outside the
normative behavior of this specification.

### 10.1 Module, header, and encoding (V1xx)

| Code | Name | Condition |
| --- | --- | --- |
| V100 | `invalid_magic` | wrong magic bytes |
| V101 | `unsupported_major_version` | major version not 1 |
| V102 | `unsupported_minor_version` | minor version newer than supported |
| V103 | `malformed_header` | header field is malformed |
| V104 | `invalid_section_order` | sections are not in the fixed order |
| V105 | `duplicate_section` | the same section appears twice |
| V106 | `missing_required_section` | a required section is absent |
| V107 | `truncated_input` | input ends before a declared length |
| V108 | `trailing_bytes` | bytes remain after the module |
| V109 | `invalid_utf8` | a string is not valid UTF-8 |
| V110 | `invalid_string_length` | a string length is inconsistent |
| V111 | `invalid_integer_encoding` | a binary integer is not canonical |
| V112 | `invalid_float_encoding` | a float bit pattern is malformed |
| V113 | `invalid_module_name` | module name is not a valid identifier |
| V114 | `invalid_flag` | unknown or inconsistent header/section flag |
| V115 | `invalid_target_descriptor` | target descriptor is missing or malformed |
| V116 | `invalid_feature` | unknown or unsupported feature name |
| V117 | `input_too_large` | encoded or decoded input exceeds a limit |
| V118 | `too_many_sections` | section count exceeds the limit |
| V119 | `invalid_section_length` | a section length is inconsistent |

### 10.2 Names and symbols (V2xx)

| Code | Name | Condition |
| --- | --- | --- |
| V200 | `invalid_identifier` | identifier does not match the lexical rule |
| V201 | `name_too_long` | identifier exceeds 96 bytes |
| V202 | `duplicate_symbol` | two module symbols have the same name |
| V203 | `unresolved_symbol` | symbol reference has no declaration |
| V204 | `duplicate_type` | type alias name is duplicated |
| V205 | `duplicate_function` | function name is duplicated |
| V206 | `duplicate_global` | global name is duplicated |
| V207 | `duplicate_import` | import name is duplicated |
| V208 | `duplicate_export` | export name is duplicated |
| V209 | `invalid_linkage` | linkage is not in the closed set |
| V210 | `invalid_visibility` | visibility is not in the closed set |
| V211 | `invalid_export_signature` | export target is not a function or global |
| V212 | `invalid_import_signature` | import signature is malformed |
| V213 | `symbol_kind_mismatch` | symbol used with the wrong kind |
| V214 | `duplicate_field` | struct field name is duplicated |
| V215 | `duplicate_variant` | enum variant name is duplicated |
| V216 | `invalid_sync_declaration` | sync declaration is malformed |
| V217 | `duplicate_sync` | sync name is duplicated |
| V218 | `invalid_type_reference` | type alias refers to an unknown type |
| V219 | `recursive_type_cycle` | type alias dependency graph has a cycle |

### 10.3 Types and layout (V3xx)

| Code | Name | Condition |
| --- | --- | --- |
| V300 | `unknown_type` | type constructor or alias is unknown |
| V301 | `invalid_type_constructor` | type expression is malformed |
| V302 | `invalid_array_length` | array length is negative, too large, or not an integer |
| V303 | `invalid_struct_type` | struct fields are malformed |
| V304 | `invalid_enum_type` | enum has no variants or a malformed variant |
| V305 | `invalid_function_type` | function type is malformed |
| V306 | `invalid_address_space` | address space is not declared |
| V307 | `invalid_pointer_type` | pointer type is malformed |
| V308 | `invalid_alignment` | alignment is not a power of two or exceeds the target limit |
| V309 | `layout_overflow` | layout size or offset overflows the target address space |
| V310 | `invalid_linear_type_placement` | state/cert appears in an aggregate, global, or memory value |
| V311 | `invalid_multi_type` | multi-result type used outside a signature |
| V312 | `invalid_unit_never_use` | unit/never used where a value is required |
| V313 | `invalid_aggregate_field_type` | aggregate field type is not a first-class type |
| V314 | `invalid_function_parameter_or_result` | parameter/result type is invalid |
| V315 | `invalid_calling_convention` | calling convention is not in the closed set |
| V316 | `invalid_effect_set` | effect set contains an unknown or inconsistent token |
| V317 | `invalid_memory_ordering` | memory ordering is not in the closed set |
| V318 | `invalid_trap_code` | trap code is not in T0 through T38, including the target-specific codes of the selected target |
| V319 | `invalid_target_layout_override` | target descriptor overrides layout illegally |

### 10.4 CFG, SSA, and dominance (V4xx)

| Code | Name | Condition |
| --- | --- | --- |
| V400 | `missing_entry_block` | function has no blocks |
| V401 | `multiple_entry_blocks` | function has more than one entry |
| V402 | `entry_has_predecessors` | an edge targets the entry block |
| V403 | `block_missing_terminator` | block has no terminator |
| V404 | `block_multiple_terminators` | block has more than one terminator |
| V405 | `duplicate_block_label` | block label is duplicated |
| V406 | `undefined_block_label` | branch target is not a block |
| V407 | `undefined_value` | operand refers to no definition |
| V408 | `duplicate_value_definition` | local value is defined twice |
| V409 | `use_before_definition` | use does not follow its definition |
| V410 | `dominance_violation` | use is not dominated by its definition |
| V411 | `unreachable_cross_block_use` | cross-block use in an entry-unreachable region lacks a block parameter |
| V412 | `edge_arity_mismatch` | edge argument count differs from successor parameters |
| V413 | `edge_type_mismatch` | edge argument type differs from successor parameter type |
| V414 | `block_parameter_type_mismatch` | entry block parameters differ from function parameters |
| V415 | `invalid_branch_condition` | branch condition is not `i1` |
| V416 | `invalid_switch_type` | switch value is not an integer |
| V417 | `duplicate_switch_case` | switch case value is duplicated |
| V418 | `missing_switch_default` | switch has no default |
| V419 | `return_signature_mismatch` | return values differ from function results |

### 10.5 Instructions and operands (V5xx)

| Code | Name | Condition |
| --- | --- | --- |
| V500 | `unknown_opcode` | opcode is not in the v1 instruction set |
| V501 | `wrong_operand_count` | instruction has the wrong operand count |
| V502 | `wrong_operand_type` | operand type does not match the instruction |
| V503 | `invalid_result_type` | result type is not valid for the instruction |
| V504 | `invalid_instruction_attribute` | attribute is unknown or invalid |
| V505 | `invalid_constant` | constant does not fit its type or is malformed |
| V506 | `invalid_conversion` | conversion pair is not allowed |
| V507 | `invalid_comparison_predicate` | predicate is invalid for the operand type |
| V508 | `invalid_arithmetic_width` | integer/float width is not in the closed set or an `int<N>`/`uint<N>` width is outside 1 through 65,535 |
| V509 | `invalid_shift_amount` | shift/rotate operand type is invalid |
| V510 | `invalid_select_type` | select type is not first-class non-linear |
| V511 | `invalid_call_target` | call target is not a function or import |
| V512 | `invalid_call_arity` | call argument count differs from signature |
| V513 | `invalid_call_signature` | call argument/result types differ from signature |
| V514 | `invalid_tailcall` | tailcall does not match the caller signature |
| V515 | `invalid_indirect_call` | function reference type does not match the call |
| V516 | `invalid_aggregate_field_or_index` | field, variant, or array index is invalid |
| V517 | `invalid_enum_variant` | enum variant does not exist |
| V518 | `invalid_global_initializer` | global initializer is not a constant expression of the type |
| V519 | `invalid_function_reference` | function reference is malformed or unsupported |

### 10.6 Memory, state, and effects (V6xx)

| Code | Name | Condition |
| --- | --- | --- |
| V600 | `missing_state_operand` | effectful instruction lacks a state operand |
| V601 | `unexpected_state_operand` | instruction has a state operand where none is allowed |
| V602 | `state_type_mismatch` | state operand/result type is not `state` |
| V603 | `state_linearity_violation` | state is not used exactly once on a path |
| V604 | `state_used_twice` | state is used twice on one path |
| V605 | `state_missing_on_path` | a path reaches a return or terminator without consuming state |
| V606 | `invalid_state_split_merge` | split/merge operands or results are malformed, including an overlapping non-identical grant at a merge and a certificate use outside the same-block split |
| V607 | `invalid_address_space_access` | access address space is not declared or not allowed |
| V608 | `invalid_access_alignment` | access alignment is invalid or too small |
| V609 | `invalid_access_type` | load/store type is not memory-storable |
| V610 | `uninitialized_access` | access may read uninitialized bytes |
| V611 | `out_of_bounds_access` | access may be outside the live allocation |
| V612 | `invalid_permission` | access may lack the required permission |
| V613 | `invalid_origin` | pointer may have no live origin |
| V614 | `double_free` | free may target an already-freed allocation |
| V615 | `invalid_free` | free target is not an allocation owner |
| V616 | `allocation_size_overflow` | allocation size or offset overflows |
| V617 | `invalid_pointer_conversion` | pointer conversion is not allowed by the target |
| V618 | `invalid_volatile_mmio` | volatile/MMIO attribute is invalid or not allowed by the memory profile, address space, or type |
| V619 | `invalid_atomic_ordering` | atomic ordering is invalid for the instruction |
| V620 | `invalid_atomic_type` | atomic type or width is not allowed |
| V621 | `invalid_atomic_operation` | atomic operation is not allowed for the type |
| V622 | `invalid_disjointness_certificate` | certificate is malformed or does not prove disjointness |
| V623 | `invalid_sync_protocol` | sync symbol or scope is invalid |
| V624 | `effect_signature_mismatch` | function effects do not cover an instruction/call |
| V625 | `effect_not_allowed_by_profile` | a non-volatile, non-MMIO effect token (such as `atomic`, `sync`, or `trace`) is not allowed by the memory or target profile |
| V626 | `invalid_external_trace` | trace event or external effect is malformed |
| V627 | `invalid_resource_attribute` | resource contract is malformed; a nonzero `max_suspensions` is valid and is checked by the resource checker |
| V628 | `invalid_effect_combination` | effect combination is inconsistent |
| V629 | `linear_type_in_memory_or_aggregate` | state/cert is placed in memory or an aggregate |
| V630 | `invalid_effect_row` | effect row, row variable, allowance, or declared operation is malformed |
| V631 | `effect_row_mismatch` | declared row does not cover an instruction, call, handler, or fail/throw contribution |
| V632 | `invalid_allowance` | instantiation violates a row-variable allowance |
| V633 | `invalid_handler` | handler type, install, remove, perform, resume, or abort is malformed |
| V634 | `invalid_continuation` | continuation type, one-shot use, or escape is invalid |
| V635 | `invalid_fail` | fail, try, alloc_try, or failure handler is malformed |
| V636 | `invalid_thread` | thread instruction, handle, entry signature, or ownership transfer is invalid |
| V637 | `invalid_channel` | channel type or channel operation is invalid |
| V638 | `invalid_future` | future or task instruction, handle, suspension, or linear capture is invalid |
| V639 | `invalid_exception` | exception declaration, throw, catch, landing pad, or unwind is invalid |
| V640 | `invalid_gc` | GC reference, root, barrier, or collection is invalid |
| V641 | `invalid_region` | region declaration, token, effect, or authority is invalid |
| V642 | `invalid_dynamic` | dynamic import, export, loader operation, or symbol is invalid |
| V643 | `invalid_feature_dispatch` | feature_test, requires attribute, feature variant, or dispatch table is invalid |
| V644 | `invalid_debug_record` | core debug record is malformed or would alter execution semantics |
| V645 | `invalid_simd_type` | vector/mask type, lane count, lane width, lane operation, shuffle or permute index, reduction order, unaligned attribute, or required target feature is invalid |
| V646 | `invalid_wide_integer` | `int<N>`/`uint<N>` width, layout, arithmetic, shift, conversion, or overflow form is invalid |
| V647 | `invalid_f128` | `f128` type, literal, operation, conversion, or target support is invalid |
| V648 | `invalid_fin_range` | `fin<N>`/range bound, layout, operation, or conversion is invalid |
| V649 | `invalid_collection_or_view` | slice, span, vec, tuple, or mutable-view layout, element type, length, ownership, or writeability is invalid |
| V650 | `invalid_niche_layout` | niche layout or attribute is invalid or inconsistent with the target |
| V651 | `invalid_fastmath` | fast-math attribute is invalid, attached to a non-float operation, or not allowed by the feature set |

### 10.7 Target and ABI (V7xx)

| Code | Name | Condition |
| --- | --- | --- |
| V700 | `unknown_target_triple` | target triple is not in the closed v1 set |
| V701 | `unsupported_endianness` | endianness is not supported by the target |
| V702 | `invalid_pointer_width` | pointer width is not 32 or 64 or does not match the target |
| V703 | `unknown_target_feature` | feature is not in the target's recognized set |
| V704 | `unsupported_calling_convention` | calling convention is not supported by the target |
| V705 | `abi_mismatch` | function, import, export, or entry ABI does not match the target; a binding record is incomplete, or its writeability, layout, or generated header disagrees with the binding contract |
| V706 | `unsupported_target_operation` | operation is not supported by the target |
| V707 | `invalid_address_space_mapping` | address space mapping is malformed or unsupported |
| V708 | `invalid_stack_alignment` | stack alignment is not valid for the target |
| V709 | `invalid_linkage_for_target` | linkage/visibility is not supported by the object format |
| V710 | `freestanding_violation` | module violates the freestanding target contract |
| V711 | `target_feature_mismatch` | module uses a feature not declared by the target |
| V712 | `invalid_target_descriptor_field` | target descriptor field is invalid |
| V713 | `unsupported_wasm_profile` | Wasm profile is not supported |
| V714 | `unsupported_object_format` | object format is not supported by the target |
| V715 | `invalid_relocation_model` | relocation model is not supported in v1 |
| V716 | `invalid_code_model` | code model is not supported in v1 |
| V717 | `invalid_symbol_decoration` | symbol decoration violates the target ABI |
| V718 | `invalid_target_abi` | target ABI or ABI version record is inconsistent with the target: an explicit convention the target cannot provide, or a different internal ABI version, wire version, or target descriptor digest |
| V719 | `target_layout_mismatch` | layout does not match the target descriptor |
| V720 | `unsupported_thread_model` | the target or environment cannot support the declared thread model |
| V721 | `invalid_dynamic_linkage` | a dynamic import, export, relocation, or loader declaration is invalid |
| V722 | `unsupported_dynamic_linking` | the target cannot support dynamic linking |
| V723 | `unsupported_gc` | the target cannot support GC references |
| V724 | `unsupported_exceptions` | the target cannot support exception unwinding |
| V725 | `unsupported_feature_dispatch` | the target cannot support runtime feature detection |
| V726 | `invalid_unwind_abi` | the unwinding ABI or exception table is inconsistent with the target |
| V727 | `invalid_thread_abi` | the thread entry or thread ABI is inconsistent with the target |
| V728 | `gc_boundary_violation` | a GC reference, root, barrier, stack map, or safepoint is invalid at a boundary |
| V729 | `unwind_boundary_violation` | an exception crosses a `nounwind` boundary or unwind metadata is invalid |
| V730 | `component_abi_violation` | a WIT world, Canonical ABI, borrow scope, handle, or component export is invalid |
| V731 | `debug_metadata_violation` | debug metadata changes the loadable image or is inconsistent |
| V732 | `feature_mix_violation` | a link mixes feature variants without a guard or dispatch edge |
| V733 | `dynamic_symbol_violation` | a dynamic symbol, import, export, interposition, or version is invalid |
| V734 | `board_vector_violation` | a vector table, startup, or interrupt handler is invalid |
| V735 | `abi_extension_mismatch` | an ABI extension record or flag is missing, malformed, or mismatched |
| V736 | `invalid_debug_model` | the debug model or section is inconsistent |
| V737 | `invalid_board_profile` | the board block is missing, malformed, or inconsistent |
| V738 | `invalid_component_identity` | the component block or WIT world is invalid |
| V739 | `invalid_symbol_versioning` | the symbol versioning model or version is invalid |

### 10.8 Limits and resources (V8xx)

| Code | Name | Condition |
| --- | --- | --- |
| V800 | `too_many_types` | type count exceeds the limit |
| V801 | `too_many_functions` | function count exceeds the limit |
| V802 | `too_many_globals` | global count exceeds the limit |
| V803 | `too_many_imports` | import count exceeds the limit |
| V804 | `too_many_exports` | export count exceeds the limit |
| V805 | `too_many_blocks` | block count in a function exceeds the limit |
| V806 | `too_many_instructions` | instruction count in a function or module exceeds the limit |
| V807 | `too_many_block_parameters` | block parameter count exceeds the limit |
| V808 | `too_many_function_parameters` | function parameter count exceeds the limit |
| V809 | `too_many_function_results` | function result count exceeds the limit |
| V810 | `too_many_fields` | struct field count exceeds the limit |
| V811 | `too_many_variants` | enum variant count exceeds the limit |
| V812 | `too_many_nesting_levels` | type or aggregate nesting depth exceeds the limit |
| V813 | `value_or_offset_overflow` | a value, offset, or count overflows its representation |
| V814 | `unsupported_extension` | a feature or extension is not implemented by the reader |
| V815 | `resource_limit_exceeded` | a static resource limit or declared budget is exceeded |
| V816 | `string_or_constant_too_long` | a string or constant data value exceeds the 16,777,216-byte limit |
| V817 | `instruction_limit_exceeded` | an instruction-specific limit is exceeded |
| V818 | `unsupported_instruction` | an instruction is not supported by the selected profile |
| V819 | `module_limit_exceeded` | a module-level limit is exceeded |

## 11. Targets

The v1 target set is closed. Other triples are rejected with V700.

| Triple | Object format | Endian | Pointer width | Default C ABI | Calling conventions | Address spaces | Stack align | Max align | Required baseline | Status |
| --- | --- | --- | ---: | --- | --- | --- | ---: | ---: | --- | --- |
| `x86_64-unknown-linux-gnu` | `elf64` | little | 64 | `sysv64` | `coda`, `c`, `sysv64` | 0, 1, 2, 3, 4, 5, 6, 7 | 16 | 64 | `sse2` | v1 supported |
| `aarch64-unknown-linux-gnu` | `elf64` | little | 64 | `aapcs64` | `coda`, `c`, `aapcs64` | 0, 1, 2, 3, 4, 5, 6, 7 | 16 | 16 | `neon` | v1 supported |
| `x86_64-unknown-none` | `elf64` | little | 64 | `sysv64` | `coda`, `c`, `sysv64` | 0, 1, 2, 3, 4, 5, 7 | 16 | 64 | `sse2` | v1 supported, freestanding |
| `aarch64-unknown-none` | `elf64` | little | 64 | `aapcs64` | `coda`, `c`, `aapcs64` | 0, 1, 2, 3, 4, 5, 7 | 16 | 16 | `neon` | v1 supported, freestanding |
| `wasm32-unknown-unknown` | `wasm` | little | 32 | `wasm` | `coda`, `c`, `wasm` | 0, 1, 2, 3, 4, 5, 6 | 16 | 16 | none | v1 supported, Core32 |
| `wasm32-wasi` | `wasm` | little | 32 | `wasm` | `coda`, `c`, `wasm` | 0, 1, 2, 3, 4, 5, 6 | 16 | 16 | none | v1 supported, WASI Preview 1 |
| `wasm32-component` | `wasm` | little | 32 | `wasm` | `coda`, `c`, `wasm` | 0, 1, 2, 3, 4, 5, 6 | 16 | 16 | none | v1 supported, Component |
| `x86_64-apple-darwin` | `macho64` | little | 64 | `sysv64` | `coda`, `c`, `sysv64` | 0, 1, 2, 3, 4, 5, 6, 7 | 16 | 64 | `sse2` | v1 supported |
| `aarch64-apple-darwin` | `macho64` | little | 64 | `aapcs64` | `coda`, `c`, `aapcs64` | 0, 1, 2, 3, 4, 5, 6, 7 | 16 | 16 | `neon` | v1 supported |
| `x86_64-pc-windows-msvc` | `coff64` | little | 64 | `win64` | `coda`, `c`, `win64` | 0, 1, 2, 3, 4, 5, 6, 7 | 16 | 64 | `sse2` | v1 supported |
| `aarch64-pc-windows-msvc` | `coff64` | little | 64 | `win64` | `coda`, `c`, `win64` | 0, 1, 2, 3, 4, 5, 6, 7 | 16 | 16 | `neon` | v1 supported |
| `thumbv7m-unknown-none-eabi` | `elf32` | little | 32 | `aapcs32` | `coda`, `c`, `aapcs32` | 0, 1, 2, 3, 4, 5, 7 | 8 | 8 | `thumb2` | v1 supported, freestanding |

The target ABI profile sets are:

- Hosted ELF64, Mach-O, PE/COFF, Wasm, and component profiles support
  dynamic linking, a loader, symbol versioning, and address space 6;
  freestanding ELF64 and board profiles do not.
- The unwind model is `itanium` on hosted ELF64 and Mach-O, `seh` on PE/COFF,
  `wasm_eh` on Wasm and component, and `board` on freestanding and board
  profiles. The GC model is `tracing` on hosted profiles, `manual` on
  freestanding and board profiles. The debug model is `dwarf` on ELF64,
  ELF32, Mach-O, and board, `codeview` on PE/COFF, and `wasm_name` on Wasm.
- Every v1 target supports `feature_dispatch` `none`, `module`, and
  `function`. The relocation models are `static`, `pic`, `pie`, and
  `dynamic` where the profile allows them; the board profile supports
  `static` only. The code model is `small`.
- `wasm32-component` carries a component block with the WIT world, world
  version, world digest, and Canonical ABI revision. The board profile
  carries a board block with the flash and RAM ranges, stack top, vector
  table, startup symbol, interrupt count, and output kind.

Recognized target features:

- x86_64: `sse2`, `sse3`, `ssse3`, `sse4.1`, `sse4.2`, `avx`, `avx2`,
  `avx512f`, `avx512bw`, `avx512dq`, `avx512vl`, `bmi1`, `bmi2`, `popcnt`,
  `lzcnt`, `fma`, `cx16`.
- aarch64: `neon`, `sve`, `sve2`, `crc`, `crypto`, `fp16`, `dotprod`,
  `lse`, `pauth`.
- wasm32: `simd128`, `bulk-memory`, `sign-ext`, `mutable-globals`,
  `multi-value`, `reference-types`, `threads`, `tail-call`,
  `exception-handling`.
- board: `thumb2`, `vfp`, `dsp`, `hwdiv`.

A target feature that is recognized but not implemented by the v1
backend is accepted in the descriptor only if no v1 instruction or type
requires it. A v1 instruction or type that requires an unimplemented
feature is rejected with V706 or V711.

## 12. Limits and resource contracts

### 12.1 Hard limits

| Limit | Value |
| --- | ---: |
| Encoded or decoded module size | 67,108,864 bytes (64 MiB) |
| Types per module | 65,536 |
| Functions per module | 65,536 |
| Globals per module | 65,536 |
| Sync declarations per module | 65,536 |
| Imports per module | 65,536 |
| Exports per module | 65,536 |
| Blocks per function | 65,536 |
| Instructions per function | 1,000,000 |
| Instructions per module | 16,777,216 |
| Block parameters per block | 1,024 |
| Function parameters | 1,024 |
| Function results | 1,024 |
| Struct fields per struct | 4,096 |
| Enum variants per enum | 4,096 |
| Type nesting depth | 64 |
| Identifier bytes | 96 |
| String or constant data bytes | 16,777,216 |
| Address spaces | 256 (0..255) |
| Target features | 1,024 |
| Sections per container | 4,096 |
| Array length | 4,294,967,295 (u32) |
| Module features | 30 (closed set) |
| Effect tokens | 20 (closed set) |
| Calling conventions | 7 (closed set) |
| Effect declarations per module | 65,536 |
| Region declarations per module | 65,536 |
| Exception declarations per module | 65,536 |
| Thread-local declarations per module | 65,536 |
| Dynamic imports per module | 65,536 |
| Dynamic exports per module | 65,536 |
| Dispatch declarations per module | 65,536 |
| Dispatch variants per dispatch | 1,024 |
| Effect row items per row | 1,024 |
| Effect row variables per function or type | 64 |
| Effect declaration parameters | 1,024 |
| Effect declaration type parameters | 64 |
| Vector lanes per vector or mask | 65,535 |
| Vector total bits | 65,536 |
| Arbitrary-width integer width | 65,535 bits |
| `fin` bound | `u64` (1 through `2^64 - 1`) |
| Debug records per module | 16,777,216 |

A module that exceeds a hard limit is rejected with V815
(`resource_limit_exceeded`), except that an encoded or decoded module
size above 67,108,864 bytes is V117 (`input_too_large`), a string or
constant data value above 16,777,216 bytes is V816
(`string_or_constant_too_long`), an identifier above 96 bytes is V201
(`name_too_long`) in both text and binary form, and an instruction-specific
limit is V817. The module feature limit is V116, the effect token limit is
V316, the calling-convention limit is V315 or V704, an arbitrary-width
integer width outside 1 through 65,535 is V508 or V815, and a `fin` bound
outside its range is V505. The address-space count and target-feature count
limits use V815. V819 is reserved for a module-wide limit that has no more
specific V8xx code; v1 does not emit V819 for the limits in this table.
An implementation may impose a lower limit for a local
resource, but it must reject with a V8xx code and must not silently
truncate or reinterpret the input.

### 12.2 Resource contract

A function may carry:

```
resource {
  max_alloc_calls 0
  max_alloc_bytes 4096
  max_stack_bytes 128
  max_work 1000
  max_ops 1000
  max_live_heap 4096
  max_suspensions 0
}
```

The fields are optional unsigned 64-bit values. An absent field means
unbounded. The resource checker verifies the declared bounds after
lowering and after register allocation. A required resource contract
that is not met blocks publication. A resource contract is not a type;
it is a function attribute checked by the resource checker. A malformed
contract is V627; a statically exceeded budget is V815.

The fields mean:

- `max_alloc_calls` bounds the number of allocation instructions executed by
  the function and the threads and tasks it joins or awaits. An attempted
  allocation counts even when it fails. The count includes heap, arena,
  stack, GC, channel, future, thread, task, exception-object, and dynamic
  loader allocations. Exceeding the bound traps T18.
- `max_alloc_bytes` bounds the cumulative requested allocation bytes over the
  same set of allocations. It is a cumulative quantity; the cost model's
  `heap_bytes` is a live high-water mark and is a different quantity.
- `max_stack_bytes` bounds the stack storage used by the function, including
  stack allocations and the target frame. The bound is per thread.
- `max_work` bounds the abstract Coda work units executed by the function.
  Exceeding the bound traps T20.
- `max_ops` bounds the effect operation count of the function. Each
  instruction with a state or control effect counts one operation; a call
  adds the callee's operation count; a `par` composition sums. Exceeding the
  bound traps T35.
- `max_live_heap` bounds the maximum live heap bytes of the function,
  including heap, arena, and GC-managed bytes but not stack bytes. Exceeding
  the bound traps T18.
- `max_suspensions` bounds the number of `suspend` instructions executed by
  the function and the threads and tasks it joins or awaits. A function that
  uses `coda.v1.async` may declare a nonzero bound; the resource checker
  requires a finite static bound on every path and rejects an unbounded
  suspension loop with V815. Exceeding the bound traps T34. The earlier zero
  rule (ADR-060) is superseded by ADR-064.

The resource mask bits are 0 `max_alloc_calls`, 1 `max_alloc_bytes`,
2 `max_stack_bytes`, 3 `max_work`, 4 `max_suspensions`, 5 `max_ops`, and
6 `max_live_heap`.

Parallel composition (`par`) sums work, operation count, allocation calls,
allocation bytes, live heap, copy bytes, and suspension counts; latency is the
maximum of the two sides; stack is per thread. A joined, awaited, or raced
child is included in the parent's bounds; a detached child is not. A
`state_split` treats both result states as concurrent and sums their work,
copy, allocation, operation, and suspension quantities. The effect amount of
a source flow is a `flow` value: `cost n`, `seq l r`, `alt l r`, or `par l r`;
its bound is `n`, `bound l + bound r`, `max (bound l) (bound r)`, or
`bound l + bound r`. The effect amount is a quantity; the effect row is the
set of possible operations.

## 13. Pass pipeline and translation validation

The v1 pass set is closed:

1. `verify`
2. `fold-constants`
3. `simplify-arithmetic`
4. `dce`
5. `load-elimination`
6. `block-fusion`
7. `inline`
8. `reachability`
9. `instruction-selection`
10. `register-allocation`
11. `layout-optimization`

The complete v1 types, instructions, effect rows, handlers, threads, async,
GC, exceptions, dynamic linking, feature dispatch, and debug records are
handled by this same closed set; no twelfth pass is added. The proof record
and the cache key carry the feature contract, and translation validation
preserves the new observations.

Each transform pass has a contract:

- input IR version and target descriptor;
- preconditions as verifier predicates;
- postconditions as verifier predicates;
- preserved observable properties;
- cost-model inputs and deterministic budget;
- a proof record for every rewrite;
- an independent validation obligation;
- an optional or mandatory failure policy.

A pass must not rely on optimizer assertions or on passing samples as a
proof. A rejected optional rewrite retains the last checked body. A
required failed validation blocks publication. The proof record names the
input and output, rule, side conditions, simulation relation, and checker
revision. The full pass contract is in
`04-verification/pass-interface.md` and
`04-verification/translation-validation.md`.

LTO is a build and link layer, not a twelfth pass. The closed eleven-pass
set and the fixed pass order are unchanged. The build and link profiles
`dev`, `release`, `size`, and `full` select a subset of the closed set
and a deterministic budget; full LTO is an explicit request. A summary
read is recorded separately from a body dependency. The summary record,
the profile, the budget, and the summary-read and body-dependency records
are part of the cache key. The profile table is in
`07-roadmap/implementation-roadmap.md` section 7.11.

Coda translation validation covers the Coda passes and Coda target lowering.
The Lyren-to-Coda adapter has separate validation obligations and is not
covered by Coda translation validation (ADR-063).

## 14. Sessions, cache, and artifacts

- A session is a long-lived incremental compilation context. It owns a
  published module, a fragment cache, counters, and a rollback snapshot.
- A failed update preserves the published module, counters, cache, and
  model.
- A cache key includes at least the wire version, target descriptor digest
  or component identity tuple, memory profile, feature set, query kind and
  query schema version, compiler semantics, logical origin with package
  nominal identity and version, module declaration identity, function
  identity and signature (including row binders, effect rows, allowances,
  `requires`, `unwind`, and resource
  contracts), body identity, resolved call indices, option set including the
  selected LTO profile and any explicit full-LTO request, ordered input
  observations, layout identity, proof or evidence identity, source edition,
  artifact container and section codec versions for kinds 1 through 14,
  internal ABI version, ABI
  version record digest, ABI extension flags and extension record digests,
  feature variant set and dispatch table, dynamic symbol and exception/GC
  metadata, debug options and debug section digests, component identity,
  board identity, binding record digests, summary identity with the
  summary-read and body-import distinction, SCC or declaration-group identity
  and group digest, and retention class. The complete target identity
  sequence includes every descriptor field and the component and board
  blocks; a different descriptor produces a different key. The full field
  list is in
  `06-sessions-and-ops/sessions-and-caching.md` section 8.
- A call target index is part of the key because dead-function removal
  can renumber a call.
- A cache hit must produce byte-identical output to a cold build.
- Eviction uses a deterministic rule; active inputs, user outputs,
  lockfiles, and bootstrap seeds are never evicted.
- A Coda artifact uses the LYRA 1.0 container. Kind 1 carries the checked
  interface; kind 2 carries transparent definitions; kind 3 carries
  evidence; kind 4 carries a Wire v1 binary module; kind 5 carries a target
  object, Wasm module, or raw flash image; kind 6 carries a source map; kind
  7 carries dependency observations; kind 8 carries GC metadata; kind 9
  carries unwind metadata; kind 10 carries debug metadata; kind 11 carries
  component metadata; kind 12 carries board metadata; kind 13 carries
  dynamic metadata; and kind 14 carries the ABI extension records. The
  container does not replace the Wire v1 reader. The full mapping is in
  `06-sessions-and-ops/sessions-and-caching.md` and
  `06-sessions-and-ops/versioning-and-security.md`.

## 15. Versioning and feature flags

- Wire major version is `1`; this specification defines minor version
  `0`.
- A reader accepts major 1 and minor 0 only. A newer minor is rejected
  with V102 unless a future specification explicitly defines a
  compatibility mode.
- The module declares a `features` set from the complete v1 feature set:
  `coda.v1.core`, `coda.v1.memory`, `coda.v1.atomics`, `coda.v1.sync`,
  `coda.v1.cert`, `coda.v1.fnptr`, `coda.v1.simd`, `coda.v1.wideint`,
  `coda.v1.f128`, `coda.v1.fin`, `coda.v1.threads`, `coda.v1.tls`,
  `coda.v1.channels`, `coda.v1.async`, `coda.v1.handlers`,
  `coda.v1.effect_rows`, `coda.v1.gc`, `coda.v1.dynamic`, `coda.v1.niche`,
  `coda.v1.fastmath`, `coda.v1.debug`, `coda.v1.board`, `coda.v1.component`,
  `coda.v1.mutable_views`, `coda.v1.feature_dispatch`, `coda.v1.fail`,
  `coda.v1.state_regions`, `coda.v1.arena`, `coda.v1.collections`, and
  `coda.v1.exceptions`.
- A feature is required if the module uses any type, instruction, or
  attribute that belongs to it. A reader must understand every declared
  feature; an unknown feature is rejected with V116 or V102.
- There is no silent downgrade or silent acceptance of an unknown
  required feature.

The canonical feature requirements are:

| Feature | Required when the module uses |
| --- | --- |
| `coda.v1.core` | always; every module requires this feature |
| `coda.v1.memory` | `ptr<AS>`, any pointer instruction, `state`, any state effect, any memory instruction, any global, `trace`, or `cert_disjoint` |
| `coda.v1.atomics` | `atomic_load`, `atomic_store`, `atomic_rmw`, `cmpxchg`, or `fence` |
| `coda.v1.sync` | any `sync` declaration, `state_split`, `state_split_sync`, or `state_merge` |
| `coda.v1.cert` | `cert`, `cert_disjoint`, or `state_split` |
| `coda.v1.fnptr` | a `fn` type, function reference, `addr_of` of a function, `call_indirect`, or `tailcall_indirect` |
| `coda.v1.simd` | any `vector<T, N>` or `mask<N>` type or any vector or mask instruction |
| `coda.v1.wideint` | `int<N>` or `uint<N>` with `N` outside the closed 8/16/32/64/128 set or any instruction on such a type |
| `coda.v1.f128` | `f128` or any `f128` operation |
| `coda.v1.fin` | `fin<N>`, `range<T, L, H>`, `range_from_int`, or `range_to_int` |
| `coda.v1.threads` | a thread instruction, a `thread<R, T>` handle, or the `blocking` effect |
| `coda.v1.tls` | a `ptr<6>` type, a thread-local access, a `thread_local` declaration, `tls_get`, or `tls_set` |
| `coda.v1.channels` | a `channel<T>` type or a channel instruction |
| `coda.v1.async` | a `future<R, T>` or `task<R, T>` type, an async instruction, or the `async` effect |
| `coda.v1.handlers` | a `handler<H>` or `cont<A, B>` type, a handler instruction, or the `handler` effect |
| `coda.v1.effect_rows` | a row with a row variable or allowance, a declared `effect` operation, or a parameterized operation item |
| `coda.v1.gc` | a `gc<AS>` type, a GC instruction, or the `gc` effect |
| `coda.v1.fail` | `fail`, `try`, `alloc_try`, a failure handler, or the `fail` effect |
| `coda.v1.state_regions` | a `region` declaration, a `region<@r>` type, a region instruction, or the `region` effect |
| `coda.v1.exceptions` | an exception declaration or type, a throw/catch/landing-pad instruction, or the `throw` effect |
| `coda.v1.dynamic` | a dynamic import or export, a dynamic instruction, or the `dynamic` effect |
| `coda.v1.debug` | a core debug record |
| `coda.v1.feature_dispatch` | `feature_test`, a `requires` attribute, a dispatch table, or a per-function feature variant |
| `coda.v1.niche` | an `enum niche` type |
| `coda.v1.fastmath` | a fast-math attribute |
| `coda.v1.arena` | an `alloc` with kind `arena` or a stack/arena scope lowering |
| `coda.v1.mutable_views` | `mut slice<T>` or `mut span` |
| `coda.v1.collections` | a `slice<T>`, `mut slice<T>`, `span`, `mut span`, `owned_span`, `vec<T>`, or `tuple<...>` type or instruction |
| `coda.v1.component` | a Wasm Component, WIT world, or Canonical ABI profile |
| `coda.v1.board` | a board, Thumb, or AAPCS32 target profile |

The feature set is closed under these implications:

- `coda.v1.atomics`, `coda.v1.sync`, and `coda.v1.cert` imply
  `coda.v1.memory`;
- `coda.v1.threads`, `coda.v1.tls`, `coda.v1.gc`, `coda.v1.dynamic`,
  `coda.v1.state_regions`, `coda.v1.arena`, and `coda.v1.collections` imply
  `coda.v1.memory`;
- `coda.v1.mutable_views` implies `coda.v1.collections`;
- `coda.v1.state_regions` implies `coda.v1.effect_rows`;
- `coda.v1.handlers`, `coda.v1.fail`, and `coda.v1.exceptions` additionally
  require `coda.v1.effect_rows` when the construct uses a parameterized
  operation item or a general effect row;
- a module targeting `thumbv7m-unknown-none-eabi` must declare
  `coda.v1.board`; a module targeting `wasm32-component` must declare
  `coda.v1.component`.

`state_split` requires `coda.v1.sync`, `coda.v1.cert`, and `coda.v1.memory`;
`state_split_sync` and `state_merge` require `coda.v1.sync` and
`coda.v1.memory`; `cert_disjoint` requires `coda.v1.cert` and
`coda.v1.memory`. A module that uses a construct without declaring its
feature is rejected with V116. The module feature count is at most 30. A
target feature is not a module feature; target features are declared in the
target descriptor.

## 16. ADR index

The ADR ledger expands each entry with context, decision, consequences,
and rejected alternatives.

| ADR | Decision |
| --- | --- |
| ADR-001 | Coda is standalone and source-language independent. |
| ADR-002 | Current name is Coda; Plectra is the legacy name. |
| ADR-003 | Wire v0 is frozen; Wire v1 is a new format with its own reader. |
| ADR-004 | Wire v1 uses typed SSA. |
| ADR-005 | Basic blocks use block parameters instead of phi nodes. |
| ADR-006 | The CFG and terminators are explicit. |
| ADR-007 | The v1 type set is closed; vector, f128, and arbitrary widths are out of scope. |
| ADR-008 | Type aliases are transparent and type equality is structural. |
| ADR-009 | Enums are tagged; niche layouts are not in v1. |
| ADR-010 | There is no undef, poison, or freeze; invalid operations trap or are rejected. |
| ADR-011 | Traps are explicit and occur before mutation. |
| ADR-012 | Memory and effects use an explicit linear state token. |
| ADR-013 | Disjointness uses a linear certificate token. |
| ADR-014 | Branch edges transfer state exclusively. |
| ADR-015 | Control-flow joins intersect authority; state merges union matching split grants; neither mints. |
| ADR-016 | Concurrent split/merge requires a certificate or a declared sync protocol. |
| ADR-017 | Atomics and memory orderings are explicit. |
| ADR-018 | Volatile and MMIO behavior is explicit. |
| ADR-019 | External trace events are explicit. |
| ADR-020 | Pointer provenance and allocation origins are verifier state. |
| ADR-021 | Pointers are opaque and carry an address space. |
| ADR-022 | Freestanding target profiles do not require libc, CRT, or a runtime. |
| ADR-023 | Internal and external ABIs are separate; the internal ABI is version 1 with an ABI version record and binding writeability. |
| ADR-024 | Effects are split into state effects and control effects. |
| ADR-025 | State-pure functions have no state parameter or result. |
| ADR-026 | Multiple results are signature-level lists. |
| ADR-027 | Function references and indirect calls are in v1. |
| ADR-028 | Tail calls are in v1. |
| ADR-029 | Exceptions and unwinding are absent; traps are terminal. |
| ADR-030 | Async/coroutine intrinsics are absent; lower to state machines, and v1 `max_suspensions` is 0. |
| ADR-031 | SIMD/vector types are reserved for a later wire version. |
| ADR-032 | Aggregate layout is deterministic; padding is unspecified and not poison. |
| ADR-033 | Globals have static origins and constant-expression initializers. |
| ADR-034 | Resource contracts are function attributes checked by a separate checker. |
| ADR-035 | Ownership, borrowing, and linearity are frontend concerns; Coda enforces runtime state and permissions. |
| ADR-036 | Wire v1 uses text and binary; JSON is not a v1 encoding. |
| ADR-037 | The binary encoding is canonical and deterministic; the writer emits canonical text. |
| ADR-038 | Versioning uses major, minor, and required feature flags; no silent acceptance. |
| ADR-039 | Error namespaces are P (v0), V (v1 verifier), and T (runtime traps). |
| ADR-040 | Limits are normative and deterministic. |
| ADR-041 | Passes have explicit pre/postconditions and simulation relations. |
| ADR-042 | Translation validation uses proof records and independent checkers. |
| ADR-043 | The cost model and optimization budgets are deterministic; LTO profiles and summary identity are recorded. |
| ADR-044 | The v1 pass pipeline is a closed set; LTO is a build and link layer. |
| ADR-045 | Sessions and caching are architecture-level and content-addressed. |
| ADR-046 | Coda artifacts use LYRA 1.0 container sections; Wire v1 keeps its own reader. |
| ADR-047 | ELF64 is the first native object format; x86_64 and aarch64; static linking in v1. |
| ADR-048 | Wasm Core, WASI Preview 1, and Component are target profiles; Wasm is not the IR. |
| ADR-049 | Mach-O and PE/COFF are future target profiles. |
| ADR-050 | B0 is the seed image and executor; C0 owns syntax, typing, and ELF; Coda is an optional backend that later becomes the main backend. |
| ADR-051 | Coda does not depend on Lyren proof terms; Lyren erases evidence before lowering. |
| ADR-052 | Debug information and source maps live in artifact sections, not core Wire v1. |
| ADR-053 | Untrusted input is verified before execution; no remote cache trust; explicit sandbox boundaries. |
| ADR-054 | Testing uses a reference interpreter, differential tests, and negative verifier cases. |
| ADR-055 | v0-to-v1 migration is explicit; v0 semantics are preserved and never silently upgraded. |
| ADR-056 | Authority is a range-granular grant set; atomic and volatile are initial authority; split, merge, and join have separate rules. |
| ADR-057 | The internal `coda` ABI version is 1 and every object, module, and executable carries an ABI version record. |
| ADR-058 | Wire v1 stays a closed core; Lyren 0.15 feature coverage and lowering contracts are explicit. |
| ADR-059 | LTO is a build and link layer with summary and body selection; the closed pass set is unchanged. |
| ADR-060 | `max_suspensions` is 0 in v1; suspension is a future wire version. |
| ADR-061 | `cert_disjoint` is consumed by a same-block `state_split`; `state_split` has no runtime trap; `state_split_sync` T15 covers only the modeled protocol. |
| ADR-062 | Variable-length boundary data fixes the five points, including writeability, in the binding record. |
| ADR-063 | Coda translation validation covers Coda passes; the Lyren-to-Coda adapter has separate validation obligations. |
| ADR-064 | Wire v1 is the complete Lyren 0.15 target; no required feature is deferred to a later wire version. |
| ADR-065 | The v1 effect position is a general row over the complete 20-token effect set, with allowances, parameterized operation items, and handler subtraction of explicit items. |
| ADR-066 | State is per thread, and thread, future, task, region, continuation, and handler handles are linear with explicit state transfer. |
| ADR-067 | GC references, exception unwinding, and recoverable failure are distinct typed mechanisms; a trap remains terminal and is not catchable. |
| ADR-068 | The complete target identity sequence and the 42-byte `CABI` record with 16-bit extension flags and `CABX` records are the v1 target and ABI identity. |

ADR-007, ADR-009, ADR-029, ADR-030, ADR-031, ADR-047, ADR-049, ADR-052,
ADR-058, and ADR-060 are superseded by ADR-064. Their feature-specific
restrictions remain historical records.

## 17. File map

| File | Role |
| --- | --- |
| `README.md` | specification index, reading guide, glossary, and word-count inventory |
| `MASTER-LEDGER.md` | authoritative names, types, instructions, error codes, trap codes, targets, limits, effects, memory-model summary, ADR index, and file map |
| `semantics.md` | existing execution, graph-extension, and pass-obligation contract |
| `00-rationale/design-philosophy.md` | position, principles, goals, authority grant model, and resource-contract boundary |
| `00-rationale/comparison-with-other-irs.md` | comparison with LLVM, Cranelift, MLIR, QBE, Wasm |
| `00-rationale/adr-ledger.md` | full ADR records ADR-001 through ADR-068 |
| `01-wire-v0/normative-v0.md` | current Wire v0 normative behavior |
| `01-wire-v0/v0-to-v1-migration.md` | compatibility and migration |
| `02-ir-v1/wire-format.md` | v1 text/binary grammar and encoding |
| `02-ir-v1/type-system.md` | primitive, vector, wide, range, view, handle, function, and aggregate types; effect rows; layout; equality; linear placement |
| `02-ir-v1/cfg-and-ssa.md` | module/function/block/dominance/SSA |
| `02-ir-v1/instructions-scalar.md` | scalar, wide, `f128`, range, vector, mask, float, bit, comparison, conversion instructions |
| `02-ir-v1/instructions-control.md` | calls, branches, returns, traps, divergence, threads, channels, async, handlers, fail, exceptions, dynamic linking, feature dispatch |
| `02-ir-v1/instructions-aggregate.md` | struct, enum, niche, array, tuple, select, view, and collection instructions |
| `02-ir-v1/instructions-pointer.md` | pointer arithmetic, conversions, vector memory, view memory, GC, TLS, and region memory |
| `02-ir-v1/modules-and-symbols.md` | module structure, features, target descriptor, effect/region/exception/thread-local/dynamic/dispatch/debug declarations, imports, exports, linkage, visibility, symbols |
| `03-memory-and-effects/memory-model.md` | origins, liveness, authority grants, provenance, alignment |
| `03-memory-and-effects/state-tokens-and-linearity.md` | state token linearity, branch/join, split/merge, certificate ordering |
| `03-memory-and-effects/instructions-memory.md` | memory instruction reference |
| `03-memory-and-effects/effects-and-concurrency.md` | the 20-token effect set, general effect rows, threads, channels, async, handlers, fail, regions, GC, exceptions, dynamic linking, feature dispatch, resource contracts |
| `04-verification/static-verifier.md` | all verifier rules, V630-V651 and V720-V739, and error codes |
| `04-verification/operational-semantics.md` | reference interpreter transitions, scheduler, handlers, GC, exceptions, and fuel |
| `04-verification/pass-interface.md` | pass contracts, cost model, budgets, summary and LTO identity |
| `04-verification/translation-validation.md` | simulation relation, proof records, validators |
| `05-targets-and-abi/target-descriptor.md` | target descriptor, the 12 v1 target profiles, complete identity sequence, component and board identity |
| `05-targets-and-abi/abi-and-calling-convention.md` | internal/external ABI, internal ABI version 1, the 42-byte `CABI` record, `CABX` extension records, argument classification, and binding writeability |
| `05-targets-and-abi/lowering-pipeline.md` | instruction selection before register allocation, frames, ABI version record, and LTO boundary |
| `05-targets-and-abi/backend-elf64.md` | ELF64 x86_64/aarch64 output, relocation, linking, dynamic symbols, unwind, GC, and debug |
| `05-targets-and-abi/backend-wasm.md` | Wasm Core/WASI output, the v1 Component backend, ABI version record, and WIT |
| `05-targets-and-abi/backend-future.md` | Mach-O, PE/COFF, board, Thumb, and AAPCS32 backends |
| `06-sessions-and-ops/sessions-and-caching.md` | sessions, 20-field cache keys with target/ABI/feature metadata, summary and LTO identity, invalidation, rollback, eviction |
| `06-sessions-and-ops/versioning-and-security.md` | versioning, the complete target and ABI axes, artifact container, security |
| `07-roadmap/implementation-roadmap.md` | phases 0 through 7, build profiles and LTO table |
| `07-roadmap/lyren-and-b0-integration.md` | Lyren/B0/C0-C3/self-host integration, feature coverage matrix, lowering contracts, adapter validation boundary, and build profiles and LTO |
| `08-cookbook/examples-basics.md` | v0/v1 arithmetic, recursion, branch, loop, wide and vector forms |
| `08-cookbook/examples-memory-and-effects.md` | memory, authority grants, control-flow join intersection, state split and merge union, atomics, traps, effect rows, threads, async, handlers, GC, exceptions |
| `08-cookbook/examples-end-to-end.md` | Lyren source to v1 IR to Wasm/x86_64, authority grants, and binding writeability boundary |
| `08-cookbook/examples-negative-verifier.md` | invalid IR and verifier diagnostics |
