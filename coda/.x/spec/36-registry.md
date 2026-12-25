# Coda Wire alpha registry

[← 35-decisions-10](35-decisions-10.md) · [Contents](README.md) · [36-registry-02 →](36-registry-02.md)

[Coda Wire alpha](contracts.md#extension-proposal) · “Wire v1” here denotes this proposal · Part 1 of 4

This chapter continues in the following files.

- [36 · 5. Instruction set](36-registry-02.md)
- [36 · 8. Calling conventions and memory orderings](36-registry-03.md)
- [36 · 11. Targets](36-registry-04.md)

Status: master ledger of the design proposal **Coda Wire alpha**. “Wire v1”
below means this proposal and not the upstream JSON graph format. The
[README](README.md) states what "normative" means before approval.
This registry fixes the names, types, instructions, error codes, trap codes,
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
- The exchange format is the JSON of upstream Wire v1, which receives the forms
  of this proposal step by step (ADR-069). The canonical text form is a notation
  for these documents, and the canonical binary form is on hold.
- A v0 reader must never accept a v1 module as v0. A v1 reader may expose
  a separate v0 compatibility mode; it must not silently upgrade v0
  semantics to v1 semantics.
- [Chapter 43](43-lyren.md) selects what Lyren needs, and it wins for modules
  that come from Lyren.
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
- No Lyren 0.15 requirement is deferred to a later wire version. A front end may
  still lower a source feature to words, calls and branches, and for Lyren it
  does so for most of the 30 (ADR-075).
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
  `17-wire.md`.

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
- The layout algorithm is defined in `03-types.md`:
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
  `11-state.md` and
  `14-verifier.md`.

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
  `12-effects.md` section 14. A handler
  subtracts only explicit items; an operation hidden in a tail variable
  cannot be subtracted. A function type is covariant in its effect row. The
  adapter records the source row and the Coda row.
