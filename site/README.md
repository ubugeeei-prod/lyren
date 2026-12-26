# Lyren on the web

The site is served from the origin root. English starts at `/`, Japanese at
`/ja/`. The first chapter is at `/ja/learn/hello/`, the guide at
`/ja/learn/reading/`, and the editor at `/ja/playground/`. Change the
language from any page to keep the current chapter or buffer.

## Build from this checkout

From the repository root on a trusted Linux x86-64 machine with Bash, GNU
coreutils and procfs, run the following. The optional tests use Node 22+
and compare Linux listings to GNU objdump when available.

```sh
bash site/build.sh
node --test site/tests/*.cjs site/tests/*.mjs
python3 -m http.server 8787 --bind 127.0.0.1 --directory site/public
```

Open <http://127.0.0.1:8787/ja/>. Serve over HTTP for ES modules and workers.
The build checks the existing Linux seed, rebuilds the host filter, and
compiles the browser tools and articles from the same checkout. It uses
temporary host binaries, leaving the developer's installed driver alone.

## Implementation

- `ui/` and `guide/` hold the S0 page programs. UTF-8 stays readable in
  `.lyr.in` literals. The trusted build passes these through `ui/encode.lyr`
  to encode high bytes as S0 escapes. Each chapter links with the shared
  article functions. The language byte is passed once for each localized
  control, launch and answer. The shell and navigation run as S0 programs.
- `guide/index.json`, `ui/contents.lyr.in` and `pages.sh` share the same
  reading order. Keep both languages and the test fixtures in
  `guide/examples/` together. The tests compare the printed code with the
  actual editor input and check both languages' links.
- `build_wasm.sh` packages C0, wasm1, the Linux native backend, formatter,
  linter, locator, diagnostics and the S0 programs in `tools/`. JavaScript
  handles browser APIs, graphics, DOM events, file downloads and worker
  lifetime. See [the visual system](DESIGN.md).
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

The checked-in [Wrangler configuration](wrangler.jsonc) targets a static
assets Worker named `lyren-cc`, with only the apex `lyren.cc` configured.
Verify the active zone and any existing origin before deployment. Do not
replace an unrelated DNS record. From the repository root, after building,
an authenticated operator can run the following.

```sh
npx wrangler@4 deploy --config site/wrangler.jsonc
```

For a prebuilt distribution containing `public/` and `wrangler.jsonc`, run
the command from inside that directory with `--config wrangler.jsonc`.
The release omits the repository and build tools. It needs no server-side
compiler. After publishing, verify both home pages, run the first tutorial
and open the x86-64 listing in the editor.

[Cloudflare static assets](https://developers.cloudflare.com/workers/static-assets/) ·
[Custom domains](https://developers.cloudflare.com/workers/configuration/routing/custom-domains/)
