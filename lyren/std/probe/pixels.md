# Testing rendered pixels

Use [`difference`](pixels.lyr) for two RGBA8 images in the same color space.
Check that their width and height match before comparing. A different shape
is an error even if the total pixel count happens to be the same. Each image
is tightly packed in row order, with straight alpha and no padding.

This helper belongs in the [probe package](.config.lyr). Like
[`pixel_probe`](pixel_probe.lyr), it reads buffers from the bootstrap runtime.
Its target depends on `pixels`, which uses the [RGBA rules](rules/rgba.lyr).
From the repository root, build the complete caller with
`./x build //std/probe:pixel_probe --profile dev`.

```lyren
let env.core.bool.(bool)
let env.core.num.(u32)
let env.s0.mem.(alloc, bytes, size)
let env.std.probe.pixels.(difference)

let bytes_per_pixel := 4

let changes : bytes -> bytes -> u32 -> ((bool, u32), bytes) :=
  | before after tolerance -> (
    let mask := alloc (size before / bytes_per_pixel);
    (difference before after mask tolerance, mask)
  )
```

Use separate buffers. A changed pixel writes 255 at its index in the mask.
An unchanged pixel writes 0, even if the destination already held a value.
The [S0 option](../../modules/README.md#the-border) is a pair. A result of
`(true, count)` gives the number of changed pixels, including zero for
empty or identical images. If the input sizes differ, a pixel is incomplete,
the mask is too short or the tolerance exceeds 255, the flag is false and
the mask stays untouched. Read the count only when the flag is true.
The [direct tests](../../../site/tests/pixel_counts.lyr) cover these cases
before the site build exercises the wire format.

## Choosing a tolerance

Start at 0 to find every visible difference. Increase the tolerance for
small color variations between renderers. A neutral gray moving from 40
to 48 passes at 8 and fails at 7. A separate limit on the number of changed
pixels can decide whether a screenshot passes.

The S0 loop reads each pixel as one little-endian word. The
[Lyren pixel rules](rules/rgba.lyr) check the lengths and tolerance once,
then compare pairs of words. Passing the words keeps the writable mask
and both input buffers on the caller's side of the
[module boundary](../../modules/README.md#the-border).

The fast path compares four bytes at once. For unequal pixels, the test
compares appearance over both black and white, so invisible RGB data does
not matter and changes in coverage do. Opaque pixels skip compositing.
The test rounds each composited channel to the nearest byte. For channel
differences `r`, `g`, `b` on either background a change means

```text
54 r² + 183 g² + 19 b² > 256 tolerance²
```

The weights approximate relative brightness contributions. Squaring each
channel separately keeps changes in hue visible. This is a small integer
heuristic over encoded channels. It performs no color management, spatial
filtering or anti-alias detection. Keep fonts, scale and animation time
fixed when capturing a baseline.

## Native and Wasm wire format

[The filter](pixel_probe.lyr) accepts a single tile at a time. Run
`bash site/build.sh` then `node --test site/tests/pixels.mjs` to exercise
the native executable and Wasm module with identical inputs.

| Input offset | Length | Contents |
| --- | --- | --- |
| 0 | 4 | Pixel count N, little-endian u32, 0 through 65,536 |
| 4 | 1 | Tolerance, 0 through 255 |
| 5 | 4 N | Baseline RGBA bytes |
| 5 + 4 N | 4 N | Current RGBA bytes |

The output is a little-endian u32 count and N mask bytes. A short frame,
trailing bytes or an excessive count traps before any output. For larger
screenshots, split both inputs at the same pixel boundaries, add the
counts and concatenate masks in original order. No overlap is required.

[Canvas ImageData](https://html.spec.whatwg.org/multipage/canvas.html#imagedata)
· [Simple alpha compositing](https://www.w3.org/TR/compositing-1/#simplealphacompositing)
· [Test vectors](../../../site/tests/pixels.mjs)
