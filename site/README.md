# Lyren on the web

Served from the origin root: English at `/`, Japanese at `/ja/` (first chapter
`/ja/learn/hello/`, guide `/ja/learn/reading/`, editor `/ja/playground/`, components
`/ja/ui/`). Language switching preserves the current chapter or buffer.

## Build from this checkout

Run [site-boot](tools/boot.lyr) from the repository root on a trusted Linux x86-64 host
with a previously compiled launcher on `PATH` and a fresh output directory (see
[the cold start guide](BOOT.md)):

```text
site-boot .work/site-host
```

Use `--wasm` for compiler tools and examples alone (`site-boot .work/play-host --wasm`),
or `--prepare` to stop after preparing native tools and the site driver.

[The driver](tools/build.lyr) boots the Full tools and packages Playground tools.
For a site build it uses the [same wide compiler core](../lyren/bootstrap/c0/wide.files) to build
a process binder for the generator, cover renderer and native tests. The lowered
[probes](tests/probes.lyr) exceed the first binder’s 135,167-byte source limit.
The driver then joins [the generator](tools/ssg.lyr) with `--full` and
executes it in the same workspace. This keeps the
[chapter catalog](core/chapter_catalog.lyr) out of the raw bootstrap while sharing it
with the renderers and frame tests.
The generator renders both languages. Serve `site/public` at the HTTP origin root; keep
`site/.generated` and `site/.work` outside it.

The native build runs [resolver](tests/resolution.lyr), [macro](tests/macros.lyr),
[client protocol](tests/protocol.lyr), [frame](tests/frames.lyr), [asset](tests/assets.lyr),
[dataset](tests/content/dataset.lyr), and [infrastructure](tests/content/infra.lyr)
tests plus the [markup linter](../lyren/std/doc/markup.md).
[The probe driver](tests/probes.lyr) runs each input in a new native process and
a fresh Wasm instance. [The verifier](tests/content/wasm_fixture.lyr) checks the
interpreter trailer and compares the output bytes. An engine limit or an unsupported
module fails even when the guest is expected to trap.
For browser adapters, Worker, and Wasm tests, run `node --test site/tests/*.cjs site/tests/*.mjs`
with Node 22.14+ (`node:sqlite`).

## Social previews

[page](tools/ssg.lyr) passes the localized heading to the [cover renderer](tools/cover.lyr)
and [HTML shell](ui/shell.lyr), which publishes absolute Open Graph and Twitter URLs.
[The filename](ui/preview.lyr) encodes edition, route and a 32-bit plain-title
fingerprint. [Preview text](core/preview_text.lyr) decodes one layer of Markdown
escapes, hashes the resulting bytes and writes the route and hexadecimal tag in Full.
Bump its design version when changing artwork, masks, or layout so versioned
`/og/` cards get immutable caching. Keep the two previous JPEG URLs.

Worker KV regeneration can change a live heading, while image and alt stay on the
published edition. Update the [catalog titles](core/chapter_labels.lyr) and
Markdown together and rebuild to change art. Static and regenerated HTML must match byte for byte
([server tests](tests/server.mjs): 12 Worker chapters per language plus KV edit).

After building, run `node --test site/tests/preview.mjs site/tests/server.mjs`.
The [native frame tests](tests/frames.lyr) compare the
[PNG row checksum](tests/content/png_checksum.lyr) with zlib at the block boundary
and for every short tail. To check the source outside the site resolver, pass
the row module first with
`lyr check site/core/png_rows.lyr site/tests/content/png_checksum.lyr`.
[Preview tests](tests/preview.mjs) check canonical routes, tags, PNG checksums, palette,
dimensions, and title ink across 184 cards (88 chapters + 4 pages per edition; inspect
extremes `ja-learn-proof-index` and `en-learn-proof-circle` under `site/public/og/`).
The native renderer fits up to three lines using measured advances (keeping Latin words
together, preferring breaks after Japanese particles) with no font installation, browser,
or remote service; missing glyphs or overflow stop the build (see [art/README.md](art/README.md)).

## Test the SQL plans

After a site build, run `node --test site/tests/sql.mjs` from the repository root. The
[Node bridge](tests/sql.mjs) launches `site/.work/sql` with a fresh Wasm instance per
request; the [Lyren suite](tests/sql.lyr) (joined with `--full`) owns cases, SQLite
sessions, and assertions:

- [Frame checks](tests/sql_wire.lyr): native and Wasm output match byte for byte; native
  exit 1 pairs with a Wasm trap, discarding partial output (including prior descriptors).
