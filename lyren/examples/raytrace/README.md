# A small ray tracer

Five balls stand on a checkered floor under an evening sky. Two lamps light them with
Lambert and Phong shading and cast hard shadows. The large ball is a mirror, and two
others reflect a little. A ray bounces at most twice, and the result is brightened by
a gamma of 2.

| File | What it holds |
| --- | --- |
| [v3.lyr](v3.lyr) | vectors of three f64 |
| [scene.lyr](scene.lyr) | the balls, the floor, the lamps and the sky, and where a ray meets them |
| [shade.lyr](shade.lyr) | shading, shadows and the mirror bounces |
| [camera.lyr](camera.lyr) | the eye, and the rays it shoots through each pixel |
| [picture.lyr](picture.lyr) | PPM files and the two terminal previews |
| [main.lyr](main.lyr) | chooses the output from the arguments |

## Try it

Write a 480 by 270 PPM image and open it with any image viewer:

```text
$ lyr exec --native lyren/examples/raytrace/main.lyr > .work/out.ppm
$ head -c 15 .work/out.ppm
P6
480 270
255
```

The first argument chooses the output, and two numbers after it set the size:

| Argument | Output |
| --- | --- |
| `ppm` | binary PPM (P6), 480 by 270 |
| `p3` | plain PPM (P3), the numbers as text |
| `ansi` | a terminal preview, two pixels per character with `▀` and 24-bit colour |
| `ascii` | a terminal preview with the characters ` .:-=+*#%@` |
| `orbit` | an animation of the camera going once around the balls, 36 frames by default |

```text
$ lyr build lyren/examples/raytrace/main.lyr --out .work/tracer
$ .work/tracer ansi
$ .work/tracer ansi 120 34
$ .work/tracer orbit 72
$ .work/tracer p3 6 4
P3
6 4
255
221 194 186 220 193 186 219 192 186 219 192 186 220 193 186 221 194 186
203 180 162 234 147 126 230 197 176 169 157 171 201 179 164 175 152 141
153 140 137 115 101 90 147 134 131 183 159 135 107 118 108 151 142 150
146 138 144 237 221 205 140 134 141 137 130 135 222 212 201 143 138 150
$ .work/tracer spin
usage: main.lyr [ppm|p3|ansi|ascii [w h] | orbit [frames]]
```

The last command exits with status 2. Arguments reach a program only when it runs
natively, so run these with `--native` or as a built program.

On an Apple M4 the build takes about 0.2 s. The default 480 by 270 image takes about
0.1 s, and 1920 by 1080 takes about 1 s.

## Change something

- Move or recolour a ball in `ball` and `paint` in [scene.lyr](scene.lyr). The last
  number of `paint` is how much of a mirror it is.
- Set `bounces` in [shade.lyr](shade.lyr) to 0 and the mirror ball turns flat.
- Make `sharp` larger for a smaller highlight. It counts squarings, so 7 is a power
  of 128.
- Move the eye in `still` in [camera.lyr](camera.lyr), or widen the view with `half`.

## Tests

[tests.lyr](tests.lyr) checks the vector math, where rays meet the balls and the floor,
and the colour steps. The [transcript](transcript.txt) runs those tests, a 6 by 4 image
and a small ASCII preview, and a [test](../../build/tests/transcript.lyr) replays it.

```text
$ lyr exec --native lyren/examples/raytrace/tests.lyr
```

## What the native backend lacks

The program works around these limits of the native backend on this revision:

- A function has room for 64 words of locals. A function that reads a whole
  `material` and several vectors goes past that, so `lit` reads one field at a time.
- Only the first four inputs show that a recursion ends, so the counter comes first.
- When the build does not go through Coda, the program is several times slower and
  has a step budget. An earlier version where `trace` and the shading called each
  other ran out of it at 480 by 270. `trace` is now one recursion that carries the
  share of light a mirror passes on, and `lyr build` reports `through Coda`.
