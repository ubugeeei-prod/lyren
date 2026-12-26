# A Lyren window on Linux

The [desktop example](desktop.lyr) hosts the built site in a WebKit view.
The toolbar and its buttons are GTK widgets. Lyren chooses their layout,
labels, actions and the initial page. The two locales share one view function.

Run these commands from the repository root on Linux x86-64. The site build
produces the desktop executable together with the pages and runs the
[asset checks](../../../../site/tests/assets.lyr) on the result.

```sh
bash site/build.sh
python3 lyren/std/web/native/host.py site/.work/desktop site/public --check
python3 lyren/std/web/native/host.py site/.work/desktop site/public --ja
```

The host uses Python 3's standard library, GTK 3 and WebKitGTK 4.1
(`libwebkit2gtk-4.1.so.0`). Omit `--ja` for English. The last command needs
a graphical session. The headless check decodes the window, resolves the
shared library symbols and reads the local homepage over HTTP. It does
not open a window or run the page.

## A view is a value

Try replacing `desktop` with this definition. The executable's
other entry points keep serving the same site.

```lyren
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
[Lyren S0](../../../.x/spec/s0/README.md)