- [SQLite sessions](tests/sqlite.lyr): one in-memory DB per scenario; only trusted plans
  from [the S0 demo](tests/sql_demo.lyr) (S0 version of [std/sqlite](../lyren/std/sqlite/README.md),
  kept because only S0 builds to Wasm) reach SQLite. [Project operations](tests/sql_projects.lyr)
  bind indexed values separately; hex transport preserves NUL and newlines both ways.
- [Migration checks](tests/sql_history.lyr): compare ordered DDL prefix and latest schema
  snapshot in a write transaction, testing rollback and caller-owned transactions on the
  same connection after failure.

Each run keeps its last request, output, and diagnostics in `site/.work/sql-*`. Point
`LYREN_SITE` at another site directory to test a separate build; tests read the C0
type-checking fixture from the current checkout.

## Resolve a site unit

After building the native compiler, filter, binder, and linker,
[the first step](tools/first.lyr) compiles a resolver from a fixed source list via the
[compactor](tools/compact.lyr) (single-line named imports and strings; keep under 256 KiB).

[The resolver](tools/join.lyr) runs per unit, reading literal workspace members and the
nearest dialect declaration in [paths](tools/paths.lyr). The search stops at the
workspace. An unmarked workspace defaults to Full, even inside this S0 checkout.
The resolver copies configuration sources and all inputs to `--raw` as S0.
[Resolution](tools/resolve.lyr) expands nested file lists in order and visits imports
before users. It follows grouped `env.std`, `env.deps` and
`env.site` paths in source order while
passing the original import lists to the Full checker. Files after the separator
share the last module. [Emission](tools/source.lyr) puts the memory declaration
first and preserves comments in multiline strings. Like the workspace join,
it leaves blank lines for imports of C0 primitives in modular S0 sources.
This keeps the optimizer within the token limit without shifting diagnostics.
A list can request
[`--called`](tools/reads.lyr) and [`--used`](tools/used.lyr). They run in list order
on the joined S0 text, matching the workspace [call](../.x/called.awk) and
[reachability](../.x/used.awk) filters. Keep filtered units under 3 MiB before and
after rewriting, with at most 16,384 declarations and 32,768 indexed names.
The reachability pass rejects multiline strings. Other units stream directly.
Full modules also pass through parse,
group, check, settle, and lower tools. The group and settle verdicts reuse
the source buffer while the parse tree and marks stay in separate storage.
Both filters check the first byte before allocating a declaration prefix.
This keeps [both Coda lowerers](tests/resolution.lyr) within the join arena. A failed check discards partial output.

Example: the formatter takes three explicit files and their imports; an absent import
stops the build (check the first reported path and nearest package declaration). Limits:
trusted site sources, one workspace member per line, up to 32 nested lists, 256 KiB per
source or config file, no variant or dev-package selection.

## Edit an article

Start from [hello.en.md](guide/hello.en.md) or [hello.ja.md](guide/hello.ja.md). Use one
plain `#` title and explicit stable `{#id}` anchors on linked subheadings. The
[Markdown dialect](../lyren/std/doc/README.md) supports runnable examples, hints,
answers, and citations; keep `guide/examples/` in sync (verified by the suite).

### Full-dialect lessons and workshops

- [Guide examples](guide/examples/.config.lyr) use Full in the CLI, the reader and
  the Playground. Keep [lessons.js](public/playground/lessons.js) in sync when adding
  a lesson. Run `lyr check site/guide/examples/hello.lyr` without a dialect override.
  [The asset test](tests/assets.lyr) compares the rendered listings in both languages
  with the exact source bytes. [Workspace formatting](../.config.lyr) preserves the
  six listings with type notes at fixed byte offsets and the JavaScript workshop
  whose highlighted listing must fit in 12 KiB. Check edits to those seven against
  both translations. Counting, ASCII and byte workshops read from `main` (empty
  `.in`).
