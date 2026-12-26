# Web expressions

[web.lyr](web.lyr) is an opt-in source filter for trusted S0 pages. It runs
before the [private template filter](README.md). No change to C0 is required.
Names without the backtick syntax keep their meaning. Ordinary literals,
comments and declarations pass through unchanged.

[card.lyr](card.lyr) is a complete component example. Build it with
the Linux x86-64 host tools produced by the site's bootstrap.

~~~sh
host=site/.work/host
mkdir -p .work
"$host/c0" < lyren/compiler/macros/web.lyr | "$host/filter" > .work/web
chmod 700 .work/web
cat lyren/compiler/macros/card.lyr lyren/std/web/server.lyr |
  .work/web | "$host/c0" | "$host/filter" > .work/card
chmod 700 .work/card
.work/card
LYREN_HOST="$host" node --test site/tests/macros.mjs
~~~

~~~lyren
let heading :=
  | (title : bytes) : u32 -> template!(`<h2>{{title}}</h2>`)

let styles :=
  | () : u32 -> style!(card, `h2 { color: navy }`)
~~~

Both expressions write to the current byte stream and return zero. Render
styles into a separate stylesheet. The example wraps the rule in
`@scope (.card) {…}`. Omit the class and comma for unscoped CSS. Scope
names follow S0 identifier spelling. CSS is static and trusted.

* Backticks delimit literal content. Double a backtick to print it. Write
  `{{{{` for two literal opening braces. Spaces and line breaks are significant.
* HTML holes accept a single caller name. The generated call to
  [web_text](../../std/web/server.lyr) requires bytes. C0 checks every
  argument when compiling the residual source. Use holes for text or
  quoted, inert attribute values. Do not put them in script, style, event
  handlers, tag names, or unquoted attributes. Validate URL schemes separately.
* The caller supplies trusted `web_raw` and `web_text` bindings. To combine
  with private templates, feed web output to the private filter, then C0.
  Its existing 32,768-byte expansion bound applies. The site's UTF-8
  adapter belongs after web expansion and before ASCII-only readers.
* The filter bounds input and staged output separately at 122,879 bytes.
  A failure writes a diagnostic ending in an offset and exits nonzero.
  Discard stdout on failure. Offsets count original bytes from zero except
  output overflow, which reports the output limit. C0 diagnostics refer
  to the generated source. The source adapter can impose a smaller bound.

See [the component collection](../../std/web/ui/README.md) for a complete
page and separate CSS entry point.
