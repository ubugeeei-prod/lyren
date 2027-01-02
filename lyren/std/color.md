# Colors

[Standard library modules](modules.md)

`env.std.color` reads the color of a pixel, tells how bright it is and how well it stands
out on another one, mixes two of them and turns them into hue, saturation and lightness.

```text
$ cat label.lyr
let env.core.bool.(false, true)
let env.core.mem.(ref)
let env.core.option.(none, some)
let env.core.text.(str, string)
let env.std.color
// Black or white, whichever one reads better on a color.
let label_on : ref color.rgb -> string :=
  | back -> (
    let black := color.rgb (red := 0,   green := 0,   blue := 0);
    let white := color.rgb (red := 255, green := 255, blue := 255);
    match color.contrast white back < color.contrast black back with
      | true  -> color.show black
      | false -> color.show white
  )

let label : str -> string :=
  | text -> match color.read text with
    | some back -> label_on back
    | none      -> "no color"

let main :=
  | () -> (label "#1e90ff", label "#306", label "blue")
$ lyr run label.lyr
value ("#000000", "#ffffff", "no color")
```

| Function | Answer |
| --- | --- |
| `read text` | The color in `#1e90ff` or in the short form `#19f`, or `none` |
| `show c` | The text of a color, such as `#1e90ff` |
| `luminance c` | How bright it is to the eye, from 0 to 1 |
| `contrast a b` | How well one stands out on the other, from 1 to 21 |
| `light_of c`, `of_light l` | The amounts of light of a color, and the nearest color to them, or `none` |
| `mixed share a b` | The color with this share of the light of `b` and the rest of that of `a`, or `none` |
| `hsl_of c`, `of_hsl h` | Hue, saturation and lightness of a color, and the nearest color to them, or `none` |

- **Three types.** An `rgb` has three bytes of sRGB, so every value is a color. `light` has
  the same parts in linear light, and `hsl` an angle in degrees and two numbers from 0
  to 1. The checker keeps them apart.
- **Mixing.** The steps of sRGB are even to the eye and not in light. `mixed` adds light, as
  two lamps do, so half black and half white is `#bcbcbc` and not `#808080`.
- **Contrast.** This is the ratio of WCAG 2, whose level AA asks for 4.5 or more for text
  of normal size, and for 3 for large text.
- **What no screen shows.** Light below 0 or above 1 has no byte near it, so `of_light`
  gives `none`. So do a part that is no number, and a saturation or a lightness that
  is not from 0 to 1. A hue may be any finite number.
- **Grays.** A gray has no hue. `hsl_of` gives it 0, as CSS does.

## Evidence

Python gave the expected lines: from the curve of IEC 61966-2-1 and the formula of
WCAG 2 for [contrast.lyr](../../tests/stdlib/color/contrast.lyr),
[mixes.lyr](../../tests/stdlib/color/mixes.lyr) and
[curve.lyr](../../tests/stdlib/color/curve.lyr), which goes through all 256 steps and
back and checks the bits of the formula, and from its module `colorsys` for
[hues.lyr](../../tests/stdlib/color/hues.lyr) and, in exact fractions,
[turned.lyr](../../tests/stdlib/color/turned.lyr).
[texts.lyr](../../tests/stdlib/color/texts.lyr) reads texts by the rule of CSS. For 5,000
colors [laws.lyr](../../tests/stdlib/color/laws.lyr) checks that each comes back from
its hue, saturation and lightness and from its text.
[edges.lyr](../../tests/stdlib/color/edges.lyr) checks that the texts of 1,497 colors
read back as the same bytes. [spectrum.lyr](../../tests/stdlib/color/spectrum.lyr)
pins six hashes of light, brightness, contrast, hue and mixing for every step,
reproduced on the formula revision `c95903634`. The
[transcript](../../tests/stdlib/color/transcript.txt) runs the programs as native
programs and also runs `edges.lyr` and `texts.lyr` in the reference evaluator. The last
program shows the error for light in the place of a color.

## Limits

Opacity, the names of colors and spaces wider than sRGB, such as Display P3 and OKLCH,
are missing. The angle in `hsl` is not even to the eye: yellow and blue of one lightness
differ a lot in luminance.
