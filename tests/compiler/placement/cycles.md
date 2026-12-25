# Programs whose functions call each other

The [value programs](values.md) of [recursive groups](../../../lyren/generate/README.md),
of long chains of calls and of what `main` never names, and what the
[checker](../../../lyren/elaborate/) and the [evaluator](../../../lyren/interpret/) say
of them.

| Program | Shows | Observed |
| --- | --- | --- |
| cycle_deep | `even 100001`, whose every call is a tail call of the other function. | `value false` |
| cycle_lists | `odd` and `even` take a list apart in turn. | `value true` |
| cycle_inputs | Three members with two inputs, one, and a unit beside two. | `value 22` |
| cycle_joined | Two cycles through one function form one group of three, beside a group of two. | `value 53` |
| cycle_main | `main` is a member of a group. | `value 4` |
| cycle_failure | The third request fails two calls deep. | `r+2 r+8 r!0 r-8 r-2`, then `fail oom` |
| cycle_region | A result that may lie in a closed provider only through a function still being typed. | rejected region at `a` |
| cycle_unstated | A function without a written result type is called back. | unsupported recursion at `a` |
| cycle_five | Five functions in a ring, one typed within another. | `value 5` |
| cycle_nine | Nine of them. | `value 5` |
| cycle_many | Twenty-five of them. | limit 10 at `z` |
| call_chain | Eight functions, each above the one that it calls, which the generator types from the last one up. | `value 512` |
| call_template | A function that calls one for any type, above a chain that is typed first. | `value 40` |
| call_unreached | Functions that main never reaches: a cycle that names a function in use and chooses an instance of its own. | `log 7 0`, then `value 10` |
| reached_alone | Declarations that main never names, and that no native program can use yet. | `value 10` |
| reached_many | Nine sums of 32 constructors each, of which main names one. | `value 4` |
| cycle_forward | A member whose whole body is a call, in a ring that 100,000 rounds run. | `value 5` |
| cycle_wide | An `i64` and nested patterns in two functions that take a list apart in turn. | the events, a log of three numbers, then `value 9223372021854775803` |
| cycle_piped | 100,000 calls round a ring as the last stages of pipelines. | `value 249999999999999` |

The checker accepts cycle_lists and cycle_wide, whose runs give the same values. The
other cycle
programs recurse on words, which nothing certifies, so without a signature
that writes `/ diverge` the checker leaves them unsupported, and their values
come from the rules, worked out by hand. With one it accepts cycle_main and cycle_five, whose runs give 4 and 5.
It accepts call_chain, call_unreached, reached_alone and reached_many, whose runs give
the same values and logs.
