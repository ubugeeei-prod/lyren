# Design decisions

[Specification](README.md) · Book pp. 200–201 · [Open questions](open.md)

These numbers follow the discussion order in draft 0.15. They are independent of the R-series conformance rules. A direction can be adopted while a detailed algorithm is still open. Follow each page number to its English chapter. The number itself locates the original book discussion.

## Adopted directions

| ID | Page | Decision |
| --- | --- | --- |
| D01 | [18](resources.md) | Separate the recursive equation from finite runtime placement and its costs. |
| D02 | [41](types.md) | Require termination for logical computation. Track possible divergence in programs. |
| D03 | [11](language.md) | Check mutually recursive declarations as a dependency group. |
| D04 | [19](types.md) | Let constructor results refine the indices of an inductive family. |
| D05 | [19](types.md) | Omit impossible alternatives only with checked evidence of impossibility. |
| D06 | [100](types.md) | Search for evidence within a bounded scope and check the resulting term. |
| D07 | [33](types.md) | Infer implicit arguments from constraints and admit explicit witnesses. |
| D08 | [63](resources.md) | Track usage separately from inference. Erase only computationally irrelevant evidence. |
| D09 | [51](resources.md) | Borrow automatically for a required reference when the place and lifetime permit it. |
| D10 | [52](resources.md) | Generalize justified region relationships and preserve the source of a returned borrow. |
| D11 | [51](language.md) | Introduce mutable places explicitly and check exclusive access for updates. |
| D12 | [53](resources.md) | Infer captures from actual reads, writes and consumption. |
| D13 | [53](resources.md) | Derive shared, exclusive or single-use invocation from the captured state. |
| D14 | [41](resources.md) | Hide local state only if its references and observable state effects cannot escape. |
| D15 | [41](resources.md) | Account for allocation and execution costs separately from extensional purity. |
| D16 | [57](resources.md) | Select the allocator at the allocation boundary and retain its release contract. |
| D17 | [57](resources.md) | Account for exhaustion rather than assuming every allocation succeeds. |
| D18 | [42](resources.md) | Represent a failure as data with result or as a handled fail effect. |
| D19 | [42](resources.md) | Retain distinguishable alternatives when composing failures. |
| D20 | [12](language.md) | Bind the remaining sequence as a continuation using let and with. |
| D21 | [28](language.md) | Supply an explicit final callback through postfix with. |
| D22 | [30](language.md) | Scope the exit operation to the computation it can leave. |
| D23 | [90](resources.md) | Model production as suspension with retained state and explicit cleanup. |
| D24 | [43](resources.md) | Check the captured environment against the number of allowed resumptions. |
| D25 | [89](resources.md) | Distinguish retaining a future from scheduling it with fork. |
| D26 | [89](resources.md) | Await with postfix syntax and express overlap explicitly. |
| D27 | [88](resources.md) | Keep scoped children within the parent's lifetime. |
| D28 | [91](resources.md) | Count the first attempt and propagate parent cancellation. |
| D29 | [69](resources.md) | Run deferred cleanup in reverse acquisition order on exit paths. |
| D30 | [93](resources.md) | Preserve sequential and concurrent failure structure. |
| D31 | [108](resources.md) | Check no_std, no_heap and no_alloc as independent restrictions on reachable work. |
| D32 | [74](resources.md) | Keep logical length distinct from available storage. |
| D33 | [72](resources.md) | Discharge bounds by proof or retain a dynamic check. |
| D34 | [72](resources.md) | Track moved elements and prevent reads from uninitialized places. |
| D35 | [73](resources.md) | Require evidence before granting simultaneous disjoint mutable views. |
| D36 | [98](types.md) | Track the states relevant to each operation across transitions. |
| D37 | [98](types.md) | Refine a carrier with a checked predicate. |
| D38 | [98](types.md) | Relate pre-state and post-state of a mutable argument. |
| D39 | [99](types.md) | State a theorem about an existing implementation independently. |
| D40 | [99](types.md) | Scope proof rules explicitly and recheck their results. |
| D41 | [101](types.md) | Let interactive steps build independently checkable evidence. |
| D42 | [101](types.md) | Report local goals and block publication of unsolved obligations. |
| D43 | [33](types.md) | Generalize only eligible signature names. Diagnose unbound program names. |
| D44 | [34](types.md) | Reuse definitions at distinct admissible universe levels. |
| D45 | [34](types.md) | Solve level constraints separately from machine arithmetic. |
| D46 | [34](types.md) | Require explicit lifting between distinct non-cumulative universes. |
| D47 | [118](types.md) | Characterize propositions by paths between any two inhabitants. |
| D48 | [96](types.md) | Distinguish executable comparison from path equality. |
| D49 | [117](types.md) | Abstract over an interval with checked endpoints. |
| D50 | [120](types.md) | Allow the carrier of a path to vary along the interval. |
| D51 | [121](types.md) | Transport terms along type paths with a checked computation rule. |
| D52 | [122](types.md) | Build a path of types from an equivalence and specify its transport behavior. |
| D53 | [124](types.md) | Admit path constructors and check their images during elimination. |

## Recommendations in the original ledger

The later draft fixes individual observations, including R037–R048 on staging and R096, R119 and R130–R132 on machine arithmetic. These examples do not ratify every part of a proposal.

| ID | Page | Proposal |
| --- | --- | --- |
| D54 | [19](language.md) | Use alternatives with payloads and state a constructor result where needed. |
| D55 | [18](types.md) | Check strict positivity before admitting inductive eliminators. |
| D56 | [90](resources.md) | Check productivity of observations independently of ordinary termination. |
| D57 | [36](types.md) | Express operations and associated laws as ordinary dictionaries. |
| D58 | [36](types.md) | Prefer explicit evidence, then unique local evidence, then defining-origin evidence. |
| D59 | [36](types.md) | Pass type constructors as terms with function types between universes. |
| D60 | [37](types.md) | Project associated types from evidence and express type families by functions. |
| D61 | [37](types.md) | Request dynamic dispatch explicitly and expose its representation cost. |
| D62 | [46](types.md) | Use comptime for deterministic static evaluation with tracked inputs. |
| D63 | [47](types.md) | Reflect through typed, visibility-aware descriptions. |
| D64 | [47](types.md) | Derive ordinary declarations and check the generated terms. |
| D65 | [45](data.md) | Separate checked literal range from fixed-width arithmetic overflow. |
| D66 | [45](data.md) | Use strict bit operations and explicit width and shift constraints. |
| D67 | [81](resources.md) | Distinguish optimizable internal layout from fixed external representations. |
| D68 | [81](resources.md) | Preserve address-space distinctions across pointer operations. |
| D69 | [83](resources.md) | Keep unsafe obligations local and state the invariants required by safe callers. |
| D70 | [105](library.md) | Expose primitives through env and stable library projections. |
