# Rule concordance

[37 · Design decisions](37-decisions.md) · [Contents](README.md) · [39 · Decision queue](39-open.md)

[Specification](README.md) · [Canonical laws](index.json) · [Observation protocol](../../../tests/README.md)

Each ID opens the exact source fixture. The observation opens its expected record, including context and form. The page is in draft 0.15. R204 deliberately contains malformed bytes. Read its raw file when verifying the input. An expectation is independent of runner support.

## Usage and ownership

| Source | Rule | Page | Observation |
| --- | --- | --- | --- |
| [R001](../tests/ownership/owners/moves.lyr#L9) | [Duplication](index.json#L6) | 322 | [infer](../tests/ownership/owners/moves.lyr#L18) |
| [R002](../tests/ownership/owners/moves.lyr#L23) | [Drop](index.json#L12) | 322 | [infer](../tests/ownership/owners/moves.lyr#L32) |
| [R003](../tests/types/specialization/specialization.lyr#L8) | [Erasure](index.json#L18) | 322 | [ir](../tests/types/specialization/specialization.lyr#L18) |
| [R004](../tests/ownership/owners/closures.lyr#L10) | [Capture](index.json#L24) | 322 | [check](../tests/ownership/owners/closures.lyr#L20) |
| [R005](../tests/ownership/owners/closures.lyr#L24) | [Invocation](index.json#L30) | 323 | [check](../tests/ownership/owners/closures.lyr#L34) |
| [R006](../tests/ownership/owners/closures.lyr#L39) | [Iteration](index.json#L36) | 323 | [check](../tests/ownership/owners/closures.lyr#L51) |
| [R007](../tests/ownership/owners/moves.lyr#L37) | [Paths](index.json#L42) | 323 | [check](../tests/ownership/owners/moves.lyr#L49) |
| [R008](../tests/ownership/owners/moves.lyr#L54) | [Guards](index.json#L48) | 323 | [check](../tests/ownership/owners/moves.lyr#L67) |
| [R009](../tests/ownership/owners/cleanup.lyr#L10) | [Partial moves](index.json#L54) | 324 | [check](../tests/ownership/owners/cleanup.lyr#L20) |
| [R010](../tests/ownership/owners/cleanup.lyr#L25) | [Fallible close](index.json#L60) | 324 | [check](../tests/ownership/owners/cleanup.lyr#L35) |
| [R011](../tests/ownership/owners/cleanup.lyr#L40) | [Scope](index.json#L66) | 324 | [trace](../tests/ownership/owners/cleanup.lyr#L50) |
| [R012](../tests/ownership/owners/cleanup.lyr#L55) | [Escape](index.json#L72) | 324 | [check](../tests/ownership/owners/cleanup.lyr#L65) |

## Allocation and addresses

| Source | Rule | Page | Observation |
| --- | --- | --- | --- |
| [R013](../tests/ownership/allocation/regions.lyr#L9) | [Placement](index.json#L78) | 325 | [trace](../tests/ownership/allocation/regions.lyr#L19) |
| [R014](../tests/ownership/allocation/regions.lyr#L24) | [Exhaustion](index.json#L84) | 325 | [fail](../tests/ownership/allocation/regions.lyr#L34) |
| [R015](../tests/ownership/allocation/regions.lyr#L40) | [Initialization](index.json#L90) | 325 | [ir](../tests/ownership/allocation/regions.lyr#L50) |
| [R016](../tests/ownership/allocation/pins.lyr#L9) | [Pinning](index.json#L96) | 325 | [check](../tests/ownership/allocation/pins.lyr#L19) |
| [R017](../tests/ownership/allocation/pins.lyr#L24) | [Local pin](index.json#L102) | 326 | [check](../tests/ownership/allocation/pins.lyr#L34) |
| [R018](../tests/ownership/allocation/futures.lyr#L12) | [Polling](index.json#L108) | 326 | [check](../tests/ownership/allocation/futures.lyr#L22) |
| [R019](../tests/ownership/allocation/futures.lyr#L26) | [Movable future](index.json#L114) | 326 | [check](../tests/ownership/allocation/futures.lyr#L36) |
| [R020](../tests/ownership/allocation/futures.lyr#L41) | [Cancellation](index.json#L120) | 326 | [trace](../tests/ownership/allocation/futures.lyr#L51) |

## Concurrency and derivation

| Source | Rule | Page | Observation |
| --- | --- | --- | --- |
| [R021](../tests/effects/tasks/tasks.lyr#L12) | [Pending work](index.json#L126) | 327 | [check](../tests/effects/tasks/tasks.lyr#L22) |
| [R022](../tests/effects/tasks/tasks.lyr#L26) | [Race](index.json#L132) | 327 | [trace](../tests/effects/tasks/tasks.lyr#L36) |
| [R023](../tests/effects/tasks/tasks.lyr#L41) | [Join](index.json#L138) | 327 | [value](../tests/effects/tasks/tasks.lyr#L51) |
| [R024](../tests/effects/tasks/tasks.lyr#L56) | [Child lifetime](index.json#L144) | 327 | [check](../tests/effects/tasks/tasks.lyr#L66) |
| [R025](../tests/effects/tasks/tasks.lyr#L71) | [Executor](index.json#L150) | 328 | [check](../tests/effects/tasks/tasks.lyr#L81) |
| [R026](../tests/effects/tasks/tasks.lyr#L87) | [Propagation](index.json#L156) | 328 | [infer](../tests/effects/tasks/tasks.lyr#L96) |
| [R027](../tests/types/specialization/dictionaries.lyr#L11) | [Derivation](index.json#L162) | 328 | [infer](../tests/types/specialization/dictionaries.lyr#L21) |
| [R028](../tests/types/specialization/dictionaries.lyr#L26) | [Default dictionary](index.json#L168) | 328 | [value](../tests/types/specialization/dictionaries.lyr#L36) |
| [R029](../tests/types/specialization/dictionaries.lyr#L41) | [Local dictionary](index.json#L174) | 329 | [check](../tests/types/specialization/dictionaries.lyr#L51) |
| [R030](../tests/types/specialization/specialization.lyr#L39) | [Specialization](index.json#L180) | 329 | [value](../tests/types/specialization/specialization.lyr#L51) |
| [R031](../tests/types/specialization/specialization.lyr#L57) | [CPU features](index.json#L186) | 329 | [ir](../tests/types/specialization/specialization.lyr#L67) |
| [R032](../tests/evaluation/numbers/constructions.lyr#L128) | [Matrix product](index.json#L192) | 329 | [infer](../tests/evaluation/numbers/constructions.lyr#L138) |
| [R033](../tests/evaluation/numbers/constructions.lyr#L143) | [Dynamic shape](index.json#L198) | 330 | [fail](../tests/evaluation/numbers/constructions.lyr#L153) |
| [R034](../tests/types/proofs/proofs.lyr#L13) | [Refinement](index.json#L204) | 330 | [check](../tests/types/proofs/proofs.lyr#L23) |
| [R035](../tests/types/proofs/proofs.lyr#L28) | [Search](index.json#L210) | 330 | [property](../tests/types/proofs/proofs.lyr#L38) |
| [R036](../tests/types/proofs/proofs.lyr#L43) | [Tactics](index.json#L216) | 330 | [prove](../tests/types/proofs/proofs.lyr#L52) |

## Metaprogramming and staging

| Source | Rule | Page | Observation |
| --- | --- | --- | --- |
| [R037](../tests/effects/staging/quotation.lyr#L9) | [Typed code](index.json#L222) | 331 | [check](../tests/effects/staging/quotation.lyr#L19) |
| [R038](../tests/effects/staging/quotation.lyr#L24) | [Splice](index.json#L228) | 331 | [infer](../tests/effects/staging/quotation.lyr#L34) |
| [R039](../tests/effects/staging/quotation.lyr#L39) | [Hygiene](index.json#L234) | 331 | [expand](../tests/effects/staging/quotation.lyr#L49) |
| [R040](../tests/effects/staging/comptime.lyr#L24) | [Randomness](index.json#L240) | 331 | [check](../tests/effects/staging/comptime.lyr#L33) |
| [R041](../tests/effects/staging/comptime.lyr#L38) | [Embedding](index.json#L246) | 332 | [ir](../tests/effects/staging/comptime.lyr#L47) |
| [R042](../tests/effects/staging/conversion.lyr#L9) | [Reduction](index.json#L252) | 332 | [check](../tests/effects/staging/conversion.lyr#L18) |
| [R043](../tests/evaluation/costs/recursion.lyr#L10) | [Termination](index.json#L258) | 332 | [infer](../tests/evaluation/costs/recursion.lyr#L19) |
| [R044](../tests/evaluation/costs/recursion.lyr#L25) | [Tail calls](index.json#L264) | 332 | [ir](../tests/evaluation/costs/recursion.lyr#L35) |
| [R045](../tests/evaluation/costs/recursion.lyr#L42) | [Tail construction](index.json#L270) | 333 | [ir](../tests/evaluation/costs/recursion.lyr#L54) |
| [R046](../tests/evaluation/costs/budgets.lyr#L10) | [Stack limit](index.json#L276) | 333 | [check](../tests/evaluation/costs/budgets.lyr#L20) |
| [R047](../tests/evaluation/costs/budgets.lyr#L25) | [Allocation budget](index.json#L282) | 333 | [resource](../tests/evaluation/costs/budgets.lyr#L35) |
| [R048](../tests/evaluation/costs/budgets.lyr#L40) | [Resource algebra](index.json#L288) | 333 | [resource](../tests/evaluation/costs/budgets.lyr#L52) |

## Effects and public contracts

| Source | Rule | Page | Observation |
| --- | --- | --- | --- |
| [R049](../tests/effects/handlers/operations.lyr#L11) | [Abstraction](index.json#L294) | 334 | [infer](../tests/effects/handlers/operations.lyr#L21) |
| [R050](../tests/effects/handlers/resumption.lyr#L9) | [Resumption count](index.json#L300) | 334 | [check](../tests/effects/handlers/resumption.lyr#L19) |
| [R051](../tests/effects/handlers/resumption.lyr#L24) | [Deep handler](index.json#L306) | 334 | [trace](../tests/effects/handlers/resumption.lyr#L34) |
| [R052](../tests/effects/handlers/resumption.lyr#L39) | [Delegation](index.json#L312) | 334 | [trace](../tests/effects/handlers/resumption.lyr#L49) |
| [R053](../tests/effects/handlers/operations.lyr#L26) | [Resolution](index.json#L318) | 335 | [trace](../tests/effects/handlers/operations.lyr#L36) |
| [R054](../tests/effects/handlers/operations.lyr#L41) | [Composition](index.json#L324) | 335 | [infer](../tests/effects/handlers/operations.lyr#L51) |
| [R055](../tests/effects/handlers/operations.lyr#L55) | [Upper bound](index.json#L330) | 335 | [check](../tests/effects/handlers/operations.lyr#L65) |
| [R056](../tests/effects/handlers/operations.lyr#L72) | [Partial signatures](index.json#L336) | 335 | [infer](../tests/effects/handlers/operations.lyr#L81) |
| [R057](../tests/effects/handlers/operations.lyr#L86) | [Local mutation](index.json#L342) | 336 | [check](../tests/effects/handlers/operations.lyr#L96) |
| [R058](../tests/types/conversion/conversion.lyr#L11) | [Logical evaluation](index.json#L348) | 336 | [prove](../tests/types/conversion/conversion.lyr#L21) |
| [R059](../tests/types/conversion/conversion.lyr#L26) | [Opacity](index.json#L354) | 336 | [check](../tests/types/conversion/conversion.lyr#L36) |
| [R060](../tests/types/conversion/conversion.lyr#L41) | [Rewriting](index.json#L360) | 336 | [check](../tests/types/conversion/conversion.lyr#L51) |

## Proofs and patterns

| Source | Rule | Page | Observation |
| --- | --- | --- | --- |
| [R061](../tests/types/proofs/proofs.lyr#L57) | [Linear transport](index.json#L366) | 337 | [check](../tests/types/proofs/proofs.lyr#L67) |
| [R062](../tests/ownership/raw/representation.lyr#L85) | [Size](index.json#L372) | 337 | [value](../tests/ownership/raw/representation.lyr#L95) |
| [R063](../tests/types/proofs/proofs.lyr#L72) | [Reflection](index.json#L378) | 337 | [check](../tests/types/proofs/proofs.lyr#L81) |
| [R064](../tests/types/proofs/proofs.lyr#L86) | [Equality](index.json#L384) | 337 | [prove](../tests/types/proofs/proofs.lyr#L96) |
| [R065](../tests/evaluation/terms/clauses.lyr#L59) | [Decision evidence](index.json#L390) | 338 | [check](../tests/evaluation/terms/clauses.lyr#L71) |
| [R066](../tests/evaluation/terms/clauses.lyr#L75) | [Coverage](index.json#L396) | 338 | [check](../tests/evaluation/terms/clauses.lyr#L86) |
| [R067](../tests/evaluation/terms/clauses.lyr#L91) | [Extractor](index.json#L402) | 338 | [value](../tests/evaluation/terms/clauses.lyr#L103) |
| [R068](../tests/evaluation/terms/clauses.lyr#L108) | [Prism](index.json#L408) | 338 | [value](../tests/evaluation/terms/clauses.lyr#L120) |
| [R069](../tests/ownership/borrows/borrows.lyr#L12) | [Places](index.json#L414) | 339 | [check](../tests/ownership/borrows/borrows.lyr#L22) |
| [R070](../tests/ownership/borrows/borrows.lyr#L26) | [Disjointness](index.json#L420) | 339 | [check](../tests/ownership/borrows/borrows.lyr#L36) |
| [R071](../tests/ownership/borrows/borrows.lyr#L41) | [Two-phase borrow](index.json#L426) | 339 | [check](../tests/ownership/borrows/borrows.lyr#L51) |
| [R072](../tests/ownership/borrows/borrows.lyr#L56) | [Argument position](index.json#L432) | 339 | [check](../tests/ownership/borrows/borrows.lyr#L66) |

## Borrows and memory

| Source | Rule | Page | Observation |
| --- | --- | --- | --- |
| [R073](../tests/ownership/borrows/borrows.lyr#L71) | [Last use](index.json#L438) | 340 | [check](../tests/ownership/borrows/borrows.lyr#L81) |
| [R074](../tests/ownership/borrows/borrows.lyr#L86) | [Reborrow](index.json#L444) | 340 | [check](../tests/ownership/borrows/borrows.lyr#L96) |
| [R075](../tests/ownership/borrows/borrows.lyr#L101) | [Cross-call borrow](index.json#L450) | 340 | [check](../tests/ownership/borrows/borrows.lyr#L111) |
| [R076](../tests/ownership/raw/pointers.lyr#L10) | [Provenance](index.json#L456) | 340 | [model](../tests/ownership/raw/pointers.lyr#L20) |
| [R077](../tests/ownership/raw/pointers.lyr#L24) | [Offset](index.json#L462) | 341 | [value](../tests/ownership/raw/pointers.lyr#L34) |
| [R078](../tests/ownership/raw/representation.lyr#L10) | [Initialization](index.json#L468) | 341 | [check](../tests/ownership/raw/representation.lyr#L23) |
| [R079](../tests/ownership/raw/representation.lyr#L28) | [Layout](index.json#L474) | 341 | [value](../tests/ownership/raw/representation.lyr#L38) |
| [R080](../tests/ownership/raw/pointers.lyr#L39) | [Alignment](index.json#L480) | 342 | [check](../tests/ownership/raw/pointers.lyr#L49) |
| [R081](../tests/ownership/raw/representation.lyr#L42) | [Byte order](index.json#L486) | 342 | [value](../tests/ownership/raw/representation.lyr#L51) |
| [R082](../tests/ownership/raw/representation.lyr#L56) | [Bit field](index.json#L492) | 342 | [value](../tests/ownership/raw/representation.lyr#L66) |
| [R083](../tests/ownership/raw/representation.lyr#L71) | [Volatile](index.json#L498) | 342 | [trace](../tests/ownership/raw/representation.lyr#L81) |

## Low-level validation

| Source | Rule | Page | Observation |
| --- | --- | --- | --- |
| [R084](../tests/ownership/validation/machine.lyr#L10) | [Atomics](index.json#L504) | 343 | [check](../tests/ownership/validation/machine.lyr#L20) |
| [R085](../tests/ownership/validation/machine.lyr#L25) | [SIMD](index.json#L510) | 343 | [value](../tests/ownership/validation/machine.lyr#L35) |
| [R086](../tests/ownership/validation/machine.lyr#L40) | [Masks](index.json#L516) | 343 | [check](../tests/ownership/validation/machine.lyr#L50) |
| [R087](../tests/ownership/validation/boundaries.lyr#L10) | [Address spaces](index.json#L522) | 344 | [check](../tests/ownership/validation/boundaries.lyr#L20) |
| [R088](../tests/ownership/validation/boundaries.lyr#L25) | [Calling convention](index.json#L528) | 344 | [check](../tests/ownership/validation/boundaries.lyr#L35) |
| [R089](../tests/ownership/validation/boundaries.lyr#L40) | [C layout](index.json#L534) | 344 | [value](../tests/ownership/validation/boundaries.lyr#L50) |
| [R090](../tests/ownership/validation/machine.lyr#L55) | [Assembly](index.json#L540) | 345 | [check](../tests/ownership/validation/machine.lyr#L65) |
| [R091](../tests/ownership/validation/boundaries.lyr#L55) | [Unsafe boundary](index.json#L546) | 345 | [check](../tests/ownership/validation/boundaries.lyr#L65) |
| [R092](../tests/ownership/validation/models.lyr#L11) | [Use after free](index.json#L552) | 345 | [model](../tests/ownership/validation/models.lyr#L21) |
| [R093](../tests/ownership/validation/models.lyr#L26) | [Read-only](index.json#L558) | 345 | [model](../tests/ownership/validation/models.lyr#L36) |
| [R094](../tests/ownership/validation/models.lyr#L41) | [Generation](index.json#L564) | 346 | [property](../tests/ownership/validation/models.lyr#L51) |
| [R095](../tests/ownership/validation/models.lyr#L56) | [Shrinking](index.json#L570) | 346 | [value](../tests/ownership/validation/models.lyr#L66) |
| [R096](../tests/evaluation/numbers/addition.lyr#L8) | [Wrapping](index.json#L576) | 346 | [value](../tests/evaluation/numbers/addition.lyr#L17) |

## Mathematical and machine numbers

| Source | Rule | Page | Observation |
| --- | --- | --- | --- |
| [R097](../tests/evaluation/numbers/floats.lyr#L49) | [Binary32](index.json#L582) | 347 | [check](../tests/evaluation/numbers/floats.lyr#L58) |
| [R098](../tests/evaluation/numbers/floats.lyr#L63) | [NaN](index.json#L588) | 347 | [value](../tests/evaluation/numbers/floats.lyr#L72) |
| [R099](../tests/evaluation/numbers/floats.lyr#L77) | [Rounding](index.json#L594) | 347 | [value](../tests/evaluation/numbers/floats.lyr#L86) |
| [R100](../tests/evaluation/numbers/exact.lyr#L9) | [Integers](index.json#L600) | 348 | [value](../tests/evaluation/numbers/exact.lyr#L18) |
| [R101](../tests/evaluation/numbers/exact.lyr#L22) | [Rationals](index.json#L606) | 348 | [value](../tests/evaluation/numbers/exact.lyr#L32) |
| [R102](../tests/evaluation/numbers/floats.lyr#L91) | [Signed zero](index.json#L612) | 348 | [value](../tests/evaluation/numbers/floats.lyr#L100) |
| [R103](../tests/evaluation/numbers/floats.lyr#L105) | [Exact conversion](index.json#L618) | 349 | [value](../tests/evaluation/numbers/floats.lyr#L114) |
| [R104](../tests/evaluation/numbers/floats.lyr#L119) | [Associativity](index.json#L624) | 349 | [check](../tests/evaluation/numbers/floats.lyr#L129) |
| [R105](../tests/evaluation/numbers/approximation.lyr#L25) | [Accuracy](index.json#L630) | 349 | [check](../tests/evaluation/numbers/approximation.lyr#L35) |
| [R106](../tests/evaluation/numbers/constructions.lyr#L11) | [Imaginary unit](index.json#L636) | 349 | [value](../tests/evaluation/numbers/constructions.lyr#L20) |
| [R107](../tests/evaluation/numbers/constructions.lyr#L25) | [Intervals](index.json#L642) | 350 | [value](../tests/evaluation/numbers/constructions.lyr#L34) |
| [R108](../tests/evaluation/numbers/constructions.lyr#L38) | [Tangents](index.json#L648) | 350 | [value](../tests/evaluation/numbers/constructions.lyr#L47) |
| [R109](../tests/evaluation/numbers/constructions.lyr#L67) | [Symbolic product](index.json#L654) | 350 | [expand](../tests/evaluation/numbers/constructions.lyr#L77) |

## Inference and conversion

| Source | Rule | Page | Observation |
| --- | --- | --- | --- |
| [R110](../tests/evaluation/numbers/floats.lyr#L134) | [Ties](index.json#L660) | 351 | [value](../tests/evaluation/numbers/floats.lyr#L144) |
| [R111](../tests/evaluation/numbers/constructions.lyr#L97) | [Static shape](index.json#L666) | 351 | [check](../tests/evaluation/numbers/constructions.lyr#L107) |
| [R112](../tests/evaluation/numbers/approximation.lyr#L39) | [Error](index.json#L672) | 351 | [value](../tests/evaluation/numbers/approximation.lyr#L48) |
| [R113](../tests/evaluation/numbers/floats.lyr#L148) | [Pi bits](index.json#L678) | 351 | [value](../tests/evaluation/numbers/floats.lyr#L157) |
| [R114](../tests/evaluation/numbers/approximation.lyr#L53) | [Sine](index.json#L684) | 352 | [prove](../tests/evaluation/numbers/approximation.lyr#L63) |
| [R115](../tests/evaluation/numbers/constructions.lyr#L111) | [Units](index.json#L690) | 352 | [check](../tests/evaluation/numbers/constructions.lyr#L120) |
| [R116](../tests/evaluation/numbers/exact.lyr#L52) | [Decimals](index.json#L696) | 352 | [infer](../tests/evaluation/numbers/exact.lyr#L61) |
| [R117](../tests/evaluation/numbers/exact.lyr#L65) | [Small integers](index.json#L702) | 352 | [resource](../tests/evaluation/numbers/exact.lyr#L75) |
| [R118](../tests/evaluation/numbers/exact.lyr#L80) | [Small rationals](index.json#L708) | 353 | [resource](../tests/evaluation/numbers/exact.lyr#L90) |
| [R119](../tests/evaluation/numbers/widths.lyr#L92) | [Folding](index.json#L714) | 353 | [value](../tests/evaluation/numbers/widths.lyr#L101) |
| [R120](../tests/evaluation/numbers/exact.lyr#L95) | [Decimal scaling](index.json#L720) | 353 | [value](../tests/evaluation/numbers/exact.lyr#L104) |
| [R121](../tests/evaluation/numbers/approximation.lyr#L68) | [Approximation](index.json#L726) | 354 | [check](../tests/evaluation/numbers/approximation.lyr#L78) |
| [R122](../tests/types/specialization/specialization.lyr#L23) | [Dispatch](index.json#L732) | 354 | [ir](../tests/types/specialization/specialization.lyr#L33) |
| [R123](../tests/evaluation/numbers/floats.lyr#L162) | [Ordering](index.json#L738) | 354 | [value](../tests/evaluation/numbers/floats.lyr#L172) |
| [R124](../tests/syntax/literals/ranges.lyr#L47) | [Literal constructor](index.json#L744) | 354 | [check](../tests/syntax/literals/ranges.lyr#L57) |

## Division and precision

| Source | Rule | Page | Observation |
| --- | --- | --- | --- |
| [R125](../tests/evaluation/numbers/exact.lyr#L37) | [Growth](index.json#L750) | 355 | [infer](../tests/evaluation/numbers/exact.lyr#L47) |
| [R126](../tests/evaluation/numbers/widths.lyr#L34) | [Widening](index.json#L756) | 355 | [check](../tests/evaluation/numbers/widths.lyr#L45) |
| [R127](../tests/evaluation/numbers/division.lyr#L72) | [Integer quotient](index.json#L762) | 355 | [check](../tests/evaluation/numbers/division.lyr#L83) |
| [R128](../tests/evaluation/numbers/division.lyr#L34) | [Zero divisor](index.json#L768) | 355 | [check](../tests/evaluation/numbers/division.lyr#L43) |
| [R129](../tests/evaluation/numbers/division.lyr#L101) | [Nonzero proof](index.json#L774) | 356 | [ir](../tests/evaluation/numbers/division.lyr#L113) |
| [R130](../tests/evaluation/numbers/division.lyr#L87) | [Signed minimum](index.json#L780) | 356 | [value](../tests/evaluation/numbers/division.lyr#L96) |
| [R131](../tests/evaluation/numbers/widths.lyr#L49) | [Shift](index.json#L786) | 356 | [check](../tests/evaluation/numbers/widths.lyr#L58) |
| [R132](../tests/evaluation/numbers/widths.lyr#L62) | [Bitwise AND](index.json#L792) | 357 | [value](../tests/evaluation/numbers/widths.lyr#L71) |
| [R133](../tests/evaluation/numbers/widths.lyr#L75) | [Narrowing](index.json#L798) | 357 | [ir](../tests/evaluation/numbers/widths.lyr#L87) |
| [R134](../tests/evaluation/numbers/floats.lyr#L22) | [Binary32 integer](index.json#L804) | 357 | [value](../tests/evaluation/numbers/floats.lyr#L31) |
| [R135](../tests/evaluation/numbers/floats.lyr#L36) | [Direct rounding](index.json#L810) | 358 | [value](../tests/evaluation/numbers/floats.lyr#L45) |
| [R136](../tests/evaluation/numbers/approximation.lyr#L10) | [Absolute tolerance](index.json#L816) | 358 | [property](../tests/evaluation/numbers/approximation.lyr#L20) |
| [R137](../tests/evaluation/numbers/constructions.lyr#L52) | [Differentiation](index.json#L822) | 358 | [value](../tests/evaluation/numbers/constructions.lyr#L62) |
| [R138](../tests/evaluation/numbers/constructions.lyr#L82) | [Dynamic product](index.json#L828) | 358 | [value](../tests/evaluation/numbers/constructions.lyr#L92) |

## Values and computation

| Source | Rule | Page | Observation |
| --- | --- | --- | --- |
| [R139](../tests/evaluation/numbers/approximation.lyr#L83) | [Scale](index.json#L834) | 359 | [text](../tests/evaluation/numbers/approximation.lyr#L94) |
| [R140](../tests/evaluation/numbers/widths.lyr#L107) | [Range](index.json#L840) | 359 | [value](../tests/evaluation/numbers/widths.lyr#L116) |
| [R141](../tests/evaluation/numbers/exact.lyr#L109) | [Generalization](index.json#L846) | 359 | [check](../tests/evaluation/numbers/exact.lyr#L120) |
| [R142](../tests/evaluation/terms/sharing.lyr#L9) | [Sharing](index.json#L852) | 359 | [value](../tests/evaluation/terms/sharing.lyr#L19) |
| [R143](../tests/evaluation/terms/order.lyr#L9) | [Arguments](index.json#L858) | 360 | [trace](../tests/evaluation/terms/order.lyr#L19) |
| [R144](../tests/evaluation/terms/order.lyr#L24) | [Layout](index.json#L864) | 360 | [trace](../tests/evaluation/terms/order.lyr#L34) |
| [R145](../tests/evaluation/terms/clauses.lyr#L9) | [Priority](index.json#L870) | 360 | [value](../tests/evaluation/terms/clauses.lyr#L20) |
| [R146](../tests/evaluation/terms/clauses.lyr#L25) | [Failed patterns](index.json#L876) | 360 | [trace](../tests/evaluation/terms/clauses.lyr#L38) |
| [R147](../tests/evaluation/terms/order.lyr#L38) | [Laziness](index.json#L882) | 361 | [trace](../tests/evaluation/terms/order.lyr#L48) |
| [R148](../tests/evaluation/terms/application.lyr#L10) | [Partial application](index.json#L888) | 361 | [value](../tests/evaluation/terms/application.lyr#L21) |
| [R149](../tests/evaluation/terms/application.lyr#L25) | [Currying](index.json#L894) | 361 | [value](../tests/evaluation/terms/application.lyr#L35) |
| [R150](../tests/evaluation/terms/application.lyr#L39) | [Closure](index.json#L900) | 362 | [infer](../tests/evaluation/terms/application.lyr#L49) |
| [R151](../tests/evaluation/terms/application.lyr#L54) | [Immediate use](index.json#L906) | 362 | [ir](../tests/evaluation/terms/application.lyr#L64) |
| [R152](../tests/evaluation/terms/sharing.lyr#L23) | [Delay](index.json#L912) | 362 | [trace](../tests/evaluation/terms/sharing.lyr#L33) |
| [R153](../tests/evaluation/terms/sharing.lyr#L38) | [Memoization](index.json#L918) | 362 | [trace](../tests/evaluation/terms/sharing.lyr#L48) |
| [R154](../tests/evaluation/terms/clauses.lyr#L43) | [Recursion](index.json#L924) | 363 | [infer](../tests/evaluation/terms/clauses.lyr#L54) |
| [R155](../tests/evaluation/numbers/floats.lyr#L8) | [Zero sign](index.json#L930) | 363 | [value](../tests/evaluation/numbers/floats.lyr#L17) |
| [R156](../tests/evaluation/terms/application.lyr#L69) | [Saturation](index.json#L936) | 363 | [ir](../tests/evaluation/terms/application.lyr#L79) |
| [R157](../tests/effects/staging/initialization.lyr#L27) | [Initialization](index.json#L942) | 363 | [check](../tests/effects/staging/initialization.lyr#L36) |

## Labeled products

These rows preserve draft fixtures. For current calls, order and explicit
labels use [positional application](02-language.md#positional-application)
and [the target cases](../tests/defaults/products.jsonl).

| Source | Rule | Page | Observation |
| --- | --- | --- | --- |
| [R158](../tests/types/products/labels.lyr#L14) | [Labels](index.json#L948) | 364 | [property](../tests/types/products/labels.lyr#L24) |
| [R159](../tests/types/products/labels.lyr#L29) | [Construction](index.json#L954) | 364 | [parse](../tests/types/products/labels.lyr#L38) |
| [R160](../tests/types/products/labels.lyr#L42) | [Lookup](index.json#L960) | 364 | [value](../tests/types/products/labels.lyr#L51) |
| [R161](../tests/types/products/labels.lyr#L57) | [Evaluation](index.json#L966) | 364 | [trace](../tests/types/products/labels.lyr#L67) |
| [R162](../tests/types/products/labels.lyr#L71) | [Duplicate](index.json#L972) | 365 | [check](../tests/types/products/labels.lyr#L80) |
| [R163](../tests/types/products/labels.lyr#L110) | [Unknown](index.json#L978) | 365 | [check](../tests/types/products/labels.lyr#L120) |
| [R164](../tests/types/products/labels.lyr#L124) | [Missing](index.json#L984) | 365 | [check](../tests/types/products/labels.lyr#L134) |
| [R165](../tests/types/products/labels.lyr#L139) | [Shorthand](index.json#L990) | 366 | [value](../tests/types/products/labels.lyr#L149) |
| [R166](../tests/types/products/defaults.lyr#L9) | [Override](index.json#L996) | 366 | [trace](../tests/types/products/defaults.lyr#L19) |
| [R167](../tests/types/products/defaults.lyr#L24) | [Default effects](index.json#L1002) | 366 | [infer](../tests/types/products/defaults.lyr#L34) |
| [R168](../tests/types/products/defaults.lyr#L38) | [Dependency](index.json#L1008) | 367 | [value](../tests/types/products/defaults.lyr#L48) |
| [R169](../tests/types/products/spreads.lyr#L10) | [Reuse](index.json#L1014) | 367 | [value](../tests/types/products/spreads.lyr#L19) |
| [R170](../tests/types/products/spreads.lyr#L23) | [Spread](index.json#L1020) | 367 | [parse](../tests/types/products/spreads.lyr#L33) |
| [R171](../tests/types/products/spreads.lyr#L37) | [Position](index.json#L1026) | 367 | [value](../tests/types/products/spreads.lyr#L46) |

## Updates and simultaneous assignment

| Source | Rule | Page | Observation |
| --- | --- | --- | --- |
| [R172](../tests/types/products/spreads.lyr#L50) | [Names](index.json#L1032) | 368 | [value](../tests/types/products/spreads.lyr#L59) |
| [R173](../tests/types/products/spreads.lyr#L63) | [Replacement](index.json#L1038) | 368 | [value](../tests/types/products/spreads.lyr#L72) |
| [R174](../tests/types/products/spreads.lyr#L77) | [Ambiguity](index.json#L1044) | 368 | [check](../tests/types/products/spreads.lyr#L88) |
| [R175](../tests/types/products/spreads.lyr#L93) | [Ownership](index.json#L1050) | 369 | [check](../tests/types/products/spreads.lyr#L103) |
| [R176](../tests/types/products/spreads.lyr#L107) | [Privacy](index.json#L1056) | 369 | [check](../tests/types/products/spreads.lyr#L117) |
| [R177](../tests/types/products/spreads.lyr#L123) | [Forwarding](index.json#L1062) | 369 | [ir](../tests/types/products/spreads.lyr#L133) |
| [R178](../tests/types/products/spreads.lyr#L137) | [Dependent length](index.json#L1068) | 369 | [value](../tests/types/products/spreads.lyr#L147) |
| [R179](../tests/types/products/assignment.lyr#L10) | [Snapshot](index.json#L1074) | 370 | [value](../tests/types/products/assignment.lyr#L19) |
| [R180](../tests/types/products/assignment.lyr#L24) | [Sequencing](index.json#L1080) | 370 | [trace](../tests/types/products/assignment.lyr#L34) |
| [R181](../tests/types/products/assignment.lyr#L38) | [Failure](index.json#L1086) | 370 | [state](../tests/types/products/assignment.lyr#L48) |
| [R182](../tests/types/products/assignment.lyr#L53) | [Nested assignment](index.json#L1092) | 371 | [value](../tests/types/products/assignment.lyr#L63) |
| [R183](../tests/types/products/assignment.lyr#L67) | [Invariant](index.json#L1098) | 371 | [check](../tests/types/products/assignment.lyr#L77) |
| [R184](../tests/types/products/assignment.lyr#L81) | [Swap](index.json#L1104) | 371 | [check](../tests/types/products/assignment.lyr#L91) |
| [R185](../tests/types/products/assignment.lyr#L95) | [Aliasing](index.json#L1110) | 371 | [check](../tests/types/products/assignment.lyr#L104) |
| [R186](../tests/types/products/assignment.lyr#L109) | [Capacity](index.json#L1116) | 372 | [check](../tests/types/products/assignment.lyr#L119) |
| [R187](../tests/types/products/assignment.lyr#L125) | [Storage](index.json#L1122) | 372 | [ir](../tests/types/products/assignment.lyr#L135) |
| [R188](../tests/types/products/assignment.lyr#L139) | [Atomicity](index.json#L1128) | 372 | [check](../tests/types/products/assignment.lyr#L149) |

## Literals and characters

| Source | Rule | Page | Observation |
| --- | --- | --- | --- |
| [R189](../tests/syntax/literals/values.lyr#L8) | [Hexadecimal](index.json#L1134) | 373 | [value](../tests/syntax/literals/values.lyr#L17) |
| [R190](../tests/syntax/literals/numerals.lyr#L25) | [Suffixes](index.json#L1140) | 373 | [check](../tests/syntax/literals/numerals.lyr#L34) |
| [R191](../tests/syntax/literals/values.lyr#L22) | [Exponent](index.json#L1146) | 373 | [value](../tests/syntax/literals/values.lyr#L31) |
| [R192](../tests/syntax/literals/ranges.lyr#L33) | [Signed range](index.json#L1152) | 373 | [value](../tests/syntax/literals/ranges.lyr#L42) |
| [R193](../tests/syntax/literals/numerals.lyr#L142) | [Dots](index.json#L1158) | 374 | [parse](../tests/syntax/literals/numerals.lyr#L151) |
| [R194](../tests/syntax/literals/characters.lyr#L9) | [Scalar](index.json#L1164) | 374 | [infer](../tests/syntax/literals/characters.lyr#L18) |
| [R195](../tests/syntax/literals/characters.lyr#L23) | [Surrogates](index.json#L1170) | 374 | [check](../tests/syntax/literals/characters.lyr#L32) |
| [R196](../tests/syntax/literals/text.lyr#L10) | [Boundary](index.json#L1176) | 374 | [value](../tests/syntax/literals/text.lyr#L19) |
| [R197](../tests/syntax/literals/text.lyr#L24) | [Lifetime](index.json#L1182) | 375 | [check](../tests/syntax/literals/text.lyr#L34) |
| [R198](../tests/syntax/literals/text.lyr#L39) | [Graphemes](index.json#L1188) | 375 | [value](../tests/syntax/literals/text.lyr#L48) |
| [R199](../tests/syntax/literals/text.lyr#L53) | [Indexing](index.json#L1194) | 375 | [check](../tests/syntax/literals/text.lyr#L62) |
| [R200](../tests/syntax/literals/text.lyr#L68) | [Normalization](index.json#L1200) | 376 | [value](../tests/syntax/literals/text.lyr#L77) |
| [R201](../tests/syntax/literals/characters.lyr#L36) | [Cardinality](index.json#L1206) | 376 | [check](../tests/syntax/literals/characters.lyr#L45) |
| [R202](../tests/syntax/literals/text.lyr#L81) | [ASCII](index.json#L1212) | 376 | [check](../tests/syntax/literals/text.lyr#L90) |
| [R203](../tests/syntax/literals/bytes.lyr#L9) | [Bytes](index.json#L1218) | 376 | [hex](../tests/syntax/literals/bytes.lyr#L18) |

## Strings and interpolation

| Source | Rule | Page | Observation |
| --- | --- | --- | --- |
| [R204](../../../tests/cases/R204.lyr) | [Encoding](index.json#L1224) | 377 | [check](../../../tests/cases.jsonl#L1) |
| [R205](../tests/syntax/literals/text.lyr#L95) | [Borrowing](index.json#L1230) | 377 | [ir](../tests/syntax/literals/text.lyr#L104) |
| [R206](../tests/syntax/literals/text.lyr#L109) | [Ownership](index.json#L1236) | 377 | [infer](../tests/syntax/literals/text.lyr#L119) |
| [R207](../tests/syntax/literals/escapes.lyr#L9) | [Unicode escape](index.json#L1242) | 377 | [hex](../tests/syntax/literals/escapes.lyr#L18) |
| [R208](../tests/syntax/literals/escapes.lyr#L22) | [Byte escape](index.json#L1248) | 378 | [hex](../tests/syntax/literals/escapes.lyr#L31) |
| [R209](../tests/syntax/literals/text.lyr#L124) | [C strings](index.json#L1254) | 378 | [value](../tests/syntax/literals/text.lyr#L133) |
| [R210](../tests/syntax/literals/text.lyr#L138) | [Length](index.json#L1260) | 378 | [value](../tests/syntax/literals/text.lyr#L148) |
| [R211](../tests/syntax/literals/interpolation.lyr#L10) | [Parameters](index.json#L1266) | 379 | [property](../tests/syntax/literals/interpolation.lyr#L20) |
| [R212](../tests/syntax/literals/interpolation.lyr#L25) | [Pipelines](index.json#L1272) | 379 | [text](../tests/syntax/literals/interpolation.lyr#L34) |
| [R213](../tests/syntax/literals/interpolation.lyr#L39) | [Streaming](index.json#L1278) | 379 | [resource](../tests/syntax/literals/interpolation.lyr#L49) |
| [R214](../tests/syntax/literals/quotes.lyr#L10) | [Raw strings](index.json#L1284) | 379 | [text](../tests/syntax/literals/quotes.lyr#L19) |
| [R215](../tests/syntax/literals/quotes.lyr#L70) | [Indentation](index.json#L1290) | 380 | [text](../tests/syntax/literals/quotes.lyr#L82) |
| [R216](../tests/syntax/literals/escapes.lyr#L35) | [Empty string](index.json#L1296) | 380 | [text](../tests/syntax/literals/escapes.lyr#L44) |
| [R217](../tests/syntax/literals/quotes.lyr#L47) | [Newlines](index.json#L1302) | 380 | [text](../tests/syntax/literals/quotes.lyr#L59) |
| [R218](../tests/syntax/literals/quotes.lyr#L93) | [Delimiters](index.json#L1308) | 380 | [text](../tests/syntax/literals/quotes.lyr#L104) |
| [R219](../tests/syntax/literals/quotes.lyr#L28) | [Regex](index.json#L1314) | 381 | [text](../tests/syntax/literals/quotes.lyr#L37) |
| [R220](../tests/syntax/literals/interpolation.lyr#L53) | [Holes](index.json#L1320) | 381 | [text](../tests/syntax/literals/interpolation.lyr#L62) |
| [R221](../tests/syntax/literals/interpolation.lyr#L66) | [Nesting](index.json#L1326) | 381 | [text](../tests/syntax/literals/interpolation.lyr#L75) |
| [R222](../tests/syntax/literals/escapes.lyr#L48) | [Invalid escape](index.json#L1332) | 382 | [check](../tests/syntax/literals/escapes.lyr#L57) |
| [R223](../tests/syntax/literals/interpolation.lyr#L80) | [Constant concatenation](index.json#L1338) | 382 | [text](../tests/syntax/literals/interpolation.lyr#L89) |
| [R224](../tests/syntax/literals/interpolation.lyr#L94) | [Separator](index.json#L1344) | 382 | [text](../tests/syntax/literals/interpolation.lyr#L104) |
| [R225](../tests/syntax/literals/escapes.lyr#L62) | [Source mapping](index.json#L1350) | 382 | [property](../tests/syntax/literals/escapes.lyr#L72) |

## Names and operators

| Source | Rule | Page | Observation |
| --- | --- | --- | --- |
| [R226](../tests/syntax/operators/names.lyr#L9) | [Scripts](index.json#L1356) | 383 | [value](../tests/syntax/operators/names.lyr#L18) |
| [R227](../tests/syntax/operators/names.lyr#L23) | [Arrows](index.json#L1362) | 383 | [check](../tests/syntax/operators/names.lyr#L32) |
| [R228](../tests/syntax/operators/names.lyr#L37) | [Identifiers](index.json#L1368) | 383 | [value](../tests/syntax/operators/names.lyr#L46) |
| [R229](../tests/syntax/operators/precedence.lyr#L12) | [Chains](index.json#L1374) | 383 | [trace](../tests/syntax/operators/precedence.lyr#L22) |
| [R230](../tests/syntax/operators/precedence.lyr#L27) | [Precedence](index.json#L1380) | 384 | [parse](../tests/syntax/operators/precedence.lyr#L37) |
| [R231](../tests/syntax/operators/precedence.lyr#L42) | [Mixfix](index.json#L1386) | 384 | [parse](../tests/syntax/operators/precedence.lyr#L52) |
| [R232](../tests/syntax/operators/precedence.lyr#L56) | [Associativity](index.json#L1392) | 384 | [parse](../tests/syntax/operators/precedence.lyr#L66) |
| [R233](../tests/syntax/operators/precedence.lyr#L71) | [Transitivity](index.json#L1398) | 384 | [parse](../tests/syntax/operators/precedence.lyr#L81) |
| [R234](../tests/syntax/operators/precedence.lyr#L86) | [Cycles](index.json#L1404) | 385 | [check](../tests/syntax/operators/precedence.lyr#L96) |
| [R235](../tests/syntax/operators/precedence.lyr#L101) | [Unordered operators](index.json#L1410) | 385 | [check](../tests/syntax/operators/precedence.lyr#L111) |
| [R236](../tests/syntax/operators/precedence.lyr#L116) | [Imports](index.json#L1416) | 385 | [check](../tests/syntax/operators/precedence.lyr#L126) |
| [R237](../tests/syntax/operators/resolution.lyr#L10) | [Partial application](index.json#L1422) | 386 | [value](../tests/syntax/operators/resolution.lyr#L19) |
| [R238](../tests/syntax/operators/resolution.lyr#L24) | [Overloading](index.json#L1428) | 386 | [value](../tests/syntax/operators/resolution.lyr#L33) |
| [R239](../tests/syntax/operators/resolution.lyr#L38) | [Recovery](index.json#L1434) | 386 | [parse](../tests/syntax/operators/resolution.lyr#L48) |
| [R240](../tests/syntax/operators/resolution.lyr#L52) | [Formatting](index.json#L1440) | 386 | [property](../tests/syntax/operators/resolution.lyr#L62) |

## Syntax scope

| Source | Rule | Page | Observation |
| --- | --- | --- | --- |
| [R241](../tests/syntax/grammars/scope.lyr#L10) | [Application](index.json#L1446) | 387 | [parse](../tests/syntax/grammars/scope.lyr#L20) |
| [R242](../tests/syntax/grammars/scope.lyr#L25) | [Local grammar](index.json#L1452) | 387 | [parse](../tests/syntax/grammars/scope.lyr#L35) |
| [R243](../tests/syntax/grammars/scope.lyr#L40) | [Visibility](index.json#L1458) | 387 | [check](../tests/syntax/grammars/scope.lyr#L50) |
| [R244](../tests/syntax/grammars/scope.lyr#L55) | [Exit](index.json#L1464) | 387 | [value](../tests/syntax/grammars/scope.lyr#L65) |
| [R245](../tests/syntax/grammars/expansion.lyr#L11) | [Hygiene](index.json#L1470) | 388 | [value](../tests/syntax/grammars/expansion.lyr#L21) |
| [R246](../tests/syntax/grammars/parsing.lyr#L11) | [Embedding](index.json#L1476) | 388 | [parse](../tests/syntax/grammars/parsing.lyr#L21) |
| [R247](../tests/syntax/grammars/expansion.lyr#L26) | [Expansion type](index.json#L1482) | 388 | [check](../tests/syntax/grammars/expansion.lyr#L36) |
| [R248](../tests/syntax/grammars/parsing.lyr#L26) | [Ambiguity](index.json#L1488) | 388 | [check](../tests/syntax/grammars/parsing.lyr#L36) |
| [R249](../tests/syntax/grammars/parsing.lyr#L41) | [Invalidation](index.json#L1494) | 389 | [property](../tests/syntax/grammars/parsing.lyr#L51) |
| [R250](../tests/syntax/grammars/expansion.lyr#L41) | [Origins](index.json#L1500) | 389 | [property](../tests/syntax/grammars/expansion.lyr#L51) |
| [R251](../tests/syntax/grammars/expansion.lyr#L56) | [Rename](index.json#L1506) | 389 | [property](../tests/syntax/grammars/expansion.lyr#L66) |
| [R252](../tests/syntax/grammars/parsing.lyr#L56) | [Idempotence](index.json#L1512) | 389 | [property](../tests/syntax/grammars/parsing.lyr#L66) |
| [R253](../tests/syntax/grammars/scope.lyr#L70) | [Re-export](index.json#L1518) | 390 | [check](../tests/syntax/grammars/scope.lyr#L80) |
| [R254](../tests/syntax/grammars/expansion.lyr#L71) | [Free variables](index.json#L1524) | 390 | [check](../tests/syntax/grammars/expansion.lyr#L81) |
| [R255](../tests/syntax/grammars/expansion.lyr#L86) | [Inspection](index.json#L1530) | 390 | [trace](../tests/syntax/grammars/expansion.lyr#L96) |
| [R256](../tests/syntax/grammars/parsing.lyr#L71) | [Agreement](index.json#L1536) | 390 | [property](../tests/syntax/grammars/parsing.lyr#L81) |

## Syntax extension runtime

| Source | Rule | Page | Observation |
| --- | --- | --- | --- |
| [R257](../tests/syntax/grammars/runtime.lyr#L12) | [Shared checking](index.json#L1542) | 391 | [check](../tests/syntax/grammars/runtime.lyr#L22) |
| [R258](../tests/syntax/grammars/runtime.lyr#L27) | [Isolation](index.json#L1548) | 391 | [check](../tests/syntax/grammars/runtime.lyr#L37) |
| [R259](../tests/syntax/grammars/runtime.lyr#L42) | [Completion](index.json#L1554) | 391 | [check](../tests/syntax/grammars/runtime.lyr#L52) |
| [R260](../tests/syntax/grammars/runtime.lyr#L57) | [First-class parser](index.json#L1560) | 392 | [check](../tests/syntax/grammars/runtime.lyr#L67) |
| [R261](../tests/syntax/grammars/runtime.lyr#L72) | [Effects](index.json#L1566) | 392 | [check](../tests/syntax/grammars/runtime.lyr#L82) |
| [R262](../tests/syntax/grammars/runtime.lyr#L87) | [Reproduction](index.json#L1572) | 392 | [property](../tests/syntax/grammars/runtime.lyr#L97) |
| [R263](../tests/syntax/grammars/runtime.lyr#L102) | [Capture](index.json#L1578) | 393 | [check](../tests/syntax/grammars/runtime.lyr#L112) |
| [R264](../tests/syntax/grammars/runtime.lyr#L117) | [Validation](index.json#L1584) | 393 | [check](../tests/syntax/grammars/runtime.lyr#L127) |
| [R265](../tests/syntax/grammars/runtime.lyr#L132) | [Nested origin](index.json#L1590) | 393 | [property](../tests/syntax/grammars/runtime.lyr#L142) |
| [R266](../tests/syntax/grammars/runtime.lyr#L147) | [Configuration](index.json#L1596) | 393 | [property](../tests/syntax/grammars/runtime.lyr#L157) |
| [R267](../tests/syntax/grammars/runtime.lyr#L162) | [Recovery](index.json#L1602) | 394 | [property](../tests/syntax/grammars/runtime.lyr#L173) |
| [R268](../tests/syntax/grammars/runtime.lyr#L177) | [Budget](index.json#L1608) | 394 | [property](../tests/syntax/grammars/runtime.lyr#L187) |
| [R269](../tests/syntax/grammars/runtime.lyr#L192) | [Fragments](index.json#L1614) | 394 | [property](../tests/syntax/grammars/runtime.lyr#L202) |
