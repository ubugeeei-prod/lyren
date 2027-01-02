# Check every pair of octets

The [octet model](../../dependent/theorems/octets.lyr) interprets addition
by taking a remainder. This separate check runs ordinary `u8` addition on
all 65,536 ordered pairs in both the evaluator and a native program. The
expected sum starts at the left operand. Each increment of the right
operand advances a `u32` counter, resetting it to zero after 255.

Run this optional check from the repository root in Bash after
[boot](../../../.x/setup.md) on Apple silicon. It reads the local tool path
and writes a Lyren package in a private directory under `.work`.
Sixteen rows at a time fit the evaluator's step budget. A single run of
all rows can stop with N36, which leaves the result undecided.

```bash
(
  set -eu
  lyr=$(cat .work/boot-path)
  dir=$(mktemp -d .work/octet-sums.XXXXXXXX)
  echo "Inputs in $dir"
  cat > "$dir/.config.lyr" <<'PACKAGE'
let env.std.build.(full, package)

let {pub} project := package (dialect := full,)
PACKAGE

  cat > "$dir/body" <<'PROGRAM'
let env.core.num.(u8, u32)

let modulus := 256

let last    := 255

let high    := u8 255

let successor : u32 -> u32 :=
  | n when n = last -> 0
  | n               -> n + 1

let check_sum : u32 -> u8 -> u8 -> u32 -> u32 :=
  | 0 x y expected -> 0
  | n x y expected when u32 (x + y) < expected -> u32 x * modulus + u32 y + 1
  | n x y expected when expected < u32 (x + y) -> u32 x * modulus + u32 y + 1
  | n x y expected when y = high -> check_sum (n - 1) (x + 1) 0 (u32 x + 1)
  | n x y expected               -> check_sum (n - 1) x (y + 1) (successor expected)

let main : () -> u32 :=
PROGRAM

  check_octet_rows() {
    cat "$dir/body" > "$dir/main.lyr"
    printf '  | () -> check_sum %s\n' "$1" >> "$dir/main.lyr"
    for mode in interpret native; do
      if ! result=$("$lyr" exec "--$mode" "$dir/main.lyr"); then
        echo "$mode stopped for $1" >&2
        exit 1
      fi
      if [ "$result" != "value $2" ]; then
        echo "$mode gave $result for $1, expected value $2" >&2
        exit 1
      fi
    done
  }

  # Deliberately expect zero instead of 254 at the final pair.
  check_octet_rows '1 high high 0' 65536
  rows=16
  width=256
  for ((x = 0; x < width; x += rows)); do
    check_octet_rows "$((rows * width)) (u8 $x) 0 $x" 0
  done
  echo 'Both modes passed all 65536 pairs.'
)
```

Expect exit zero and the final line above. On failure, keep the printed
directory. Rerun `main.lyr` there with the reported mode. After the initial
control, a nonzero value k identifies the first disagreement. Divide k − 1
by 256 to recover the left operand and take the remainder for the right.
If a batch hits the step limit, halve `rows` and rerun the block.
