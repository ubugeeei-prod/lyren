# Programs that go downhill

Each program has a number to make small and asks
[grad.reverse](../../std/grad.md) in which direction that is. None of them has a
framework, and only the last one has a derivative that a person wrote, to race it.

## Try it

No boot builds the filters for derivatives yet, so put them
[beside `lyr`](../../../coda/grad/README.md#from-a-source) first. Then

```sh
lyr=$(cat .work/boot-path)
"$lyr" run --dialect full lyren/examples/gradients/cool.lyr
```

## [cool](cool.lyr): what nine readings say

A cup of tea cools towards the warmth of the room. Three numbers describe the curve, and
`misses` adds up how far it is from nine readings. Its derivatives are one declaration:

```lyren
let misses_grad :
  mut (slice u8) -> slice f64 -> f64 -> f64 -> f64 ->
    (f64, f64, f64, f64) / fail bounds, state :=
  grad.reverse (| _ seen warm rate room -> (misses 9 seen warm rate room 0, 0, 0, 0))
```

```text
room 20.11160249551911, above it 70.07886000232068, rate 0.5044929400603596
off by 0.2221846758428434 degrees, at 60 degrees after 11.17033842121193 minutes
```

Another law for the curve changes `misses` alone.

## [steer](steer.lyr): 200 numbers for the time of two flights

A craft flies for 100 steps with air that holds it back, around a pillar at (5, 4), and has
to stop at (10, 10). `flight` is the simulation, a loop with a square root and a branch.
What each of the 200 pushes does to the price at the end is

```lyren
let flight_grad :
  mut (slice u8) -> slice f64 -> mut (slice f64) -> f64 / fail bounds, state :=
  grad.reverse (
    | _ push _ -> flight steps push 0 0 0 0 0
  )
```

```text
price 2000 at first, 1.4485129537147192 at last
at 1.12 1.98, speed 1.73 2.92
at 3.15 4.92, speed 2.3 2.76
at 5.75 7.36, speed 2.77 2.21
at 8.51 9.27, speed 2.56 1.5
at 9.99 9.99, speed 0.01 0.01
200 derivatives for the time of 2.04 flights
prices 1.4485129537147254 and 1.4485129537147254, differences 2.896734241364385e-11 away
```

Without derivatives, two flights for each push are 400 flights for one step downhill. The
program does that once at the end and compares all 200. The time changes from run to run.

## [spirals](spirals.lyr): train a network

Three spirals of 100 points wind around each other, so no line parts them. A network with
32 numbers in the middle learns which is which. `loss` only goes forward.

```text
step 0: loss 1.197136907170659, 56 of 300 right
step 200: loss 0.12828121064918196, 282 of 300 right
step 400: loss 0.0749715994880819, 297 of 300 right
step 600: loss 0.05579624323624254, 298 of 300 right
step 800: loss 0.04531932433617998, 298 of 300 right
step 1000: loss 0.03872724413262538, 298 of 300 right
```

Change `bend` to another function and train again. Nothing else has to follow.

## [by_hand](by_hand.lyr): against a person

A larger network of the same kind, for 64 pictures of 128 numbers in 10 classes, has both:
`loss_grad`, and `by_hand`, the way back as a person writes it, which is the last 90 lines.
Each line has the time for all pictures once:

```text
derived 1.63 ms, by hand 1.46 ms, losses 0 apart, slopes 2.7853275241795927e-14 apart
derived 1.29 ms, by hand 1.45 ms, losses 0 apart, slopes 2.7853275241795927e-14 apart
derived 1.27 ms, by hand 1.43 ms, losses 0 apart, slopes 2.7853275241795927e-14 apart
```

This is an Apple M3 Pro with other work on it. The first round also touches the memory for
the first time. Both are plain loops on one core. A library with vector instructions or a
GPU, such as the one of [autograd](../autograd/README.md), is a different race.

## Tests

The [suite of the filters](../../../tests/compiler/coda/grad/README.md) runs all four and
compares what `main` gives: the minutes, the price with the check of the 200 differences,
the count of right points, and whether both ways back agree.
