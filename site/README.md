# Lyren on the web

The site is served from the origin root. English starts at `/`, Japanese at
`/ja/`. The first chapter is at `/ja/learn/hello/`, the guide at
`/ja/learn/reading/`, the editor at `/ja/playground/` and components at `/ja/ui/`. Change the
language from any page to keep the current chapter or buffer.

## Build from this checkout

Run [site-boot](tools/boot.lyr) from the repository root on a trusted
Linux x86-64 host. These commands assume a previously compiled launcher
on PATH. See [the cold start guide](BOOT.md) for the trust boundary. The launcher requires a fresh directory for each invocation.

```text
site-boot .work/site-host
```

For the compiler tools and examples alone use
`site-boot .work/play-host --wasm`. Add `--prepare` instead of `--wasm`
to stop after preparing the native tools and site driver.

[The build](tools/build.lyr) packages the Playground tools, then
[the generator](tools/ssg.lyr) renders both languages. Serve
`site/public` at the HTTP origin root for modules and workers. Keep
`site/.generated` and `site/.work` outside the public directory.

The build runs [resolver tests](tests/resolution.lyr), [macro tests](tests/macros.lyr), [client protocol
tests](tests/protocol.lyr), [rendering and cache frame tests](tests/frames.lyr)
and [asset checks](tests/assets.lyr). The [markup linter](../lyren/std/doc/markup.md)
checks all 30 rendered pages. Run `node --test site/tests/*.cjs site/tests/*.mjs` for the browser
adapters, Worker and Wasm tests. Use Node 22.14+ and SQLite 3.37+
at `/usr/bin/sqlite3`. The [dataset](tests/dataset.lyr) and
[infrastructure](tests/infra.lyr) suites run inside the native build.
[Their driver](tests/probes.lyr) compares native results and interpreted
Wasm, including malformed inputs and traps.

## Test the SQL plans

After the site build, run `node --test site/tests/sql.mjs` from the repository
root. The [Node bridge](tests/sql.mjs) launches `site/.work/sql` and supplies
a fresh WebAssembly instance for each request. The [Lyren suite](tests/sql.lyr)
owns the cases, SQLite sessions and assertions. The build joins it with
`--full` to lower the standard library dependencies before binding and linking.

- [Frame checks](tests/sql_wire.lyr) compare native and Wasm output byte for
  byte. Native exit 1 must pair with a Wasm runtime trap. Discard all partial
  output on rejection, including descriptors preceding a malformed binding.
- [SQLite sessions](tests/sqlite.lyr) keep one in-memory database open per
  scenario. Only trusted plans from [the demo](../lyren/std/sql/demo.lyr)
  enter the CLI. [Project operations](tests/sql_projects.lyr) bind the indexed
  values separately. Hex transport preserves text through NUL and line breaks
  in both directions. The row returned by SQLite goes back to the demo.
- [Migration checks](tests/sql_history.lyr) compare the ordered DDL prefix and
  latest schema snapshot inside a write transaction. The suite checks rollback
  and caller-owned transactions on the same connection that saw the failure.

Each run keeps its last request, output and diagnostics in a private
`site/.work/sql-*` directory. To use a separate build, point `LYREN_SITE` at
its site directory. The tests read the C0 type-checking fixture from the
current checkout.

## Resolve a site unit

Once the site process has its native compiler, filter, binder and linker,
[the first step](tools/first.lyr) builds a resolver from a fixed source
list. The [compactor](tools/compact.lyr) reads the flat unit before import
discovery is available. It accepts single-line named imports and strings.
Keep that unit under 256 KiB.

[The resolver](tools/join.lyr) runs in a fresh process for each unit. It
reads literal workspace members and the nearest dialect declaration in
[paths](tools/paths.lyr). [Resolution](tools/resolve.lyr) expands nested
file lists in order and visits imports before their users. Files after
the separator share the last module. [Emission](tools/source.lyr) puts
the memory declaration first and keeps comments inside multiline strings.
Full modules also go through the parser, grouping, checking, settling
and lowering tools. Discard partial output on any error.

For example, the formatter takes three explicit files and their imports.
An absent import stops the build before the formatter is published.
Check the first reported path and the nearest package declaration.
This resolver handles trusted site sources with one workspace member per
line, up to 32 nested lists and 256 KiB per source or configuration file.
It does not select variants or development packages.

## Edit an article

Start with [hello.en.md](guide/hello.en.md) or [hello.ja.md](guide/hello.ja.md).
Use one plain level-one title and explicit stable IDs for linked subheadings.
The [Markdown dialect](../lyren/std/doc/README.md) includes runnable examples,
expandable hints, answers and citations. Keep the example files in `guide/examples/` in sync.
The site suite checks the printed program against its executable source.

For a type note place `// ^?` on its own line with the caret under an
identifier on the previous line. Use spaces and count UTF-8 bytes. See
[functions](guide/functions.en.md). Hover, focus or tap an underlined name
to inspect it. The [renderer](ui/examples.lyr) keeps type labels outside
the copied program. It highlights Lyren fences up to 4 KiB. In the first
two fences per article, a marker enables the Playground symbol index.
An annotation shows the best available signature, including explicit
types in full-language examples. Unresolved names get no label.
Keep the chapter links in [catalog order](ui/catalog.lyr).

## Implementation

