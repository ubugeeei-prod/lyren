# Design decisions

[36 · Foreign interoperability and freestanding systems](36-freestanding.md) · [Contents](README.md) · [38 · Rule concordance](38-rules.md)

[Specification](README.md) · Book pp. 200–201 · [Open questions](39-open.md)

These numbers follow the discussion order in draft 0.15. They are independent of the R-series conformance rules. A direction can be adopted while a detailed algorithm is still open. Follow each page number to its English chapter. The number itself locates the original book discussion.

## Adopted directions

| ID | Page | Decision |
| --- | --- | --- |
| D01 | [18](21-resources.md) | Separate the recursive equation from finite runtime placement and its costs. |
| D02 | [41](09-types.md) | Require termination for logical computation. Track possible divergence in programs. |
| D03 | [11](02-language.md) | Check mutually recursive declarations as a dependency group. |
| D04 | [19](09-types.md) | Let constructor results refine the indices of an inductive family. |
| D05 | [19](09-types.md) | Omit impossible alternatives only with checked evidence of impossibility. |
| D06 | [100](09-types.md) | Search for evidence within a bounded scope and check the resulting term. |
| D07 | [33](09-types.md) | Infer implicit arguments from constraints and admit explicit witnesses. |
| D08 | [63](21-resources.md) | Track usage separately from inference. Erase only computationally irrelevant evidence. |
| D09 | [51](21-resources.md) | Borrow automatically for a required reference when the place and lifetime permit it. |
| D10 | [52](21-resources.md) | Generalize justified region relationships and preserve the source of a returned borrow. |
| D11 | [51](02-language.md) | Introduce mutable places explicitly and check exclusive access for updates. |
| D12 | [53](21-resources.md) | Infer captures from actual reads, writes and consumption. |
| D13 | [53](21-resources.md) | Derive shared, exclusive or single-use invocation from the captured state. |
| D14 | [41](21-resources.md) | Hide local state only if its references and observable state effects cannot escape. |
| D15 | [41](21-resources.md) | Account for allocation and execution costs separately from extensional purity. |
| D16 | [57](21-resources.md) | Select the allocator at the allocation boundary and retain its release contract. |
| D17 | [57](21-resources.md) | Account for exhaustion rather than assuming every allocation succeeds. |
| D18 | [42](21-resources.md) | Represent a failure as data with result or as a handled fail effect. |
| D19 | [42](21-resources.md) | Retain distinguishable alternatives when composing failures. |
| D20 | [12](02-language.md) | Bind the remaining sequence as a continuation using let and with. |
| D21 | [28](02-language.md) | Supply an explicit final callback through postfix with. |
| D22 | [30](02-language.md) | Scope the exit operation to the computation it can leave. |
| D23 | [90](21-resources.md) | Model production as suspension with retained state and explicit cleanup. |
| D24 | [43](21-resources.md) | Check the captured environment against the number of allowed resumptions. |
| D25 | [89](21-resources.md) | Distinguish retaining a future from scheduling it with fork. |
| D26 | [89](21-resources.md) | Await with postfix syntax and express overlap explicitly. |
| D27 | [88](21-resources.md) | Keep scoped children within the parent's lifetime. |
| D28 | [91](21-resources.md) | Count the first attempt and propagate parent cancellation. |
| D29 | [69](21-resources.md) | Run deferred cleanup in reverse acquisition order on exit paths. |
| D30 | [93](21-resources.md) | Preserve sequential and concurrent failure structure. |
| D31 | [108](21-resources.md) | Check no_std, no_heap and no_alloc as independent restrictions on reachable work. |
| D32 | [74](21-resources.md) | Keep logical length distinct from available storage. |
| D33 | [72](21-resources.md) | Discharge bounds by proof or retain a dynamic check. |
| D34 | [72](21-resources.md) | Track moved elements and prevent reads from uninitialized places. |
| D35 | [73](21-resources.md) | Require evidence before granting simultaneous disjoint mutable views. |
| D36 | [98](09-types.md) | Track the states relevant to each operation across transitions. |
| D37 | [98](09-types.md) | Refine a carrier with a checked predicate. |
| D38 | [98](09-types.md) | Relate pre-state and post-state of a mutable argument. |
| D39 | [99](09-types.md) | State a theorem about an existing implementation independently. |
| D40 | [99](09-types.md) | Scope proof rules explicitly and recheck their results. |
| D41 | [101](09-types.md) | Let interactive steps build independently checkable evidence. |
| D42 | [101](09-types.md) | Report local goals and block publication of unsolved obligations. |
| D43 | [33](09-types.md) | Generalize only eligible signature names. Diagnose unbound program names. |
| D44 | [34](09-types.md) | Reuse definitions at distinct admissible universe levels. |
| D45 | [34](09-types.md) | Solve level constraints separately from machine arithmetic. |
| D46 | [34](09-types.md) | Require explicit lifting between distinct non-cumulative universes. |
| D47 | [118](09-types.md) | Characterize propositions by paths between any two inhabitants. |
| D48 | [96](09-types.md) | Distinguish executable comparison from path equality. |
| D49 | [117](09-types.md) | Abstract over an interval with checked endpoints. |
| D50 | [120](09-types.md) | Allow the carrier of a path to vary along the interval. |
| D51 | [121](09-types.md) | Transport terms along type paths with a checked computation rule. |
| D52 | [122](09-types.md) | Build a path of types from an equivalence and specify its transport behavior. |
| D53 | [124](09-types.md) | Admit path constructors and check their images during elimination. |

