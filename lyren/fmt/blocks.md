# Writing blocks

`lyren fmt --blocks FILE` lays out S0 source and takes the parentheses and the
semicolons away from each sequence that needs more than one line. Such a sequence
is a [block](../.x/spec/s0/blocks.md) then. This function

```
let digit :=
  | (n : u32) : u32 -> (
    let tens  := n / 10;
    let units := (
      let all := tens * 10;
      n - all
    );
    match tens with
      | 0 -> units + 48
      | _ -> tens + 48
  )
```

becomes

```
let digit :=
  | (n : u32) : u32 ->
    let tens  := n / 10
    let units :=
      let all := tens * 10
      n - all
    match tens with
      | 0 -> units + 48
      | _ -> tens + 48
```

The option is there while the sources of the tree move to this form, one part after
the other. Without it `lyren fmt` leaves each sequence in the form that it has, so
nobody has to convert a branch. When the tree is converted, blocks become the only
form that the formatter writes, and the option goes away.

## Which groups become blocks

A group of steps becomes a block if it takes more than one line and is the whole
body behind a `->` or the whole value behind a `:=`. A group on one line, an
argument, a part of a tuple and a group that an operator follows stay as they are.
These groups keep their parentheses too:

| Group | Why |
| --- | --- |
| Its last step is a match, and an arm of the match around it follows | Arms do not follow the columns, so the arm would belong to the inner match |
| It holds only a match, as the body of a clause beside others or as the value of a field | C0 draws no parentheses around one step, and asks for them there. A clause with one name as its input counts, since the name can be a constructor |
| It holds only a numeral, `true` or `false`, as the value of a declaration | C0 takes a literal alone for a constant and calls any other value where it is used |
| It holds only another group of several lines | A second run would convert that one |
| C0 would read other steps without its signs | An arm behind the group can stand as far right as its steps, for example |

## Where the lines go

The steps stand two spaces further right than the line that ends with the sign, each
on a line of its own. The lines that go on with a step move with it. The bindings
[align](README.md#alignment) as they do in parentheses. A comment on a line of its
own takes the column of the step behind it, or that of the block if no step follows.
The comment behind a sign that goes stays on its line, unless another comment stands
in front of the sign.

A line can pass 88 columns when its step moves. The pass does not break it, so look
for such lines with the [width rule](../../.x/lint/code_width.lyr).

## How it works

[groups.lyr](groups.lyr) picks the groups in the text that the layout has written.
[blocks.lyr](blocks.lyr) reads that text again without their signs. At each token it
compares the signs that C0 draws for the new columns, as
[steps.lyr](../compiler/README.md#steps-of-a-block) finds them, with the signs of the
text. A group that would change a step gets its parentheses back, and the rest of the
file is converted. So C0 gives one image for both forms, as the
[formatter tests](../../tests/compiler/fmt/) show for
[sequences.in](../../tests/compiler/fmt/sequences.in) and
[sequences.out](../../tests/compiler/fmt/sequences.out). A second run changes nothing.

A text keeps all of its groups if it has more than 30,000 tokens, since the fuel of
the filter ends there. The largest source of the tree has 5,000.

The command tells the filter with a byte in front of the source which form to write:
255 for blocks and 254 for the form of the source. UTF-8 holds neither of them. A
source without such a byte keeps its form.
