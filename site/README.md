# Lyren on the web

The site is served from the origin root. English starts at `/`, Japanese at
`/ja/`. The first chapter is at `/ja/learn/hello/`, the guide at
`/ja/learn/reading/`, the editor at `/ja/playground/` and components at `/ja/ui/`. Change the
language from any page to keep the current chapter or buffer.

## Build from this checkout

From the repository root on a trusted Linux x86-64 machine with Bash, GNU
coreutils and procfs, run the following. The tests use Python 3 and Node 22.14+
and compare Linux listings to GNU objdump when available.

```sh
bash site/build.sh
node --test site/tests/*.cjs site/tests/*.mjs
python3 -m http.server 8787 --bind 127.0.0.1 --directory site/public
```

Open <http://127.0.0.1:8787/ja/>. Serve over HTTP for ES modules and workers.
The default tests run without a browser.

[The launcher](build.sh) verifies the Linux seed and uses the repository's
[first stage](../.x/first_stage.sh) to compile the [Lyren build](tools/build.lyr).
It builds the Playground tools, then the [static generator](tools/ssg.lyr)
expands the UI sources and renders both languages. Generated files in
`site/public` are served directly. Server Wasm modules stay in `site/.generated`
and local test fixtures in `site/.work`.

The build runs [resolver tests](tests/resolution.lyr), [macro tests](tests/macros.lyr), [client protocol
tests](tests/protocol.lyr), [rendering and cache frame tests](tests/frames.lyr)
and [asset checks](tests/assets.lyr). The [markup linter](../lyren/std/doc/markup.md)
checks all 30 rendered pages. Run the Node command above for the browser
adapters, Worker and Wasm tests.

For the Playground toolchain alone, run `bash site/build_wasm.sh`. It
updates `public/playground/wasm/` and the compiler examples without rebuilding
the pages. Pass an optional directory to retain the Linux host tools, for
example `bash site/build_wasm.sh .work/playground-tools`.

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
  formatter, linter, locator, diagnostics, listing, motion, symbols and tokens.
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

```sh
site/.work/infra_demo </dev/null | cmp - site/wrangler.jsonc
```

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

The [deployment workflow](../.github/workflows/lyren-cc.yml) runs after
checks succeed for the tip of main. Set `CLOUDFLARE_ACCOUNT_ID` and
`CLOUDFLARE_API_TOKEN` in Actions secrets for the production account.
Scope the [Workers token](https://developers.cloudflare.com/workers/ci-cd/external-cicd/github-actions/)
to that account and the lyren.cc zone. If either secret is missing,
the publish job is skipped. Use Run workflow on main after configuring
the account to retry without making another commit. Only the deployment
step receives the credentials.

Verify the active zone and any existing origin before deployment. Do not
replace an unrelated DNS record. From the repository root, after building,
an authenticated operator can run the following.

```sh
npx wrangler@4 deploy --config site/wrangler.jsonc
```

Deploy from this checkout with the generated modules present. After
publishing, verify both languages, the first interactive tutorial and the
x86-64 listing. Inspect the `X-Lyren-Cache` response header on chapter URLs.

[Worker routing](https://developers.cloudflare.com/workers/static-assets/routing/worker-script/) ·
[Cache API](https://developers.cloudflare.com/workers/runtime-apis/cache/) ·
[Custom domains](https://developers.cloudflare.com/workers/configuration/routing/custom-domains/)
