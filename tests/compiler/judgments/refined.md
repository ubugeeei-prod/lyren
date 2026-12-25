# Refinements

The [adjacent programs](README.md) over `refine t p`. [TYP.PROOF](../../../lyren/.x/tests/types/proofs/refinements.lyr)
holds the programs that the chapters decide, and
[refinements.md](../../../lyren/elaborate/refinements.md) says what the checker takes.

| Case | Next to | Shows |
| --- | --- | --- |
| [refined_guard](cases/refined_guard.lyr) | judgments_max | The guard proves the predicate for its arm: 9. |
| [refined_open](cases/refined_open.lyr) | refined_guard | Nothing says that the input is less than ten. Unsupported. |
| [refined_near](cases/refined_near.lyr) | refined_guard | Below 11 the number can be ten. Unsupported. |
| [refined_otherwise](cases/refined_otherwise.lyr) | refined_guard | The guard failed before this clause. A type error at the value. |
| [refined_rebound](cases/refined_rebound.lyr) | refined_guard | The guard spoke of another n. Unsupported. |
| [refined_wrapped](cases/refined_wrapped.lyr) | refined_guard | The sum of the greatest number and one wraps to zero. Unsupported. |
| [refined_result](cases/refined_result.lyr) | refined_open | A call says no more of its result than its type does. Unsupported. |
| [refined_edges](cases/refined_edges.lyr) | refined_guard | The guard also lets five through. Unsupported. |
| [refined_even](cases/refined_even.lyr) | refined_guard | A multiple of three may be odd. Unsupported. |
| [refined_signed](cases/refined_signed.lyr) | refined_even | `rem n 2` is zero where `mod n 2` is, but the prover takes them for two numbers of which it knows nothing. Unsupported. |
| [refined_option](cases/refined_option.lyr) | refined_guard | Whether option u32 becomes option small is open. Unsupported. |
| [refined_taken](cases/refined_taken.lyr) | refined_option | The numeral got its type before anything asked for a proof. Unsupported. |
| [refined_generic](cases/refined_generic.lyr) | refined_open | The result makes `a` small, so `n` needs the proof. Unsupported. |
| [refined_proposed](cases/refined_proposed.lyr) | refined_generic | The result makes `a` u32, and `same` takes small numbers alone. `{a := small}` says what is meant. Unsupported. |
| [refined_function](cases/refined_function.lyr) | refined_option | A function that may give any number does not give small ones. Unsupported. |
| [refined_called](cases/refined_called.lyr) | refined_guard | No chapter says that the name of a refinement makes a value. Unsupported. |
| [refined_inline](cases/refined_inline.lyr) | refined_guard | A refinement needs a declaration of its own here. Unsupported. |
| [refined_truth](cases/refined_truth.lyr) | refined_guard | Only integers are refined yet. Unsupported. |
| [refined_function_test](cases/refined_function_test.lyr) | refined_guard | The predicate cannot call a function yet. Unsupported. |
| [refined_clauses](cases/refined_clauses.lyr) | refined_guard | A predicate has one clause here. Unsupported. |
| [refined_atomic](cases/refined_atomic.lyr) | refined_guard | An atomic sum would write a number that nothing proved. Unsupported. |
