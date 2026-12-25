# Rule concordance

[37 · Design decisions](37-decisions.md) · [Contents](README.md) · [39 · Decision queue](39-open.md)

[Specification](README.md) · [Canonical laws](rules.files) · [Observation protocol](../../../tests/README.md)

Each ID opens the exact source fixture. The observation opens its expected record, including context and form. The page is in draft 0.15. R204 deliberately contains malformed bytes. Read its raw file when verifying the input. An expectation is independent of runner support.

## Usage and ownership

| Source | Rule | Page | Observation |
| --- | --- | --- | --- |
| [R001](../tests/ownership/owners/moves.lyr#L9) | [Duplication](rules/01-usage-and-ownership.json#L6) | 322 | [infer](../tests/ownership/owners/moves.lyr#L18) |
| [R002](../tests/ownership/owners/moves.lyr#L23) | [Drop](rules/01-usage-and-ownership.json#L12) | 322 | [infer](../tests/ownership/owners/moves.lyr#L32) |
| [R003](../tests/types/specialization/specialization.lyr#L8) | [Erasure](rules/01-usage-and-ownership.json#L18) | 322 | [ir](../tests/types/specialization/specialization.lyr#L18) |
| [R004](../tests/ownership/owners/closures.lyr#L10) | [Capture](rules/01-usage-and-ownership.json#L24) | 322 | [check](../tests/ownership/owners/closures.lyr#L20) |
| [R005](../tests/ownership/owners/closures.lyr#L24) | [Invocation](rules/01-usage-and-ownership.json#L30) | 323 | [check](../tests/ownership/owners/closures.lyr#L34) |
| [R006](../tests/ownership/owners/closures.lyr#L39) | [Iteration](rules/01-usage-and-ownership.json#L36) | 323 | [check](../tests/ownership/owners/closures.lyr#L51) |
| [R007](../tests/ownership/owners/moves.lyr#L37) | [Paths](rules/01-usage-and-ownership.json#L42) | 323 | [check](../tests/ownership/owners/moves.lyr#L49) |
| [R008](../tests/ownership/owners/moves.lyr#L54) | [Guards](rules/01-usage-and-ownership.json#L48) | 323 | [check](../tests/ownership/owners/moves.lyr#L67) |
| [R009](../tests/ownership/owners/cleanup.lyr#L10) | [Partial moves](rules/01-usage-and-ownership.json#L54) | 324 | [check](../tests/ownership/owners/cleanup.lyr#L20) |
| [R010](../tests/ownership/owners/cleanup.lyr#L25) | [Fallible close](rules/01-usage-and-ownership.json#L60) | 324 | [check](../tests/ownership/owners/cleanup.lyr#L35) |
| [R011](../tests/ownership/owners/cleanup.lyr#L40) | [Scope](rules/01-usage-and-ownership.json#L66) | 324 | [trace](../tests/ownership/owners/cleanup.lyr#L50) |
| [R012](../tests/ownership/owners/cleanup.lyr#L55) | [Escape](rules/01-usage-and-ownership.json#L72) | 324 | [check](../tests/ownership/owners/cleanup.lyr#L65) |

## Allocation and addresses

| Source | Rule | Page | Observation |
| --- | --- | --- | --- |
| [R013](../tests/ownership/allocation/regions.lyr#L9) | [Placement](rules/02-allocation-and-addresses.json#L6) | 325 | [trace](../tests/ownership/allocation/regions.lyr#L19) |
| [R014](../tests/ownership/allocation/regions.lyr#L24) | [Exhaustion](rules/02-allocation-and-addresses.json#L12) | 325 | [fail](../tests/ownership/allocation/regions.lyr#L34) |
| [R015](../tests/ownership/allocation/regions.lyr#L40) | [Initialization](rules/02-allocation-and-addresses.json#L18) | 325 | [ir](../tests/ownership/allocation/regions.lyr#L50) |
| [R016](../tests/ownership/allocation/pins.lyr#L9) | [Pinning](rules/02-allocation-and-addresses.json#L24) | 325 | [check](../tests/ownership/allocation/pins.lyr#L19) |
| [R017](../tests/ownership/allocation/pins.lyr#L24) | [Local pin](rules/02-allocation-and-addresses.json#L30) | 326 | [check](../tests/ownership/allocation/pins.lyr#L34) |
| [R018](../tests/ownership/allocation/futures.lyr#L12) | [Polling](rules/02-allocation-and-addresses.json#L36) | 326 | [check](../tests/ownership/allocation/futures.lyr#L22) |
| [R019](../tests/ownership/allocation/futures.lyr#L26) | [Movable future](rules/02-allocation-and-addresses.json#L42) | 326 | [check](../tests/ownership/allocation/futures.lyr#L36) |
| [R020](../tests/ownership/allocation/futures.lyr#L41) | [Cancellation](rules/02-allocation-and-addresses.json#L48) | 326 | [trace](../tests/ownership/allocation/futures.lyr#L51) |

## Concurrency and derivation

| Source | Rule | Page | Observation |
| --- | --- | --- | --- |
| [R021](../tests/effects/tasks/tasks.lyr#L12) | [Pending work](rules/03-concurrency-and-derivation.json#L6) | 327 | [check](../tests/effects/tasks/tasks.lyr#L22) |
| [R022](../tests/effects/tasks/tasks.lyr#L26) | [Race](rules/03-concurrency-and-derivation.json#L12) | 327 | [trace](../tests/effects/tasks/tasks.lyr#L36) |
| [R023](../tests/effects/tasks/tasks.lyr#L41) | [Join](rules/03-concurrency-and-derivation.json#L18) | 327 | [value](../tests/effects/tasks/tasks.lyr#L51) |
| [R024](../tests/effects/tasks/tasks.lyr#L56) | [Child lifetime](rules/03-concurrency-and-derivation.json#L24) | 327 | [check](../tests/effects/tasks/tasks.lyr#L66) |
| [R025](../tests/effects/tasks/tasks.lyr#L71) | [Executor](rules/03-concurrency-and-derivation.json#L30) | 328 | [check](../tests/effects/tasks/tasks.lyr#L81) |
| [R026](../tests/effects/tasks/tasks.lyr#L87) | [Propagation](rules/03-concurrency-and-derivation.json#L36) | 328 | [infer](../tests/effects/tasks/tasks.lyr#L96) |
| [R027](../tests/types/specialization/dictionaries.lyr#L11) | [Derivation](rules/03-concurrency-and-derivation.json#L42) | 328 | [infer](../tests/types/specialization/dictionaries.lyr#L21) |
| [R028](../tests/types/specialization/dictionaries.lyr#L26) | [Default dictionary](rules/03-concurrency-and-derivation.json#L48) | 328 | [value](../tests/types/specialization/dictionaries.lyr#L36) |
| [R029](../tests/types/specialization/dictionaries.lyr#L41) | [Local dictionary](rules/03-concurrency-and-derivation.json#L54) | 329 | [check](../tests/types/specialization/dictionaries.lyr#L51) |
| [R030](../tests/types/specialization/specialization.lyr#L39) | [Specialization](rules/03-concurrency-and-derivation.json#L60) | 329 | [value](../tests/types/specialization/specialization.lyr#L51) |
| [R031](../tests/types/specialization/specialization.lyr#L57) | [CPU features](rules/03-concurrency-and-derivation.json#L66) | 329 | [ir](../tests/types/specialization/specialization.lyr#L67) |
| [R032](../tests/evaluation/numbers/constructions.lyr#L128) | [Matrix product](rules/03-concurrency-and-derivation.json#L72) | 329 | [infer](../tests/evaluation/numbers/constructions.lyr#L138) |
| [R033](../tests/evaluation/numbers/constructions.lyr#L143) | [Dynamic shape](rules/03-concurrency-and-derivation.json#L78) | 330 | [fail](../tests/evaluation/numbers/constructions.lyr#L153) |
| [R034](../tests/types/proofs/proofs.lyr#L13) | [Refinement](rules/03-concurrency-and-derivation.json#L84) | 330 | [check](../tests/types/proofs/proofs.lyr#L23) |
| [R035](../tests/types/proofs/proofs.lyr#L28) | [Search](rules/03-concurrency-and-derivation.json#L90) | 330 | [property](../tests/types/proofs/proofs.lyr#L38) |
| [R036](../tests/types/proofs/proofs.lyr#L43) | [Tactics](rules/03-concurrency-and-derivation.json#L96) | 330 | [prove](../tests/types/proofs/proofs.lyr#L52) |

## Metaprogramming and staging

| Source | Rule | Page | Observation |
| --- | --- | --- | --- |
| [R037](../tests/effects/staging/quotation.lyr#L9) | [Typed code](rules/04-metaprogramming-and-staging.json#L6) | 331 | [check](../tests/effects/staging/quotation.lyr#L19) |
| [R038](../tests/effects/staging/quotation.lyr#L24) | [Splice](rules/04-metaprogramming-and-staging.json#L12) | 331 | [infer](../tests/effects/staging/quotation.lyr#L34) |
| [R039](../tests/effects/staging/quotation.lyr#L39) | [Hygiene](rules/04-metaprogramming-and-staging.json#L18) | 331 | [expand](../tests/effects/staging/quotation.lyr#L49) |
| [R040](../tests/effects/staging/comptime.lyr#L24) | [Randomness](rules/04-metaprogramming-and-staging.json#L24) | 331 | [check](../tests/effects/staging/comptime.lyr#L33) |
| [R041](../tests/effects/staging/comptime.lyr#L38) | [Embedding](rules/04-metaprogramming-and-staging.json#L30) | 332 | [ir](../tests/effects/staging/comptime.lyr#L47) |
| [R042](../tests/effects/staging/conversion.lyr#L9) | [Reduction](rules/04-metaprogramming-and-staging.json#L36) | 332 | [check](../tests/effects/staging/conversion.lyr#L18) |
| [R043](../tests/evaluation/costs/recursion.lyr#L10) | [Termination](rules/04-metaprogramming-and-staging.json#L42) | 332 | [infer](../tests/evaluation/costs/recursion.lyr#L19) |
| [R044](../tests/evaluation/costs/recursion.lyr#L25) | [Tail calls](rules/04-metaprogramming-and-staging.json#L48) | 332 | [ir](../tests/evaluation/costs/recursion.lyr#L35) |
| [R045](../tests/evaluation/costs/recursion.lyr#L42) | [Tail construction](rules/04-metaprogramming-and-staging.json#L54) | 333 | [ir](../tests/evaluation/costs/recursion.lyr#L54) |
| [R046](../tests/evaluation/costs/budgets.lyr#L10) | [Stack limit](rules/04-metaprogramming-and-staging.json#L60) | 333 | [check](../tests/evaluation/costs/budgets.lyr#L20) |
| [R047](../tests/evaluation/costs/budgets.lyr#L25) | [Allocation budget](rules/04-metaprogramming-and-staging.json#L66) | 333 | [resource](../tests/evaluation/costs/budgets.lyr#L35) |
| [R048](../tests/evaluation/costs/budgets.lyr#L40) | [Resource algebra](rules/04-metaprogramming-and-staging.json#L72) | 333 | [resource](../tests/evaluation/costs/budgets.lyr#L52) |

## Effects and public contracts

| Source | Rule | Page | Observation |
| --- | --- | --- | --- |
| [R049](../tests/effects/handlers/operations.lyr#L11) | [Abstraction](rules/05-effects-and-public-contracts.json#L6) | 334 | [infer](../tests/effects/handlers/operations.lyr#L21) |
| [R050](../tests/effects/handlers/resumption.lyr#L9) | [Resumption count](rules/05-effects-and-public-contracts.json#L12) | 334 | [check](../tests/effects/handlers/resumption.lyr#L19) |
| [R051](../tests/effects/handlers/resumption.lyr#L24) | [Deep handler](rules/05-effects-and-public-contracts.json#L18) | 334 | [trace](../tests/effects/handlers/resumption.lyr#L34) |
| [R052](../tests/effects/handlers/resumption.lyr#L39) | [Delegation](rules/05-effects-and-public-contracts.json#L24) | 334 | [trace](../tests/effects/handlers/resumption.lyr#L49) |
| [R053](../tests/effects/handlers/operations.lyr#L26) | [Resolution](rules/05-effects-and-public-contracts.json#L30) | 335 | [trace](../tests/effects/handlers/operations.lyr#L36) |
| [R054](../tests/effects/handlers/operations.lyr#L41) | [Composition](rules/05-effects-and-public-contracts.json#L36) | 335 | [infer](../tests/effects/handlers/operations.lyr#L51) |
| [R055](../tests/effects/handlers/operations.lyr#L55) | [Upper bound](rules/05-effects-and-public-contracts.json#L42) | 335 | [check](../tests/effects/handlers/operations.lyr#L65) |
| [R056](../tests/effects/handlers/operations.lyr#L72) | [Partial signatures](rules/05-effects-and-public-contracts.json#L48) | 335 | [infer](../tests/effects/handlers/operations.lyr#L81) |
| [R057](../tests/effects/handlers/operations.lyr#L86) | [Local mutation](rules/05-effects-and-public-contracts.json#L54) | 336 | [check](../tests/effects/handlers/operations.lyr#L96) |
| [R058](../tests/types/conversion/conversion.lyr#L11) | [Logical evaluation](rules/05-effects-and-public-contracts.json#L60) | 336 | [prove](../tests/types/conversion/conversion.lyr#L21) |
| [R059](../tests/types/conversion/conversion.lyr#L26) | [Opacity](rules/05-effects-and-public-contracts.json#L66) | 336 | [check](../tests/types/conversion/conversion.lyr#L36) |
| [R060](../tests/types/conversion/conversion.lyr#L41) | [Rewriting](rules/05-effects-and-public-contracts.json#L72) | 336 | [check](../tests/types/conversion/conversion.lyr#L51) |

## Proofs and patterns

| Source | Rule | Page | Observation |
| --- | --- | --- | --- |
| [R061](../tests/types/proofs/proofs.lyr#L57) | [Linear transport](rules/06-proofs-and-patterns.json#L6) | 337 | [check](../tests/types/proofs/proofs.lyr#L67) |
| [R062](../tests/ownership/raw/representation.lyr#L85) | [Size](rules/06-proofs-and-patterns.json#L12) | 337 | [value](../tests/ownership/raw/representation.lyr#L95) |
| [R063](../tests/types/proofs/proofs.lyr#L72) | [Reflection](rules/06-proofs-and-patterns.json#L18) | 337 | [check](../tests/types/proofs/proofs.lyr#L81) |
| [R064](../tests/types/proofs/proofs.lyr#L86) | [Equality](rules/06-proofs-and-patterns.json#L24) | 337 | [prove](../tests/types/proofs/proofs.lyr#L96) |
| [R065](../tests/evaluation/terms/clauses.lyr#L59) | [Decision evidence](rules/06-proofs-and-patterns.json#L30) | 338 | [check](../tests/evaluation/terms/clauses.lyr#L71) |
| [R066](../tests/evaluation/terms/clauses.lyr#L75) | [Coverage](rules/06-proofs-and-patterns.json#L36) | 338 | [check](../tests/evaluation/terms/clauses.lyr#L86) |
| [R067](../tests/evaluation/terms/clauses.lyr#L91) | [Extractor](rules/06-proofs-and-patterns.json#L42) | 338 | [value](../tests/evaluation/terms/clauses.lyr#L103) |
| [R068](../tests/evaluation/terms/clauses.lyr#L108) | [Prism](rules/06-proofs-and-patterns.json#L48) | 338 | [value](../tests/evaluation/terms/clauses.lyr#L120) |
| [R069](../tests/ownership/borrows/borrows.lyr#L12) | [Places](rules/06-proofs-and-patterns.json#L54) | 339 | [check](../tests/ownership/borrows/borrows.lyr#L22) |
| [R070](../tests/ownership/borrows/borrows.lyr#L26) | [Disjointness](rules/06-proofs-and-patterns.json#L60) | 339 | [check](../tests/ownership/borrows/borrows.lyr#L36) |
| [R071](../tests/ownership/borrows/borrows.lyr#L41) | [Two-phase borrow](rules/06-proofs-and-patterns.json#L66) | 339 | [check](../tests/ownership/borrows/borrows.lyr#L51) |
| [R072](../tests/ownership/borrows/borrows.lyr#L56) | [Argument position](rules/06-proofs-and-patterns.json#L72) | 339 | [check](../tests/ownership/borrows/borrows.lyr#L66) |

## Borrows and memory

| Source | Rule | Page | Observation |
| --- | --- | --- | --- |
| [R073](../tests/ownership/borrows/borrows.lyr#L71) | [Last use](rules/07-borrows-and-memory.json#L6) | 340 | [check](../tests/ownership/borrows/borrows.lyr#L81) |
| [R074](../tests/ownership/borrows/borrows.lyr#L86) | [Reborrow](rules/07-borrows-and-memory.json#L12) | 340 | [check](../tests/ownership/borrows/borrows.lyr#L96) |
| [R075](../tests/ownership/borrows/borrows.lyr#L101) | [Cross-call borrow](rules/07-borrows-and-memory.json#L18) | 340 | [check](../tests/ownership/borrows/borrows.lyr#L111) |
| [R076](../tests/ownership/raw/pointers.lyr#L10) | [Provenance](rules/07-borrows-and-memory.json#L24) | 340 | [model](../tests/ownership/raw/pointers.lyr#L20) |
| [R077](../tests/ownership/raw/pointers.lyr#L24) | [Offset](rules/07-borrows-and-memory.json#L30) | 341 | [value](../tests/ownership/raw/pointers.lyr#L34) |
| [R078](../tests/ownership/raw/representation.lyr#L10) | [Initialization](rules/07-borrows-and-memory.json#L36) | 341 | [check](../tests/ownership/raw/representation.lyr#L23) |
| [R079](../tests/ownership/raw/representation.lyr#L28) | [Layout](rules/07-borrows-and-memory.json#L42) | 341 | [value](../tests/ownership/raw/representation.lyr#L38) |
| [R080](../tests/ownership/raw/pointers.lyr#L39) | [Alignment](rules/07-borrows-and-memory.json#L48) | 342 | [check](../tests/ownership/raw/pointers.lyr#L49) |
| [R081](../tests/ownership/raw/representation.lyr#L42) | [Byte order](rules/07-borrows-and-memory.json#L54) | 342 | [value](../tests/ownership/raw/representation.lyr#L51) |
| [R082](../tests/ownership/raw/representation.lyr#L56) | [Bit field](rules/07-borrows-and-memory.json#L60) | 342 | [value](../tests/ownership/raw/representation.lyr#L66) |
| [R083](../tests/ownership/raw/representation.lyr#L71) | [Volatile](rules/07-borrows-and-memory.json#L66) | 342 | [trace](../tests/ownership/raw/representation.lyr#L81) |

## Low-level validation

| Source | Rule | Page | Observation |
| --- | --- | --- | --- |
| [R084](../tests/ownership/validation/machine.lyr#L10) | [Atomics](rules/08-low-level-validation.json#L6) | 343 | [check](../tests/ownership/validation/machine.lyr#L20) |
| [R085](../tests/ownership/validation/machine.lyr#L25) | [SIMD](rules/08-low-level-validation.json#L12) | 343 | [value](../tests/ownership/validation/machine.lyr#L35) |
| [R086](../tests/ownership/validation/machine.lyr#L40) | [Masks](rules/08-low-level-validation.json#L18) | 343 | [check](../tests/ownership/validation/machine.lyr#L50) |
| [R087](../tests/ownership/validation/boundaries.lyr#L10) | [Address spaces](rules/08-low-level-validation.json#L24) | 344 | [check](../tests/ownership/validation/boundaries.lyr#L20) |
| [R088](../tests/ownership/validation/boundaries.lyr#L25) | [Calling convention](rules/08-low-level-validation.json#L30) | 344 | [check](../tests/ownership/validation/boundaries.lyr#L35) |
| [R089](../tests/ownership/validation/boundaries.lyr#L40) | [C layout](rules/08-low-level-validation.json#L36) | 344 | [value](../tests/ownership/validation/boundaries.lyr#L50) |
| [R090](../tests/ownership/validation/machine.lyr#L55) | [Assembly](rules/08-low-level-validation.json#L42) | 345 | [check](../tests/ownership/validation/machine.lyr#L65) |
| [R091](../tests/ownership/validation/boundaries.lyr#L55) | [Unsafe boundary](rules/08-low-level-validation.json#L48) | 345 | [check](../tests/ownership/validation/boundaries.lyr#L65) |
| [R092](../tests/ownership/validation/models.lyr#L11) | [Use after free](rules/08-low-level-validation.json#L54) | 345 | [model](../tests/ownership/validation/models.lyr#L21) |
| [R093](../tests/ownership/validation/models.lyr#L26) | [Read-only](rules/08-low-level-validation.json#L60) | 345 | [model](../tests/ownership/validation/models.lyr#L36) |
| [R094](../tests/ownership/validation/models.lyr#L41) | [Generation](rules/08-low-level-validation.json#L66) | 346 | [property](../tests/ownership/validation/models.lyr#L51) |
| [R095](../tests/ownership/validation/models.lyr#L56) | [Shrinking](rules/08-low-level-validation.json#L72) | 346 | [value](../tests/ownership/validation/models.lyr#L66) |
| [R096](../tests/evaluation/numbers/addition.lyr#L8) | [Wrapping](rules/08-low-level-validation.json#L78) | 346 | [value](../tests/evaluation/numbers/addition.lyr#L17) |

## Mathematical and machine numbers

| Source | Rule | Page | Observation |
| --- | --- | --- | --- |
| [R097](../tests/evaluation/numbers/floats.lyr#L49) | [Binary32](rules/09-mathematical-and-machine-numbers.json#L6) | 347 | [check](../tests/evaluation/numbers/floats.lyr#L58) |
| [R098](../tests/evaluation/numbers/floats.lyr#L63) | [NaN](rules/09-mathematical-and-machine-numbers.json#L12) | 347 | [value](../tests/evaluation/numbers/floats.lyr#L72) |
| [R099](../tests/evaluation/numbers/floats.lyr#L77) | [Rounding](rules/09-mathematical-and-machine-numbers.json#L18) | 347 | [value](../tests/evaluation/numbers/floats.lyr#L86) |
| [R100](../tests/evaluation/numbers/exact.lyr#L9) | [Integers](rules/09-mathematical-and-machine-numbers.json#L24) | 348 | [value](../tests/evaluation/numbers/exact.lyr#L18) |
| [R101](../tests/evaluation/numbers/exact.lyr#L22) | [Rationals](rules/09-mathematical-and-machine-numbers.json#L30) | 348 | [value](../tests/evaluation/numbers/exact.lyr#L32) |
| [R102](../tests/evaluation/numbers/floats.lyr#L91) | [Signed zero](rules/09-mathematical-and-machine-numbers.json#L36) | 348 | [value](../tests/evaluation/numbers/floats.lyr#L100) |
| [R103](../tests/evaluation/numbers/floats.lyr#L105) | [Exact conversion](rules/09-mathematical-and-machine-numbers.json#L42) | 349 | [value](../tests/evaluation/numbers/floats.lyr#L114) |
| [R104](../tests/evaluation/numbers/floats.lyr#L119) | [Associativity](rules/09-mathematical-and-machine-numbers.json#L48) | 349 | [check](../tests/evaluation/numbers/floats.lyr#L129) |
| [R105](../tests/evaluation/numbers/approximation.lyr#L25) | [Accuracy](rules/09-mathematical-and-machine-numbers.json#L54) | 349 | [check](../tests/evaluation/numbers/approximation.lyr#L35) |
| [R106](../tests/evaluation/numbers/constructions.lyr#L11) | [Imaginary unit](rules/09-mathematical-and-machine-numbers.json#L60) | 349 | [value](../tests/evaluation/numbers/constructions.lyr#L20) |
| [R107](../tests/evaluation/numbers/constructions.lyr#L25) | [Intervals](rules/09-mathematical-and-machine-numbers.json#L66) | 350 | [value](../tests/evaluation/numbers/constructions.lyr#L34) |
| [R108](../tests/evaluation/numbers/constructions.lyr#L38) | [Tangents](rules/09-mathematical-and-machine-numbers.json#L72) | 350 | [value](../tests/evaluation/numbers/constructions.lyr#L47) |
| [R109](../tests/evaluation/numbers/constructions.lyr#L67) | [Symbolic product](rules/09-mathematical-and-machine-numbers.json#L78) | 350 | [expand](../tests/evaluation/numbers/constructions.lyr#L77) |

## Inference and conversion

| Source | Rule | Page | Observation |
| --- | --- | --- | --- |
| [R110](../tests/evaluation/numbers/floats.lyr#L134) | [Ties](rules/10-inference-and-conversion.json#L6) | 351 | [value](../tests/evaluation/numbers/floats.lyr#L144) |
| [R111](../tests/evaluation/numbers/constructions.lyr#L97) | [Static shape](rules/10-inference-and-conversion.json#L12) | 351 | [check](../tests/evaluation/numbers/constructions.lyr#L107) |
| [R112](../tests/evaluation/numbers/approximation.lyr#L39) | [Error](rules/10-inference-and-conversion.json#L18) | 351 | [value](../tests/evaluation/numbers/approximation.lyr#L48) |
| [R113](../tests/evaluation/numbers/floats.lyr#L148) | [Pi bits](rules/10-inference-and-conversion.json#L24) | 351 | [value](../tests/evaluation/numbers/floats.lyr#L157) |
| [R114](../tests/evaluation/numbers/approximation.lyr#L53) | [Sine](rules/10-inference-and-conversion.json#L30) | 352 | [prove](../tests/evaluation/numbers/approximation.lyr#L63) |
| [R115](../tests/evaluation/numbers/constructions.lyr#L111) | [Units](rules/10-inference-and-conversion.json#L36) | 352 | [check](../tests/evaluation/numbers/constructions.lyr#L120) |
| [R116](../tests/evaluation/numbers/exact.lyr#L52) | [Decimals](rules/10-inference-and-conversion.json#L42) | 352 | [infer](../tests/evaluation/numbers/exact.lyr#L61) |
| [R117](../tests/evaluation/numbers/exact.lyr#L65) | [Small integers](rules/10-inference-and-conversion.json#L48) | 352 | [resource](../tests/evaluation/numbers/exact.lyr#L75) |
| [R118](../tests/evaluation/numbers/exact.lyr#L80) | [Small rationals](rules/10-inference-and-conversion.json#L54) | 353 | [resource](../tests/evaluation/numbers/exact.lyr#L90) |
| [R119](../tests/evaluation/numbers/widths.lyr#L92) | [Folding](rules/10-inference-and-conversion.json#L60) | 353 | [value](../tests/evaluation/numbers/widths.lyr#L101) |
| [R120](../tests/evaluation/numbers/exact.lyr#L95) | [Decimal scaling](rules/10-inference-and-conversion.json#L66) | 353 | [value](../tests/evaluation/numbers/exact.lyr#L104) |
| [R121](../tests/evaluation/numbers/approximation.lyr#L68) | [Approximation](rules/10-inference-and-conversion.json#L72) | 354 | [check](../tests/evaluation/numbers/approximation.lyr#L78) |
| [R122](../tests/types/specialization/specialization.lyr#L23) | [Dispatch](rules/10-inference-and-conversion.json#L78) | 354 | [ir](../tests/types/specialization/specialization.lyr#L33) |
| [R123](../tests/evaluation/numbers/floats.lyr#L162) | [Ordering](rules/10-inference-and-conversion.json#L84) | 354 | [value](../tests/evaluation/numbers/floats.lyr#L172) |
| [R124](../tests/syntax/literals/ranges.lyr#L47) | [Literal constructor](rules/10-inference-and-conversion.json#L90) | 354 | [check](../tests/syntax/literals/ranges.lyr#L57) |

## Division and precision

| Source | Rule | Page | Observation |
| --- | --- | --- | --- |
| [R125](../tests/evaluation/numbers/exact.lyr#L37) | [Growth](rules/11-division-and-precision.json#L6) | 355 | [infer](../tests/evaluation/numbers/exact.lyr#L47) |
| [R126](../tests/evaluation/numbers/widths.lyr#L34) | [Widening](rules/11-division-and-precision.json#L12) | 355 | [check](../tests/evaluation/numbers/widths.lyr#L45) |
| [R127](../tests/evaluation/numbers/division.lyr#L72) | [Integer quotient](rules/11-division-and-precision.json#L18) | 355 | [check](../tests/evaluation/numbers/division.lyr#L83) |
| [R128](../tests/evaluation/numbers/division.lyr#L34) | [Zero divisor](rules/11-division-and-precision.json#L24) | 355 | [check](../tests/evaluation/numbers/division.lyr#L43) |
| [R129](../tests/evaluation/numbers/division.lyr#L101) | [Nonzero proof](rules/11-division-and-precision.json#L30) | 356 | [ir](../tests/evaluation/numbers/division.lyr#L113) |
| [R130](../tests/evaluation/numbers/division.lyr#L87) | [Signed minimum](rules/11-division-and-precision.json#L36) | 356 | [value](../tests/evaluation/numbers/division.lyr#L96) |
| [R131](../tests/evaluation/numbers/widths.lyr#L49) | [Shift](rules/11-division-and-precision.json#L42) | 356 | [check](../tests/evaluation/numbers/widths.lyr#L58) |
| [R132](../tests/evaluation/numbers/widths.lyr#L62) | [Bitwise AND](rules/11-division-and-precision.json#L48) | 357 | [value](../tests/evaluation/numbers/widths.lyr#L71) |
| [R133](../tests/evaluation/numbers/widths.lyr#L75) | [Narrowing](rules/11-division-and-precision.json#L54) | 357 | [ir](../tests/evaluation/numbers/widths.lyr#L87) |
| [R134](../tests/evaluation/numbers/floats.lyr#L22) | [Binary32 integer](rules/11-division-and-precision.json#L60) | 357 | [value](../tests/evaluation/numbers/floats.lyr#L31) |
| [R135](../tests/evaluation/numbers/floats.lyr#L36) | [Direct rounding](rules/11-division-and-precision.json#L66) | 358 | [value](../tests/evaluation/numbers/floats.lyr#L45) |
| [R136](../tests/evaluation/numbers/approximation.lyr#L10) | [Absolute tolerance](rules/11-division-and-precision.json#L72) | 358 | [property](../tests/evaluation/numbers/approximation.lyr#L20) |
| [R137](../tests/evaluation/numbers/constructions.lyr#L52) | [Differentiation](rules/11-division-and-precision.json#L78) | 358 | [value](../tests/evaluation/numbers/constructions.lyr#L62) |
| [R138](../tests/evaluation/numbers/constructions.lyr#L82) | [Dynamic product](rules/11-division-and-precision.json#L84) | 358 | [value](../tests/evaluation/numbers/constructions.lyr#L92) |

## Values and computation

| Source | Rule | Page | Observation |
| --- | --- | --- | --- |
| [R139](../tests/evaluation/numbers/approximation.lyr#L83) | [Scale](rules/12-values-and-computation.json#L6) | 359 | [text](../tests/evaluation/numbers/approximation.lyr#L94) |
| [R140](../tests/evaluation/numbers/widths.lyr#L107) | [Range](rules/12-values-and-computation.json#L12) | 359 | [value](../tests/evaluation/numbers/widths.lyr#L116) |
| [R141](../tests/evaluation/numbers/exact.lyr#L109) | [Generalization](rules/12-values-and-computation.json#L18) | 359 | [check](../tests/evaluation/numbers/exact.lyr#L120) |
| [R142](../tests/evaluation/terms/sharing.lyr#L9) | [Sharing](rules/12-values-and-computation.json#L24) | 359 | [value](../tests/evaluation/terms/sharing.lyr#L19) |
| [R143](../tests/evaluation/terms/order.lyr#L9) | [Arguments](rules/12-values-and-computation.json#L30) | 360 | [trace](../tests/evaluation/terms/order.lyr#L19) |
| [R144](../tests/evaluation/terms/order.lyr#L24) | [Layout](rules/12-values-and-computation.json#L36) | 360 | [trace](../tests/evaluation/terms/order.lyr#L34) |
| [R145](../tests/evaluation/terms/clauses.lyr#L9) | [Priority](rules/12-values-and-computation.json#L42) | 360 | [value](../tests/evaluation/terms/clauses.lyr#L20) |
| [R146](../tests/evaluation/terms/clauses.lyr#L25) | [Failed patterns](rules/12-values-and-computation.json#L48) | 360 | [trace](../tests/evaluation/terms/clauses.lyr#L38) |
| [R147](../tests/evaluation/terms/order.lyr#L38) | [Laziness](rules/12-values-and-computation.json#L54) | 361 | [trace](../tests/evaluation/terms/order.lyr#L48) |
| [R148](../tests/evaluation/terms/application.lyr#L10) | [Partial application](rules/12-values-and-computation.json#L60) | 361 | [value](../tests/evaluation/terms/application.lyr#L21) |
| [R149](../tests/evaluation/terms/application.lyr#L25) | [Currying](rules/12-values-and-computation.json#L66) | 361 | [value](../tests/evaluation/terms/application.lyr#L35) |
| [R150](../tests/evaluation/terms/application.lyr#L39) | [Closure](rules/12-values-and-computation.json#L72) | 362 | [infer](../tests/evaluation/terms/application.lyr#L49) |
| [R151](../tests/evaluation/terms/application.lyr#L54) | [Immediate use](rules/12-values-and-computation.json#L78) | 362 | [ir](../tests/evaluation/terms/application.lyr#L64) |
| [R152](../tests/evaluation/terms/sharing.lyr#L23) | [Delay](rules/12-values-and-computation.json#L84) | 362 | [trace](../tests/evaluation/terms/sharing.lyr#L33) |
| [R153](../tests/evaluation/terms/sharing.lyr#L38) | [Memoization](rules/12-values-and-computation.json#L90) | 362 | [trace](../tests/evaluation/terms/sharing.lyr#L48) |
| [R154](../tests/evaluation/terms/clauses.lyr#L43) | [Recursion](rules/12-values-and-computation.json#L96) | 363 | [infer](../tests/evaluation/terms/clauses.lyr#L54) |
| [R155](../tests/evaluation/numbers/floats.lyr#L8) | [Zero sign](rules/12-values-and-computation.json#L102) | 363 | [value](../tests/evaluation/numbers/floats.lyr#L17) |
| [R156](../tests/evaluation/terms/application.lyr#L69) | [Saturation](rules/12-values-and-computation.json#L108) | 363 | [ir](../tests/evaluation/terms/application.lyr#L79) |
| [R157](../tests/effects/staging/initialization.lyr#L27) | [Initialization](rules/12-values-and-computation.json#L114) | 363 | [check](../tests/effects/staging/initialization.lyr#L36) |

## Labeled products

These rows preserve draft fixtures. For current calls, order and explicit
labels use [positional application](02-language.md#positional-application)
and [the target cases](../tests/defaults/products.jsonl).

| Source | Rule | Page | Observation |
| --- | --- | --- | --- |
| [R158](../tests/types/products/labels.lyr#L14) | [Labels](rules/13-labeled-products.json#L6) | 364 | [property](../tests/types/products/labels.lyr#L24) |
| [R159](../tests/types/products/labels.lyr#L29) | [Construction](rules/13-labeled-products.json#L12) | 364 | [parse](../tests/types/products/labels.lyr#L38) |
| [R160](../tests/types/products/labels.lyr#L42) | [Lookup](rules/13-labeled-products.json#L18) | 364 | [value](../tests/types/products/labels.lyr#L51) |
| [R161](../tests/types/products/labels.lyr#L57) | [Evaluation](rules/13-labeled-products.json#L24) | 364 | [trace](../tests/types/products/labels.lyr#L67) |
| [R162](../tests/types/products/labels.lyr#L71) | [Duplicate](rules/13-labeled-products.json#L30) | 365 | [check](../tests/types/products/labels.lyr#L80) |
| [R163](../tests/types/products/labels.lyr#L110) | [Unknown](rules/13-labeled-products.json#L36) | 365 | [check](../tests/types/products/labels.lyr#L120) |
| [R164](../tests/types/products/labels.lyr#L124) | [Missing](rules/13-labeled-products.json#L42) | 365 | [check](../tests/types/products/labels.lyr#L134) |
| [R165](../tests/types/products/labels.lyr#L139) | [Shorthand](rules/13-labeled-products.json#L48) | 366 | [value](../tests/types/products/labels.lyr#L149) |
| [R166](../tests/types/products/defaults.lyr#L9) | [Override](rules/13-labeled-products.json#L54) | 366 | [trace](../tests/types/products/defaults.lyr#L19) |
| [R167](../tests/types/products/defaults.lyr#L24) | [Default effects](rules/13-labeled-products.json#L60) | 366 | [infer](../tests/types/products/defaults.lyr#L34) |
| [R168](../tests/types/products/defaults.lyr#L38) | [Dependency](rules/13-labeled-products.json#L66) | 367 | [value](../tests/types/products/defaults.lyr#L48) |
| [R169](../tests/types/products/spreads.lyr#L10) | [Reuse](rules/13-labeled-products.json#L72) | 367 | [value](../tests/types/products/spreads.lyr#L19) |
| [R170](../tests/types/products/spreads.lyr#L23) | [Spread](rules/13-labeled-products.json#L78) | 367 | [parse](../tests/types/products/spreads.lyr#L33) |
| [R171](../tests/types/products/spreads.lyr#L37) | [Position](rules/13-labeled-products.json#L84) | 367 | [value](../tests/types/products/spreads.lyr#L46) |

## Updates and simultaneous assignment

| Source | Rule | Page | Observation |
| --- | --- | --- | --- |
| [R172](../tests/types/products/spreads.lyr#L50) | [Names](rules/14-updates-and-simultaneous-assignment.json#L6) | 368 | [value](../tests/types/products/spreads.lyr#L59) |
| [R173](../tests/types/products/spreads.lyr#L63) | [Replacement](rules/14-updates-and-simultaneous-assignment.json#L12) | 368 | [value](../tests/types/products/spreads.lyr#L72) |
| [R174](../tests/types/products/spreads.lyr#L77) | [Ambiguity](rules/14-updates-and-simultaneous-assignment.json#L18) | 368 | [check](../tests/types/products/spreads.lyr#L88) |
| [R175](../tests/types/products/spreads.lyr#L93) | [Ownership](rules/14-updates-and-simultaneous-assignment.json#L24) | 369 | [check](../tests/types/products/spreads.lyr#L103) |
| [R176](../tests/types/products/spreads.lyr#L107) | [Privacy](rules/14-updates-and-simultaneous-assignment.json#L30) | 369 | [check](../tests/types/products/spreads.lyr#L117) |
| [R177](../tests/types/products/spreads.lyr#L123) | [Forwarding](rules/14-updates-and-simultaneous-assignment.json#L36) | 369 | [ir](../tests/types/products/spreads.lyr#L133) |
| [R178](../tests/types/products/spreads.lyr#L137) | [Dependent length](rules/14-updates-and-simultaneous-assignment.json#L42) | 369 | [value](../tests/types/products/spreads.lyr#L147) |
| [R179](../tests/types/products/assignment.lyr#L10) | [Snapshot](rules/14-updates-and-simultaneous-assignment.json#L48) | 370 | [value](../tests/types/products/assignment.lyr#L19) |
| [R180](../tests/types/products/assignment.lyr#L24) | [Sequencing](rules/14-updates-and-simultaneous-assignment.json#L54) | 370 | [trace](../tests/types/products/assignment.lyr#L34) |
| [R181](../tests/types/products/assignment.lyr#L38) | [Failure](rules/14-updates-and-simultaneous-assignment.json#L60) | 370 | [state](../tests/types/products/assignment.lyr#L48) |
| [R182](../tests/types/products/assignment.lyr#L53) | [Nested assignment](rules/14-updates-and-simultaneous-assignment.json#L66) | 371 | [value](../tests/types/products/assignment.lyr#L63) |
| [R183](../tests/types/products/assignment.lyr#L67) | [Invariant](rules/14-updates-and-simultaneous-assignment.json#L72) | 371 | [check](../tests/types/products/assignment.lyr#L77) |
| [R184](../tests/types/products/assignment.lyr#L81) | [Swap](rules/14-updates-and-simultaneous-assignment.json#L78) | 371 | [check](../tests/types/products/assignment.lyr#L91) |
| [R185](../tests/types/products/assignment.lyr#L95) | [Aliasing](rules/14-updates-and-simultaneous-assignment.json#L84) | 371 | [check](../tests/types/products/assignment.lyr#L104) |
| [R186](../tests/types/products/assignment.lyr#L109) | [Capacity](rules/14-updates-and-simultaneous-assignment.json#L90) | 372 | [check](../tests/types/products/assignment.lyr#L119) |
| [R187](../tests/types/products/assignment.lyr#L125) | [Storage](rules/14-updates-and-simultaneous-assignment.json#L96) | 372 | [ir](../tests/types/products/assignment.lyr#L135) |
| [R188](../tests/types/products/assignment.lyr#L139) | [Atomicity](rules/14-updates-and-simultaneous-assignment.json#L102) | 372 | [check](../tests/types/products/assignment.lyr#L149) |

## Literals and characters

| Source | Rule | Page | Observation |
| --- | --- | --- | --- |
| [R189](../tests/syntax/literals/values.lyr#L8) | [Hexadecimal](rules/15-literals-and-characters.json#L6) | 373 | [value](../tests/syntax/literals/values.lyr#L17) |
| [R190](../tests/syntax/literals/numerals.lyr#L25) | [Suffixes](rules/15-literals-and-characters.json#L12) | 373 | [check](../tests/syntax/literals/numerals.lyr#L34) |
| [R191](../tests/syntax/literals/values.lyr#L22) | [Exponent](rules/15-literals-and-characters.json#L18) | 373 | [value](../tests/syntax/literals/values.lyr#L31) |
| [R192](../tests/syntax/literals/ranges.lyr#L33) | [Signed range](rules/15-literals-and-characters.json#L24) | 373 | [value](../tests/syntax/literals/ranges.lyr#L42) |
| [R193](../tests/syntax/literals/numerals.lyr#L142) | [Dots](rules/15-literals-and-characters.json#L30) | 374 | [parse](../tests/syntax/literals/numerals.lyr#L151) |
| [R194](../tests/syntax/literals/characters.lyr#L9) | [Scalar](rules/15-literals-and-characters.json#L36) | 374 | [infer](../tests/syntax/literals/characters.lyr#L18) |
| [R195](../tests/syntax/literals/characters.lyr#L23) | [Surrogates](rules/15-literals-and-characters.json#L42) | 374 | [check](../tests/syntax/literals/characters.lyr#L32) |
| [R196](../tests/syntax/literals/text.lyr#L10) | [Boundary](rules/15-literals-and-characters.json#L48) | 374 | [value](../tests/syntax/literals/text.lyr#L19) |
| [R197](../tests/syntax/literals/text.lyr#L24) | [Lifetime](rules/15-literals-and-characters.json#L54) | 375 | [check](../tests/syntax/literals/text.lyr#L34) |
| [R198](../tests/syntax/literals/text.lyr#L39) | [Graphemes](rules/15-literals-and-characters.json#L60) | 375 | [value](../tests/syntax/literals/text.lyr#L48) |
| [R199](../tests/syntax/literals/text.lyr#L53) | [Indexing](rules/15-literals-and-characters.json#L66) | 375 | [check](../tests/syntax/literals/text.lyr#L62) |
| [R200](../tests/syntax/literals/text.lyr#L68) | [Normalization](rules/15-literals-and-characters.json#L72) | 376 | [value](../tests/syntax/literals/text.lyr#L77) |
| [R201](../tests/syntax/literals/characters.lyr#L36) | [Cardinality](rules/15-literals-and-characters.json#L78) | 376 | [check](../tests/syntax/literals/characters.lyr#L45) |
| [R202](../tests/syntax/literals/text.lyr#L81) | [ASCII](rules/15-literals-and-characters.json#L84) | 376 | [check](../tests/syntax/literals/text.lyr#L90) |
| [R203](../tests/syntax/literals/bytes.lyr#L9) | [Bytes](rules/15-literals-and-characters.json#L90) | 376 | [hex](../tests/syntax/literals/bytes.lyr#L18) |

## Strings and interpolation

| Source | Rule | Page | Observation |
| --- | --- | --- | --- |
| [R204](../../../tests/cases/R204.lyr) | [Encoding](rules/16-strings-and-interpolation.json#L6) | 377 | [check](../../../tests/cases.jsonl#L1) |
| [R205](../tests/syntax/literals/text.lyr#L95) | [Borrowing](rules/16-strings-and-interpolation.json#L12) | 377 | [ir](../tests/syntax/literals/text.lyr#L104) |
| [R206](../tests/syntax/literals/text.lyr#L109) | [Ownership](rules/16-strings-and-interpolation.json#L18) | 377 | [infer](../tests/syntax/literals/text.lyr#L119) |
| [R207](../tests/syntax/literals/escapes.lyr#L9) | [Unicode escape](rules/16-strings-and-interpolation.json#L24) | 377 | [hex](../tests/syntax/literals/escapes.lyr#L18) |
| [R208](../tests/syntax/literals/escapes.lyr#L22) | [Byte escape](rules/16-strings-and-interpolation.json#L30) | 378 | [hex](../tests/syntax/literals/escapes.lyr#L31) |
| [R209](../tests/syntax/literals/text.lyr#L124) | [C strings](rules/16-strings-and-interpolation.json#L36) | 378 | [value](../tests/syntax/literals/text.lyr#L133) |
| [R210](../tests/syntax/literals/text.lyr#L138) | [Length](rules/16-strings-and-interpolation.json#L42) | 378 | [value](../tests/syntax/literals/text.lyr#L148) |
| [R211](../tests/syntax/literals/interpolation.lyr#L10) | [Parameters](rules/16-strings-and-interpolation.json#L48) | 379 | [property](../tests/syntax/literals/interpolation.lyr#L20) |
| [R212](../tests/syntax/literals/interpolation.lyr#L25) | [Pipelines](rules/16-strings-and-interpolation.json#L54) | 379 | [text](../tests/syntax/literals/interpolation.lyr#L34) |
| [R213](../tests/syntax/literals/interpolation.lyr#L39) | [Streaming](rules/16-strings-and-interpolation.json#L60) | 379 | [resource](../tests/syntax/literals/interpolation.lyr#L49) |
| [R214](../tests/syntax/literals/quotes.lyr#L10) | [Raw strings](rules/16-strings-and-interpolation.json#L66) | 379 | [text](../tests/syntax/literals/quotes.lyr#L19) |
| [R215](../tests/syntax/literals/quotes.lyr#L70) | [Indentation](rules/16-strings-and-interpolation.json#L72) | 380 | [text](../tests/syntax/literals/quotes.lyr#L82) |
| [R216](../tests/syntax/literals/escapes.lyr#L35) | [Empty string](rules/16-strings-and-interpolation.json#L78) | 380 | [text](../tests/syntax/literals/escapes.lyr#L44) |
| [R217](../tests/syntax/literals/quotes.lyr#L47) | [Newlines](rules/16-strings-and-interpolation.json#L84) | 380 | [text](../tests/syntax/literals/quotes.lyr#L59) |
| [R218](../tests/syntax/literals/quotes.lyr#L93) | [Delimiters](rules/16-strings-and-interpolation.json#L90) | 380 | [text](../tests/syntax/literals/quotes.lyr#L104) |
| [R219](../tests/syntax/literals/quotes.lyr#L28) | [Regex](rules/16-strings-and-interpolation.json#L96) | 381 | [text](../tests/syntax/literals/quotes.lyr#L37) |
| [R220](../tests/syntax/literals/interpolation.lyr#L53) | [Holes](rules/16-strings-and-interpolation.json#L102) | 381 | [text](../tests/syntax/literals/interpolation.lyr#L62) |
| [R221](../tests/syntax/literals/interpolation.lyr#L66) | [Nesting](rules/16-strings-and-interpolation.json#L108) | 381 | [text](../tests/syntax/literals/interpolation.lyr#L75) |
| [R222](../tests/syntax/literals/escapes.lyr#L48) | [Invalid escape](rules/16-strings-and-interpolation.json#L114) | 382 | [check](../tests/syntax/literals/escapes.lyr#L57) |
| [R223](../tests/syntax/literals/interpolation.lyr#L80) | [Constant concatenation](rules/16-strings-and-interpolation.json#L120) | 382 | [text](../tests/syntax/literals/interpolation.lyr#L89) |
| [R224](../tests/syntax/literals/interpolation.lyr#L94) | [Separator](rules/16-strings-and-interpolation.json#L126) | 382 | [text](../tests/syntax/literals/interpolation.lyr#L104) |
| [R225](../tests/syntax/literals/escapes.lyr#L62) | [Source mapping](rules/16-strings-and-interpolation.json#L132) | 382 | [property](../tests/syntax/literals/escapes.lyr#L72) |

## Names and operators

| Source | Rule | Page | Observation |
| --- | --- | --- | --- |
| [R226](../tests/syntax/operators/names.lyr#L9) | [Scripts](rules/17-names-and-operators.json#L6) | 383 | [value](../tests/syntax/operators/names.lyr#L18) |
| [R227](../tests/syntax/operators/names.lyr#L23) | [Arrows](rules/17-names-and-operators.json#L12) | 383 | [check](../tests/syntax/operators/names.lyr#L32) |
| [R228](../tests/syntax/operators/names.lyr#L37) | [Identifiers](rules/17-names-and-operators.json#L18) | 383 | [value](../tests/syntax/operators/names.lyr#L46) |
| [R229](../tests/syntax/operators/precedence.lyr#L12) | [Chains](rules/17-names-and-operators.json#L24) | 383 | [trace](../tests/syntax/operators/precedence.lyr#L22) |
| [R230](../tests/syntax/operators/precedence.lyr#L27) | [Precedence](rules/17-names-and-operators.json#L30) | 384 | [parse](../tests/syntax/operators/precedence.lyr#L37) |
| [R231](../tests/syntax/operators/precedence.lyr#L42) | [Mixfix](rules/17-names-and-operators.json#L36) | 384 | [parse](../tests/syntax/operators/precedence.lyr#L52) |
| [R232](../tests/syntax/operators/precedence.lyr#L56) | [Associativity](rules/17-names-and-operators.json#L42) | 384 | [parse](../tests/syntax/operators/precedence.lyr#L66) |
| [R233](../tests/syntax/operators/precedence.lyr#L71) | [Transitivity](rules/17-names-and-operators.json#L48) | 384 | [parse](../tests/syntax/operators/precedence.lyr#L81) |
| [R234](../tests/syntax/operators/precedence.lyr#L86) | [Cycles](rules/17-names-and-operators.json#L54) | 385 | [check](../tests/syntax/operators/precedence.lyr#L96) |
| [R235](../tests/syntax/operators/precedence.lyr#L101) | [Unordered operators](rules/17-names-and-operators.json#L60) | 385 | [check](../tests/syntax/operators/precedence.lyr#L111) |
| [R236](../tests/syntax/operators/precedence.lyr#L116) | [Imports](rules/17-names-and-operators.json#L66) | 385 | [check](../tests/syntax/operators/precedence.lyr#L126) |
| [R237](../tests/syntax/operators/resolution.lyr#L10) | [Partial application](rules/17-names-and-operators.json#L72) | 386 | [value](../tests/syntax/operators/resolution.lyr#L19) |
| [R238](../tests/syntax/operators/resolution.lyr#L24) | [Overloading](rules/17-names-and-operators.json#L78) | 386 | [value](../tests/syntax/operators/resolution.lyr#L33) |
| [R239](../tests/syntax/operators/resolution.lyr#L38) | [Recovery](rules/17-names-and-operators.json#L84) | 386 | [parse](../tests/syntax/operators/resolution.lyr#L48) |
| [R240](../tests/syntax/operators/resolution.lyr#L52) | [Formatting](rules/17-names-and-operators.json#L90) | 386 | [property](../tests/syntax/operators/resolution.lyr#L62) |

## Syntax scope

| Source | Rule | Page | Observation |
| --- | --- | --- | --- |
| [R241](../tests/syntax/grammars/scope.lyr#L10) | [Application](rules/18-syntax-scope.json#L6) | 387 | [parse](../tests/syntax/grammars/scope.lyr#L20) |
| [R242](../tests/syntax/grammars/scope.lyr#L25) | [Local grammar](rules/18-syntax-scope.json#L12) | 387 | [parse](../tests/syntax/grammars/scope.lyr#L35) |
| [R243](../tests/syntax/grammars/scope.lyr#L40) | [Visibility](rules/18-syntax-scope.json#L18) | 387 | [check](../tests/syntax/grammars/scope.lyr#L50) |
| [R244](../tests/syntax/grammars/scope.lyr#L55) | [Exit](rules/18-syntax-scope.json#L24) | 387 | [value](../tests/syntax/grammars/scope.lyr#L65) |
| [R245](../tests/syntax/grammars/expansion.lyr#L11) | [Hygiene](rules/18-syntax-scope.json#L30) | 388 | [value](../tests/syntax/grammars/expansion.lyr#L21) |
| [R246](../tests/syntax/grammars/parsing.lyr#L11) | [Embedding](rules/18-syntax-scope.json#L36) | 388 | [parse](../tests/syntax/grammars/parsing.lyr#L21) |
| [R247](../tests/syntax/grammars/expansion.lyr#L26) | [Expansion type](rules/18-syntax-scope.json#L42) | 388 | [check](../tests/syntax/grammars/expansion.lyr#L36) |
| [R248](../tests/syntax/grammars/parsing.lyr#L26) | [Ambiguity](rules/18-syntax-scope.json#L48) | 388 | [check](../tests/syntax/grammars/parsing.lyr#L36) |
| [R249](../tests/syntax/grammars/parsing.lyr#L41) | [Invalidation](rules/18-syntax-scope.json#L54) | 389 | [property](../tests/syntax/grammars/parsing.lyr#L51) |
| [R250](../tests/syntax/grammars/expansion.lyr#L41) | [Origins](rules/18-syntax-scope.json#L60) | 389 | [property](../tests/syntax/grammars/expansion.lyr#L51) |
| [R251](../tests/syntax/grammars/expansion.lyr#L56) | [Rename](rules/18-syntax-scope.json#L66) | 389 | [property](../tests/syntax/grammars/expansion.lyr#L66) |
| [R252](../tests/syntax/grammars/parsing.lyr#L56) | [Idempotence](rules/18-syntax-scope.json#L72) | 389 | [property](../tests/syntax/grammars/parsing.lyr#L66) |
| [R253](../tests/syntax/grammars/scope.lyr#L70) | [Re-export](rules/18-syntax-scope.json#L78) | 390 | [check](../tests/syntax/grammars/scope.lyr#L80) |
| [R254](../tests/syntax/grammars/expansion.lyr#L71) | [Free variables](rules/18-syntax-scope.json#L84) | 390 | [check](../tests/syntax/grammars/expansion.lyr#L81) |
| [R255](../tests/syntax/grammars/expansion.lyr#L86) | [Inspection](rules/18-syntax-scope.json#L90) | 390 | [trace](../tests/syntax/grammars/expansion.lyr#L96) |
| [R256](../tests/syntax/grammars/parsing.lyr#L71) | [Agreement](rules/18-syntax-scope.json#L96) | 390 | [property](../tests/syntax/grammars/parsing.lyr#L81) |

## Syntax extension runtime

| Source | Rule | Page | Observation |
| --- | --- | --- | --- |
| [R257](../tests/syntax/grammars/runtime.lyr#L12) | [Shared checking](rules/19-syntax-extension-runtime.json#L6) | 391 | [check](../tests/syntax/grammars/runtime.lyr#L22) |
| [R258](../tests/syntax/grammars/runtime.lyr#L27) | [Isolation](rules/19-syntax-extension-runtime.json#L12) | 391 | [check](../tests/syntax/grammars/runtime.lyr#L37) |
| [R259](../tests/syntax/grammars/runtime.lyr#L42) | [Completion](rules/19-syntax-extension-runtime.json#L18) | 391 | [check](../tests/syntax/grammars/runtime.lyr#L52) |
| [R260](../tests/syntax/grammars/runtime.lyr#L57) | [First-class parser](rules/19-syntax-extension-runtime.json#L24) | 392 | [check](../tests/syntax/grammars/runtime.lyr#L67) |
| [R261](../tests/syntax/grammars/runtime.lyr#L72) | [Effects](rules/19-syntax-extension-runtime.json#L30) | 392 | [check](../tests/syntax/grammars/runtime.lyr#L82) |
| [R262](../tests/syntax/grammars/runtime.lyr#L87) | [Reproduction](rules/19-syntax-extension-runtime.json#L36) | 392 | [property](../tests/syntax/grammars/runtime.lyr#L97) |
| [R263](../tests/syntax/grammars/runtime.lyr#L102) | [Capture](rules/19-syntax-extension-runtime.json#L42) | 393 | [check](../tests/syntax/grammars/runtime.lyr#L112) |
| [R264](../tests/syntax/grammars/runtime.lyr#L117) | [Validation](rules/19-syntax-extension-runtime.json#L48) | 393 | [check](../tests/syntax/grammars/runtime.lyr#L127) |
| [R265](../tests/syntax/grammars/runtime.lyr#L132) | [Nested origin](rules/19-syntax-extension-runtime.json#L54) | 393 | [property](../tests/syntax/grammars/runtime.lyr#L142) |
| [R266](../tests/syntax/grammars/runtime.lyr#L147) | [Configuration](rules/19-syntax-extension-runtime.json#L60) | 393 | [property](../tests/syntax/grammars/runtime.lyr#L157) |
| [R267](../tests/syntax/grammars/runtime.lyr#L162) | [Recovery](rules/19-syntax-extension-runtime.json#L66) | 394 | [property](../tests/syntax/grammars/runtime.lyr#L173) |
| [R268](../tests/syntax/grammars/runtime.lyr#L177) | [Budget](rules/19-syntax-extension-runtime.json#L72) | 394 | [property](../tests/syntax/grammars/runtime.lyr#L187) |
| [R269](../tests/syntax/grammars/runtime.lyr#L192) | [Fragments](rules/19-syntax-extension-runtime.json#L78) | 394 | [property](../tests/syntax/grammars/runtime.lyr#L202) |
