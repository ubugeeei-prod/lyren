# Pass a function

Build a calculation that multiplies a number by ten and adds one. Then give that calculation to another function that decides whether to use it. The same calculation handles an optional input without ever having to test whether the input exists.

## Split the calculation into two functions {#grow}

Open [functions.lyr](https://github.com/lyren-lang/lyren/blob/main/lyren/compiler/examples/next/functions.lyr) and find the first local name in `main`. Copy this much of the file to start. Leave room below `grow` for the two inputs.

```lyren
let env.core.(num.(u32), option.(none, option, some))

let main :=
  | () ->
    let grow := compose (| (n : u32) -> n + 1) (| (n : u32) -> n * 10)
```

Each pair of outer parentheses encloses a function. Its single clause must start with `|`. The inner parentheses give its input a name and a type. Read the two functions separately with 4 in place of `n`. The first would give 5 and the second would give 40. Neither receives 4 on this line. Both are arguments to `compose`.

## Find the function that runs first {#compose}

Copy the definition of `compose` below the entry point. Line up the arguments of the call with `f`, `g` and `x` in its clause.

```lyren
let compose : (b -> c) -> (a -> b) -> a -> c :=
  | f g x -> f (g x)
```

The call supplied two functions. The remaining argument `x` will come from a later call to `grow`. Substitute 4 now. Inside `f (g x)`, the inner call uses the second function, so `g 4` gives 40. The outer call adds one to 40. Write down `grow 4` as 41.

The letters in the signature stand for types. Start with `x` of type `a`. The output `b` of `g` must fit the input `b` of `f`. The final output has type `c`. Here all three letters stand for `u32`. Different letters allow different types, while the repeated `b` tells you exactly where the two functions must agree.

## Give map the decision {#map}

Add these two definitions. Both inspect an option in their last argument. Cover the second clause of each and trace what happens to `none`.

```lyren
let map : (a -> b) -> option a -> option b :=
  | f none     -> none
  | f (some x) -> some (f x)

let or : a -> option a -> a :=
  | other none     -> other
  | other (some x) -> x
```

In `map grow none`, the first clause returns `none` without calling `grow`. In `map grow (some 4)`, the pattern `some x` binds 4 to `x`. The body calls `grow` and puts its answer back inside `some`. At this point you have `some 41`, still an option.

Use `or` to get a number. Its first argument supplies a fallback. The two occurrences of `a` in the inputs tie that fallback to the type of the value inside the option. Try `or 7 none` and `or 7 (some 0)`. They give 7 and 0 respectively. A present zero counts as a value.

## Connect the stages with a pipeline {#pipeline}

[Run both pipelines](/playground/?example=full/functions). Replace the unfinished `main` with this one. Keep the imports, `compose`, `map` and `or`.

```lyren
let main :=
  | () ->
    let grow := compose (| (n : u32) -> n + 1) (| (n : u32) -> n * 10)
    let four :=
      some 4
        |> map grow
        |> or 0
    let nothing :=
      none
        |> map grow
        |> or 7
    four + nothing
```

The [pipeline rule](https://github.com/lyren-lang/lyren/blob/main/lyren/elaborate/rules.md) places the incoming value last. Read the first two stages together as `map grow (some 4)`. Passing the result on gives `or 0 (some 41)`. Writing `map (some 4) grow` would put the option where the function belongs.

Now trace the lower pipeline. Nothing calls `grow` here, and the fallback is 7. Despite their names, `four` and `nothing` hold the numbers 41 and 7 by the time the addition runs.

## Check the sum and isolate a mistake {#sum}

After boot, run `lyr run --interpret lyren/compiler/examples/next/functions.lyr` at the repository root. The [transcript](https://github.com/lyren-lang/lyren/blob/main/lyren/compiler/examples/next/transcript.txt#L11-L13) shows `value 48`. There are no calls to `println`. The evaluator displays the sum returned by `main`.

To see just one contribution, replace the last expression of your copy with `four` and then with `nothing`. A first answer of 50 suggests you added one before multiplying. A second answer of 71 suggests you transformed the fallback itself.

## Exercise — move the fallback {#fallback}

On paper, replace the lower pipeline with `grow (or 7 none)`. Keep the upper one unchanged. Which number reaches `grow`, and what sum do you expect?

The inner call produces 7. Now `grow` receives a number, so it multiplies 7 by ten and adds one. The new sum is 41 plus 71, or 112. Put the original pipeline back when 7 is already the answer you want for missing input.

## Exercise — reverse the functions {#reverse}

Exchange the two parenthesized arguments of `compose`. Before checking the sum, try 0 as an input to each version of `grow`. The original gives 1 and the reversed version gives 10. Both still take and return `u32`, so the types alone cannot tell you which order you meant.

For the original input 4, the reversed version gives 50. The missing input still contributes 7, making 57. If you got 50 for the sum, check which pipeline uses the fallback 0.
