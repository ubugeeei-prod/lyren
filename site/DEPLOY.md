# Publish lyren.cc with Workers Builds

The GitHub App already connects main to Workers Builds. The settings below
describe a proposed replacement for the existing commands. The offline
suite does not change the dashboard, the Worker or DNS.

## Configuration

[Workers Builds](https://developers.cloudflare.com/workers/ci-cd/builds/configuration/)
stores the Git connection and CI commands. [The Lyren proposal](tools/deploy.lyr)
prints these settings for review. The report is plain text, not an API payload.
Wrangler reads [the runtime configuration](wrangler.jsonc) rendered from
[the site declaration](../lyren/std/infra/site.lyr). Leave CI commands out of
Wrangler. Its own custom build hook would run again during deployment.

| Workers Builds setting | Proposed value |
| --- | --- |
| GitHub | `ubugeeei-prod/lyren` |
| Worker | `lyren-cc` |
| Production branch | `main` |
| Preview builds | Off |
| Root directory | `/site/` |
| API token | Create new token (Cloudflare generated) |
| Build variable | `SKIP_DEPENDENCY_INSTALL=1` |
| Build command, pending Linux integration | `env -C .. ./site-boot .work/site-host` |
| Deploy command | `wrangler deploy --config wrangler.jsonc` |

The [monorepo root](https://developers.cloudflare.com/workers/ci-cd/builds/advanced-setups/)
puts both commands in `site/`, alongside the configuration matching the
dashboard Worker name. Leave watch paths unrestricted. Changes to the
compiler, library and workspace outside `site/` can change the output.

[Wrangler bundles](https://developers.cloudflare.com/workers/wrangler/bundling/)
the generated `worker.js` and its imports, including private Wasm modules in
`.generated/`. Only `public/` is the static asset directory. Keep the
[ASSETS binding and Worker-first paths](https://developers.cloudflare.com/workers/static-assets/routing/worker-script/)
for `/learn/*` and `/ja/learn/*`. Other assets use normal asset routing with
automatic trailing slashes. [Version metadata](https://developers.cloudflare.com/workers/runtime-apis/bindings/version-metadata/)
is bound as `VERSION`. The sole custom domain is `lyren.cc`. Both
`workers_dev` and `preview_urls` are false. These flags do not control Git
[preview builds](https://developers.cloudflare.com/workers/ci-cd/builds/build-branches/).

## What must be ready first

1. Provide a reviewed Linux x86-64 [launcher](BOOT.md) at the checkout
   root as `site-boot`. The executable is not tracked. Each job needs a clean
   checkout and a fresh scratch directory. Verify the native Linux bootstrap
   and all test suites before changing the live build command.
2. Provision a reviewed Wrangler executable on PATH. The documented
   [build image](https://developers.cloudflare.com/workers/ci-cd/builds/build-image/)
   does not guarantee one. The proposed deploy command is conditional on
   this prerequisite. Check that all tests, including SQLite and browser
   integration, can run in the selected environment. The site launcher
   currently runs native checks only.
3. Keep a single publisher. Workers Builds starts on a push to main.
   Verify revision ordering and required checks independently. Keep the
   legacy Actions publisher inactive.

## Offline verification

A full build runs `check_test "deploy" "--full"` after markup validation.
Read `deploy.log` in the private host directory for the proposed settings.

[The native suite](tests/deploy.lyr) checks alternate connections and stacks.
It compiles [the JSON reader test](tests/deploy_manifest.lyr) with `--full`
and checks the serialized values and types independently. The reader accepts
the emitter's strict JSON subset up to 4096 bytes. It returns `ok`, the first
failing JSON pointer, or an input diagnostic. [The file check](tools/deploy_files.lyr)
compares the actual file byte for byte with a fresh rendering, checks the
entry and four Wasm headers with payload, and samples both editions and
their static fallbacks. It does not execute the Worker or validate Wasm bodies.
Success exits zero and prints the table settings. On failure inspect stderr,
correct the declaration or rebuild missing artifacts and rerun. Never publish
partial output. The suite cannot observe the dashboard or remote drift.

## Authorized cutover and acceptance

Review the existing production connection, domain and DNS before changing
commands. Keep preview builds disabled.

The GitHub App grants repository access. Cloudflare separately generates
and reuses a [user API token](https://developers.cloudflare.com/workers/ci-cd/builds/configuration/#api-token)
for uploads and deployments. Its default permissions include Workers Routes
edit across the account's zones and access to other account resources.
Review the owner, scope and revocation plan. No custom permanent token or
Actions secret is needed. A requirement for zero persistent credentials
would block this path.

For an approved main revision, match the GitHub check to the build ID, commit
and deployed Worker version. Check the final deployment and domain status
even if compilation succeeds. Verify both home pages, both `learn/hello/`
editions, `/ja/learn/functions/`, `/ja/playground/` and the x86-64 listing.
Inspect `X-Lyren-Cache` on chapter responses and the static fallback behavior.
Record failures separately and hold further deployments on a mismatch.
