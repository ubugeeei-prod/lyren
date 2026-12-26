# A Lyren window on Linux

The [desktop example](desktop.lyr) hosts the built site in a WebKit view.
The toolbar and its buttons are GTK widgets. Lyren chooses their layout,
labels, actions and the initial page. The two locales share one view function.

Run these commands from the repository root on Linux x86-64. The site build
produces the desktop executable together with the pages and runs the
[asset checks](../../../site/tests/assets.lyr) on the result.

```sh
bash site/build.sh
python3 lyren/std/native/host.py site/.work/desktop site/public --check
python3 lyren/std/native/host.py site/.work/desktop site/public --ja
```

The host uses Python 3's standard library, GTK 3 and WebKitGTK 4.1
(`libwebkit2gtk-4.1.so.0`). Omit `--ja` for English. The last command needs
a graphical session. The headless check decodes the window, resolves the
shared library symbols and reads the local homepage over HTTP. It does
not open a window or run the page.

## From a template to GTK

The [desktop example](desktop.lyr) uses the same [multiline expressions](../../compiler/macros/web.md)
as the website. Try replacing its `workspace` function with this smaller window.

```lyren
let workspace :=
  | (ja : bool) : view -> (
    let buf := buffer ();
    let web_raw := markup buf;
    let web_text := literal buf;
    let editor := local ja "/playground/" "/ja/playground/";
    let back := local ja "Back" "戻る";
    let _ := style (scratch, """
      :scope {
        display: flex;
        flex-direction: column;
        gap: 6px;
        padding: 8px;

        > .page {
          flex: 1;
        }
      }
    """);
    let _ := template """
      <div class="scratch">
        <button data-action="back">{{back}}</button>
        <iframe class="page" src="{{editor}}"></iframe>
      </div>
    """;
    layout buf
  )
```

At build time the [native filter](../../compiler/macros/web_native.files)
passes the buffer through each generated loop. See the navigation links in
`desktop.lyr` for an `each` clause over pairs of URLs and titles. At startup
[layout](layout.lyr) reads the scoped rules and markup once and constructs
the same typed `view` as the widget constructors below.

| Source | Native view |
| --- | --- |
| A `div` with `display: flex` | A row, or a column with `flex-direction: column` |
| `gap` and `padding` in whole pixels | Spacing between children and a uniform inset |
| `flex: 1` on a child | Expand along the parent axis |
| `span` and `button data-action="back"` | A label and a history button. Actions also include `forward` and `reload` |
| `a href="/…"` | A button that navigates to a local path |
| `iframe src="/…"` | The single WebKit view |

Use one class scope with a matching root `div`. Put declarations before
the nested `> .class` rules. Each child may have one class as its first
attribute. Every class must match a rule under its parent. Selectors may
nest 32 levels including the root. Pixel values range from 0 to 65535.

The [stream](stream.lyr) holds up to 16 KiB including five framing bytes
per text hole. A label containing a quote or a closing tag stays literal.
Use UTF-8 without NUL or U+001F. Local paths start with a single slash
and contain ASCII letters, digits, underscores, hyphens and slash separators.
Unsupported markup, declarations and invalid paths stop the process before
the window is written.

## Why the lowering preserves the layout

This is a manual proof for one fresh [buffer](stream.lyr) filled by the
filter and read once. It assumes trusted template source and no other
writes to that buffer.

**Frame bounds.** The end cursor starts at 8. Each successful `append`
reserves five bytes for a hole or zero for markup, then checks the text
against the remaining capacity before adding its length. `decimal_text`
checks each digit before writing it. Thus the cursor stays at most 16,392
and the final zero byte remains available. In
`collect`, the write index starts equal to the read index. Ordinary bytes
advance both by one. A frame of length $n$ advances them by $n$ and
$5+n$ respectively. The length is checked against the unread bytes, so
forward copying cannot overwrite unread input.

**Text isolation.** Only `literal` emits marker 31. Both input paths reject
that byte and NUL in their payloads. Only `field` accepts a frame and it
copies its contents without inspecting delimiters. A quote in a hole
therefore stays in the value. `destination` checks the complete joined URL.

**Tree shape.** Each accepted `leaf` constructs one widget. The empty
child list ends at the closing tag. Inductively, `items` prepends one
child to the remaining children and `group` preserves their order in a
row or column. Each step selects from that parent's unique child rules.
`decorate` wraps a node without duplicating it. Only an iframe changes
`seen_web_view` from zero to one, a second is rejected and `layout`
requires one at end of input. No node is emitted until `layout` succeeds.

[Layout tests](layout_spec.lyr) check the exact capacity, overlapping
copies and the typed tree. [Asset tests](../../../site/tests/assets.lyr)
compare every GTK protocol byte in English and Japanese and require
14 invalid inputs to exit with status 1 and empty output.

## A view is a value

To use constructors directly, add these imports alongside the existing ones
and replace both `desktop` and `workspace` with this definition.

```lyren
let env.package.native.widgets.(row, column, inset, expand, label, button, web_view)
let env.package.native.widgets.(back, reload, visit)

let desktop :=
  | (ja : bool) : u32 -> (
    let editor := local ja "/playground/" "/ja/playground/";
    let tools := row (6, [
      button ("Back", back),
      button ("Reload", reload),
      expand (label "Lyren"),
      button ("Editor", visit editor),
    ]);
    window "Scratch" 960 720 (column (0, [
      inset (8, tools),
      expand (web_view editor),
    ]))
  )
```

[Widgets](widgets.lyr) defines two ordinary sum types. A component can be
any Lyren function returning a `view`. A button pairs its text with an
`action`, so passing a label in place of an action fails at compile time.
`row` and `column` take a gap and a list of views. `inset` adds padding.
Use `expand` on a direct child of a row or column to claim spare space
along its axis. Supply exactly one `web_view`. All four actions target it.

The outermost call to `window` writes the tree once in preorder. This keeps
GTK objects and callback lifetimes inside [the adapter](host.py). A window
has a title, width, height and root. Each node starts with a tag. Rows and
columns end in a period. Integers are little-endian u32 values and strings
are a byte count followed by UTF-8. The adapter calls the executable with
one byte for the initial view (0 English, 1 Japanese), or 2 followed by a
request target for [asset resolution](assets.lyr).

## Scope

Use a trusted build and a dedicated public directory. The adapter binds
an ephemeral loopback HTTP port while the window lives. A local origin
lets the site's module scripts, workers and Wasm run unchanged. The
[resolver](assets.lyr) accepts ASCII paths of at most 512 bytes after the
leading slash, strips queries, rejects hidden files and path escapes, and
assigns media types. The adapter confines resolved files to this directory
and applies the site's response headers.

This example has one window, an ephemeral WebKit context and a fixed
toolbar. Its language button navigates to the other homepage. Toolbar labels
stay in the launch language. External navigation and new windows are blocked.
There is no installer, persistent session or native download manager.

[GTK Box](https://docs.gtk.org/gtk3/class.Box.html) ·
[WebKitWebView](https://webkitgtk.org/reference/webkit2gtk/stable/class.WebView.html) ·
[Lyren S0](../../.x/spec/s0/README.md)