- **[Streams](guide/streams.en.md)**: runs in full Lyren; keep `streams.in` equal to
  `input` so `lessonProgram` quotes it initially while edits/shared links use source
  alone. [Reader journey](tests/journey.mjs) retries failed requests with alternate text;
  [S0 loop](guide/s0/streams.lyr) still reads stdin for [s0.en.md#eof](guide/s0.en.md#eof).
  For [#4409](https://github.com/lyren-lang/lyren/issues/4409), verify outputs before
  switching; run `node --test --test-name-pattern=lesson site/tests/worker*.cjs`
  ([worker client](tests/worker/client.cjs) handles one request at a time;
  [worker tests](tests/worker.cjs) check `.out`, dialect, and repair starters/fixes
  yielding exact `F` and `P` without newline).
- **[Header exercise](guide/native.en.md#batches)**: extends [homepage model](core/header_model.lyr)
  to batches in full Lyren; test with `node --test --test-name-pattern="header model"
  site/tests/worker_tutorial.cjs` ([header.cjs](tests/worker/header.cjs)). Keep the masks
  for thresholds 1–3 in [assets.lyr](tests/assets.lyr). The Full model
  distinguishes safe and short reads. The homepage rejects an incomplete
  or unrecognized state set. [Frame tests](tests/frames.lyr) cover both
  languages and the invalid state case.
- **[Galois workshop](guide/ex-galois.en.md)**: edit the four digits in `main` (checks
  all four sign choices, fixed maps, and orbits of size 1, 2, 4); separate
  [general project](../lyren/examples/galois/) uses S0.
- **[Standard library menu](public/playground/standard.js)**: groups single-file programs
  by chapter; list filenames in [playground.lyr](tools/playground.lyr) and link both
  editions to `?example=full/NAME`. Run `node --test --test-name-pattern="standard chapters"
  site/tests/worker_chapters.cjs` ([standard.cjs](tests/worker/standard.cjs)). Keep
  file/socket programs in native instructions.
- **Tutorial workshops**: `full/count`, `full/uppercase`, `full/frames`, `full/clauses`,
  `full/identifiers` are copied from [guide/examples/std/](guide/examples/std/) (short
  names still open S0, including [Reading Lyren](guide/reading.en.md#lowering)); record
  output in [transcript.txt](guide/examples/std/transcript.txt) and test with
  `node --test --test-name-pattern="tutorial workshops" site/tests/worker_tutorial.cjs`.
  The other four pairs (`full/postfix`, `full/tree`, `full/example`, `full/unknown`) are
  tested via `--test-name-pattern="postfix|shared rows|selected byte"`
  ([tutorial.cjs](tests/worker/tutorial.cjs): EOF recovery, ASCII boundary, source span).
- **Language guide & voting**: guide programs open [examples/next/](../lyren/compiler/examples/next/);
  keep imports in the first block when built in parts (recursive variants excerpt links
  directly). Test with `node --test --test-name-pattern="guide chapters|guide edits"
  site/tests/worker_chapters.cjs` ([chapters.cjs](tests/worker/chapters.cjs)). Voting
  workshops copy [poll.lyr](../tests/stdlib/html/poll.lyr) (`full/poll`) and
  [script.lyr](../lyren/examples/server/script.lyr) (`full/server`) directly (CSS
  template exceeds worker trace buffer); test with `--test-name-pattern="two polls"`.
- **[Compiler workshop](guide/ex-compiler.en.md)**: edit `input`; [native suite](tests/compiler_project.lyr)
  checks 30 fixed + 2,916 generated cases via [full_lesson.lyr](tests/full_lesson.lyr)
  (replaces `example input`, uses Playground filters directly, keeps `env.core` imports
  and 6-line limit).

### Reader state, type notes, cards, and catalog

- [Frame text](core/frame_text.lyr) checks NUL-free UTF-8 in Full for the
  shell title, child HTML, articles and search queries. The renderers require
  valid text before emitting any output. [wire.lyr](ui/wire.lyr) bounds the
  byte stream, including binary card frames. The bytes reserved for search
  results precede the validated range.
- [reader_frame.lyr](core/reader_frame.lyr) maps the leading ASCII byte
  to a request in Full. Unknown commands are rejected before reading the
  payload. [navigation.lyr](core/navigation.lyr) decodes little-endian
  geometry and returns a label, a coordinate or an empty reply directly.
  An empty reply leaves the page alone.
  A decimal zero scrolls to the start. [reader.lyr](tools/reader.lyr) checks
  the S0 stream and uses [text_end](core/card_text.lyr) to find the first
  NUL in a diagnostic before writing any part of it.
- [editor.lyr](core/editor.lyr) decodes reader phases and events, routes edits,
  queued runs and worker replies, and supplies the phase byte and command text
  in Full. Dirty queries distinguish clean, unsaved and invalid states. The
  reader checks the end of the frame before sending any bytes for a query,
  action or worker reply. Check the wire format
  with [reader_spec.lyr](tests/reader_spec.lyr).
- Type notes use `// ^?` on its own line with spaces counting UTF-8 bytes (see
  [functions](guide/functions.en.md)). [Listing tokens](core/listing_tokens.lyr)
  computes byte columns and highlighting classes in Full. The
  [renderer](ui/examples.lyr) strips labels on
  copy, highlights fences up to 12 KiB, and omits labels for unresolved names.
- [Listing names](core/listing_names.lyr) indexes earlier spellings for keyboard
  focus. Each listing starts fresh, including names in comments and strings. The
  table uses bytes 16,384 through 41,471 of the [index](tools/index.lyr) only
  for the 12 KiB listings. Playground sources can occupy this region themselves.
- Hovering/focusing/tapping a listing name or prose keyword opens its [card](DESIGN.md#cards)
  via `card.wasm` ([card.lyr](ui/card.lyr)) and `words.txt` ([words.lyr](tools/words.lyr),
  from [std/core](../lyren/std/core), [C0](../lyren/bootstrap/c0) and [words.ja.txt](ui/words.ja.txt);
  missing Japanese rows fail [frames.lyr](tests/frames.lyr); without JS only type shows).
  Both programs and the contributor page import [card text](core/card_text.lyr).
  The [type scanner](core/card_types.lyr) splits a card at top-level arrows,
  choices and effects. It keeps arrows inside brackets and commas inside
  effect arguments with their enclosing part.
  The [heading](core/card_labels.lyr) decides whether to show a path.
  Each [path row](core/card_path.lyr) describes an argument or a result.
  [Number cards](core/card_number.lyr) group bits by four and pad to 8, 16
  or 32 bits. The [stream writer](ui/wire.lyr) escapes each field as it
  goes so long comments need no second buffer.
  The [lookup](core/card_lookup.lyr) reads declarations, imports and table
  fields for the cards and finds comments for the word generator. A page
  declaration shadows a standard word. An inferred type overrides the table
  type and can also explain a local name. Unexplained names emit no card. The
  [row scanner](core/word_rows.lyr) selects syntax and public declarations
  and takes the first nonempty translation matching both module and name.
  Join all three programs with `--full` so the resolver checks and lowers
  their Full dependencies before the S0 entry points run.
- [chapter_catalog.lyr](core/chapter_catalog.lyr) maps 0–11 to
  [Worker chapters](guide/index.json) and the rest to [static pages](guide/static.json).
  The generator and navigation read slugs directly from this Full catalog.
  Navigation and search share the [Full labels](core/chapter_labels.lyr).
  Chapters, cards and static pages use the same [language selector](core/locale.lyr).
  Join the Playground page with `--full` as well.
  Bit 5 selects
  Japanese for 0–30. Commands 64/65 use [Full chapter search](core/chapter_search.lyr).
  It matches the title and slug separated by one space, or the topic list
  with a trailing space. The response follows the eleven navigation sections
  in display order, with a final byte for the empty result. Later chapters
  use byte pairs from 128 (English first). Tag `tutorial` has matching source/input in
  both locales; `program` shows multi-file/host projects with no Playground button
  ([pages.lyr](../tests/tooling/guide/pages.lyr)). Dependent-type pages (from 66) use
  [proofs](guide/examples/proofs) and library pages (from `library_start`) use
  [std](guide/examples/std) ([series.lyr](../tests/tooling/guide/series.lyr); function rows
  like `option.map` use declared types). When adding a topic, bump `page_count` (and
  `library_start` for proofs) plus slug/title/search words, and add trailing-slash and
  bare redirects in [public/_redirects](public/_redirects) when moving a page.

## Add a contributor

[shell.lyr](ui/shell.lyr) and [home.lyr](ui/home.lyr) link to `/contributors/` and
`/ja/contributors/` (with [social previews](#social-previews)). In
[people.lyr](ui/people.lyr), list the project lead and maintainers in `team` and others
in `contributors`, synced with [CONTRIBUTING.md](../.github/CONTRIBUTING.md#roles-and-review)
(display order/labels are independent of repo permissions).

Describe concrete changes in both languages: query `gh pr list --state merged --author LOGIN`,
verify `git merge-base --is-ancestor ID origin/main` after fetching `main`, and inspect
`git show --format=full ID` with a unique commit prefix (confirming author/co-author on
the change itself, as PRs can end with unrelated follow-ups and author filters may omit
co-authored commits). Some older commits list the author again under another email
address. [Count each person once](../.github/CONTRIBUTING.md#commit-and-merge-policy)
when crediting a change.

Use public links from `gh api users/LOGIN`, `gh api users/LOGIN/social_accounts`, or
personal sites; add `sponsor` only for public GitHub Sponsors.
[contributors.lyr](ui/contributors.lyr) links each name to GitHub with accessible labels.
Avatars load remotely: [_headers](public/_headers) allows GitHub avatars and mizchi's
specific X image on these two paths (update URL and both policies together; keep default
same-origin). Update [people.lyr](tests/people.lyr) and [ui.mjs](tests/ui.mjs), then
after a [site build](#build-from-this-checkout) run:

```bash
node --test --test-name-pattern='primary navigation|profiles|image policy' site/tests/ui.mjs
node --test site/tests/preview.mjs
```

At 320 px, verify profile links wrap and biographies span full width below the avatar.

## Implementation

- [build.lyr](tools/build.lyr) packages C0, `wasm1`, Linux native backend, formatter,
  linter, locator, diagnostics, listing, symbols, and tokens, compiling Playground Wasm
  tools through Coda (`lift` -> `optimize` -> `compile`). [motion.lyr](core/motion.lyr)
  encodes five little-endian words per frame in the [generator's](tools/ssg.lyr)
  buffer. The [frame tests](tests/frames.lyr) read the published 1010-byte
  `public/content/motion.bin`. An [independent decoder](tests/content/motion_spec.lyr)
  checks the endpoints, midpoint, range and monotonicity of all five tracks.
  [bindings.lyr](ui/bindings.lyr) uses [browser.lyr](../lyren/std/web/browser.lyr)
  to emit `public/bindings.js`. JS handles browser APIs, graphics, DOM events,
  downloads and worker lifetime (see [DESIGN.md](DESIGN.md)).
- Full-dialect browser checking, running, and formatting execute `lyr check` and
  `lyr run --interpret` Wasm filters. [jobs.lyr](core/jobs.lyr) selects each
  step in Full, including staging before a check or a run. The S0 adapters
  [full_actions.lyr](tools/full_actions.lyr) and [full_replies.lyr](tools/full_replies.lyr)
  write worker commands and format output. [output.lyr](core/output.lyr)
  decodes the observer's output in the private report buffer. The JSON writer
  reads only the visible prefix, leaving the diagnostic rows intact.
  [playground.lyr](tools/playground.lyr) bundles `env.std` into `library.txt`
  ([details](../lyren/playground/README.md#programs-of-lyren)); programs come
  from [std](guide/examples/std) and match transcripts in [worker.cjs](tests/worker.cjs).
- Remaining [S0](../lyren/playground/README.md) examples/lessons stay until migrated and
  also show types, B0, x86-64, and Wasm. Shared links carry `dialect=full` (absent = S0).
- `symbols.lyr` builds a tolerant single-file index (approximate types, UTF-16 positions,
  <= 4096 tokens, not the full LSP). Check uses pinned C0 (fragments without `main` may
  pass); Run requires a complete program. The [token reader](core/index_tokens.lyr)
  is written in Full. Both `symbols` and the guide's `contents` use the
  `--full` join to lower it for their S0 callers.
- Compile and run use separate bounded worker jobs (only explicit Run executes user Wasm
  with byte I/O): 10 s timeout, 81,919-byte source cap, 65,536-byte input/output caps,
  UTF-8 text.
- The x86-64 view lowers B0 to a Linux ELF via the repository backend; `listing.lyr`
  decodes that subset and elides NOP padding. The browser runs Wasm only; review source
  before executing downloaded native binaries.
- Share encodes source and input in a URL fragment (including tutorial-to-editor
  transfers). Anyone with the URL can read it; shared links never auto-run.

## Deploy to Cloudflare

[site.lyr](../lyren/std/infra/site.lyr) declares Worker, assets, version metadata, and
domain; [demo.lyr](../lyren/std/infra/demo.lyr) emits [wrangler.jsonc](wrangler.jsonc).
Builds verify [edge.js](edge.js) bindings, generate `site/worker.js` from
[worker.lyr](ui/worker.lyr), and compare generated vs checked-in manifests via
[deploy.lyr](tests/deploy.lyr).

`lyren-cc` serves `lyren.cc` with static assets first (including prebuilt chapter HTML in
both languages) to stay within cold Worker CPU budgets. Optional Worker regeneration is
still covered by server tests, but KV edits alone do not replace published pages; publish
from `main`.

## Current production configuration

GitHub App connects `main` to Workers Builds on an [hourly schedule](#publish-once-an-hour).
Verify dashboard values against this table (no test reads the dashboard; see
[DEPLOY.md](DEPLOY.md) for proposed native deployment):

| Setting | Value |
| --- | --- |
| Worker name / branch | `lyren-cc` / `main` |
| Build watch paths | Include `*`, exclude `*` (pushes start no build) |
| Deploy Hook / Schedule | `hourly` (`main`) / `7 * * * *` in Worker `lyren-cc-hourly` |
| Enable Preview Builds | Off ([Branch control](https://developers.cloudflare.com/workers/ci-cd/builds/build-branches/)) |
| Root directory / Variable | `/` (repository root) / `NODE_VERSION=24` |
| Build command | `bash site/build.sh && node --test site/tests/*.cjs site/tests/*.mjs` |
| Deploy command | `npx wrangler@4 deploy --config site/wrangler.jsonc` |
| API token | Automatic (generated by Cloudflare) |

Builds run at the repo root without waiting for [check.yml](../.github/workflows/check.yml)
and need no Cloudflare secrets in GitHub Actions; Cloudflare deploys only if build and
Node tests pass. Inspect failures in **Deployments → View build history** (instant
failures point to [build minutes](#when-the-build-minutes-run-out)). After deploy, run
[Smoke test lyren.cc](../.github/workflows/lyren-cc.yml) (public URLs only) and check
both languages, first interactive tutorial, x86-64 listing, and `X-Lyren-Cache`.

### Publish once an hour

Free Workers Builds offers [3,000 build minutes/month](https://developers.cloudflare.com/workers/ci-cd/builds/limits-and-pricing/)
(1 concurrent build). Builds averaged ~102 s over the last 50 on 29 December 2026: hourly
builds use ~1,500 min/31-day month (rounded up to 2 min each; > 4 min mean would exceed
quota). Setup (requires Cloudflare edit access on `lyren-cc`):

1. Under **Settings → Builds → Deploy Hooks**, create [Deploy Hook](https://developers.cloudflare.com/workers/ci-cd/builds/deploy-hooks/)
   `hourly` for `main`. Keep its URL out of repo, issues, and logs; rotate if leaked.
2. Under **Settings → Build → Build watch paths**, exclude `*`. Pushes stop triggering
   builds (Cloudflare [still builds](https://developers.cloudflare.com/workers/ci-cd/builds/build-watch-paths/)
   empty pushes, >= 20 commits, or >= 3,000 files).
3. Trigger one build (avoids echoing URL or saving shell history) and confirm
   `"success": true`, `build_uuid`, and a `deploy hook` entry in build history (if none
   appears, remove the exclusion and stop):

   ```bash
   read -rs hook && curl --fail --silent --show-error --request POST "$hook"
   ```

4. Create Worker `lyren-cc-hourly` (no route) with [secret](https://developers.cloudflare.com/workers/configuration/secrets/)
   `DEPLOY_HOOK_URL` and [Cron Trigger](https://developers.cloudflare.com/workers/configuration/cron-triggers/)
   `7 * * * *` (takes up to 15 min to start):

   ```js
   export default {
     async scheduled(_event, env) {
       const reply = await fetch(env.DEPLOY_HOOK_URL, { method: "POST" });
       if (!reply.ok) throw new Error(`Deploy Hook answered ${reply.status}`);
     },
   };
   ```

5. At `:10` next hour, confirm the hook built `main`'s latest commit.

Keeping the secret in `lyren-cc-hourly` isolates it from `lyren-cc`. Repeat step 3 for
manual deploys; remove the exclusion and Cron Trigger to restore per-push builds. GitHub
Actions cron is not a substitute: from 26 to 29 December 2026,
[mac.yml](../.github/workflows/mac.yml) (scheduled every 3 h) ran only 3–4 times/day.

### When the build minutes run out

From 26 to 29 December 2026, per-push builds used 2,026 min across 1,498 builds (2,888
rounded up per minute). From 10:45 UTC on 29 December, builds failed within 1 s while
`lyren.cc` stayed on the last deploy, matching quota exhaustion (verify in build log).
Query `GET /accounts/{account_id}/builds/account/limits` via the
[Builds API](https://developers.cloudflare.com/api/resources/workers_builds/methods/get_account_limits/)
for quota status and reset time; the site stays online until minutes reset.

[Worker routing](https://developers.cloudflare.com/workers/static-assets/routing/worker-script/) ·
[Cache API](https://developers.cloudflare.com/workers/runtime-apis/cache/) ·
[Custom domains](https://developers.cloudflare.com/workers/configuration/routing/custom-domains/)
