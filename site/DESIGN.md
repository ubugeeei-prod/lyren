# Strings

One five-point constellation identifies the project at three scales. Keep
the short diagonal that joins Vega to the quadrilateral and the open sky
around the mark. Use [the vector](public/assets/mark.svg) for navigation
and [the cover](public/assets/strings.jpg) for social previews.

## Drawing the cover

Three branches of the complex curve z₁⁵ + z₂⁵ = 1 sweep around a fixed mark.
The pair of coordinates comes from complex sine and cosine raised to 2/5.
The branch indices are (0, 0), (0, 1), and (4, 0). In
[strings.js](public/strings.js) the camera rotates in four dimensions.
A perspective projection unfolds into the same view as the printed cover.
The geometry takes inspiration from string theory. The motion is artistic.

On WebGL 2 the [shader stages](../lyren/std/shader/field.lyr) share the same
projection as [the 2D path](public/strings.js). Both consume the same cached
four-dimensional points. Keep the assembly diagram caption readable as HTML
when [HTML in Canvas](https://github.com/WICG/html-in-canvas) is unavailable.

The five tracks in [motion.lyr](core/motion.lyr) govern the aperture,
camera, title, launch and plate separation. The intro lasts 3.2 seconds
once per session. The default orbit takes 24 seconds. Escape skips the
intro. Honor reduced motion, pause off-screen and keep navigation usable
with only the static plate. For portrait compositions move the curve down
to the last third of the cover.

## Reading and writing

Keep reader copy and controls free of emoji. Use full-width commas (，) and
periods (．) in Japanese prose. Preserve the punctuation of program input,
source code and literal output. Set the cover tagline upright.

In the reader, use a near-black ground, warm paper text and a small gold
star in the chapter gutter. Reserve gold for orientation and execution.
Keep the glyph separate from the chapter title so search sees only text.

| Use | Token | Value |
| --- | --- | --- |
| Sky and editor ground | night | #0b101d |
| Type and reading surface | paper | #f5f3eb |
| Body text | ink | #121824 |
| Links and selected plate | blue | #2546a2 |
| Editorial rules | line | #cccfcf |
| Inspector values | light | #adc5ff |

Use upright Bodoni Moda for the wordmark, English display type
and the cover line. IBM Plex Sans and the platform Japanese face carry the
article text. DM Mono keeps the gutter, code and assembly addresses aligned.
The font licenses live alongside the binaries in [fonts](public/fonts/).

The guide keeps the reading column at or below 720 px. Move chapter
navigation above the article on narrow screens. Keep 24 px line spacing in
the editor, gutter and syntax overlay together. Preserve block numbers
between B0 and assembly views. Reserve warm red for failed diagnostics.
Show selection and keyboard focus with shapes or underlines as well as color.

[Andrew J. Hanson, A Construction for Computer Visualization of Certain Complex Curves, 1994](https://legacy.cs.indiana.edu/~hansona/papers/CP2-94.pdf)

## Lyra

The [guide](ui/contents.lyr) keeps Lyra beside a question in a native
disclosure. Use one `:::hint` before the first listing of a tutorial.
Opening the hint raises her front paw and brings her glasses down.
Editing gives her a start. A diagnostic sets her ears back. A successful
run calls up the five stars of the navigation mark.

[Lyra](ui/lyra.lyr) draws each part of the character as an SVG path. Her
eyes, ears, curl, wrist, shoulders and hind legs have separate pivots in
the same 240-unit coordinate system. [The tail](ui/lyra_tail.lyr) follows
four [curves](ui/lyra_tail_styles.lyr) with the same Bézier commands. Its
five stars follow the ribbon at different distances from the root.
Only the little link at the end of the article uses the resting portrait.

The [gallery](ui/showcase.lyr) ends at `/ui/#lyra` or `/ja/ui/#lyra`.
Use the arrow keys to select an expression. For Vega Chord the hind legs
fold at 20%, the wrist strikes at 37% and the star flashes at 43%.
The strings start at the paw and trace the constellation. With reduced
motion enabled the [final pose](ui/lyra_styles.lyr) appears immediately.