## Decided after the draft

The owner chose these on 2026-12-25 between written alternatives. Each issue holds
them, with the reason.

| ID | Page | Decision | Issue |
| --- | --- | --- | --- |
| D71 | [21](21-resources.md#copying) | A value copies if everything that it holds copies. `new` makes an owner. | [#2631](https://github.com/ubugeeei-prod/lyren/issues/2631) |
| D72 | [28](28-computation.md#operations-of-a-program) | An operation is a function without a value, and a handler is a function by clauses. No keyword defines either. | [#2630](https://github.com/ubugeeei-prod/lyren/issues/2630) |
| D73 | [35](35-abi.md#foreign-functions) | A function of another language has the body `foreign`, which names its symbol and vouches for its signature. | [#2629](https://github.com/ubugeeei-prod/lyren/issues/2629) |
| D74 | [19](19-services.md#streams-of-a-program) | A program asks the host by operations, and the result of `main` is its status. | [#2628](https://github.com/ubugeeei-prod/lyren/issues/2628) |
| D75 | [18](18-interfaces.md#one-operation-one-name) | An operation of several types is one general function, as `len`, and the type of the data chooses the implementation. | [#2926](https://github.com/ubugeeei-prod/lyren/issues/2926) |
| D76 | [35](35-abi.md#features-of-the-processor) | A test for a feature of the processor gives evidence, and a function that needs the feature asks for it. | [#2927](https://github.com/ubugeeei-prod/lyren/issues/2927) |
| D77 | [15](15-numeric.md#one-module-for-each-type) | All functions on a type of numbers stand in the module with the name of the type. | [#2950](https://github.com/ubugeeei-prod/lyren/issues/2950) |
| D78 | [00](00-design.md#three-measures) | Judge every design by three measures: general, controllable and free of cost. | [#2926](https://github.com/ubugeeei-prod/lyren/issues/2926) |
| D79 | [03](03-syntax.md#tokens-and-source-spans) | No source holds a character that reorders its text, since a reviewer would read other code than the compiler ([CVE-2021-42574](https://nvd.nist.gov/vuln/detail/CVE-2021-42574)). A literal writes it with an escape. | [#2991](https://github.com/ubugeeei-prod/lyren/issues/2991) |

The book keeps the words of its draft. Read its `length xs` as `len xs`,
`cpu.features.avx2` as `cpu.find avx2`, `target.features.avx2` as `env.target.find avx2`,
`std.num.trailing_zeros` as the general `trailing_zeros`, `std.num.parse_f64` as
`f64.parse`, `std.num.f64_le_bytes` as `f64.bytes_le`, and `std.num.decimal n` as
`"${n}"`.

## Recommendations in the original ledger

The later draft fixes individual observations, including R037–R048 on staging and R096, R119 and R130–R132 on machine arithmetic. These examples do not ratify every part of a proposal.

| ID | Page | Proposal |
| --- | --- | --- |
| D54 | [19](02-language.md) | Use alternatives with payloads and state a constructor result where needed. |
| D55 | [18](09-types.md) | Check strict positivity before admitting inductive eliminators. |
| D56 | [90](21-resources.md) | Check productivity of observations independently of ordinary termination. |
| D57 | [36](09-types.md) | Express operations and associated laws as ordinary dictionaries. |
| D58 | [36](09-types.md) | Prefer explicit evidence, then unique local evidence, then defining-origin evidence. |
| D59 | [36](09-types.md) | Pass type constructors as terms with function types between universes. |
| D60 | [37](09-types.md) | Project associated types from evidence and express type families by functions. |
| D61 | [37](09-types.md) | Request dynamic dispatch explicitly and expose its representation cost. |
| D62 | [46](09-types.md) | Use comptime for deterministic static evaluation with tracked inputs. |
| D63 | [47](09-types.md) | Reflect through typed, visibility-aware descriptions. |
| D64 | [47](09-types.md) | Derive ordinary declarations and check the generated terms. |
| D65 | [45](14-data.md) | Separate checked literal range from fixed-width arithmetic overflow. |
| D66 | [45](14-data.md) | Use strict bit operations and explicit width and shift constraints. |
| D67 | [81](21-resources.md) | Distinguish optimizable internal layout from fixed external representations. |
| D68 | [81](21-resources.md) | Preserve address-space distinctions across pointer operations. |
| D69 | [83](21-resources.md) | Keep unsafe obligations local and state the invariants required by safe callers. |
| D70 | [105](17-library.md) | Expose primitives through env and stable library projections. |