- [The shell](ui/shell.lyr), [the home page](ui/home.lyr) and the editor
  are UTF-8 Lyren sources. The build expands [web expressions](../lyren/compiler/macros/web.md)
  and uses the standard [source adapter](../lyren/std/doc/source.lyr) before C0.
  The bootstrap compiler still reads ASCII. Page kind and locale select the output.
- [The web library](../lyren/std/web/README.md) provides server components,
  direct DOM bindings and routing. The [reactive graph](../lyren/std/reactive/README.md)
  owns request generations. [Validation](../lyren/std/text/validate.lyr)
  also runs independently of the DOM.
  [The gallery](ui/showcase.lyr) renders seven copyable components and
  [its stylesheet](ui/styles.lyr). The reader preserves static links. On
  supported clients, changing chapters replaces the reader and disposes
  its effects, listeners and worker.
- Keep the chapter order in [the catalog](guide/index.json),
  and [its Lyren representation](ui/catalog.lyr) in sync. The reader, shell
  and static generator use that single slug table.
  [The Worker](ui/worker.lyr) uses the same Markdown, contents and shell modules
  for the 24 localized chapters. [Server tests](tests/server.mjs) check
  byte equality between both renderers and exercise cache transitions.
  The [wire contracts](../lyren/std/web/protocol.md) list private component
  inputs, lengths, failure modes and the public browser operations.
- The [optional browser suite](../lyren/std/probe/journeys.md) runs a
  Lyren journey through Playwright, mocks a failed tutorial request and
  compares screenshots with Lyren. See [native views](../lyren/std/native/README.md)
  for the Linux desktop launcher.
- [The build](tools/build.lyr) packages C0, wasm1, the Linux native backend,
  formatter, linter, locator, diagnostics, listing, symbols and tokens.
  The native [motion generator](tools/motion.lyr) writes a 1010-byte
  table to `public/content/motion.bin`. [The track test](tests/motion_spec.lyr)
  checks endpoints, range and monotonicity for all five channels.
  [Language switching](ui/bindings.lyr) uses the [browser library](../lyren/std/web/browser.lyr)
  to generate `public/bindings.js`. JavaScript handles browser APIs, graphics,
  DOM events, file downloads and worker lifetime. See [the visual system](DESIGN.md).
- The editor accepts the [S0 dialect](../lyren/playground/README.md).
  More advanced guide examples use the local full dialect or the independent
  dependent checker. They link to their sources and give local commands.
- `symbols.lyr` builds a tolerant single-file index with approximate types
  and UTF-16 positions. It handles at most 4096 tokens. This is not the full
  language server. Check uses the pinned C0 compiler. It may accept a valid
  fragment without main. Run needs a complete program.
- Compilation and execution use separate bounded worker jobs. Only an
  explicit Run executes the user's Wasm module. It imports byte input and
  output. Jobs time out after ten seconds. Source is capped at 81,919 bytes.
  Input and output each have a 65,536-byte limit. Text is UTF-8.
- The x86-64 view lowers B0 to a Linux ELF via the repository backend.
  `listing.lyr` decodes that backend's instruction subset and elides NOP
  padding. The browser runs only Wasm. Downloads are compiled artifacts.
  Review the source before executing a native download on a host.
- Share puts source and input in a URL fragment. This also applies when
  moving edited code from a tutorial to the editor. Anyone with the whole
  URL can read the buffer. Shared links never trigger automatic execution.

## Deploy to Cloudflare

The [site declaration](../lyren/std/infra/site.lyr) defines the Worker,
assets, version metadata and domain. The [infrastructure example](../lyren/std/infra/demo.lyr)
emits the checked-in [Wrangler configuration](wrangler.jsonc). The build
checks that the bindings used by [the handler](edge.js) match the declaration
and generates `site/worker.js` from [the entry module](ui/worker.lyr).
Compare the configuration after a build.

[Deployment checks](tests/deploy.lyr) compare the generated configuration
with the checked-in manifest on every complete build.

The `lyren-cc` Worker is scoped to the apex `lyren.cc`. Static assets are
served directly. The two chapter path families run through the Worker first.
On the production origin it caches public HTML per deployment, locale and chapter in the local
Cloudflare data center. Responses remain fresh for 60 seconds. A later
request can receive a cached page while the Worker regenerates it. Once
the page reaches 24 hours it is regenerated synchronously. A failed render
falls back to the static copy. A failed background job preserves the old
entry. Concurrent work is coalesced within one isolate.

By default the Worker reads the deployed Markdown in `public/content`.
To publish a revision independently, bind an operator-managed KV namespace
as `CONTENT` with UTF-8 values keyed by filenames such as `hello.ja.md`.
Only existing catalog entries are read. Missing keys use bundled content.
The checked-in configuration needs no KV account IDs. Edits to slugs,
navigation labels or runnable examples still require a rebuild.

The GitHub App connects main to Workers Builds. See the
[deployment notes](DEPLOY.md) for the build environment and credentials.
After
publishing, verify both languages, the first interactive tutorial and the
x86-64 listing. Inspect the `X-Lyren-Cache` response header on chapter URLs.

[Worker routing](https://developers.cloudflare.com/workers/static-assets/routing/worker-script/) ·
[Cache API](https://developers.cloudflare.com/workers/runtime-apis/cache/) ·
[Custom domains](https://developers.cloudflare.com/workers/configuration/routing/custom-domains/)
